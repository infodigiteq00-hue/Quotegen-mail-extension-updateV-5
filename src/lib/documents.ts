import { supabase } from "@/integrations/supabase/client";
import { Quotation, computeTotals } from "./quotation";

export type DocType =
  | "quotation"
  | "sales_invoice"
  | "purchase_invoice"
  | "purchase_order"
  | "proforma_invoice"
  | "delivery_challan"
  | "work_order"
  | "dispatch_document";

export type DocStatus =
  | "draft"
  | "sent"
  | "under_discussion"
  | "revised"
  | "approved"
  | "converted_po"
  | "converted_invoice"
  | "closed"
  | "rejected";

export const DOC_TYPE_LABEL: Record<DocType, string> = {
  quotation: "Quotation",
  sales_invoice: "Sales Invoice",
  purchase_invoice: "Purchase Invoice",
  purchase_order: "Purchase Order",
  proforma_invoice: "Proforma Invoice",
  delivery_challan: "Delivery Challan",
  work_order: "Work Order",
  dispatch_document: "Dispatch Document",
};

export const DOC_STATUS_LABEL: Record<DocStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  under_discussion: "Under Review",
  revised: "Revised",
  approved: "Approved",
  converted_po: "Converted to PO",
  converted_invoice: "Converted to Invoice",
  closed: "Closed",
  rejected: "Rejected",
};

// Conversion needs an explicit "approved items + terms" review only while the
// document is still being negotiated. Once it's already in the fulfilment
// pipeline (PO, invoice, challan, …) subsequent conversions reuse the data.
export const requiresConvertConfirmation = (docType: DocType) =>
  docType === "quotation" || docType === "proforma_invoice";

export const DOC_STATUS_TONE: Record<DocStatus, string> = {
  draft: "bg-neutral-100 text-neutral-700 border-neutral-200",
  sent: "bg-blue-50 text-blue-700 border-blue-200",
  under_discussion: "bg-amber-50 text-amber-700 border-amber-200",
  revised: "bg-purple-50 text-purple-700 border-purple-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  converted_po: "bg-indigo-50 text-indigo-700 border-indigo-200",
  converted_invoice: "bg-teal-50 text-teal-700 border-teal-200",
  closed: "bg-slate-100 text-slate-700 border-slate-200",
  rejected: "bg-rose-50 text-rose-700 border-rose-200",
};

export const CONVERT_TARGETS: { value: DocType; label: string }[] = [
  { value: "sales_invoice", label: "Sales Invoice" },
  { value: "purchase_invoice", label: "Purchase Invoice" },
  { value: "purchase_order", label: "Purchase Order" },
  { value: "proforma_invoice", label: "Proforma Invoice" },
  { value: "delivery_challan", label: "Delivery Challan" },
  { value: "work_order", label: "Work Order" },
  { value: "dispatch_document", label: "Dispatch Document" },
];

export interface DocumentRow {
  id: string;
  org_id: string;
  doc_type: DocType;
  doc_no: string;
  title: string | null;
  status: DocStatus;
  currency: string | null;
  subtotal: number;
  tax: number;
  freight: number;
  total: number;
  client_name: string | null;
  company_name: string | null;
  contact_person: string | null;
  phone: string | null;
  email: string | null;
  gst_no: string | null;
  project_name: string | null;
  rfq_ref: string | null;
  payment_terms: string | null;
  delivery_terms: string | null;
  validity: string | null;
  doc_date: string | null;
  prepared_by: string | null;
  payload: Quotation;
  parent_id: string | null;
  revision_of: string | null;
  revision_no: number;
  exported_at: string | null;
  created_at: string;
  updated_at: string;
}

const ROW_COLS =
  "id, org_id, doc_type, doc_no, title, status, currency, subtotal, tax, freight, total, client_name, company_name, contact_person, phone, email, gst_no, project_name, rfq_ref, payment_terms, delivery_terms, validity, doc_date, prepared_by, payload, parent_id, revision_of, revision_no, exported_at, created_at, updated_at";

export async function allocateDocNo(orgId: string, docType: DocType): Promise<string> {
  const { data, error } = await supabase.rpc("next_doc_no", { _org_id: orgId, _doc_type: docType });
  if (error) throw error;
  return data as string;
}

