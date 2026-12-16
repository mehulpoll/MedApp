"use client";

import { useState } from "react";
import { Pill as PillIcon, Camera, ChevronDown, ChevronUp, FileText } from "lucide-react";
import { supabase, track, type Prescription, type RecordRow } from "@dtm/shared";
import { Screen, TopBar, Card, Chips, Pill, IconTile, Empty, Spinner, SectionLabel, ListRow, formatDate } from "@/components/ui";
import { AddRecord } from "@/components/AddRecord";
import { useSession, useScreen } from "@/lib/session";
import { useQuery, openFile } from "@/lib/data";

export default function PrescriptionsPage() {
  useScreen("prescriptions");
  const { active } = useSession();
  const [tab, setTab] = useState<"active" | "past">("active");
  const [adding, setAdding] = useState(false);
  const [done, setDone] = useState(false);
  const pid = active?.id;

  const q = useQuery(async () => {
    const sb = supabase();
    const [rx, files] = await Promise.all([
      sb.from("prescriptions").select("*").eq("patient_id", pid!).order("issued_on", { ascending: false }),
      sb.from("records").select("*").eq("patient_id", pid!).eq("kind", "prescription").order("created_at", { ascending: false }),
    ]);
    return { data: { rx: (rx.data ?? []) as Prescription[], files: (files.data ?? []) as RecordRow[] }, error: rx.error };
  }, [pid]);

  if (!active) return <Spinner />;
  const list = (q.data?.rx ?? []).filter((p) => (tab === "active" ? p.active : !p.active));

  return (
    <Screen withTabs>
      <TopBar title="Prescriptions" back="/" />

      <Card className="mb-4 space-y-3">
        <button className="flex w-full items-center gap-3 text-left" onClick={() => { setAdding((v) => !v); setDone(false); if (!adding) track("patient", "add_record_opened", { from: "prescriptions" }); }}>
          <IconTile icon={Camera} />
          <span className="flex-1">
            <span className="block font-semibold">Add prescriptions or reports</span>
            <span className="block text-[13px] text-muted">Take a photo or upload a PDF</span>
          </span>
          {adding ? <ChevronUp className="size-5 text-muted" /> : <ChevronDown className="size-5 text-muted" />}
        </button>
        {done && <p className="rounded-xl bg-green-soft px-3 py-2 text-[13px] font-semibold text-green">Saved. You&apos;ll find it under Uploaded files and in Records.</p>}
        {adding && <AddRecord patientId={active.id} onDone={() => { setAdding(false); setDone(true); q.reload(); }} />}
      </Card>

      <Chips value={tab} onChange={setTab} options={[{ value: "active", label: "Active" }, { value: "past", label: "Past" }]} />
      <div className="mt-4 space-y-3">
        {q.loading && <Spinner />}
        {!q.loading && list.length === 0 && <Empty icon={PillIcon} title={tab === "active" ? "No active prescriptions" : "No past prescriptions"} body="Prescriptions a doctor writes in MedTag appear here." />}
        {list.map((p) => (
          <Card key={p.id} className="space-y-3">
            <div className="flex items-start gap-3">
              <IconTile icon={PillIcon} tone="violet" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{p.doctor_name}</p>
                <p className="text-[13px] text-muted">{[p.specialty, formatDate(p.issued_on)].filter(Boolean).join(" · ")}</p>
              </div>
              <Pill tone={p.active ? "green" : "neutral"}>{p.active ? "Active" : "Completed"}</Pill>
            </div>
            <ul className="divide-y divide-line rounded-xl bg-bg">
              {p.items.map((m, i) => (
                <li key={i} className="px-3 py-2.5">
                  <p className="font-medium">{m.name}{m.dose && <span className="text-muted"> · {m.dose}</span>}</p>
                  <p className="text-[13px] text-muted">{[m.schedule, m.timing, m.duration].filter(Boolean).join(" · ")}</p>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>

      {!!q.data?.files.length && (
        <>
          <SectionLabel>Uploaded files</SectionLabel>
          <div className="space-y-3">
            {q.data.files.map((r) => (
              <ListRow key={r.id} icon={FileText} tone="violet" title={r.title} subtitle={formatDate(r.issued_on ?? r.created_at)}
                onClick={() => r.file_path && openFile(r.file_path).then(() => track("patient", "record_opened", { kind: r.kind, from: "prescriptions" }))} />
            ))}
          </div>
        </>
      )}
    </Screen>
  );
}
