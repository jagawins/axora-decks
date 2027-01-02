DROP POLICY IF EXISTS "Brand logos are publicly readable by path" ON storage.objects;
DROP POLICY IF EXISTS "Brand logos are publicly accessible" ON storage.objects;

CREATE POLICY "Users can list their own brand logos"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'brand-logos'
  AND (select auth.uid())::text = (storage.foldername(name))[1]
);