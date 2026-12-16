"use client";

import { Nfc, Keyboard, Bell } from "lucide-react";
import { supabase } from "@dtm/shared";
import { Screen, TopBar, ListRow, Spinner, Empty, formatDate } from "@/components/ui";
import { useSession, useScreen } from "@/lib/session";
import { useQuery } from "@/lib/data";

interface ScanRow { id: number; method: "nfc" | "typed"; success: boolean; created_at: string; patient_id: string; doctors: { full_name: string; specialization: string | null } | null }

export default function ActivityPage() {
  useScreen("activity");
  const { patients } = useSession();
  const ids = patients.map((p) => p.id);
  const q = useQuery(async () => {
    const r = await supabase().from("scans").select("id, method, success, created_at, patient_id, doctors(full_name, specialization)")
      .in("patient_id", ids).eq("success", true).order("created_at", { ascending: false }).limit(50);
    return { data: (r.data ?? []) as unknown as ScanRow[], error: r.error };
  }, [ids.join(",")]);

  const name = (id: string) => patients.find((p) => p.id === id)?.full_name ?? "";
  return (
    <Screen>
      <TopBar title="Who opened my records" back="/" />
      {q.loading && <Spinner />}
      {!q.loading && !q.data?.length && <Empty icon={Bell} title="No one yet" body="Each time a doctor opens your tag, it shows up here." />}
      <div className="space-y-3">
        {q.data?.map((s) => (
          <ListRow key={s.id} icon={s.method === "nfc" ? Nfc : Keyboard} tone="green"
            title={s.doctors?.full_name ?? "A verified doctor"}
            subtitle={`${s.method === "nfc" ? "Tapped tag" : "Typed tag ID"}${patients.length > 1 ? ` · ${name(s.patient_id)}` : ""}`}
            meta={formatDate(s.created_at, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })} href="/permissions" />
        ))}
      </div>
    </Screen>
  );
}
