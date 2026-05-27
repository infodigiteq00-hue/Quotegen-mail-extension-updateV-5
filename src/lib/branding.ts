// Branding Studio — settings model + persistence
// UI-only state today; safe to wire into preview/export later without breaking existing logic.

export type HeaderType = "text" | "image" | "hybrid";
export type FooterType = "text" | "image" | "none";
export type PageNumberStyle = "page-x-of-y" | "x-of-y" | "simple";
export type PageNumberPosition = "bottom-center" | "bottom-right" | "footer";
export type BankUsage = "auto" | "ask" | "manual";

export interface BrandingSettings {
  // A. Document branding
  company: string;
  tagline: string;
  address: string;
  email: string;
  phone: string;
  website: string;
  gst: string;
  logo_url: string;

  // B. Header
  header_type: HeaderType;
  show_tagline: boolean;
  show_quote_number: boolean;
  show_validity: boolean;
  header_layout: "details-left" | "details-right" | "centered" | "stacked";
  logo_alignment: "left" | "center" | "right";
  logo_size_mm: number;

  // C. Footer
  footer_type: FooterType;
  footer_text: string;
  footer_divider: boolean;

  // D. Document elements
  page_numbering_enabled: boolean;
  page_number_style: PageNumberStyle;
  page_number_position: PageNumberPosition;
  watermark_enabled: boolean;
  watermark_url: string;
  watermark_opacity: number; // 0-100
  watermark_size: number;    // 0-100

  // E. Table design
  table_theme: string; // theme id
  table_colors: { header: string; row: string; accent: string };

  // F. Advanced — bank
  bank_name: string;
  bank_account_name: string;
  bank_account_number: string;
  bank_ifsc: string;
  bank_branch: string;
  bank_upi: string;
  bank_usage: BankUsage;

  // F. Advanced — terms & notes
  standard_terms: string;
  terms_usage: BankUsage;
  custom_notes: string;
}

export const DEFAULT_BRANDING: BrandingSettings = {
  company: "Apex Industrial Co.",
  tagline: "Precision Engineering · Industrial Solutions",
  address: "Plot 42, MIDC Industrial Area, Ahmedabad 380015, India",
  email: "",
  phone: "",
  website: "",
  gst: "",
  logo_url: "",

  header_type: "text",
  show_tagline: true,
  show_quote_number: true,
  show_validity: true,
  header_layout: "details-left",
  logo_alignment: "left",
  logo_size_mm: 28,

  footer_type: "text",
  footer_text: "This quotation is valid for 90 days from the date of issue.\nGoods once sold are not taken back, until manufacturers default.",
  footer_divider: true,

  page_numbering_enabled: true,
  page_number_style: "page-x-of-y",
  page_number_position: "bottom-right",
  watermark_enabled: false,
  watermark_url: "",
  watermark_opacity: 10,
  watermark_size: 80,

  table_theme: "professional-blue",
  table_colors: { header: "#2563eb", row: "#eff6ff", accent: "#1d4ed8" },

  bank_name: "",
  bank_account_name: "",
  bank_account_number: "",
  bank_ifsc: "",
  bank_branch: "",
  bank_upi: "",
  bank_usage: "auto",

  standard_terms:
    "1. Prices are exclusive of GST unless specifically mentioned.\n2. Offer validity: 15 days from the date of quotation.\n3. Material once ordered cannot be cancelled without mutual consent.",
  terms_usage: "ask",
  custom_notes: "",
};

// Tenant-scoped local cache key. Source of truth is the DB; cache gives instant first paint.
const keyFor = (orgId?: string | null) => `qg_branding_v1:${orgId || "anon"}`;

export const loadBranding = (orgId?: string | null): BrandingSettings => {
  if (typeof window === "undefined" || !orgId) return DEFAULT_BRANDING;
  try {
    const raw = localStorage.getItem(keyFor(orgId));
    if (!raw) return DEFAULT_BRANDING;
    return { ...DEFAULT_BRANDING, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_BRANDING;
  }
};

export const saveBranding = (b: BrandingSettings, orgId?: string | null) => {
  if (!orgId) return;
  try { localStorage.setItem(keyFor(orgId), JSON.stringify(b)); } catch {}
};

export const isDefaultBranding = (b: BrandingSettings) => JSON.stringify(b) === JSON.stringify(DEFAULT_BRANDING);

// ── Remote (DB) persistence — shared across the whole organisation ───────────
import { supabase } from "@/integrations/supabase/client";

export const fetchBrandingRemote = async (orgId?: string | null): Promise<BrandingSettings | null> => {
  if (!orgId) return null;
  try {
    const { data, error } = await supabase
      .from("org_branding")
      .select("settings")
      .eq("org_id", orgId)
      .maybeSingle();
    if (error || !data) return null;
    const merged = { ...DEFAULT_BRANDING, ...(data.settings as Partial<BrandingSettings>) };
    try { localStorage.setItem(keyFor(orgId), JSON.stringify(merged)); } catch {}
    return merged;
  } catch {
    return null;
  }
};

export const saveBrandingRemote = async (b: BrandingSettings, orgId?: string | null) => {
  if (!orgId) return;
  saveBranding(b, orgId); // update cache immediately
  const { error } = await supabase
    .from("org_branding")
    .upsert({ org_id: orgId, settings: b as any }, { onConflict: "org_id" });
  if (error) throw error;
};

export interface TableTheme {
  id: string;
  label: string;
  header: string;
  row: string;
  accent: string;
}

export const TABLE_THEMES: TableTheme[] = [
  { id: "professional-blue", label: "Professional Blue", header: "#2563eb", row: "#eff6ff", accent: "#1d4ed8" },
  { id: "industrial-grey",   label: "Industrial Grey",   header: "#475569", row: "#f1f5f9", accent: "#334155" },
  { id: "minimal-white",     label: "Minimal White",     header: "#e5e7eb", row: "#fafafa", accent: "#9ca3af" },
  { id: "corporate-black",   label: "Corporate Black",   header: "#0f172a", row: "#f8fafc", accent: "#1e293b" },
  { id: "clean-pharma",      label: "Clean Pharma",      header: "#0d9488", row: "#ccfbf1", accent: "#0f766e" },
  { id: "manufacturing-red", label: "Manufacturing Red", header: "#dc2626", row: "#fee2e2", accent: "#b91c1c" },
  { id: "dark-navy",         label: "Dark Navy",         header: "#1e3a8a", row: "#dbeafe", accent: "#1e40af" },
  { id: "steel-grey",        label: "Steel Grey",        header: "#374151", row: "#e5e7eb", accent: "#1f2937" },
];
