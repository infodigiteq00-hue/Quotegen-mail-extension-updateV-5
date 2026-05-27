import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Loader2, UserPlus, Users, Copy, Mail, UserX, UserCheck } from "lucide-react";
import { toast } from "sonner";

type Member = { id: string; full_name: string | null; email: string | null; status: string };
type Invite = { id: string; email: string; role: string; token: string; accepted_at: string | null; expires_at: string };

export default function Team() {
  const { orgId, user } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [memberRoles, setMemberRoles] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"member" | "firm_admin">("member");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (!orgId) return;
    setLoading(true);
    const [{ data: m }, { data: r }, { data: inv }] = await Promise.all([
      supabase.from("profiles").select("id, full_name, email, status").eq("org_id", orgId),
      supabase.from("user_roles").select("user_id, role").eq("org_id", orgId),
      supabase.from("organization_invites").select("*").eq("org_id", orgId).is("accepted_at", null).order("created_at", { ascending: false }),
    ]);
    setMembers((m ?? []) as Member[]);
    const map: Record<string, string[]> = {};
    (r ?? []).forEach((x: { user_id: string; role: string }) => {
      (map[x.user_id] ??= []).push(x.role);
    });
    setMemberRoles(map);
    setInvites((inv ?? []) as Invite[]);
    setLoading(false);
  };
  useEffect(() => { load(); }, [orgId]);

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("invite-member", { body: { email, role } });
    setBusy(false);
    if (error || data?.error) { toast.error(data?.error ?? error?.message ?? "Failed"); return; }
    toast.success("Invite created");
    const link = `${window.location.origin}/accept-invite?token=${data.token}`;
    await navigator.clipboard.writeText(link).catch(() => {});
    toast.message("Invite link copied to clipboard", { description: link });
    setEmail(""); setRole("member"); setOpen(false); load();
  };

  const copyLink = (token: string) => {
    const link = `${window.location.origin}/accept-invite?token=${token}`;
    navigator.clipboard.writeText(link);
    toast.success("Link copied");
  };

  const isFirmAdmin = !!user && (memberRoles[user.id] || []).includes("firm_admin");

  const toggleStatus = async (m: Member) => {
    const next = m.status === "active" ? "inactive" : "active";
    const verb = next === "inactive" ? "Deactivate" : "Reactivate";
    if (!confirm(`${verb} ${m.full_name || m.email}?`)) return;
    const { error } = await supabase.from("profiles").update({ status: next }).eq("id", m.id);
    if (error) { toast.error(error.message); return; }
    toast.success(`${verb}d`);
    load();
  };

  return (
    <div className="min-h-screen bg-gradient-mesh">
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-background/80 border-b">
        <div className="max-w-[1100px] mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/" className="text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /></Link>
            <Users className="h-4 w-4 text-primary" />
            <div className="text-[15px] font-semibold tracking-tight">Team</div>
          </div>
          <Button size="sm" onClick={() => setOpen(true)} className="bg-gradient-primary text-primary-foreground border-0">
            <UserPlus className="h-4 w-4 mr-1.5" /> Invite member
          </Button>
        </div>
      </header>

      <main className="max-w-[1100px] mx-auto px-6 py-8 space-y-6">
        {loading ? (
          <div className="text-center py-12"><Loader2 className="h-5 w-5 animate-spin mx-auto text-muted-foreground" /></div>
        ) : (
          <>
            <section>
              <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium mb-2">Members · {members.length}</div>
              <div className="space-y-2">
                {members.map((m) => (
                  <Card key={m.id} className="p-4 flex items-center justify-between">
                    <div>
                      <div className="font-medium text-sm">{m.full_name || "—"}</div>
                      <div className="text-[11px] text-muted-foreground">{m.email}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(memberRoles[m.id] || ["member"]).map((r) => (
                        <Badge key={r} variant={r === "firm_admin" ? "default" : "outline"} className="text-[10px]">{r.replace("_", " ")}</Badge>
                      ))}
                      <Badge variant={m.status === "active" ? "secondary" : "destructive"} className="text-[10px]">{m.status}</Badge>
                      {isFirmAdmin && m.id !== user?.id && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-[11px] ml-1"
                          onClick={() => toggleStatus(m)}
                        >
                          {m.status === "active" ? (
                            <><UserX className="h-3.5 w-3.5 mr-1" /> Deactivate</>
                          ) : (
                            <><UserCheck className="h-3.5 w-3.5 mr-1" /> Reactivate</>
                          )}
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            </section>

            {invites.length > 0 && (
              <section>
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium mb-2">Pending invites · {invites.length}</div>
                <div className="space-y-2">
                  {invites.map((i) => (
                    <Card key={i.id} className="p-4 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-sm">{i.email}</span>
                        <Badge variant="outline" className="text-[10px]">{i.role.replace("_", " ")}</Badge>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => copyLink(i.token)}>
                        <Copy className="h-3.5 w-3.5 mr-1" /> Copy link
                      </Button>
                    </Card>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Invite a team member</DialogTitle></DialogHeader>
          <form onSubmit={invite} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select value={role} onValueChange={(v) => setRole(v as any)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="member">Member</SelectItem>
                  <SelectItem value="firm_admin">Firm admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create invite"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
