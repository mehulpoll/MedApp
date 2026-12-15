"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, FlaskConical } from "lucide-react";
import { CONSENT_VERSION, PATIENT_CONSENTS, PILOT_NOTICE, supabase, track } from "@dtm/shared";
import { Screen, Button, ErrorNote, cx } from "@/components/ui";
import { useGate, useSession } from "@/lib/session";

export default function ConsentPage() {
  const ok = useGate("consent");
  const { session, refresh, signOut } = useSession();
  const router = useRouter();
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const requiredOk = PATIENT_CONSENTS.filter((c) => c.required).every((c) => checked[c.kind]);

  async function submit() {
    if (!session || !requiredOk) return;
    setBusy(true); setErr("");
    const rows = PATIENT_CONSENTS.map((c) => ({ user_id: session.user.id, kind: c.kind, version: CONSENT_VERSION, accepted: !!checked[c.kind] }));
    const { error } = await supabase().from("consents").insert(rows);
    if (error) { setBusy(false); setErr("Couldn't save your choices. Check your connection and try again."); return; }
    await track("patient", "consent_submitted", { analytics: !!checked.research_analytics });
    await refresh();
    router.replace("/signup");
  }

  if (!ok) return null;
  return (
    <Screen>
      <div className="pt-10">
        <h1 className="text-[28px] font-semibold leading-9">Before you start</h1>
        <p className="mt-2 text-muted">Please read and choose what you agree to.</p>
        <div className="mt-5 flex gap-3 rounded-2xl bg-amber-soft p-4 text-amber">
          <FlaskConical className="mt-0.5 size-5 shrink-0" />
          <p className="text-sm font-semibold">{PILOT_NOTICE}</p>
        </div>
        <div className="mt-4 space-y-3">
          {PATIENT_CONSENTS.map((c) => {
            const on = !!checked[c.kind];
            return (
              <button key={c.kind} onClick={() => setChecked((s) => ({ ...s, [c.kind]: !on }))} aria-pressed={on}
                className={cx("flex w-full gap-3 rounded-2xl border bg-surface p-4 text-left transition", on ? "border-primary" : "border-line")}>
                <span className={cx("mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg border-2", on ? "border-primary bg-primary text-white" : "border-line")}>
                  {on && <Check className="size-4" strokeWidth={3} />}
                </span>
                <span>
                  <span className="block font-semibold">{c.title}{c.required && <span className="text-sos"> *</span>}</span>
                  <span className="mt-1 block text-sm text-muted">{c.body}</span>
                </span>
              </button>
            );
          })}
        </div>
        {err && <div className="mt-4"><ErrorNote>{err}</ErrorNote></div>}
        <div className="mt-6 space-y-3">
          <Button disabled={!requiredOk || busy} onClick={submit}>{busy ? "Saving…" : "Agree & continue"}</Button>
          <p className="text-center text-xs text-muted">* Required to use DTM. You can change the optional choice later in Permissions.</p>
          <button onClick={signOut} className="w-full py-2 text-sm font-semibold text-muted">Not now, sign out</button>
        </div>
      </div>
    </Screen>
  );
}
