-- Dear Days: planner tasks. Run once in Supabase SQL Editor AFTER setup.sql. Safe to re-run.
-- Adds ONE new table. Existing tables (profiles, entries) are not changed.
create table if not exists public.tasks (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title            text not null check (char_length(title) between 1 and 150),
  task_date        date,                       -- null = unscheduled
  start_time       time,
  end_time         time,
  notes            text check (notes is null or char_length(notes) <= 2000),
  priority         text not null default 'medium' check (priority in ('high','medium','low')),
  status           text not null default 'pending' check (status in ('pending','completed','partial','not_done')),
  rescheduled_from uuid references public.tasks (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint tasks_time_chk check (end_time is null or (start_time is not null and end_time > start_time))
);

create index if not exists tasks_user_date_idx   on public.tasks (user_id, task_date, start_time);
create index if not exists tasks_user_status_idx on public.tasks (user_id, status);

drop trigger if exists tasks_set_updated_at on public.tasks;
create trigger tasks_set_updated_at before update on public.tasks
  for each row execute function public.set_updated_at();   -- function created by setup.sql

revoke all on public.tasks from anon;
revoke all on public.tasks from authenticated;
grant select, delete on public.tasks to authenticated;
grant insert (id, user_id, title, task_date, start_time, end_time, notes, priority, status, rescheduled_from)
  on public.tasks to authenticated;
grant update (title, task_date, start_time, end_time, notes, priority, status)
  on public.tasks to authenticated;

alter table public.tasks enable row level security;
drop policy if exists tasks_select_own on public.tasks;
drop policy if exists tasks_insert_own on public.tasks;
drop policy if exists tasks_update_own on public.tasks;
drop policy if exists tasks_delete_own on public.tasks;

create policy tasks_select_own on public.tasks for select to authenticated
  using (user_id = (select auth.uid()));
create policy tasks_insert_own on public.tasks for insert to authenticated
  with check (user_id = (select auth.uid())
    and (rescheduled_from is null or exists (
      select 1 from public.tasks t where t.id = rescheduled_from and t.user_id = (select auth.uid()))));
create policy tasks_update_own on public.tasks for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy tasks_delete_own on public.tasks for delete to authenticated
  using (user_id = (select auth.uid()));

select 'rls_tasks' as check, relrowsecurity::text as value from pg_class where oid = 'public.tasks'::regclass;
