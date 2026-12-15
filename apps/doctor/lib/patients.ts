"use client";

import { supabase, type Patient } from "@dtm/shared";

export interface SeenPatient { patient: Patient; tag: string | null; expires_at: string | null; last_seen: string }

/** Patients this doctor can currently open, newest scan first. */
export async function myPatients(doctorId: string): Promise<SeenPatient[]> {
  const sb = supabase();
  const [pts, grants, scans, tags] = await Promise.all([
    sb.from("patients").select("*"),
    sb.from("access_grants").select("patient_id, expires_at").eq("doctor_id", doctorId).is("revoked_at", null).gt("expires_at", new Date().toISOString()),
    sb.from("scans").select("patient_id, created_at").eq("doctor_id", doctorId).eq("success", true).order("created_at", { ascending: false }).limit(200),
    sb.from("tags").select("id, patient_id").eq("active", true),
  ]);
  const exp = new Map<string, string>();
  for (const g of grants.data ?? []) if (!exp.has(g.patient_id) || exp.get(g.patient_id)! < g.expires_at) exp.set(g.patient_id, g.expires_at);
  const seen = new Map<string, string>();
  for (const s of scans.data ?? []) if (s.patient_id && !seen.has(s.patient_id)) seen.set(s.patient_id, s.created_at);
  const tag = new Map<string, string>();
  for (const t of tags.data ?? []) if (!tag.has(t.patient_id)) tag.set(t.patient_id, t.id);
  return ((pts.data ?? []) as Patient[])
    .map((p) => ({ patient: p, tag: tag.get(p.id) ?? null, expires_at: exp.get(p.id) ?? null, last_seen: seen.get(p.id) ?? p.created_at }))
    .sort((a, b) => b.last_seen.localeCompare(a.last_seen));
}

export function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

export function daysLeft(iso: string | null) {
  if (!iso) return null;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 864e5));
}
