"use client";

import { Screen, Button } from "@/components/ui";
import { useSession } from "@/lib/session";

export default function WrongApp() {
  const { signOut } = useSession();
  return (
    <Screen>
      <div className="flex min-h-dvh flex-col justify-center gap-4 text-center">
        <h1 className="text-2xl font-semibold">This isn’t a doctor account</h1>
        <p className="text-muted">Patients use the DTM app, and the DTM team uses the admin console.</p>
        <Button variant="outline" onClick={signOut}>Sign out</Button>
      </div>
    </Screen>
  );
}
