"use client";

import { Shell, DashState } from "@/components/Shell";
import { Card, Kpi, Empty, pct, fmt } from "@/components/ui";
import { ChartCard, Columns, BarList, SLOT, TEAL, dayLabel } from "@/components/charts";
import { useDash, downloadCsv, failureLabel } from "@/lib/dashboard";

export default function Doctors() {
  const { data, k, days } = useDash();
  const d = data?.doctors;
  const scans = d ? d.daily.reduce((s, x) => s + x.nfc + x.typed, 0) : 0;
  const failed = d ? d.daily.reduce((s, x) => s + x.failed, 0) : 0;
  const per = d?.per_doctor ?? [];
  const buckets = [["1", 1, 1], ["2–5", 2, 5], ["6–15", 6, 15], ["16–30", 16, 30], ["31+", 31, 1e9]] as const;
  const dist = buckets.map(([l, a, b]) => ({ label: l, value: per.filter((n) => n >= a && n <= b).length }));
  const fails = d ? Object.entries(d.failures).sort((a, b) => b[1] - a[1]) : [];
  const exp = d && (() => downloadCsv("doctor-usage", [["day", "nfc", "typed", "failed"], ...d.daily.map((x) => [x.day, x.nfc, x.typed, x.failed])]));
  return (
    <Shell title="Doctor usage" sub={`How doctors use tags and records · last ${days} days`} onExport={exp || undefined}>
      <DashState />
      {d && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <Kpi label="Record opens" value={fmt(scans)} note={`${pct(d.daily.reduce((s, x) => s + x.nfc, 0), scans)}% by NFC tap`} />
            <Kpi label="Failed lookups" value={`${pct(failed, scans + failed)}%`} note={`${k(failed)} attempts`} goodWhenUp={false} />
            <Kpi label="Prescriptions written" value={k(d.prescriptions)} note={`${k(d.doctor_uploads)} files uploaded by doctors`} />
            <Kpi label="Walk-in patients created" value={k(d.patients_created)} note={`${k(d.nfc_writes)} of ${k(d.nfc_write_attempts)} tag writes worked`} />
          </div>
          <ChartCard title="Record opens per day" sub="Stacked by how the doctor found the patient" legend={[{ name: "NFC tap", color: SLOT[0] }, { name: "Typed ID", color: SLOT[1] }]}
            table={{ head: ["Day", "NFC tap", "Typed ID", "Failed"], rows: d.daily.map((x) => [dayLabel(x.day), x.nfc, x.typed, x.failed]) }}>
            {scans ? <Columns series={[{ name: "NFC tap", color: SLOT[0] }, { name: "Typed ID", color: SLOT[1] }]} data={d.daily.map((x) => ({ label: dayLabel(x.day), values: [x.nfc, x.typed] }))} /> : <Empty>No record opens yet.</Empty>}
          </ChartCard>
          <div className="grid gap-5 xl:grid-cols-2">
            <ChartCard title="Time of day" sub="Record opens by hour, India time" table={{ head: ["Hour", "Opens"], rows: d.hours.map((h) => [`${String(h.hour).padStart(2, "0")}:00`, h.n]) }}>
              {d.hours.some((h) => h.n) ? <Columns height={200} series={[{ name: "Opens", color: TEAL }]} data={Array.from({ length: 24 }, (_, h) => ({ label: `${h}h`, values: [d.hours.find((x) => x.hour === h)?.n ?? 0] }))} /> : <Empty>No record opens yet.</Empty>}
            </ChartCard>
            <ChartCard title="Patients opened per doctor" sub={`${fmt(per.length)} doctors with at least one open`} table={{ head: ["Patients opened", "Doctors"], rows: dist.map((x) => [x.label, x.value]) }}>
              {per.length ? <BarList format={k} rows={dist} /> : <Empty>No doctors have opened a record yet.</Empty>}
            </ChartCard>
            <Card title="Why lookups fail">
              {fails.length ? <BarList format={k} total={failed || undefined} rows={fails.map(([f, n]) => ({ label: failureLabel(f), value: n }))} /> : <Empty>No failed lookups.</Empty>}
            </Card>
            <Card title="Safety signal" sub="Record views where the patient has an allergy on file">
              <p className="text-[28px] font-semibold">{d.views ? `${pct(d.viewed_with_allergies, d.views)}%` : "–"}</p>
              <p className="mt-1 text-[13px] text-muted">{k(d.viewed_with_allergies)} of {k(d.views)} views showed an allergy banner, the moment DTM is most useful at the point of care.</p>
            </Card>
          </div>
        </div>
      )}
    </Shell>
  );
}
