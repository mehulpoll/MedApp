"use client";

import { useState } from "react";
import { ShieldCheck, Siren, BarChart3, Stethoscope, Clock } from "lucide-react";
import { supabase, track, CONSENT_VERSION, DEFAULT_ACCESS_DAYS } from "@dtm/shared";
import { Screen, TopBar, Card, SectionLabel, Toggle, IconTile, Pill, Button, Spinner, ErrorNote, cx, formatDate } from "@/components/ui";
import { useSession, useScreen } from "@/lib/session";
import { useQuery } from "@/lib/data";

const PERIODS = [3, 7, 10, 30];
const REASONS = ["Visit is over", "I don't know this doctor", "Shared by mistake", "Other"];

interface GrantRow {
  id: string; granted_at: string; expires_at: string; revoked_at: string | null; revoke_reason: string | null; created_via: string;
  doctors: { full_name: string; specialization: string | null; hospital: string | null } | null;
}

export default function PermissionsPage() {
  useScreen("permissions");
  const { active, analytics, session, refresh } = useSession();
  const [err, setErr] = useState("");
  const [revoking, setRevoking] = useState<string | null>(null);
  const pid = active?.id;

  const q = useQuery(async () => {
    const r = await supabase().from("access_grants")
      .select("id, granted_at, expires_at, revoked_at, revoke_reason, created_via, doctors(full_name, specialization, hospital)")
      .eq("patient_id", pid!).order("granted_at", { ascending: false });
    return { data: (r.data ?? []) as unknown as GrantRow[], error: r.error };
  }, [pid]);

  if (!active) return <Spinner />;
  const now = Date.now();
  const live = (q.data ?? []).filter((g) => !g.revoked_at && new Date(g.expires_at).getTime() > now);
  const past = (q.data ?? []).filter((g) => !live.includes(g));

  async function updatePatient(patch: Record<string, unknown>) {
    const { error } = await supabase().from("patients").update(patch).eq("id", active!.id);
    if (error) { setErr("Couldn't save. Try again."); return false; }
    await refresh(); return true;
  }

  async function setEmergency(on: boolean) {
    if (await updatePatient({ emergency_access: on })) track("patient", "emergency_access_toggled", { on });
  }
  async function setDefault(days: number) {
    if (await updatePatient({ default_access_days: days })) track("patient", "default_access_changed", { days });
  }
  async function setAnalytics(on: boolean) {
    // Log the opt-out while still opted in, so the choice itself is counted.
    if (!on) await track("patient", "analytics_toggled", { on });
    const { error } = await supabase().from("consents").insert({ user_id: session!.user.id, kind: "research_analytics", version: CONSENT_VERSION, accepted: on });
    if (error) { setErr("Couldn't save. Try again."); return; }
    await refresh();
    if (on) track("patient", "analytics_toggled", { on });
  }
  async function setPeriod(g: GrantRow, days: number) {
    setErr("");
    const { error } = await supabase().rpc("set_grant_period", { p_grant: g.id, p_days: days });
    if (error) { setErr("Couldn't change the period."); return; }
    track("patient", "grant_period_changed", { days }); q.reload();
  }
  async function revoke(g: GrantRow, reason: string) {
    setErr("");
    const { error } = await supabase().rpc("revoke_grant", { p_grant: g.id, p_reason: reason });
    if (error) { setErr("Couldn't revoke access."); return; }
    track("patient", "grant_revoked", { reason, days_left: Math.ceil((new Date(g.expires_at).getTime() - now) / 864e5) });
    setRevoking(null); q.reload();
  }

  const periodOf = (g: GrantRow) => Math.round((new Date(g.expires_at).getTime() - new Date(g.granted_at).getTime()) / 864e5);
  const daysLeft = (g: GrantRow) => Math.max(0, Math.ceil((new Date(g.expires_at).getTime() - now) / 864e5));

  return (
    <Screen withTabs>
      <TopBar title="Permissions" back="/profile" />
      <p className="mb-2 text-[13px] text-muted">For {active.full_name}</p>
      {err && <ErrorNote>{err}</ErrorNote>}

      <SectionLabel>Doctors with access</SectionLabel>
      {q.loading && <Spinner />}
      {!q.loading && live.length === 0 && (
        <Card className="text-sm text-muted">No doctor can see these records right now. When a doctor opens your tag ID, they get access for your default period below.</Card>
      )}
      <div className="space-y-3">
        {live.map((g) => (
          <Card key={g.id} className="space-y-3">
            <div className="flex items-center gap-3">
              <IconTile icon={Stethoscope} tone="green" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{g.doctors?.full_name ?? "Doctor"}</p>
                <p className="truncate text-[13px] text-muted">{[g.doctors?.specialization, g.doctors?.hospital].filter(Boolean).join(" · ")}</p>
              </div>
              <Pill tone="green">{daysLeft(g)}d left</Pill>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-semibold text-muted">Access period</p>
              <div className="grid grid-cols-4 gap-1 rounded-xl bg-bg p-1">
                {PERIODS.map((d) => (
                  <button key={d} onClick={() => setPeriod(g, d)}
                    className={cx("rounded-lg py-2 text-sm font-semibold", periodOf(g) === d ? "bg-surface text-primary shadow-sm" : "text-muted")}>{d} days</button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-muted">Opened {formatDate(g.granted_at)} · ends {formatDate(g.expires_at)}</p>
            </div>
            {revoking === g.id ? (
              <div className="space-y-2">
                <p className="text-sm font-semibold">Why are you removing access?</p>
                <div className="flex flex-wrap gap-2">
                  {REASONS.map((r) => <button key={r} onClick={() => revoke(g, r)} className="rounded-full border border-line px-3 py-1.5 text-sm">{r}</button>)}
                </div>
                <button onClick={() => setRevoking(null)} className="text-sm text-muted">Cancel</button>
              </div>
            ) : (
              <Button variant="danger" className="w-full" onClick={() => setRevoking(g.id)}>Revoke access</Button>
            )}
          </Card>
        ))}
      </div>

      <SectionLabel>Default access period</SectionLabel>
      <Card className="space-y-2">
        <div className="flex items-center gap-3">
          <IconTile icon={Clock} size={36} />
          <p className="flex-1 text-sm">How long a doctor can see records after opening your tag</p>
        </div>
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-bg p-1">
          {PERIODS.map((d) => (
            <button key={d} onClick={() => setDefault(d)}
              className={cx("rounded-lg py-2 text-sm font-semibold", (active.default_access_days ?? DEFAULT_ACCESS_DAYS) === d ? "bg-surface text-primary shadow-sm" : "text-muted")}>{d} days</button>
          ))}
        </div>
      </Card>

      <SectionLabel>Privacy settings</SectionLabel>
      <div className="divide-y divide-line rounded-2xl bg-surface shadow-[0_1px_3px_rgb(15_23_42/0.06)]">
        <Row icon={Siren} title="Emergency access" body="Any verified doctor can see your Medical ID (allergies, blood group, conditions) in an emergency."
          on={active.emergency_access} onChange={setEmergency} />
        <Row icon={BarChart3} title="Help improve the pilot" body="Share anonymous usage (screens opened, buttons tapped). Never your medical details."
          on={analytics} onChange={setAnalytics} />
        <Row icon={ShieldCheck} title="Admins can't read your records" body="The DTM team sees only counts and anonymous usage." />
      </div>

      {past.length > 0 && (
        <>
          <SectionLabel>Past access</SectionLabel>
          <div className="space-y-2">
            {past.map((g) => (
              <div key={g.id} className="flex items-center justify-between rounded-xl bg-surface px-4 py-3 text-sm">
                <span><span className="font-semibold">{g.doctors?.full_name ?? "Doctor"}</span><span className="text-muted"> · {formatDate(g.granted_at)}</span></span>
                <Pill tone="neutral">{g.revoked_at ? "Revoked" : "Expired"}</Pill>
              </div>
            ))}
          </div>
        </>
      )}
    </Screen>
  );
}

function Row({ icon, title, body, on, onChange }: { icon: typeof Siren; title: string; body: string; on?: boolean; onChange?: (v: boolean) => void }) {
  return (
    <div className="flex items-start gap-3 p-4">
      <IconTile icon={icon} size={36} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="text-[13px] text-muted">{body}</p>
      </div>
      {onChange && <Toggle on={!!on} onChange={onChange} label={title} />}
    </div>
  );
}
