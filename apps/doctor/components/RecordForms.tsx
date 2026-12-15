"use client";

import { useRef, useState } from "react";
import { Plus, Trash2, Upload, FileText } from "lucide-react";
import { supabase, track, type ItemKind, type Severity, type RecordKind } from "@dtm/shared";
import { Button, Field, Input, Select, ErrorNote } from "@/components/ui";
import { Sheet } from "@/components/Sheet";
import { useSession } from "@/lib/session";

const SEV: Record<Severity, string> = { mild: "Mild", moderate: "Moderate", severe: "Severe", life_threatening: "Life-threatening" };

export function AddItemSheet({ patientId, onClose }: { patientId: string; onClose: (saved: boolean) => void }) {
  const { doctor } = useSession();
  const [kind, setKind] = useState<ItemKind>("allergy");
  const [name, setName] = useState(""); const [detail, setDetail] = useState("");
  const [severity, setSeverity] = useState<Severity | "">(""); const [since, setSince] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);

  async function save() {
    if (!name.trim()) { setErr("Enter a name."); return; }
    setBusy(true);
    const { error } = await supabase().from("medical_items").insert({
      patient_id: patientId, kind, name: name.trim(), detail: detail.trim() || null, severity: severity || null, since: since.trim() || null, added_by: doctor!.id,
    });
    if (error) { setErr("Couldn't save. Your access may have ended."); setBusy(false); return; }
    track("doctor", "medical_item_added", { kind, severity: severity || "none" });
    onClose(true);
  }

  return (
    <Sheet title="Add to history" onClose={() => onClose(false)}>
      <div className="space-y-3">
        <Field label="Type">
          <Select value={kind} onChange={(e) => setKind(e.target.value as ItemKind)}>
            <option value="allergy">Allergy</option><option value="condition">Condition</option>
            <option value="medication">Regular medicine</option><option value="surgery">Surgery</option><option value="implant">Implant / device</option>
          </Select>
        </Field>
        <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Details" optional><Input value={detail} onChange={(e) => setDetail(e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Severity" optional>
            <Select value={severity} onChange={(e) => setSeverity(e.target.value as Severity)}>
              <option value="">—</option>{Object.entries(SEV).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </Field>
          <Field label="Since / year" optional><Input value={since} onChange={(e) => setSince(e.target.value)} placeholder="2019" /></Field>
        </div>
        {err && <ErrorNote>{err}</ErrorNote>}
        <Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
      </div>
    </Sheet>
  );
}

interface Line { name: string; dose: string; schedule: string; duration: string }
const blank = (): Line => ({ name: "", dose: "", schedule: "", duration: "" });

export function PrescriptionSheet({ patientId, onClose }: { patientId: string; onClose: (saved: boolean) => void }) {
  const { doctor } = useSession();
  const [lines, setLines] = useState<Line[]>([blank()]);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const upd = (i: number, k: keyof Line) => (e: React.ChangeEvent<HTMLInputElement>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: e.target.value } : l)));

  async function save() {
    const items = lines.filter((l) => l.name.trim()).map((l) => Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v)));
    if (!items.length) { setErr("Add at least one medicine."); return; }
    setBusy(true);
    const { error } = await supabase().from("prescriptions").insert({
      patient_id: patientId, doctor_name: doctor!.full_name, specialty: doctor!.specialization, items,
    });
    if (error) { setErr("Couldn't save. Your access may have ended."); setBusy(false); return; }
    track("doctor", "prescription_added", { items: items.length });
    onClose(true);
  }

  return (
    <Sheet title="Write prescription" onClose={() => onClose(false)}>
      <div className="space-y-3">
        {lines.map((l, i) => (
          <div key={i} className="space-y-2 rounded-2xl bg-bg p-3">
            <div className="flex items-center gap-2">
              <Input value={l.name} onChange={upd(i, "name")} placeholder={`Medicine ${i + 1}, e.g. Paracetamol 500 mg`} aria-label="Medicine" />
              {lines.length > 1 && <button aria-label="Remove" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className="p-2 text-muted"><Trash2 className="size-4" /></button>}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Input value={l.dose} onChange={upd(i, "dose")} placeholder="Dose" aria-label="Dose" />
              <Input value={l.schedule} onChange={upd(i, "schedule")} placeholder="1-0-1" aria-label="Schedule" />
              <Input value={l.duration} onChange={upd(i, "duration")} placeholder="5 days" aria-label="Duration" />
            </div>
          </div>
        ))}
        <button onClick={() => setLines((ls) => [...ls, blank()])} className="flex items-center gap-1 text-sm font-semibold text-primary"><Plus className="size-4" /> Add medicine</button>
        <p className="text-[13px] text-muted">Signed as {doctor?.full_name}. The patient sees it in their app straight away.</p>
        {err && <ErrorNote>{err}</ErrorNote>}
        <Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save prescription"}</Button>
      </div>
    </Sheet>
  );
}

export function UploadSheet({ patientId, onClose }: { patientId: string; onClose: (saved: boolean) => void }) {
  const { doctor } = useSession();
  const ref = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState<RecordKind>("lab_report");
  const [title, setTitle] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);

  async function save() {
    if (!file || !title.trim()) { setErr("Choose a file and give it a title."); return; }
    if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(file.type) || file.size > 10 * 1024 * 1024) { setErr("Use a photo or PDF up to 10 MB."); return; }
    setBusy(true);
    const sb = supabase();
    const ext = file.type === "application/pdf" ? "pdf" : file.type.split("/")[1].replace("jpeg", "jpg");
    const path = `${patientId}/${crypto.randomUUID()}.${ext}`;
    const up = await sb.storage.from("records").upload(path, file, { contentType: file.type });
    if (up.error) { setErr("Upload failed. Your access may have ended."); setBusy(false); return; }
    const { error } = await sb.from("records").insert({
      patient_id: patientId, kind, title: title.trim(), issued_by: doctor!.full_name, issued_on: new Date().toISOString().slice(0, 10), file_path: path, source: "doctor", uploaded_by: doctor!.id,
    });
    if (error) { await sb.storage.from("records").remove([path]); setErr("Couldn't save the record."); setBusy(false); return; }
    track("doctor", "record_uploaded", { kind, mime: file.type });
    onClose(true);
  }

  return (
    <Sheet title="Upload a report" onClose={() => onClose(false)}>
      <div className="space-y-3">
        <input ref={ref} type="file" accept="image/*,application/pdf" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFile(f); if (!title) setTitle(f.name.replace(/\.[^.]+$/, "").slice(0, 60)); } e.target.value = ""; }} />
        <button onClick={() => ref.current?.click()} className="flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-line p-4 text-left">
          {file ? <FileText className="size-6 text-primary" /> : <Upload className="size-6 text-primary" />}
          <span className="min-w-0 flex-1 truncate font-semibold">{file ? file.name : "Take a photo or choose a PDF"}</span>
        </button>
        <Field label="Type">
          <Select value={kind} onChange={(e) => setKind(e.target.value as RecordKind)}>
            <option value="lab_report">Lab report</option><option value="prescription">Prescription</option><option value="scan">Scan / X-ray</option>
            <option value="discharge">Discharge summary</option><option value="other">Other</option>
          </Select>
        </Field>
        <Field label="Title"><Input value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        {err && <ErrorNote>{err}</ErrorNote>}
        <Button onClick={save} disabled={busy}>{busy ? "Uploading…" : "Save to patient record"}</Button>
      </div>
    </Sheet>
  );
}
