"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { supabase, track, type Doctor } from "@dtm/shared";

interface Ctx {
  loading: boolean;
  session: Session | null;
  role: string | null;
  doctor: Doctor | null;
  analytics: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const SessionCtx = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [analytics, setAnalytics] = useState(false);

  const load = useCallback(async (s: Session | null) => {
    setSession(s);
    if (!s) { setRole(null); setDoctor(null); setLoading(false); return; }
    const sb = supabase();
    const [prof, doc, cons] = await Promise.all([
      sb.from("profiles").select("role").eq("id", s.user.id).maybeSingle(),
      sb.from("doctors").select("*").eq("id", s.user.id).maybeSingle(),
      sb.from("consents").select("accepted").eq("user_id", s.user.id).eq("kind", "research_analytics").order("created_at", { ascending: false }).limit(1),
    ]);
    setRole(prof.data?.role ?? null);
    setDoctor((doc.data as Doctor) ?? null);
    setAnalytics(cons.data?.[0]?.accepted === true);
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
    loading, session, role, doctor, analytics,
    refresh: async () => { const { data } = await supabase().auth.getSession(); await load(data.session); },
    signOut: async () => { await track("doctor", "logout"); await supabase().auth.signOut(); },
  }), [loading, session, role, doctor, analytics, load]);

  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>;
}

export function useSession() {
  const c = useContext(SessionCtx);
  if (!c) throw new Error("useSession outside SessionProvider");
  return c;
}

/**
 * login → sign-up (licence + documents) → waiting for verification → app.
 * Returns true when the current page may render.
 */
export function useGate(stage: "auth" | "signup" | "pending" | "app"): boolean {
  const { loading, session, role, doctor } = useSession();
  const router = useRouter();
  const path = usePathname();

  const target = loading ? null
    : !session ? "/login"
    : role && role !== "doctor" ? "/wrong-app"
    : !doctor ? "/signup"
    : doctor.status !== "approved" ? "/pending"
    : "/";

  const allowed = !loading && (
    (stage === "auth" && !session) ||
    (stage === "signup" && (!session || target === "/signup")) ||
    (stage === "pending" && target === "/pending") ||
    (stage === "app" && target === "/")
  );

  useEffect(() => {
    if (loading || allowed || !target) return;
    router.replace(target);
  }, [loading, allowed, target, router, path]);

  return allowed;
}

export function useScreen(screen: string) {
  useEffect(() => { track("doctor", "screen_view", { screen }); }, [screen]);
}
