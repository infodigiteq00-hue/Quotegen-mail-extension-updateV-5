-- Allow signed-in users (trial included) to insert their own onboarding request
CREATE POLICY "self inserts own onboarding request"
ON public.onboarding_requests
FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());