-- Remove the super_admin bypass on products so super admins are scoped to their own org
-- in the normal app (Catalog). Cross-org visibility for super admins remains available
-- only through the /admin panel which uses service-role edge functions.
DROP POLICY IF EXISTS "super_admin all products" ON public.products;
