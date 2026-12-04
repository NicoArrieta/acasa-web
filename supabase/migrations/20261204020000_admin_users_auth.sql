-- Migración: Autenticación por usuario y gestión de administradores en /admin
-- Proyecto: Acasa Web (rtjdydvndaqrokaaqcqh)
-- Idempotente y no destructiva:
--   - No modifica tablas de contenido existentes (products, media_library, analytics_events).
--   - Ninguna tabla de contenido tiene ON DELETE CASCADE hacia admin_users.
--   - Tablas admin_users y admin_sessions quedan bloqueadas para acceso directo vía REST (RLS + REVOKE).
--   - Toda operación se realiza vía RPCs SECURITY DEFINER con contraseñas hasheadas con bcrypt (pgcrypto).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.admin_users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL CONSTRAINT admin_users_username_format CHECK (
    btrim(username) <> ''
    AND char_length(btrim(username)) >= 3
    AND btrim(username) ~ '^[a-zA-Z0-9._-]+$'
  ),
  display_name TEXT NULL,
  password_hash TEXT NOT NULL CONSTRAINT admin_users_password_hash_not_empty CHECK (password_hash <> ''),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS admin_users_username_unique_idx
  ON public.admin_users (lower(btrim(username)));

CREATE TABLE IF NOT EXISTS public.admin_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES public.admin_users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS admin_sessions_user_id_idx
  ON public.admin_sessions (user_id);

CREATE INDEX IF NOT EXISTS admin_sessions_expires_at_idx
  ON public.admin_sessions (expires_at);

-- Bloqueo de acceso directo desde cliente (anon / authenticated)
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_sessions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.admin_users, public.admin_sessions FROM anon, authenticated;

