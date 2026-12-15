export type Role = "patient" | "doctor" | "admin";
export type DoctorStatus = "pending" | "needs_info" | "approved" | "rejected";
export type Severity = "mild" | "moderate" | "severe" | "life_threatening";
export type ItemKind = "allergy" | "condition" | "medication" | "surgery" | "implant";
export type RecordKind = "lab_report" | "prescription" | "scan" | "discharge" | "other";

export interface Patient {
  id: string;
  owner_id: string | null;
  relation: string;
  full_name: string;
  dob: string | null;
  sex: "female" | "male" | "other" | "prefer_not" | null;
  blood_group: string | null;
  weight_kg: number | null;
  emergency_contact: string | null;
  notes: string | null;
  emergency_access: boolean;
  default_access_days: number;
  created_at: string;
}

export interface MedicalItem {
  id: string;
  patient_id: string;
  kind: ItemKind;
  name: string;
  detail: string | null;
  severity: Severity | null;
  since: string | null;
}

export interface RecordRow {
  id: string;
  patient_id: string;
  kind: RecordKind;
  title: string;
  issued_by: string | null;
  issued_on: string | null;
  file_path: string | null;
  source: "camera" | "file" | "doctor";
  created_at: string;
}

export interface PrescriptionItem { name: string; dose?: string; schedule?: string; duration?: string; timing?: string }
export interface Prescription {
  id: string; patient_id: string; doctor_name: string; specialty: string | null;
  issued_on: string; active: boolean; items: PrescriptionItem[];
}

export interface Tag { id: string; patient_id: string; kind: string; active: boolean; written_at: string | null }

export interface Doctor {
  id: string; full_name: string; email: string | null; phone: string | null; reg_no: string; council: string;
  year_registered: number | null; specialization: string | null; hospital: string | null;
  status: DoctorStatus; submitted_at: string; review_note: string | null;
}

export interface AccessGrant {
  id: string; patient_id: string; doctor_id: string; granted_at: string; expires_at: string;
  revoked_at: string | null; created_via: string;
}
