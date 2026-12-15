"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { supabase, track, type Patient } from "@dtm/shared";

interface Ctx {
  loading: boolean;
  session: Session | null;
  role: string | null;
  consented: boolean;
  analytics: boolean;
  patients: Patient[];
  self: Patient | null;
  active: Patient | null;
  setActive: (id: string) => void;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const SessionCtx = createContext<Ctx | null>(null);
const ACTIVE_KEY = "dtm.activePatient";

export function SessionProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [consented, setConsented] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  const load = useCallback(async (s: Session | null) => {
    setSession(s);
    if (!s) {
      setRole(null); setPatients([]); setConsented(false); setLoading(false);
      return;
    }
    const sb = supabase();
    const [prof, cons, pats] = await Promise.all([
      sb.from("profiles").select("role").eq("id", s.user.id).maybeSingle(),
      sb.from("consents").select("kind, accepted, created_at").eq("user_id", s.user.id).order("created_at", { ascending: false }),
      sb.from("patients").select("*").eq("owner_id", s.user.id).order("created_at"),
    ]);
    setRole(prof.data?.role ?? null);
    const latest = new Map<string, boolean>();
    for (const c of cons.data ?? []) if (!latest.has(c.kind)) latest.set(c.kind, c.accepted);
    setConsented(latest.get("terms") === true && latest.get("tag_sharing") === true);
    setAnalytics(latest.get("research_analytics") === true);
    const list = (pats.data ?? []) as Patient[];
    setPatients(list);
    const stored = typeof window !== "undefined" ? localStorage.getItem(ACTIVE_KEY) : null;
    setActiveId(list.find((p) => p.id === stored)?.id ?? list.find((p) => p.relation === "self")?.id ?? list[0]?.id ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    const sb = supabase();
    sb.auth.getSession().then(({ data }) => load(data.session));
    const { data: sub } = sb.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") load(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const value = useMemo<Ctx>(() => ({
    loading, session, role, consented, analytics, patients,
    self: patients.find((p) => p.relation === "self") ?? null,
    active: patients.find((p) => p.id === activeId) ?? null,
    setActive: (id) => { localStorage.setItem(ACTIVE_KEY, id); setActiveId(id); track("patient", "profile_switched"); },
    refresh: async () => { const { data } = await supabase().auth.getSession(); await load(data.session); },
    signOut: async () => { localStorage.removeItem(ACTIVE_KEY); await supabase().auth.signOut(); },
  }), [loading, session, role, consented, analytics, patients, activeId, load]);

  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>;
}

export function useSession() {
  const c = useContext(SessionCtx);
  if (!c) throw new Error("useSession outside SessionProvider");
  return c;
}

/**
 * Sends people to the right onboarding step: login → consent → sign-up → app.
 * Returns true when the current page may render.
 */
export function useGate(stage: "auth" | "consent" | "signup" | "app"): boolean {
  const { loading, session, role, consented, self } = useSession();
  const router = useRouter();
  const path = usePathname();

  const target = loading ? null
    : !session ? "/login"
    : role && role !== "patient" ? "/wrong-app"
    : !consented ? "/consent"
    : !self ? "/signup"
    : "/";

  const allowed = !loading && (
    (stage === "auth" && !session) ||
    (stage === "consent" && target === "/consent") ||
    (stage === "signup" && target === "/signup") ||
    (stage === "app" && target === "/")
  );

  useEffect(() => {
    if (loading || allowed || !target) return;
    if (stage === "auth" && path.startsWith("/login") && !session) return;
    router.replace(target);
  }, [loading, allowed, target, stage, path, session, router]);

  return allowed;
}

/** Fire a screen_view event once per mount. */
export function useScreen(screen: string) {
  useEffect(() => { track("patient", "screen_view", { screen }); }, [screen]);
}
