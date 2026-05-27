import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ExtractEmailDialog } from "@/components/ExtractEmailDialog";
import { ExtractDocumentDialog } from "@/components/ExtractDocumentDialog";
import { QuotationEditor } from "@/components/QuotationEditor";
import { QuotationPreview } from "@/components/QuotationPreview";
import { AICommandBar } from "@/components/AICommandBar";
import { Quotation, emptyQuotation, loadDraftQuotation, saveDraftQuotation, clearDraftQuotation } from "@/lib/quotation";
import { useHistory } from "@/hooks/useHistory";
import { Button } from "@/components/ui/button";
import { Sparkles, Download, FileText, Settings2, Package, ZoomIn, ZoomOut, RotateCcw, FilePlus2, FileUp, Home, Save, FolderOpen } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Users, Shield, LogOut } from "lucide-react";
import { BrandingSettings, loadBranding, fetchBrandingRemote } from "@/lib/branding";
import { saveDocument } from "@/lib/documents";
import { toast } from "@/hooks/use-toast";
import { LockedFeatureDialog, FeatureKey } from "@/components/LockedFeatureDialog";
import { RequestAccessDialog } from "@/components/RequestAccessDialog";
import { TRIAL_EXPORT_CAP, TRIAL_QUOTE_CAP } from "@/contexts/AuthContext";

