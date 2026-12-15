"use client";

import { TabBar, Spinner } from "@/components/ui";
import { ScanProvider, useScan } from "@/components/Scan";
import { useGate } from "@/lib/session";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const ok = useGate("app");
  if (!ok) return <Spinner />;
  return <ScanProvider><Inner>{children}</Inner></ScanProvider>;
}

function Inner({ children }: { children: React.ReactNode }) {
  const { open } = useScan();
  return <>{children}<TabBar onScan={open} /></>;
}
