
REVOKE EXECUTE ON FUNCTION public.next_doc_no(uuid, public.doc_type) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.next_doc_no(uuid, public.doc_type) TO authenticated;

-- doc_sequences: deny-all explicit policy (only SECURITY DEFINER fn touches it)
CREATE POLICY "no direct access to doc_sequences" ON public.doc_sequences
  FOR ALL TO authenticated
  USING (false) WITH CHECK (false);
