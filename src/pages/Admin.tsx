import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, Loader2, Check, X, Building2, Shield, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

type Req = {
  id: string; full_name: string; email: string; phone: string | null;
  company_name: string; industry: string | null; team_size: string | null;
  status: string; created_at: string;
};
type Org = { id: string; name: string; industry: string | null; status: string; created_at: string; ai_matcher_enabled: boolean };

export default function Admin() {
  const { signOut } = useAuth();
  const [reqs, setReqs] = useState<Req[]>([]);
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [tab, setTab] = useState<"requests" | "orgs">("requests");
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const [{ data: r }, { data: o }] = await Promise.all([
      supabase.from("onboarding_requests").select("*").order("created_at", { ascending: false }),
      supabase.from("organizations").select("*").order("created_at", { ascending: false }),
    ]);
    setReqs((r ?? []) as Req[]);
    setOrgs((o ?? []) as Org[]);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const act = async (id: string, action: "approve" | "reject") => {
    setActingId(id);
    const { data, error } = await supabase.functions.invoke("approve-onboarding", { body: { request_id: id, action } });
    setActingId(null);
    if (error || data?.error) { toast.error(data?.error ?? error?.message ?? "Failed"); return; }
    toast.success(action === "approve" ? "Workspace activated" : "Request rejected");
    load();
  };

  const toggleAi = async (org: Org, next: boolean) => {
    const prev = org.ai_matcher_enabled;
    setOrgs((xs) => xs.map((o) => o.id === org.id ? { ...o, ai_matcher_enabled: next } : o));
    const { error } = await supabase.from("organizations").update({ ai_matcher_enabled: next }).eq("id", org.id);
    if (error) {
      setOrgs((xs) => xs.map((o) => o.id === org.id ? { ...o, ai_matcher_enabled: prev } : o));
      toast.error(error.message);
    } else {
      toast.success(`AI Matcher ${next ? "enabled" : "disabled"} for ${org.name}`);
    }
  };

  const pending = reqs.filter((r) => r.status === "pending");
  const processed = reqs.filter((r) => r.status !== "pending");

  return (
    <div className="min-h-screen bg-gradient-mesh">
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-background/80 border-b">
        <div className="max-w-[1400px] mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/" className="text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /></Link>
            <Shield className="h-4 w-4 text-primary" />
            <div className="text-[15px] font-semibold tracking-tight">Super Admin</div>
          </div>
          <Button variant="ghost" size="sm" onClick={signOut}>Sign out</Button>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-6 py-8">
        <div className="flex gap-2 mb-6">
          <Button variant={tab === "requests" ? "default" : "outline"} size="sm" onClick={() => setTab("requests")}>
            Onboarding requests {pending.length > 0 && <Badge className="ml-2" variant="secondary">{pending.length}</Badge>}
          </Button>
          <Button variant={tab === "orgs" ? "default" : "outline"} size="sm" onClick={() => setTab("orgs")}>
            Organizations <span className="ml-2 text-muted-foreground">· {orgs.length}</span>
          </Button>
        </div>

        {loading ? (
          <div className="text-center py-16 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin mx-auto" /></div>
        ) : tab === "requests" ? (
          <div className="space-y-3">
            {pending.length === 0 && <Card className="p-8 text-center text-sm text-muted-foreground">No pending requests.</Card>}
            {pending.map((r) => (
              <Card key={r.id} className="p-5 flex items-start justify-between gap-6">
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center gap-2">
                    <div className="font-semibold">{r.company_name}</div>
                    <Badge variant="outline" className="text-[10px]">{r.industry || "—"}</Badge>
                    {r.team_size && <Badge variant="outline" className="text-[10px]">{r.team_size}</Badge>}
                  </div>
                  <div className="text-sm text-muted-foreground">{r.full_name} · {r.email} · {r.phone || "—"}</div>
                  <div className="text-[11px] text-muted-foreground/70">Submitted {new Date(r.created_at).toLocaleString()}</div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={actingId === r.id} onClick={() => act(r.id, "reject")}>
                    <X className="h-3.5 w-3.5 mr-1" /> Reject
                  </Button>
                  <Button size="sm" disabled={actingId === r.id} onClick={() => act(r.id, "approve")} className="bg-gradient-primary text-primary-foreground border-0">
                    {actingId === r.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><Check className="h-3.5 w-3.5 mr-1" /> Approve</>}
                  </Button>
                </div>
              </Card>
            ))}
            {processed.length > 0 && (
              <>
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium pt-6 pb-2">History</div>
                {processed.map((r) => (
                  <Card key={r.id} className="p-4 flex items-center justify-between gap-4 opacity-80">
                    <div className="text-sm">
                      <span className="font-medium">{r.company_name}</span>
                      <span className="text-muted-foreground"> · {r.email}</span>
                    </div>
                    <Badge variant={r.status === "approved" ? "default" : "destructive"}>{r.status}</Badge>
                  </Card>
                ))}
              </>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {orgs.length === 0 && <Card className="p-8 text-center text-sm text-muted-foreground">No organizations yet.</Card>}
            {orgs.map((o) => (
              <Card key={o.id} className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <div className="font-medium text-sm">{o.name}</div>
                    <div className="text-[11px] text-muted-foreground">{o.industry || "—"} · Created {new Date(o.created_at).toLocaleDateString()}</div>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 cursor-pointer" title="Enable AI Product Matcher for this firm">
                    <Sparkles className={`h-3.5 w-3.5 ${o.ai_matcher_enabled ? "text-primary" : "text-muted-foreground/50"}`} />
                    <span className="text-[11px] text-muted-foreground">AI Matcher</span>
                    <Switch checked={!!o.ai_matcher_enabled} onCheckedChange={(v) => toggleAi(o, v)} />
                  </label>
                  <Badge variant={o.status === "active" ? "default" : "secondary"}>{o.status}</Badge>
                </div>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
