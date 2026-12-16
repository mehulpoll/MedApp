"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { supabase, track } from "@dtm/shared";
import { Screen, Button, Field, Input, ErrorNote } from "@/components/ui";
import { useGate } from "@/lib/session";

export default function LoginPage() {
  const ok = useGate("auth");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const { error } = await supabase().auth.signInWithPassword({ email: email.trim(), password });
    if (error) { setBusy(false); setErr("Email or password is incorrect."); return; }
    track("doctor", "login");
  }

  if (!ok) return null;
  return (
    <Screen>
      <div className="relative flex min-h-dvh flex-col justify-center">
        <div className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[480px] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
        <form onSubmit={submit} className="relative rounded-3xl bg-surface p-6 shadow-[0_10px_30px_rgb(15_27_36/0.08)]">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary text-white"><Plus className="size-7" strokeWidth={3} /></span>
          <h1 className="mt-4 text-center text-[26px] font-bold">MedTag</h1>
          <p className="mt-1 text-center text-muted">Tap a patient’s tag. See what matters.</p>
          <div className="mt-6 space-y-4">
            <Field label="Email"><Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@hospital.in" /></Field>
            <Field label="Password"><Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          </div>
          {err && <div className="mt-3"><ErrorNote>{err}</ErrorNote></div>}
          <Button type="submit" className="mt-5" disabled={busy || !email || !password}>{busy ? "Signing in…" : "Sign in"}</Button>
          <p className="mt-4 text-center text-sm text-muted">New doctor? <Link href="/signup" className="font-semibold text-primary">Create an account</Link></p>
          <p className="mt-4 text-center text-xs text-muted">Only doctors verified by the DTM team can open patient records. Every record you open is logged and shown to the patient.</p>
        </form>
      </div>
    </Screen>
  );
}
