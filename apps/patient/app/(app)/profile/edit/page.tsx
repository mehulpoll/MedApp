"use client";

import { useRouter } from "next/navigation";
import { supabase, track } from "@dtm/shared";
import { Screen, TopBar, Spinner } from "@/components/ui";
import { PatientForm } from "@/components/PatientForm";
import { useSession, useScreen } from "@/lib/session";

export default function EditProfilePage() {
  useScreen("profile_edit");
  const { active, refresh } = useSession();
  const router = useRouter();
  if (!active) return <Spinner />;
  return (
    <Screen>
      <TopBar title="Edit profile" back="/profile" />
      <PatientForm submitLabel="Save changes" withWeight
        initial={{ name: active.full_name, dob: active.dob ?? "", sex: active.sex ?? "", blood: active.blood_group ?? "", weight: active.weight_kg?.toString() ?? "",
          contact: active.emergency_contact ?? "", notes: active.notes ?? "", relation: active.relation }}
        onSubmit={async (f) => {
          const { error } = await supabase().from("patients").update({
            full_name: f.name.trim(), dob: f.dob, sex: f.sex, blood_group: f.blood || null, weight_kg: f.weight ? Number(f.weight) : null,
            emergency_contact: f.contact.trim() || null, notes: f.notes.trim() || null,
          }).eq("id", active.id);
          if (error) return "Couldn't save. Try again.";
          track("patient", "profile_edited");
          await refresh(); router.replace("/profile"); return null;
        }} />
    </Screen>
  );
}
