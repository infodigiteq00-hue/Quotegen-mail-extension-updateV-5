
-- Products table: restrict writes to authenticated users
DROP POLICY IF EXISTS "anyone can insert products" ON public.products;
DROP POLICY IF EXISTS "anyone can update products" ON public.products;
DROP POLICY IF EXISTS "anyone can delete products" ON public.products;

CREATE POLICY "authenticated can insert products"
ON public.products FOR INSERT TO authenticated
WITH CHECK (true);

CREATE POLICY "authenticated can update products"
ON public.products FOR UPDATE TO authenticated
USING (true) WITH CHECK (true);

CREATE POLICY "authenticated can delete products"
ON public.products FOR DELETE TO authenticated
USING (true);

-- Storage: restrict product-images writes to authenticated users
DROP POLICY IF EXISTS "product-images public insert" ON storage.objects;
DROP POLICY IF EXISTS "product-images public update" ON storage.objects;
DROP POLICY IF EXISTS "product-images public delete" ON storage.objects;

CREATE POLICY "product-images authenticated insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'product-images');

CREATE POLICY "product-images authenticated update"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'product-images')
WITH CHECK (bucket_id = 'product-images');

CREATE POLICY "product-images authenticated delete"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'product-images');
