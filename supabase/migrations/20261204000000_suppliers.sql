-- Migración: Catálogo de proveedores y relación opcional con productos
-- Proyecto: Acasa Web (rtjdydvndaqrokaaqcqh)
-- Idempotente y no destructiva:
--   - Crea public.suppliers con unicidad de slug y nombre normalizado (lower(btrim(name))).
--   - Agrega public.products.supplier_id (nullable, ON DELETE SET NULL) e índice.
--   - Los productos existentes conservan supplier_id = NULL.
--   - Documentación de permisos: Acasa Web accede desde el cliente con SUPABASE_ANON_KEY
--     (al igual que products). Por eso se habilitan políticas RLS y GRANT únicamente sobre
--     public.suppliers para los roles anon y authenticated, sin modificar permisos ni RLS
--     de public.products ni de ninguna otra tabla existente.

CREATE TABLE IF NOT EXISTS public.suppliers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CONSTRAINT suppliers_name_not_empty CHECK (btrim(name) <> ''),
  slug TEXT NOT NULL CONSTRAINT suppliers_slug_not_empty CHECK (btrim(slug) <> ''),
  contact TEXT NULL,
  notes TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS suppliers_slug_unique_idx
  ON public.suppliers (slug);

CREATE UNIQUE INDEX IF NOT EXISTS suppliers_normalized_name_unique_idx
  ON public.suppliers (lower(btrim(name)));

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS supplier_id TEXT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'products_supplier_id_fkey'
      AND conrelid = 'public.products'::regclass
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_supplier_id_fkey
      FOREIGN KEY (supplier_id)
      REFERENCES public.suppliers(id)
      ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS products_supplier_id_idx
  ON public.products (supplier_id);

-- Permisos / RLS exclusivos de public.suppliers para acceso cliente (SUPABASE_ANON_KEY).
-- No altera permisos de public.products ni de otras tablas existentes.
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'suppliers' AND policyname = 'suppliers_anon_select'
  ) THEN
    CREATE POLICY suppliers_anon_select
      ON public.suppliers FOR SELECT TO anon, authenticated USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'suppliers' AND policyname = 'suppliers_anon_insert'
  ) THEN
    CREATE POLICY suppliers_anon_insert
      ON public.suppliers FOR INSERT TO anon, authenticated WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'suppliers' AND policyname = 'suppliers_anon_update'
  ) THEN
    CREATE POLICY suppliers_anon_update
      ON public.suppliers FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'suppliers' AND policyname = 'suppliers_anon_delete'
  ) THEN
    CREATE POLICY suppliers_anon_delete
      ON public.suppliers FOR DELETE TO anon, authenticated USING (true);
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.suppliers TO anon, authenticated;
