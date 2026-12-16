// Creates demo accounts filled with made-up data, for pitches and walkthroughs.
//   Demo patient: phone 90000 00001, access code printed below
//   Demo doctor:  doctor@demo.test, password printed below (already verified)
// Safe to run once; re-running fails on the existing users.
import { admin, createUser, phoneToLogin, code6, password } from "./_admin-client.mjs";

const code = code6();
const dpass = password();

const pUser = await createUser({ email: phoneToLogin("9000000001"), pass: code, meta: { role: "patient", phone: "9000000001", is_demo: true } });
const dUser = await createUser({ email: "doctor@demo.test", pass: dpass, meta: { role: "doctor", is_demo: true } });

const must = ({ data, error }) => { if (error) throw error; return data; };

const [self] = must(await admin.from("patients").insert([
  { owner_id: pUser.id, relation: "self", full_name: "Aarav Sharma", dob: "1992-03-14", sex: "male", blood_group: "B+", weight_kg: 72,
    emergency_contact: "Priya Sharma (wife) · 90000 00009", notes: "Asthma — carries inhaler", emergency_access: true },
]).select());
const family = must(await admin.from("patients").insert([
  { owner_id: pUser.id, relation: "spouse", full_name: "Priya Sharma", dob: "1994-07-02", sex: "female", blood_group: "O+" },
  { owner_id: pUser.id, relation: "parent", full_name: "Raj Sharma", dob: "1962-11-20", sex: "male", blood_group: "B+", notes: "Type 2 diabetes" },
  { owner_id: pUser.id, relation: "child", full_name: "Anaya Sharma", dob: "2020-05-09", sex: "female" },
]).select());

must(await admin.from("tags").insert([
  { id: "DTM-4421-7783", patient_id: self.id, kind: "nfc_wristband" },
  ...family.map((f, i) => ({ id: `DTM-4421-${String(8000 + i)}`, patient_id: f.id, kind: "nfc_card" })),
]));

must(await admin.from("medical_items").insert([
  { patient_id: self.id, kind: "allergy", name: "Penicillin", detail: "Anaphylaxis", severity: "life_threatening" },
  { patient_id: self.id, kind: "allergy", name: "Peanuts", detail: "Hives", severity: "moderate" },
  { patient_id: self.id, kind: "condition", name: "Asthma", detail: "Since childhood", since: "1998" },
  { patient_id: self.id, kind: "medication", name: "Budecort Inhaler 200", detail: "2 puffs twice daily", since: "2019" },
  { patient_id: self.id, kind: "surgery", name: "Appendectomy", since: "2011" },
]));

must(await admin.from("records").insert([
  { patient_id: self.id, kind: "lab_report", title: "Complete Blood Count", issued_by: "City Diagnostics", issued_on: "2026-11-28", source: "file" },
  { patient_id: self.id, kind: "lab_report", title: "Lipid Profile", issued_by: "City Diagnostics", issued_on: "2026-08-12", source: "camera" },
  { patient_id: self.id, kind: "scan", title: "Chest X-ray", issued_by: "Apollo Imaging", issued_on: "2026-02-03", source: "file" },
]));

must(await admin.from("prescriptions").insert([
  { patient_id: self.id, doctor_name: "Dr. Rohan Mehta", specialty: "Pulmonologist", issued_on: "2026-11-21", active: true, items: [
    { name: "Montelukast 10 mg", dose: "1 tablet", schedule: "after dinner", duration: "30 days", timing: "Night" },
    { name: "Budecort Inhaler 200", dose: "2 puffs", schedule: "twice daily", duration: "60 days", timing: "AM · PM" },
    { name: "Levocetirizine 5 mg", dose: "1 tablet", schedule: "when needed", timing: "SOS" } ] },
  { patient_id: self.id, doctor_name: "Dr. Anjali Rao", specialty: "General Physician", issued_on: "2026-11-02", active: true, items: [
    { name: "Vitamin D3 60K", dose: "1 sachet", schedule: "weekly", duration: "8 weeks" },
    { name: "Pantoprazole 40 mg", dose: "1 tablet", schedule: "before breakfast", duration: "14 days" } ] },
  { patient_id: self.id, doctor_name: "Dr. Rohan Mehta", specialty: "Pulmonologist", issued_on: "2026-05-10", active: false, items: [
    { name: "Azithromycin 500 mg", dose: "1 tablet", schedule: "once daily", duration: "3 days" } ] },
]));

must(await admin.from("visits").insert([
  { patient_id: self.id, doctor_name: "Dr. Rohan Mehta", specialty: "Pulmonologist", hospital: "City Care Hospital", visit_date: "2026-11-21", reason: "Asthma review" },
  { patient_id: self.id, doctor_name: "Dr. Anjali Rao", specialty: "General Physician", hospital: "Rao Clinic", visit_date: "2026-11-02", reason: "Fatigue, routine check" },
]));

must(await admin.from("doctors").insert({
  id: dUser.id, full_name: "Dr. Demo Kumar", email: "doctor@demo.test", reg_no: "KMC-00000-2015", council: "Karnataka Medical Council",
  year_registered: 2015, specialization: "Emergency medicine", hospital: "City Care Hospital", status: "approved", reviewed_at: new Date().toISOString(),
}));

for (const uid of [pUser.id, dUser.id]) {
  must(await admin.from("consents").insert(["terms", "research_analytics"].map((kind) => ({ user_id: uid, kind, version: "pilot-2026-12", accepted: true }))));
}

console.log(`Demo data ready.
  Demo patient → phone 90000 00001, access code ${code}  (tag ID DTM-4421-7783)
  Demo doctor  → doctor@demo.test, password ${dpass}`);
