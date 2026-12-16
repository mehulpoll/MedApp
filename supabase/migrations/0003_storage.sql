-- Private storage buckets for uploads.
--   records/{patient_id}/{file}      prescriptions, lab reports (patients and doctors with access)
--   doctor-docs/{doctor_id}/{file}   licence, degree, photo ID (the doctor and admins only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('records', 'records', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  ('doctor-docs', 'doctor-docs', false, 10485760, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do nothing;

create or replace function public.path_uuid(p text)
returns uuid language plpgsql immutable as $$
begin
  return ((storage.foldername(p))[1])::uuid;
exception when others then
  return null;
end $$;
grant execute on function public.path_uuid(text) to authenticated;

create policy "records read" on storage.objects for select to authenticated
  using (bucket_id = 'records' and public.can_read_patient(public.path_uuid(name)));
create policy "records upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'records' and public.can_read_patient(public.path_uuid(name)));
create policy "records delete" on storage.objects for delete to authenticated
  using (bucket_id = 'records' and public.owns_patient(public.path_uuid(name)));

create policy "doctor docs read" on storage.objects for select to authenticated
  using (bucket_id = 'doctor-docs' and (public.path_uuid(name) = auth.uid() or public.is_admin()));
create policy "doctor docs upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'doctor-docs' and public.path_uuid(name) = auth.uid());
create policy "doctor docs delete" on storage.objects for delete to authenticated
  using (bucket_id = 'doctor-docs' and public.path_uuid(name) = auth.uid());
