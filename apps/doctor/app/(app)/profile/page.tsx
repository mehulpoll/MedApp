"use client";

import Link from "next/link";
import { BadgeCheck, LogOut, Info, Nfc, ChevronRight } from "lucide-react";
import { supabase, track, CONSENT_VERSION, PILOT_NOTICE } from "@dtm/shared";
import { Screen, Card, Toggle } from "@/components/ui";
import { AppBar } from "@/components/Header";
import { useSession, useScreen } from "@/lib/session";

export default function ProfilePage() {
  useScreen("profile");
  const { doctor, session, analytics, refresh, signOut } = useSession();

  async function setAnalytics(on: boolean) {
    if (!on) await track("doctor", "analytics_toggled", { on });
    await supabase().from("consents").insert({ user_id: session!.user.id, kind: "research_analytics", version: CONSENT_VERSION, accepted: on });
    await refresh();
    if (on) track("doctor", "analytics_toggled", { on });
  }

  if (!doctor) return null;
  return (
    <Screen withTabs>
      <AppBar title="Profile" back />
      <Card className="space-y-1 p-5">
        <p className="text-xl font-semibold">{doctor.full_name}</p>
        <p className="flex items-center gap-1.5 text-sm font-semibold text-green"><BadgeCheck className="size-4" />Verified doctor</p>
        <p className="pt-2 text-sm text-muted">{doctor.reg_no} · {doctor.council}</p>
        {doctor.specialization && <p className="text-sm text-muted">{doctor.specialization}{doctor.hospital ? ` · ${doctor.hospital}` : ""}</p>}
        <p className="text-sm text-muted">{session?.user.email}</p>
      </Card>
      <Card className="mt-4 flex items-start gap-3">
        <p className="flex-1 text-sm"><span className="font-semibold">Help improve the pilot</span><br /><span className="text-muted">Anonymous usage only, never patient information.</span></p>
        <Toggle on={analytics} onChange={setAnalytics} label="Share anonymous usage" />
      </Card>
      <Link href="/help/nfc" className="mt-4 flex items-center gap-3 rounded-2xl bg-surface p-4 font-semibold"><Nfc className="size-5 text-primary" /><span className="flex-1">Using NFC tags</span><ChevronRight className="size-5 text-muted" /></Link>
      <Card className="mt-4 flex gap-3 bg-amber-soft/60 text-[13px]"><Info className="size-5 shrink-0 text-amber" /><p>{PILOT_NOTICE}</p></Card>
      <button onClick={signOut} className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-surface py-3.5 font-semibold text-sos"><LogOut className="size-5" /> Sign out</button>
    </Screen>
  );
}
