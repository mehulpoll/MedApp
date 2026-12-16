"use client";

import { useEffect } from "react";
import { TabBar, Spinner } from "@/components/ui";
import { ScanProvider, useScan } from "@/components/Scan";
import { useGate } from "@/lib/session";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const ok = useGate("app");
  if (!ok) return <Spinner />;
  return <ScanProvider><Inner>{children}</Inner></ScanProvider>;
}

function Inner({ children }: { children: React.ReactNode }) {
  const { open, lookup } = useScan();
  // A tag link tapped before signing in: open that patient now.
  useEffect(() => {
    const tag = sessionStorage.getItem("dtm.pendingTag");
    if (!tag) return;
    sessionStorage.removeItem("dtm.pendingTag");
    lookup(tag, "nfc");
  }, [lookup]);
  return <>{children}<TabBar onScan={open} /></>;
}
