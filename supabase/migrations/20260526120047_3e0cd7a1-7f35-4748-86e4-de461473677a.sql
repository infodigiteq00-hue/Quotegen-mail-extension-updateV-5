ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS ai_matcher_enabled boolean NOT NULL DEFAULT false;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS ai_notes text;