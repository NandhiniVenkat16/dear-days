-- =====================================================================
-- Dear Days: two-account security tests
-- 1. Create two users in Dashboard -> Authentication -> Users
--    (Add user -> Create new user, tick Auto Confirm). Create them AFTER setup.sql.
-- 2. Paste their UUIDs below, run in the SQL Editor.
-- 3. The script ends with an intentional "error" that contains the results.
--    That error guarantees everything (test rows, test deletion) is rolled back.
-- Any FAIL = do NOT launch.
-- =====================================================================
do $$
declare
  a uuid := 'REPLACE-WITH-USER-A-UUID';
  b uuid := 'REPLACE-WITH-USER-B-UUID';
  r text := '';
  n int;
  fails int;
  a_entry uuid;
  b_entry uuid;
begin
  ---------------------------------------------------------------- static checks
  r := r || case when (select relrowsecurity from pg_class where oid = 'public.entries'::regclass)
                 then 'PASS' else 'FAIL' end || ' RLS enabled on entries' || E'\n';
  r := r || case when (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass)
                 then 'PASS' else 'FAIL' end || ' RLS enabled on profiles' || E'\n';
  r := r || case when (select not public from storage.buckets where id = 'entry-photos')
                 then 'PASS' else 'FAIL' end || ' bucket entry-photos is private' || E'\n';
  r := r || case when not has_table_privilege('anon', 'public.entries', 'select')
                  and not has_table_privilege('anon', 'public.profiles', 'select')
                 then 'PASS' else 'FAIL' end || ' anon has no table privileges' || E'\n';
  r := r || case when not has_function_privilege('anon', 'public.delete_my_account()', 'execute')
                  and has_function_privilege('authenticated', 'public.delete_my_account()', 'execute')
                 then 'PASS' else 'FAIL' end || ' delete_my_account: authenticated only' || E'\n';
  r := r || case when exists (select 1 from public.profiles where id = a)
                  and exists (select 1 from public.profiles where id = b)
                 then 'PASS' else 'FAIL' end || ' profile trigger created both profiles' || E'\n';

  ---------------------------------------------------------------- fixtures
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  insert into public.entries (entry_date, body, mood)
    values (current_date, 'A private entry', 'calm') returning id into a_entry;

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  insert into public.entries (entry_date, body, mood)
    values (current_date, 'B private entry', 'joyful') returning id into b_entry;

  reset role;
  insert into storage.objects (bucket_id, name, owner_id)
    values ('entry-photos', a::text || '/fixture.jpg', a::text);

  ---------------------------------------------------------------- acting as B
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);

  select count(*) into n from public.entries where id = a_entry;
  r := r || case when n = 0 then 'PASS' else 'FAIL' end || ' B cannot read A entry' || E'\n';

  select count(*) into n from public.entries;
  r := r || case when n = 1 then 'PASS' else 'FAIL' end || ' B sees only own entries (saw ' || n || ')' || E'\n';

  update public.entries set body = 'hacked' where id = a_entry;
  get diagnostics n = row_count;
  r := r || case when n = 0 then 'PASS' else 'FAIL' end || ' B cannot update A entry' || E'\n';

  delete from public.entries where id = a_entry;
  get diagnostics n = row_count;
  r := r || case when n = 0 then 'PASS' else 'FAIL' end || ' B cannot delete A entry' || E'\n';

  begin
    insert into public.entries (user_id, entry_date, body) values (a, current_date, 'forged');
    r := r || 'FAIL B inserted an entry as A' || E'\n';
  exception when others then
    r := r || 'PASS B cannot insert entry as A [' || sqlerrm || ']' || E'\n';
  end;

  begin
    update public.entries set user_id = a where id = b_entry;
    r := r || 'FAIL B reassigned own entry to A' || E'\n';
  exception when others then
    r := r || 'PASS B cannot change entry owner [' || sqlerrm || ']' || E'\n';
  end;

  begin
    insert into public.entries (entry_date, body, photo_path)
      values (current_date, 'x', a::text || '/fixture.jpg');
    r := r || 'FAIL B pointed photo_path at A folder' || E'\n';
  exception when others then
    r := r || 'PASS B cannot reference A photo path [' || sqlerrm || ']' || E'\n';
  end;

  select count(*) into n from public.profiles;
  r := r || case when n = 1 then 'PASS' else 'FAIL' end || ' B sees only own profile (saw ' || n || ')' || E'\n';

  update public.profiles set display_name = 'hacked' where id = a;
  get diagnostics n = row_count;
  r := r || case when n = 0 then 'PASS' else 'FAIL' end || ' B cannot update A profile' || E'\n';

  select count(*) into n from storage.objects
    where bucket_id = 'entry-photos' and name like a::text || '/%';
  r := r || case when n = 0 then 'PASS' else 'FAIL' end || ' B cannot list A photos' || E'\n';

  update storage.objects set name = b::text || '/stolen.jpg'
    where bucket_id = 'entry-photos' and name like a::text || '/%';
  get diagnostics n = row_count;
  r := r || case when n = 0 then 'PASS' else 'FAIL' end || ' B cannot modify A photos' || E'\n';

  begin
    insert into storage.objects (bucket_id, name, owner_id)
      values ('entry-photos', a::text || '/planted.jpg', b::text);
    r := r || 'FAIL B uploaded into A folder' || E'\n';
  exception when others then
    r := r || 'PASS B cannot upload into A folder [' || sqlerrm || ']' || E'\n';
  end;

  ---------------------------------------------------------------- acting as A
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);

  select count(*) into n from public.entries where id = a_entry and body = 'A private entry';
  r := r || case when n = 1 then 'PASS' else 'FAIL' end || ' A entry intact and readable by A' || E'\n';

  select count(*) into n from storage.objects
    where bucket_id = 'entry-photos' and name like a::text || '/%';
  r := r || case when n = 1 then 'PASS' else 'FAIL' end || ' A can see own photo' || E'\n';

  ---------------------------------------------------------------- acting as anon
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);

  begin
    perform 1 from public.entries limit 1;
    r := r || 'FAIL anon can read entries' || E'\n';
  exception when others then
    r := r || 'PASS anon cannot read entries [' || sqlerrm || ']' || E'\n';
  end;

  begin
    perform public.delete_my_account();
    r := r || 'FAIL anon can call delete_my_account' || E'\n';
  exception when others then
    r := r || 'PASS anon cannot call delete_my_account [' || sqlerrm || ']' || E'\n';
  end;

  ---------------------------------------------------------------- account deletion (A)
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform public.delete_my_account();
  reset role;

  r := r || case when not exists (select 1 from auth.users where id = a)
                  and not exists (select 1 from public.entries  where user_id = a)
                  and not exists (select 1 from public.profiles where id = a)
                 then 'PASS' else 'FAIL' end || ' delete_my_account removed A user, profile and entries' || E'\n';
  r := r || case when exists (select 1 from auth.users where id = b)
                  and exists (select 1 from public.entries where id = b_entry)
                 then 'PASS' else 'FAIL' end || ' B data untouched by A deletion' || E'\n';

  ---------------------------------------------------------------- report + rollback
  fails := (length(r) - length(replace(r, 'FAIL', ''))) / 4;
  raise exception E'\n=== DEAR DAYS SECURITY TESTS (all changes rolled back) ===\n%\nFAILURES: %', r, fails;
end;
$$;
