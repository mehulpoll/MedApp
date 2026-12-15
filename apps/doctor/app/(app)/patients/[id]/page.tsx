"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useParams } from "next/navigation";
import { AlertTriangle, Pill as PillIcon, ClipboardList, Scissors, HeartPulse, Phone, FileText, Lock, Plus, Clock } from "lucide-react";
import { supabase, track, type MedicalItem, type Patient, type Prescription, type RecordRow } from "@dtm/shared";
import { Screen, Spinner, Button, cx, initials, ageFrom, formatDate } from "@/components/ui";
import { AppBar } from "@/components/Header";
import { colorFor } from "@/components/PatientRow";
import { AddItemSheet, PrescriptionSheet, UploadSheet } from "@/components/RecordForms";
import { useScan } from "@/components/Scan";
import { useSession } from "@/lib/session";
import { useQuery, openFile } from "@/lib/data";
import { daysLeft } from "@/lib/patients";

const SEV_STYLE: Record<string, string> = {
  life_threatening: "bg-sos text-white", severe: "bg-sos text-white", moderate: "bg-amber-soft text-amber", mild: "bg-bg text-muted",
};
const SEV_LABEL: Record<string, string> = { life_threatening: "Life-threatening", severe: "Severe", moderate: "Moderate", mild: "Mild" };
const SEX: Record<string, string> = { male: "Male", female: "Female", other: "Other", prefer_not: "" };

