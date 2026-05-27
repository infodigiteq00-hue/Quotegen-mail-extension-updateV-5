
-- ============================================================
-- QuoteGen multi-tenant foundation
-- ============================================================

-- Enums
CREATE TYPE public.app_role AS ENUM ('super_admin', 'firm_admin', 'member');
CREATE TYPE public.org_status AS ENUM ('pending', 'active', 'suspended', 'rejected');
CREATE TYPE public.profile_status AS ENUM ('pending', 'active', 'inactive');
CREATE TYPE public.onboarding_status AS ENUM ('pending', 'approved', 'rejected', 'needs_info');

-- Shared updated_at trigger fn
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

-- ============================================================
-- organizations
-- ============================================================
CREATE TABLE public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  industry text,
  team_size text,
  status public.org_status NOT NULL DEFAULT 'pending',
  approved_at timestamptz,
  approved_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_organizations_updated BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- profiles (id = auth.uid)
-- ============================================================
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  org_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  full_name text,
  email text,
  phone text,
  status public.profile_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE INDEX idx_profiles_org ON public.profiles(org_id);

-- ============================================================
-- user_roles  (SECURITY-CRITICAL: separate table, never on profiles)
-- ============================================================
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  org_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, org_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_user_roles_user ON public.user_roles(user_id);
CREATE INDEX idx_user_roles_org ON public.user_roles(org_id);

-- ============================================================
-- onboarding_requests
-- ============================================================
CREATE TABLE public.onboarding_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text,
  company_name text NOT NULL,
  industry text,
  team_size text,
  status public.onboarding_status NOT NULL DEFAULT 'pending',
  notes text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.onboarding_requests ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_onboarding_updated BEFORE UPDATE ON public.onboarding_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- organization_invites
-- ============================================================
CREATE TABLE public.organization_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email text NOT NULL,
  role public.app_role NOT NULL DEFAULT 'member',
  token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(24), 'hex'),
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  accepted_at timestamptz,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.organization_invites ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_invites_org ON public.organization_invites(org_id);
CREATE INDEX idx_invites_email ON public.organization_invites(lower(email));

-- ============================================================
-- Security-definer helpers (no recursion in RLS)
-- ============================================================
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'super_admin')
$$;

CREATE OR REPLACE FUNCTION public.get_user_org(_user_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT org_id FROM public.profiles WHERE id = _user_id AND status = 'active'
$$;

CREATE OR REPLACE FUNCTION public.is_org_admin(_user_id uuid, _org_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND org_id = _org_id AND role = 'firm_admin'
  )
$$;

CREATE OR REPLACE FUNCTION public.is_active_member(_user_id uuid, _org_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = _user_id AND org_id = _org_id AND status = 'active'
  )
$$;

-- ============================================================
-- RLS: organizations
-- ============================================================
CREATE POLICY "members read own org" ON public.organizations FOR SELECT TO authenticated
  USING (id = public.get_user_org(auth.uid()) OR public.is_super_admin(auth.uid()));
CREATE POLICY "super_admin manages orgs" ON public.organizations FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid())) WITH CHECK (public.is_super_admin(auth.uid()));
CREATE POLICY "firm_admin updates own org" ON public.organizations FOR UPDATE TO authenticated
  USING (public.is_org_admin(auth.uid(), id)) WITH CHECK (public.is_org_admin(auth.uid(), id));

-- ============================================================
-- RLS: profiles
-- ============================================================
CREATE POLICY "self read profile" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid());
CREATE POLICY "org members read each other" ON public.profiles FOR SELECT TO authenticated
  USING (org_id IS NOT NULL AND org_id = public.get_user_org(auth.uid()));
CREATE POLICY "super_admin read all profiles" ON public.profiles FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));
CREATE POLICY "self update profile" ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid()) WITH CHECK (id = auth.uid() AND org_id IS NOT DISTINCT FROM (SELECT org_id FROM public.profiles WHERE id = auth.uid()));
CREATE POLICY "firm_admin updates org members" ON public.profiles FOR UPDATE TO authenticated
  USING (org_id IS NOT NULL AND public.is_org_admin(auth.uid(), org_id))
  WITH CHECK (org_id IS NOT NULL AND public.is_org_admin(auth.uid(), org_id));
