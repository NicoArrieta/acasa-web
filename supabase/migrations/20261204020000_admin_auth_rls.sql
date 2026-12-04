-- Migración: Helper de rol admin (Supabase Auth) y políticas RLS en products
-- Proyecto: Acasa Web (rtjdydvndaqrokaaqcqh)
-- Idempotente y no destructiva.
-- IMPORTANTE (Seguridad en Supabase Auth):
--   - Deshabilitar el registro público de usuarios ("Disable new user signups") en
--     Authentication -> Providers -> Email / Settings de Supabase.
--   - Los administradores se crean únicamente desde servidor con SUPABASE_SERVICE_ROLE_KEY
--     (scripts/create-initial-admin.mjs para el primero, y Edge Function admin-users para los siguientes).
--   - Ninguna tabla de contenido tiene ON DELETE CASCADE hacia auth.users.

CREATE OR REPLACE FUNCTION public.is_acasa_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT auth.role() = 'authenticated'
     AND coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin';
$$;

GRANT EXECUTE ON FUNCTION public.is_acasa_admin() TO anon, authenticated;

-- Proteger escrituras en public.products solo para administradores autenticados,
-- manteniendo lectura pública para la tienda (anon y authenticated).
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'products' AND policyname = 'products_public_select'
  ) THEN
    CREATE POLICY products_public_select
      ON public.products FOR SELECT TO anon, authenticated USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'products' AND policyname = 'products_admin_insert'
  ) THEN
    CREATE POLICY products_admin_insert
      ON public.products FOR INSERT TO authenticated
      WITH CHECK (public.is_acasa_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'products' AND policyname = 'products_admin_update'
  ) THEN
    CREATE POLICY products_admin_update
      ON public.products FOR UPDATE TO authenticated
      USING (public.is_acasa_admin())
      WITH CHECK (public.is_acasa_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'products' AND policyname = 'products_admin_delete'
  ) THEN
    CREATE POLICY products_admin_delete
      ON public.products FOR DELETE TO authenticated
      USING (public.is_acasa_admin());
  END IF;
END $$;

GRANT SELECT ON TABLE public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.products TO authenticated;
