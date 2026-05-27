
CREATE OR REPLACE FUNCTION public.next_doc_no(_org_id uuid, _doc_type public.doc_type)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  y integer := EXTRACT(YEAR FROM now())::int;
  n integer;
  prefix text;
BEGIN
  IF NOT (private.get_user_org(auth.uid()) = _org_id OR private.is_super_admin(auth.uid())) THEN
    RAISE EXCEPTION 'not authorized';
  END IF;

  INSERT INTO public.doc_sequences(org_id, doc_type, year, last_no)
  VALUES (_org_id, _doc_type, y, 1)
  ON CONFLICT (org_id, doc_type, year)
  DO UPDATE SET last_no = doc_sequences.last_no + 1
  RETURNING last_no INTO n;

  prefix := CASE _doc_type
    WHEN 'quotation' THEN 'QTN'
    WHEN 'sales_invoice' THEN 'INV'
    WHEN 'purchase_invoice' THEN 'PINV'
    WHEN 'purchase_order' THEN 'PO'
    WHEN 'proforma_invoice' THEN 'PI'
    WHEN 'delivery_challan' THEN 'DC'
    WHEN 'work_order' THEN 'WO'
    WHEN 'dispatch_document' THEN 'DSP'
  END;

  RETURN prefix || '-' || y::text || '-' || lpad(n::text, 4, '0');
END;
$$;

-- Also recreate the RLS policies on documents to use the existing private.* helpers (they were created against public.* which doesn't exist in this project)
DROP POLICY IF EXISTS "org members read documents" ON public.documents;
DROP POLICY IF EXISTS "org members insert documents" ON public.documents;
DROP POLICY IF EXISTS "org members update documents" ON public.documents;
DROP POLICY IF EXISTS "org members delete documents" ON public.documents;

CREATE POLICY "org members read documents" ON public.documents
  FOR SELECT TO authenticated
  USING (org_id = private.get_user_org(auth.uid()) OR private.is_super_admin(auth.uid()));

CREATE POLICY "org members insert documents" ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (org_id = private.get_user_org(auth.uid()));

CREATE POLICY "org members update documents" ON public.documents
  FOR UPDATE TO authenticated
  USING (org_id = private.get_user_org(auth.uid()))
  WITH CHECK (org_id = private.get_user_org(auth.uid()));

CREATE POLICY "org members delete documents" ON public.documents
  FOR DELETE TO authenticated
  USING (org_id = private.get_user_org(auth.uid()));

DROP POLICY IF EXISTS "org members read history" ON public.document_status_history;
DROP POLICY IF EXISTS "org members insert history" ON public.document_status_history;

CREATE POLICY "org members read history" ON public.document_status_history
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.documents d
    WHERE d.id = document_id
      AND (d.org_id = private.get_user_org(auth.uid()) OR private.is_super_admin(auth.uid()))
  ));

CREATE POLICY "org members insert history" ON public.document_status_history
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.documents d
    WHERE d.id = document_id
      AND d.org_id = private.get_user_org(auth.uid())
  ));
