"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@dtm/shared";

interface Ctx { loading: boolean; session: Session | null; role: string | null; signOut: () => Promise<void> }
const SessionCtx = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<string | null>(null);

  const load = useCallback(async (s: Session | null) => {
    setSession(s);
    if (!s) { setRole(null); setLoading(false); return; }
    const { data } = await supabase().from("profiles").select("role").eq("id", s.user.id).maybeSingle();
    setRole(data?.role ?? null); setLoading(false);
  }, []);

  useEffect(() => {
    const sb = supabase();
    sb.auth.getSession().then(({ data }) => load(data.session));
    const { data: sub } = sb.auth.onAuthStateChange((e, s) => { if (e === "SIGNED_IN" || e === "SIGNED_OUT") load(s); });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const value = useMemo(() => ({ loading, session, role, signOut: async () => { await supabase().auth.signOut(); } }), [loading, session, role]);
  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>;
}

export function useSession() {
  const c = useContext(SessionCtx);
  if (!c) throw new Error("useSession outside provider");
  return c;
}

/** "auth": only when signed out. "admin": only for admins. Redirects otherwise. */
export function useGate(stage: "auth" | "admin") {
  const { loading, session, role } = useSession();
  const router = useRouter();
  const ok = !loading && (stage === "auth" ? !session : !!session && role === "admin");
  useEffect(() => {
    if (loading || ok) return;
    if (stage === "admin" && !session) router.replace("/login");
    if (stage === "auth" && session) router.replace("/");
  }, [loading, ok, stage, session, role, router]);
  return { ok, notAdmin: !loading && !!session && role !== "admin" };
}
