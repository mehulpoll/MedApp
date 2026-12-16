"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@dtm/shared";

export interface Step { step: string; n: number }
export interface Dash {
  days: number;
  overview: {
    active_users: number; active_users_prev: number; signups_patients: number; signups_doctors: number; signups_prev: number;
    patients_total: number; doctors_total: number; patients_sharing: number; patients_with_profile: number;
    scans: number; scans_prev: number; active_doctors: number; patients_active: number;
    daily: { day: string; patients: number; doctors: number }[];
    features: { screen: string; users: number }[];
    scan_methods: { nfc: number; typed: number };
  };
  funnels: {
    patient: Step[]; doctor: Step[];
    family: { accounts_with_family: number; family_profiles: number };
    record_sources: Record<string, number> | null; median_hours_to_first_record: number | null;
  };
  trust: {
    grants: number; kept_default: number; revoked: number; profiles: number; emergency_on: number;
    periods: Record<string, number>; default_days: Record<string, number>; time_to_revoke: Record<string, number>;
    revoke_reasons: Record<string, number>;
    analytics_optin: { patient_yes: number; patient_n: number; doctor_yes: number; doctor_n: number };
  };
  retention: { week: string; size: number; weeks: number[] }[];
  retention_summary: { returning: number; active: number };
  doctors: {
    daily: { day: string; nfc: number; typed: number; failed: number }[];
    failures: Record<string, number>; hours: { hour: number; n: number }[]; per_doctor: number[];
    prescriptions: number; patients_created: number; doctor_uploads: number;
    viewed_with_allergies: number; views: number; nfc_writes: number; nfc_write_attempts: number;
  };
}

interface Ctx {
  data: Dash | null; loading: boolean; error: string;
  days: number; setDays: (d: number) => void;
  includeDemo: boolean; setIncludeDemo: (v: boolean) => void;
  sample: boolean; setSample: (v: boolean) => void;
  reload: () => void;
  /** Small groups are masked as "<5" in live data so no individual stands out. */
  k: (n: number) => string;
}
const C = createContext<Ctx | null>(null);
export const useDash = () => { const c = useContext(C); if (!c) throw new Error("no DashProvider"); return c; };

const read = <T,>(key: string, d: T): T => { try { const v = localStorage.getItem(key); return v === null ? d : (JSON.parse(v) as T); } catch { return d; } };

export function DashProvider({ children }: { children: ReactNode }) {
  const [days, setDays0] = useState(30);
  const [includeDemo, setDemo0] = useState(false);
  const [sample, setSample0] = useState(false);
  const [data, setData] = useState<Dash | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => { setDays0(read("dtm.days", 30)); setDemo0(read("dtm.demo", false)); setSample0(read("dtm.sample", false)); }, []);
  const persist = <T,>(key: string, set: (v: T) => void) => (v: T) => { localStorage.setItem(key, JSON.stringify(v)); set(v); };

  useEffect(() => {
    let live = true;
    setLoading(true); setError("");
    (async () => {
      if (sample) { setData(sampleData(days)); setLoading(false); return; }
      const { data: d, error: e } = await supabase().rpc("admin_dashboard", { p_days: days, p_include_demo: includeDemo });
      if (!live) return;
      if (e) setError("Couldn't load the numbers. Check your connection and that this account is an admin.");
      else setData(d as Dash);
      setLoading(false);
    })();
    return () => { live = false; };
  }, [days, includeDemo, sample, tick]);

  const k = useCallback((n: number) => (!sample && n > 0 && n < 5 ? "<5" : n.toLocaleString("en-IN")), [sample]);

  return (
    <C.Provider value={{
      data, loading, error, days, includeDemo, sample, k,
      setDays: persist("dtm.days", setDays0), setIncludeDemo: persist("dtm.demo", setDemo0), setSample: persist("dtm.sample", setSample0),
      reload: () => setTick((t) => t + 1),
    }}>{children}</C.Provider>
  );
}

