"use client";

// Opened when a doctor's phone taps a DTM tag that carries a link like /t/DTM-1234-5678.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Nfc, AlertTriangle } from "lucide-react";
import { supabase, track, normaliseTag } from "@dtm/shared";
import { useSession } from "@/lib/session";

const PENDING_TAG = "dtm.pendingTag";

const MESSAGES: Record<string, string> = {
  bad_format: "This link doesn't contain a valid DTM tag ID.",
  unknown_tag: "No patient has this tag ID. The tag may have been replaced.",
  not_verified: "Your account isn't verified yet.",
  error: "Couldn't open the patient. Check your connection and try again.",
};

export default function TagLink() {
  const { tag: raw } = useParams<{ tag: string }>();
  const tag = normaliseTag(decodeURIComponent(raw ?? ""));
  const { loading, session, role, doctor } = useSession();
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (loading || started.current) return;
    if (!/^DTM-\d{4}-\d{4}$/.test(tag)) { setProblem("bad_format"); return; }
    if (!session) { sessionStorage.setItem(PENDING_TAG, tag); router.replace("/login"); return; }
    if (role && role !== "doctor") { setProblem("not_doctor"); return; }
    if (!doctor) { router.replace("/signup"); return; }
    if (doctor.status !== "approved") { router.replace("/pending"); return; }
    started.current = true;
    (async () => {
      const { data, error } = await supabase().rpc("open_patient_by_tag", { p_tag: tag, p_method: "nfc" });
      const status = error ? "error" : (data as { status: string }).status;
      track("doctor", "scan_result", { method: "nfc", status, via: "tag_link" });
      if (status === "ok") router.replace(`/patients/${(data as { patient_id: string }).patient_id}`);
      else setProblem(status in MESSAGES ? status : "error");
    })();
  }, [loading, session, role, doctor, tag, router]);

  if (problem === "not_doctor") return (
    <Shell icon={<Nfc className="size-9" />} title="This is a DTM medical tag">
      Only verified doctors can open it, in the MedTag app. If this is your tag, open the DTM app to see your records.
    </Shell>
  );
  if (problem) return (
    <Shell icon={<AlertTriangle className="size-9" />} title="Couldn't open this tag" bad>
      {MESSAGES[problem]}
      {tag && /^DTM-/.test(tag) && <span className="mt-2 block font-mono text-ink">{tag}</span>}
    </Shell>
  );
  return (
    <Shell icon={<Nfc className="size-9" />} title="Opening patient…">
      <span className="font-mono">{tag}</span>
    </Shell>
  );
}

function Shell({ icon, title, children, bad }: { icon: React.ReactNode; title: string; children: React.ReactNode; bad?: boolean }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-bg px-6 text-center">
      <div className="w-full max-w-sm">
        <span className={`mx-auto grid size-20 place-items-center rounded-full ${bad ? "bg-sos-soft text-sos" : "bg-primary-soft text-primary"}`}>{icon}</span>
        <h1 className="mt-5 text-xl font-semibold">{title}</h1>
        <p className="mt-2 text-sm text-muted">{children}</p>
        {title !== "Opening patient…" && <Link href="/" className="mt-6 block rounded-2xl bg-primary py-3 font-semibold text-white">Go to MedTag</Link>}
      </div>
    </main>
  );
}
