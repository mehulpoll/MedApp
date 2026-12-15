-- App actions that need more than plain row access. All run as SECURITY DEFINER and check the caller.

-- ---------- Analytics ----------
-- Records a pseudonymous event if the caller has opted in to research analytics.
create or replace function public.track(p_name text, p_app text, p_props jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  r public.user_role := public.my_role();
  opted boolean;
begin
  if auth.uid() is null or r is null then return; end if;
  select accepted into opted from public.consents
   where user_id = auth.uid() and kind = 'research_analytics'
   order by created_at desc limit 1;
  if not coalesce(opted, false) then return; end if;
  insert into public.events (anon_id, role, app, name, props)
  values (
    encode(digest(auth.uid()::text || (select v from public.app_secrets where k = 'anon_salt'), 'sha256'), 'hex'),
    r, p_app, p_name, coalesce(p_props, '{}'::jsonb)
  );
end $$;

-- ---------- Patients ----------
create or replace function public.register_patient(
  p_full_name text, p_dob date, p_sex text, p_blood_group text,
  p_emergency_contact text, p_notes text, p_relation text default 'self')
returns jsonb language plpgsql security definer set search_path = public as $$
declare pid uuid; tid text;
begin
  if public.my_role() is distinct from 'patient' then raise exception 'only patient accounts can do this'; end if;
  insert into public.patients (owner_id, relation, full_name, dob, sex, blood_group, emergency_contact, notes)
  values (auth.uid(), coalesce(p_relation, 'self'), p_full_name, p_dob, p_sex, nullif(p_blood_group, ''),
          nullif(p_emergency_contact, ''), nullif(p_notes, ''))
  returning id into pid;
  tid := public.new_tag_id();
  insert into public.tags (id, patient_id, kind) values (tid, pid, 'nfc_wristband');
  return jsonb_build_object('patient_id', pid, 'tag_id', tid);
end $$;

create or replace function public.add_tag(p_patient uuid, p_kind public.tag_kind default 'nfc_sticker')
returns text language plpgsql security definer set search_path = public as $$
declare tid text;
begin
  if not public.owns_patient(p_patient) then raise exception 'not your profile'; end if;
  tid := public.new_tag_id();
  insert into public.tags (id, patient_id, kind) values (tid, p_patient, p_kind);
  return tid;
end $$;

create or replace function public.mark_tag_written(p_tag text)
returns void language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  select patient_id into pid from public.tags where id = p_tag;
  if pid is null or not public.can_read_patient(pid) then raise exception 'tag not found'; end if;
  update public.tags set written_at = now() where id = p_tag;
end $$;

-- ---------- Access grants ----------
create or replace function public.revoke_grant(p_grant uuid, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.access_grants g set revoked_at = now(), revoke_reason = p_reason
   where g.id = p_grant and g.revoked_at is null and public.owns_patient(g.patient_id);
  if not found then raise exception 'grant not found'; end if;
end $$;

create or replace function public.set_grant_period(p_grant uuid, p_days int)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare e timestamptz;
begin
  if p_days not between 1 and 365 then raise exception 'days must be between 1 and 365'; end if;
  update public.access_grants g set expires_at = g.granted_at + make_interval(days => p_days)
   where g.id = p_grant and g.revoked_at is null and public.owns_patient(g.patient_id)
  returning expires_at into e;
  if e is null then raise exception 'grant not found'; end if;
  return e;
end $$;

-- ---------- Doctors ----------
-- Open a patient by tag ID. Holding the tag ID is the patient's consent; a grant for the
-- patient's default access period is created if none is active.
create or replace function public.open_patient_by_tag(p_tag text, p_method public.scan_method)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  t public.tags%rowtype;
  pt public.patients%rowtype;
  g public.access_grants%rowtype;
begin
  if not public.is_approved_doctor() then
    return jsonb_build_object('status', 'not_verified');
  end if;
  select * into t from public.tags where id = upper(trim(p_tag)) and active;
  if not found then
    insert into public.scans (doctor_id, tag_id, method, success, failure_reason)
    values (auth.uid(), null, p_method, false, 'unknown_tag');
    return jsonb_build_object('status', 'unknown_tag');
  end if;
  select * into pt from public.patients where id = t.patient_id;
  select * into g from public.access_grants
   where patient_id = pt.id and doctor_id = auth.uid() and revoked_at is null and expires_at > now()
   order by expires_at desc limit 1;
  if not found then
    insert into public.access_grants (patient_id, doctor_id, expires_at, created_via)
    values (pt.id, auth.uid(), now() + make_interval(days => pt.default_access_days), 'tag_scan')
    returning * into g;
  end if;
  insert into public.scans (doctor_id, patient_id, tag_id, method, success)
  values (auth.uid(), pt.id, t.id, p_method, true);
  return jsonb_build_object('status', 'ok', 'patient_id', pt.id, 'expires_at', g.expires_at);
end $$;

create or replace function public.log_failed_scan(p_method public.scan_method, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_approved_doctor() then return; end if;
  insert into public.scans (doctor_id, method, success, failure_reason)
  values (auth.uid(), p_method, false, left(p_reason, 64));
end $$;

create or replace function public.create_patient_by_doctor(
  p_full_name text, p_dob date, p_sex text, p_blood_group text,
  p_emergency_contact text, p_notes text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare pid uuid; tid text;
begin
  if not public.is_approved_doctor() then raise exception 'doctor not verified'; end if;
  insert into public.patients (owner_id, relation, full_name, dob, sex, blood_group, emergency_contact, notes, created_by_doctor)
  values (null, 'self', p_full_name, p_dob, p_sex, nullif(p_blood_group, ''), nullif(p_emergency_contact, ''),
          nullif(p_notes, ''), auth.uid())
  returning id into pid;
  tid := public.new_tag_id();
  insert into public.tags (id, patient_id, kind) values (tid, pid, 'nfc_wristband');
  insert into public.access_grants (patient_id, doctor_id, expires_at, created_via)
  values (pid, auth.uid(), now() + interval '10 days', 'doctor_created');
  return jsonb_build_object('patient_id', pid, 'tag_id', tid);
end $$;

-- ---------- Admin ----------
create or replace function public.admin_review_doctor(p_doctor uuid, p_status public.doctor_status, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  if p_status = 'pending' then raise exception 'choose approved, needs_info or rejected'; end if;
  update public.doctors set status = p_status, review_note = p_note, reviewed_at = now(), reviewed_by = auth.uid()
   where id = p_doctor;
  if not found then raise exception 'doctor not found'; end if;
end $$;

-- Lock down: functions are callable by signed-in users only.
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
