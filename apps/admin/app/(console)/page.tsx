"use client";

import { useState } from "react";
import { Shell, DashState } from "@/components/Shell";
import { Kpi, Card, Insight, Empty, fmt, pct, cx } from "@/components/ui";
import { ChartCard, LineChart, BarList, Split, SLOT, dayLabel } from "@/components/charts";
import { useDash, delta, downloadCsv, screenLabel } from "@/lib/dashboard";

export default function Overview() {
  const { data, k, days } = useDash();
  const [who, setWho] = useState<"patients" | "doctors">("patients");
  const o = data?.overview;
  return (
    <Shell title="Overview" sub={`Last ${days} days · India time`} onExport={o ? (() => downloadCsv("overview-daily", [["day", "active patients", "active doctors"], ...o.daily.map((d) => [d.day, d.patients, d.doctors])])) : undefined}>
      <DashState />
      {o && data && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <Kpi label="Active users" value={fmt(o.active_users)} delta={delta(o.active_users, o.active_users_prev)} note="vs previous period" />
            <Kpi label="New sign-ups" value={fmt(o.signups_patients + o.signups_doctors)} delta={delta(o.signups_patients + o.signups_doctors, o.signups_prev)} note={`${fmt(o.signups_patients)} patients · ${fmt(o.signups_doctors)} doctors`} />
            <Kpi label="Tag scans by doctors" value={fmt(o.scans)} delta={delta(o.scans, o.scans_prev)} note={`${fmt(o.active_doctors)} doctors scanning`} />
            <Kpi label="Patients sharing with a doctor" value={`${pct(o.patients_sharing, o.patients_total)}%`} note={`${k(o.patients_sharing)} of ${fmt(o.patients_total)} accounts`} />
          </div>

          <div className="grid gap-5 xl:grid-cols-3">
            <ChartCard className="xl:col-span-2" title="Daily active users" sub="Signed-in users who opened at least one screen"
              table={{ head: ["Day", "Patients", "Doctors"], rows: o.daily.map((d) => [dayLabel(d.day), d.patients, d.doctors]) }}
              action={
                <div className="flex rounded-lg border border-line p-0.5 text-xs font-semibold" role="group" aria-label="Show">
                  {(["patients", "doctors"] as const).map((w) => <button key={w} aria-pressed={who === w} onClick={() => setWho(w)} className={cx("h-7 rounded-md px-2.5 capitalize", who === w ? "bg-primary-soft text-primary" : "text-muted")}>{w}</button>)}
                </div>
              }>
              {o.daily.some((d) => d[who] > 0)
                ? <LineChart name={`active ${who}`} data={o.daily.map((d) => ({ label: dayLabel(d.day), value: d[who] }))} />
                : <Empty>No activity yet in this period. Numbers appear once pilot users open the app.</Empty>}
            </ChartCard>

            <div className="space-y-5">
              <Card title="Patient activation" sub="Of all patient accounts">
                <BarList total={Math.max(1, o.patients_total)} format={k} rows={[
                  { label: "Created a Medical ID", value: o.patients_with_profile },
                  { label: "Active this period", value: o.patients_active },
                  { label: "Shared with a doctor", value: o.patients_sharing },
                ]} />
              </Card>
              <Card title="How doctors open records" sub="Tag scans this period">
                {o.scans ? <Split parts={[{ name: "Tapped NFC tag", value: o.scan_methods.nfc, color: SLOT[0] }, { name: "Typed the ID", value: o.scan_methods.typed, color: SLOT[1] }]} /> : <Empty>No scans yet.</Empty>}
              </Card>
            </div>
          </div>

          <div className="grid gap-5 xl:grid-cols-3">
            <ChartCard className="xl:col-span-2" title="Most-used patient screens" sub="Unique users who opened each screen"
              table={{ head: ["Screen", "Users"], rows: o.features.map((f) => [screenLabel(f.screen), f.users]) }}>
              {o.features.length ? <BarList format={k} rows={[...o.features].sort((a, b) => b.users - a.users).slice(0, 8).map((f) => ({ label: screenLabel(f.screen), value: f.users }))} /> : <Empty>No screen views yet.</Empty>}
            </ChartCard>
            <Card title="What stands out">
              <div className="space-y-2.5"><Insights /></div>
            </Card>
          </div>
        </div>
      )}
    </Shell>
  );
}

function Insights() {
  const { data } = useDash();
  if (!data) return null;
  const o = data.overview, f = data.funnels, t = data.trust;
  const out: { tone: "good" | "warn" | "bad" | "info"; text: string }[] = [];
  const au = delta(o.active_users, o.active_users_prev);
  if (au !== null) out.push({ tone: au >= 0 ? "good" : "warn", text: `Active users ${au >= 0 ? "up" : "down"} ${Math.abs(au)}% on the previous ${data.days} days.` });
  // Biggest drop in the patient funnel
  let worst = { step: "", conv: 101 };
  f.patient.forEach((s, i) => { if (i && f.patient[i - 1].n > 0) { const c = Math.round((s.n / f.patient[i - 1].n) * 100); if (c < worst.conv) worst = { step: s.step, conv: c }; } });
  if (worst.step) out.push({ tone: worst.conv < 60 ? "bad" : "info", text: `Biggest patient drop-off: only ${worst.conv}% reach “${worst.step}” from the step before.` });
  if (o.scans) out.push({ tone: "info", text: `${pct(o.scan_methods.nfc, o.scans)}% of record opens used an NFC tap; the rest typed the ID.` });
  if (t.grants) out.push({ tone: "good", text: `${pct(t.kept_default, t.grants)}% of patients keep the default ${10}-day access; ${pct(t.revoked, t.grants)}% revoke early.` });
  if (!out.length) out.push({ tone: "info", text: "Not enough activity yet. Insights appear once pilot users start using the apps." });
  return <>{out.map((i) => <Insight key={i.text} tone={i.tone}>{i.text}</Insight>)}</>;
}
