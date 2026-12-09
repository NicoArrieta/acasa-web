-- Migración idempotente: control de visibilidad para productos publicados y no publicados
-- 1) Asegura la columna enabled con default true (sin ocultar productos existentes ni nuevos).
-- 2) Restringe el SELECT público anónimo solo a productos publicados (enabled = true),
--    manteniendo acceso completo para usuarios autenticados (auth.uid() IS NOT NULL).

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS enabled boolean NOT NULL DEFAULT true;

ALTER TABLE public.products
  ALTER COLUMN enabled SET DEFAULT true;

DROP POLICY IF EXISTS "Allow public select on products" ON public.products;

CREATE POLICY "Allow public select on products"
  ON public.products
  FOR SELECT
  TO anon, authenticated
  USING (enabled = true OR auth.uid() IS NOT NULL);
