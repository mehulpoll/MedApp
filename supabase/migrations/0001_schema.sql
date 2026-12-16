-- DTM pilot schema
-- Security model:
--   * Patients (account holders) see and edit only the patient profiles they own (self + family).
--   * Doctors see a patient only while they hold an active, unrevoked, unexpired access grant,
--     or for patients they created themselves. A grant is created when a VERIFIED doctor opens
--     a patient with their tag ID (holding the tag ID = the patient's consent, explained on the
--     consent screen). The grant lasts the patient's default access period (10 days by default).
--   * Admins see doctor verification data and pseudonymous analytics. They never read patient
--     medical data; research numbers come from aggregate functions (0003_admin.sql).

create extension if not exists pgcrypto with schema extensions;

-- ---------- Types ----------
create type public.user_role as enum ('patient', 'doctor', 'admin');
create type public.doctor_status as enum ('pending', 'needs_info', 'approved', 'rejected');
create type public.record_kind as enum ('lab_report', 'prescription', 'scan', 'discharge', 'other');
create type public.record_source as enum ('camera', 'file', 'doctor');
create type public.item_kind as enum ('allergy', 'condition', 'medication', 'surgery', 'implant');
create type public.severity as enum ('mild', 'moderate', 'severe', 'life_threatening');
create type public.scan_method as enum ('nfc', 'typed');
create type public.tag_kind as enum ('nfc_wristband', 'nfc_card', 'nfc_sticker', 'qr_card');
create type public.doc_kind as enum ('licence', 'degree', 'photo_id', 'other');

-- ---------- Accounts ----------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  role        public.user_role not null,
  phone       text,
  is_demo     boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Create a profile automatically for every new auth user.
-- Role comes from user metadata set by the app or the pilot-invite script; never 'admin' from the client.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare r public.user_role;
begin
  r := case coalesce(new.raw_user_meta_data ->> 'role', 'patient')
         when 'doctor' then 'doctor'::public.user_role
         else 'patient'::public.user_role
       end;
  insert into public.profiles (id, role, phone, is_demo)
  values (new.id, r, new.raw_user_meta_data ->> 'phone',
          coalesce((new.raw_user_meta_data ->> 'is_demo')::boolean, false));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Patients ----------
create table public.patients (
  id                   uuid primary key default gen_random_uuid(),
  owner_id             uuid references public.profiles (id) on delete cascade,  -- null when created by a doctor
  relation             text not null default 'self',                            -- self, spouse, parent, child, sibling, other
  full_name            text not null check (length(full_name) between 1 and 120),
  dob                  date,
  sex                  text check (sex in ('female', 'male', 'other', 'prefer_not')),
  blood_group          text check (blood_group in ('A+','A-','B+','B-','AB+','AB-','O+','O-','unknown')),
  weight_kg            numeric(5,1),
  emergency_contact    text,
  notes                text,
  emergency_access     boolean not null default false,
  default_access_days  int not null default 10 check (default_access_days between 1 and 365),
  created_by_doctor    uuid references public.profiles (id) on delete set null,
  created_at           timestamptz not null default now(),
  check (owner_id is not null or created_by_doctor is not null)
);
create unique index patients_one_self_per_owner on public.patients (owner_id) where relation = 'self';

