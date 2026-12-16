"use client";

import { useState } from "react";
import Link from "next/link";
import { Nfc, Search } from "lucide-react";
import { Screen, Input, ErrorNote, Spinner } from "@/components/ui";
import { AppBar } from "@/components/Header";
import { PatientRow } from "@/components/PatientRow";
import { useScan } from "@/components/Scan";
import { useSession, useScreen } from "@/lib/session";
import { useQuery, greeting } from "@/lib/data";
import { myPatients } from "@/lib/patients";

const DEMO_TAGS = [["Demo 1", "DTM-4421-7783"], ["Demo 2", "DTM-4421-8001"], ["Demo 3", "DTM-4421-8002"]];

export default function HomePage() {
  useScreen("home");
  const { doctor } = useSession();
  const { open, lookup } = useScan();
  const [tag, setTag] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const q = useQuery(async () => ({ data: await myPatients(doctor!.id), error: null }), [doctor?.id]);

  async function go(t: string) {
    setBusy(true); setErr("");
    const problem = await lookup(t, "typed");
    setBusy(false);
    if (problem) setErr(problem);
  }

  const name = doctor?.full_name.replace(/^Dr\.?\s*/i, "").split(" ")[0] ?? "";
  return (
    <Screen withTabs>
      <AppBar title="Home" />
      <p className="mt-2 text-muted">{greeting()},</p>
      <p className="text-[26px] font-bold">Dr. {name}</p>

      <section className="relative mt-4 overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-[#0a5f5c] p-6 text-white shadow-[0_12px_28px_rgb(14_124_120/0.35)]">
        <span className="absolute -right-10 -top-16 size-56 rounded-full bg-white/10" />
        <span className="absolute right-6 top-6 grid size-12 place-items-center rounded-2xl bg-white/15"><Nfc className="size-6" /></span>
        <p className="relative text-lg font-semibold">Scan a patient tag</p>
        <p className="relative mt-1 max-w-[240px] text-sm text-white/85">Hold the patient’s NFC card or sticker to the back of your phone to open their record.</p>
        <button onClick={open} className="relative mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white font-semibold text-primary">
          <Nfc className="size-5" /> Start scan
        </button>
      </section>

      <form onSubmit={(e) => { e.preventDefault(); go(tag); }} className="mt-4 flex gap-2">
        <Input value={tag} onChange={(e) => { setTag(e.target.value); setErr(""); }} placeholder="Type a tag ID" autoCapitalize="characters" aria-label="Tag ID" />
        <button type="submit" aria-label="Open patient" disabled={busy || !tag.trim()} className="grid size-13 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
          <Search className="size-5" />
        </button>
      </form>
      {err && <div className="mt-2"><ErrorNote>{err}</ErrorNote></div>}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px]">
        <span className="text-muted">Try a demo tag</span>
        {DEMO_TAGS.map(([l, t]) => (
          <button key={t} onClick={() => go(t)} className="rounded-full bg-primary-soft px-3 py-1 font-semibold text-primary">{l}</button>
        ))}
        <Link href="/help/nfc" className="ml-auto font-semibold text-primary">NFC help</Link>
      </div>

      <div className="mt-6 flex items-center justify-between">
        <p className="font-semibold">Recently viewed</p>
        <Link href="/patients" className="text-sm font-semibold text-primary">See all</Link>
      </div>
      <div className="mt-3 divide-y divide-line overflow-hidden rounded-2xl bg-surface shadow-[0_1px_3px_rgb(15_27_36/0.06)]">
        {q.loading && <Spinner />}
        {!q.loading && !q.data?.length && <p className="p-4 text-sm text-muted">Patients you open appear here while you have access.</p>}
        {q.data?.slice(0, 3).map((s) => <PatientRow key={s.patient.id} s={s} />)}
      </div>
    </Screen>
  );
}
