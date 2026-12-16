"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FileText, FlaskConical, Pill as PillIcon, ScanLine, FileHeart, Plus } from "lucide-react";
import { supabase, track, type RecordRow } from "@dtm/shared";
import { Screen, TopBar, IconButton, Chips, ListRow, Empty, Spinner, ErrorNote, formatDate } from "@/components/ui";
import { useSession, useScreen } from "@/lib/session";
import { useQuery, openFile } from "@/lib/data";
import { RECORD_KINDS, kindLabel } from "@/lib/constants";

const ICON = { lab_report: FlaskConical, prescription: PillIcon, scan: ScanLine, discharge: FileHeart, other: FileText } as const;
const TONE = { lab_report: "blue", prescription: "violet", scan: "amber", discharge: "green", other: "primary" } as const;
type Filter = "all" | RecordRow["kind"];

export default function RecordsPage() {
  return <Suspense fallback={<Spinner />}><Records /></Suspense>;
}

function Records() {
  useScreen("records");
  const params = useSearchParams();
  const { active } = useSession();
  const [filter, setFilter] = useState<Filter>((params.get("kind") as Filter) || "all");
  const [err, setErr] = useState("");
  const pid = active?.id;

  const q = useQuery(async () => {
    const r = await supabase().from("records").select("*").eq("patient_id", pid!).order("created_at", { ascending: false });
    return { data: (r.data ?? []) as RecordRow[], error: r.error };
  }, [pid]);

  async function open(r: RecordRow) {
    setErr("");
    if (!r.file_path) { setErr("This record has no file attached."); return; }
    try { await openFile(r.file_path); track("patient", "record_opened", { kind: r.kind, source: r.source }); }
    catch { setErr("Couldn't open the file. Try again."); }
  }

  // Deep link from Home: /records?open=<id>
  const openId = params.get("open");
  useEffect(() => {
    const r = q.data?.find((x) => x.id === openId);
    if (r) open(r);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId, q.data]);

  const list = (q.data ?? []).filter((r) => filter === "all" || r.kind === filter);
  return (
    <Screen withTabs>
      <TopBar title="Records" back={false} action={<IconButton icon={Plus} label="Add a record" href="/records/add" />} />
      <Chips<Filter> value={filter} onChange={(v) => { setFilter(v); track("patient", "records_filtered", { kind: v }); }}
        options={[{ value: "all", label: "All" }, ...RECORD_KINDS.map((k) => ({ value: k.value as Filter, label: k.label }))]} />
      {err && <div className="mt-3"><ErrorNote>{err}</ErrorNote></div>}
      <div className="mt-4 space-y-3">
        {q.loading && <Spinner />}
        {!q.loading && list.length === 0 && (
          <Empty icon={FileText} title="No records here yet" body="Take a photo of a prescription or report, or upload a PDF."
            action={<a href="/records/add" className="font-semibold text-primary">Add a record</a>} />
        )}
        {list.map((r) => (
          <ListRow key={r.id} icon={ICON[r.kind]} tone={TONE[r.kind]} title={r.title} onClick={() => open(r)}
            subtitle={[kindLabel(r.kind), r.issued_by, formatDate(r.issued_on ?? r.created_at)].filter(Boolean).join(" · ")}
            meta={r.source === "doctor" ? "By doctor" : undefined} />
        ))}
      </div>
    </Screen>
  );
}
