import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  LayoutGrid, Heading, FileBox, Layers, Table2, SlidersHorizontal,
  Save, ChevronLeft, Eye, Plus, Minus, ChevronDown, ChevronUp, Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { QuotationPreview } from "@/components/QuotationPreview";
import { emptyQuotation } from "@/lib/quotation";
import { useAuth } from "@/contexts/AuthContext";
import {
  BrandingSettings, isDefaultBranding, loadBranding,
  fetchBrandingRemote, saveBrandingRemote,
  TABLE_THEMES,
} from "@/lib/branding";

type SectionId = "overview" | "header" | "footer" | "elements" | "table" | "advanced";

const NAV: { id: SectionId; label: string; icon: typeof LayoutGrid }[] = [
  { id: "overview",  label: "Overview",          icon: LayoutGrid },
  { id: "header",    label: "Header",            icon: Heading },
  { id: "footer",    label: "Footer",            icon: FileBox },
  { id: "elements",  label: "Document Elements", icon: Layers },
  { id: "table",     label: "Table Design",      icon: Table2 },
  { id: "advanced",  label: "Advanced",          icon: SlidersHorizontal },
];

const Card = ({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) => (
  <section className="rounded-2xl border bg-card shadow-sm">
    <header className="flex items-center justify-between px-6 py-4 border-b">
      <h3 className="text-[11px] font-semibold tracking-[0.14em] uppercase text-muted-foreground">{title}</h3>
      {right}
    </header>
    <div className="p-6 space-y-5">{children}</div>
  </section>
);

const Collapsible = ({ title, defaultOpen = true, children }: { title: string; defaultOpen?: boolean; children: React.ReactNode }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-xl border bg-background">
      <button type="button" onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium">
        <span>{title}</span>
        {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>
      {open && <div className="px-4 pb-4 pt-1 space-y-4 border-t">{children}</div>}
    </div>
  );
};

const Field = ({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) => (
  <div className="space-y-1.5">
    <Label className="text-xs font-medium text-foreground/80">{label}</Label>
    {children}
    {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
  </div>
);

const Row = ({ children, cols = 2 }: { children: React.ReactNode; cols?: 2 | 3 }) => (
  <div className={`grid gap-4 ${cols === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>{children}</div>
);

const Toggle = ({ label, checked, onCheckedChange }: { label: string; checked: boolean; onCheckedChange: (v: boolean) => void }) => (
  <label className="flex items-center gap-3 cursor-pointer select-none">
    <Switch checked={checked} onCheckedChange={onCheckedChange} />
    <span className="text-sm">{label}</span>
  </label>
);

const BrandingStudio = () => {
  const navigate = useNavigate();
  const { orgId, isTrial } = useAuth();
  const [b, setB] = useState<BrandingSettings>(() => loadBranding(orgId));
  const [section, setSection] = useState<SectionId>("overview");
  const [zoom, setZoom] = useState(58);
  const NAV_FOR_USER = isTrial ? NAV.filter((n) => n.id === "overview") : NAV;
  const [hydrated, setHydrated] = useState(false);
  const skipNextAutosave = useRef(true);

  // Re-load when orgId resolves: cache first (instant), then DB (source of truth)
  useEffect(() => {
    setHydrated(false);
    skipNextAutosave.current = true;
    const cached = loadBranding(orgId);
    setB(cached);
    let cancelled = false;
    (async () => {
      const remote = await fetchBrandingRemote(orgId);
      if (cancelled) return;
      if (remote) {
        const shouldRecoverFromCache = !isDefaultBranding(cached) && isDefaultBranding(remote);
        if (shouldRecoverFromCache) {
          saveBrandingRemote(cached, orgId).catch(() => undefined);
        } else {
          setB(remote);
        }
      }
      setHydrated(true);
    })();
    return () => { cancelled = true; };
  }, [orgId]);

  // Auto-save on change (debounced) — write to DB so the whole org sees it
  useEffect(() => {
    if (!orgId || !hydrated) return;
    if (skipNextAutosave.current) {
      skipNextAutosave.current = false;
      return;
    }
    const t = setTimeout(() => {
      saveBrandingRemote(b, orgId).catch(() => {
        toast.error("Branding saved on this browser, but couldn't sync to your firm yet");
      });
    }, 500);
    return () => clearTimeout(t);
  }, [b, orgId, hydrated]);

  const set = <K extends keyof BrandingSettings>(k: K, v: BrandingSettings[K]) => setB((p) => ({ ...p, [k]: v }));

  const previewQuote = useMemo(() => {
    const q = emptyQuotation(orgId);
    // Seed a few items so the preview demonstrates branding meaningfully
    q.client.company_name = "Sample Client Pvt. Ltd.";
    q.client.contact_person = "Procurement Team";
    q.subject = "Sample quotation — branding preview";
    q.items = [
      { id: "p1", group: "Pumps", item_name: "Transfer Pump 2HP", description: "Industrial duty, cast iron body", qty: 2, unit: "Nos", moc: "CI", unit_price: 18500, discount: 0 },
      { id: "p2", group: "Pumps", item_name: "Centrifugal Pump 5HP", description: "Stainless impeller", qty: 1, unit: "Nos", moc: "SS304", unit_price: 42500, discount: 5 },
      { id: "v1", group: "Valves", item_name: "Ball Valve 2\"", description: "Full bore, flanged ends", qty: 6, unit: "Nos", moc: "SS316", unit_price: 3200, discount: 0 },
    ];
    return q;
  }, [orgId]);

  const onLogo = (file?: File | null) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = (e) => set("logo_url", String(e.target?.result || ""));
    r.readAsDataURL(file);
  };
  const onWatermark = (file?: File | null) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = (e) => set("watermark_url", String(e.target?.result || ""));
    r.readAsDataURL(file);
  };

  return (
    <div className="min-h-screen bg-muted/30">
      <div className="grid grid-cols-[260px_minmax(0,1fr)_minmax(420px,560px)] min-h-screen">
        {/* ───────────── Sidebar ───────────── */}
        <aside className="border-r bg-card flex flex-col">
          <div className="px-6 pt-6 pb-4">
            <Link to="/" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground mb-3">
              <ChevronLeft className="h-3.5 w-3.5" /> Back
            </Link>
            <h1 className="text-lg font-semibold tracking-tight">Branding Studio</h1>
            <p className="text-xs text-muted-foreground mt-1">Set up your professional identity.</p>
          </div>

          <nav className="px-3 flex-1 space-y-1">
            {NAV_FOR_USER.map((n) => {
              const Active = section === n.id;
              const Icon = n.icon;
              return (
                <button
                  key={n.id}
                  onClick={() => setSection(n.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition ${
                    Active ? "bg-primary text-primary-foreground shadow-sm" : "hover:bg-muted text-foreground/80"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="font-medium">{n.label}</span>
                </button>
              );
            })}
            {isTrial && (
              <div className="mt-4 px-3 py-3 rounded-xl border border-accent/30 bg-accent/10 text-[11px] leading-relaxed">
                <div className="font-semibold mb-1">Trial mode</div>
                Only company name, tagline & address are editable. Upgrade to unlock the full studio.
              </div>
            )}
          </nav>

          <div className="p-4 border-t">
            <Button
              className="w-full"
              onClick={async () => {
                if (isTrial) {
                  toast.success("Saved on this device");
                  setTimeout(() => navigate("/"), 250);
                  return;
                }
                try {
                  await saveBrandingRemote(b, orgId);
                  toast.success("Branding defaults saved");
                  setTimeout(() => navigate("/"), 250);
                } catch {
                  toast.error("Couldn't sync branding yet. Your browser copy is saved.");
                }
              }}
            >
              <Save className="h-4 w-4 mr-2" /> Save default
            </Button>
          </div>
        </aside>

        {/* ───────────── Center ───────────── */}
        <main className="overflow-y-auto">
          <div className="max-w-3xl mx-auto px-8 py-10 space-y-6">
            {section === "overview" && (
              <Card title="A. Document Branding">
                <Field label="Company name">
                  <Input value={b.company} onChange={(e) => set("company", e.target.value)} />
                </Field>
                <Field label="Tagline">
                  <Input value={b.tagline} onChange={(e) => set("tagline", e.target.value)} placeholder="e.g. Tough to beat" />
                </Field>
                <Field label="Address / contact line">
                  <Input value={b.address} onChange={(e) => set("address", e.target.value)} />
                </Field>
                {!isTrial && (
                  <>
                    <Row>
                      <Field label="Email"><Input value={b.email} onChange={(e) => set("email", e.target.value)} /></Field>
                      <Field label="Phone"><Input value={b.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
                    </Row>
                    <Row>
                      <Field label="Website (optional)"><Input value={b.website} onChange={(e) => set("website", e.target.value)} /></Field>
                      <Field label="GST Number (optional)"><Input value={b.gst} onChange={(e) => set("gst", e.target.value)} /></Field>
                    </Row>
                    <Field label="Logo upload">
                      <div className="flex items-center gap-3">
                        <label className="flex-1 flex items-center gap-2 rounded-md border px-3 py-2 text-sm cursor-pointer hover:bg-muted/50">
                          <Upload className="h-4 w-4 text-muted-foreground" />
                          <span className="text-muted-foreground">{b.logo_url ? "Replace logo" : "Choose file"}</span>
                          <input type="file" accept="image/*" className="hidden" onChange={(e) => onLogo(e.target.files?.[0])} />
                        </label>
                        {b.logo_url && (
                          <div className="h-14 w-14 rounded-md border bg-white flex items-center justify-center overflow-hidden">
                            <img src={b.logo_url} alt="logo" className="max-h-full max-w-full object-contain" />
                          </div>
                        )}
                      </div>
                    </Field>
                  </>
                )}
              </Card>
            )}

            {section === "header" && (
              <Card
                title="B. Header Settings"
                right={
                  <Select value={b.header_type} onValueChange={(v) => set("header_type", v as any)}>
                    <SelectTrigger className="w-[160px] h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="text">Text Header</SelectItem>
                      <SelectItem value="image">Image Header</SelectItem>
                      <SelectItem value="hybrid">Hybrid</SelectItem>
                    </SelectContent>
                  </Select>
                }
              >
                <Row>
                  <Toggle label="Show tagline"          checked={b.show_tagline}       onCheckedChange={(v) => set("show_tagline", v)} />
                  <Toggle label="Show quotation number" checked={b.show_quote_number}  onCheckedChange={(v) => set("show_quote_number", v)} />
                  <Toggle label="Show valid from/till"  checked={b.show_validity}      onCheckedChange={(v) => set("show_validity", v)} />
                </Row>
                <Row>
                  <Field label="Header layout">
                    <Select value={b.header_layout} onValueChange={(v) => set("header_layout", v as any)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="details-left">Details left</SelectItem>
                        <SelectItem value="details-right">Details right</SelectItem>
                        <SelectItem value="centered">Centered</SelectItem>
                        <SelectItem value="stacked">Stacked</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Logo alignment">
                    <Select value={b.logo_alignment} onValueChange={(v) => set("logo_alignment", v as any)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="left">Left</SelectItem>
                        <SelectItem value="center">Center</SelectItem>
                        <SelectItem value="right">Right</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                </Row>
                <Field label={`Logo size: ${b.logo_size_mm}mm`}>
                  <Slider min={12} max={60} step={1} value={[b.logo_size_mm]} onValueChange={([v]) => set("logo_size_mm", v)} />
                </Field>
              </Card>
            )}

            {section === "footer" && (
              <Card
                title="C. Footer Settings"
                right={
                  <Select value={b.footer_type} onValueChange={(v) => set("footer_type", v as any)}>
                    <SelectTrigger className="w-[160px] h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="text">Text Footer</SelectItem>
                      <SelectItem value="image">Image Footer</SelectItem>
                      <SelectItem value="none">No Footer</SelectItem>
                    </SelectContent>
                  </Select>
                }
              >
                <div>
                  <Textarea
                    rows={5}
                    maxLength={280}
                    value={b.footer_text}
                    onChange={(e) => set("footer_text", e.target.value)}
                  />
                  <div className="flex items-center justify-between mt-2">
                    <Toggle label="Show divider line" checked={b.footer_divider} onCheckedChange={(v) => set("footer_divider", v)} />
                    <span className="text-xs text-muted-foreground">{b.footer_text.length}/280</span>
                  </div>
                </div>
              </Card>
            )}

            {section === "elements" && (
              <Card title="D. Document Elements">
                <Collapsible title="Page numbering">
                  <Toggle label="Enable page numbering" checked={b.page_numbering_enabled} onCheckedChange={(v) => set("page_numbering_enabled", v)} />
                  <Row>
                    <Field label="Style">
                      <Select value={b.page_number_style} onValueChange={(v) => set("page_number_style", v as any)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="page-x-of-y">Page 1 of 3</SelectItem>
                          <SelectItem value="x-of-y">1 / 3</SelectItem>
                          <SelectItem value="simple">Simple number</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="Position">
                      <Select value={b.page_number_position} onValueChange={(v) => set("page_number_position", v as any)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="bottom-center">Bottom center</SelectItem>
                          <SelectItem value="bottom-right">Bottom right</SelectItem>
                          <SelectItem value="footer">Footer area</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                  </Row>
                </Collapsible>

                <Collapsible title="Watermark">
                  <Toggle label="Enable watermark" checked={b.watermark_enabled} onCheckedChange={(v) => set("watermark_enabled", v)} />
                  <label className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm cursor-pointer hover:bg-muted/50">
                    <Upload className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">{b.watermark_url ? "Replace watermark" : "Choose file"}</span>
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => onWatermark(e.target.files?.[0])} />
                  </label>
                  <Field label={`Opacity: ${b.watermark_opacity}%`}>
                    <Slider min={0} max={100} step={1} value={[b.watermark_opacity]} onValueChange={([v]) => set("watermark_opacity", v)} />
                  </Field>
                  <Field label={`Size: ${b.watermark_size}%`}>
                    <Slider min={20} max={100} step={1} value={[b.watermark_size]} onValueChange={([v]) => set("watermark_size", v)} />
                  </Field>
                </Collapsible>
              </Card>
            )}

            {section === "table" && (
              <>
                <Card title="E. Table Design — Live Mini Preview">
                  <div className="rounded-lg overflow-hidden border">
                    <div className="px-3 py-2 text-xs font-semibold text-white" style={{ background: b.table_colors.header }}>
                      <div className="grid grid-cols-[1fr_1fr_60px_80px_80px]">
                        <span>Item</span><span>Description</span><span>Qty</span><span>Rate</span><span className="text-right">Amount</span>
                      </div>
                    </div>
                    <div className="px-3 py-2 text-[11px] font-semibold" style={{ background: b.table_colors.row, color: b.table_colors.accent }}>PUMPS</div>
                    <div className="px-3 py-2 text-xs grid grid-cols-[1fr_1fr_60px_80px_80px] border-t">
                      <span>Transfer Pump</span><span className="text-muted-foreground">Industrial duty</span><span>1</span><span>500</span><span className="text-right">500</span>
                    </div>
                  </div>
                </Card>

                <Card title="B. Suggested from your brand">
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { label: "Brand Matched", colors: { header: "#b91c1c", row: "#fee2e2", accent: "#7f1d1d" } },
                      { label: "Corporate Blue", colors: { header: "#1d4ed8", row: "#dbeafe", accent: "#1e3a8a" } },
                      { label: "Modern Dark",    colors: { header: "#0f172a", row: "#fee2e2", accent: "#991b1b" } },
                      { label: "Industrial Grey",colors: { header: "#475569", row: "#f1f5f9", accent: "#b91c1c" } },
                      { label: "Minimal Clean",  colors: { header: "#f9fafb", row: "#fde2e2", accent: "#dc2626" } },
                    ].map((t) => (
                      <button key={t.label} onClick={() => setB({ ...b, table_colors: t.colors })}
                        className="rounded-xl border bg-card p-3 text-left hover:shadow-md transition">
                        <div className="flex gap-1.5 mb-2">
                          <span className="h-5 w-9 rounded" style={{ background: t.colors.header }} />
                          <span className="h-5 w-5 rounded" style={{ background: t.colors.row }} />
                          <span className="h-5 w-9 rounded" style={{ background: t.colors.accent }} />
                        </div>
                        <div className="text-sm font-medium">{t.label}</div>
                      </button>
                    ))}
                  </div>
                </Card>

                <Card title="C. Ready-Made Themes" right={<Button variant="outline" size="sm">Auto suggest</Button>}>
                  <div className="grid grid-cols-2 gap-3">
                    {TABLE_THEMES.map((t) => {
                      const active = b.table_theme === t.id;
                      return (
                        <button key={t.id}
                          onClick={() => setB({ ...b, table_theme: t.id, table_colors: { header: t.header, row: t.row, accent: t.accent } })}
                          className={`rounded-xl border p-3 text-left transition ${active ? "ring-2 ring-primary border-primary" : "hover:shadow-md bg-card"}`}>
                          <div className="flex gap-1.5 mb-2">
                            <span className="h-5 w-9 rounded" style={{ background: t.header }} />
                            <span className="h-5 w-5 rounded" style={{ background: t.row }} />
                            <span className="h-5 w-9 rounded" style={{ background: t.accent }} />
                          </div>
                          <div className="text-sm font-medium">{t.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </Card>

                <Collapsible title="Advanced customization" defaultOpen={false}>
                  <Row cols={3}>
                    <Field label="Header"><Input type="color" value={b.table_colors.header} onChange={(e) => setB({ ...b, table_colors: { ...b.table_colors, header: e.target.value } })} /></Field>
                    <Field label="Row"><Input type="color" value={b.table_colors.row} onChange={(e) => setB({ ...b, table_colors: { ...b.table_colors, row: e.target.value } })} /></Field>
                    <Field label="Accent"><Input type="color" value={b.table_colors.accent} onChange={(e) => setB({ ...b, table_colors: { ...b.table_colors, accent: e.target.value } })} /></Field>
                  </Row>
                </Collapsible>
              </>
            )}

            {section === "advanced" && (
              <Card title="F. Advanced">
                <Collapsible title="Global Bank Details">
                  <Row>
                    <Field label="Bank name"><Input value={b.bank_name} onChange={(e) => set("bank_name", e.target.value)} /></Field>
                    <Field label="Account name"><Input value={b.bank_account_name} onChange={(e) => set("bank_account_name", e.target.value)} /></Field>
                  </Row>
                  <Row>
                    <Field label="Account number"><Input value={b.bank_account_number} onChange={(e) => set("bank_account_number", e.target.value)} /></Field>
                    <Field label="IFSC / SWIFT"><Input value={b.bank_ifsc} onChange={(e) => set("bank_ifsc", e.target.value)} /></Field>
                  </Row>
                  <Row>
                    <Field label="Branch"><Input value={b.bank_branch} onChange={(e) => set("bank_branch", e.target.value)} /></Field>
                    <Field label="UPI ID"><Input value={b.bank_upi} onChange={(e) => set("bank_upi", e.target.value)} placeholder="optional" /></Field>
                  </Row>
                  <Field label="Usage behavior">
                    <Select value={b.bank_usage} onValueChange={(v) => set("bank_usage", v as any)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="auto">Use automatically for all quotations</SelectItem>
                        <SelectItem value="ask">Ask before export</SelectItem>
                        <SelectItem value="manual">Manual only</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                </Collapsible>

                <Collapsible title="Standard Terms & Conditions">
                  <Textarea rows={5} value={b.standard_terms} onChange={(e) => set("standard_terms", e.target.value)} />
                  <Field label="Usage behavior">
                    <Select value={b.terms_usage} onValueChange={(v) => set("terms_usage", v as any)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="auto">Use automatically for all quotations</SelectItem>
                        <SelectItem value="ask">Ask before export</SelectItem>
                        <SelectItem value="manual">Manual only</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                </Collapsible>

                <Collapsible title="Custom Global Notes" defaultOpen={false}>
                  <Textarea rows={4} placeholder="Reusable notes block…" value={b.custom_notes} onChange={(e) => set("custom_notes", e.target.value)} />
                </Collapsible>
              </Card>
            )}
          </div>
        </main>

        {/* ───────────── Live Preview ───────────── */}
        <aside className="border-l bg-muted/40 flex flex-col sticky top-0 h-screen">
          <div className="px-5 h-12 border-b bg-card flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Eye className="h-4 w-4 text-muted-foreground" /> Live Preview
            </div>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setZoom(Math.max(30, zoom - 5))}><Minus className="h-3.5 w-3.5" /></Button>
              <span className="text-xs tabular-nums w-10 text-center">{zoom}%</span>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setZoom(Math.min(120, zoom + 5))}><Plus className="h-3.5 w-3.5" /></Button>
            </div>
          </div>
          <div className="flex-1 overflow-auto p-6 flex justify-center">
            <div
              className="bg-white shadow-xl rounded-sm origin-top"
              style={{ transform: `scale(${zoom / 100})`, transformOrigin: "top center", width: "210mm" }}
            >
              <QuotationPreview q={previewQuote} brand={b} />

            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default BrandingStudio;
