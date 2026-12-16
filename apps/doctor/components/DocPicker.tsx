"use client";

import { useRef } from "react";
import { Upload, FileText, CheckCircle2, X } from "lucide-react";
import { cx } from "@/components/ui";

export function DocPicker({ label, hint, file, onPick, error }: { label: string; hint: string; file: File | null; onPick: (f: File | null) => void; error?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div>
      <p className="mb-2 text-[13px] font-semibold">{label}</p>
      <input ref={ref} type="file" accept="image/jpeg,image/png,application/pdf" hidden
        onChange={(e) => { onPick(e.target.files?.[0] ?? null); e.target.value = ""; }} />
      {file ? (
        <div className="flex items-center gap-3 rounded-2xl border border-line px-3 py-3">
          <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary"><FileText className="size-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{file.name}</span>
            <span className="text-[13px] text-muted">{(file.size / 1024 / 1024).toFixed(1)} MB · Ready</span>
          </span>
          <CheckCircle2 className="size-5 text-green" />
          <button type="button" aria-label={`Remove ${file.name}`} onClick={() => onPick(null)} className="p-1 text-muted"><X className="size-4" /></button>
        </div>
      ) : (
        <button type="button" onClick={() => ref.current?.click()}
          className={cx("flex w-full flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed px-4 py-5", error ? "border-sos/60" : "border-line")}>
          <Upload className="size-6 text-primary" />
          <span className="font-semibold">Upload</span>
          <span className="text-center text-[13px] text-muted">{hint}</span>
        </button>
      )}
      {error && <p className="mt-1 text-[13px] text-sos">{error}</p>}
    </div>
  );
}
