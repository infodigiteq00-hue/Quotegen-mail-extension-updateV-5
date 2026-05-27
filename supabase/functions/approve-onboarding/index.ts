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
    const { data: { user }, error: uErr } = await userClient.auth.getUser();
    if (uErr || !user) return json({ error: "Unauthorized" }, 401);

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    // verify super_admin
    const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", user.id).eq("role", "super_admin");
    if (!roles || roles.length === 0) return json({ error: "Forbidden" }, 403);

    const body = await req.json();
    const { request_id, action, notes } = body as { request_id: string; action: "approve" | "reject"; notes?: string };
    if (!request_id || !["approve", "reject"].includes(action)) return json({ error: "Invalid payload" }, 400);

    const { data: reqRow, error: rErr } = await admin.from("onboarding_requests").select("*").eq("id", request_id).maybeSingle();
    if (rErr || !reqRow) return json({ error: "Request not found" }, 404);
    if (reqRow.status !== "pending") return json({ error: "Already processed" }, 409);

    if (action === "reject") {
      await admin.from("onboarding_requests").update({
        status: "rejected", reviewed_by: user.id, reviewed_at: new Date().toISOString(), notes,
      }).eq("id", request_id);
      return json({ ok: true });
    }

    // Approve: create org, profile, role
    const { data: org, error: oErr } = await admin.from("organizations").insert({
      name: reqRow.company_name,
      industry: reqRow.industry,
      team_size: reqRow.team_size,
      status: "active",
      approved_at: new Date().toISOString(),
      approved_by: user.id,
    }).select().single();
    if (oErr) return json({ error: oErr.message }, 500);

    await admin.from("profiles").upsert({
      id: reqRow.user_id,
      org_id: org.id,
      full_name: reqRow.full_name,
      email: reqRow.email,
      phone: reqRow.phone,
      status: "active",
      plan: "full",
    });

    await admin.from("user_roles").insert({
      user_id: reqRow.user_id,
      org_id: org.id,
      role: "firm_admin",
    });

    await admin.from("onboarding_requests").update({
      status: "approved", reviewed_by: user.id, reviewed_at: new Date().toISOString(), notes,
    }).eq("id", request_id);

    return json({ ok: true, org_id: org.id });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Server error" }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
