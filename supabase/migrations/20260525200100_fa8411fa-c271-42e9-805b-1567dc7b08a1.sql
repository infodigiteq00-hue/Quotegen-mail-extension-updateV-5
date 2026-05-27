
-- Enums
CREATE TYPE public.doc_type AS ENUM (
  'quotation','sales_invoice','purchase_invoice','purchase_order',
  'proforma_invoice','delivery_challan','work_order','dispatch_document'
);

CREATE TYPE public.doc_status AS ENUM (
  'draft','sent','under_discussion','revised','approved',
  'converted_po','converted_invoice','closed','rejected'
);

-- documents
CREATE TABLE public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL,
  doc_type public.doc_type NOT NULL DEFAULT 'quotation',
  doc_no text NOT NULL,
  title text,
  status public.doc_status NOT NULL DEFAULT 'draft',
  currency text DEFAULT 'INR',
  subtotal numeric DEFAULT 0,
  tax numeric DEFAULT 0,
  freight numeric DEFAULT 0,
  total numeric DEFAULT 0,
  client_name text,
  company_name text,
  contact_person text,
  phone text,
  email text,
  gst_no text,
  project_name text,
  rfq_ref text,
  payment_terms text,
  delivery_terms text,
  validity date,
  doc_date date DEFAULT (now()::date),
  prepared_by uuid,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  parent_id uuid REFERENCES public.documents(id) ON DELETE SET NULL,
  revision_of uuid REFERENCES public.documents(id) ON DELETE SET NULL,
  revision_no integer NOT NULL DEFAULT 0,
  exported_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_documents_org ON public.documents(org_id, updated_at DESC);
CREATE INDEX idx_documents_org_type_status ON public.documents(org_id, doc_type, status);
CREATE INDEX idx_documents_parent ON public.documents(parent_id);
CREATE INDEX idx_documents_revision ON public.documents(revision_of);
CREATE UNIQUE INDEX idx_documents_org_docno ON public.documents(org_id, doc_no);

CREATE TRIGGER trg_documents_updated_at
  BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "org members read documents" ON public.documents
  FOR SELECT TO authenticated
  USING (org_id = public.get_user_org(auth.uid()) OR public.is_super_admin(auth.uid()));

CREATE POLICY "org members insert documents" ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (org_id = public.get_user_org(auth.uid()));

CREATE POLICY "org members update documents" ON public.documents
  FOR UPDATE TO authenticated
  USING (org_id = public.get_user_org(auth.uid()))
  WITH CHECK (org_id = public.get_user_org(auth.uid()));

CREATE POLICY "org members delete documents" ON public.documents
  FOR DELETE TO authenticated
  USING (org_id = public.get_user_org(auth.uid()));

-- document_status_history
CREATE TABLE public.document_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  from_status public.doc_status,
  to_status public.doc_status NOT NULL,
  note text,
  changed_by uuid,
  changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_dsh_document ON public.document_status_history(document_id, changed_at DESC);

ALTER TABLE public.document_status_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "org members read history" ON public.document_status_history
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.documents d
    WHERE d.id = document_id
      AND (d.org_id = public.get_user_org(auth.uid()) OR public.is_super_admin(auth.uid()))
  ));

CREATE POLICY "org members insert history" ON public.document_status_history
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.documents d
    WHERE d.id = document_id
      AND d.org_id = public.get_user_org(auth.uid())
  ));

-- doc_sequences
CREATE TABLE public.doc_sequences (
  org_id uuid NOT NULL,
  doc_type public.doc_type NOT NULL,
  year integer NOT NULL,
  last_no integer NOT NULL DEFAULT 0,
  PRIMARY KEY (org_id, doc_type, year)
);

ALTER TABLE public.doc_sequences ENABLE ROW LEVEL SECURITY;
-- no direct policies; accessed only via SECURITY DEFINER function

CREATE OR REPLACE FUNCTION public.next_doc_no(_org_id uuid, _doc_type public.doc_type)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  y integer := EXTRACT(YEAR FROM now())::int;
  n integer;
  prefix text;
BEGIN
  -- verify caller belongs to org (or is super admin)
  IF NOT (public.get_user_org(auth.uid()) = _org_id OR public.is_super_admin(auth.uid())) THEN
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
