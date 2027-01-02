-- Restrict the public brand-logos SELECT policy so that anonymous users
-- can read a specific logo file (needed for shared decks) but cannot
-- list the bucket's top-level folders, which would expose user IDs.
--
-- The original policy allowed SELECT on any row where bucket_id = 'brand-logos',
-- which lets an anonymous caller call storage.list('brand-logos') and see
-- every user-id folder. The replacement requires the path to contain a
-- slash (i.e. be a file inside a user folder, not the folder itself).

DROP POLICY IF EXISTS "Brand logos are publicly accessible" ON storage.objects;

CREATE POLICY "Brand logos are publicly readable by path"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'brand-logos'
  AND name LIKE '%/%'  -- must be a file inside a folder, not a folder listing
);
