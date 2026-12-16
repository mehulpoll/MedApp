"use client";

import { useState } from "react";
import { Stethoscope, Plus } from "lucide-react";
import { supabase, track } from "@dtm/shared";
import { Screen, TopBar, IconButton, Card, IconTile, Button, Field, Input, Textarea, ErrorNote, Spinner, Empty, formatDate } from "@/components/ui";
import { useSession, useScreen } from "@/lib/session";
import { useQuery } from "@/lib/data";

interface Visit { id: string; doctor_name: string; specialty: string | null; hospital: string | null; visit_date: string; reason: string | null; notes: string | null }

export default function VisitsPage() {
  useScreen("visits");
  const { active } = useSession();
  const [adding, setAdding] = useState(false);
  const pid = active?.id;
  const q = useQuery(async () => {
    const r = await supabase().from("visits").select("*").eq("patient_id", pid!).order("visit_date", { ascending: false });
    return { data: (r.data ?? []) as Visit[], error: r.error };
  }, [pid]);

  if (!active) return <Spinner />;
  return (
    <Screen withTabs>
      <TopBar title="Doctor visits" back={false} action={<IconButton icon={Plus} label="Add a visit" onClick={() => setAdding(true)} />} />
      {adding && <AddVisit patientId={active.id} onClose={(s) => { setAdding(false); if (s) q.reload(); }} />}
      {q.loading && <Spinner />}
      {!q.loading && !q.data?.length && !adding && (
        <Empty icon={Stethoscope} title="No visits yet" body="Log a visit to keep track of who you saw and why."
          action={<Button onClick={() => setAdding(true)}>Add a visit</Button>} />
      )}
      <div className="relative space-y-3">
        {q.data?.map((v) => (
          <Card key={v.id} className="flex gap-3">
            <IconTile icon={Stethoscope} tone="green" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="truncate font-semibold">{v.doctor_name}</p>
                <p className="shrink-0 text-[13px] text-muted">{formatDate(v.visit_date)}</p>
              </div>
              <p className="text-[13px] text-muted">{[v.specialty, v.hospital].filter(Boolean).join(" · ")}</p>
              {v.reason && <p className="mt-2 text-sm"><span className="font-semibold">Reason:</span> {v.reason}</p>}
              {v.notes && <p className="mt-1 text-sm text-muted">{v.notes}</p>}
            </div>
          </Card>
        ))}
      </div>
    </Screen>
  );
}

function AddVisit({ patientId, onClose }: { patientId: string; onClose: (saved: boolean) => void }) {
  const [f, setF] = useState({ doctor: "", specialty: "", hospital: "", date: new Date().toISOString().slice(0, 10), reason: "", notes: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function save() {
    if (!f.doctor.trim() || !f.date) { setErr("Enter the doctor's name and the date."); return; }
    setBusy(true);
    const { error } = await supabase().from("visits").insert({
      patient_id: patientId, doctor_name: f.doctor.trim(), specialty: f.specialty.trim() || null, hospital: f.hospital.trim() || null,
      visit_date: f.date, reason: f.reason.trim() || null, notes: f.notes.trim() || null,
    });
    if (error) { setErr("Couldn't save. Try again."); setBusy(false); return; }
    track("patient", "visit_added", { has_reason: !!f.reason.trim() });
    onClose(true);
  }

  return (
    <Card className="mb-4 space-y-3">
      <Field label="Doctor"><Input value={f.doctor} onChange={set("doctor")} placeholder="e.g. Dr. Mehta" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Specialty" optional><Input value={f.specialty} onChange={set("specialty")} placeholder="e.g. Cardiology" /></Field>
        <Field label="Date"><Input type="date" value={f.date} onChange={set("date")} /></Field>
      </div>
      <Field label="Hospital / clinic" optional><Input value={f.hospital} onChange={set("hospital")} /></Field>
      <Field label="Reason" optional><Input value={f.reason} onChange={set("reason")} placeholder="e.g. Follow-up" /></Field>
      <Field label="Notes" optional><Textarea value={f.notes} onChange={set("notes")} rows={2} /></Field>
      {err && <ErrorNote>{err}</ErrorNote>}
      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" onClick={() => onClose(false)}>Cancel</Button>
        <Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save visit"}</Button>
      </div>
    </Card>
  );
}
