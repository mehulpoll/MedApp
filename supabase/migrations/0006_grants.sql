-- Newer Supabase projects don't grant table access to API roles automatically.
-- Signed-in users get only the operations the app uses; row level security decides which rows.
-- Signed-out visitors (anon) get nothing.
grant usage on schema public to authenticated;

grant select on all tables in schema public to authenticated;
revoke all on public.app_secrets from authenticated, anon;

grant insert on public.patients, public.medical_items, public.records, public.prescriptions, public.visits,
                public.doctors, public.doctor_documents, public.consents to authenticated;
grant update on public.patients, public.medical_items, public.records, public.prescriptions, public.visits,
                public.tags, public.doctors to authenticated;
grant delete on public.patients, public.medical_items, public.records, public.prescriptions, public.visits,
                public.doctor_documents to authenticated;
grant usage on all sequences in schema public to authenticated;
