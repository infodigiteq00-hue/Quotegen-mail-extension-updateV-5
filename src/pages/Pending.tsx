import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Clock, XCircle } from "lucide-react";

export default function Pending() {
  const { loading, session, signOut, isSuperAdmin, profile } = useAuth();
  const nav = useNavigate();
  const [status, setStatus] = useState<"pending" | "rejected" | "unknown">("unknown");
  const [company, setCompany] = useState("");

  useEffect(() => {
    if (loading) return;
    if (!session?.user) { nav("/login"); return; }
    if (isSuperAdmin) { nav("/admin", { replace: true }); return; }
    supabase.from("user_roles").select("role").eq("user_id", session.user.id).then(({ data }) => {
      if ((data ?? []).some(({ role }) => role === "super_admin")) nav("/admin", { replace: true });
    });
    if (profile?.status === "active" && profile.org_id) { nav("/", { replace: true }); return; }
    supabase.from("onboarding_requests").select("status, company_name").eq("user_id", session.user.id).maybeSingle()
      .then(({ data }) => { if (data) { setStatus(data.status === "rejected" ? "rejected" : "pending"); setCompany(data.company_name); } });
  }, [loading, session, nav, isSuperAdmin, profile]);

  const isRejected = status === "rejected";

  return (
    <div className="min-h-screen grid place-items-center bg-gradient-mesh p-6">
      <Card className="w-full max-w-md p-8 text-center">
        {isRejected ? (
          <>
            <XCircle className="h-10 w-10 mx-auto text-destructive mb-4" />
            <h1 className="text-xl font-semibold tracking-tight mb-2">Request not approved</h1>
            <p className="text-sm text-muted-foreground mb-6">Please contact support if you believe this is a mistake.</p>
          </>
        ) : (
          <>
            <Clock className="h-10 w-10 mx-auto text-primary mb-4" />
            <h1 className="text-xl font-semibold tracking-tight mb-2">Onboarding under review</h1>
            <p className="text-sm text-muted-foreground mb-6">
              Your request{company ? <> for <strong>{company}</strong></> : ""} is being reviewed. You'll receive an email once your workspace is activated.
            </p>
          </>
        )}
        <Button variant="outline" className="w-full" onClick={async () => { await signOut(); nav("/login"); }}>Sign out</Button>
      </Card>
    </div>
  );
}
