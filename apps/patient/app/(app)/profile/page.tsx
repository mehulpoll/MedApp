"use client";

import { useRouter } from "next/navigation";
import { UserPen, Users, ShieldCheck, Bell, FileText, LogOut, Info } from "lucide-react";
import { track, PILOT_NOTICE } from "@dtm/shared";
import { Screen, TopBar, ListRow, Card, Spinner, initials, ageFrom } from "@/components/ui";
import { useSession, useScreen } from "@/lib/session";
import { relationLabel } from "@/lib/constants";

export default function ProfilePage() {
  useScreen("profile");
  const { active, patients, signOut } = useSession();
  const router = useRouter();
  if (!active) return <Spinner />;
  const age = ageFrom(active.dob);
  return (
    <Screen withTabs>
      <TopBar title="Profile" back={false} />
      <Card className="flex items-center gap-4">
        <span className="grid size-14 place-items-center rounded-full bg-primary-soft text-lg font-semibold text-primary">{initials(active.full_name)}</span>
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold">{active.full_name}</p>
          <p className="text-[13px] text-muted">{[relationLabel(active.relation), age !== null && `${age} yrs`, active.blood_group !== "unknown" && active.blood_group].filter(Boolean).join(" · ")}</p>
        </div>
      </Card>
      <div className="mt-4 space-y-3">
        <ListRow icon={UserPen} title="Edit profile" subtitle="Name, date of birth, blood group, emergency contact" href="/profile/edit" />
        <ListRow icon={Users} tone="violet" title="Family members" subtitle={`${patients.length - 1} added`} href="/family" />
        <ListRow icon={ShieldCheck} tone="green" title="Permissions" subtitle="Doctors with access, emergency access, privacy" href="/permissions" />
        <ListRow icon={Bell} tone="amber" title="Who opened my records" href="/activity" />
        <ListRow icon={FileText} tone="blue" title="Consent & terms" subtitle="What you agreed to for the pilot" href="/terms" />
      </div>
      <Card className="mt-4 flex gap-3 bg-amber-soft/60 text-[13px]">
        <Info className="size-5 shrink-0 text-amber" />
        <p>{PILOT_NOTICE}</p>
      </Card>
      <button onClick={async () => { await track("patient", "logout"); await signOut(); router.replace("/login"); }}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-surface py-3.5 font-semibold text-sos">
        <LogOut className="size-5" /> Log out
      </button>
    </Screen>
  );
}
