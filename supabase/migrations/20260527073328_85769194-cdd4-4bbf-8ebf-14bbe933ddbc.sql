
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'trial',
  ADD COLUMN IF NOT EXISTS exports_used integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS quotations_generated integer NOT NULL DEFAULT 0;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_plan_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_plan_check CHECK (plan IN ('trial', 'full'));

-- Backfill: existing active members with a workspace are full users
UPDATE public.profiles SET plan = 'full' WHERE status = 'active' AND org_id IS NOT NULL;

-- Replace signup trigger: auto-create a trial profile immediately
CREATE OR REPLACE FUNCTION public.handle_new_user_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  meta jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
BEGIN
  INSERT INTO public.profiles (id, full_name, email, phone, status, plan)
  VALUES (
    NEW.id,
    COALESCE(meta->>'full_name', ''),
    NEW.email,
    meta->>'phone',
    'active',
    'trial'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_signup();
