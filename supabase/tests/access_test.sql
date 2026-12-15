\set ON_ERROR_STOP 0
-- users
insert into auth.users (id, raw_user_meta_data) values
 ('00000000-0000-0000-0000-0000000000a1','{"role":"patient","phone":"9000000001"}'),
 ('00000000-0000-0000-0000-0000000000a2','{"role":"patient"}'),
 ('00000000-0000-0000-0000-0000000000d1','{"role":"doctor"}'),
 ('00000000-0000-0000-0000-0000000000d2','{"role":"doctor"}'),
 ('00000000-0000-0000-0000-0000000000ad','{"role":"admin"}');
select id, role from profiles order by id;
update profiles set role='admin' where id='00000000-0000-0000-0000-0000000000ad';

create or replace function pg_temp.as_user(u text) returns void language plpgsql as $$ begin perform set_config('request.uid', u, false); end $$;
set role authenticated;

\echo '--- patient A registers + consents'
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
insert into consents (user_id, kind, version, accepted) values (auth.uid(),'research_analytics','v1',true);
select register_patient('Aarav Demo','1992-01-01','male','B+','Priya 9000000009',null) as reg \gset
select (:'reg'::jsonb->>'tag_id') as tag \gset
select (:'reg'::jsonb->>'patient_id') as pid \gset
insert into medical_items (patient_id, kind, name, severity) values (:'pid','allergy','Penicillin','severe');
select track('screen_view','patient','{"screen":"home"}');
\echo 'A sees own patients (expect 1):'
select count(*) from patients;

\echo '--- patient B cannot see A'
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select count(*) as b_sees_patients from patients;
select count(*) as b_sees_items from medical_items;
\echo 'B tries to insert item on A (expect error):'
insert into medical_items (patient_id, kind, name) values (:'pid','allergy','x');

\echo '--- doctor D applies (pending) -> cannot open'
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
insert into doctors (id, full_name, reg_no, council) values (auth.uid(),'Dr D','KMC-1','Karnataka');
select open_patient_by_tag(:'tag','nfc');
\echo 'D tries to self-approve (expect 0 rows / error):'
update doctors set status='approved' where id=auth.uid();
select status from doctors;

\echo '--- admin approves D'
select pg_temp.as_user('00000000-0000-0000-0000-0000000000ad');
select admin_review_doctor('00000000-0000-0000-0000-0000000000d1','approved','ok');
\echo 'admin sees patients (expect 0):'
select count(*) from patients;
select count(*) as admin_events from events;

\echo '--- D scans A tag'
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select count(*) as before_scan from patients;
select open_patient_by_tag(lower(:'tag'),'typed');
select count(*) as after_scan_patients, (select count(*) from medical_items) as items from patients;
select open_patient_by_tag('DTM-0000-0000','nfc');
select (select count(*) from access_grants) as grants, (select count(*) from scans) as scans;

\echo '--- doctor E (not applied) cannot see'
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d2');
select count(*) as e_patients from patients;
select open_patient_by_tag(:'tag','nfc');

\echo '--- A sees grant, sets 3 days, then revokes'
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select id as gid from access_grants limit 1 \gset
select (select full_name from doctors) as doctor_visible_to_patient;
select set_grant_period(:'gid', 3) is not null as period_set;
select revoke_grant(:'gid','visit_finished');
\echo '--- D after revoke (expect 0)'
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select count(*) as d_after_revoke from patients;
\echo '--- B tries to revoke A grant (expect error)'
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a2');
select revoke_grant(:'gid');
\echo '--- storage: D cannot read A records after revoke; A can'
reset role; insert into storage.objects (bucket_id, name) values ('records', :'pid' || '/x.pdf'); set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1'); select count(*) as d_objects from storage.objects;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1'); select count(*) as a_objects from storage.objects;
\echo '--- D creates own patient'
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select create_patient_by_doctor('Walk-in Demo',null,'female','O+',null,null) ? 'tag_id' as created;
select count(*) as d_patients_now from patients;
\echo '--- anon sees nothing'
reset role; set role anon; select pg_temp.as_user('');
select count(*) from patients;