const Index = () => {
  const { isFirmAdmin, isSuperAdmin, signOut, orgId, user, session, isTrial, profile, bumpExports, bumpQuotations } = useAuth();
  const isGuest = !session;
  const [locked, setLocked] = useState<FeatureKey | null>(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const exportsUsed = profile?.exports_used ?? 0;
  const quotesUsed = profile?.quotations_generated ?? 0;
  const exportsLeft = Math.max(0, TRIAL_EXPORT_CAP - exportsUsed);
  const quotesLeft = Math.max(0, TRIAL_QUOTE_CAP - quotesUsed);
  const nav = useNavigate();
  const { state: q, set: setQ, undo, redo, reset, canUndo, canRedo } = useHistory<Quotation>(emptyQuotation(orgId));

  const [open, setOpen] = useState(false);
  const [docOpen, setDocOpen] = useState(false);
  const [brand, setBrand] = useState<BrandingSettings>(() => loadBranding(orgId));
  const [zoom, setZoom] = useState(1.25); // user zoom multiplier on top of fit-to-page
  const [saving, setSaving] = useState(false);
  const draftHydrated = useRef(false);

  // Re-load tenant-scoped branding when orgId resolves: cache first, then DB (source of truth, shared org-wide)
  useEffect(() => {
    setBrand(loadBranding(orgId));
    let cancelled = false;
    (async () => {
      const remote = await fetchBrandingRemote(orgId);
      if (!cancelled && remote) setBrand(remote);
    })();
    return () => { cancelled = true; };
  }, [orgId]);

  // Hydrate persisted draft once per tenant (survives tab switch / soft refresh).
  useEffect(() => {
    if (!orgId || draftHydrated.current) return;
    const saved = loadDraftQuotation(orgId);
    if (saved) reset(saved);
    draftHydrated.current = true;
  }, [orgId, reset]);

  // Auto-save the working draft, debounced. Scoped strictly by orgId.
  useEffect(() => {
    if (!orgId || !draftHydrated.current) return;
    const t = setTimeout(() => saveDraftQuotation(q, orgId), 400);
    return () => clearTimeout(t);
  }, [q, orgId]);

  const startNew = () => {
    if (hasContent && !confirm("Discard current quotation and start a new one?")) return;
    clearDraftQuotation(orgId);
    reset(emptyQuotation(orgId));
  };

  const goHome = () => {
    if (hasContent && !confirm("Go to home? This will reset the current draft.")) return;
    clearDraftQuotation(orgId);
    reset(emptyQuotation(orgId));
  };

  const saveToRecords = async () => {
    if (isTrial) { setLocked("save"); return; }
    if (!orgId) return;
    setSaving(true);
    try {
      const d = await saveDocument({ orgId, q, preparedBy: user?.id || null });
      toast({ title: "Saved to Records", description: d.doc_no });
      clearDraftQuotation(orgId);
      reset(emptyQuotation(orgId));
      nav(`/records/${d.id}`);
    } catch (e) {
      toast({ title: "Save failed", description: (e as Error).message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    if (isGuest) { setLocked("guest-export"); return; }
    if (isTrial) {
      if (exportsUsed >= TRIAL_EXPORT_CAP) { setLocked("export-limit"); return; }
      await bumpExports();
    }
    window.print();
  };

  const tryOpenExtract = (which: "email" | "doc") => {
    if (isTrial && quotesUsed >= TRIAL_QUOTE_CAP) { setLocked("quote-limit"); return; }
    if (which === "email") setOpen(true); else setDocOpen(true);
  };

  const handleExtracted = async (nq: Quotation) => {
    if (isTrial) await bumpQuotations();
    reset(nq);
  };


  // Re-sync branding when user returns from the Branding Studio (or another tab updates it)
  useEffect(() => {
    const refresh = () => {
      setBrand(loadBranding(orgId));
      fetchBrandingRemote(orgId).then((r) => { if (r) setBrand(r); });
    };
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [orgId]);

  const hasContent = q.items.length > 0 || q.client.company_name;

  return (
    <div className="min-h-screen bg-gradient-mesh">
      {/* Top bar */}
      <header className="no-print sticky top-0 z-30 backdrop-blur-xl bg-background/80 border-b">
        <div className="max-w-[1400px] mx-auto px-6 h-14 grid grid-cols-[1fr_auto_1fr] items-center">
          <button
            onClick={goHome}
            className="flex items-center gap-2 justify-self-start group"
            title="Go to home"
          >
            <div className="h-7 w-7 rounded-lg bg-gradient-primary flex items-center justify-center shadow-glow group-hover:scale-105 transition-transform">
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-primary-foreground" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 4h11l3 3v10a2 2 0 0 1-2 2H5z" />
                <path d="M9 13l2 2 4-5" />
              </svg>
            </div>
            <div className="text-[15px] font-semibold tracking-tight group-hover:text-primary transition-colors">QuoteGen</div>
          </button>

          {/* Workspace nav — secondary, grouped with subtle dividers */}
          <nav className="flex items-center gap-0.5 divide-x divide-border/60 justify-self-center">
            {isGuest || isTrial ? (
              <>
                <Button variant="ghost" size="sm" onClick={() => setLocked("records")} className="rounded-md hover:bg-primary hover:text-primary-foreground text-muted-foreground"><FolderOpen className="h-4 w-4 mr-1.5" />Records</Button>
                <Button variant="ghost" size="sm" onClick={() => setLocked("catalog")} className="pl-0.5 rounded-md hover:bg-primary hover:text-primary-foreground text-muted-foreground"><Package className="h-4 w-4 mr-1.5" />Catalog</Button>
                <Button variant="ghost" size="sm" onClick={() => setLocked("team")} className="pl-0.5 rounded-md hover:bg-primary hover:text-primary-foreground text-muted-foreground"><Users className="h-4 w-4 mr-1.5" />Team</Button>
                {isGuest ? (
                  <Button variant="ghost" size="sm" onClick={() => setLocked("branding")} className="pl-0.5 rounded-md hover:bg-primary hover:text-primary-foreground text-muted-foreground"><Settings2 className="h-4 w-4 mr-1.5" />Branding</Button>
                ) : (
                  <Link to="/branding" className="pl-0.5"><Button variant="ghost" size="sm" className="rounded-md hover:bg-primary hover:text-primary-foreground"><Settings2 className="h-4 w-4 mr-1.5" />Branding</Button></Link>
                )}
              </>
            ) : (
              <>
                <Link to="/records"><Button variant="ghost" size="sm" className="rounded-md hover:bg-primary hover:text-primary-foreground"><FolderOpen className="h-4 w-4 mr-1.5" />Records</Button></Link>
                <Link to="/catalog" className="pl-0.5"><Button variant="ghost" size="sm" className="rounded-md hover:bg-primary hover:text-primary-foreground"><Package className="h-4 w-4 mr-1.5" />Catalog</Button></Link>
                {isFirmAdmin && <Link to="/team" className="pl-0.5"><Button variant="ghost" size="sm" className="rounded-md hover:bg-primary hover:text-primary-foreground"><Users className="h-4 w-4 mr-1.5" />Team</Button></Link>}
                {isSuperAdmin && <Link to="/admin" className="pl-0.5"><Button variant="ghost" size="sm" className="rounded-md hover:bg-primary hover:text-primary-foreground"><Shield className="h-4 w-4 mr-1.5" />Admin</Button></Link>}
                <Link to="/branding" className="pl-0.5"><Button variant="ghost" size="sm" className="rounded-md hover:bg-primary hover:text-primary-foreground"><Settings2 className="h-4 w-4 mr-1.5" />Branding</Button></Link>
              </>
            )}
          </nav>

          {/* Primary actions */}
          <div className="flex items-center gap-2 justify-self-end">
            {!isGuest && isTrial && (
              <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-accent/30 bg-accent/10 text-[11px] font-medium">
                <Sparkles className="h-3 w-3 text-accent" />
                <span className="tabular-nums">{quotesLeft}/{TRIAL_QUOTE_CAP} quotes</span>
                <span className="text-muted-foreground">·</span>
                <span className="tabular-nums">{exportsLeft}/{TRIAL_EXPORT_CAP} exports</span>
              </div>
            )}
            {hasContent ? (
              <>
                <Button variant="outline" size="sm" onClick={startNew} title="Reset and start a blank quotation" className="hover:bg-primary hover:text-primary-foreground hover:border-primary">
                  <FilePlus2 className="h-4 w-4 mr-1.5" />New
                </Button>
                {!isGuest && (
                  <Button variant="outline" size="sm" onClick={saveToRecords} disabled={saving} title={isTrial ? "Saving to Records is a full-plan feature" : "Save to records (assigns a permanent document number)"}>
                    <Save className="h-4 w-4 mr-1.5" />{saving ? "Saving…" : "Save"}
                  </Button>
                )}
                <Button size="sm" onClick={handleExport} className="bg-gradient-primary text-primary-foreground border-0 shadow-glow">
                  <Download className="h-4 w-4 mr-1.5" />Export PDF
                </Button>
              </>
            ) : (
              <Button size="sm" onClick={() => tryOpenExtract("email")} className="bg-gradient-primary text-primary-foreground border-0 shadow-glow">
                <Sparkles className="h-4 w-4 mr-1.5" />Extract from Email
              </Button>
            )}
            <span className="mx-1 h-5 w-px bg-border" />
            {isGuest ? (
              <>
                <Link to="/login"><Button size="sm" className="bg-gradient-primary text-primary-foreground border-0 shadow-glow">Sign in</Button></Link>
                <Link to="/signup"><Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">Sign up</Button></Link>
              </>
            ) : (
              <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-primary hover:text-primary-foreground" onClick={signOut} title="Sign out">
                <LogOut className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Hero (only when empty) */}
      {!hasContent && (
        <section className="no-print relative overflow-hidden">
          <div className="absolute inset-0 grid-bg opacity-[0.4] [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
          <div className="absolute inset-0 bg-gradient-glow" />
          <div className="relative max-w-[1100px] mx-auto px-6 pt-20 pb-14 text-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border bg-card/60 backdrop-blur text-[11px] text-muted-foreground mb-6">
              <Sparkles className="h-3 w-3 text-accent" /> Powered by AI · Built for industrial sales teams
            </div>
            <h1 className="text-5xl md:text-6xl font-serif tracking-tight leading-[1.05] max-w-3xl mx-auto">
              Turn messy enquiry emails into <em className="text-accent not-italic">commercial-grade quotations</em>
            </h1>
            <p className="mt-5 text-base text-muted-foreground max-w-xl mx-auto leading-relaxed">
              Paste any RFQ — pumps, valves, gaskets, fabrication, anything. Quotient understands context, normalizes specs, groups items intelligently, and arranges a clean quotation in seconds.
            </p>
            <div className="mt-8 flex items-center justify-center gap-3">
              <Button size="lg" onClick={() => tryOpenExtract("email")} className="bg-gradient-primary text-primary-foreground border-0 shadow-glow h-12 px-6">
                <Sparkles className="h-4 w-4 mr-2" /> Extract from Email
              </Button>
              <Button size="lg" variant="outline" className="h-12 px-6" onClick={() => tryOpenExtract("doc")}>
                <FileUp className="h-4 w-4 mr-2" /> Extract from Document
              </Button>
            </div>
            {!isGuest && isTrial && (
              <div className="mt-4 text-[12px] text-muted-foreground">
                Free trial · <span className="font-medium text-foreground">{quotesLeft} of {TRIAL_QUOTE_CAP}</span> AI generations &nbsp;·&nbsp; <span className="font-medium text-foreground">{exportsLeft} of {TRIAL_EXPORT_CAP}</span> exports remaining
              </div>
            )}

            <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-3 text-left max-w-3xl mx-auto">
              {[
                { t: "Context-aware parsing", d: "Ignores greetings, signatures, forwards. Extracts only what matters." },
                { t: "Intelligent grouping", d: "Specs stay attached to their item. No noisy line-by-line dumps." },
                { t: "Industry-agnostic", d: "Pumps, gaskets, reactors, fabrication, trading — it just works." },
              ].map((f) => (
                <div key={f.t} className="p-4 rounded-xl border bg-card/60 backdrop-blur">
                  <div className="text-sm font-semibold">{f.t}</div>
                  <div className="text-xs text-muted-foreground mt-1 leading-relaxed">{f.d}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Workspace - Split View */}
      {hasContent && (
        <main className="no-print max-w-[1800px] mx-auto px-6 py-6 h-[calc(100vh-3.5rem)] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between mb-5 shrink-0">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Quotation</div>
              <div className="font-mono text-lg">{q.quote_no}</div>
            </div>
            <Button variant="outline" size="sm" onClick={goHome} title="Go to home (resets current draft)" className="rounded-full hover:bg-primary hover:text-primary-foreground hover:border-primary">
              <Home className="h-4 w-4 mr-1.5" />Home
            </Button>
          </div>


          <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-5 items-stretch flex-1 min-h-0 overflow-hidden">
            {/* Left: Editor */}
            <div className="h-full min-h-0 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between mb-3 px-1">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-primary" />
                  <h2 className="text-sm font-semibold tracking-tight">Editable Form</h2>
                  <span className="text-[11px] text-muted-foreground">— update fields, table & terms</span>
                </div>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto pr-2 -mr-2">
                <QuotationEditor q={q} setQ={setQ} />
              </div>
            </div>

            {/* Right: Live Preview */}
            <div className="h-full min-h-0 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between mb-3 px-1">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  <h2 className="text-sm font-semibold tracking-tight">Live Preview</h2>
                  <span className="text-[11px] text-muted-foreground">— scroll to see all pages</span>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setZoom(z => Math.max(0.5, +(z - 0.15).toFixed(2)))} aria-label="Zoom out">
                    <ZoomOut className="h-3.5 w-3.5" />
                  </Button>
                  <button
                    onClick={() => setZoom(1.25)}
                    className="text-[11px] font-medium tabular-nums w-12 text-center hover:text-primary transition-colors"
                    title="Reset zoom"
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setZoom(z => Math.min(3, +(z + 0.15).toFixed(2)))} aria-label="Zoom in">
                    <ZoomIn className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setZoom(1.25)} aria-label="Reset zoom">
                    <RotateCcw className="h-3.5 w-3.5" />
                  </Button>
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground bg-secondary px-2 py-0.5 rounded ml-2">A4</span>
                </div>
              </div>
              <div className="rounded-xl bg-neutral-200/60 dark:bg-neutral-900/40 border-2 border-primary/10 shadow-elegant overflow-hidden flex-1 min-h-0 h-full">
                <PreviewScroller zoom={zoom}>
                  <QuotationPreview q={q} brand={brand} />
                </PreviewScroller>
              </div>


            </div>
          </div>
        </main>
      )}

      {/* Always-mounted preview for print (off-screen on screen) */}
      <div className="print-source fixed -left-[9999px] top-0 print:static print:left-auto">
        <QuotationPreview q={q} brand={brand} />
      </div>


      {hasContent && (
        <AICommandBar q={q} onApply={setQ} onUndo={undo} onRedo={redo} canUndo={canUndo} canRedo={canRedo} />
      )}

      <ExtractEmailDialog open={open} onOpenChange={setOpen} onExtracted={handleExtracted} />
      <ExtractDocumentDialog open={docOpen} onOpenChange={setDocOpen} onExtracted={handleExtracted} />
      <LockedFeatureDialog
        open={!!locked}
        onOpenChange={(v) => !v && setLocked(null)}
        feature={locked ?? "generic"}
        authenticated={!isGuest}
        onRequestAccess={() => setRequestOpen(true)}
      />
      <RequestAccessDialog open={requestOpen} onOpenChange={setRequestOpen} />
    </div>
  );
};

export default Index;

// A4 page width in pixels at 96dpi (210mm). Matches QuotationPreview.
const A4_W_PX = 794;
const A4_H_PX = 1123;

function PreviewScroller({ children, zoom = 1.25 }: { children: React.ReactNode; zoom?: number }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [innerH, setInnerH] = useState(0);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    const inner = innerRef.current;
    if (!el || !inner) return;

    const recompute = () => {
      const availW = el.clientWidth - 16;
      const viewportCap = window.innerHeight - 200;
      const availH = Math.min(el.clientHeight, viewportCap) - 16;
      const widthScale = Math.min(1, availW / A4_W_PX);
      const heightScale = Math.min(1, availH / (A4_H_PX * 1.05));

      // base fit scale, then apply user zoom multiplier
      const fit = Math.min(widthScale, heightScale);
      const s = Math.max(0.2, Math.min(3, fit * zoom));
      setScale(s);
      const contentHeight = Math.ceil(inner.getBoundingClientRect().height / Math.max(s, 0.001));
      setInnerH(contentHeight * s);
    };

    const ro = new ResizeObserver(recompute);
    ro.observe(el);
    const mo = new MutationObserver(recompute);
    mo.observe(inner, { childList: true, subtree: true, attributes: true });
    recompute();
    return () => { ro.disconnect(); mo.disconnect(); };
  }, [zoom]);

  return (
    <div ref={wrapRef} className="h-full max-h-full min-h-0 overflow-y-scroll overflow-x-hidden p-2 overscroll-contain">
      <div style={{ width: A4_W_PX * scale, height: innerH, margin: "0 auto", position: "relative" }}>
        <div
          ref={innerRef}
          style={{
            width: A4_W_PX,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
            position: "absolute",
            top: 0,
            left: 0,
          }}
          className="[&_.print-area]:shadow-elegant [&_.print-area]:rounded-sm [&_.print-area]:mb-6 [&_.print-area:last-child]:mb-0"
        >
          {children}
        </div>
      </div>
    </div>
  );
}

