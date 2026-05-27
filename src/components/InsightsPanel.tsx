import { useState } from "react";
import {
  DocumentRow,
  DocStatus,
  DocType,
  DOC_STATUS_LABEL,
} from "@/lib/documents";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ConvertToMenu } from "@/components/ConvertToMenu";
import { History, ChevronRight, Clock, Package, IndianRupee, CalendarDays, Activity } from "lucide-react";

type HistoryEntry = { to_status: DocStatus; note: string | null; changed_at: string; changed_by?: string | null };

const daysBetween = (a: Date, b: Date) =>
  Math.max(0, Math.floor((b.getTime() - a.getTime()) / 86400000));

const relTime = (iso: string) => {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  const d = Math.floor(diff / 86400);
  if (d < 30) return `${d}d ago`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo}mo ago`;
  return `${Math.floor(d / 365)}y ago`;
};

const fmtMoney = (n: number, currency: string | null) => {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 0,
    }).format(n || 0);
  } catch {
    return `${currency || ""} ${Math.round(n || 0).toLocaleString()}`;
  }
};

interface Props {
  doc: DocumentRow;
  history: HistoryEntry[];
  onStatusChange: (s: DocStatus) => void;
  onConvert: (t: DocType) => void;
  userNames?: Record<string, string>;
  createdByName?: string | null;
}

export const InsightsPanel = ({ doc, history, onStatusChange, onConvert, userNames = {}, createdByName }: Props) => {
  const [open, setOpen] = useState(false);
  const items = (doc.payload?.items || []).length;
  const created = new Date(doc.created_at);
  const updated = new Date(doc.updated_at);
  const now = new Date();
  const daysOpen = daysBetween(created, now);
  const recent = history.slice().reverse().slice(0, 3);

  const Stat = ({
    icon: Icon,
    label,
    value,
    hint,
    tone = "primary",
  }: {
    icon: typeof Clock;
    label: string;
    value: React.ReactNode;
    hint?: React.ReactNode;
    tone?: "primary" | "emerald" | "amber" | "sky" | "violet";
  }) => {
    const tones: Record<string, string> = {
      primary: "text-primary bg-primary/10",
      emerald: "text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10",
      amber: "text-amber-600 bg-amber-50 dark:bg-amber-500/10",
      sky: "text-sky-600 bg-sky-50 dark:bg-sky-500/10",
      violet: "text-violet-600 bg-violet-50 dark:bg-violet-500/10",
    };
    return (
      <div className="group relative rounded-xl bg-card px-4 py-3.5 border border-border/60 hover:border-primary/30 hover:shadow-sm transition-all">
        <div className="flex items-center gap-2">
          <span className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${tones[tone]}`}>
            <Icon className="h-3.5 w-3.5" />
          </span>
          <span className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground font-semibold">
            {label}
          </span>
        </div>
        <div className="mt-2 text-lg font-semibold text-foreground tabular-nums leading-tight truncate">{value}</div>
        {hint && <div className="text-[11px] text-muted-foreground mt-0.5 truncate">{hint}</div>}
      </div>
    );
  };

  return (
    <section className="rounded-2xl border bg-gradient-to-b from-primary/[0.03] to-transparent shadow-sm overflow-hidden">
      {/* Stats row */}
      <div className="p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <Stat tone="primary" icon={Package} label="Items" value={items} hint={doc.revision_no > 0 ? `Revision ${doc.revision_no}` : "Original draft"} />
        <Stat tone="emerald" icon={IndianRupee} label="Value" value={fmtMoney(doc.total, doc.currency)} hint={doc.currency || "INR"} />
        <Stat tone="sky" icon={CalendarDays} label="Days open" value={daysOpen} hint={`Created ${created.toLocaleDateString()}${createdByName ? ` · by ${createdByName}` : ""}`} />
        <Stat tone="violet" icon={Clock} label="Last activity" value={relTime(doc.updated_at)} hint={updated.toLocaleDateString()} />
        <Stat tone="amber" icon={Activity} label="Status" value={DOC_STATUS_LABEL[doc.status]} hint={doc.parent_id ? "Converted from earlier doc" : "Root document"} />
      </div>

      {/* Action row */}
      <div className="border-t border-primary/10 bg-primary/[0.04] px-5 py-4 flex flex-wrap items-center gap-3">
        <span className="text-[10.5px] uppercase tracking-[0.08em] text-primary/80 font-semibold">
          Update status
        </span>
        <Select value={doc.status} onValueChange={(v) => onStatusChange(v as DocStatus)}>
          <SelectTrigger className="w-44 h-9 text-xs bg-background border-primary/20"><SelectValue /></SelectTrigger>
          <SelectContent>
            {Object.entries(DOC_STATUS_LABEL).map(([v, l]) => (
              <SelectItem key={v} value={v}>{l}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <ConvertToMenu onConvert={onConvert} />
        <div className="flex-1" />
        <Sheet>
          <SheetTrigger asChild>
            <Button size="sm" variant="outline" className="border-primary/20 text-primary hover:bg-primary hover:text-primary-foreground hover:border-primary">
              <History className="h-3.5 w-3.5 mr-1.5" /> Full history
            </Button>
          </SheetTrigger>
          <SheetContent>
            <SheetHeader><SheetTitle>Activity</SheetTitle></SheetHeader>
            <div className="mt-4 space-y-3">
              {history.length === 0 && (
                <div className="text-sm text-muted-foreground">No activity yet.</div>
              )}
              {history.slice().reverse().map((e, i) => {
                const who = e.changed_by ? userNames[e.changed_by] : null;
                return (
                <div key={i} className="border-l-2 border-primary/40 pl-3">
                  <div className="text-sm font-medium">{DOC_STATUS_LABEL[e.to_status]}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {new Date(e.changed_at).toLocaleString()}
                    {who && <> · by {who}</>}
                  </div>
                  {e.note && <div className="text-xs mt-1">{e.note}</div>}
                </div>
                );
              })}
            </div>
          </SheetContent>
        </Sheet>
      </div>

      {/* History preview */}
      {recent.length > 0 && (
        <div className="border-t border-primary/10 px-5 py-4 bg-background">
          <button
            onClick={() => setOpen((o) => !o)}
            className="w-full flex items-center justify-between text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground font-semibold hover:text-primary transition"
          >
            <span>Recent activity</span>
            <ChevronRight className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-90" : ""}`} />
          </button>
          <ol className="mt-3 space-y-2.5 border-l-2 border-primary/15 pl-4 ml-1">
            {(open ? history.slice().reverse() : recent).map((e, i) => {
              const who = e.changed_by ? userNames[e.changed_by] : null;
              return (
              <li key={i} className="relative flex items-center gap-2 text-xs">
                <span className="absolute -left-[21px] h-2 w-2 rounded-full bg-primary ring-4 ring-background" />
                <span className="font-medium text-foreground">{DOC_STATUS_LABEL[e.to_status]}</span>
                <span className="text-muted-foreground">· {relTime(e.changed_at)}</span>
                {who && <span className="text-muted-foreground">· {who}</span>}
                {e.note && <span className="text-muted-foreground truncate">— {e.note}</span>}
              </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
};
