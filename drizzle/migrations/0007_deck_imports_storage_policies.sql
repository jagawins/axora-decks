CREATE POLICY "Users can upload their own deck imports" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'deck-imports' AND (select auth.uid())::text = (storage.foldername(name))[1]);
CREATE POLICY "Users can read their own deck imports" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'deck-imports' AND (select auth.uid())::text = (storage.foldername(name))[1]);
CREATE POLICY "Users can delete their own deck imports" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'deck-imports' AND (select auth.uid())::text = (storage.foldername(name))[1]);