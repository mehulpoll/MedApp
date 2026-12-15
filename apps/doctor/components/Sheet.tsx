"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/40" onClick={onClose}>
      <div className="max-h-[92dvh] w-full max-w-[440px] overflow-y-auto rounded-t-[28px] bg-surface px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-4" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <p className="text-lg font-semibold">{title}</p>
          <button onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-full bg-bg"><X className="size-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
