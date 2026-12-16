"use client";

import { Check, X } from "lucide-react";
import { PATIENT_CONSENTS, CONSENT_VERSION, PILOT_NOTICE } from "@dtm/shared";
import { Screen, TopBar, Card, Pill } from "@/components/ui";
import { useSession, useScreen } from "@/lib/session";

export default function TermsPage() {
  useScreen("terms");
  const { analytics } = useSession();
  return (
    <Screen withTabs>
      <TopBar title="Consent & terms" back="/profile" />
      <p className="mb-4 text-[13px] text-muted">{PILOT_NOTICE} Version {CONSENT_VERSION}.</p>
      <div className="space-y-3">
        {PATIENT_CONSENTS.map((c) => {
          const on = c.kind === "research_analytics" ? analytics : true;
          return (
            <Card key={c.kind} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold">{c.title}</p>
                <Pill tone={on ? "green" : "neutral"}>{on ? <><Check className="mr-1 size-3.5" />Agreed</> : <><X className="mr-1 size-3.5" />Declined</>}</Pill>
              </div>
              <p className="text-sm text-muted">{c.body}</p>
            </Card>
          );
        })}
      </div>
      <p className="mt-4 text-[13px] text-muted">You can change the optional choice in Permissions. To delete your account and data, message the DTM team.</p>
    </Screen>
  );
}
