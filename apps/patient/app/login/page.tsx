"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { HeartPulse } from "lucide-react";
import { normalisePhone, track } from "@dtm/shared";
import { Screen, Button, ErrorNote } from "@/components/ui";
import { useGate } from "@/lib/session";

export default function LoginPage() {
  const ok = useGate("auth");
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [err, setErr] = useState("");
  const digits = normalisePhone(phone);

  function next(e: React.FormEvent) {
    e.preventDefault();
    if (digits.length !== 10) { setErr("Enter your 10-digit mobile number."); return; }
    sessionStorage.setItem("dtm.loginPhone", digits);
    track("patient", "login_phone_entered");
    router.push("/login/code");
  }

  if (!ok) return null;
  return (
    <Screen>
      <form onSubmit={next} className="flex min-h-dvh flex-col pt-14">
        <span className="grid size-16 place-items-center rounded-[18px] bg-primary text-white"><HeartPulse className="size-7" /></span>
        <h1 className="mt-6 text-[28px] font-semibold leading-9">Your health records, safe in one place</h1>
        <p className="mt-3 text-muted">Sign in with your mobile number and the 6-digit access code from your pilot invite.</p>
        <label className="mt-6 block">
          <span className="mb-2 block text-[13px] font-semibold">Mobile number</span>
          <span className="flex h-14 items-center gap-3 rounded-2xl border border-primary bg-surface px-4 focus-within:ring-2 focus-within:ring-primary/15">
            <span className="font-semibold">+91</span>
            <span className="h-6 w-px bg-line" />
            <input inputMode="numeric" autoComplete="tel-national" autoFocus value={phone} onChange={(e) => { setPhone(e.target.value); setErr(""); }}
              placeholder="98765 43210" className="h-full flex-1 bg-transparent text-base outline-none placeholder:text-muted" />
          </span>
        </label>
        {err && <div className="mt-3"><ErrorNote>{err}</ErrorNote></div>}
        <div className="mt-auto space-y-4 pb-6 pt-8">
          <Button type="submit">Continue</Button>
          <p className="text-center text-[13px] text-muted">
            Not in the pilot yet? Ask the DTM team for an invite.
          </p>
          <p className="text-center text-xs text-muted">
            Are you a doctor? <Link className="font-semibold text-primary" href={process.env.NEXT_PUBLIC_DOCTOR_APP_URL ?? "#"}>Open MedTag</Link>
          </p>
        </div>
      </form>
    </Screen>
  );
}
