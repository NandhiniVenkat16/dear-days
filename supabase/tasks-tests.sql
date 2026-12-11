-- Dear Days: two-account tests for public.tasks. Use the same two user UUIDs as security-tests.sql.
-- Ends with an intentional error containing the results; everything is rolled back. Any FAIL = do not launch.
do $$
declare
  a uuid := 'REPLACE-WITH-USER-A-UUID';
  b uuid := 'REPLACE-WITH-USER-B-UUID';
  r text := ''; n int; ta uuid;
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  insert into public.tasks (title, task_date) values ('A task', current_date) returning id into ta;

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.tasks where id = ta;
  r := r || case when n = 0 then 'PASS' else 'FAIL' end || ' B cannot read A task' || E'\n';
  update public.tasks set title = 'hacked' where id = ta; get diagnostics n = row_count;
  r := r || case when n = 0 then 'PASS' else 'FAIL' end || ' B cannot update A task' || E'\n';
  delete from public.tasks where id = ta; get diagnostics n = row_count;
  r := r || case when n = 0 then 'PASS' else 'FAIL' end || ' B cannot delete A task' || E'\n';
  begin insert into public.tasks (user_id, title) values (a, 'forged');
    r := r || 'FAIL B inserted a task as A' || E'\n';
  exception when others then r := r || 'PASS B cannot insert a task as A' || E'\n'; end;
  begin insert into public.tasks (title, rescheduled_from) values ('x', ta);
    r := r || 'FAIL B linked to A task' || E'\n';
  exception when others then r := r || 'PASS B cannot link to A task' || E'\n'; end;

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  select count(*) into n from public.tasks where id = ta and title = 'A task';
  r := r || case when n = 1 then 'PASS' else 'FAIL' end || ' A task intact' || E'\n';

  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin perform 1 from public.tasks limit 1;
    r := r || 'FAIL anon can read tasks' || E'\n';
  exception when others then r := r || 'PASS anon cannot read tasks' || E'\n'; end;

  raise exception E'\n=== TASKS TESTS (rolled back) ===\n%', r;
end;
$$;
