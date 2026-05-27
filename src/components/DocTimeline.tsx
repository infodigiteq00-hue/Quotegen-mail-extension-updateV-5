import { DocStatus, DOC_STATUS_LABEL } from "@/lib/documents";
import { Circle } from "lucide-react";

type Entry = {
  to_status: DocStatus;
  note?: string | null;
  changed_at: string;
  changed_by?: string | null;
};

export const DocTimeline = ({ entries, userNames }: { entries: Entry[]; userNames?: Record<string, string> }) => {
  if (!entries.length)
    return <div className="text-xs text-muted-foreground">No status history yet.</div>;
  return (
    <ol className="relative border-l border-border pl-4 space-y-4">
      {entries.map((e, i) => {
        const who = e.changed_by && userNames?.[e.changed_by];
        return (
        <li key={i} className="relative">
          <span className="absolute -left-[19px] top-1.5 inline-flex h-3 w-3 rounded-full bg-primary ring-4 ring-background">
            <Circle className="h-3 w-3 opacity-0" />
          </span>
          <div className="text-sm font-medium">{DOC_STATUS_LABEL[e.to_status]}</div>
          <div className="text-[11px] text-muted-foreground">
            {new Date(e.changed_at).toLocaleString()}
            {who && <> · by {who}</>}
          </div>
          {e.note && <div className="text-xs mt-1 text-foreground/80">{e.note}</div>}
        </li>
        );
      })}
    </ol>
  );
};
