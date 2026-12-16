"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/session";
import { initials } from "@/components/ui";

/** MedTag app bar: title on the left, the doctor's avatar (→ profile) on the right. */
export function AppBar({ title, back }: { title: string; back?: boolean }) {
  const { doctor } = useSession();
  const router = useRouter();
  return (
    <header className="sticky top-0 z-10 -mx-4 flex h-16 items-center gap-2 bg-bg/95 px-4 backdrop-blur">
      {back && <button onClick={() => router.back()} aria-label="Back" className="-ml-2 grid size-10 place-items-center"><ChevronLeft className="size-6" /></button>}
      <h1 className="flex-1 truncate text-lg font-semibold">{title}</h1>
      <Link href="/profile" aria-label="Your profile" className="grid size-9 place-items-center rounded-xl bg-primary text-sm font-semibold text-white">
        {initials((doctor?.full_name ?? "").replace(/^Dr\.?\s*/i, ""))}
      </Link>
    </header>
  );
}
