"use client";

import { useState } from "react";
import Link from "next/link";
import { ShieldCheck, Check } from "lucide-react";
import { supabase, track, CONSENT_VERSION, DOCTOR_CONSENTS, normalisePhone } from "@dtm/shared";
import { Screen, TopBar, Card, Button, Field, Input, Select, ErrorNote, Toggle, cx } from "@/components/ui";
import { DocPicker } from "@/components/DocPicker";
import { useGate, useSession } from "@/lib/session";
import { COUNCILS, DOC_KINDS, type DocKind } from "@/lib/constants";
import { checkDoc, uploadDoc } from "@/lib/docs";

type Files = Partial<Record<DocKind, File>>;

export default function SignupPage() {
  const ok = useGate("signup");
  const { session, refresh } = useSession();
  const [f, setF] = useState({ name: "", phone: "", email: "", password: "", reg: "", council: "", year: "", spec: "", hospital: "" });
  const [files, setFiles] = useState<Files>({});
  const [fileErr, setFileErr] = useState<Partial<Record<DocKind, string>>>({});
  const [declared, setDeclared] = useState(false);
  const [terms, setTerms] = useState(false);
  const [analytics, setAnalytics] = useState(true);
  const [busy, setBusy] = useState<string>("");
  const [err, setErr] = useState("");
  const [checkEmail, setCheckEmail] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  const needAccount = !session;
  const year = Number(f.year);
  const missing = [
    !f.name.trim() && "full name",
    normalisePhone(f.phone).length !== 10 && "10-digit mobile number",
    needAccount && !/^\S+@\S+\.\S+$/.test(f.email) && "email",
    needAccount && f.password.length < 8 && "password (8+ characters)",
    !f.reg.trim() && "registration number",
    !f.council && "medical council",
    (!year || year < 1950 || year > new Date().getFullYear()) && "year registered",
    ...DOC_KINDS.filter((d) => d.required && !files[d.kind]).map((d) => d.label.toLowerCase()),
    !declared && "the licence declaration",
    !terms && "the pilot terms",
  ].filter(Boolean) as string[];

  function pick(kind: DocKind) {
    return (file: File | null) => {
      const problem = file ? checkDoc(file) : null;
      setFileErr((s) => ({ ...s, [kind]: problem ?? undefined }));
      setFiles((s) => ({ ...s, [kind]: problem ? undefined : file ?? undefined }));
    };
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (missing.length) { setErr(`Still needed: ${missing.join(", ")}.`); return; }
    setErr("");
    const sb = supabase();
    try {
      let uid = session?.user.id;
      let email = session?.user.email ?? f.email.trim().toLowerCase();
      if (needAccount) {
        setBusy("Creating your account…");
        const { data, error } = await sb.auth.signUp({ email, password: f.password, options: { data: { role: "doctor", phone: normalisePhone(f.phone) } } });
        if (error) throw new Error(error.message.includes("registered") ? "An account with this email already exists. Sign in instead." : "Couldn't create your account.");
        if (!data.session) { setCheckEmail(true); setBusy(""); return; }
        uid = data.user!.id; email = data.user!.email!;
      }
      setBusy("Saving your details…");
      const ins = await sb.from("doctors").insert({
        id: uid, full_name: f.name.trim(), email, phone: normalisePhone(f.phone), reg_no: f.reg.trim().toUpperCase(),
        council: f.council, year_registered: year, specialization: f.spec.trim() || null, hospital: f.hospital.trim() || null,
      });
      if (ins.error) throw new Error("Couldn't save your details.");
      let n = 0;
      for (const d of DOC_KINDS) {
        const file = files[d.kind];
        if (!file) continue;
        setBusy(`Uploading documents (${++n}/${Object.keys(files).length})…`);
        await uploadDoc(uid!, d.kind, file);
      }
      await sb.from("consents").insert([
        { user_id: uid, kind: "terms", version: CONSENT_VERSION, accepted: true },
        { user_id: uid, kind: "doctor_declaration", version: CONSENT_VERSION, accepted: true },
        { user_id: uid, kind: "research_analytics", version: CONSENT_VERSION, accepted: analytics },
      ]);
      await track("doctor", "signup_submitted", { docs: n, optional_doc: !!files.other, specialization: !!f.spec.trim(), analytics });
      await refresh();
    } catch (e2) {
      setErr((e2 as Error).message); setBusy("");
    }
  }

  if (!ok) return null;
  if (checkEmail) return (
    <Screen>
      <div className="flex min-h-dvh flex-col justify-center gap-3 text-center">
        <h1 className="text-2xl font-semibold">Confirm your email</h1>
        <p className="text-muted">We sent a link to {f.email}. Open it, then sign in to finish uploading your documents.</p>
        <Link href="/login" className="font-semibold text-primary">Go to sign in</Link>
      </div>
    </Screen>
  );

  const terms0 = DOCTOR_CONSENTS.find((c) => c.kind === "terms")!;
  return (
    <Screen>
      <TopBar title="Create doctor account" back={session ? false : "/login"} />
      <form onSubmit={submit} className="space-y-4 pt-2">
        <Card className="flex gap-3 bg-primary-soft">
          <ShieldCheck className="mt-0.5 size-6 shrink-0 text-primary" />
          <div>
            <p className="font-semibold">Only verified doctors get access</p>
            <p className="text-sm text-muted">We check your licence against the medical register before you can scan patient tags. For the pilot you may use sample documents.</p>
          </div>
        </Card>

        <Card className="space-y-4 p-5">
          <p className="font-semibold">Personal details</p>
          <Field label="Full name (as on licence)"><Input value={f.name} onChange={set("name")} placeholder="Dr. Ananya Rao" autoComplete="name" /></Field>
          <Field label="Mobile number"><Input inputMode="tel" value={f.phone} onChange={set("phone")} placeholder="98765 43210" autoComplete="tel-national" /></Field>
          {needAccount ? (
            <>
              <Field label="Work email"><Input type="email" value={f.email} onChange={set("email")} placeholder="you@hospital.in" autoComplete="email" /></Field>
              <Field label="Create password" hint="At least 8 characters"><Input type="password" value={f.password} onChange={set("password")} autoComplete="new-password" /></Field>
            </>
          ) : <p className="text-sm text-muted">Signed in as {session?.user.email}</p>}
        </Card>

        <Card className="space-y-4 p-5">
          <p className="font-semibold">Professional details</p>
          <Field label="Medical registration number"><Input value={f.reg} onChange={set("reg")} placeholder="e.g. KMC-123456" /></Field>
          <div className="grid grid-cols-[1fr_120px] gap-3">
            <Field label="Medical council">
              <Select value={f.council} onChange={set("council")}>
                <option value="" disabled>Select</option>
                {COUNCILS.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="Year registered"><Input inputMode="numeric" value={f.year} onChange={set("year")} placeholder="2015" maxLength={4} /></Field>
          </div>
          <Field label="Specialisation" optional><Input value={f.spec} onChange={set("spec")} placeholder="e.g. Emergency medicine" /></Field>
          <Field label="Hospital / clinic" optional><Input value={f.hospital} onChange={set("hospital")} /></Field>
        </Card>

        <Card className="space-y-4 p-5">
          <div>
            <p className="font-semibold">Upload credentials</p>
            <p className="text-[13px] text-muted">PDF, JPG or PNG, up to 10 MB each. Make sure all text is readable.</p>
          </div>
          {DOC_KINDS.map((d) => <DocPicker key={d.kind} label={d.label} hint={d.hint} file={files[d.kind] ?? null} onPick={pick(d.kind)} error={fileErr[d.kind]} />)}
        </Card>

        <Card className="space-y-4 p-5">
          <Check2 on={declared} onChange={setDeclared}>I confirm these documents are genuine and that I am licensed to practise medicine in India.</Check2>
          <Check2 on={terms} onChange={setTerms}>{terms0.body}</Check2>
          <div className="flex items-start gap-3 rounded-xl bg-bg p-3">
            <p className="flex-1 text-sm"><span className="font-semibold">Help improve the pilot (optional).</span> <span className="text-muted">Anonymous usage only, never patient information.</span></p>
            <Toggle on={analytics} onChange={setAnalytics} label="Share anonymous usage" />
          </div>
          {err && <ErrorNote>{err}</ErrorNote>}
          <Button type="submit" disabled={!!busy}>{busy || "Submit for verification"}</Button>
          <p className="text-center text-[13px] text-muted">Verification usually takes 24–48 hours during the pilot.</p>
        </Card>
      </form>
    </Screen>
  );
}

function Check2({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-start gap-3 text-left text-sm">
      <span className={cx("mt-0.5 grid size-5.5 shrink-0 place-items-center rounded-md border-2", on ? "border-primary bg-primary text-white" : "border-line")}>
        {on && <Check className="size-3.5" strokeWidth={3} />}
      </span>
      <span>{children}</span>
    </button>
  );
}
