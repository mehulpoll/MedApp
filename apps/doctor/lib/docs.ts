"use client";

import { supabase } from "@dtm/shared";
import { ALLOWED_DOC, type DocKind } from "./constants";

export function checkDoc(f: File): string | null {
  if (!ALLOWED_DOC.includes(f.type)) return "Use a PDF, JPG or PNG.";
  if (f.size > 10 * 1024 * 1024) return "That file is over 10 MB.";
  return null;
}

export async function uploadDoc(doctorId: string, kind: DocKind, f: File) {
  const ext = f.type === "application/pdf" ? "pdf" : f.type === "image/png" ? "png" : "jpg";
  const path = `${doctorId}/${kind}-${crypto.randomUUID()}.${ext}`;
  const sb = supabase();
  const up = await sb.storage.from("doctor-docs").upload(path, f, { contentType: f.type });
  if (up.error) throw new Error(`Couldn't upload ${f.name}.`);
  const ins = await sb.from("doctor_documents").insert({ doctor_id: doctorId, kind, file_path: path, file_name: f.name.slice(0, 120), size_bytes: f.size });
  if (ins.error) throw new Error(`Couldn't save ${f.name}.`);
}
