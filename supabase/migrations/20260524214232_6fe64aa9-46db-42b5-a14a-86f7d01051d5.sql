CREATE TABLE public.org_branding (
  org_id uuid PRIMARY KEY,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.org_branding ENABLE ROW LEVEL SECURITY;

CREATE POLICY "org members read branding"
ON public.org_branding FOR SELECT TO authenticated
USING (org_id = private.get_user_org(auth.uid()) OR private.is_super_admin(auth.uid()));

CREATE POLICY "firm_admin inserts branding"
ON public.org_branding FOR INSERT TO authenticated
WITH CHECK (private.is_org_admin(auth.uid(), org_id) OR private.is_super_admin(auth.uid()));

CREATE POLICY "firm_admin updates branding"
ON public.org_branding FOR UPDATE TO authenticated
USING (private.is_org_admin(auth.uid(), org_id) OR private.is_super_admin(auth.uid()))
WITH CHECK (private.is_org_admin(auth.uid(), org_id) OR private.is_super_admin(auth.uid()));

CREATE TRIGGER org_branding_set_updated_at
BEFORE UPDATE ON public.org_branding
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();