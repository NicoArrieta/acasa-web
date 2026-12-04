-- Migración inicial ya registrada en producción (rtjdydvndaqrokaaqcqh)
-- Versión: 20261113152652_create_analytics_and_products_tables

CREATE TABLE IF NOT EXISTS public.analytics_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  linea text,
  path text NOT NULL,
  session_id text NOT NULL,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_analytics_created_at
  ON public.analytics_events (created_at);

CREATE INDEX IF NOT EXISTS idx_analytics_event_type
  ON public.analytics_events (event_type);

CREATE INDEX IF NOT EXISTS idx_analytics_linea
  ON public.analytics_events (linea);

ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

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
    WHERE schemaname = 'public' AND tablename = 'analytics_events' AND policyname = 'Allow reading analytics'
  ) THEN
    CREATE POLICY "Allow reading analytics"
      ON public.analytics_events FOR SELECT TO anon, authenticated
      USING (true);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.products (
  id text PRIMARY KEY,
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  sku text,
  short_description text,
  description text,
  regular_price numeric NOT NULL,
  sale_price numeric,
  category text NOT NULL,
  subcategory text,
  linea text DEFAULT 'practica',
  stock integer DEFAULT 10,
  featured boolean DEFAULT false,
  images jsonb DEFAULT '[]'::jsonb,
  variations jsonb DEFAULT '[]'::jsonb,
  dimensions jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'products' AND policyname = 'Allow public select on products'
  ) THEN
    CREATE POLICY "Allow public select on products"
      ON public.products FOR SELECT TO anon, authenticated
      USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'products' AND policyname = 'Allow manage products'
  ) THEN
    CREATE POLICY "Allow manage products"
      ON public.products FOR ALL TO anon, authenticated
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;
