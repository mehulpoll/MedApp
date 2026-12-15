"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { initials, cx } from "@/components/ui";
import { ago, daysLeft, type SeenPatient } from "@/lib/patients";

const COLORS = ["bg-[#4d7c0f]", "bg-[#c2410c]", "bg-[#0e7490]", "bg-[#7c3aed]", "bg-[#be185d]"];
export const colorFor = (id: string) => COLORS[parseInt(id.replace(/-/g, "").slice(0, 6), 16) % COLORS.length];

export function PatientRow({ s }: { s: SeenPatient }) {
  const d = daysLeft(s.expires_at);
  return (
    <Link href={`/patients/${s.patient.id}`} className="flex items-center gap-3 px-4 py-3">
      <span className={cx("grid size-11 shrink-0 place-items-center rounded-xl font-semibold text-white", colorFor(s.patient.id))}>{initials(s.patient.full_name)}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{s.patient.full_name}</span>
        <span className="block truncate text-[13px] text-muted">
          Opened {ago(s.last_seen)}{d !== null && ` · access ${d === 0 ? "ends today" : `${d}d left`}`}
        </span>
      </span>
      <ChevronRight className="size-5 text-muted" />
    </Link>
  );
}
