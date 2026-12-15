"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy, UserPlus } from "lucide-react";
import { supabase } from "@dtm/shared";
import { Shell } from "@/components/Shell";
import { Badge, Button, Card, Empty, cx } from "@/components/ui";
import { downloadCsv } from "@/lib/dashboard";

interface Row { id: string; role: "patient" | "doctor" | "admin"; phone: string | null; email: string | null; is_demo: boolean; joined: string; consented: boolean; has_profile: boolean; family: number; last_sign_in: string | null }
const date = (s: string | null) => (s ? new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Never");
const PATIENT_URL = process.env.NEXT_PUBLIC_PATIENT_APP_URL || "the DTM patient app";

export default function Users() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [filter, setFilter] = useState<"all" | "patient" | "doctor" | "admin">("all");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [invite, setInvite] = useState<{ phone: string; code: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase().rpc("admin_pilot_users", { p_include_demo: true });
    setRows((data as Row[]) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setInvite(null); setCopied(false);
    const digits = phone.replace(/\D/g, "").slice(-10);
    if (digits.length !== 10) { setErr("Enter a 10-digit mobile number."); return; }
    setBusy(true);
    const { data, error } = await supabase().rpc("admin_invite_patient", { p_phone: digits });
    setBusy(false);
    if (error) { setErr(error.message.includes("exists") ? "That number already has an account." : "Couldn't create the invite."); return; }
    setInvite(data as { phone: string; code: string }); setPhone(""); load();
  }
  const message = invite && `You're invited to try DTM, your medical ID. Open ${PATIENT_URL} on your phone and sign in with ${invite.phone} and code ${invite.code}. Please only enter made-up (dummy) health details during the pilot.`;

  const list = (rows ?? []).filter((r) => filter === "all" || r.role === filter);
  return (
    <Shell title="Pilot users" sub="Invite patients and see who has signed in"
      onExport={rows ? () => downloadCsv("pilot-users", [["role", "phone", "email", "demo", "joined", "consented", "medical id", "family", "last sign-in"], ...rows.map((r) => [r.role, r.phone ?? "", r.email ?? "", r.is_demo ? "yes" : "no", r.joined, r.consented ? "yes" : "no", r.has_profile ? "yes" : "no", r.family, r.last_sign_in ?? ""])]) : undefined}>
      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <Card title="Accounts" action={
          <div className="flex rounded-lg border border-line p-0.5 text-xs font-semibold" role="group" aria-label="Filter">
            {(["all", "patient", "doctor", "admin"] as const).map((f) => <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)} className={cx("h-7 rounded-md px-2.5 capitalize", filter === f ? "bg-primary-soft text-primary" : "text-muted")}>{f === "all" ? "All" : `${f}s`}</button>)}
          </div>
        }>
          {!rows ? <p className="text-sm text-muted">Loading…</p> : !list.length ? <Empty>No accounts yet.</Empty> : (
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="text-left text-muted"><tr>{["Account", "Role", "Joined", "Consent", "Medical ID", "Family", "Last sign-in"].map((h) => <th key={h} className="pb-2 pr-3 font-semibold">{h}</th>)}</tr></thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id} className="border-t border-line">
                      <td className="py-2.5 pr-3 font-semibold">{r.phone ? `+91 ${r.phone.slice(-10, -5)} ${r.phone.slice(-5)}` : r.email}{r.is_demo && <span className="ml-2"><Badge>Demo</Badge></span>}</td>
                      <td className="pr-3 capitalize">{r.role}</td>
                      <td className="pr-3">{date(r.joined)}</td>
                      <td className="pr-3">{r.consented ? <Badge tone="green">Given</Badge> : <Badge tone="amber">Not yet</Badge>}</td>
                      <td className="pr-3">{r.role === "patient" ? (r.has_profile ? "Yes" : "No") : "–"}</td>
                      <td className="pr-3 tabular-nums">{r.role === "patient" ? r.family : "–"}</td>
                      <td className="pr-3">{date(r.last_sign_in)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="space-y-5">
          <Card title="Invite a patient" sub="Creates the account and a 6-digit sign-in code. No SMS is sent: share the message yourself.">
            <form onSubmit={add} className="flex gap-2">
              <div className="flex h-9 flex-1 items-center rounded-xl border border-line px-3 focus-within:border-primary">
                <span className="mr-2 text-sm text-muted">+91</span>
                <input aria-label="Mobile number" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98765 43210" className="w-full bg-transparent text-sm outline-none" />
              </div>
              <Button disabled={busy}><UserPlus className="size-4" aria-hidden />{busy ? "Adding…" : "Invite"}</Button>
            </form>
            {err && <p className="mt-2 text-[13px] text-sos" role="alert">{err}</p>}
            {invite && message && (
              <div className="mt-4 rounded-xl bg-primary-soft p-4">
                <p className="text-xs text-muted">Sign-in code for {invite.phone}</p>
                <p className="mt-0.5 font-mono text-2xl font-semibold tracking-[0.2em] text-primary" data-testid="invite-code">{invite.code}</p>
                <p className="mt-3 text-[13px] leading-5">{message}</p>
                <Button variant="outline" className="mt-3" onClick={() => { navigator.clipboard?.writeText(message); setCopied(true); }}><Copy className="size-4" aria-hidden />{copied ? "Copied" : "Copy message"}</Button>
                <p className="mt-2 text-xs text-muted">The code isn't shown again. If it's lost, invite the number again after deleting the account in Supabase.</p>
              </div>
            )}
          </Card>
          <Card title="Doctors">
            <p className="text-[13px] leading-5 text-muted">Doctors sign up themselves in the doctor app with their email, then appear under Doctor verification for approval.</p>
          </Card>
        </div>
      </div>
    </Shell>
  );
}
