"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell, ChevronDown, ShieldCheck, FlaskConical, Pill as PillIcon, ClipboardList, Stethoscope, Check } from "lucide-react";
import { supabase, type MedicalItem, type RecordRow, type Tag } from "@dtm/shared";
import { Screen, Card, ListRow, IconTile, SectionLabel, Spinner, ageFrom, initials, formatDate, cx } from "@/components/ui";
import { TagCard } from "@/components/TagCard";
import { useSession, useScreen } from "@/lib/session";
import { useQuery, greeting } from "@/lib/data";
import { kindLabel, relationLabel } from "@/lib/constants";

export default function HomePage() {
  useScreen("home");
  const { active, patients, setActive } = useSession();
  const [picker, setPicker] = useState(false);
  const pid = active?.id;

  const q = useQuery(async () => {
    const sb = supabase();
    const [items, recs, rx, visits, tags] = await Promise.all([
      sb.from("medical_items").select("*").eq("patient_id", pid!),
      sb.from("records").select("*").eq("patient_id", pid!).order("created_at", { ascending: false }),
      sb.from("prescriptions").select("id, active").eq("patient_id", pid!),
      sb.from("visits").select("id").eq("patient_id", pid!),
      sb.from("tags").select("*").eq("patient_id", pid!).order("created_at"),
    ]);
    return {
      data: {
        items: (items.data ?? []) as MedicalItem[], records: (recs.data ?? []) as RecordRow[],
        activeRx: (rx.data ?? []).filter((r) => r.active).length, visits: visits.data?.length ?? 0, tags: (tags.data ?? []) as Tag[],
      },
      error: items.error || recs.error,
    };
  }, [pid]);

  if (!active) return <Spinner />;
  const d = q.data;
  const allergies = d?.items.filter((i) => i.kind === "allergy").map((i) => i.name) ?? [];
  const conditions = d?.items.filter((i) => i.kind === "condition").map((i) => i.name) ?? [];
  const labs = d?.records.filter((r) => r.kind === "lab_report").length ?? 0;
  const age = ageFrom(active.dob);

  return (
    <Screen withTabs>
      <header className="flex items-center gap-3 pt-4">
        <span className="grid size-12 place-items-center rounded-full bg-primary-soft font-semibold text-primary">{initials(active.full_name)}</span>
        <button className="min-w-0 flex-1 text-left" onClick={() => setPicker((v) => !v)} aria-expanded={picker}>
          <span className="block text-[13px] text-muted">{greeting()}{active.relation !== "self" && " · viewing"}</span>
          <span className="flex items-center gap-1 text-xl font-semibold"><span className="truncate">{active.full_name}</span><ChevronDown className="size-5 shrink-0" /></span>
        </button>
        <Link href="/activity" aria-label="Who opened my records" className="grid size-11 place-items-center rounded-full bg-surface shadow-sm"><Bell className="size-5" /></Link>
      </header>

      {picker && (
        <Card className="mt-3 p-2">
          {patients.map((p) => (
            <button key={p.id} onClick={() => { setActive(p.id); setPicker(false); }}
              className={cx("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left", p.id === active.id && "bg-primary-soft")}>
              <span className="grid size-9 place-items-center rounded-full bg-bg text-sm font-semibold">{initials(p.full_name)}</span>
              <span className="flex-1"><span className="block font-semibold">{p.full_name}</span><span className="text-xs text-muted">{relationLabel(p.relation)}</span></span>
              {p.id === active.id && <Check className="size-5 text-primary" />}
            </button>
          ))}
          <Link href="/family" className="block px-3 py-2.5 text-sm font-semibold text-primary">Manage family members</Link>
        </Card>
      )}

      <div className="mt-4 rounded-[20px] bg-primary p-5 text-white shadow-[0_10px_24px_rgb(13_148_136/0.3)]">
        <div className="flex items-center justify-between text-[13px] text-white/85"><span>Medical ID</span><ShieldCheck className="size-5" /></div>
        <div className="mt-3 grid grid-cols-3 gap-3">
          <Stat value={active.blood_group && active.blood_group !== "unknown" ? active.blood_group : "—"} label="Blood group" />
          <Stat value={age !== null ? `${age} yrs` : "—"} label="Age" />
          <Stat value={active.weight_kg ? `${active.weight_kg} kg` : "—"} label="Weight" />
        </div>
        <p className="mt-4 rounded-xl bg-white/15 px-3 py-2 text-[13px] font-semibold">
          {allergies.length ? `Allergies: ${allergies.join(", ")}` : "No allergies added"}
          {conditions.length ? ` · Condition: ${conditions.join(", ")}` : ""}
        </p>
      </div>

      <div className="mt-4">{d && <TagCard patientId={active.id} tags={d.tags} onChange={q.reload} />}</div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <Tile href="/records?kind=lab_report" icon={FlaskConical} tone="blue" title="Lab Reports" sub={plural(labs, "report")} />
        <Tile href="/prescriptions" icon={PillIcon} tone="violet" title="Prescriptions" sub={`${d?.activeRx ?? 0} active`} />
        <Tile href="/history" icon={ClipboardList} tone="amber" title="Patient History" sub={plural(conditions.length, "condition")} />
        <Tile href="/visits" icon={Stethoscope} tone="green" title="Doctor Visits" sub={plural(d?.visits ?? 0, "visit")} />
      </div>

      <SectionLabel action={<Link href="/records" className="text-[13px] font-semibold text-primary">See all</Link>}>Recent records</SectionLabel>
      <div className="space-y-3">
        {q.loading && <Spinner />}
        {d && d.records.length === 0 && <p className="rounded-2xl bg-surface p-4 text-sm text-muted">No records yet. Add one from Records or Prescriptions.</p>}
        {d?.records.slice(0, 3).map((r) => (
          <ListRow key={r.id} href={`/records?open=${r.id}`} icon={r.kind === "prescription" ? PillIcon : FlaskConical}
            tone={r.kind === "prescription" ? "violet" : "blue"} title={r.title}
            subtitle={`${kindLabel(r.kind)} · ${formatDate(r.issued_on ?? r.created_at)}`} />
        ))}
      </div>
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return <div><p className="text-xl font-semibold">{value}</p><p className="text-xs text-white/80">{label}</p></div>;
}

function Tile({ href, icon, tone, title, sub }: { href: string; icon: typeof Bell; tone: "blue" | "violet" | "amber" | "green"; title: string; sub: string }) {
  return (
    <Link href={href} className="rounded-2xl bg-surface p-4 shadow-[0_1px_3px_rgb(15_23_42/0.06)]">
      <IconTile icon={icon} tone={tone} size={36} />
      <p className="mt-3 font-semibold">{title}</p>
      <p className="text-[13px] text-muted">{sub}</p>
    </Link>
  );
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
