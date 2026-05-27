export type Urgency = "low" | "normal" | "high";

export interface Client {
  contact_person: string;
  company_name: string;
  email: string;
  phone: string;
  address: string;
}

export interface LinkedProduct {
  product_id: string;
  image_url?: string;
  show_image?: boolean;
  show_description?: boolean;
  show_price?: boolean;
  show_delivery?: boolean;
  show_terms?: boolean;
  // snapshotted catalog fields (so preview is independent of network)
  name?: string;
  description?: string;
  delivery_timeline?: string;
  specific_terms?: string;
}

export interface QuotationItem {
  id: string;
  item_name: string;
  description: string;
  qty: number;
  unit: string;
  moc: string;
  unit_price: number;
  discount: number; // value — interpreted by discount_type (default percent)
  discount_type?: "percent" | "amount";
  highlight?: boolean;
  group?: string;
  custom?: Record<string, string | number>;
  // catalog linkage
  linked?: LinkedProduct;
  keep_client_reference?: boolean; // show "Client requested" block alongside "Our suggestion"
}

export interface CustomColumn {
  key: string;
  label: string;
  type: "text" | "number";
}

export interface QuotationLayout {
  hide_description_col?: boolean;
  merge_desc_into_name?: boolean;
  moc_position?: "left" | "right";
  mode?: "default" | "compact" | "premium" | "minimal" | "tender";
  show_category_headers?: boolean; // default true
  column_order?: string[]; // ordering of column ids
  hidden_columns?: string[]; // column ids manually hidden
  auto_hide_empty?: boolean; // default true — hide columns where every item is empty
  image_size?: "small" | "medium" | "large"; // preview/export thumbnail size
  group_order?: string[]; // ordering of category groups
  column_labels?: Record<string, string>; // overrides for built-in column labels
}

// Tenant-scoped storage keys — never share quotation defaults across orgs on the same browser.
const layoutKey = (orgId?: string | null) => `qe_default_layout_v1:${orgId || "anon"}`;
const colsKey = (orgId?: string | null) => `qe_default_custom_cols_v1:${orgId || "anon"}`;

export const loadDefaultLayout = (orgId?: string | null): { layout?: QuotationLayout; custom_columns?: CustomColumn[] } => {
  if (typeof window === "undefined" || !orgId) return {};
  try {
    const layout = JSON.parse(localStorage.getItem(layoutKey(orgId)) || "null") || undefined;
    const custom_columns = JSON.parse(localStorage.getItem(colsKey(orgId)) || "null") || undefined;
    return { layout, custom_columns };
  } catch { return {}; }
};

export const saveDefaultLayout = (layout: QuotationLayout, custom_columns: CustomColumn[], orgId?: string | null) => {
  if (!orgId) return;
  try {
    localStorage.setItem(layoutKey(orgId), JSON.stringify(layout));
    localStorage.setItem(colsKey(orgId), JSON.stringify(custom_columns));
  } catch {}
};

// Tenant-scoped persistent draft of the working quotation
const draftKey = (orgId?: string | null) => `qe_draft_v1:${orgId || "anon"}`;
export const loadDraftQuotation = (orgId?: string | null): Quotation | null => {
  if (typeof window === "undefined" || !orgId) return null;
  try {
    const raw = localStorage.getItem(draftKey(orgId));
    return raw ? (JSON.parse(raw) as Quotation) : null;
  } catch { return null; }
};
export const saveDraftQuotation = (q: Quotation, orgId?: string | null) => {
  if (!orgId) return;
  try { localStorage.setItem(draftKey(orgId), JSON.stringify(q)); } catch {}
};
export const clearDraftQuotation = (orgId?: string | null) => {
  if (!orgId) return;
  try { localStorage.removeItem(draftKey(orgId)); } catch {}
};

export interface Terms {
  payment_terms: string;
  delivery_terms: string;
  delivery_timeline: string;
  shipping_terms: string;
  incoterms: string;
}

export interface Quotation {
  quote_no: string;
  date: string;
  valid_until: string;
  subject: string;
  client: Client;
  items: QuotationItem[];
  terms: Terms;
  notes: string[];
  urgency: Urgency;
  tax_percent: number;
  currency: string;
  layout: QuotationLayout;
  custom_columns?: CustomColumn[];
}

export const emptyQuotation = (orgId?: string | null): Quotation => {
  const def = loadDefaultLayout(orgId);
  return {
    quote_no: `Q-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 9000) + 1000)}`,
    date: new Date().toISOString().slice(0, 10),
    valid_until: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    subject: "",
    client: { contact_person: "", company_name: "", email: "", phone: "", address: "" },
    items: [],
    terms: { payment_terms: "", delivery_terms: "", delivery_timeline: "", shipping_terms: "", incoterms: "" },
    notes: [],
    urgency: "normal",
    tax_percent: 18,
    currency: "INR",
    layout: def.layout || { moc_position: "left", mode: "default", show_category_headers: true, auto_hide_empty: true, image_size: "small" },
    custom_columns: def.custom_columns || [],
  };
};

export const lineTotal = (it: QuotationItem) => {
  const gross = it.qty * it.unit_price;
  const d = it.discount || 0;
  const reduction = it.discount_type === "amount" ? d : (gross * d) / 100;
  return Math.max(0, gross - reduction);
};

export const computeTotals = (q: Quotation) => {
  const subtotal = q.items.reduce((s, it) => s + lineTotal(it), 0);
  const tax = (subtotal * (q.tax_percent || 0)) / 100;
  return { subtotal, tax, grand: subtotal + tax };
};

export const currencySymbol = (c: string) =>
  ({ INR: "₹", USD: "$", EUR: "€", GBP: "£", AED: "د.إ" } as Record<string, string>)[c] || c + " ";
