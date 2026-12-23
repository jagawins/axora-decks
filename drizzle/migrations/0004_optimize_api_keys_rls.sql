ALTER POLICY "Users can view their own keys" ON public.api_keys
  USING ((select auth.uid()) = user_id);
ALTER POLICY "Users can create keys" ON public.api_keys
  WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "Users can revoke their own keys" ON public.api_keys
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "Users can delete their own keys" ON public.api_keys
  USING ((select auth.uid()) = user_id);