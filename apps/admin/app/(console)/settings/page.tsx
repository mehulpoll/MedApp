"use client";

import { useState } from "react";
import { supabase } from "@dtm/shared";
import { Shell } from "@/components/Shell";
import { Button, Card } from "@/components/ui";
import { useSession } from "@/lib/session";

export default function Settings() {
  const { session } = useSession();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 10) return setMsg({ ok: false, text: "Use at least 10 characters." });
    if (pw !== pw2) return setMsg({ ok: false, text: "The two passwords don't match." });
    setBusy(true);
    const { error } = await supabase().auth.updateUser({ password: pw });
    setBusy(false);
    setMsg(error ? { ok: false, text: "Couldn't change the password." } : { ok: true, text: "Password changed." });
    if (!error) { setPw(""); setPw2(""); }
  }
  const input = "mt-1.5 h-10 w-full rounded-xl border border-line px-3 text-sm outline-none focus:border-primary";
  return (
    <Shell title="Settings">
      <div className="max-w-md space-y-5">
        <Card title="Account"><p className="text-[13px]">Signed in as <b>{session?.user.email}</b></p></Card>
        <Card title="Change password">
          <form onSubmit={save}>
            <label className="block text-[13px] font-semibold" htmlFor="pw">New password</label>
            <input id="pw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className={input} />
            <label className="mt-4 block text-[13px] font-semibold" htmlFor="pw2">Repeat it</label>
            <input id="pw2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} className={input} />
            {msg && <p className={`mt-3 text-[13px] ${msg.ok ? "text-green" : "text-sos"}`} role="status">{msg.text}</p>}
            <Button className="mt-5" disabled={busy}>{busy ? "Saving…" : "Change password"}</Button>
          </form>
        </Card>
      </div>
    </Shell>
  );
}
