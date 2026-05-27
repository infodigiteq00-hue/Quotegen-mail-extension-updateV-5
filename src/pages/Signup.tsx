import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, Sparkles } from "lucide-react";
import { z } from "zod";

const schema = z.object({
  full_name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(128),
});

export default function Signup() {
  const nav = useNavigate();
  const [f, setF] = useState({ full_name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse(f);
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }
    setBusy(true);
    const { error } = await supabase.auth.signUp({
      email: f.email, password: f.password,
      options: {
        emailRedirectTo: `${window.location.origin}/`,
        data: { full_name: f.full_name },
      },
    });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Welcome to QuoteGen! Sign in to start your trial.");
    // Auto sign-in (auto-confirm is on)
    const { error: e2 } = await supabase.auth.signInWithPassword({ email: f.email, password: f.password });
    if (e2) nav("/login"); else nav("/");
  };

  return (
    <AuthShell>
      <div className="mb-8">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-accent/15 text-accent text-[11px] font-medium mb-3">
          <Sparkles className="h-3 w-3" /> Free trial — no credit card
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">Start your free trial</h1>
        <p className="text-sm text-muted-foreground mt-1.5">
          25 free AI quote generations + 10 free PDF exports. Upgrade anytime for unlimited.
        </p>
      </div>

      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label>Your name</Label>
          <Input value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} className="h-11" placeholder="Jane Doe" />
        </div>
        <div className="space-y-1.5">
          <Label>Work email</Label>
          <Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className="h-11" placeholder="jane@acme.com" />
        </div>
        <div className="space-y-1.5">
          <Label>Password</Label>
          <Input type="password" minLength={8} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} className="h-11" placeholder="At least 8 characters" />
        </div>
        <Button type="submit" disabled={busy} className="w-full h-11 bg-gradient-primary text-primary-foreground border-0 shadow-glow">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create my account"}
        </Button>
      </form>

      <p className="text-[11px] text-muted-foreground text-center mt-5 leading-relaxed">
        By creating an account, you agree to QuoteGen's terms.<br />
        Need a full team workspace? Your admin can upgrade you anytime.
      </p>

      <p className="text-sm text-muted-foreground text-center mt-6">
        Already have an account? <Link to="/login" className="text-primary font-medium hover:underline">Sign in</Link>
      </p>
    </AuthShell>
  );
}
