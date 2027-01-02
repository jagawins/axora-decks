CREATE POLICY "Signed-in users can view active polls"
ON public.live_polls FOR SELECT TO authenticated
USING (is_active = true);