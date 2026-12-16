"use client";

import { useCallback, useEffect, useState } from "react";
import { FileText, ExternalLink, Check, X, MessageSquareWarning } from "lucide-react";
import { supabase } from "@dtm/shared";
import { Shell } from "@/components/Shell";
import { Badge, Button, Empty, cx } from "@/components/ui";
import { downloadCsv } from "@/lib/dashboard";

type Status = "pending" | "needs_info" | "approved" | "rejected";
interface Doc { id: string; kind: string; file_path: string; file_name: string; size_bytes: number | null; uploaded_at: string }
interface Doctor {
  id: string; full_name: string; email: string | null; phone: string | null; reg_no: string; council: string; year_registered: number | null;
  specialization: string | null; hospital: string | null; status: Status; submitted_at: string; reviewed_at: string | null; review_note: string | null;
  doctor_documents: Doc[];
}
const TABS: { id: Status; label: string }[] = [{ id: "pending", label: "Pending" }, { id: "needs_info", label: "Needs info" }, { id: "approved", label: "Approved" }, { id: "rejected", label: "Rejected" }];
const TONE = { pending: "amber", needs_info: "blue", approved: "green", rejected: "red" } as const;
const KIND: Record<string, string> = { licence: "Medical licence", degree: "Degree certificate", photo_id: "Photo ID", other: "Other document" };
const when = (s: string) => new Date(s).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default function Verification() {
  const [rows, setRows] = useState<Doctor[] | null>(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<Status>("pending");
  const [sel, setSel] = useState<string | null>(null);
  const [flash, setFlash] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase().from("doctors").select("*, doctor_documents(*)").order("submitted_at", { ascending: false });
    if (error) setErr("Couldn't load doctors."); else setRows(data as Doctor[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  const list = (rows ?? []).filter((d) => d.status === tab);
  const current = rows?.find((d) => d.id === sel) ?? list[0] ?? null;
  const count = (s: Status) => (rows ?? []).filter((d) => d.status === s).length;

  return (
    <Shell title="Doctor verification" sub="Check each doctor's licence before they can open patient records"
      onExport={rows ? () => downloadCsv("doctors", [["name", "email", "reg no", "council", "status", "submitted", "reviewed"], ...rows.map((d) => [d.full_name, d.email ?? "", d.reg_no, d.council, d.status, d.submitted_at, d.reviewed_at ?? ""])]) : undefined}>
      {err && <p className="text-sm text-sos">{err}</p>}
      {flash && <p className="mb-4 rounded-xl bg-green-soft px-4 py-2.5 text-[13px] font-semibold text-green" role="status">{flash}</p>}
      <div className="mb-4 flex gap-1 border-b border-line" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => { setTab(t.id); setSel(null); setFlash(""); }}
            className={cx("-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-[13px] font-semibold", tab === t.id ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink")}>
            {t.label}<span className="rounded-full bg-bg px-1.5 text-[11px]">{count(t.id)}</span>
          </button>
        ))}
      </div>
      {!rows ? <p className="text-sm text-muted">Loading…</p> : !list.length ? <Empty>No doctors here.</Empty> : (
        <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
          <ul className="space-y-2">
            {list.map((d) => (
              <li key={d.id}>
                <button onClick={() => setSel(d.id)} className={cx("w-full rounded-2xl border bg-surface p-4 text-left", current?.id === d.id ? "border-primary ring-1 ring-primary" : "border-line hover:bg-bg")}>
                  <div className="flex items-center justify-between gap-2"><p className="font-semibold">{d.full_name}</p><Badge tone={TONE[d.status]}>{TABS.find((t) => t.id === d.status)!.label}</Badge></div>
                  <p className="mt-0.5 text-[13px] text-muted">{d.specialization || "General"}{d.hospital ? ` · ${d.hospital}` : ""}</p>
                  <p className="mt-1 text-xs text-muted">Submitted {when(d.submitted_at)} · {d.doctor_documents.length} documents</p>
                </button>
              </li>
            ))}
          </ul>
          {current && <Detail key={current.id} d={current} onDone={(m) => { setFlash(m); setSel(null); load(); }} />}
        </div>
      )}
    </Shell>
  );
}

function Detail({ d, onDone }: { d: Doctor; onDone: (message: string) => void }) {
  const [note, setNote] = useState(d.review_note ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");

  async function open(doc: Doc) {
    // Open the tab during the click so popup blockers allow it, then point it at the short-lived link.
    const w = window.open("", "_blank");
    const { data, error } = await supabase().storage.from("doctor-docs").createSignedUrl(doc.file_path, 300);
    if (error || !data) { w?.close(); setErr("Couldn't open that file."); return; }
    if (w) { w.opener = null; w.location.href = data.signedUrl; } else window.location.href = data.signedUrl;
  }
  async function review(status: Exclude<Status, "pending">) {
    if (status !== "approved" && !note.trim()) { setErr("Add a note so the doctor knows what to fix."); return; }
    setBusy(status); setErr("");
    const { error } = await supabase().rpc("admin_review_doctor", { p_doctor: d.id, p_status: status, p_note: note.trim() || null });
    setBusy(null);
    if (error) { setErr("Couldn't save the decision."); return; }
    onDone(status === "approved" ? `${d.full_name} approved. They can now scan tags.` : status === "needs_info" ? `${d.full_name} sent back for more information.` : `${d.full_name} rejected.`);
  }
  const facts: [string, string][] = [
    ["Registration no.", d.reg_no], ["Council", d.council], ["Year registered", d.year_registered ? String(d.year_registered) : "–"],
    ["Specialisation", d.specialization || "–"], ["Hospital / clinic", d.hospital || "–"], ["Email", d.email || "–"], ["Phone", d.phone || "–"],
  ];
  return (
    <section className="rounded-2xl border border-line bg-surface p-6">
      <div className="flex items-start justify-between gap-3">
        <div><h2 className="text-lg font-semibold">{d.full_name}</h2><p className="text-[13px] text-muted">Submitted {when(d.submitted_at)}{d.reviewed_at ? ` · reviewed ${when(d.reviewed_at)}` : ""}</p></div>
        <Badge tone={TONE[d.status]}>{TABS.find((t) => t.id === d.status)!.label}</Badge>
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 text-[13px] lg:grid-cols-3">
        {facts.map(([k, v]) => <div key={k}><dt className="text-muted">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
      </dl>
      <p className="mt-4 text-xs text-muted">Check the registration number on the National Medical Commission register (nmc.org.in) or the state council's site before approving.</p>

      <h3 className="mb-2 mt-6 text-[13px] font-semibold">Documents</h3>
      {d.doctor_documents.length ? (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {d.doctor_documents.map((doc) => (
            <li key={doc.id} className="flex items-center gap-3 px-4 py-3">
              <FileText className="size-5 text-muted" aria-hidden />
              <div className="min-w-0 flex-1"><p className="text-[13px] font-semibold">{KIND[doc.kind] ?? doc.kind}</p><p className="truncate text-xs text-muted">{doc.file_name}{doc.size_bytes ? ` · ${Math.max(1, Math.round(doc.size_bytes / 1024))} KB` : ""}</p></div>
              <Button variant="outline" onClick={() => open(doc)}><ExternalLink className="size-4" aria-hidden />Open</Button>
            </li>
          ))}
        </ul>
      ) : <Empty>No documents uploaded.</Empty>}

      <label htmlFor="note" className="mb-1.5 mt-6 block text-[13px] font-semibold">Note to the doctor</label>
      <textarea id="note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Needed if you ask for more information or reject, e.g. “The licence photo is blurry, please upload a clearer scan.”" className="w-full rounded-xl border border-line px-3 py-2 text-sm outline-none focus:border-primary" />
      {err && <p className="mt-2 text-[13px] text-sos" role="alert">{err}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {d.status !== "approved" && <Button onClick={() => review("approved")} disabled={!!busy}><Check className="size-4" aria-hidden />{busy === "approved" ? "Approving…" : "Approve"}</Button>}
        {d.status !== "needs_info" && <Button variant="outline" onClick={() => review("needs_info")} disabled={!!busy}><MessageSquareWarning className="size-4" aria-hidden />Ask for more info</Button>}
        {d.status !== "rejected" && <Button variant="danger" onClick={() => review("rejected")} disabled={!!busy}><X className="size-4" aria-hidden />Reject</Button>}
      </div>
    </section>
  );
}
