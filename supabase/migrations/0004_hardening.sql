-- Fixes from the Supabase security advisor.
-- Trigger function is never called through the API.
revoke execute on function public.handle_new_user() from authenticated, anon, public;
-- Pin search_path on the storage path helper.
alter function public.path_uuid(text) set search_path = public, storage;
