-- Research numbers for the admin console. Admins never read patient rows: these functions
-- return counts, rates and time series only. Small groups (< 5) are masked in the console.
-- Day boundaries use India time.

create or replace function public.admin_dashboard(p_days int default 30, p_include_demo boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  since timestamptz := now() - make_interval(days => p_days);
  prev  timestamptz := now() - make_interval(days => 2 * p_days);
  salt  text := (select v from app_secrets where k = 'anon_salt');
  out   jsonb := '{}'::jsonb;
begin
  if not is_admin() then raise exception 'admins only'; end if;

  -- people in scope (demo accounts optional, admins never)
  drop table if exists pg_temp.u; create temp table u on commit drop as
    select p.id, p.role, p.created_at, encode(digest(p.id::text || salt, 'sha256'), 'hex') as anon
    from profiles p where p.role <> 'admin' and (p_include_demo or not p.is_demo);
  drop table if exists pg_temp.ev; create temp table ev on commit drop as
    select e.* from events e join u on u.anon = e.anon_id;
  drop table if exists pg_temp.pt; create temp table pt on commit drop as
    select pa.* from patients pa where pa.owner_id in (select id from u)
       or pa.created_by_doctor in (select id from u);
  drop table if exists pg_temp.gr; create temp table gr on commit drop as
    select g.* from access_grants g where g.patient_id in (select id from pt) and g.doctor_id in (select id from u);
  drop table if exists pg_temp.sc; create temp table sc on commit drop as
    select s.* from scans s where s.doctor_id in (select id from u);

  -- ---------- Overview ----------
  out := out || jsonb_build_object('overview', jsonb_build_object(
    'active_users',      (select count(distinct anon_id) from ev where created_at >= since),
    'active_users_prev', (select count(distinct anon_id) from ev where created_at >= prev and created_at < since),
    'signups_patients',  (select count(*) from u where role = 'patient' and created_at >= since),
    'signups_doctors',   (select count(*) from u where role = 'doctor' and created_at >= since),
    'signups_prev',      (select count(*) from u where created_at >= prev and created_at < since),
    'patients_total',    (select count(*) from u where role = 'patient'),
    'doctors_total',     (select count(*) from u where role = 'doctor'),
    'patients_sharing',  (select count(distinct pt.owner_id) from gr join pt on pt.id = gr.patient_id where pt.owner_id is not null),
    'patients_with_profile', (select count(distinct owner_id) from pt where relation = 'self' and owner_id is not null),
    'scans',             (select count(*) from sc where success and created_at >= since),
    'scans_prev',        (select count(*) from sc where success and created_at >= prev and created_at < since),
    'active_doctors',    (select count(distinct doctor_id) from sc where created_at >= since),
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'patients', coalesce(x.pa, 0), 'doctors', coalesce(x.dr, 0)) order by d), '[]')
      from generate_series((now() at time zone 'Asia/Kolkata')::date - (p_days - 1), (now() at time zone 'Asia/Kolkata')::date, interval '1 day') d
      left join (
        select (created_at at time zone 'Asia/Kolkata')::date as day,
               count(distinct anon_id) filter (where role = 'patient') as pa,
               count(distinct anon_id) filter (where role = 'doctor') as dr
        from ev where created_at >= since group by 1) x on x.day = d::date),
    'features', (
      select coalesce(jsonb_agg(jsonb_build_object('screen', screen, 'users', n) order by n desc), '[]') from (
        select props ->> 'screen' as screen, count(distinct anon_id) as n
        from ev where app = 'patient' and name = 'screen_view' and created_at >= since group by 1) f),
    'patients_active', (select count(distinct anon_id) from ev where app = 'patient' and created_at >= since),
    'scan_methods', (select jsonb_build_object('nfc', count(*) filter (where method = 'nfc'), 'typed', count(*) filter (where method = 'typed'))
                     from sc where success and created_at >= since)
  ));

  -- ---------- Funnels (all time, so the pilot cohort is complete) ----------
  out := out || jsonb_build_object('funnels', jsonb_build_object(
    'patient', jsonb_build_array(
      jsonb_build_object('step', 'Invited / signed in', 'n', (select count(*) from u where role = 'patient')),
      jsonb_build_object('step', 'Gave consent', 'n', (select count(distinct c.user_id) from consents c join u on u.id = c.user_id where u.role = 'patient' and c.kind = 'terms' and c.accepted)),
      jsonb_build_object('step', 'Created Medical ID', 'n', (select count(distinct owner_id) from pt where relation = 'self' and owner_id is not null)),
      jsonb_build_object('step', 'Added a record', 'n', (select count(distinct pt.owner_id) from records r join pt on pt.id = r.patient_id where r.source <> 'doctor' and pt.owner_id is not null)),
      jsonb_build_object('step', 'Opened by a doctor', 'n', (select count(distinct pt.owner_id) from gr join pt on pt.id = gr.patient_id where pt.owner_id is not null))
    ),
    'doctor', jsonb_build_array(
      jsonb_build_object('step', 'Created account', 'n', (select count(*) from u where role = 'doctor')),
      jsonb_build_object('step', 'Submitted licence', 'n', (select count(*) from doctors d join u on u.id = d.id)),
      jsonb_build_object('step', 'Approved', 'n', (select count(*) from doctors d join u on u.id = d.id where d.status = 'approved')),
      jsonb_build_object('step', 'First tag scan', 'n', (select count(distinct doctor_id) from sc where success)),
      jsonb_build_object('step', 'Opened 3+ patients', 'n', (select count(*) from (select doctor_id from sc where success group by 1 having count(distinct patient_id) >= 3) t))
    ),
    'family', jsonb_build_object(
      'accounts_with_family', (select count(distinct owner_id) from pt where relation <> 'self' and owner_id is not null),
      'family_profiles', (select count(*) from pt where relation <> 'self' and owner_id is not null)),
    'record_sources', (select jsonb_object_agg(source, n) from (select r.source::text, count(*) n from records r join pt on pt.id = r.patient_id group by 1) t),
    'median_hours_to_first_record', (
      select round(extract(epoch from percentile_cont(0.5) within group (order by first_rec - joined)) / 3600)
      from (select u.created_at joined, min(r.created_at) first_rec from u join pt on pt.owner_id = u.id join records r on r.patient_id = pt.id
            where r.source <> 'doctor' group by u.id, u.created_at) t)
  ));

  -- ---------- Trust & privacy ----------
  out := out || jsonb_build_object('trust', jsonb_build_object(
    'grants', (select count(*) from gr),
    'kept_default', (select count(*) from gr join pt on pt.id = gr.patient_id
                     where gr.revoked_at is null and round(extract(epoch from gr.expires_at - gr.granted_at) / 86400) = pt.default_access_days),
    'revoked', (select count(*) from gr where revoked_at is not null),
    'profiles', (select count(*) from pt where owner_id is not null),
    'emergency_on', (select count(*) from pt where owner_id is not null and emergency_access),
    'periods', (select coalesce(jsonb_object_agg(bucket, n), '{}') from (
        select case d when 3 then '3' when 7 then '7' when 10 then '10' when 30 then '30' else 'other' end bucket, count(*) n
        from (select round(extract(epoch from expires_at - granted_at) / 86400)::int d from gr) t group by 1) b),
    'default_days', (select coalesce(jsonb_object_agg(default_access_days, n), '{}') from (
        select default_access_days, count(*) n from pt where owner_id is not null group by 1) t),
    'time_to_revoke', (select coalesce(jsonb_object_agg(bucket, n), '{}') from (
        select case when h < 1 then '<1h' when h < 24 then '1-24h' when h < 72 then '1-3d' when h < 168 then '3-7d' else '>7d' end bucket, count(*) n
        from (select extract(epoch from revoked_at - granted_at) / 3600 h from gr where revoked_at is not null) t group by 1) b),
    'revoke_reasons', (select coalesce(jsonb_object_agg(coalesce(revoke_reason, 'No reason'), n), '{}') from (
        select revoke_reason, count(*) n from gr where revoked_at is not null group by 1) t),
    'analytics_optin', (
        select jsonb_build_object('patient_yes', count(*) filter (where role = 'patient' and acc), 'patient_n', count(*) filter (where role = 'patient'),
                                  'doctor_yes', count(*) filter (where role = 'doctor' and acc), 'doctor_n', count(*) filter (where role = 'doctor'))
        from (select distinct on (c.user_id) u.role, c.accepted acc from consents c join u on u.id = c.user_id
              where c.kind = 'research_analytics' order by c.user_id, c.created_at desc) t)
  ));

  -- ---------- Retention: weekly cohorts by first active week ----------
  out := out || jsonb_build_object('retention', (
    with first as (select anon_id, min(date_trunc('week', created_at at time zone 'Asia/Kolkata')) wk from ev group by 1),
         act as (select distinct anon_id, date_trunc('week', created_at at time zone 'Asia/Kolkata') wk from ev)
    select coalesce(jsonb_agg(jsonb_build_object('week', c.wk::date, 'size', c.size, 'weeks', c.weeks) order by c.wk), '[]') from (
      select f.wk, count(distinct f.anon_id) size,
        (select jsonb_agg(coalesce(x.n, 0) order by k) from generate_series(0, 7) k
           left join lateral (select count(distinct a.anon_id) n from act a join first f2 on f2.anon_id = a.anon_id
                              where f2.wk = f.wk and a.wk = f.wk + make_interval(weeks => k)) x on true
           where f.wk + make_interval(weeks => k) <= date_trunc('week', now() at time zone 'Asia/Kolkata')) weeks
      from first f where f.wk >= date_trunc('week', now() at time zone 'Asia/Kolkata') - interval '7 weeks' group by f.wk) c
  ));
  out := jsonb_set(out, '{retention_summary}', jsonb_build_object(
    'returning', (select count(*) from (select anon_id from ev where created_at >= since group by 1 having count(distinct (created_at at time zone 'Asia/Kolkata')::date) >= 2) t),
    'active', (select count(distinct anon_id) from ev where created_at >= since)));

  -- ---------- Doctor usage ----------
  out := out || jsonb_build_object('doctors', jsonb_build_object(
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'nfc', coalesce(x.nfc, 0), 'typed', coalesce(x.typed, 0), 'failed', coalesce(x.failed, 0)) order by d), '[]')
      from generate_series((now() at time zone 'Asia/Kolkata')::date - (p_days - 1), (now() at time zone 'Asia/Kolkata')::date, interval '1 day') d
      left join (select (created_at at time zone 'Asia/Kolkata')::date as day,
                        count(*) filter (where success and method = 'nfc') nfc, count(*) filter (where success and method = 'typed') typed,
                        count(*) filter (where not success) failed
                 from sc where created_at >= since group by 1) x on x.day = d::date),
    'failures', (select coalesce(jsonb_object_agg(coalesce(failure_reason, 'other'), n), '{}') from (
        select failure_reason, count(*) n from sc where not success and created_at >= since group by 1) t),
    'hours', (select coalesce(jsonb_agg(jsonb_build_object('hour', h, 'n', coalesce(x.n, 0)) order by h), '[]')
              from generate_series(0, 23) h left join (
                select extract(hour from created_at at time zone 'Asia/Kolkata')::int hr, count(*) n from sc where success and created_at >= since group by 1) x on x.hr = h),
    'per_doctor', (select coalesce(jsonb_agg(n order by n desc), '[]') from (select count(*) n from sc where success and created_at >= since group by doctor_id) t),
    'prescriptions', (select count(*) from prescriptions r join pt on pt.id = r.patient_id where r.created_at >= since
                      and exists (select 1 from doctors d where d.full_name = r.doctor_name and d.id in (select id from u))),
    'patients_created', (select count(*) from pt where created_by_doctor is not null and created_at >= since),
    'doctor_uploads', (select count(*) from records r join pt on pt.id = r.patient_id where r.source = 'doctor' and r.created_at >= since),
    'viewed_with_allergies', (select count(*) filter (where (props ->> 'allergies')::boolean) from ev where name = 'patient_viewed' and created_at >= since),
    'views', (select count(*) from ev where name = 'patient_viewed' and created_at >= since),
    'nfc_writes', (select count(*) filter (where (props ->> 'success')::boolean) from ev where name = 'tag_written_nfc' and created_at >= since),
    'nfc_write_attempts', (select count(*) from ev where name = 'tag_written_nfc' and created_at >= since)
  ));

  out := out || jsonb_build_object('generated_at', now(), 'days', p_days, 'include_demo', p_include_demo);
  return out;
end $$;

-- Pilot accounts list for the console (no medical data).
create or replace function public.admin_pilot_users(p_include_demo boolean default true)
returns table (id uuid, role user_role, phone text, email text, is_demo boolean, joined timestamptz,
               consented boolean, has_profile boolean, family int, last_sign_in timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.role, p.phone, case when p.role = 'patient' then null else au.email::text end, p.is_demo, p.created_at,
         exists (select 1 from consents c where c.user_id = p.id and c.kind = 'terms' and c.accepted),
         exists (select 1 from patients x where x.owner_id = p.id and x.relation = 'self') or exists (select 1 from doctors d where d.id = p.id),
         (select count(*)::int from patients x where x.owner_id = p.id and x.relation <> 'self'),
         au.last_sign_in_at
  from profiles p join auth.users au on au.id = p.id
  where is_admin() and (p_include_demo or not p.is_demo)
  order by p.created_at desc
$$;

revoke execute on function public.admin_dashboard(int, boolean), public.admin_pilot_users(boolean) from public, anon;
grant execute on function public.admin_dashboard(int, boolean), public.admin_pilot_users(boolean) to authenticated;
