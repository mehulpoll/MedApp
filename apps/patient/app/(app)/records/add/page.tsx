"use client";

import { useRouter } from "next/navigation";
import { Screen, TopBar, Spinner } from "@/components/ui";
import { AddRecord } from "@/components/AddRecord";
import { useSession, useScreen } from "@/lib/session";

export default function AddRecordPage() {
  useScreen("record_add");
  const { active } = useSession();
  const router = useRouter();
  if (!active) return <Spinner />;
  return (
    <Screen>
      <TopBar title="Add a record" back="/records" />
      <p className="mb-4 text-[13px] text-muted">Adding to {active.full_name}&apos;s records</p>
      <AddRecord patientId={active.id} defaultKind="lab_report" onDone={() => router.replace("/records")} />
    </Screen>
  );
}
