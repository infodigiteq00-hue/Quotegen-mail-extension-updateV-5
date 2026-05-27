import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const { token, password, full_name } = await req.json();
    if (!token || !password || password.length < 8) return json({ error: "Invalid payload" }, 400);

    const { data: invite } = await admin.from("organization_invites").select("*").eq("token", token).maybeSingle();
    if (!invite) return json({ error: "Invalid invite" }, 404);
    if (invite.accepted_at) return json({ error: "Invite already used" }, 409);
    if (new Date(invite.expires_at).getTime() < Date.now()) return json({ error: "Invite expired" }, 410);

    // Create or find auth user
    let userId: string | null = null;
    const { data: existing } = await admin.auth.admin.listUsers();
    const found = existing?.users.find((u) => u.email?.toLowerCase() === invite.email.toLowerCase());

    if (found) {
      userId = found.id;
      await admin.auth.admin.updateUserById(userId, { password });
    } else {
      const { data: created, error: cErr } = await admin.auth.admin.createUser({
        email: invite.email, password, email_confirm: true,
        user_metadata: { full_name },
      });
      if (cErr || !created.user) return json({ error: cErr?.message ?? "Failed to create user" }, 500);
      userId = created.user.id;
    }

    await admin.from("profiles").upsert({
      id: userId, org_id: invite.org_id, full_name, email: invite.email, status: "active", plan: "full",
    });
    await admin.from("user_roles").insert({
      user_id: userId, org_id: invite.org_id, role: invite.role,
    });
    await admin.from("organization_invites").update({ accepted_at: new Date().toISOString() }).eq("id", invite.id);

    return json({ ok: true });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Server error" }, 500);
  }
});

function json(b: unknown, s = 200) {
  return new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
