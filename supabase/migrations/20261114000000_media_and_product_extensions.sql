-- Migración idempotente de extensiones previas aplicadas en producción fuera de schema_migrations
-- Agrega columnas extendidas en public.products, crea public.media_library y asegura el bucket público 'media'.

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS entrega48hs boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_new_arrival boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS product_type text DEFAULT 'simple'::text,
  ADD COLUMN IF NOT EXISTS attributes jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS product_variations jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS categories jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS subcategories jsonb DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS public.media_library (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  alt text DEFAULT ''::text,
  url text NOT NULL,
  size_bytes bigint,
  width integer,
  height integer,
  mime_type text DEFAULT 'image/webp'::text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.media_library ENABLE ROW LEVEL SECURITY;

INSERT INTO storage.buckets (id, name, public)
VALUES ('media', 'media', true)
ON CONFLICT (id) DO NOTHING;
