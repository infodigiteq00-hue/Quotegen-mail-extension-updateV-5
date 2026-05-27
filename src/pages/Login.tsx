import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { useAuth } from "@/contexts/AuthContext";
import { AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, AlertTriangle } from "lucide-react";

type Diag = { level: "info" | "warn" | "error"; title: string; detail: string; target?: string };

export default function Login() {
  const nav = useNavigate();
  const { loading, session, isSuperAdmin, profile, roles, isTrial } = useAuth() as any;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [diag, setDiag] = useState<Diag | null>(null);

  useEffect(() => {
    if (loading || !session) return;
    if (isSuperAdmin) {
      setDiag({ level: "info", title: "Signed in as Super Admin", detail: "Redirecting to /admin…", target: "/admin" });
      const t = setTimeout(() => nav("/admin", { replace: true }), 400);
      return () => clearTimeout(t);
    }
    if (profile?.status === "active") {
      // Both full members AND trial users land on /
      setDiag({ level: "info", title: "Signed in", detail: "Redirecting to your workspace…", target: "/" });
      const t = setTimeout(() => nav("/", { replace: true }), 400);
      return () => clearTimeout(t);
    }
    if (!profile) {
      setDiag({ level: "error", title: "Profile missing", detail: "Contact an admin.", target: "/pending" });
    } else {
      setDiag({ level: "warn", title: `Profile status: ${profile.status}`, detail: "Reach out to an admin to activate.", target: "/pending" });
    }
  }, [loading, session, isSuperAdmin, profile, isTrial, roles, nav]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setDiag(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
  };

  const google = async () => {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if ("error" in r && r.error) toast.error(r.error.message);
  };

  return (
    <AuthShell>
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">Welcome back</h1>
        <p className="text-sm text-muted-foreground mt-1.5">Sign in to your QuoteGen workspace.</p>
      </div>

      {diag && (
        <div role="alert" className={`mb-5 rounded-md border p-3 text-sm flex gap-3 ${
          diag.level === "error" ? "border-destructive/40 bg-destructive/10 text-destructive"
          : diag.level === "warn" ? "border-yellow-500/40 bg-yellow-500/10 text-yellow-700 dark:text-yellow-400"
          : "border-primary/30 bg-primary/5 text-foreground"
        }`}>
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <div className="flex-1">
            <div className="font-medium">{diag.title}</div>
            <div className="text-xs opacity-90">{diag.detail}</div>
          </div>
        </div>
      )}

      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label>Email</Label>
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-11" />
        </div>
        <div className="space-y-1.5">
          <Label>Password</Label>
          <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="h-11" />
        </div>
        <Button type="submit" disabled={busy} className="w-full h-11 bg-gradient-primary text-primary-foreground border-0 shadow-glow">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign in"}
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-wider text-muted-foreground">
        <div className="flex-1 h-px bg-border" />or<div className="flex-1 h-px bg-border" />
      </div>
      <Button variant="outline" className="w-full h-11" onClick={google}>Continue with Google</Button>

      <p className="text-sm text-muted-foreground text-center mt-8">
        New to QuoteGen?{" "}
        <Link to="/signup" className="text-primary font-medium hover:underline">Create a free trial account</Link>
      </p>
    </AuthShell>
  );
}
