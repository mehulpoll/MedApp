"use client";

import { Shell, DashState } from "@/components/Shell";
import { Card, Kpi, Empty, fmt, pct } from "@/components/ui";
import { ChartCard, Funnel, BarList } from "@/components/charts";
import { useDash, downloadCsv } from "@/lib/dashboard";

const SOURCE: Record<string, string> = { camera: "Photo from camera", file: "Uploaded file", doctor: "Added by a doctor", manual: "Typed in" };

export default function Funnels() {
  const { data, k, days } = useDash();
  const f = data?.funnels;
  const exp = f && (() => downloadCsv("funnels", [["funnel", "step", "users"], ...f.patient.map((s) => ["patient", s.step, s.n]), ...f.doctor.map((s) => ["doctor", s.step, s.n])]));
  const src = Object.entries(f?.record_sources ?? {}).sort((a, b) => b[1] - a[1]);
  return (
    <Shell title="Funnels" sub={`Accounts that joined in the last ${days} days`} onExport={exp || undefined}>
      <DashState />
      {f && (
        <div className="space-y-5">
          <ChartCard title="Patient onboarding" sub="Where new patients stop. Red = under 60% of the step before." table={{ head: ["Step", "Users"], rows: f.patient.map((s) => [s.step, s.n]) }}>
            {f.patient[0]?.n ? <Funnel steps={f.patient} k={k} /> : <Empty>No patients joined in this period.</Empty>}
          </ChartCard>
          <ChartCard title="Doctor onboarding" sub="From sign-up to regular use" table={{ head: ["Step", "Doctors"], rows: f.doctor.map((s) => [s.step, s.n]) }}>
            {f.doctor[0]?.n ? <Funnel steps={f.doctor} k={k} /> : <Empty>No doctors joined in this period.</Empty>}
          </ChartCard>
          <div className="grid gap-5 xl:grid-cols-3">
            <Kpi label="Median time to first record" value={f.median_hours_to_first_record == null ? "–" : f.median_hours_to_first_record < 48 ? `${fmt(f.median_hours_to_first_record)} h` : `${Math.round(f.median_hours_to_first_record / 24)} days`} note="from sign-in" />
            <Kpi label="Accounts managing family" value={k(f.family.accounts_with_family)} note={`${k(f.family.family_profiles)} family profiles`} />
            <Card title="How the first records arrive">
              {src.length ? <BarList format={k} total={src.reduce((s, [, n]) => s + n, 0)} rows={src.map(([s, n]) => ({ label: SOURCE[s] ?? s, value: n }))} /> : <Empty>No records yet.</Empty>}
            </Card>
          </div>
          {f.patient[0]?.n > 0 && <p className="text-xs text-muted">Overall: {pct(f.patient[f.patient.length - 1].n, f.patient[0].n)}% of new patients were opened by a doctor; {pct(f.doctor[f.doctor.length - 1].n, Math.max(1, f.doctor[0].n))}% of new doctors opened 3 or more patients.</p>}
        </div>
      )}
    </Shell>
  );
}
