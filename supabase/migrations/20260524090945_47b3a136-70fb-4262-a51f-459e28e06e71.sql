
CREATE OR REPLACE FUNCTION public.handle_new_user_signup()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  meta jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  company text := NULLIF(meta->>'company_name', '');
BEGIN
  -- Only create onboarding request if signup includes company info
  IF company IS NOT NULL THEN
    INSERT INTO public.onboarding_requests (
      user_id, full_name, email, phone, company_name, industry, team_size, status
    ) VALUES (
      NEW.id,
      COALESCE(meta->>'full_name', ''),
      NEW.email,
      meta->>'phone',
      company,
      meta->>'industry',
      meta->>'team_size',
      'pending'
    );
  END IF;
  RETURN NEW;
END $$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user_signup() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_signup();