function deriveCols(q: Quotation) {
  const t = computeTotals(q);
  return {
    subtotal: t.subtotal,
    tax: t.tax,
    total: t.grand,
    currency: q.currency,
    title: q.subject || null,
    client_name: q.client.contact_person || null,
    company_name: q.client.company_name || null,
    contact_person: q.client.contact_person || null,
    phone: q.client.phone || null,
    email: q.client.email || null,
    payment_terms: q.terms.payment_terms || null,
    delivery_terms: q.terms.delivery_terms || null,
    validity: q.valid_until || null,
    doc_date: q.date || null,
  };
}

export async function saveDocument(opts: {
  orgId: string;
  id?: string | null;
  docType?: DocType;
  status?: DocStatus;
  q: Quotation;
  preparedBy?: string | null;
  gstNo?: string | null;
  projectName?: string | null;
  rfqRef?: string | null;
}): Promise<DocumentRow> {
  const docType = opts.docType || "quotation";
  if (opts.id) {
    const patch = {
      ...deriveCols(opts.q),
      payload: opts.q as unknown as never,
      ...(opts.status ? { status: opts.status } : {}),
      ...(opts.gstNo != null ? { gst_no: opts.gstNo } : {}),
      ...(opts.projectName != null ? { project_name: opts.projectName } : {}),
      ...(opts.rfqRef != null ? { rfq_ref: opts.rfqRef } : {}),
    };
    const { data, error } = await supabase
      .from("documents")
      .update(patch)
      .eq("id", opts.id)
      .select(ROW_COLS)
      .single();
    if (error) throw error;
    return data as unknown as DocumentRow;
  }
  // new doc — allocate doc_no
  const docNo = await allocateDocNo(opts.orgId, docType);
  const q = { ...opts.q, quote_no: docNo };
  const insert = {
    org_id: opts.orgId,
    doc_type: docType,
    doc_no: docNo,
    status: opts.status || "draft",
    prepared_by: opts.preparedBy || null,
    gst_no: opts.gstNo || null,
    project_name: opts.projectName || null,
    rfq_ref: opts.rfqRef || null,
    ...deriveCols(q),
    payload: q as unknown as never,
  };
  const { data, error } = await supabase.from("documents").insert(insert).select(ROW_COLS).single();
  if (error) throw error;
  return data as unknown as DocumentRow;
}

export async function listDocuments(orgId: string, opts?: {
  search?: string;
  status?: DocStatus | "all";
  docType?: DocType | "all";
  from?: string;
  to?: string;
  limit?: number;
}): Promise<DocumentRow[]> {
  let q = supabase.from("documents").select(ROW_COLS).eq("org_id", orgId).order("updated_at", { ascending: false });
  if (opts?.status && opts.status !== "all") q = q.eq("status", opts.status);
  if (opts?.docType && opts.docType !== "all") q = q.eq("doc_type", opts.docType);
  if (opts?.from) q = q.gte("doc_date", opts.from);
  if (opts?.to) q = q.lte("doc_date", opts.to);
  if (opts?.search) {
    const s = opts.search.replace(/[%,]/g, "");
    q = q.or(
      `doc_no.ilike.%${s}%,company_name.ilike.%${s}%,client_name.ilike.%${s}%,project_name.ilike.%${s}%,contact_person.ilike.%${s}%`,
    );
  }
  q = q.limit(opts?.limit ?? 200);
  const { data, error } = await q;
  if (error) throw error;
  return (data as unknown as DocumentRow[]) || [];
}

export async function getDocument(id: string): Promise<DocumentRow | null> {
  const { data, error } = await supabase.from("documents").select(ROW_COLS).eq("id", id).maybeSingle();
  if (error) throw error;
  return (data as unknown as DocumentRow) || null;
}

export async function updateStatus(id: string, to: DocStatus, from: DocStatus, userId: string | null, note?: string) {
  const { error } = await supabase.from("documents").update({ status: to }).eq("id", id);
  if (error) throw error;
  await supabase.from("document_status_history").insert({
    document_id: id,
    from_status: from,
    to_status: to,
    note: note || null,
    changed_by: userId,
  });
}

