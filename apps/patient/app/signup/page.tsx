"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, track } from "@dtm/shared";
import { Screen, TopBar, Button, Field, Input, Select, Textarea, ErrorNote } from "@/components/ui";
import { useGate, useSession } from "@/lib/session";
import { BLOOD_GROUPS } from "@/lib/constants";



export default function SignupPage() {
  const ok = useGate("signup");
  const { refresh, signOut } = useSession();
  const router = useRouter();
  const [f, setF] = useState({ name: "", dob: "", sex: "", blood: "", contact: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  const valid = f.name.trim() && f.dob && f.sex && f.contact.trim();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) { setErr("Please fill in your name, date of birth, sex and an emergency contact."); return; }
    setBusy(true); setErr("");
    const { error } = await supabase().rpc("register_patient", {
      p_full_name: f.name.trim(), p_dob: f.dob, p_sex: f.sex, p_blood_group: f.blood,
      p_emergency_contact: f.contact.trim(), p_notes: f.notes.trim(), p_relation: "self",
    });
    if (error) { setBusy(false); setErr("Couldn't create your profile. Please try again."); return; }
    await track("patient", "signup_completed", {
      blood_group: !!f.blood && f.blood !== "unknown", blood_group_unknown: f.blood === "unknown", notes: !!f.notes.trim(),
    });
    await refresh();
    router.replace("/");
  }

  if (!ok) return null;
  return (
    <Screen>
      <TopBar title="Create your profile" back={false} />
      <form onSubmit={submit} className="space-y-3.5 pt-2">
        <p className="text-muted">Doctors see this as your Medical ID when they scan your tag. Use made-up details for the pilot.</p>
        <Field label="Full name"><Input value={f.name} onChange={set("name")} placeholder="e.g. Aarav Sharma" autoComplete="off" /></Field>
        <div className="grid grid-cols-[1fr_120px] gap-3">
          <Field label="Date of birth"><Input type="date" value={f.dob} onChange={set("dob")} max={new Date().toISOString().slice(0, 10)} /></Field>
          <Field label="Sex">
            <Select value={f.sex} onChange={set("sex")}>
              <option value="" disabled>Select</option>
              <option value="female">Female</option><option value="male">Male</option>
              <option value="other">Other</option><option value="prefer_not">Prefer not to say</option>
            </Select>
          </Field>
        </div>
        <Field label="Blood group" optional>
          <Select value={f.blood} onChange={set("blood")}>
            <option value="">Select</option>
            {BLOOD_GROUPS.map((b) => <option key={b} value={b}>{b === "unknown" ? "I don't know" : b}</option>)}
          </Select>
        </Field>
        <Field label="Emergency contact"><Input value={f.contact} onChange={set("contact")} placeholder="Name, relation & phone number" /></Field>
        <Field label="Important notes" optional><Textarea value={f.notes} onChange={set("notes")} placeholder="e.g. Diabetic, has a pacemaker, allergic to penicillin" /></Field>
        {err && <ErrorNote>{err}</ErrorNote>}
        <div className="space-y-3 pt-3">
          <Button type="submit" disabled={busy}>{busy ? "Creating…" : "Create profile"}</Button>
          <p className="text-center text-[13px] text-muted">Optional fields can be added later from your profile.</p>
          <button type="button" onClick={signOut} className="w-full py-1 text-sm font-semibold text-muted">Sign out</button>
        </div>
      </form>
    </Screen>
  );
}
