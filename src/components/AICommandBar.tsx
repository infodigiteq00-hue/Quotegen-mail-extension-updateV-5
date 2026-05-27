import { useState, useRef, useEffect } from "react";
import { Sparkles, Loader2, Undo2, Redo2, Wand2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Quotation } from "@/lib/quotation";
import { Action, applyActions } from "@/lib/quotationActions";

interface Props {
  q: Quotation;
  onApply: (next: Quotation) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

const SUGGESTIONS = [
  "make descriptions shorter",
  "add 5% discount below 2000",
  "group all SS316 items together",
  "add gst",
  "remove empty rows",
  "make it look premium",
  "professional tone pls",
  "highlight urgent items",
];

export const AICommandBar = ({ q, onApply, onUndo, onRedo, canUndo, canRedo }: Props) => {
  const [cmd, setCmd] = useState("");
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") { e.preventDefault(); setOpen(true); setTimeout(() => inputRef.current?.focus(), 50); }
      if ((e.metaKey || e.ctrlKey) && e.key === "z" && !e.shiftKey) { e.preventDefault(); onUndo(); }
      if ((e.metaKey || e.ctrlKey) && (e.key === "y" || (e.shiftKey && e.key === "z"))) { e.preventDefault(); onRedo(); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onUndo, onRedo]);

  const run = async (text?: string) => {
    const command = (text ?? cmd).trim();
    if (!command) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("quotation-assistant", { body: { command, quotation: q } });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const actions: Action[] = data.actions || [];
      if (actions.length === 0) { toast.info(data.summary || "Nothing to change"); return; }
      const { q: next, summary } = applyActions(q, actions);
      onApply(next);
      toast.success(data.summary || summary, { description: actions.length > 1 ? `${actions.length} actions applied` : undefined });
      setCmd("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI assistant failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="no-print fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-[min(720px,calc(100vw-2rem))]">
      <div className="rounded-2xl border bg-card/95 backdrop-blur-xl shadow-glow overflow-hidden">
        {/* Suggestions */}
        {open && (
          <div className="px-3 pt-3 pb-1 flex flex-wrap gap-1.5 border-b">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => run(s)}
                disabled={loading}
                className="text-[11px] px-2.5 py-1 rounded-full border bg-background hover:bg-accent hover:text-accent-foreground transition-colors disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center gap-1 p-2">
          <div className="flex items-center gap-1 px-2">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onUndo} disabled={!canUndo} title="Undo (⌘Z)">
              <Undo2 className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onRedo} disabled={!canRedo} title="Redo (⌘⇧Z)">
              <Redo2 className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="h-6 w-px bg-border" />

          <div className="flex-1 flex items-center gap-2 px-2">
            <Sparkles className="h-4 w-4 text-primary shrink-0" />
            <input
              ref={inputRef}
              value={cmd}
              onChange={(e) => setCmd(e.target.value)}
              onFocus={() => setOpen(true)}
              onKeyDown={(e) => { if (e.key === "Enter") run(); if (e.key === "Escape") { setOpen(false); inputRef.current?.blur(); } }}
              placeholder="Ask AI to modify quotation…  (⌘K)"
              className="flex-1 bg-transparent outline-none text-sm placeholder:text-muted-foreground py-2"
              disabled={loading}
            />
            {open && (
              <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground p-1">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <Button
            size="sm"
            onClick={() => run()}
            disabled={loading || !cmd.trim()}
            className="bg-gradient-primary text-primary-foreground border-0 h-8"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><Wand2 className="h-3.5 w-3.5 mr-1.5" />Run</>}
          </Button>
        </div>
      </div>
    </div>
  );
};
