"use client";

import { Nfc, Keyboard, HelpCircle, Activity } from "lucide-react";
import { supabase } from "@dtm/shared";
import { Screen, Spinner, Empty, cx, formatDate } from "@/components/ui";
import { AppBar } from "@/components/Header";
import { useSession, useScreen } from "@/lib/session";
import { useQuery } from "@/lib/data";

interface ScanRow { id: number; method: "nfc" | "typed"; success: boolean; failure_reason: string | null; created_at: string; patients: { full_name: string } | null; patient_id: string | null }
const REASON: Record<string, string> = { unknown_tag: "Unknown tag ID", no_dtm_id: "Tag had no DTM ID" };

export default function ActivityPage() {
  useScreen("activity");
  const { doctor } = useSession();
  const q = useQuery(async () => {
    const r = await supabase().from("scans").select("id, method, success, failure_reason, created_at, patient_id, patients(full_name)")
      .eq("doctor_id", doctor!.id).order("created_at", { ascending: false }).limit(60);
    return { data: (r.data ?? []) as unknown as ScanRow[], error: r.error };
  }, [doctor?.id]);

  return (
    <Screen withTabs>
      <AppBar title="Activity" />
      <p className="mb-4 text-sm text-muted">Every tag you scan or type is logged here, and patients can see when you opened their record.</p>
      {q.loading && <Spinner />}
      {!q.loading && !q.data?.length && <Empty icon={Activity} title="No scans yet" body="Scan a tag or type a tag ID to get started." />}
      <div className="divide-y divide-line overflow-hidden rounded-2xl bg-surface shadow-[0_1px_3px_rgb(15_27_36/0.06)]">
        {q.data?.map((s) => {
          const Icon = !s.success ? HelpCircle : s.method === "nfc" ? Nfc : Keyboard;
          return (
            <div key={s.id} className="flex items-center gap-3 px-4 py-3">
              <span className={cx("grid size-10 place-items-center rounded-xl", s.success ? "bg-primary-soft text-primary" : "bg-sos-soft text-sos")}><Icon className="size-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{s.success ? s.patients?.full_name ?? "Access ended" : REASON[s.failure_reason ?? ""] ?? "Scan failed"}</span>
                <span className="text-[13px] text-muted">{s.method === "nfc" ? "Tapped tag" : "Typed ID"}</span>
              </span>
              <span className="text-xs text-muted">{formatDate(s.created_at, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
            </div>
          );
        })}
      </div>
    </Screen>
  );
}