export default function PatientRecord() {
  const { id } = useParams<{ id: string }>();
  const { doctor } = useSession();
  const { open } = useScan();
  const [sheet, setSheet] = useState<null | "item" | "rx" | "upload">(null);

  const q = useQuery(async () => {
    const sb = supabase();
    const [p, items, rx, recs, tags, grant] = await Promise.all([
      sb.from("patients").select("*").eq("id", id).maybeSingle(),
      sb.from("medical_items").select("*").eq("patient_id", id).order("created_at"),
      sb.from("prescriptions").select("*").eq("patient_id", id).order("issued_on", { ascending: false }),
      sb.from("records").select("*").eq("patient_id", id).order("created_at", { ascending: false }),
      sb.from("tags").select("id").eq("patient_id", id).eq("active", true).limit(1),
      sb.from("access_grants").select("expires_at").eq("patient_id", id).eq("doctor_id", doctor!.id).is("revoked_at", null).order("expires_at", { ascending: false }).limit(1),
    ]);
    return {
      data: {
        patient: p.data as Patient | null, items: (items.data ?? []) as MedicalItem[], rx: (rx.data ?? []) as Prescription[],
        records: (recs.data ?? []) as RecordRow[], tag: tags.data?.[0]?.id as string | undefined, expires: grant.data?.[0]?.expires_at as string | undefined,
      },
      error: p.error,
    };
  }, [id, doctor?.id]);

  const d = q.data;
  useEffect(() => {
    if (!d?.patient) return;
    track("doctor", "patient_viewed", {
      allergies: d.items.some((i) => i.kind === "allergy"), has_note: !!d.patient.notes, records: d.records.length, own_patient: d.patient.owner_id === null,
    });
  }, [d?.patient?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (q.loading && !d) return <Spinner />;
  if (!d?.patient) return (
    <Screen withTabs>
      <AppBar title="Patient" back />
      <div className="mt-16 flex flex-col items-center gap-3 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-bg text-muted"><Lock className="size-8" /></span>
        <h2 className="text-xl font-semibold">Access has ended</h2>
        <p className="max-w-[300px] text-sm text-muted">The patient’s access period ran out or they revoked it. Scan their tag again to request access.</p>
        <Button className="mt-2 w-auto px-6" onClick={open}>Scan tag</Button>
      </div>
    </Screen>
  );

  const p = d.patient;
  const by = (k: MedicalItem["kind"]) => d.items.filter((i) => i.kind === k);
  const allergies = by("allergy"), conditions = by("condition"), meds = by("medication"), surg = [...by("surgery"), ...by("implant")];
  const activeRx = d.rx.filter((r) => r.active);
  const rxMeds = activeRx.flatMap((r) => r.items.map((m) => ({ ...m, from: r.doctor_name, on: r.issued_on })));
  const age = ageFrom(p.dob);
  const left = daysLeft(d.expires ?? null);
  const severe = allergies.filter((a) => a.severity === "severe" || a.severity === "life_threatening").length;
  const phone = p.emergency_contact?.match(/\+?\d[\d\s-]{7,}\d/)?.[0].replace(/[\s-]/g, "");
  const done = (saved: boolean) => { setSheet(null); if (saved) q.reload(); };

  return (
    <Screen withTabs>
      <AppBar title={p.full_name} back />

      <section className="rounded-3xl bg-surface p-5 shadow-[0_1px_3px_rgb(15_27_36/0.06)]">
        <div className="flex items-center gap-4">
          <span className={cx("grid size-16 shrink-0 place-items-center rounded-2xl text-xl font-semibold text-white", colorFor(p.id))}>{initials(p.full_name)}</span>
          <div className="min-w-0">
            <p className="text-[22px] font-bold leading-7">{p.full_name}</p>
            <p className="text-[13px] text-muted">{[age !== null && `${age} years`, p.sex && SEX[p.sex], p.dob && `Born ${formatDate(p.dob)}`].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2">
          <Vital label="Blood" value={p.blood_group && p.blood_group !== "unknown" ? p.blood_group : "—"} alert={!!p.blood_group && p.blood_group !== "unknown"} />
          <Vital label="Allergies" value={String(allergies.length)} alert={allergies.length > 0} />
          <Vital label="Meds" value={String(meds.length + rxMeds.length)} />
        </div>
        {p.notes && (
          <p className="mt-4 flex gap-2 rounded-2xl bg-amber-soft p-3 text-sm text-[#8a5300]">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />{p.notes}
          </p>
        )}
        {left !== null && (
          <p className="mt-3 flex items-center gap-1.5 text-[13px] text-muted"><Clock className="size-4" />Your access ends {left === 0 ? "today" : `in ${left} day${left === 1 ? "" : "s"}`} · the patient can see that you opened this record</p>
        )}
      </section>

      <Panel tone="alert" icon={AlertTriangle} title="Allergies" meta={severe ? `${severe} severe` : allergies.length ? `${allergies.length}` : "None recorded"}>
        {allergies.map((a) => (
          <Row key={a.id} title={a.name} sub={a.detail}
            right={a.severity && <span className={cx("rounded-full px-2.5 py-1 text-xs font-semibold", SEV_STYLE[a.severity])}>{SEV_LABEL[a.severity]}</span>} />
        ))}
      </Panel>

      <Panel icon={PillIcon} title="Current medications" meta={String(meds.length + rxMeds.length)}>
        {meds.map((m) => <Row key={m.id} title={m.name} sub={m.detail} right={m.since && <Since v={m.since} />} />)}
        {rxMeds.map((m, i) => <Row key={i} title={[m.name, m.dose].filter(Boolean).join(" · ")} sub={[m.schedule, m.duration].filter(Boolean).join(" · ")} right={<span className="text-xs text-muted">{m.from}</span>} />)}
        {!meds.length && !rxMeds.length && <Nothing />}
      </Panel>

      <Panel icon={ClipboardList} title="Conditions" meta={String(conditions.length)}>
        {conditions.map((c) => <Row key={c.id} title={c.name} sub={c.detail} right={c.since && <Since v={c.since} />} />)}
        {!conditions.length && <Nothing />}
      </Panel>

      <Panel icon={Scissors} title="Past surgeries & implants" meta={String(surg.length)}>
        {surg.length ? (
          <ol className="relative ml-1.5 border-l-2 border-primary/20 pl-4">
            {surg.map((s) => (
              <li key={s.id} className="relative pb-4 last:pb-0">
                <span className="absolute -left-[23px] top-1 size-3 rounded-full border-2 border-surface bg-primary" />
                {s.since && <p className="text-xs text-muted">{s.since}</p>}
                <p className="font-semibold">{s.name}</p>
                {s.detail && <p className="text-[13px] text-muted">{s.detail}</p>}
              </li>
            ))}
          </ol>
        ) : <Nothing />}
      </Panel>

      <Panel icon={PillIcon} title="Prescriptions" meta={String(d.rx.length)}
        action={<SmallBtn onClick={() => setSheet("rx")}>Write</SmallBtn>}>
        {d.rx.slice(0, 4).map((r) => (
          <Row key={r.id} title={r.doctor_name} sub={`${formatDate(r.issued_on)} · ${r.items.length} medicine${r.items.length === 1 ? "" : "s"}`}
            right={<span className={cx("rounded-full px-2 py-0.5 text-xs font-semibold", r.active ? "bg-green-soft text-green" : "bg-bg text-muted")}>{r.active ? "Active" : "Past"}</span>} />
        ))}
        {!d.rx.length && <Nothing />}
      </Panel>

      <Panel icon={FileText} title="Reports & files" meta={String(d.records.length)}
        action={<SmallBtn onClick={() => setSheet("upload")}>Upload</SmallBtn>}>
        {d.records.map((r) => (
          <button key={r.id} className="block w-full text-left" disabled={!r.file_path}
            onClick={() => r.file_path && openFile(r.file_path).then(() => track("doctor", "record_opened", { kind: r.kind }))}>
            <Row title={r.title} sub={[r.issued_by, formatDate(r.issued_on ?? r.created_at)].filter(Boolean).join(" · ")}
              right={r.file_path ? <span className="text-xs font-semibold text-primary">Open</span> : <span className="text-xs text-muted">No file</span>} />
          </button>
        ))}
        {!d.records.length && <Nothing />}
      </Panel>

      <Panel icon={HeartPulse} title="Emergency contact">
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 text-sm font-semibold">{p.emergency_contact ?? "Not provided"}</p>
          {phone && <a href={`tel:${phone}`} onClick={() => track("doctor", "emergency_contact_called")} className="flex items-center gap-1.5 rounded-2xl bg-primary-soft px-4 py-2.5 font-semibold text-primary"><Phone className="size-4" />Call</a>}
        </div>
      </Panel>

      <button onClick={() => setSheet("item")} className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line py-3.5 font-semibold text-primary">
        <Plus className="size-5" /> Add allergy, condition or history
      </button>
      <p className="mt-4 text-center text-xs text-muted">{d.tag ? `Tag ${d.tag} · ` : ""}Record created {formatDate(p.created_at)}</p>

      {sheet === "item" && <AddItemSheet patientId={p.id} onClose={done} />}
      {sheet === "rx" && <PrescriptionSheet patientId={p.id} onClose={done} />}
      {sheet === "upload" && <UploadSheet patientId={p.id} onClose={done} />}
    </Screen>
  );
}

function Vital({ label, value, alert }: { label: string; value: string; alert?: boolean }) {
  return (
    <div className={cx("rounded-2xl px-3 py-2.5", alert ? "bg-sos-soft" : "bg-bg")}>
      <p className={cx("text-[11px] font-semibold uppercase tracking-wide", alert ? "text-sos/80" : "text-muted")}>{label}</p>
      <p className={cx("text-xl font-bold", alert && "text-sos")}>{value}</p>
    </div>
  );
}

function Panel({ icon: Icon, title, meta, tone, action, children }: { icon: typeof Phone; title: string; meta?: string; tone?: "alert"; action?: ReactNode; children: ReactNode }) {
  return (
    <section className={cx("mt-4 rounded-3xl p-5 shadow-[0_1px_3px_rgb(15_27_36/0.06)]", tone === "alert" ? "bg-sos-soft/70 ring-1 ring-sos/20" : "bg-surface")}>
      <div className="mb-3 flex items-center gap-3">
        <span className={cx("grid size-9 place-items-center rounded-xl", tone === "alert" ? "bg-surface text-sos" : "bg-primary-soft text-primary")}><Icon className="size-5" /></span>
        <p className={cx("flex-1 font-semibold", tone === "alert" && "text-sos")}>{title}</p>
        {meta && <span className="text-[13px] text-muted">{meta}</span>}
        {action}
      </div>
      <div className="divide-y divide-line">{children}</div>
    </section>
  );
}

function Row({ title, sub, right }: { title: string; sub?: string | null; right?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1"><p className="font-semibold">{title}</p>{sub && <p className="text-[13px] text-muted">{sub}</p>}</div>
      {right}
    </div>
  );
}
const Since = ({ v }: { v: string }) => <span className="text-xs text-muted">since {v}</span>;
const Nothing = () => <p className="py-1 text-sm text-muted">Nothing recorded</p>;
const SmallBtn = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button onClick={onClick} className="rounded-full bg-primary-soft px-3 py-1 text-[13px] font-semibold text-primary">{children}</button>
);
