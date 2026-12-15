"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Nfc, PenLine, ChevronRight, Copy } from "lucide-react";
import { supabase, track } from "@dtm/shared";
import { Screen, Card, Button, Field, Input, Select, Textarea, ErrorNote } from "@/components/ui";
import { AppBar } from "@/components/Header";
import { useScreen } from "@/lib/session";
import { BLOOD_GROUPS } from "@/lib/constants";
import { nfcSupported, writeTag, normaliseTag } from "@/lib/nfc";

export default function NewPatientPage() {
  useScreen("new_patient");
  const [f, setF] = useState({ name: "", dob: "", sex: "", blood: "", contact: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [created, setCreated] = useState<{ id: string; tag: string } | null>(null);
  const [writeOpen, setWriteOpen] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!f.name.trim() || !f.sex) { setErr("Enter at least the name and sex."); return; }
    setBusy(true); setErr("");
    const { data, error } = await supabase().rpc("create_patient_by_doctor", {
      p_full_name: f.name.trim(), p_dob: f.dob || null, p_sex: f.sex, p_blood_group: f.blood,
      p_emergency_contact: f.contact.trim(), p_notes: f.notes.trim(),
    });
    setBusy(false);
    if (error) { setErr("Couldn't create the patient. Try again."); return; }
    const r = data as { patient_id: string; tag_id: string };
    track("doctor", "patient_created", { dob: !!f.dob, blood: !!f.blood, notes: !!f.notes.trim() });
    setCreated({ id: r.patient_id, tag: r.tag_id });
  }

  if (created) return (
    <Screen withTabs>
      <AppBar title="Patient created" />
      <Card className="mt-2 space-y-4 p-6 text-center">
        <span className="mx-auto grid size-20 place-items-center rounded-full bg-green-soft text-green"><Check className="size-10" strokeWidth={2.5} /></span>
        <p className="text-xl font-semibold">{f.name.trim()} is ready</p>
        <p className="text-sm text-muted">Write this ID to a blank NFC card or sticker and give it to the patient, or note it down.</p>
        <p className="mx-auto w-fit rounded-2xl bg-primary-soft px-5 py-3 font-mono text-lg font-semibold tracking-wider text-primary">{created.tag}</p>
        <WriteButton tag={created.tag} />
        <Link href={`/patients/${created.id}`} className="block rounded-2xl border border-line py-3 font-semibold">Open record</Link>
        <button onClick={() => { setCreated(null); setF({ name: "", dob: "", sex: "", blood: "", contact: "", notes: "" }); }} className="text-sm font-semibold text-primary">Add another patient</button>
      </Card>
    </Screen>
  );

  return (
    <Screen withTabs>
      <AppBar title="New patient" />
      <p className="mb-3 text-sm text-muted">For patients without a DTM tag. You get access for 10 days; use made-up details during the pilot.</p>
      <Card className="p-5">
        <form onSubmit={submit} className="space-y-4">
          <Field label="Full name"><Input value={f.name} onChange={set("name")} autoComplete="off" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date of birth" optional><Input type="date" value={f.dob} onChange={set("dob")} max={new Date().toISOString().slice(0, 10)} /></Field>
            <Field label="Sex">
              <Select value={f.sex} onChange={set("sex")}>
                <option value="" disabled>Select</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option>
              </Select>
            </Field>
          </div>
          <Field label="Blood group" optional>
            <Select value={f.blood} onChange={set("blood")}>
              <option value="">Select</option>{BLOOD_GROUPS.map((b) => <option key={b} value={b}>{b === "unknown" ? "Unknown" : b}</option>)}
            </Select>
          </Field>
          <Field label="Emergency contact" optional><Input value={f.contact} onChange={set("contact")} placeholder="Name · phone" /></Field>
          <Field label="Important notes" optional><Textarea value={f.notes} onChange={set("notes")} rows={3} placeholder="e.g. On blood thinners" /></Field>
          {err && <ErrorNote>{err}</ErrorNote>}
          <Button type="submit" disabled={busy}>{busy ? "Creating…" : "Create patient & tag ID"}</Button>
        </form>
      </Card>

      <Card className="mt-4 p-0">
        <button onClick={() => setWriteOpen((v) => !v)} className="flex w-full items-center gap-3 px-5 py-4 text-left">
          <PenLine className="size-5 text-primary" /><span className="flex-1 font-semibold">Write an existing ID to a tag</span>
          <ChevronRight className={`size-5 text-muted transition ${writeOpen ? "rotate-90" : ""}`} />
        </button>
        {writeOpen && <div className="px-5 pb-5"><WriteExisting /></div>}
      </Card>
    </Screen>
  );
}

function WriteButton({ tag }: { tag: string }) {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  if (!nfcSupported()) return (
    <button onClick={() => { navigator.clipboard.writeText(tag); setMsg("Copied"); }} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 font-semibold text-white">
      <Copy className="size-5" />{msg || "Copy tag ID"}
    </button>
  );
  async function write() {
    setBusy(true); setMsg("Hold a blank tag against the back of your phone…");
    try {
      await writeTag(tag);
      await supabase().rpc("mark_tag_written", { p_tag: tag });
      setMsg("Done. The tag now opens this patient."); track("doctor", "tag_written_nfc", { success: true });
    } catch { setMsg("Couldn't write the tag. Make sure NFC is on and try again."); track("doctor", "tag_written_nfc", { success: false }); }
    setBusy(false);
  }
  return (
    <div className="space-y-2">
      <button onClick={write} disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3 font-semibold text-white"><Nfc className="size-5" />Write to NFC tag</button>
      {msg && <p className="text-[13px] text-muted">{msg}</p>}
    </div>
  );
}

function WriteExisting() {
  const [tag, setTag] = useState("");
  const t = normaliseTag(tag);
  const valid = /^DTM-\d{4}-\d{4}$/.test(t);
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">Use this when a patient has lost their card: write their tag ID onto a new one.</p>
      <Input value={tag} onChange={(e) => setTag(e.target.value)} placeholder="DTM-1234-5678" autoCapitalize="characters" aria-label="Tag ID to write" />
      {valid ? <WriteButton tag={t} /> : tag && <p className="text-[13px] text-muted">Tag IDs look like DTM-1234-5678.</p>}
    </div>
  );
}
