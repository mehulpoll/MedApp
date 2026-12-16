# MedApp (DTM) — pilot apps

Three web apps for a 10–20 person pilot, sharing one Supabase backend.

| App | Folder | Who | Runs on |
|---|---|---|---|
| Patient app | `apps/patient` | Patients | Phone browser, add to home screen |
| Doctor app (MedTag) | `apps/doctor` | Doctors | Android Chrome for NFC; any browser with typed tag IDs |
| Admin console | `apps/admin` | DTM team | Desktop browser |

Everything in the pilot uses **dummy data**. Users see a consent screen before signing up.

## How access works

- **Patients** see and edit only their own profile and family members.
- **Doctors** must upload their licence and be approved in the admin console before they can open anyone.
- A verified doctor opens a patient by tapping their NFC tag or typing the tag ID. That gives them access for the patient's
  access period (10 days by default). The patient can shorten it or revoke it at any time.
- **Admins** review doctors and see anonymous usage analytics. They cannot read patient records.

These rules are enforced inside the database (`supabase/migrations`), not just in the apps.
`supabase/tests/access_test.sql` checks them (run with `scripts/test-db.sh` against an empty local Postgres).

## Sign-in during the pilot

There's no SMS provider yet. Each pilot patient gets a 6-digit access code from `scripts/invite.mjs`,
and the app asks for phone number + code. Doctors sign up with email and password.

## Setup

1. Create a Supabase project (region: **Mumbai**). In *Authentication → Providers → Email*, turn **off** "Confirm email".
2. Run the SQL files in `supabase/migrations` in order (SQL editor, or `supabase db push`).
3. Copy `.env.example` to `.env` and fill in the project URL and service-role key (never commit it).
4. Create your admin login and the demo accounts:
   ```bash
   pnpm install
   node scripts/invite.mjs admin you@example.com
   node scripts/seed-demo.mjs
   ```
5. Invite pilot patients: `node scripts/invite.mjs patient 98765 43210`
6. Each app needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (see `apps/*/.env.example`).
   Run locally with `pnpm dev:patient` (port 3001), `pnpm dev:doctor` (3002), `pnpm dev:admin` (3003).

## Deploying

Create three Vercel projects from this repository, with root directories `apps/patient`, `apps/doctor`
and `apps/admin`, and the two environment variables above.
