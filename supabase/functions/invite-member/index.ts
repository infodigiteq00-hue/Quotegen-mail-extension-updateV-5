import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(SUPABASE_URL, ANON, { global: { headers: { Authorization: authHeader } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "Unauthorized" }, 401);

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const { data: profile } = await admin.from("profiles").select("org_id, status").eq("id", user.id).maybeSingle();
    if (!profile?.org_id || profile.status !== "active") return json({ error: "Forbidden" }, 403);

    const { data: roles } = await admin.from("user_roles")
      .select("role").eq("user_id", user.id).eq("org_id", profile.org_id).eq("role", "firm_admin");
    if (!roles || roles.length === 0) return json({ error: "Only firm admins can invite" }, 403);

    const { email, role } = await req.json();
    if (!email || !["member", "firm_admin"].includes(role)) return json({ error: "Invalid payload" }, 400);
    const normalized = String(email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return json({ error: "Invalid email" }, 400);

    const { data: invite, error } = await admin.from("organization_invites").insert({
      org_id: profile.org_id, email: normalized, role, invited_by: user.id,
    }).select().single();
    if (error) return json({ error: error.message }, 500);

    return json({ ok: true, token: invite.token, invite_id: invite.id });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Server error" }, 500);
  }
});

function json(b: unknown, s = 200) {
  return new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
