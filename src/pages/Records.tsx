import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  DocumentRow,
  DocType,
  DocStatus,
  DOC_STATUS_LABEL,
  DOC_TYPE_LABEL,
  listDocuments,
  duplicateDocument,
  createRevision,
  deleteDocument,
  getDocument,
} from "@/lib/documents";
import { QuotationPreview } from "@/components/QuotationPreview";
import { BrandingSettings, loadBranding, fetchBrandingRemote } from "@/lib/branding";
import { Quotation } from "@/lib/quotation";
import { supabase } from "@/integrations/supabase/client";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import type { DateRange } from "react-day-picker";
import {
  Copy,
  Download,
  Eye,
  FilePlus2,
  GitBranch,
  Home,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
  Calendar as CalendarIcon,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { currencySymbol } from "@/lib/quotation";

const TIMEFRAMES = [
  { v: "7", label: "Last 7 days" },
  { v: "30", label: "Last 30 days" },
  { v: "90", label: "Last 90 days" },
  { v: "all", label: "All time" },
  { v: "custom", label: "Custom range" },
];

const Records = () => {
  const { orgId, user } = useAuth();
  const nav = useNavigate();
  const [rows, setRows] = useState<DocumentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<DocStatus | "all">("all");
  const [docType, setDocType] = useState<DocType | "all">("all");
  const [timeframe, setTimeframe] = useState("30");
  const [customRange, setCustomRange] = useState<DateRange | undefined>();
  const [printJob, setPrintJob] = useState<{ q: Quotation; title: string } | null>(null);
  const [brand, setBrand] = useState<BrandingSettings>(() => loadBranding(orgId));
  const [userNames, setUserNames] = useState<Record<string, string>>({});

  useEffect(() => {
    setBrand(loadBranding(orgId));
    fetchBrandingRemote(orgId).then((r) => r && setBrand(r));
  }, [orgId]);

  useEffect(() => {
    if (!orgId) return;
    supabase.from("profiles").select("id, full_name, email").eq("org_id", orgId).then(({ data }) => {
      const m: Record<string, string> = {};
      (data || []).forEach((p: { id: string; full_name: string | null; email: string | null }) => {
        m[p.id] = p.full_name || p.email || "Unknown";
      });
      setUserNames(m);
    });
  }, [orgId]);

  useEffect(() => {
    if (!printJob) return;
    const t = setTimeout(() => {
      window.print();
      setPrintJob(null);
    }, 250);
    return () => clearTimeout(t);
  }, [printJob]);

  const onDownload = async (r: DocumentRow) => {
    try {
      const d = await getDocument(r.id);
      if (!d) throw new Error("Not found");
      setPrintJob({ q: d.payload as Quotation, title: DOC_TYPE_LABEL[d.doc_type] });
    } catch (e) {
      toast({ title: "Error", description: (e as Error).message, variant: "destructive" });
    }
  };


  const { fromDate, toDate } = useMemo(() => {
    if (timeframe === "all") return { fromDate: undefined, toDate: undefined };
    if (timeframe === "custom") {
      return {
        fromDate: customRange?.from ? format(customRange.from, "yyyy-MM-dd") : undefined,
        toDate: customRange?.to ? format(customRange.to, "yyyy-MM-dd") : undefined,
      };
    }
    const d = new Date();
    d.setDate(d.getDate() - parseInt(timeframe, 10));
    return { fromDate: d.toISOString().slice(0, 10), toDate: undefined };
  }, [timeframe, customRange]);

  const reload = async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      const r = await listDocuments(orgId, { search, status, from: fromDate, to: toDate });
      setRows(r);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to load records";
      toast({ title: "Error", description: msg, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(reload, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, search, status, timeframe, fromDate, toDate]);

  const filteredRows = useMemo(
    () => (docType === "all" ? rows : rows.filter((r) => r.doc_type === docType)),
    [rows, docType],
  );

  // Build a map to walk parent_id chain → find the root (original quotation) for each row
  const rowsById = useMemo(() => {
    const m = new Map<string, DocumentRow>();
    for (const r of rows) m.set(r.id, r);
    return m;
  }, [rows]);

  const getRoot = (r: DocumentRow): DocumentRow => {
    let cur = r;
    const seen = new Set<string>();
    while (cur.parent_id && rowsById.has(cur.parent_id) && !seen.has(cur.id)) {
      seen.add(cur.id);
      cur = rowsById.get(cur.parent_id)!;
    }
    return cur;
  };


  const metrics = useMemo(() => {
    const total = rows.length;
    const totalValue = rows.reduce((s, r) => s + Number(r.total || 0), 0);
    const approved = rows.filter((r) => r.status === "approved").length;
    const converted = rows.filter((r) =>
      ["converted_invoice", "converted_po"].includes(r.status),
    );
    const convertedValue = converted.reduce((s, r) => s + Number(r.total || 0), 0);
    const pending = rows.filter((r) =>
      ["draft", "sent", "under_discussion", "revised"].includes(r.status),
    ).length;
    const ratio = total > 0 ? Math.round(((approved + converted.length) / total) * 100) : 0;
    return { total, totalValue, approved, convertedValue, pending, ratio, converted: converted.length };
  }, [rows]);

  const onDuplicate = async (r: DocumentRow) => {
    try {
      const d = await duplicateDocument(r, user?.id || null);
      toast({ title: "Duplicated", description: d.doc_no });
      reload();
    } catch (e) {
      toast({ title: "Error", description: (e as Error).message, variant: "destructive" });
    }
  };
  const onRevise = async (r: DocumentRow) => {
    try {
      const d = await createRevision(r, user?.id || null);
      toast({ title: "Revision created", description: d.doc_no });
      nav(`/records/${d.id}`);
    } catch (e) {
      toast({ title: "Error", description: (e as Error).message, variant: "destructive" });
    }
  };
  const onDelete = async (r: DocumentRow) => {
    if (!confirm(`Delete ${r.doc_no}? This cannot be undone.`)) return;
    try {
      await deleteDocument(r.id);
      reload();
    } catch (e) {
      toast({ title: "Error", description: (e as Error).message, variant: "destructive" });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-mesh">
      <header className="no-print sticky top-0 z-30 backdrop-blur-xl bg-background/80 border-b">
        <div className="max-w-[1400px] mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2 group">
              <div className="h-7 w-7 rounded-lg bg-gradient-primary flex items-center justify-center shadow-glow">
                <Home className="h-3.5 w-3.5 text-primary-foreground" />
              </div>
              <div className="text-[15px] font-semibold tracking-tight">Records</div>
            </Link>
            <span className="text-xs text-muted-foreground">· {DOC_TYPE_LABEL.quotation} & commercial documents</span>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/">
              <Button size="sm" className="bg-gradient-primary text-primary-foreground border-0 shadow-glow">
                <Plus className="h-4 w-4 mr-1.5" /> New Quotation
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="no-print max-w-[1400px] mx-auto px-6 py-6 space-y-6">
        {/* Timeframe */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h1 className="text-2xl font-serif tracking-tight">Workflow Overview</h1>
          <div className="flex items-center gap-2">
            {timeframe === "custom" && (
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="h-10 gap-2 font-normal">
                    <CalendarIcon className="h-4 w-4" />
                    {customRange?.from ? (
                      customRange.to ? (
                        <>{format(customRange.from, "MMM d")} – {format(customRange.to, "MMM d, yyyy")}</>
                      ) : (
                        format(customRange.from, "MMM d, yyyy")
                      )
                    ) : (
                      <span className="text-muted-foreground">Pick dates</span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="end">
                  <Calendar
                    mode="range"
                    selected={customRange}
                    onSelect={setCustomRange}
                    numberOfMonths={2}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            )}
            <Select value={timeframe} onValueChange={setTimeframe}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TIMEFRAMES.map((t) => <SelectItem key={t.v} value={t.v}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Metric cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <MetricCard label="Documents" value={metrics.total.toString()} sub={`${metrics.pending} in pipeline`} />
          <MetricCard label="Total Quoted Value" value={fmtMoney(rows[0]?.currency || "INR", metrics.totalValue)} />
          <MetricCard label="Converted Value" value={fmtMoney(rows[0]?.currency || "INR", metrics.convertedValue)} sub={`${metrics.converted} converted`} />
          <MetricCard label="Approval Ratio" value={`${metrics.ratio}%`} sub={`${metrics.approved} approved`} />
        </div>

        {/* Sub-tabs by document type */}
        <DocTypeTabs value={docType} onChange={setDocType} rows={rows} />

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl border bg-card/60 backdrop-blur">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Search doc #, client, company, project…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 h-9" />
          </div>
          <Select value={status} onValueChange={(v) => setStatus(v as DocStatus | "all")}>
            <SelectTrigger className="w-44 h-9"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {Object.entries(DOC_STATUS_LABEL).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {/* Table */}
        <div className="rounded-xl border bg-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-primary hover:bg-primary border-b-0 [&>th]:text-primary-foreground [&>th]:font-semibold [&>th]:tracking-tight">
                <TableHead>Doc #</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Client</TableHead>
                <TableHead className="text-right">Items pitched</TableHead>
                <TableHead className="text-right">Items closed</TableHead>
                <TableHead className="text-right">Value pitched</TableHead>
                <TableHead className="text-right">Value closed</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={10} className="text-center text-muted-foreground py-10">Loading…</TableCell></TableRow>
              ) : filteredRows.length === 0 ? (
                <TableRow><TableCell colSpan={10} className="text-center text-muted-foreground py-10">
                  No records in this view. <Link to="/" className="text-primary underline">Create a new quotation</Link>.
                </TableCell></TableRow>
              ) : filteredRows.map((r) => {
                const root = getRoot(r);
                const itemsPitched = root.payload?.items?.length ?? 0;
                const itemsClosed = r.payload?.items?.length ?? 0;
                const valuePitched = Number(root.total || 0);
                const valueClosed = Number(r.total || 0);
                const isRoot = root.id === r.id;
                return (
                <TableRow key={r.id} className="hover:bg-muted/40 cursor-pointer" onClick={() => nav(`/records/${r.id}`)}>
                  <TableCell className="font-mono text-xs">{r.doc_no}</TableCell>
                  <TableCell className="text-xs">{DOC_TYPE_LABEL[r.doc_type]}</TableCell>
                  <TableCell>
                    <div className="text-sm">{r.company_name || "—"}</div>
                    <div className="text-[11px] text-muted-foreground">{r.contact_person || ""}</div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-sm">{itemsPitched}</TableCell>
                  <TableCell className="text-right tabular-nums text-sm">
                    {isRoot ? <span className="text-muted-foreground">—</span> : itemsClosed}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-sm">{fmtMoney(r.currency || "INR", valuePitched)}</TableCell>
                  <TableCell className="text-right tabular-nums text-sm">
                    {isRoot ? <span className="text-muted-foreground">—</span> : fmtMoney(r.currency || "INR", valueClosed)}
                  </TableCell>
                  <TableCell><StatusBadge status={r.status} /></TableCell>
                  <TableCell>
                    <div className="text-sm font-medium">{relativeTime(r.updated_at)}</div>
                    <div className="text-[11px] text-muted-foreground">{new Date(r.updated_at).toLocaleDateString()}</div>
                    {r.prepared_by && userNames[r.prepared_by] && (
                      <div className="text-[11px] text-muted-foreground italic">by {userNames[r.prepared_by]}</div>
                    )}
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>

                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => nav(`/records/${r.id}`)} title="View"><Eye className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onDuplicate(r)} title="Duplicate"><Copy className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onRevise(r)} title="New Revision"><GitBranch className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onDownload(r)} title="Download / Print"><Download className="h-3.5 w-3.5" /></Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-7 w-7"><MoreHorizontal className="h-3.5 w-3.5" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => nav(`/records/${r.id}`)}><FilePlus2 className="h-3.5 w-3.5 mr-2" /> Open & Edit</DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive" onClick={() => onDelete(r)}><Trash2 className="h-3.5 w-3.5 mr-2" /> Delete</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </TableCell>
                </TableRow>
                );
              })}

            </TableBody>
          </Table>
        </div>
      </main>
      {printJob && (
        <div className="print-source fixed -left-[9999px] top-0 print:static print:left-auto">
          <QuotationPreview q={printJob.q} brand={brand} docTitle={printJob.title} />
        </div>
      )}
    </div>
  );
};

const MetricCard = ({ label, value, sub }: { label: string; value: string; sub?: string }) => (
  <div className="p-4 rounded-xl border bg-card/80 backdrop-blur">
    <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
    <div className="text-2xl font-semibold mt-1 tabular-nums">{value}</div>
    {sub && <div className="text-[11px] text-muted-foreground mt-0.5">{sub}</div>}
  </div>
);

function fmtMoney(currency: string, n: number) {
  const sym = currencySymbol(currency);
  return `${sym}${n.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

function relativeTime(iso: string) {
  const then = new Date(iso).getTime();
  const diff = Date.now() - then;
  const s = Math.max(0, Math.floor(diff / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d} day${d === 1 ? "" : "s"} ago`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo} mo ago`;
  const y = Math.floor(mo / 12);
  return `${y}y ago`;
}


const TAB_GROUPS: { value: DocType | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "quotation", label: "Quotations" },
  { value: "proforma_invoice", label: "Proforma" },
  { value: "sales_invoice", label: "Sales Invoices" },
  { value: "purchase_order", label: "Purchase Orders" },
  { value: "purchase_invoice", label: "Purchase Invoices" },
  { value: "delivery_challan", label: "Delivery Challans" },
  { value: "work_order", label: "Work Orders" },
  { value: "dispatch_document", label: "Dispatch" },
];

const DocTypeTabs = ({
  value,
  onChange,
  rows,
}: {
  value: DocType | "all";
  onChange: (v: DocType | "all") => void;
  rows: DocumentRow[];
}) => {
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: rows.length };
    for (const r of rows) c[r.doc_type] = (c[r.doc_type] || 0) + 1;
    return c;
  }, [rows]);
  return (
    <Tabs value={value} onValueChange={(v) => onChange(v as DocType | "all")}>
      <TabsList className="grid w-full grid-cols-9 h-auto p-1 gap-1 rounded-2xl bg-muted/60 backdrop-blur">
        {TAB_GROUPS.map((t) => (
          <TabsTrigger
            key={t.value}
            value={t.value}
            className="gap-1.5 rounded-xl px-2 py-2 text-[12px] font-medium transition-all data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-glow"
          >
            <span className="truncate">{t.label}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white text-muted-foreground tabular-nums data-[state=active]:bg-white data-[state=active]:text-primary">
              {counts[t.value] || 0}
            </span>
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
};

export default Records;
