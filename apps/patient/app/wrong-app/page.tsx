"use client";

import { Screen, Button } from "@/components/ui";
import { useSession } from "@/lib/session";

export default function WrongApp() {
  const { signOut } = useSession();
  return (
    <Screen>
      <div className="flex min-h-dvh flex-col justify-center gap-4 text-center">
        <h1 className="text-2xl font-semibold">This account isn't a patient account</h1>
        <p className="text-muted">Doctors use the MedTag app, and the DTM team uses the admin console.</p>
        <Button variant="outline" onClick={signOut}>Sign out</Button>
      </div>
    </Screen>
  );
}
