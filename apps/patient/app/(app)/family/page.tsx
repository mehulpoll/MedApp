"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, Users } from "lucide-react";
import { supabase, track } from "@dtm/shared";
import { Screen, TopBar, Card, Button, ListRow, ageFrom } from "@/components/ui";
import { PatientForm } from "@/components/PatientForm";
import { useSession, useScreen } from "@/lib/session";
import { relationLabel } from "@/lib/constants";

export default function FamilyPage() {
  useScreen("family");
  const { patients, active, setActive, refresh } = useSession();
  const [adding, setAdding] = useState(false);
  const [newTag, setNewTag] = useState<{ name: string; tag: string } | null>(null);
  const router = useRouter();

  return (
    <Screen withTabs>
      <TopBar title="Family members" back="/profile" />
      <p className="mb-4 text-[13px] text-muted">Each person gets their own Medical ID and tag. Switch between them from the name on Home.</p>
      {newTag && (
        <Card className="mb-4 bg-green-soft/70">
          <p className="font-semibold">{newTag.name} added</p>
          <p className="text-sm">Their tag ID is <span className="font-mono font-semibold">{newTag.tag}</span>.</p>
        </Card>
      )}
      <div className="space-y-3">
        {patients.map((p) => {
          const age = ageFrom(p.dob);
          return (
            <ListRow key={p.id} title={p.full_name}
              subtitle={[relationLabel(p.relation), age !== null && `${age} yrs`].filter(Boolean).join(" · ")}
              meta={p.id === active?.id ? "Viewing" : undefined}
              onClick={() => { setActive(p.id); router.push("/"); }}
/>
          );
        })}
      </div>
      {adding ? (
        <Card className="mt-4">
          <p className="mb-3 font-semibold">Add a family member</p>
          <PatientForm withRelation submitLabel="Add member" onCancel={() => setAdding(false)}
            initial={{ name: "", dob: "", sex: "", blood: "", weight: "", contact: "", notes: "", relation: "" }}
            onSubmit={async (f) => {
              const { data, error } = await supabase().rpc("register_patient", {
                p_full_name: f.name.trim(), p_dob: f.dob, p_sex: f.sex, p_blood_group: f.blood,
                p_emergency_contact: f.contact.trim(), p_notes: f.notes.trim(), p_relation: f.relation,
              });
              if (error) return "Couldn't add them. Try again.";
              track("patient", "family_member_added", { relation: f.relation, count: patients.length });
              setNewTag({ name: f.name.trim(), tag: (data as { tag_id: string }).tag_id });
              setAdding(false); await refresh(); return null;
            }} />
        </Card>
      ) : (
        <Button variant="soft" className="mt-4 flex w-full items-center justify-center gap-2" onClick={() => { setAdding(true); setNewTag(null); }}>
          <UserPlus className="size-5" /> Add a family member
        </Button>
      )}
      {patients.length === 1 && !adding && (
        <div className="mt-6 flex flex-col items-center text-center text-sm text-muted"><Users className="mb-2 size-8" />Add parents, children or a spouse to manage their records too.</div>
      )}
    </Screen>
  );
}
