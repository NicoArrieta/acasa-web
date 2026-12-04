-- Migración: Catálogo de proveedores y relación opcional con productos (integrado con Supabase Auth RLS)
-- Proyecto: Acasa Web (rtjdydvndaqrokaaqcqh)
-- Idempotente y no destructiva:
--   - Crea public.suppliers con unicidad de slug y nombre normalizado (lower(btrim(name))).
--   - Agrega public.products.supplier_id (nullable, ON DELETE SET NULL) e índice.
--   - Los productos existentes conservan supplier_id = NULL.
--   - Seguridad: public.suppliers queda completamente restringida a administradores autenticados
--     (public.is_acasa_admin() = true). anon no tiene ningún permiso sobre public.suppliers.
--   - public.products mantiene SELECT público para la tienda (sin mostrar proveedor) y escrituras
--     (incluido supplier_id) únicamente para administradores vía 20261204020000_admin_auth_rls.sql.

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

-- Permisos / RLS exclusivos para administradores autenticados en public.suppliers
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.suppliers FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.suppliers TO authenticated;

DROP POLICY IF EXISTS suppliers_anon_select ON public.suppliers;
DROP POLICY IF EXISTS suppliers_anon_insert ON public.suppliers;
DROP POLICY IF EXISTS suppliers_anon_update ON public.suppliers;
DROP POLICY IF EXISTS suppliers_anon_delete ON public.suppliers;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'suppliers' AND policyname = 'suppliers_admin_select'
  ) THEN
    CREATE POLICY suppliers_admin_select
      ON public.suppliers FOR SELECT TO authenticated
      USING (public.is_acasa_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'suppliers' AND policyname = 'suppliers_admin_insert'
  ) THEN
    CREATE POLICY suppliers_admin_insert
      ON public.suppliers FOR INSERT TO authenticated
      WITH CHECK (public.is_acasa_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'suppliers' AND policyname = 'suppliers_admin_update'
  ) THEN
    CREATE POLICY suppliers_admin_update
      ON public.suppliers FOR UPDATE TO authenticated
      USING (public.is_acasa_admin())
      WITH CHECK (public.is_acasa_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'suppliers' AND policyname = 'suppliers_admin_delete'
  ) THEN
    CREATE POLICY suppliers_admin_delete
      ON public.suppliers FOR DELETE TO authenticated
      USING (public.is_acasa_admin());
  END IF;
END $$;
