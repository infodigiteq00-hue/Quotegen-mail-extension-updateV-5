import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Quotation } from "@/lib/quotation";
import { DOC_TYPE_LABEL, DocType } from "@/lib/documents";
import { ArrowRightLeft, ListChecks, FileText, Info } from "lucide-react";

export type ConvertConfirmResult = {
  q: Quotation;
  approvedCount: number;
  droppedCount: number;
};

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: DocType | null;
  source: Quotation | null;
  onConfirm: (result: ConvertConfirmResult) => Promise<void> | void;
}

export const ConvertConfirmDialog = ({ open, onOpenChange, target, source, onConfirm }: Props) => {
  const [keep, setKeep] = useState<Record<string, boolean>>({});
  const [subject, setSubject] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [payment, setPayment] = useState("");
  const [delivery, setDelivery] = useState("");
  const [deliveryTimeline, setDeliveryTimeline] = useState("");
  const [shipping, setShipping] = useState("");
  const [incoterms, setIncoterms] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  // Prefill from the source quotation every time the dialog opens for a new doc.
  useEffect(() => {
    if (!open || !source) return;
    const map: Record<string, boolean> = {};
    source.items.forEach((it) => (map[it.id] = true));
    setKeep(map);
    const t = source.terms || ({} as Quotation["terms"]);
    setSubject(source.subject || "");
    setValidUntil(source.valid_until || "");
    setPayment(t.payment_terms || "");
    setDelivery(t.delivery_terms || "");
    setDeliveryTimeline(t.delivery_timeline || "");
    setShipping(t.shipping_terms || "");
    setIncoterms(t.incoterms || "");
    setNotes((source.notes || []).join("\n"));
  }, [open, source]);

  const toggle = (id: string) => setKeep((m) => ({ ...m, [id]: !m[id] }));
  const setAll = (val: boolean) => {
    if (!source) return;
    const m: Record<string, boolean> = {};
    source.items.forEach((it) => (m[it.id] = val));
    setKeep(m);
  };

  const stats = useMemo(() => {
    if (!source) return { kept: 0, dropped: 0, total: 0 };
    const total = source.items.length;
    const kept = source.items.filter((i) => keep[i.id]).length;
    return { kept, dropped: total - kept, total };
  }, [keep, source]);

  const hasAnyTerms = !!(payment || delivery || deliveryTimeline || shipping || incoterms);

  const handleConfirm = async () => {
    if (!source || !target) return;
    setBusy(true);
    try {
      const filteredItems = source.items.filter((i) => keep[i.id]);
      const q: Quotation = {
        ...source,
        subject,
        valid_until: validUntil,
        items: filteredItems,
        terms: {
          ...source.terms,
          payment_terms: payment,
          delivery_terms: delivery,
          delivery_timeline: deliveryTimeline,
          shipping_terms: shipping,
          incoterms: incoterms,
        },
        notes: notes.split("\n").map((n) => n.trim()).filter(Boolean),
      };
      await onConfirm({ q, approvedCount: stats.kept, droppedCount: stats.dropped });
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  };

  if (!target) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowRightLeft className="h-4 w-4 text-primary" /> Convert to {DOC_TYPE_LABEL[target]}
          </DialogTitle>
          <DialogDescription>
            Terms below are pre-filled from the source document — edit anything that needs to change before generating.
          </DialogDescription>
        </DialogHeader>

        <div className="overflow-y-auto pr-1 space-y-5">
          {/* Header */}
          <section className="grid md:grid-cols-2 gap-3">
            <div className="md:col-span-2">
              <label className="text-[11px] uppercase tracking-wider text-muted-foreground">Subject</label>
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Will be re-titled to the new doc type" />
            </div>
            <div>
              <label className="text-[11px] uppercase tracking-wider text-muted-foreground">Valid until</label>
              <Input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
            </div>
          </section>

          {/* Line items */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <ListChecks className="h-4 w-4 text-primary" /> Approved line items
                <span className="text-xs font-normal text-muted-foreground">
                  {stats.kept}/{stats.total} kept · {stats.dropped} dropped
                </span>
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setAll(true)}>Select all</Button>
                <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setAll(false)}>Clear</Button>
              </div>
            </div>
            <div className="rounded-lg border divide-y max-h-72 overflow-y-auto">
              {source?.items.map((it) => (
                <label key={it.id} className="flex items-start gap-3 p-2.5 hover:bg-muted/40 cursor-pointer">
                  <Checkbox checked={!!keep[it.id]} onCheckedChange={() => toggle(it.id)} className="mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{it.item_name || "Unnamed"}</div>
                    <div className="text-[11px] text-muted-foreground truncate">{it.description}</div>
                  </div>
                  <div className="text-right text-xs tabular-nums shrink-0">
                    <div>{it.qty} {it.unit}</div>
                    <div className="text-muted-foreground">@ {it.unit_price}</div>
                  </div>
                </label>
              ))}
              {!source?.items.length && (
                <div className="p-4 text-xs text-muted-foreground text-center">No line items.</div>
              )}
            </div>
          </section>

          {/* Terms */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <FileText className="h-4 w-4 text-primary" /> Commercial terms
              {!hasAnyTerms && (
                <span className="flex items-center gap-1 text-[11px] font-normal text-amber-600 dark:text-amber-400">
                  <Info className="h-3 w-3" /> Source had no terms — fill in below
                </span>
              )}
            </div>
            <div className="grid md:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] uppercase tracking-wider text-muted-foreground">Payment terms</label>
                <Textarea value={payment} onChange={(e) => setPayment(e.target.value)} rows={2} />
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wider text-muted-foreground">Delivery terms</label>
                <Textarea value={delivery} onChange={(e) => setDelivery(e.target.value)} rows={2} />
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wider text-muted-foreground">Delivery timeline</label>
                <Input value={deliveryTimeline} onChange={(e) => setDeliveryTimeline(e.target.value)} placeholder="e.g. 4–6 weeks ex-works" />
              </div>
              <div>
                <label className="text-[11px] uppercase tracking-wider text-muted-foreground">Incoterms</label>
                <Input value={incoterms} onChange={(e) => setIncoterms(e.target.value)} placeholder="e.g. FOB Mumbai" />
              </div>
              <div className="md:col-span-2">
                <label className="text-[11px] uppercase tracking-wider text-muted-foreground">Shipping terms</label>
                <Input value={shipping} onChange={(e) => setShipping(e.target.value)} />
              </div>
              <div className="md:col-span-2">
                <label className="text-[11px] uppercase tracking-wider text-muted-foreground">Notes (one per line)</label>
                <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
              </div>
            </div>
          </section>
        </div>

        <DialogFooter className="border-t pt-3">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
          <Button onClick={handleConfirm} disabled={busy || stats.kept === 0} className="bg-gradient-primary text-primary-foreground border-0">
            {busy ? "Converting…" : `Convert · ${stats.kept} item${stats.kept === 1 ? "" : "s"}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
