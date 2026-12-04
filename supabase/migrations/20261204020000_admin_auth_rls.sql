-- Migración: Helper de rol admin (Supabase Auth) y endurecimiento de RLS en products, media_library, storage.objects y analytics_events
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

-- ---------------------------------------------------------------------------
-- 1. public.products: lectura pública para la tienda, escrituras solo admin
-- ---------------------------------------------------------------------------
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow manage products" ON public.products;
DROP POLICY IF EXISTS "Allow public select on products" ON public.products;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.products FROM anon;
GRANT SELECT ON TABLE public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.products TO authenticated;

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

-- ---------------------------------------------------------------------------
-- 2. public.media_library: lectura pública, escrituras solo admin
-- ---------------------------------------------------------------------------
ALTER TABLE public.media_library ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read on media_library" ON public.media_library;
DROP POLICY IF EXISTS "Allow public insert on media_library" ON public.media_library;
DROP POLICY IF EXISTS "Allow public update on media_library" ON public.media_library;
DROP POLICY IF EXISTS "Allow public delete on media_library" ON public.media_library;

REVOKE ALL ON TABLE public.media_library FROM anon;
GRANT SELECT ON TABLE public.media_library TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.media_library TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'media_library' AND policyname = 'media_library_public_select'
  ) THEN
    CREATE POLICY media_library_public_select
      ON public.media_library FOR SELECT TO anon, authenticated USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'media_library' AND policyname = 'media_library_admin_insert'
  ) THEN
    CREATE POLICY media_library_admin_insert
      ON public.media_library FOR INSERT TO authenticated
      WITH CHECK (public.is_acasa_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'media_library' AND policyname = 'media_library_admin_update'
  ) THEN
    CREATE POLICY media_library_admin_update
      ON public.media_library FOR UPDATE TO authenticated
      USING (public.is_acasa_admin())
      WITH CHECK (public.is_acasa_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'media_library' AND policyname = 'media_library_admin_delete'
  ) THEN
    CREATE POLICY media_library_admin_delete
      ON public.media_library FOR DELETE TO authenticated
      USING (public.is_acasa_admin());
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 3. storage.objects (bucket 'media'): lectura pública, escrituras solo admin
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public Access Media" ON storage.objects;
DROP POLICY IF EXISTS "Public Insert Media" ON storage.objects;
DROP POLICY IF EXISTS "Public Update Media" ON storage.objects;
DROP POLICY IF EXISTS "Public Delete Media" ON storage.objects;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'media_storage_public_select'
  ) THEN
    CREATE POLICY media_storage_public_select
      ON storage.objects FOR SELECT TO anon, authenticated
      USING (bucket_id = 'media');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'media_storage_admin_insert'
  ) THEN
    CREATE POLICY media_storage_admin_insert
      ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (bucket_id = 'media' AND public.is_acasa_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'media_storage_admin_update'
  ) THEN
    CREATE POLICY media_storage_admin_update
      ON storage.objects FOR UPDATE TO authenticated
      USING (bucket_id = 'media' AND public.is_acasa_admin())
      WITH CHECK (bucket_id = 'media' AND public.is_acasa_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'media_storage_admin_delete'
  ) THEN
    CREATE POLICY media_storage_admin_delete
      ON storage.objects FOR DELETE TO authenticated
      USING (bucket_id = 'media' AND public.is_acasa_admin());
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 4. public.analytics_events: INSERT público para tracking, SELECT solo admin
-- ---------------------------------------------------------------------------
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow reading analytics" ON public.analytics_events;

REVOKE SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.analytics_events FROM anon;
REVOKE UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.analytics_events FROM authenticated;
GRANT INSERT ON TABLE public.analytics_events TO anon, authenticated;
GRANT SELECT ON TABLE public.analytics_events TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'analytics_events' AND policyname = 'Allow public anon to insert analytics'
  ) THEN
    CREATE POLICY "Allow public anon to insert analytics"
      ON public.analytics_events FOR INSERT TO anon, authenticated
      WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'analytics_events' AND policyname = 'analytics_events_admin_select'
  ) THEN
    CREATE POLICY analytics_events_admin_select
      ON public.analytics_events FOR SELECT TO authenticated
      USING (public.is_acasa_admin());
  END IF;
END $$;
