-- =====================================================================
-- Dear Days: Supabase setup (idempotent, safe to re-run)
-- Run once in: Dashboard -> SQL Editor (runs as postgres).
-- Run this BEFORE creating any users, so the profile trigger covers them.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) <= 50),
  timezone     text not null default 'UTC' check (char_length(timezone) <= 64),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid()
              references auth.users (id) on delete cascade,
  entry_date  date not null,  -- the user's LOCAL date; always sent by the client
  title       text check (title is null or char_length(title) <= 150),
  body        text not null check (char_length(body) between 1 and 20000),
  mood        text check (mood in ('joyful','calm','grateful','excited',
                                   'tired','anxious','sad','angry')),
  prompt_id   smallint check (prompt_id between 0 and 365),
  photo_path  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- a photo pointer can only reference the owner's own storage folder
  constraint entries_photo_path_chk check (
    photo_path is null or (
      char_length(photo_path) <= 200
      and photo_path like user_id::text || '/%'
      and photo_path not like '%..%'
    )
  )
);

-- Timeline, calendar and recap queries all filter by user + date.
create index if not exists entries_user_date_idx
  on public.entries (user_id, entry_date desc, created_at desc);

-- ---------------------------------------------------------------------
-- 2. TRIGGERS
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists entries_set_updated_at  on public.entries;
create trigger entries_set_updated_at
  before update on public.entries
  for each row execute function public.set_updated_at();

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create a profile row automatically for every new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(left(trim(new.raw_user_meta_data ->> 'display_name'), 50), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Trigger functions must never be callable through the API.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.set_updated_at()  from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 3. TABLE PRIVILEGES (least privilege, on top of RLS)
-- ---------------------------------------------------------------------
revoke all on public.profiles, public.entries from anon;
revoke all on public.profiles, public.entries from authenticated;

grant select                                   on public.profiles to authenticated;
grant insert (id, display_name, timezone)      on public.profiles to authenticated;
grant update (display_name, timezone)          on public.profiles to authenticated;

grant select, delete                           on public.entries  to authenticated;
grant insert (id, user_id, entry_date, title, body, mood, prompt_id, photo_path)
                                               on public.entries  to authenticated;
grant update (entry_date, title, body, mood, photo_path)
                                               on public.entries  to authenticated;

-- ---------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (tables)
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.entries  enable row level security;

-- profiles
drop policy if exists profiles_select_own on public.profiles;
drop policy if exists profiles_insert_own on public.profiles;
drop policy if exists profiles_update_own on public.profiles;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (id = (select auth.uid()));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
-- No DELETE policy: profiles are removed only by account deletion (cascade).

-- entries
drop policy if exists entries_select_own on public.entries;
drop policy if exists entries_insert_own on public.entries;
drop policy if exists entries_update_own on public.entries;
drop policy if exists entries_delete_own on public.entries;

create policy entries_select_own on public.entries
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy entries_insert_own on public.entries
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy entries_update_own on public.entries
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy entries_delete_own on public.entries
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 5. PRIVATE PHOTO STORAGE
-- Object path convention: {user_id}/{entry_id}.{jpg|png|webp}
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('entry-photos', 'entry-photos', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public             = false,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists photos_select_own on storage.objects;
drop policy if exists photos_insert_own on storage.objects;
drop policy if exists photos_update_own on storage.objects;
drop policy if exists photos_delete_own on storage.objects;

create policy photos_select_own on storage.objects
  for select to authenticated
  using (bucket_id = 'entry-photos'
         and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy photos_insert_own on storage.objects
  for insert to authenticated
  with check (bucket_id = 'entry-photos'
              and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy photos_update_own on storage.objects
  for update to authenticated
  using (bucket_id = 'entry-photos'
         and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'entry-photos'
              and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy photos_delete_own on storage.objects
  for delete to authenticated
  using (bucket_id = 'entry-photos'
         and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------
-- 6. SECURE ACCOUNT DELETION
-- Deletes ONLY the caller. Cascades to profiles + entries.
-- Photos: the client must remove {uid}/* via the Storage API BEFORE
-- calling this (Supabase blocks direct SQL deletes on storage tables).
-- ---------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon, authenticated;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------------
-- 7. QUICK VERIFICATION (result grid should show: true, true, false)
-- ---------------------------------------------------------------------
select 'rls_profiles' as check, relrowsecurity::text as value
  from pg_class where oid = 'public.profiles'::regclass
union all
select 'rls_entries', relrowsecurity::text
  from pg_class where oid = 'public.entries'::regclass
union all
select 'bucket_is_public', public::text
  from storage.buckets where id = 'entry-photos';
