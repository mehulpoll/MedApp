-- Pilot account creation inside the database, so no service-role key is needed anywhere.
--   private.create_user  — creates a confirmed email/password login (not reachable from the API)
--   admin_invite_patient — admins issue a 6-digit access code for a phone number

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.create_user(p_email text, p_password text, p_meta jsonb)
returns uuid language plpgsql security definer set search_path = auth, public, extensions as $$
declare uid uuid := gen_random_uuid();
begin
  if exists (select 1 from auth.users where email = lower(p_email)) then
    raise exception 'an account already exists for %', p_email;
  end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', lower(p_email),
          extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}'::jsonb, coalesce(p_meta, '{}'::jsonb), now(), now(),
          '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text, 'email',
          jsonb_build_object('sub', uid::text, 'email', lower(p_email), 'email_verified', true), now(), now(), now());
  return uid;
end $$;

create or replace function private.code6()
returns text language sql volatile set search_path = extensions as $$
  select lpad(((('x' || encode(gen_random_bytes(4), 'hex'))::bit(32)::bigint % 900000) + 100000)::text, 6, '0')
$$;

create or replace function public.admin_invite_patient(p_phone text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare digits text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10); code text;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  if length(digits) <> 10 then raise exception 'phone number must have 10 digits'; end if;
  code := private.code6();
  perform private.create_user('p' || digits || '@pilot.dtm.invalid', code,
                              jsonb_build_object('role', 'patient', 'phone', digits));
  return jsonb_build_object('phone', digits, 'code', code);
end $$;
revoke execute on function public.admin_invite_patient(text) from public, anon;
grant execute on function public.admin_invite_patient(text) to authenticated;