export async function listHistory(documentId: string) {
  const { data, error } = await supabase
    .from("document_status_history")
    .select("*")
    .eq("document_id", documentId)
    .order("changed_at", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function convertDocument(
  source: DocumentRow,
  target: DocType,
  userId: string | null,
  overridePayload?: Quotation,
): Promise<DocumentRow> {
  const newNo = await allocateDocNo(source.org_id, target);
  const base: Quotation = overridePayload
    ? JSON.parse(JSON.stringify(overridePayload))
    : JSON.parse(JSON.stringify(source.payload));
  const q: Quotation = base;
  q.quote_no = newNo;
  // Preserve the descriptive tail of the subject ("… for Gaskets, Pumps")
  // but swap the leading document-type phrase to the new one.
  const newLabel = DOC_TYPE_LABEL[target];
  const prevSubject = (overridePayload?.subject ?? source.payload?.subject ?? "").trim();
  const typePhrases = Object.values(DOC_TYPE_LABEL)
    .sort((a, b) => b.length - a.length)
    .map((l) => l.toLowerCase());
  let tail = prevSubject;
  const lower = prevSubject.toLowerCase();
  for (const p of typePhrases) {
    if (lower.startsWith(p)) { tail = prevSubject.slice(p.length).trim(); break; }
  }
  q.subject = tail ? `${newLabel} ${tail}` : newLabel;

  const insert = {
    org_id: source.org_id,
    doc_type: target,
    doc_no: newNo,
    status: "draft" as DocStatus,
    prepared_by: userId,
    gst_no: source.gst_no,
    project_name: source.project_name,
    rfq_ref: source.rfq_ref,
    ...deriveCols(q),
    payload: q as unknown as never,
    parent_id: source.id,
  };
  const { data, error } = await supabase.from("documents").insert(insert).select(ROW_COLS).single();
  if (error) throw error;

  // Stamp source status when applicable
  const newSourceStatus: DocStatus | null =
    target === "sales_invoice" || target === "proforma_invoice" ? "converted_invoice"
    : target === "purchase_order" ? "converted_po"
    : null;
  if (newSourceStatus) {
    await supabase.from("documents").update({ status: newSourceStatus }).eq("id", source.id);
    await supabase.from("document_status_history").insert({
      document_id: source.id,
      from_status: source.status,
      to_status: newSourceStatus,
      note: `Converted to ${DOC_TYPE_LABEL[target]} ${newNo}`,
      changed_by: userId,
    });
  }
  return data as unknown as DocumentRow;
}

export async function duplicateDocument(source: DocumentRow, userId: string | null): Promise<DocumentRow> {
  const newNo = await allocateDocNo(source.org_id, source.doc_type);
  const q: Quotation = JSON.parse(JSON.stringify(source.payload));
  q.quote_no = newNo;
  const insert = {
    org_id: source.org_id,
    doc_type: source.doc_type,
    doc_no: newNo,
    status: "draft" as DocStatus,
    prepared_by: userId,
    gst_no: source.gst_no,
    project_name: source.project_name,
    rfq_ref: source.rfq_ref,
    ...deriveCols(q),
    payload: q as unknown as never,
  };
  const { data, error } = await supabase.from("documents").insert(insert).select(ROW_COLS).single();
  if (error) throw error;
  return data as unknown as DocumentRow;
}

export async function createRevision(source: DocumentRow, userId: string | null): Promise<DocumentRow> {
  const nextRev = (source.revision_no || 0) + 1;
  const baseNo = source.doc_no.replace(/-R\d+$/, "");
  const newNo = `${baseNo}-R${nextRev}`;
  const q: Quotation = JSON.parse(JSON.stringify(source.payload));
  q.quote_no = newNo;
  const insert = {
    org_id: source.org_id,
    doc_type: source.doc_type,
    doc_no: newNo,
    status: "draft" as DocStatus,
    prepared_by: userId,
    gst_no: source.gst_no,
    project_name: source.project_name,
    rfq_ref: source.rfq_ref,
    ...deriveCols(q),
    payload: q as unknown as never,
    revision_of: source.id,
    revision_no: nextRev,
    parent_id: source.id,
  };
  const { data, error } = await supabase.from("documents").insert(insert).select(ROW_COLS).single();
  if (error) throw error;
  // mark source revised
  await supabase.from("documents").update({ status: "revised" }).eq("id", source.id);
  await supabase.from("document_status_history").insert({
    document_id: source.id,
    from_status: source.status,
    to_status: "revised",
    note: `Revision ${newNo} created`,
    changed_by: userId,
  });
  return data as unknown as DocumentRow;
}

export async function deleteDocument(id: string) {
  const { error } = await supabase.from("documents").delete().eq("id", id);
  if (error) throw error;
}