create table public.medical_items (
  id          uuid primary key default gen_random_uuid(),
  patient_id  uuid not null references public.patients (id) on delete cascade,
  kind        public.item_kind not null,
  name        text not null,
  detail      text,
  severity    public.severity,
  since       text,
  added_by    uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

create table public.records (
  id           uuid primary key default gen_random_uuid(),
  patient_id   uuid not null references public.patients (id) on delete cascade,
  kind         public.record_kind not null,
  title        text not null,
  issued_by    text,
  issued_on    date,
  file_path    text,                -- storage path in the 'records' bucket
  source       public.record_source not null default 'file',
  uploaded_by  uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now()
);

create table public.prescriptions (
  id           uuid primary key default gen_random_uuid(),
  patient_id   uuid not null references public.patients (id) on delete cascade,
  doctor_name  text not null,
  specialty    text,
  issued_on    date not null default current_date,
  active       boolean not null default true,
  items        jsonb not null default '[]'::jsonb,   -- [{name, dose, schedule, duration, timing}]
  record_id    uuid references public.records (id) on delete set null,
  created_at   timestamptz not null default now()
);

create table public.visits (
  id           uuid primary key default gen_random_uuid(),
  patient_id   uuid not null references public.patients (id) on delete cascade,
  doctor_name  text not null,
  specialty    text,
  hospital     text,
  visit_date   date not null,
  reason       text,
  notes        text,
  created_at   timestamptz not null default now()
);

-- ---------- Tags ----------
create table public.tags (
  id          text primary key check (id ~ '^DTM-[0-9]{4}-[0-9]{4}$'),
  patient_id  uuid not null references public.patients (id) on delete cascade,
  kind        public.tag_kind not null default 'nfc_wristband',
  active      boolean not null default true,
  written_at  timestamptz,          -- when the ID was written to a physical NFC tag
  created_at  timestamptz not null default now()
);

create or replace function public.new_tag_id()
returns text language plpgsql volatile set search_path = public as $$
declare candidate text;
begin
  loop
    candidate := 'DTM-' || lpad((floor(random() * 10000))::int::text, 4, '0')
                 || '-' || lpad((floor(random() * 10000))::int::text, 4, '0');
    exit when not exists (select 1 from public.tags where id = candidate);
  end loop;
  return candidate;
end $$;

-- ---------- Doctors ----------
create table public.doctors (
  id               uuid primary key references public.profiles (id) on delete cascade,
  full_name        text not null,
  email            text,
  phone            text,
  reg_no           text not null,
  council          text not null,
  year_registered  int check (year_registered between 1950 and 2100),
  specialization   text,
  hospital         text,
  status           public.doctor_status not null default 'pending',
  submitted_at     timestamptz not null default now(),
  reviewed_at      timestamptz,
  reviewed_by      uuid references public.profiles (id) on delete set null,
  review_note      text
);

create table public.doctor_documents (
  id           uuid primary key default gen_random_uuid(),
  doctor_id    uuid not null references public.doctors (id) on delete cascade,
  kind         public.doc_kind not null,
  file_path    text not null,         -- storage path in the 'doctor-docs' bucket
  file_name    text not null,
  size_bytes   int,
  uploaded_at  timestamptz not null default now()
);

-- ---------- Access ----------
create table public.access_grants (
  id             uuid primary key default gen_random_uuid(),
  patient_id     uuid not null references public.patients (id) on delete cascade,
  doctor_id      uuid not null references public.doctors (id) on delete cascade,
  granted_at     timestamptz not null default now(),
  expires_at     timestamptz not null,
  revoked_at     timestamptz,
  revoke_reason  text,
  created_via    text not null default 'tag_scan' check (created_via in ('tag_scan', 'doctor_created', 'patient_share'))
);
create index access_grants_lookup on public.access_grants (doctor_id, patient_id);

create table public.scans (
  id              bigint generated always as identity primary key,
  doctor_id       uuid not null references public.doctors (id) on delete cascade,
  patient_id      uuid references public.patients (id) on delete set null,
  tag_id          text,
  method          public.scan_method not null,
  success         boolean not null,
  failure_reason  text,
  created_at      timestamptz not null default now()
);

-- ---------- Consent & analytics ----------
create table public.consents (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('terms', 'privacy', 'tag_sharing', 'research_analytics', 'doctor_declaration')),
  version     text not null,
  accepted    boolean not null,
  created_at  timestamptz not null default now()
);

