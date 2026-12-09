-- Migración idempotente: control de visibilidad para productos publicados y no publicados
-- 1) Asegura la columna enabled con default true (sin ocultar productos existentes ni nuevos).
-- 2) Restringe el SELECT público anónimo y de usuarios sin perfil admin solo a productos publicados (enabled = true),
--    manteniendo acceso completo únicamente para administradores registrados en public.admin_profiles.
-- 3) Reemplaza la policy permisiva "Allow manage products" para que solo administradores puedan escribir/borrar.

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS enabled boolean NOT NULL DEFAULT true;

ALTER TABLE public.products
  ALTER COLUMN enabled SET DEFAULT true;

DROP POLICY IF EXISTS "Allow public select on products" ON public.products;
DROP POLICY IF EXISTS "Allow manage products" ON public.products;
DROP POLICY IF EXISTS "Admins can manage products" ON public.products;

CREATE POLICY "Allow public select on products"
  ON public.products
  FOR SELECT
  TO anon, authenticated
  USING (
    enabled = true
    OR EXISTS (
      SELECT 1
      FROM public.admin_profiles ap
      WHERE ap.user_id = auth.uid()
    )
  );

CREATE POLICY "Admins can manage products"
  ON public.products
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.admin_profiles ap
      WHERE ap.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.admin_profiles ap
      WHERE ap.user_id = auth.uid()
    )
  );
