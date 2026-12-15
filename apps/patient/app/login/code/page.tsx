"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { phoneToLogin, supabase, track } from "@dtm/shared";
import { Screen, TopBar, Button, ErrorNote, cx } from "@/components/ui";
import { useGate } from "@/lib/session";

export default function CodePage() {
  const ok = useGate("auth");
  const router = useRouter();
  const [phone, setPhone] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const p = sessionStorage.getItem("dtm.loginPhone");
    if (!p) router.replace("/login"); else setPhone(p);
  }, [router]);

  async function verify(value = code) {
    if (!phone || value.length !== 6) return;
    setBusy(true); setErr("");
    const { error } = await supabase().auth.signInWithPassword({ email: phoneToLogin(phone), password: value });
    setBusy(false);
    if (error) {
      setErr("That code doesn't match this number. Check your pilot invite and try again.");
      setCode("");
      input.current?.focus();
      return;
    }
    sessionStorage.removeItem("dtm.loginPhone");
    track("patient", "login_success");
    router.replace("/");
  }

  if (!ok || !phone) return null;
  return (
    <Screen>
      <TopBar title="" back="/login" />
      <div className="pt-6">
        <h1 className="text-[28px] font-semibold leading-9">Enter your access code</h1>
        <p className="mt-2 text-muted">
          For +91 {phone.slice(0, 5)} {phone.slice(5)} · <button className="font-semibold text-primary" onClick={() => router.replace("/login")}>Edit</button>
        </p>
        <div className="relative mt-8" onClick={() => input.current?.focus()}>
          <input ref={input} autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} aria-label="6-digit code"
            onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 6); setCode(v); setErr(""); if (v.length === 6) verify(v); }}
            className="absolute inset-0 opacity-0" />
          <div className="grid grid-cols-6 gap-2.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className={cx("grid h-14 place-items-center rounded-2xl border bg-surface text-xl font-semibold",
                i === code.length ? "border-primary ring-2 ring-primary/15" : "border-line")}>
                {code[i] ?? ""}
              </div>
            ))}
          </div>
        </div>
        {err && <div className="mt-4"><ErrorNote>{err}</ErrorNote></div>}
        <p className="mt-4 text-[13px] text-muted">The code is in the message the DTM team sent you when you joined the pilot.</p>
        <div className="mt-10">
          <Button disabled={code.length !== 6 || busy} onClick={() => verify()}>{busy ? "Checking…" : "Verify & continue"}</Button>
        </div>
      </div>
    </Screen>
  );
}
