import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  DocumentRow,
  DocStatus,
  DOC_STATUS_LABEL,
  DOC_TYPE_LABEL,
  convertDocument,
  createRevision,
  duplicateDocument,
  getDocument,
  listHistory,
  updateStatus,
  saveDocument,
  DocType,
  requiresConvertConfirmation,
} from "@/lib/documents";
import { StatusBadge } from "@/components/StatusBadge";
import { ConvertToMenu } from "@/components/ConvertToMenu";
import { ConvertConfirmDialog } from "@/components/ConvertConfirmDialog";
import { InsightsPanel } from "@/components/InsightsPanel";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ArrowLeft, Copy, Download, GitBranch, History, Loader2, MoreHorizontal, Save } from "lucide-react";
import { QuotationPreview } from "@/components/QuotationPreview";
import { QuotationEditor } from "@/components/QuotationEditor";
import { BrandingSettings, loadBranding, fetchBrandingRemote } from "@/lib/branding";
import { Quotation } from "@/lib/quotation";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

const DocumentDetail = () => {
  const { id = "" } = useParams();
  const { orgId, user } = useAuth();
  const nav = useNavigate();
  const [doc, setDoc] = useState<DocumentRow | null>(null);
  const [history, setHistory] = useState<{ to_status: DocStatus; note: string | null; changed_at: string; changed_by?: string | null }[]>([]);
  const [userNames, setUserNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [brand, setBrand] = useState<BrandingSettings>(() => loadBranding(orgId));
  const [editing, setEditing] = useState<Quotation | null>(null);
  const [saving, setSaving] = useState(false);
  const [convertTarget, setConvertTarget] = useState<DocType | null>(null);
  const [convertOpen, setConvertOpen] = useState(false);

  const reload = async () => {
    setLoading(true);
    const d = await getDocument(id);
    setDoc(d);
    if (d) {
      setEditing(d.payload as Quotation);
      const h = await listHistory(id);
      setHistory(h as never);
    }
    setLoading(false);
  };

  useEffect(() => { reload(); /* eslint-disable-next-line */ }, [id]);
  useEffect(() => {
    setBrand(loadBranding(orgId));
    fetchBrandingRemote(orgId).then((r) => r && setBrand(r));
    if (orgId) {
      supabase.from("profiles").select("id, full_name, email").eq("org_id", orgId).then(({ data }) => {
        const m: Record<string, string> = {};
        (data || []).forEach((p: { id: string; full_name: string | null; email: string | null }) => {
          m[p.id] = p.full_name || p.email || "Unknown";
        });
        setUserNames(m);
      });
    }
  }, [orgId]);
  useEffect(() => {
    if (!doc || !editing) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("print") === "1") {
      const t = setTimeout(() => window.print(), 400);
      return () => clearTimeout(t);
    }
  }, [doc, editing]);

  if (loading) return <div className="min-h-screen grid place-items-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
  if (!doc) return <div className="min-h-screen grid place-items-center text-muted-foreground">Document not found. <Link to="/records" className="text-primary ml-2 underline">Back</Link></div>;

  const onStatusChange = async (s: DocStatus) => {
    try { await updateStatus(doc.id, s, doc.status, user?.id || null); reload(); }
    catch (e) { toast({ title: "Error", description: (e as Error).message, variant: "destructive" }); }
  };

  const runConvert = async (target: DocType, override?: Quotation) => {
    try {
      const created = await convertDocument(doc, target, user?.id || null, override);
      toast({ title: "Converted", description: `${DOC_TYPE_LABEL[target]} ${created.doc_no}` });
      nav(`/records/${created.id}`);
    } catch (e) { toast({ title: "Error", description: (e as Error).message, variant: "destructive" }); }
  };

  const onConvert = async (target: DocType) => {
    if (requiresConvertConfirmation(doc.doc_type)) {
      setConvertTarget(target);
      setConvertOpen(true);
      return;
    }
    await runConvert(target);
  };

  const onSave = async () => {
    if (!orgId || !editing) return;
    setSaving(true);
    try {
      await saveDocument({ orgId, id: doc.id, docType: doc.doc_type, q: editing });
      toast({ title: "Saved" });
      reload();
    } catch (e) { toast({ title: "Error", description: (e as Error).message, variant: "destructive" }); }
    finally { setSaving(false); }
  };

  const onDuplicate = async () => {
    const d = await duplicateDocument(doc, user?.id || null);
    nav(`/records/${d.id}`);
  };
  const onRevise = async () => {
    const d = await createRevision(doc, user?.id || null);
    nav(`/records/${d.id}`);
  };

  const onExport = () => window.print();
  const docTitle = DOC_TYPE_LABEL[doc.doc_type];

  return (
    <div className="min-h-screen bg-background">
      {/* Slim top bar */}
      <header className="no-print sticky top-0 z-30 bg-background/95 backdrop-blur border-b">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link to="/records" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Records
          </Link>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={onSave} disabled={saving}>
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            </Button>
            <Button size="sm" onClick={onExport}>
              <Download className="h-3.5 w-3.5 mr-1.5" /> Export
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="ghost"><MoreHorizontal className="h-4 w-4" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={onDuplicate}><Copy className="h-3.5 w-3.5 mr-2" /> Duplicate</DropdownMenuItem>
                <DropdownMenuItem onClick={onRevise}><GitBranch className="h-3.5 w-3.5 mr-2" /> New revision</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="no-print max-w-5xl mx-auto px-4 py-6 space-y-5">
        {/* Title block */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="min-w-0">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">{docTitle}</div>
            <h1 className="font-mono text-2xl font-semibold truncate">{doc.doc_no}</h1>
            <div className="text-sm text-muted-foreground mt-1 truncate">
              {doc.company_name || doc.client_name || "—"}
              {doc.revision_no > 0 && <> · Rev #{doc.revision_no}</>}
            </div>
          </div>
          <StatusBadge status={doc.status} />
        </div>

        {/* Insights panel */}
        <InsightsPanel
          doc={doc}
          history={history}
          onStatusChange={onStatusChange}
          onConvert={onConvert}
          userNames={userNames}
          createdByName={doc.prepared_by ? userNames[doc.prepared_by] || null : null}
        />

        {/* Edit / Preview */}
        <Tabs defaultValue="edit" className="w-full">
          <TabsList>
            <TabsTrigger value="edit" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Edit</TabsTrigger>
            <TabsTrigger value="preview" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">Preview</TabsTrigger>
          </TabsList>
          <TabsContent value="edit" className="mt-4 min-w-0">
            <div className="overflow-x-auto">
              {editing && <QuotationEditor q={editing} setQ={setEditing} />}
            </div>
          </TabsContent>
          <TabsContent value="preview" className="mt-4 min-w-0">
            <div className="rounded-xl border bg-muted/30 p-3 overflow-auto">
              {editing && <QuotationPreview q={editing} brand={brand} docTitle={docTitle} />}
            </div>
          </TabsContent>
        </Tabs>
      </main>

      <div className="print-source fixed -left-[9999px] top-0 print:static print:left-auto">
        {editing && <QuotationPreview q={editing} brand={brand} docTitle={docTitle} />}
      </div>

      <ConvertConfirmDialog
        open={convertOpen}
        onOpenChange={setConvertOpen}
        target={convertTarget}
        source={editing}
        onConfirm={async ({ q, droppedCount }) => {
          if (!convertTarget) return;
          await runConvert(convertTarget, q);
          if (droppedCount > 0) {
            toast({ title: "Items adjusted", description: `${droppedCount} line item${droppedCount === 1 ? "" : "s"} excluded from the new document.` });
          }
        }}
      />
    </div>
  );
};

export default DocumentDetail;
