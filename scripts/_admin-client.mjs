// Server-side Supabase client using the service-role key. Run these scripts from your own
// computer only. The key bypasses all access rules: never commit it or put it in an app.
import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "node:fs";

if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env (see .env.example).");
  process.exit(1);
}
export const admin = createClient(url, key, { auth: { persistSession: false } });

export const phoneToLogin = (p) => `p${p.replace(/\D/g, "").slice(-10)}@pilot.dtm.invalid`;
export const code6 = () => String(Math.floor(100000 + Math.random() * 900000));
export const password = () => Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 8).toUpperCase() + "!7";

export async function createUser({ email, pass, meta }) {
  const { data, error } = await admin.auth.admin.createUser({ email, password: pass, email_confirm: true, user_metadata: meta });
  if (error) throw new Error(`${email}: ${error.message}`);
  return data.user;
}
