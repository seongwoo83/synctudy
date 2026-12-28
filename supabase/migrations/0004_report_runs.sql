-- 0004_report_runs.sql
-- AI 비교 리포트의 실행 상태와 결과
--
-- 설계 메모
-- - 만들기를 누를 때마다 한 행이 생긴다. 다시 만드는 동안에도 이전 리포트를 볼 수 있다.
-- - 팀원은 읽기만 한다. 쓰기는 서버(service_role)만 한다.
-- - 원문 전체는 저장하지 않지만 결과에 인용문이 들어 있다. 정리를 고치거나 지워도 이미 만든 리포트는 남는다.
-- - 회차마다 동시에 하나만 실행하고, 팀마다 하루(한국 시간) 5번까지 만들 수 있다.
-- - Supabase SQL Editor 또는 supabase CLI로 0003 다음에 한 번만 적용한다.

create table public.report_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  session_id uuid not null,
  status text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed')),
  error_code text check (char_length(error_code) <= 50),
  model text not null,
  -- 리포트를 만들 때 읽은 정리와 그 시점 [{ id, updated_at }]. 이후 바뀌었는지 화면에서 비교한다.
  sources jsonb,
  report jsonb,
  input_tokens integer,
  output_tokens integer,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  check ((status = 'succeeded') = (report is not null)),
  foreign key (workspace_id, session_id)
    references public.study_sessions (workspace_id, id) on delete cascade
);

create unique index report_runs_one_active_idx
  on public.report_runs (session_id) where status in ('queued', 'running');
create index report_runs_session_idx on public.report_runs (workspace_id, session_id, created_at desc);
create index report_runs_daily_idx on public.report_runs (workspace_id, created_at);

alter table public.report_runs enable row level security;

create policy "report_runs_select_member"
  on public.report_runs for select
  to authenticated
  using (workspace_id in (select private.my_workspace_ids()));

revoke all on public.report_runs from anon, authenticated;
grant select on public.report_runs to authenticated;

-- 서버가 쓰는 권한. service_role은 RLS를 건너뛰지만 테이블 권한은 따로 필요하다.
grant select, update on public.report_runs to service_role;
grant select on public.submissions to service_role;

-- 만들기를 요청한 사람이 운영자인지, 지금 만들 수 있는지 확인하고 실행을 하나 만든다.
-- p_user_id는 서버가 로그인 토큰을 확인해 넘긴다. 그래서 service_role만 호출할 수 있다.
create function public.start_report_run(p_session_id uuid, p_user_id uuid, p_model text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_workspace_id uuid;
  v_count bigint;
  v_length bigint;
  v_run_id uuid;
begin
  -- 운영자가 아니면 회차가 있는지도 알려주지 않는다.
  select s.workspace_id into v_workspace_id
  from public.study_sessions s
  join public.workspace_members m
    on m.workspace_id = s.workspace_id and m.user_id = p_user_id and m.role = 'owner'
  where s.id = p_session_id;
  if v_workspace_id is null then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;

  -- 동시에 여러 번 눌러도 하루 횟수를 넘지 않도록 팀마다 한 번에 하나씩 처리한다.
  perform 1 from public.workspaces where id = v_workspace_id for update;

  -- 서버가 중간에 멈춰 끝나지 않은 실행이 다음 실행을 막지 않게 한다.
  update public.report_runs
  set status = 'failed', error_code = 'timed_out', finished_at = now()
  where session_id = p_session_id
    and status in ('queued', 'running')
    and created_at < now() - interval '15 minutes';

  if exists (
    select 1 from public.report_runs
    where session_id = p_session_id and status in ('queued', 'running')
  ) then
    raise exception 'already_running' using errcode = 'P0001';
  end if;

  select count(*), coalesce(sum(char_length(body)), 0) into v_count, v_length
  from public.submissions where session_id = p_session_id;
  if v_count < 2 then
    raise exception 'not_enough_submissions' using errcode = 'P0001';
  end if;
  if v_length > 200000 then
    raise exception 'too_long' using errcode = 'P0001';
  end if;

  -- 시작하지 못한 실행은 비용이 들지 않았으므로 세지 않는다.
  if (
    select count(*) from public.report_runs
    where workspace_id = v_workspace_id
      and created_at >= date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul'
      and error_code is distinct from 'not_started'
  ) >= 5 then
    raise exception 'daily_limit' using errcode = 'P0001';
  end if;

  insert into public.report_runs (workspace_id, session_id, model)
  values (v_workspace_id, p_session_id, p_model)
  returning id into v_run_id;
  return v_run_id;
end;
$$;

revoke execute on function public.start_report_run(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.start_report_run(uuid, uuid, text) to service_role;
