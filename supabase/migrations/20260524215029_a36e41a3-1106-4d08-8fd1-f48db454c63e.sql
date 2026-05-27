CREATE OR REPLACE FUNCTION public.save_org_branding(_org_id uuid, _settings jsonb)
RETURNS public.org_branding
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  saved public.org_branding;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF NOT private.is_super_admin(auth.uid())
     AND private.get_user_org(auth.uid()) IS DISTINCT FROM _org_id THEN
    RAISE EXCEPTION 'Cannot save branding for another organization' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.org_branding (org_id, settings)
  VALUES (_org_id, COALESCE(_settings, '{}'::jsonb))
  ON CONFLICT (org_id) DO UPDATE
  SET settings = EXCLUDED.settings,
      updated_at = now()
  RETURNING * INTO saved;

  RETURN saved;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.save_org_branding(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_org_branding(uuid, jsonb) TO authenticated;