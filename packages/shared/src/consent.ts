export const CONSENT_VERSION = "pilot-2026-12";

export const PILOT_NOTICE =
  "This is a pilot. Please enter made-up (dummy) details only — not your real medical information.";

export const PATIENT_CONSENTS = [
  {
    kind: "terms",
    required: true,
    title: "Pilot terms & privacy",
    body:
      "DTM stores the details you enter on secure servers in India. Only you, and doctors you give your tag ID to, can see them. You can delete your data at any time by asking the DTM team.",
  },
  {
    kind: "tag_sharing",
    required: true,
    title: "Sharing through your tag",
    body:
      "When a verified doctor scans your tag or types your tag ID, they can view your records for your access period (10 days by default). You can shorten it or revoke access anytime in Permissions.",
  },
  {
    kind: "research_analytics",
    required: false,
    title: "Help us improve DTM (optional)",
    body:
      "Share anonymous usage data, such as which screens you open and where you get stuck. It never includes your name, phone number, tag ID or health details.",
  },
] as const;

export const DOCTOR_CONSENTS = [
  {
    kind: "terms",
    required: true,
    title: "Pilot terms & privacy",
    body:
      "Your licence and documents are only seen by the DTM verification team. Patient records you open are logged and visible to the patient.",
  },
  {
    kind: "doctor_declaration",
    required: true,
    title: "Licence declaration",
    body:
      "I confirm these documents are genuine and that I am licensed to practise medicine in India.",
  },
  {
    kind: "research_analytics",
    required: false,
    title: "Help us improve DTM (optional)",
    body:
      "Share anonymous usage data, such as scan method and which record sections you open. It never includes patient information.",
  },
] as const;

export type ConsentKind = "terms" | "privacy" | "tag_sharing" | "research_analytics" | "doctor_declaration";
