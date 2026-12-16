"use client";

import { TabBar, Spinner } from "@/components/ui";
import { useGate } from "@/lib/session";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const ok = useGate("app");
  if (!ok) return <Spinner />;
  return (
    <>
      {children}
      <TabBar />
    </>
  );
}
