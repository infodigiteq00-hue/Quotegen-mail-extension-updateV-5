DROP POLICY IF EXISTS "firm_admin inserts branding" ON public.org_branding;
DROP POLICY IF EXISTS "firm_admin updates branding" ON public.org_branding;

CREATE POLICY "org members insert branding"
ON public.org_branding
FOR INSERT
TO authenticated
WITH CHECK (
  org_id = private.get_user_org(auth.uid())
  OR private.is_super_admin(auth.uid())
);

CREATE POLICY "org members update branding"
ON public.org_branding
FOR UPDATE
TO authenticated
USING (
  org_id = private.get_user_org(auth.uid())
  OR private.is_super_admin(auth.uid())
)
WITH CHECK (
  org_id = private.get_user_org(auth.uid())
  OR private.is_super_admin(auth.uid())
);