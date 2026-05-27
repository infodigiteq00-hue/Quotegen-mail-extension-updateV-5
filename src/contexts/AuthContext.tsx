import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Session, User } from "@supabase/supabase-js";

export type Plan = "trial" | "full";

export type Profile = {
  id: string;
  org_id: string | null;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  status: "pending" | "active" | "inactive";
  plan: Plan;
  exports_used: number;
  quotations_generated: number;
};
export type Role = "super_admin" | "firm_admin" | "member";

export const TRIAL_QUOTE_CAP = 25;
export const TRIAL_EXPORT_CAP = 10;

interface AuthCtx {
  loading: boolean;
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  roles: Role[];
  isSuperAdmin: boolean;
  isFirmAdmin: boolean;
  isTrial: boolean;
  orgId: string | null;
  aiMatcherEnabled: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  bumpExports: () => Promise<number>;
  bumpQuotations: () => Promise<number>;
}

const Ctx = createContext<AuthCtx | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [loading, setLoading] = useState(true);
  const [auxLoading, setAuxLoading] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [aiMatcherEnabled, setAiMatcherEnabled] = useState(false);

  const loadAux = async (uid: string) => {
    setAuxLoading(true);
    const [{ data: p }, { data: r }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", uid).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", uid),
    ]);
    const loadedRoles = (r ?? []).map((x: { role: Role }) => x.role);
    setProfile((p as Profile) ?? null);
    setRoles(loadedRoles);
    const orgId = (p as Profile)?.org_id;
    if (orgId) {
      const { data: org } = await supabase.from("organizations").select("ai_matcher_enabled").eq("id", orgId).maybeSingle();
      setAiMatcherEnabled(!!(org as any)?.ai_matcher_enabled);
    } else {
      setAiMatcherEnabled(false);
    }
    setAuxLoading(false);
  };

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, s) => {
      setSession(s);
      if (s?.user) {
        setAuxLoading(true);
        setTimeout(() => loadAux(s.user.id), 0);
      } else {
        setAuxLoading(false);
        setProfile(null); setRoles([]);
      }
    });
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      if (s?.user) loadAux(s.user.id).finally(() => setLoading(false));
      else setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const refresh = async () => {
    if (session?.user) await loadAux(session.user.id);
  };
  const signOut = async () => {
    try {
      const purge: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        if (k.startsWith("qe_")) purge.push(k);
      }
      purge.forEach((k) => localStorage.removeItem(k));
    } catch {}
    await supabase.auth.signOut();
  };

  const bumpExports = useCallback(async () => {
    if (!profile) return 0;
    const next = (profile.exports_used ?? 0) + 1;
    const { error } = await supabase.from("profiles").update({ exports_used: next }).eq("id", profile.id);
    if (!error) setProfile({ ...profile, exports_used: next });
    return next;
  }, [profile]);

  const bumpQuotations = useCallback(async () => {
    if (!profile) return 0;
    const next = (profile.quotations_generated ?? 0) + 1;
    const { error } = await supabase.from("profiles").update({ quotations_generated: next }).eq("id", profile.id);
    if (!error) setProfile({ ...profile, quotations_generated: next });
    return next;
  }, [profile]);

  const isTrial = !!profile && profile.plan === "trial";

  return (
    <Ctx.Provider value={{
      loading: loading || auxLoading,
      session,
      user: session?.user ?? null,
      profile,
      roles,
      isSuperAdmin: roles.includes("super_admin"),
      isFirmAdmin: roles.includes("firm_admin"),
      isTrial,
      orgId: profile?.org_id ?? null,
      aiMatcherEnabled,
      refresh, signOut, bumpExports, bumpQuotations,
    }}>
      {children}
    </Ctx.Provider>
  );
};

export const useAuth = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth outside AuthProvider");
  return v;
};
