export const COUNCILS = [
  "National Medical Commission", "Andhra Pradesh Medical Council", "Assam Medical Council", "Bihar Medical Council",
  "Chhattisgarh Medical Council", "Delhi Medical Council", "Goa Medical Council", "Gujarat Medical Council",
  "Haryana Medical Council", "Himachal Pradesh Medical Council", "Jammu & Kashmir Medical Council", "Jharkhand Medical Council",
  "Karnataka Medical Council", "Kerala (Travancore-Cochin) Medical Council", "Madhya Pradesh Medical Council",
  "Maharashtra Medical Council", "Odisha Council of Medical Registration", "Punjab Medical Council", "Rajasthan Medical Council",
  "Tamil Nadu Medical Council", "Telangana State Medical Council", "Uttar Pradesh Medical Council", "Uttarakhand Medical Council",
  "West Bengal Medical Council", "Other",
];
export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "unknown"];
export const DOC_KINDS = [
  { kind: "licence", label: "Government medical licence", hint: "State council or NMC registration certificate", required: true },
  { kind: "degree", label: "Degree certificate (MBBS / MD / MS)", hint: "Tap to take a photo or choose a PDF / PNG", required: true },
  { kind: "photo_id", label: "Government photo ID", hint: "Aadhaar, PAN, passport or driving licence", required: true },
  { kind: "other", label: "Other credentials (optional)", hint: "Specialist registration, hospital ID, fellowships", required: false },
] as const;
export type DocKind = (typeof DOC_KINDS)[number]["kind"];
export const ALLOWED_DOC = ["image/jpeg", "image/png", "application/pdf"];
