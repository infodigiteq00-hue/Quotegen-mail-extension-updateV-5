import { FileUp, Loader2, Sparkles, X } from "lucide-react";
import { useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Quotation, QuotationItem, emptyQuotation } from "@/lib/quotation";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onExtracted: (q: Quotation) => void;
}

const ACCEPT = "image/png,image/jpeg,image/jpg,image/webp,image/heic,application/pdf";
const MAX_BYTES = 15 * 1024 * 1024; // 15 MB

const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const s = String(r.result || "");
      const idx = s.indexOf(",");
      resolve(idx >= 0 ? s.slice(idx + 1) : s);
    };
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

export const ExtractDocumentDialog = ({ open, onOpenChange, onExtracted }: Props) => {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { orgId } = useAuth();

  const pick = (f: File | null) => {
    if (!f) return;
    if (f.size > MAX_BYTES) {
      toast.error("File too large (max 15 MB)");
      return;
    }
    setFile(f);
  };

  const run = async () => {
    if (!file) {
      toast.error("Please upload a PDF or image first");
      return;
    }
    setLoading(true);
    try {
      const file_base64 = await fileToBase64(file);
      const { data, error } = await supabase.functions.invoke("extract-quotation-document", {
        body: { file_base64, mime_type: file.type || "application/octet-stream", filename: file.name },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      const q = emptyQuotation(orgId);
      q.subject = data.subject || "";
      q.client = data.client;
      q.urgency = data.urgency || "normal";
      q.terms = data.terms;
      q.notes = data.notes || [];
      const rawItems = (data.items || []).map((it: any) => ({
        item_name: it.item_name || "",
        description: it.description || "",
        qty: it.qty || 0,
        unit: it.unit || "Nos",
        moc: it.moc || "",
        group: it.category || it.group || "Items",
        id: crypto.randomUUID(),
        unit_price: 0,
        discount: 0,
      }));
      const order: string[] = [];
      rawItems.forEach((it: QuotationItem) => { if (!order.includes(it.group!)) order.push(it.group!); });
      q.items = rawItems.sort((a: QuotationItem, b: QuotationItem) => order.indexOf(a.group!) - order.indexOf(b.group!));
      onExtracted(q);
      toast.success(`Extracted ${q.items.length} item${q.items.length !== 1 ? "s" : ""} from document`);
      onOpenChange(false);
      setFile(null);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Extraction failed";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!loading) onOpenChange(v); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <div className="p-1.5 rounded-md bg-gradient-primary text-primary-foreground">
              <FileUp className="h-4 w-4" />
            </div>
            Extract from Document
          </DialogTitle>
          <DialogDescription>
            Upload an RFQ as a PDF or image (scan, photo, screenshot). The AI reads the document (OCR for images), then parses, normalizes and structures it into a quotation — same as the email flow.
          </DialogDescription>
        </DialogHeader>

        <div
          onDragOver={(e) => { e.preventDefault(); }}
          onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files?.[0] ?? null); }}
          onClick={() => inputRef.current?.click()}
          className="cursor-pointer rounded-xl border-2 border-dashed border-border hover:border-primary/60 hover:bg-primary/[0.03] transition-colors p-8 text-center"
        >
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            className="hidden"
            onChange={(e) => pick(e.target.files?.[0] ?? null)}
          />
          {file ? (
            <div className="flex items-center justify-center gap-3">
              <div className="text-left">
                <div className="text-sm font-medium truncate max-w-[360px]">{file.name}</div>
                <div className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(0)} KB · {file.type || "file"}</div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={(e) => { e.stopPropagation(); setFile(null); if (inputRef.current) inputRef.current.value = ""; }}
                disabled={loading}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 text-muted-foreground">
              <FileUp className="h-8 w-8" />
              <div className="text-sm"><span className="text-foreground font-medium">Click to upload</span> or drag & drop</div>
              <div className="text-[11px]">PDF, PNG, JPG, WEBP — up to 15 MB</div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>Cancel</Button>
          <Button onClick={run} disabled={loading || !file} className="bg-gradient-primary text-primary-foreground border-0 shadow-glow">
            {loading ? (<><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Extracting...</>) : (<><Sparkles className="h-4 w-4 mr-2" /> Extract Quotation</>)}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
