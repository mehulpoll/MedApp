"use client";

import { useGate, useSession } from "@/lib/session";
import { DashProvider } from "@/lib/dashboard";
import { Button } from "@/components/ui";

export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const { ok, notAdmin } = useGate("admin");
  const { session, signOut } = useSession();
  if (notAdmin) return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="max-w-sm rounded-2xl border border-line bg-surface p-7 text-center">
        <h1 className="text-lg font-semibold">This account isn't an admin</h1>
        <p className="mt-2 text-[13px] text-muted">{session?.user.email} can't open the console. Patients and doctors use their own apps.</p>
        <Button variant="outline" className="mt-5" onClick={signOut}>Sign out</Button>
      </div>
    </main>
  );
  if (!ok) return <p className="p-8 text-sm text-muted">Loading…</p>;
  return <DashProvider>{children}</DashProvider>;
}
