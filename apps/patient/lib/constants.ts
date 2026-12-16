export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "unknown"];
export const RELATIONS = [
  { value: "spouse", label: "Spouse" }, { value: "parent", label: "Parent" }, { value: "child", label: "Child" },
  { value: "sibling", label: "Sibling" }, { value: "other", label: "Other" },
];
export const RECORD_KINDS = [
  { value: "prescription", label: "Prescription" }, { value: "lab_report", label: "Lab report" },
  { value: "scan", label: "Scan / X-ray" }, { value: "discharge", label: "Discharge summary" }, { value: "other", label: "Other" },
] as const;
export const kindLabel = (k: string) => RECORD_KINDS.find((r) => r.value === k)?.label ?? "Record";
export const relationLabel = (r: string) => (r === "self" ? "You" : RELATIONS.find((x) => x.value === r)?.label ?? r);
