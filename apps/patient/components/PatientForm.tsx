"use client";

import { useState } from "react";
import { Button, Field, Input, Select, Textarea, ErrorNote } from "@/components/ui";
import { BLOOD_GROUPS, RELATIONS } from "@/lib/constants";

export interface PatientFields { name: string; dob: string; sex: string; blood: string; weight: string; contact: string; notes: string; relation: string }

export function PatientForm({ initial, withRelation, withWeight, submitLabel, onSubmit, onCancel }: {
  initial: PatientFields; withRelation?: boolean; withWeight?: boolean; submitLabel: string;
  onSubmit: (f: PatientFields) => Promise<string | null>; onCancel?: () => void;
}) {
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof PatientFields) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!f.name.trim() || !f.dob || !f.sex || (withRelation && !f.relation)) { setErr("Please fill in the required fields."); return; }
    setBusy(true); setErr("");
    const problem = await onSubmit(f);
    if (problem) { setErr(problem); setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-3.5">
      {withRelation && (
        <Field label="Relation">
          <Select value={f.relation} onChange={set("relation")}>
            <option value="" disabled>Select</option>
            {RELATIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </Select>
        </Field>
      )}
      <Field label="Full name"><Input value={f.name} onChange={set("name")} autoComplete="off" /></Field>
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
      <div className={withWeight ? "grid grid-cols-2 gap-3" : ""}>
        <Field label="Blood group" optional>
          <Select value={f.blood} onChange={set("blood")}>
            <option value="">Select</option>
            {BLOOD_GROUPS.map((b) => <option key={b} value={b}>{b === "unknown" ? "I don't know" : b}</option>)}
          </Select>
        </Field>
        {withWeight && <Field label="Weight (kg)" optional><Input type="number" inputMode="decimal" min={1} max={300} value={f.weight} onChange={set("weight")} /></Field>}
      </div>
      <Field label="Emergency contact" optional={withRelation} hint="Name and phone number"><Input value={f.contact} onChange={set("contact")} placeholder="e.g. Priya · 98xxxxxx10" /></Field>
      <Field label="Notes for doctors" optional><Textarea value={f.notes} onChange={set("notes")} rows={2} /></Field>
      {err && <ErrorNote>{err}</ErrorNote>}
      <div className={onCancel ? "grid grid-cols-2 gap-3" : ""}>
        {onCancel && <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" disabled={busy} className="w-full">{busy ? "Saving…" : submitLabel}</Button>
      </div>
    </form>
  );
}