/** Download rows as a CSV file. */
export function downloadCsv(name: string, rows: (string | number)[][]) {
  const esc = (v: string | number) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const blob = new Blob([rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  URL.revokeObjectURL(a.href);
}

// ---------- Sample data (clearly labelled in the UI; for pitches before the pilot has volume) ----------
function rng(seed: number) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

export function sampleData(days: number): Dash {
  const r = rng(42 + days);
  const today = new Date();
  const dayList = Array.from({ length: days }, (_, i) => { const d = new Date(today); d.setDate(d.getDate() - (days - 1 - i)); return d.toISOString().slice(0, 10); });
  const daily = dayList.map((day, i) => {
    const wk = new Date(day).getDay(); const weekend = wk === 0 || wk === 6 ? 0.82 : 1;
    return { day, patients: Math.round((3600 + i * (900 / days) + r() * 380) * weekend), doctors: Math.round((92 + i * (14 / days) + r() * 12) * weekend) };
  });
  const ddaily = dayList.map((day) => { const t = 180 + r() * 70; return { day, nfc: Math.round(t * 0.64), typed: Math.round(t * 0.36), failed: Math.round(t * 0.07) }; });
  const scans = ddaily.reduce((s, d) => s + d.nfc + d.typed, 0);
  return {
    days,
    overview: {
      active_users: 12480, active_users_prev: 11532, signups_patients: 2190, signups_doctors: 126, signups_prev: 2032,
      patients_total: 9840, doctors_total: 412, patients_sharing: 3740, patients_with_profile: 9840,
      scans, scans_prev: Math.round(scans * 1.021), active_doctors: 347, patients_active: 7920, daily,
      features: [
        { screen: "records", users: 8092 }, { screen: "prescriptions", users: 6426 }, { screen: "home", users: 11900 },
        { screen: "history", users: 4403 }, { screen: "family", users: 2618 }, { screen: "permissions", users: 2142 },
        { screen: "visits", users: 1904 }, { screen: "sos", users: 357 },
      ],
      scan_methods: { nfc: Math.round(scans * 0.64), typed: Math.round(scans * 0.36) },
    },
    funnels: {
      patient: [{ step: "Invited / signed in", n: 2190 }, { step: "Gave consent", n: 2104 }, { step: "Created Medical ID", n: 1918 }, { step: "Added a record", n: 1130 }, { step: "Opened by a doctor", n: 832 }],
      doctor: [{ step: "Created account", n: 162 }, { step: "Submitted licence", n: 141 }, { step: "Approved", n: 126 }, { step: "First tag scan", n: 104 }, { step: "Opened 3+ patients", n: 71 }],
      family: { accounts_with_family: 812, family_profiles: 1490 }, record_sources: { camera: 2610, file: 1170, doctor: 640 }, median_hours_to_first_record: 19,
    },
    trust: {
      grants: 4870, kept_default: 3458, revoked: 438, profiles: 11330, emergency_on: 7251,
      periods: { "3": 292, "7": 584, "10": 3458, "30": 390, other: 146 }, default_days: { "3": 610, "7": 1250, "10": 8930, "30": 540 },
      time_to_revoke: { "<1h": 79, "1-24h": 149, "1-3d": 118, "3-7d": 66, ">7d": 26 },
      revoke_reasons: { "Visit is over": 228, "Shared by mistake": 79, "I don't know this doctor": 70, Other: 61 },
      analytics_optin: { patient_yes: 1640, patient_n: 2190, doctor_yes: 104, doctor_n: 126 },
    },
    retention: Array.from({ length: 8 }, (_, i) => {
      const size = Math.round(240 + r() * 90); const n = 8 - i;
      const wk = new Date(today); wk.setDate(wk.getDate() - ((wk.getDay() + 6) % 7) - (7 - i) * 7);
      return { week: wk.toISOString().slice(0, 10), size,
        weeks: Array.from({ length: n }, (_, w) => (w === 0 ? size : Math.round(size * (0.58 * Math.pow(0.9, w - 1) + r() * 0.04)))) };
    }),
    retention_summary: { returning: 7360, active: 12480 },
    doctors: {
      daily: ddaily, failures: { unknown_tag: 214, no_dtm_id: 96, permission_or_off: 61 },
      hours: Array.from({ length: 24 }, (_, hour) => ({ hour, n: Math.round((hour >= 9 && hour <= 13 ? 620 : hour >= 17 && hour <= 21 ? 480 : hour >= 7 && hour <= 23 ? 240 : 40) * (0.85 + r() * 0.3)) })),
      per_doctor: Array.from({ length: 347 }, () => Math.round(1 + Math.pow(r(), 2) * 60)).sort((a, b) => b - a),
      prescriptions: 1820, patients_created: 214, doctor_uploads: 640, viewed_with_allergies: 2410, views: 5120, nfc_writes: 188, nfc_write_attempts: 214,
    },
  };
}

export const delta = (cur: number, prev: number) => (prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 10 : null);

export const SCREEN_LABELS: Record<string, string> = {
  home: "Home", records: "Records", prescriptions: "Prescriptions", history: "Medical history", family: "Family profiles",
  permissions: "Doctor access", visits: "Visits", sos: "Emergency (SOS)", profile: "Profile", activity: "Activity",
  terms: "Terms", patients: "Patients list", patient: "Patient record", new: "New patient",
};
export const screenLabel = (s: string) => SCREEN_LABELS[s] ?? s.replace(/[_-]/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export const FAILURE_LABELS: Record<string, string> = {
  unknown_tag: "Tag ID not found", no_dtm_id: "Tag has no DTM ID", permission_or_off: "NFC off or permission denied",
  read_error: "Read error", not_supported: "Phone has no NFC",
};
export const failureLabel = (s: string) => FAILURE_LABELS[s] ?? s.replace(/[_-]/g, " ");
