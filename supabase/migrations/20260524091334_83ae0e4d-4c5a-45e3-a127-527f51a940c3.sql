
UPDATE storage.buckets SET public = true WHERE id = 'product-images';
-- No SELECT policy is added, so listing via the SDK remains blocked.
-- Writes/deletes remain locked to org members via the policies created earlier.
