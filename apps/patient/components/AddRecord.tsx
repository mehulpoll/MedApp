"use client";

import { useRef, useState } from "react";
import { Camera, Upload, FileText, X } from "lucide-react";
import type { RecordKind } from "@dtm/shared";
import { Button, Field, Input, Select, ErrorNote, Card, IconTile } from "@/components/ui";
import { RECORD_KINDS } from "@/lib/constants";
import { uploadRecord } from "@/lib/upload";

/** Camera / file picker + details form. Used by Records → Add and the Prescriptions add card. */
export function AddRecord({ patientId, defaultKind = "prescription", onDone }: { patientId: string; defaultKind?: RecordKind; onDone: (id: string) => void }) {
  const cam = useRef<HTMLInputElement>(null);
  const pick = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState<"camera" | "file">("file");
  const [preview, setPreview] = useState<string | null>(null);
  const [kind, setKind] = useState<RecordKind>(defaultKind);
  const [title, setTitle] = useState("");
  const [by, setBy] = useState("");
  const [on, setOn] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  function chosen(src: "camera" | "file") {
    return (e: React.ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files?.[0];
      e.target.value = "";
      if (!f) return;
      setFile(f); setSource(src); setErr("");
      setPreview(f.type.startsWith("image/") ? URL.createObjectURL(f) : null);
      if (!title) setTitle(f.name.replace(/\.[^.]+$/, "").slice(0, 60));
    };
  }

  async function save() {
    if (!file) return;
    if (!title.trim()) { setErr("Give the record a short title."); return; }
    setBusy(true); setErr("");
    try {
      const id = await uploadRecord({ patientId, file, kind, title: title.trim(), issuedBy: by.trim(), issuedOn: on, source });
      onDone(id);
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={chosen("camera")} />
      <input ref={pick} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" hidden onChange={chosen("file")} />

      {!file ? (
        <div className="grid grid-cols-2 gap-3">
          <button onClick={() => cam.current?.click()} className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-primary/40 bg-primary-soft/40 py-6 font-semibold text-primary">
            <Camera className="size-7" /> Take a photo
          </button>
          <button onClick={() => pick.current?.click()} className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line bg-surface py-6 font-semibold">
            <Upload className="size-7" /> Upload file
          </button>
          <p className="col-span-2 text-center text-[13px] text-muted">JPG, PNG or PDF up to 10 MB. Use a dummy document for the pilot.</p>
        </div>
      ) : (
        <Card className="flex items-center gap-3">
          {preview ? <img src={preview} alt="" className="size-14 rounded-lg object-cover" /> : <IconTile icon={FileText} size={56} />}
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{file.name}</p>
            <p className="text-[13px] text-muted">{(file.size / 1024 / 1024).toFixed(1)} MB · {source === "camera" ? "Photo" : "File"}</p>
          </div>
          <button aria-label="Remove file" onClick={() => { setFile(null); setPreview(null); }} className="p-2 text-muted"><X className="size-5" /></button>
        </Card>
      )}

      {file && (
        <>
          <Field label="Type">
            <Select value={kind} onChange={(e) => setKind(e.target.value as RecordKind)}>
              {RECORD_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </Select>
          </Field>
          <Field label="Title"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Blood test – CBC" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Doctor / lab" optional><Input value={by} onChange={(e) => setBy(e.target.value)} placeholder="e.g. City Labs" /></Field>
            <Field label="Date" optional><Input type="date" value={on} onChange={(e) => setOn(e.target.value)} max={new Date().toISOString().slice(0, 10)} /></Field>
          </div>
          {err && <ErrorNote>{err}</ErrorNote>}
          <Button onClick={save} disabled={busy} className="w-full">{busy ? "Uploading…" : "Save record"}</Button>
        </>
      )}
    </div>
  );
}
