
-- Extend products with application intelligence
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS industries text[] DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS media text[] DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS moc text[] DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS flow_min numeric,
  ADD COLUMN IF NOT EXISTS flow_max numeric,
  ADD COLUMN IF NOT EXISTS flow_unit text,
  ADD COLUMN IF NOT EXISTS pressure_min numeric,
  ADD COLUMN IF NOT EXISTS pressure_max numeric,
  ADD COLUMN IF NOT EXISTS pressure_unit text,
  ADD COLUMN IF NOT EXISTS temp_min numeric,
  ADD COLUMN IF NOT EXISTS temp_max numeric,
  ADD COLUMN IF NOT EXISTS certifications text[] DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS synonyms text[] DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS preferred boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS hazardous_ok boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS hygienic boolean DEFAULT false;

-- Feedback log
CREATE TABLE IF NOT EXISTS public.match_feedback (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  org_id uuid NOT NULL,
  document_id uuid,
  line_item_id text,
  suggested_product_id uuid,
  action text NOT NULL CHECK (action IN ('approved','edited','replaced','dismissed')),
  confidence numeric,
  requirement_snapshot jsonb,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.match_feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "org members read match_feedback"
  ON public.match_feedback FOR SELECT TO authenticated
  USING (org_id = private.get_user_org(auth.uid()) OR private.is_super_admin(auth.uid()));

CREATE POLICY "org members insert match_feedback"
  ON public.match_feedback FOR INSERT TO authenticated
  WITH CHECK (org_id = private.get_user_org(auth.uid()));

CREATE INDEX IF NOT EXISTS idx_match_feedback_org ON public.match_feedback(org_id);
CREATE INDEX IF NOT EXISTS idx_match_feedback_doc ON public.match_feedback(document_id);
