"use client";

import { Shell, DashState } from "@/components/Shell";
import { Card, Kpi, Empty, Insight, pct } from "@/components/ui";
import { ChartCard, BarList, Columns, Split, SLOT, TEAL } from "@/components/charts";
import { useDash, downloadCsv } from "@/lib/dashboard";

const order = (o: Record<string, number>, keys: string[]) => keys.filter((x) => x in o).map((x) => [x, o[x]] as const);

export default function Trust() {
  const { data, k, days } = useDash();
  const t = data?.trust;
  const periods = t ? order(t.periods, ["3", "7", "10", "30", "other"]) : [];
  const defaults = t ? order(t.default_days, ["3", "7", "10", "30"]) : [];
  const revokeT = t ? order(t.time_to_revoke, ["<1h", "1-24h", "1-3d", "3-7d", ">7d"]) : [];
  const reasons = t ? Object.entries(t.revoke_reasons).sort((a, b) => b[1] - a[1]) : [];
  const label = (d: string) => (d === "other" ? "Custom" : `${d} days`);
  const exp = t && (() => downloadCsv("trust", [["measure", "bucket", "count"],
    ...periods.map(([p, n]) => ["access period chosen", p, n]), ...defaults.map(([p, n]) => ["default setting", p, n]),
    ...revokeT.map(([p, n]) => ["time to revoke", p, n]), ...reasons.map(([p, n]) => ["revoke reason", p, n])]));
  return (
    <Shell title="Trust & privacy" sub={`How patients control doctor access · last ${days} days`} onExport={exp || undefined}>
      <DashState />
      {t && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <Kpi label="Doctor access grants" value={k(t.grants)} note="tag opened by a doctor" />
            <Kpi label="Kept the default period" value={`${pct(t.kept_default, t.grants)}%`} note={`${k(t.kept_default)} grants`} />
            <Kpi label="Revoked early" value={`${pct(t.revoked, t.grants)}%`} note={`${k(t.revoked)} grants`} goodWhenUp={false} />
            <Kpi label="Emergency info on" value={`${pct(t.emergency_on, t.profiles)}%`} note={`of ${k(t.profiles)} profiles`} />
          </div>
          <div className="grid gap-5 xl:grid-cols-2">
            <ChartCard title="Access period per grant" sub="Length left in place after a doctor opened the record" table={{ head: ["Period", "Grants"], rows: periods.map(([p, n]) => [label(p), n]) }}>
              {t.grants ? <Columns height={200} series={[{ name: "Grants", color: TEAL }]} data={periods.map(([p, n]) => ({ label: label(p), values: [n] }))} /> : <Empty>No grants yet.</Empty>}
            </ChartCard>
            <ChartCard title="Default period in settings" sub="What patients set for future doctors" table={{ head: ["Default", "Profiles"], rows: defaults.map(([p, n]) => [label(p), n]) }}>
              {defaults.length ? <BarList format={k} total={defaults.reduce((s, [, n]) => s + n, 0)} rows={defaults.map(([p, n]) => ({ label: label(p), value: n }))} /> : <Empty>No profiles yet.</Empty>}
            </ChartCard>
            <ChartCard title="Time until a patient revokes" sub="Only grants that were revoked" table={{ head: ["Time", "Grants"], rows: revokeT.map(([p, n]) => [p, n]) }}>
              {t.revoked ? <Columns height={200} series={[{ name: "Revoked", color: TEAL }]} data={revokeT.map(([p, n]) => ({ label: p, values: [n] }))} /> : <Empty>No one has revoked access yet.</Empty>}
            </ChartCard>
            <ChartCard title="Why patients revoke" sub="Optional reason picked when revoking" table={{ head: ["Reason", "Count"], rows: reasons.map(([p, n]) => [p, n]) }}>
              {reasons.length ? <BarList format={k} total={reasons.reduce((s, [, n]) => s + n, 0)} rows={reasons.map(([p, n]) => ({ label: p, value: n }))} /> : <Empty>No reasons given yet.</Empty>}
            </ChartCard>
          </div>
          <div className="grid gap-5 xl:grid-cols-2">
            <Card title="Research analytics opt-in" sub="Consent given at sign-up (can be changed in the app)">
              <div className="space-y-5">
                <div><p className="mb-2 text-[13px] font-semibold">Patients · {k(t.analytics_optin.patient_n)}</p><Split parts={[{ name: "Opted in", value: t.analytics_optin.patient_yes, color: SLOT[0] }, { name: "Opted out", value: t.analytics_optin.patient_n - t.analytics_optin.patient_yes, color: SLOT[1] }]} /></div>
                <div><p className="mb-2 text-[13px] font-semibold">Doctors · {k(t.analytics_optin.doctor_n)}</p><Split parts={[{ name: "Opted in", value: t.analytics_optin.doctor_yes, color: SLOT[0] }, { name: "Opted out", value: t.analytics_optin.doctor_n - t.analytics_optin.doctor_yes, color: SLOT[1] }]} /></div>
              </div>
            </Card>
            <Card title="Reading this page">
              <div className="space-y-2.5">
                <Insight tone="info">Only users who opted in to research analytics appear in screen-level numbers. Grants, revokes and settings are counted for everyone, as totals.</Insight>
                <Insight tone="info">Groups smaller than 5 show as “&lt;5” so no single person can be picked out.</Insight>
                {t.grants > 0 && pct(t.revoked, t.grants) > 25 && <Insight tone="warn">Over a quarter of grants are revoked early. Check the reasons: patients may want shorter default access.</Insight>}
              </div>
            </Card>
          </div>
        </div>
      )}
    </Shell>
  );
}
