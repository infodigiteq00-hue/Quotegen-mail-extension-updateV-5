CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION private.is_super_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = 'super_admin'
  )
$$;

CREATE OR REPLACE FUNCTION private.get_user_org(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT org_id FROM public.profiles WHERE id = _user_id AND status = 'active'
$$;

CREATE OR REPLACE FUNCTION private.is_org_admin(_user_id uuid, _org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND org_id = _org_id AND role = 'firm_admin'
  )
$$;

CREATE OR REPLACE FUNCTION private.is_active_member(_user_id uuid, _org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = _user_id AND org_id = _org_id AND status = 'active'
  )
$$;

REVOKE EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.is_super_admin(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.get_user_org(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.is_org_admin(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION private.is_active_member(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_super_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.get_user_org(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_org_admin(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_active_member(uuid, uuid) TO authenticated;

DROP POLICY IF EXISTS "members read own org" ON public.organizations;
DROP POLICY IF EXISTS "super_admin manages orgs" ON public.organizations;
DROP POLICY IF EXISTS "firm_admin updates own org" ON public.organizations;
CREATE POLICY "members read own org" ON public.organizations FOR SELECT TO authenticated
  USING (id = private.get_user_org(auth.uid()) OR private.is_super_admin(auth.uid()));
CREATE POLICY "super_admin manages orgs" ON public.organizations FOR ALL TO authenticated
  USING (private.is_super_admin(auth.uid())) WITH CHECK (private.is_super_admin(auth.uid()));
CREATE POLICY "firm_admin updates own org" ON public.organizations FOR UPDATE TO authenticated
  USING (private.is_org_admin(auth.uid(), id)) WITH CHECK (private.is_org_admin(auth.uid(), id));

DROP POLICY IF EXISTS "self read profile" ON public.profiles;
DROP POLICY IF EXISTS "org members read each other" ON public.profiles;
DROP POLICY IF EXISTS "super_admin read all profiles" ON public.profiles;
DROP POLICY IF EXISTS "self update profile" ON public.profiles;
DROP POLICY IF EXISTS "firm_admin updates org members" ON public.profiles;
DROP POLICY IF EXISTS "super_admin updates any profile" ON public.profiles;
CREATE POLICY "self read profile" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid());
CREATE POLICY "org members read each other" ON public.profiles FOR SELECT TO authenticated
  USING (org_id IS NOT NULL AND org_id = private.get_user_org(auth.uid()));
CREATE POLICY "super_admin read all profiles" ON public.profiles FOR SELECT TO authenticated
  USING (private.is_super_admin(auth.uid()));
CREATE POLICY "self update profile" ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid() AND org_id IS NOT DISTINCT FROM (SELECT org_id FROM public.profiles WHERE id = auth.uid()));
CREATE POLICY "firm_admin updates org members" ON public.profiles FOR UPDATE TO authenticated
  USING (org_id IS NOT NULL AND private.is_org_admin(auth.uid(), org_id))
  WITH CHECK (org_id IS NOT NULL AND private.is_org_admin(auth.uid(), org_id));
CREATE POLICY "super_admin updates any profile" ON public.profiles FOR UPDATE TO authenticated
  USING (private.is_super_admin(auth.uid())) WITH CHECK (private.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "self read own roles" ON public.user_roles;
DROP POLICY IF EXISTS "firm_admin reads org roles" ON public.user_roles;
DROP POLICY IF EXISTS "super_admin reads all roles" ON public.user_roles;
CREATE POLICY "self read own roles" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "firm_admin reads org roles" ON public.user_roles FOR SELECT TO authenticated
  USING (org_id IS NOT NULL AND private.is_org_admin(auth.uid(), org_id));
CREATE POLICY "super_admin reads all roles" ON public.user_roles FOR SELECT TO authenticated
  USING (private.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "self reads own request" ON public.onboarding_requests;
DROP POLICY IF EXISTS "super_admin reads all requests" ON public.onboarding_requests;
DROP POLICY IF EXISTS "super_admin updates requests" ON public.onboarding_requests;
CREATE POLICY "self reads own request" ON public.onboarding_requests FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "super_admin reads all requests" ON public.onboarding_requests FOR SELECT TO authenticated
  USING (private.is_super_admin(auth.uid()));
CREATE POLICY "super_admin updates requests" ON public.onboarding_requests FOR UPDATE TO authenticated
  USING (private.is_super_admin(auth.uid())) WITH CHECK (private.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "firm_admin manages invites" ON public.organization_invites;
DROP POLICY IF EXISTS "super_admin reads invites" ON public.organization_invites;
CREATE POLICY "firm_admin manages invites" ON public.organization_invites FOR ALL TO authenticated
  USING (private.is_org_admin(auth.uid(), org_id))
  WITH CHECK (private.is_org_admin(auth.uid(), org_id));
CREATE POLICY "super_admin reads invites" ON public.organization_invites FOR SELECT TO authenticated
  USING (private.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "org members read products" ON public.products;
DROP POLICY IF EXISTS "org members insert products" ON public.products;
DROP POLICY IF EXISTS "org members update products" ON public.products;
DROP POLICY IF EXISTS "firm_admin deletes products" ON public.products;
DROP POLICY IF EXISTS "super_admin all products" ON public.products;
CREATE POLICY "org members read products" ON public.products FOR SELECT TO authenticated
  USING (org_id IS NOT NULL AND org_id = private.get_user_org(auth.uid()));
CREATE POLICY "org members insert products" ON public.products FOR INSERT TO authenticated
  WITH CHECK (org_id IS NOT NULL AND org_id = private.get_user_org(auth.uid()));
CREATE POLICY "org members update products" ON public.products FOR UPDATE TO authenticated
  USING (org_id IS NOT NULL AND org_id = private.get_user_org(auth.uid()))
  WITH CHECK (org_id IS NOT NULL AND org_id = private.get_user_org(auth.uid()));
CREATE POLICY "firm_admin deletes products" ON public.products FOR DELETE TO authenticated
  USING (org_id IS NOT NULL AND private.is_org_admin(auth.uid(), org_id));
CREATE POLICY "super_admin all products" ON public.products FOR ALL TO authenticated
  USING (private.is_super_admin(auth.uid())) WITH CHECK (private.is_super_admin(auth.uid()));

DROP POLICY IF EXISTS "org reads own product images" ON storage.objects;
DROP POLICY IF EXISTS "org uploads product images" ON storage.objects;
DROP POLICY IF EXISTS "org updates product images" ON storage.objects;
DROP POLICY IF EXISTS "firm_admin deletes product images" ON storage.objects;
CREATE POLICY "org reads own product images" ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1]::uuid = private.get_user_org(auth.uid())
  );
CREATE POLICY "org uploads product images" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1]::uuid = private.get_user_org(auth.uid())
  );
CREATE POLICY "org updates product images" ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1]::uuid = private.get_user_org(auth.uid())
  );
CREATE POLICY "firm_admin deletes product images" ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'product-images'
    AND private.is_org_admin(auth.uid(), (storage.foldername(name))[1]::uuid)
  );

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_super_admin(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_user_org(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_org_admin(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_active_member(uuid, uuid) FROM PUBLIC, anon, authenticated;