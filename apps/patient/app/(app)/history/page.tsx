"use client";

import { useState } from "react";
import { AlertTriangle, HeartPulse, Pill as PillIcon, Scissors, Cpu, Plus, Trash2, ClipboardList } from "lucide-react";
import { supabase, track, type ItemKind, type MedicalItem, type Severity } from "@dtm/shared";
import { Screen, TopBar, IconButton, Card, SectionLabel, IconTile, Pill, Button, Field, Input, Select, ErrorNote, Spinner, Empty } from "@/components/ui";
import { useSession, useScreen } from "@/lib/session";
import { useQuery } from "@/lib/data";

const KINDS: { value: ItemKind; label: string; icon: typeof PillIcon; tone: "sos" | "amber" | "violet" | "blue" | "green" }[] = [
  { value: "allergy", label: "Allergies", icon: AlertTriangle, tone: "sos" },
  { value: "condition", label: "Conditions", icon: HeartPulse, tone: "amber" },
  { value: "medication", label: "Regular medicines", icon: PillIcon, tone: "violet" },
  { value: "surgery", label: "Surgeries", icon: Scissors, tone: "blue" },
  { value: "implant", label: "Implants & devices", icon: Cpu, tone: "green" },
];
const SEV: Record<Severity, string> = { mild: "Mild", moderate: "Moderate", severe: "Severe", life_threatening: "Life-threatening" };

export default function HistoryPage() {
  useScreen("history");
  const { active } = useSession();
  const [adding, setAdding] = useState(false);
  const pid = active?.id;
  const q = useQuery(async () => {
    const r = await supabase().from("medical_items").select("*").eq("patient_id", pid!).order("created_at");
    return { data: (r.data ?? []) as MedicalItem[], error: r.error };
  }, [pid]);

  async function remove(i: MedicalItem) {
    if (!confirm(`Remove "${i.name}"?`)) return;
    await supabase().from("medical_items").delete().eq("id", i.id);
    track("patient", "medical_item_removed", { kind: i.kind });
    q.reload();
  }

  if (!active) return <Spinner />;
  const items = q.data ?? [];
  return (
    <Screen withTabs>
      <TopBar title="Patient history" back="/" action={<IconButton icon={Plus} label="Add" onClick={() => setAdding(true)} />} />
      {adding && <AddItem patientId={active.id} onClose={(saved) => { setAdding(false); if (saved) q.reload(); }} />}
      {q.loading && <Spinner />}
      {!q.loading && items.length === 0 && !adding && (
        <Empty icon={ClipboardList} title="Nothing added yet" body="Add allergies, conditions and regular medicines so doctors see them first."
          action={<Button onClick={() => setAdding(true)}>Add an item</Button>} />
      )}
      {KINDS.map((k) => {
        const group = items.filter((i) => i.kind === k.value);
        if (!group.length) return null;
        return (
          <section key={k.value}>
            <SectionLabel>{k.label}</SectionLabel>
            <div className="space-y-2.5">
              {group.map((i) => (
                <Card key={i.id} className="flex items-center gap-3 py-3">
                  <IconTile icon={k.icon} tone={k.tone} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{i.name}</p>
                    {(i.detail || i.since) && <p className="text-[13px] text-muted">{[i.detail, i.since && `since ${i.since}`].filter(Boolean).join(" · ")}</p>}
                  </div>
                  {i.severity && <Pill tone={i.severity === "mild" ? "neutral" : "sos"}>{SEV[i.severity]}</Pill>}
                  <button aria-label={`Remove ${i.name}`} onClick={() => remove(i)} className="p-1.5 text-muted"><Trash2 className="size-4" /></button>
                </Card>
              ))}
            </div>
          </section>
        );
      })}
    </Screen>
  );
}

function AddItem({ patientId, onClose }: { patientId: string; onClose: (saved: boolean) => void }) {
  const [kind, setKind] = useState<ItemKind>("allergy");
  const [name, setName] = useState("");
  const [detail, setDetail] = useState("");
  const [severity, setSeverity] = useState<Severity | "">("");
  const [since, setSince] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!name.trim()) { setErr("Enter a name."); return; }
    setBusy(true);
    const { error } = await supabase().from("medical_items").insert({
      patient_id: patientId, kind, name: name.trim(), detail: detail.trim() || null, severity: severity || null, since: since.trim() || null,
    });
    if (error) { setErr("Couldn't save. Try again."); setBusy(false); return; }
    track("patient", "medical_item_added", { kind, severity: severity || "none" });
    onClose(true);
  }

  return (
    <Card className="mb-2 space-y-3">
      <Field label="Type">
        <Select value={kind} onChange={(e) => setKind(e.target.value as ItemKind)}>
          {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </Select>
      </Field>
      <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === "allergy" ? "e.g. Penicillin" : kind === "condition" ? "e.g. Type 2 diabetes" : "Name"} /></Field>
      <Field label="Details" optional><Input value={detail} onChange={(e) => setDetail(e.target.value)} placeholder={kind === "allergy" ? "e.g. rash, swelling" : "e.g. 500 mg twice a day"} /></Field>
      <div className="grid grid-cols-2 gap-3">
        {(kind === "allergy" || kind === "condition") && (
          <Field label="Severity" optional>
            <Select value={severity} onChange={(e) => setSeverity(e.target.value as Severity)}>
              <option value="">—</option>
              {Object.entries(SEV).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Since" optional><Input value={since} onChange={(e) => setSince(e.target.value)} placeholder="e.g. 2019" /></Field>
      </div>
      {err && <ErrorNote>{err}</ErrorNote>}
      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" onClick={() => onClose(false)}>Cancel</Button>
        <Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</Button>
      </div>
    </Card>
  );
}
