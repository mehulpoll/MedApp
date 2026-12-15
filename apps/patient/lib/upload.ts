"use client";

import { supabase, track } from "@dtm/shared";
import type { RecordKind } from "@dtm/shared";

const ALLOWED = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
export const MAX_BYTES = 10 * 1024 * 1024;

/** Uploads a file to records/{patient_id}/{uuid}.{ext} and inserts a records row. */
export async function uploadRecord(opts: {
  patientId: string; file: File; kind: RecordKind; title: string; issuedBy?: string; issuedOn?: string; source: "camera" | "file";
}) {
  const { patientId, file, kind, title, issuedBy, issuedOn, source } = opts;
  if (!ALLOWED.includes(file.type)) throw new Error("Please choose a photo (JPG, PNG, WebP) or a PDF.");
  if (file.size > MAX_BYTES) throw new Error("That file is over 10 MB. Try a smaller photo or PDF.");
  const sb = supabase();
  const ext = file.type === "application/pdf" ? "pdf" : file.type.split("/")[1].replace("jpeg", "jpg");
  const path = `${patientId}/${crypto.randomUUID()}.${ext}`;
  const up = await sb.storage.from("records").upload(path, file, { contentType: file.type });
  if (up.error) throw new Error("Upload failed. Check your connection and try again.");
  const { data: user } = await sb.auth.getUser();
  const ins = await sb.from("records").insert({
    patient_id: patientId, kind, title, issued_by: issuedBy || null, issued_on: issuedOn || null,
    file_path: path, source, uploaded_by: user.user?.id,
  }).select("id").single();
  if (ins.error) { await sb.storage.from("records").remove([path]); throw new Error("Couldn't save the record."); }
  track("patient", "record_uploaded", { source, kind, mime: file.type, size_kb: Math.round(file.size / 1024) });
  return ins.data.id as string;
}