-- Pseudonymous product analytics. No names, phones, tag IDs or medical values go in here.
create table public.events (
  id          bigint generated always as identity primary key,
  anon_id     text not null,
  role        public.user_role not null,
  app         text not null check (app in ('patient', 'doctor', 'admin')),
  name        text not null check (name ~ '^[a-z0-9_]{2,64}$'),
  props       jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index events_name_time on public.events (name, created_at);

create table public.app_secrets (k text primary key, v text not null);
insert into public.app_secrets (k, v) values ('anon_salt', encode(extensions.gen_random_bytes(32), 'hex'));

-- ---------- Helper predicates (security definer so policies don't recurse) ----------
create or replace function public.my_role()
returns public.user_role language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_approved_doctor()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.doctors where id = auth.uid() and status = 'approved')
$$;

create or replace function public.owns_patient(p uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.patients where id = p and owner_id = auth.uid())
$$;

create or replace function public.doctor_can_view(p uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_approved_doctor() and (
    exists (select 1 from public.access_grants g
            where g.patient_id = p and g.doctor_id = auth.uid()
              and g.revoked_at is null and g.expires_at > now())
    or exists (select 1 from public.patients where id = p and created_by_doctor = auth.uid())
  )
$$;

create or replace function public.can_read_patient(p uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.owns_patient(p) or public.doctor_can_view(p)
$$;

-- ---------- Row level security ----------
alter table public.profiles         enable row level security;
alter table public.patients         enable row level security;
alter table public.medical_items    enable row level security;
alter table public.records          enable row level security;
alter table public.prescriptions    enable row level security;
alter table public.visits           enable row level security;
alter table public.tags             enable row level security;
alter table public.doctors          enable row level security;
alter table public.doctor_documents enable row level security;
alter table public.access_grants    enable row level security;
alter table public.scans            enable row level security;
alter table public.consents         enable row level security;
alter table public.events           enable row level security;
alter table public.app_secrets      enable row level security;  -- no policies: nobody reads it via the API

create policy "own profile" on public.profiles for select using (id = auth.uid() or public.is_admin());

-- patients
create policy "read patients" on public.patients for select using (public.can_read_patient(id));
create policy "owner inserts" on public.patients for insert with check (owner_id = auth.uid() and public.my_role() = 'patient');
create policy "owner updates" on public.patients for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owner deletes family" on public.patients for delete using (owner_id = auth.uid() and relation <> 'self');

-- medical data: owners read/write; doctors with access read and add
do $$
declare t text;
begin
  foreach t in array array['medical_items', 'records', 'prescriptions', 'visits'] loop
    execute format('create policy "read %1$s" on public.%1$I for select using (public.can_read_patient(patient_id))', t);
    execute format('create policy "write %1$s" on public.%1$I for insert with check (public.can_read_patient(patient_id))', t);
    execute format('create policy "update %1$s" on public.%1$I for update using (public.owns_patient(patient_id)) with check (public.owns_patient(patient_id))', t);
    execute format('create policy "delete %1$s" on public.%1$I for delete using (public.owns_patient(patient_id))', t);
  end loop;
end $$;

-- tags: owners and viewing doctors read; owners deactivate. Creation goes through functions.
create policy "read tags" on public.tags for select using (public.can_read_patient(patient_id));
create policy "owner updates tags" on public.tags for update using (public.owns_patient(patient_id)) with check (public.owns_patient(patient_id));

-- doctors
create policy "doctor reads self, admin reads all" on public.doctors for select
  using (id = auth.uid() or public.is_admin());
create policy "doctor applies" on public.doctors for insert
  with check (id = auth.uid() and public.my_role() = 'doctor' and status = 'pending');
create policy "doctor edits own application while not approved" on public.doctors for update
  using (id = auth.uid() and status in ('pending', 'needs_info'))
  with check (id = auth.uid() and status in ('pending', 'needs_info'));
-- Patients can see the name/specialty of doctors who hold a grant on their records (for the Permissions screen)
create policy "patients see doctors with access" on public.doctors for select using (
  exists (select 1 from public.access_grants g join public.patients p on p.id = g.patient_id
          where g.doctor_id = doctors.id and p.owner_id = auth.uid())
);

create policy "doctor docs read" on public.doctor_documents for select using (doctor_id = auth.uid() or public.is_admin());
create policy "doctor docs insert" on public.doctor_documents for insert with check (doctor_id = auth.uid());
create policy "doctor docs delete" on public.doctor_documents for delete using (doctor_id = auth.uid());

-- grants: patient owners and the doctor can read. Changes go through revoke_grant / set_grant_period.
create policy "read grants" on public.access_grants for select
  using (doctor_id = auth.uid() or public.owns_patient(patient_id));

-- scans: doctor reads own; patient owners see scans of their profiles (activity)
create policy "read scans" on public.scans for select
  using (doctor_id = auth.uid() or (patient_id is not null and public.owns_patient(patient_id)));

create policy "own consents read" on public.consents for select using (user_id = auth.uid());
create policy "own consents insert" on public.consents for insert with check (user_id = auth.uid());

create policy "admin reads events" on public.events for select using (public.is_admin());
