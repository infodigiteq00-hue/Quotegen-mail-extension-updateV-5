import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export default function AcceptInvite() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const nav = useNavigate();
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (!token) toast.error("Missing invite token"); }, [token]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) { toast.error("Password must be at least 8 characters"); return; }
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("accept-invite", {
      body: { token, password, full_name: fullName },
    });
    setBusy(false);
    if (error || data?.error) { toast.error(data?.error ?? error?.message ?? "Failed"); return; }
    toast.success("Account ready. Please sign in.");
    nav("/login");
  };

  return (
    <div className="min-h-screen grid place-items-center bg-gradient-mesh p-6">
      <Card className="w-full max-w-md p-8">
        <h1 className="text-2xl font-semibold tracking-tight mb-1">Join your team</h1>
        <p className="text-sm text-muted-foreground mb-6">Set up your account to access your workspace.</p>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Your name</Label>
            <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Password (min 8 chars)</Label>
            <Input type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <Button type="submit" disabled={busy || !token} className="w-full bg-gradient-primary text-primary-foreground border-0">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Activate account"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
