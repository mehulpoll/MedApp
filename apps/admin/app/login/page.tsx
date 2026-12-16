"use client";

import { useState } from "react";
import { supabase } from "@dtm/shared";
import { useGate } from "@/lib/session";
import { Button } from "@/components/ui";

export default function Login() {
  const { ok } = useGate("auth");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const { error } = await supabase().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setErr("That email and password don't match an account.");
  }

  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-line bg-surface p-7">
        <span className="grid size-10 place-items-center rounded-xl bg-primary text-base font-bold text-white">D</span>
        <h1 className="mt-4 text-xl font-semibold">DTM Console</h1>
        <p className="mt-1 text-[13px] text-muted">For the DTM team. Patient records are never shown here, only totals.</p>
        {!ok ? <p className="mt-6 text-sm text-muted">Loading…</p> : <>
          <label className="mt-6 block text-[13px] font-semibold" htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1.5 h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm outline-none focus:border-primary" />
          <label className="mt-4 block text-[13px] font-semibold" htmlFor="pw">Password</label>
          <input id="pw" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1.5 h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm outline-none focus:border-primary" />
          {err && <p className="mt-3 text-[13px] text-sos" role="alert">{err}</p>}
          <Button className="mt-6 h-10 w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
        </>}
      </form>
    </main>
  );
}
