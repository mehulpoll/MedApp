// Invite a pilot user.
//   node scripts/invite.mjs patient 98765 43210     -> prints a 6-digit access code to send them
//   node scripts/invite.mjs admin you@example.com   -> prints a password for the admin console
// Doctors sign up themselves in the doctor app; approve them in the admin console.
import { admin, createUser, phoneToLogin, code6, password } from "./_admin-client.mjs";

const [role, ...rest] = process.argv.slice(2);
const who = rest.join(" ").trim();
if (!["patient", "admin"].includes(role) || !who) {
  console.log("Usage: node scripts/invite.mjs patient <phone> | admin <email>");
  process.exit(1);
}
if (role === "patient") {
  const digits = who.replace(/\D/g, "").slice(-10);
  if (digits.length !== 10) { console.error("Phone number must have 10 digits."); process.exit(1); }
  const code = code6();
  await createUser({ email: phoneToLogin(digits), pass: code, meta: { role: "patient", phone: digits } });
  console.log(`Patient invited.\n  Phone: +91 ${digits}\n  Access code: ${code}\n  App: open the patient app, enter the phone number and this code.`);
} else {
  const pass = password();
  const user = await createUser({ email: who, pass, meta: { role: "patient" } });
  const { error } = await admin.from("profiles").update({ role: "admin" }).eq("id", user.id);
  if (error) throw error;
  console.log(`Admin created.\n  Email: ${who}\n  Password: ${pass}\n  Change it after first sign-in.`);
}
