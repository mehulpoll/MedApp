"use client";

import { useState } from "react";
import { Clock, AlertCircle, XCircle, FileText } from "lucide-react";
import { supabase, track } from "@dtm/shared";
import { Screen, Card, Button, ErrorNote, Spinner, formatDate } from "@/components/ui";
import { DocPicker } from "@/components/DocPicker";
import { useGate, useSession, useScreen } from "@/lib/session";
import { useQuery } from "@/lib/data";
import { checkDoc, uploadDoc } from "@/lib/docs";

export default function PendingPage() {
  const ok = useGate("pending");
  useScreen("verification_status");
  const { doctor, refresh, signOut } = useSession();
  const [extra, setExtra] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const docs = useQuery(async () => {
    const r = await supabase().from("doctor_documents").select("id, kind, file_name, uploaded_at").eq("doctor_id", doctor!.id).order("uploaded_at");
    return { data: r.data ?? [], error: r.error };
  }, [doctor?.id]);

  async function resubmit() {
    setBusy(true); setErr("");
    try {
      if (extra) await uploadDoc(doctor!.id, "other", extra);
      const { error } = await supabase().from("doctors").update({ status: "pending", submitted_at: new Date().toISOString() }).eq("id", doctor!.id);
      if (error) throw new Error("Couldn't resubmit. Try again.");
      track("doctor", "verification_resubmitted", { added_doc: !!extra });
      setExtra(null); await refresh(); docs.reload();
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }

  if (!ok || !doctor) return <Spinner />;
  const s = doctor.status;
  const head = s === "pending"
    ? { icon: Clock, tone: "text-amber bg-amber-soft", title: "We’re checking your licence", body: "The DTM team is verifying your registration with the medical council. You’ll be able to scan patient tags once you’re approved." }
    : s === "needs_info"
    ? { icon: AlertCircle, tone: "text-blue bg-blue-soft", title: "We need a little more", body: "Please read the note from our team, add what’s missing and resubmit." }
    : { icon: XCircle, tone: "text-sos bg-sos-soft", title: "We couldn’t verify this account", body: "If you think this is a mistake, contact the DTM team." };
  const Icon = head.icon;

  return (
    <Screen>
      <div className="space-y-4 pt-10">
        <Card className="space-y-3 p-6 text-center">
          <span className={`mx-auto grid size-16 place-items-center rounded-full ${head.tone}`}><Icon className="size-8" /></span>
          <h1 className="text-xl font-semibold">{head.title}</h1>
          <p className="text-sm text-muted">{head.body}</p>
          {doctor.review_note && <p className="rounded-xl bg-bg p-3 text-left text-sm"><span className="font-semibold">Note from DTM: </span>{doctor.review_note}</p>}
        </Card>

        <Card className="space-y-2">
          <p className="font-semibold">{doctor.full_name}</p>
          <p className="text-sm text-muted">{doctor.reg_no} · {doctor.council}</p>
          <p className="text-sm text-muted">Submitted {formatDate(doctor.submitted_at)}</p>
          <div className="space-y-1.5 pt-2">
            {docs.data?.map((d) => (
              <p key={d.id} className="flex items-center gap-2 text-sm"><FileText className="size-4 text-primary" /><span className="truncate">{d.file_name}</span></p>
            ))}
          </div>
        </Card>

        {s === "needs_info" && (
          <Card className="space-y-3">
            <DocPicker label="Add a document" hint="PDF, JPG or PNG up to 10 MB" file={extra}
              onPick={(f) => { const p = f ? checkDoc(f) : null; setErr(p ?? ""); setExtra(p ? null : f); }} />
            {err && <ErrorNote>{err}</ErrorNote>}
            <Button onClick={resubmit} disabled={busy}>{busy ? "Sending…" : "Resubmit for verification"}</Button>
          </Card>
        )}

        <Button variant="soft" onClick={() => refresh()}>Check status again</Button>
        <Button variant="ghost" onClick={signOut}>Sign out</Button>
      </div>
    </Screen>
  );
}
