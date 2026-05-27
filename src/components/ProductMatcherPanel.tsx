import { useEffect, useState } from "react";
import { Sparkles, Check, X, AlertTriangle, Loader2, ChevronDown, Shield, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { QuotationItem } from "@/lib/quotation";
import { Product, listProducts } from "@/lib/products";
import { MatchResponse, ProductMatch, matchLineItem, buildLinkedFromProduct, logMatchFeedback } from "@/lib/matcher";
import { useAuth } from "@/contexts/AuthContext";
import { useParams } from "react-router-dom";

interface Props {
  item: QuotationItem;
  onLink: (linked: ReturnType<typeof buildLinkedFromProduct>, source: Product) => void;
  /** Optional document id for feedback logging. */
  documentId?: string | null;
}

const confidenceTone = (c: number) => {
  if (c >= 0.8) return { label: "Strong fit", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30" };
  if (c >= 0.55) return { label: "Likely fit", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30" };
  return { label: "Review", cls: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30" };
};

const verdictDot = (v?: string) => {
  if (v === "match") return "bg-emerald-500";
  if (v === "partial") return "bg-amber-500";
  if (v === "miss") return "bg-rose-500";
  return "bg-muted-foreground/30";
};

export const ProductMatcherPanel = ({ item, onLink, documentId }: Props) => {
  const { orgId, user } = useAuth();
  const params = useParams();
  const resolvedDocId = documentId ?? params.id ?? null;

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<MatchResponse | null>(null);
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);

  const run = async () => {
    if (!item.item_name?.trim() && !item.description?.trim()) {
      toast.error("Add an item name or description first");
      return;
    }
    setLoading(true); setResult(null);
    try {
      const cat = catalog.length ? catalog : await listProducts();
      if (!catalog.length) setCatalog(cat);
      const res = await matchLineItem({
        item_name: item.item_name, description: item.description,
        qty: item.qty, unit: item.unit, moc: item.moc,
      }, cat);
      setResult(res);
      if (!res.recommendations?.length) toast.message("No catalog match found. Add more products or refine the requirement.");
    } catch (e: any) {
      toast.error(e.message || "AI matcher failed");
    } finally { setLoading(false); }
  };

  // Auto-run first time the popover opens
  useEffect(() => { if (open && !result && !loading) run(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [open]);

  const approve = (rec: ProductMatch) => {
    const p = catalog.find((x) => x.id === rec.product_id);
    if (!p) { toast.error("Product no longer in catalog"); return; }
    onLink(buildLinkedFromProduct(p), p);
    if (orgId) logMatchFeedback({
      orgId, documentId: resolvedDocId, lineItemId: item.id,
      productId: p.id, action: "approved", confidence: rec.confidence,
      requirementSnapshot: { item_name: item.item_name, description: item.description, moc: item.moc },
      userId: user?.id,
    });
    toast.success(`Linked: ${p.name}`);
    setOpen(false);
  };

  const dismiss = (rec: ProductMatch) => {
    if (orgId) logMatchFeedback({
      orgId, documentId: resolvedDocId, lineItemId: item.id,
      productId: rec.product_id, action: "dismissed", confidence: rec.confidence,
      userId: user?.id,
    });
    setResult((r) => r ? { ...r, recommendations: r.recommendations.filter((x) => x.product_id !== rec.product_id) } : r);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost" size="sm"
          className="h-7 text-[11px] gap-1.5 text-primary hover:bg-primary/10"
          title="AI suggest best-fit product"
        >
          <Sparkles className="h-3 w-3" />AI suggest
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[420px] p-0" align="start">
        <div className="px-3 py-2.5 border-b bg-gradient-to-r from-primary/5 to-transparent flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          <div className="flex-1">
            <div className="text-xs font-semibold">AI Product Matcher</div>
            <div className="text-[10px] text-muted-foreground truncate">
              For: <span className="font-medium text-foreground">{item.item_name || item.description || "this item"}</span>
            </div>
          </div>
          <Button size="icon" variant="ghost" className="h-6 w-6" onClick={run} disabled={loading} title="Re-run">
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>

        {loading && (
          <div className="p-6 flex flex-col items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            <div>Analysing requirement & matching catalog…</div>
            <div className="text-[10px]">Reasoning over application, MOC, media compatibility…</div>
          </div>
        )}

        {!loading && result && (
          <div className="max-h-[480px] overflow-y-auto">
            {result.manual_review_recommended && (
              <div className="m-2 mb-0 p-2 rounded border border-amber-500/30 bg-amber-500/10 flex gap-2 text-[11px]">
                <Shield className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-medium text-amber-700 dark:text-amber-300">Manual technical review recommended</div>
                  <div className="text-muted-foreground mt-0.5">AI is not fully confident. Have a sales engineer verify before quoting.</div>
                </div>
              </div>
            )}

            {result.recommendations.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">
                No suitable products in your catalog yet.
              </div>
            ) : result.recommendations.map((rec) => {
              const p = catalog.find((x) => x.id === rec.product_id);
              if (!p) return null;
              const tone = confidenceTone(rec.confidence);
              const isOpen = expanded === rec.product_id;
              return (
                <div key={rec.product_id} className="p-3 border-b last:border-0 space-y-2">
                  <div className="flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono text-muted-foreground">#{rec.rank}</span>
                        <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${tone.cls}`}>
                          {Math.round(rec.confidence * 100)}% · {tone.label}
                        </Badge>
                        {p.preferred && <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-primary/10 text-primary border-primary/30">Preferred</Badge>}
                      </div>
                      <div className="font-semibold text-sm mt-1 leading-tight">{p.name}</div>
                      <div className="text-[10px] text-muted-foreground font-mono">
                        {[p.category, p.series, p.model].filter(Boolean).join(" · ")}
                      </div>
                    </div>
                    {p.image_url && <img src={p.image_url} alt="" className="h-10 w-10 rounded object-cover shrink-0" />}
                  </div>

                  {/* matched parameters chips */}
                  <div className="flex flex-wrap gap-1">
                    {Object.entries(rec.matched_parameters || {}).map(([k, v]) => (
                      <div key={k} className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-muted/60">
                        <span className={`h-1.5 w-1.5 rounded-full ${verdictDot(v)}`} />
                        <span className="capitalize">{k}</span>
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={() => setExpanded(isOpen ? null : rec.product_id)}
                    className="w-full text-left text-[11px] text-muted-foreground hover:text-foreground flex items-start gap-1"
                  >
                    <ChevronDown className={`h-3 w-3 mt-0.5 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                    <span className={isOpen ? "" : "line-clamp-2"}>
                      <span className="font-medium text-foreground">Why this fits: </span>{rec.why}
                    </span>
                  </button>

                  {!!rec.warnings?.length && (
                    <div className="flex gap-1.5 text-[10px] text-amber-700 dark:text-amber-300">
                      <AlertTriangle className="h-3 w-3 shrink-0 mt-0.5" />
                      <div>{rec.warnings.join(" · ")}</div>
                    </div>
                  )}

                  <div className="flex gap-1.5 pt-1">
                    <Button size="sm" className="h-7 text-[11px] gap-1 flex-1" onClick={() => approve(rec)}>
                      <Check className="h-3 w-3" />Approve & link
                    </Button>
                    <Button size="sm" variant="ghost" className="h-7 text-[11px] gap-1" onClick={() => dismiss(rec)}>
                      <X className="h-3 w-3" />Dismiss
                    </Button>
                  </div>
                </div>
              );
            })}

            {result.summary && (
              <div className="px-3 py-2 text-[10px] text-muted-foreground bg-muted/30 border-t italic">
                {result.summary}
              </div>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};