CREATE POLICY "super_admin updates any profile" ON public.profiles FOR UPDATE TO authenticated
  USING (public.is_super_admin(auth.uid())) WITH CHECK (public.is_super_admin(auth.uid()));
-- No INSERT/DELETE for clients — handled by edge functions (service role)

-- ============================================================
-- RLS: user_roles  (read-only for clients; mutated by edge fns)
-- ============================================================
CREATE POLICY "self read own roles" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "firm_admin reads org roles" ON public.user_roles FOR SELECT TO authenticated
  USING (org_id IS NOT NULL AND public.is_org_admin(auth.uid(), org_id));
CREATE POLICY "super_admin reads all roles" ON public.user_roles FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));
-- INSERT/UPDATE/DELETE only via service role

-- ============================================================
-- RLS: onboarding_requests
-- ============================================================
CREATE POLICY "self reads own request" ON public.onboarding_requests FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "super_admin reads all requests" ON public.onboarding_requests FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));
CREATE POLICY "super_admin updates requests" ON public.onboarding_requests FOR UPDATE TO authenticated
  USING (public.is_super_admin(auth.uid())) WITH CHECK (public.is_super_admin(auth.uid()));
-- INSERT happens via edge function during signup (service role)

-- ============================================================
-- RLS: organization_invites
-- ============================================================
CREATE POLICY "firm_admin manages invites" ON public.organization_invites FOR ALL TO authenticated
  USING (public.is_org_admin(auth.uid(), org_id))
  WITH CHECK (public.is_org_admin(auth.uid(), org_id));
CREATE POLICY "super_admin reads invites" ON public.organization_invites FOR SELECT TO authenticated
  USING (public.is_super_admin(auth.uid()));

-- ============================================================
-- products: add org_id + tenant-isolated policies
-- ============================================================
ALTER TABLE public.products ADD COLUMN org_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE;
CREATE INDEX idx_products_org ON public.products(org_id);

-- Drop old permissive policies
DROP POLICY IF EXISTS "authenticated can delete products" ON public.products;
DROP POLICY IF EXISTS "authenticated can insert products" ON public.products;
DROP POLICY IF EXISTS "authenticated can update products" ON public.products;
DROP POLICY IF EXISTS "products are publicly readable" ON public.products;

CREATE POLICY "org members read products" ON public.products FOR SELECT TO authenticated
  USING (org_id IS NOT NULL AND org_id = public.get_user_org(auth.uid()));
CREATE POLICY "org members insert products" ON public.products FOR INSERT TO authenticated
  WITH CHECK (org_id IS NOT NULL AND org_id = public.get_user_org(auth.uid()));
CREATE POLICY "org members update products" ON public.products FOR UPDATE TO authenticated
  USING (org_id IS NOT NULL AND org_id = public.get_user_org(auth.uid()))
  WITH CHECK (org_id IS NOT NULL AND org_id = public.get_user_org(auth.uid()));
CREATE POLICY "firm_admin deletes products" ON public.products FOR DELETE TO authenticated
  USING (org_id IS NOT NULL AND public.is_org_admin(auth.uid(), org_id));
CREATE POLICY "super_admin all products" ON public.products FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid())) WITH CHECK (public.is_super_admin(auth.uid()));

-- ============================================================
-- Storage: lock down product-images to org-scoped paths
-- Path convention: {org_id}/{filename}
-- ============================================================
UPDATE storage.buckets SET public = false WHERE id = 'product-images';

DROP POLICY IF EXISTS "Public read product-images" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload product-images" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can update product-images" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can delete product-images" ON storage.objects;

CREATE POLICY "org reads own product images" ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1]::uuid = public.get_user_org(auth.uid())
  );
CREATE POLICY "org uploads product images" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1]::uuid = public.get_user_org(auth.uid())
  );
CREATE POLICY "org updates product images" ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (storage.foldername(name))[1]::uuid = public.get_user_org(auth.uid())
  );
CREATE POLICY "firm_admin deletes product images" ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'product-images'
    AND public.is_org_admin(auth.uid(), (storage.foldername(name))[1]::uuid)
  );
