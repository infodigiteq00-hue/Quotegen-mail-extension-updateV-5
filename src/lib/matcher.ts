import { supabase } from "@/integrations/supabase/client";
import { Product, listProducts } from "@/lib/products";
import { QuotationItem, LinkedProduct } from "@/lib/quotation";

export type MatchVerdict = "match" | "partial" | "miss" | "unknown";

export interface ProductMatch {
  product_id: string;
  rank: number;
  confidence: number; // 0..1
  why: string;
  matched_parameters: {
    moc?: MatchVerdict;
    flow?: MatchVerdict;
    media?: MatchVerdict;
    application?: MatchVerdict;
    temperature?: MatchVerdict;
  };
  warnings?: string[];
}

export interface MatchResponse {
  summary: string;
  inferred_requirements?: Record<string, unknown>;
  manual_review_recommended: boolean;
  recommendations: ProductMatch[];
}

/** Call the match-products edge function for a single line item. */
export const matchLineItem = async (
  item: Pick<QuotationItem, "item_name" | "description" | "qty" | "unit" | "moc"> & { notes?: string },
  catalog?: Product[],
): Promise<MatchResponse> => {
  const cat = catalog ?? (await listProducts());
  const { data, error } = await supabase.functions.invoke("match-products", {
    body: { requirement: item, catalog: cat },
  });
  if (error) throw error;
  if ((data as any)?.error) throw new Error((data as any).error);
  return data as MatchResponse;
};

/** Build a LinkedProduct from a catalog product (mirrors ProductPicker.link). */
export const buildLinkedFromProduct = (p: Product): LinkedProduct => ({
  product_id: p.id,
  image_url: p.image_url || undefined,
  name: p.name,
  description: p.description || "",
  delivery_timeline: p.delivery_timeline || "",
  specific_terms: p.specific_terms || "",
  show_image: !!p.image_url,
  show_description: true,
  show_price: true,
  show_delivery: !!p.delivery_timeline,
  show_terms: !!p.specific_terms,
});

/** Log a match-feedback event (fire-and-forget; safe to ignore errors). */
export const logMatchFeedback = async (input: {
  orgId: string;
  documentId?: string | null;
  lineItemId?: string;
  productId?: string;
  action: "approved" | "edited" | "replaced" | "dismissed";
  confidence?: number;
  requirementSnapshot?: unknown;
  userId?: string | null;
}) => {
  try {
    await supabase.from("match_feedback").insert({
      org_id: input.orgId,
      document_id: input.documentId ?? null,
      line_item_id: input.lineItemId ?? null,
      suggested_product_id: input.productId ?? null,
      action: input.action,
      confidence: input.confidence ?? null,
      requirement_snapshot: input.requirementSnapshot ?? null,
      created_by: input.userId ?? null,
    } as any);
  } catch (e) {
    console.warn("logMatchFeedback failed", e);
  }
};
