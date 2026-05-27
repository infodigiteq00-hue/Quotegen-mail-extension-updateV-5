import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sparkles } from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

const schema = z.object({
  full_name: z.string().trim().min(1, "Required").max(100),
  company_name: z.string().trim().min(1, "Required").max(150),
  email: z.string().trim().email("Invalid email").max(200),
  phone: z.string().trim().min(5, "Required").max(30),
  industry: z.string().trim().min(1, "Required").max(80),
  team_size: z.string().trim().min(1, "Required").max(40),
});

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export const RequestAccessDialog = ({ open, onOpenChange }: Props) => {
  const { user, profile } = useAuth();
  const [form, setForm] = useState({
    full_name: profile?.full_name ?? "",
    company_name: "",
    email: profile?.email ?? user?.email ?? "",
    phone: profile?.phone ?? "",
    industry: "",
    team_size: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async () => {
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      toast.error(Object.values(parsed.error.flatten().fieldErrors).flat()[0] ?? "Please fill all fields");
      return;
    }
    if (!user) {
      toast.error("Please sign in to submit a request");
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.from("onboarding_requests").insert({
      full_name: parsed.data.full_name,
      company_name: parsed.data.company_name,
      email: parsed.data.email,
      phone: parsed.data.phone,
      industry: parsed.data.industry,
      team_size: parsed.data.team_size,
      user_id: user.id,
      status: "pending",
    });
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Thanks — our team will reach out shortly.");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl">Request full access</DialogTitle>
          <DialogDescription>
            Share a few details and our team will reach out shortly to unlock the full QuoteGen workspace for you.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <Field label="Your name"><Input value={form.full_name} onChange={set("full_name")} /></Field>
          <Field label="Firm name"><Input value={form.company_name} onChange={set("company_name")} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Email"><Input type="email" value={form.email} onChange={set("email")} /></Field>
            <Field label="Mobile"><Input value={form.phone} onChange={set("phone")} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Industry"><Input value={form.industry} onChange={set("industry")} placeholder="e.g. Pumps, Valves" /></Field>
            <Field label="Team size"><Input value={form.team_size} onChange={set("team_size")} placeholder="e.g. 5–10" /></Field>
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={submitting} className="bg-gradient-primary text-primary-foreground border-0 shadow-glow">
            <Sparkles className="h-4 w-4 mr-1.5" />
            {submitting ? "Sending…" : "Send request"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="space-y-1.5">
    <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
    {children}
  </div>
);
