"use client";

import { useState } from "react";
import { Users } from "lucide-react";
import { Screen, Input, Spinner, Empty } from "@/components/ui";
import { AppBar } from "@/components/Header";
import { PatientRow } from "@/components/PatientRow";
import { useSession, useScreen } from "@/lib/session";
import { useQuery } from "@/lib/data";
import { myPatients } from "@/lib/patients";

export default function PatientsPage() {
  useScreen("patients");
  const { doctor } = useSession();
  const [term, setTerm] = useState("");
  const q = useQuery(async () => ({ data: await myPatients(doctor!.id), error: null }), [doctor?.id]);
  const t = term.trim().toLowerCase();
  const list = (q.data ?? []).filter((s) => !t || s.patient.full_name.toLowerCase().includes(t) || s.tag?.toLowerCase().includes(t));

  return (
    <Screen withTabs>
      <AppBar title="Patients" />
      <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search by name or tag ID" aria-label="Search patients" />
      <div className="mt-5 flex items-center justify-between">
        <p className="font-semibold">With access</p>
        <p className="text-[13px] text-muted">{list.length}</p>
      </div>
      <div className="mt-3 divide-y divide-line overflow-hidden rounded-2xl bg-surface shadow-[0_1px_3px_rgb(15_27_36/0.06)]">
        {q.loading && <Spinner />}
        {list.map((s) => <PatientRow key={s.patient.id} s={s} />)}
      </div>
      {!q.loading && !list.length && (
        <Empty icon={Users} title={t ? "No match" : "No patients yet"}
          body={t ? "Try another name or tag ID." : "Scan a tag or add a new patient. Access ends when the patient’s access period runs out or they revoke it."} />
      )}
    </Screen>
  );
}
