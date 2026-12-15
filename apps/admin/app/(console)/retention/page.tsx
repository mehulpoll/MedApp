"use client";

import { Shell, DashState } from "@/components/Shell";
import { Kpi, Empty, pct, fmt } from "@/components/ui";
import { ChartCard, CohortTable, LineChart, dayLabel } from "@/components/charts";
import { useDash, downloadCsv } from "@/lib/dashboard";

export default function Retention() {
  const { data, k } = useDash();
  const r = data?.retention ?? [];
  const s = data?.retention_summary;
  const w1 = r.filter((c) => c.weeks.length > 1 && c.size);
  const avgW1 = w1.length ? Math.round(w1.reduce((a, c) => a + c.weeks[1] / c.size, 0) / w1.length * 100) : null;
  const w4 = r.filter((c) => c.weeks.length > 4 && c.size);
  const avgW4 = w4.length ? Math.round(w4.reduce((a, c) => a + c.weeks[4] / c.size, 0) / w4.length * 100) : null;
  const cols = Math.max(0, ...r.map((c) => c.weeks.length));
  const curve = Array.from({ length: cols }, (_, i) => {
    const cs = r.filter((c) => c.weeks.length > i && c.size);
    return { label: `W${i}`, value: cs.length ? Math.round((cs.reduce((a, c) => a + c.weeks[i] / c.size, 0) / cs.length) * 100) : 0 };
  });
  const exp = data && (() => downloadCsv("retention", [["cohort week", "users", ...Array.from({ length: cols }, (_, i) => `week ${i}`)], ...r.map((c) => [c.week, c.size, ...c.weeks])]));
  return (
    <Shell title="Retention" sub="Do people come back? Cohorts by the week they joined" onExport={exp || undefined}>
      <DashState />
      {data && s && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <Kpi label="Week-1 retention" value={avgW1 === null ? "–" : `${avgW1}%`} note="active again the week after joining" />
            <Kpi label="Week-4 retention" value={avgW4 === null ? "–" : `${avgW4}%`} note="still active a month in" />
            <Kpi label="Returning users" value={k(s.returning)} note={`${pct(s.returning, s.active)}% of ${fmt(s.active)} active`} />
            <Kpi label="Cohorts tracked" value={String(r.length)} note="weeks with new users" />
          </div>
          <ChartCard title="Weekly cohorts" sub="Share of each cohort active in each week after joining. Darker = more retained."
            table={{ head: ["Cohort", "Users", ...Array.from({ length: cols }, (_, i) => `W${i}`)], rows: r.map((c) => [dayLabel(c.week), c.size, ...c.weeks.map((v) => `${pct(v, c.size)}%`)]) }}>
            {r.length ? <CohortTable rows={r} /> : <Empty>No cohorts yet. They appear a week after the first users join.</Empty>}
          </ChartCard>
          {cols > 1 && (
            <ChartCard title="Average retention curve" sub="Mean across cohorts, % still active" table={{ head: ["Week", "% active"], rows: curve.map((c) => [c.label, `${c.value}%`]) }}>
              <LineChart name="% active" height={200} format={(n) => `${n}%`} data={curve} />
            </ChartCard>
          )}
        </div>
      )}
    </Shell>
  );
}