-- Helper interno: valida token de sesión y retorna user_id
CREATE OR REPLACE FUNCTION public._admin_require_session(p_token TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user_id TEXT;
BEGIN
  IF p_token IS NULL OR btrim(p_token) = '' THEN
    RAISE EXCEPTION 'Sesión inválida o expirada.';
  END IF;

  SELECT s.user_id
    INTO v_user_id
  FROM public.admin_sessions s
  WHERE s.token_hash = encode(digest(p_token, 'sha256'), 'hex')
    AND s.expires_at > NOW();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Sesión inválida o expirada.';
  END IF;

  RETURN v_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public._admin_require_session(TEXT) FROM PUBLIC, anon, authenticated;

-- 1. Estado inicial de configuración (needs_setup = true si hay 0 usuarios)
CREATE OR REPLACE FUNCTION public.admin_auth_status()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO v_count FROM public.admin_users;
  RETURN jsonb_build_object('needs_setup', v_count = 0);
END;
$$;

-- 2. Alta del primer administrador (solo si hay 0 usuarios, con lock transaccional)
CREATE OR REPLACE FUNCTION public.admin_bootstrap_first_user(
  p_username TEXT,
  p_password TEXT,
  p_display_name TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_count INTEGER;
  v_username TEXT;
  v_display_name TEXT;
  v_user_id TEXT;
  v_now TIMESTAMPTZ := NOW();
  v_expires_at TIMESTAMPTZ := NOW() + INTERVAL '7 days';
  v_token TEXT;
  v_token_hash TEXT;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('acasa_admin_bootstrap'));

  SELECT COUNT(*) INTO v_count FROM public.admin_users;
  IF v_count > 0 THEN
    RAISE EXCEPTION 'La configuración inicial ya fue completada.';
  END IF;

  v_username := btrim(COALESCE(p_username, ''));
  IF char_length(v_username) < 3 OR v_username !~ '^[a-zA-Z0-9._-]+$' THEN
    RAISE EXCEPTION 'El nombre de usuario debe tener al menos 3 caracteres (letras, números, punto, guion o guion bajo).';
  END IF;

  IF COALESCE(char_length(p_password), 0) < 6 THEN
    RAISE EXCEPTION 'La clave debe tener al menos 6 caracteres.';
  END IF;

  v_display_name := NULLIF(btrim(COALESCE(p_display_name, '')), '');
  v_user_id := 'adm_' || encode(gen_random_bytes(12), 'hex');

  INSERT INTO public.admin_users (id, username, display_name, password_hash, created_at, updated_at)
  VALUES (v_user_id, v_username, v_display_name, crypt(p_password, gen_salt('bf')), v_now, v_now);

  v_token := encode(gen_random_bytes(32), 'hex');
  v_token_hash := encode(digest(v_token, 'sha256'), 'hex');

  INSERT INTO public.admin_sessions (token_hash, user_id, created_at, expires_at)
  VALUES (v_token_hash, v_user_id, v_now, v_expires_at);

  RETURN jsonb_build_object(
    'token', v_token,
    'expires_at', v_expires_at,
    'user', jsonb_build_object(
      'id', v_user_id,
      'username', v_username,
      'display_name', v_display_name,
      'created_at', v_now,
      'updated_at', v_now
    )
  );
END;
$$;

-- 3. Inicio de sesión
CREATE OR REPLACE FUNCTION public.admin_login(
  p_username TEXT,
  p_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user RECORD;
  v_now TIMESTAMPTZ := NOW();
  v_expires_at TIMESTAMPTZ := NOW() + INTERVAL '7 days';
  v_token TEXT;
  v_token_hash TEXT;
BEGIN
  SELECT id, username, display_name, password_hash, created_at, updated_at
    INTO v_user
  FROM public.admin_users
  WHERE lower(btrim(username)) = lower(btrim(COALESCE(p_username, '')));

  IF v_user.id IS NULL OR crypt(COALESCE(p_password, ''), v_user.password_hash) <> v_user.password_hash THEN
    RAISE EXCEPTION 'Usuario o clave incorrectos.';
  END IF;

  DELETE FROM public.admin_sessions WHERE expires_at <= v_now;

  v_token := encode(gen_random_bytes(32), 'hex');
  v_token_hash := encode(digest(v_token, 'sha256'), 'hex');

  INSERT INTO public.admin_sessions (token_hash, user_id, created_at, expires_at)
  VALUES (v_token_hash, v_user.id, v_now, v_expires_at);

  RETURN jsonb_build_object(
    'token', v_token,
    'expires_at', v_expires_at,
    'user', jsonb_build_object(
      'id', v_user.id,
      'username', v_user.username,
      'display_name', v_user.display_name,
      'created_at', v_user.created_at,
      'updated_at', v_user.updated_at
    )
  );
END;
$$;

-- 4. Validar sesión existente
CREATE OR REPLACE FUNCTION public.admin_validate_session(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user RECORD;
BEGIN
  IF p_token IS NULL OR btrim(p_token) = '' THEN
    RETURN NULL;
  END IF;

  SELECT u.id, u.username, u.display_name, u.created_at, u.updated_at
    INTO v_user
  FROM public.admin_sessions s
  JOIN public.admin_users u ON u.id = s.user_id
  WHERE s.token_hash = encode(digest(p_token, 'sha256'), 'hex')
    AND s.expires_at > NOW();

  IF v_user.id IS NULL THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'id', v_user.id,
    'username', v_user.username,
    'display_name', v_user.display_name,
    'created_at', v_user.created_at,
    'updated_at', v_user.updated_at
  );
END;
$$;

-- 5. Cerrar sesión
CREATE OR REPLACE FUNCTION public.admin_logout(p_token TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF p_token IS NOT NULL AND btrim(p_token) <> '' THEN
    DELETE FROM public.admin_sessions
    WHERE token_hash = encode(digest(p_token, 'sha256'), 'hex');
  END IF;
  RETURN TRUE;
END;
$$;

-- 6. Listar usuarios (sin password_hash)
CREATE OR REPLACE FUNCTION public.admin_list_users(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  PERFORM public._admin_require_session(p_token);

  RETURN COALESCE(
    (
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', u.id,
          'username', u.username,
          'display_name', u.display_name,
          'created_at', u.created_at,
          'updated_at', u.updated_at
        )
        ORDER BY u.created_at ASC, u.username ASC
      )
      FROM public.admin_users u
    ),
    '[]'::jsonb
  );
END;
$$;

-- 7. Crear usuario
CREATE OR REPLACE FUNCTION public.admin_create_user(
  p_token TEXT,
  p_username TEXT,
  p_password TEXT,
  p_display_name TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_username TEXT;
  v_display_name TEXT;
  v_user_id TEXT;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  PERFORM public._admin_require_session(p_token);

  v_username := btrim(COALESCE(p_username, ''));
  IF char_length(v_username) < 3 OR v_username !~ '^[a-zA-Z0-9._-]+$' THEN
    RAISE EXCEPTION 'El nombre de usuario debe tener al menos 3 caracteres (letras, números, punto, guion o guion bajo).';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.admin_users WHERE lower(btrim(username)) = lower(v_username)
  ) THEN
    RAISE EXCEPTION 'Ya existe un usuario con ese nombre.';
  END IF;

  IF COALESCE(char_length(p_password), 0) < 6 THEN
    RAISE EXCEPTION 'La clave debe tener al menos 6 caracteres.';
  END IF;

  v_display_name := NULLIF(btrim(COALESCE(p_display_name, '')), '');
  v_user_id := 'adm_' || encode(gen_random_bytes(12), 'hex');

  INSERT INTO public.admin_users (id, username, display_name, password_hash, created_at, updated_at)
  VALUES (v_user_id, v_username, v_display_name, crypt(p_password, gen_salt('bf')), v_now, v_now);

  RETURN jsonb_build_object(
    'id', v_user_id,
    'username', v_username,
    'display_name', v_display_name,
    'created_at', v_now,
    'updated_at', v_now
  );
END;
$$;

-- 8. Actualizar usuario y/o cambiar clave
CREATE OR REPLACE FUNCTION public.admin_update_user(
  p_token TEXT,
  p_user_id TEXT,
  p_username TEXT,
  p_display_name TEXT DEFAULT NULL,
  p_new_password TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_actor_token_hash TEXT;
  v_username TEXT;
  v_display_name TEXT;
  v_now TIMESTAMPTZ := NOW();
  v_updated RECORD;
BEGIN
  PERFORM public._admin_require_session(p_token);
  v_actor_token_hash := encode(digest(p_token, 'sha256'), 'hex');

  IF NOT EXISTS (SELECT 1 FROM public.admin_users WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'Usuario no encontrado.';
  END IF;

  v_username := btrim(COALESCE(p_username, ''));
  IF char_length(v_username) < 3 OR v_username !~ '^[a-zA-Z0-9._-]+$' THEN
    RAISE EXCEPTION 'El nombre de usuario debe tener al menos 3 caracteres (letras, números, punto, guion o guion bajo).';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE lower(btrim(username)) = lower(v_username)
      AND id <> p_user_id
  ) THEN
    RAISE EXCEPTION 'Ya existe un usuario con ese nombre.';
  END IF;

  v_display_name := NULLIF(btrim(COALESCE(p_display_name, '')), '');

  IF p_new_password IS NOT NULL AND p_new_password <> '' THEN
    IF char_length(p_new_password) < 6 THEN
      RAISE EXCEPTION 'La nueva clave debe tener al menos 6 caracteres.';
    END IF;

    UPDATE public.admin_users
    SET username = v_username,
        display_name = v_display_name,
        password_hash = crypt(p_new_password, gen_salt('bf')),
        updated_at = v_now
    WHERE id = p_user_id
    RETURNING id, username, display_name, created_at, updated_at INTO v_updated;

    -- Invalidar otras sesiones del usuario editado manteniendo la sesión actual si se editó a sí mismo
    DELETE FROM public.admin_sessions
    WHERE user_id = p_user_id
      AND token_hash <> v_actor_token_hash;
  ELSE
    UPDATE public.admin_users
    SET username = v_username,
        display_name = v_display_name,
        updated_at = v_now
    WHERE id = p_user_id
    RETURNING id, username, display_name, created_at, updated_at INTO v_updated;
  END IF;

  RETURN jsonb_build_object(
    'id', v_updated.id,
    'username', v_updated.username,
    'display_name', v_updated.display_name,
    'created_at', v_updated.created_at,
    'updated_at', v_updated.updated_at
  );
END;
$$;

-- 9. Eliminar usuario (bloquea auto-eliminación y último administrador; no afecta contenido)
CREATE OR REPLACE FUNCTION public.admin_delete_user(
  p_token TEXT,
  p_user_id TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_actor_id TEXT;
  v_total INTEGER;
BEGIN
  v_actor_id := public._admin_require_session(p_token);

  IF p_user_id = v_actor_id THEN
    RAISE EXCEPTION 'No podés eliminar tu propio usuario en sesión.';
  END IF;

  SELECT COUNT(*) INTO v_total FROM public.admin_users;
  IF v_total <= 1 THEN
    RAISE EXCEPTION 'Debe quedar al menos un usuario administrador.';
  END IF;

  DELETE FROM public.admin_users WHERE id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Usuario no encontrado.';
  END IF;

  RETURN TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION
  public.admin_auth_status(),
  public.admin_bootstrap_first_user(TEXT, TEXT, TEXT),
  public.admin_login(TEXT, TEXT),
  public.admin_validate_session(TEXT),
  public.admin_logout(TEXT),
  public.admin_list_users(TEXT),
  public.admin_create_user(TEXT, TEXT, TEXT, TEXT),
  public.admin_update_user(TEXT, TEXT, TEXT, TEXT, TEXT),
  public.admin_delete_user(TEXT, TEXT)
TO anon, authenticated;
