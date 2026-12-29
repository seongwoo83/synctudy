-- 0005_canonical_runs.sql
-- 팀 정본도 비교 리포트와 같은 방식으로 만든다.
--
-- 설계 메모
-- - 실행 상태, 권한, 하루 횟수를 report_runs에서 함께 관리한다. kind로 리포트와 정본을 구분한다.
-- - 하루 횟수는 리포트와 정본을 합쳐서 센다. 회차마다 둘 중 하나만 실행할 수 있다.
-- - 여기에는 AI가 만든 초안만 저장한다. 사람이 고치고 확정한 정본은 다음 마이그레이션에서 따로 둔다.
-- - 이미 있는 행은 모두 리포트로 남는다.
-- - Supabase SQL Editor 또는 supabase CLI로 0004 다음에 한 번만 적용한다. 새 화면을 배포하기 전에 적용해야 한다.

begin;

alter table public.report_runs
  add column kind text not null default 'report' check (kind in ('report', 'canonical'));

-- 인자가 늘어 새로 만든다. p_kind를 빼고 부르면 이전처럼 리포트를 만든다.
drop function public.start_report_run(uuid, uuid, text);

create function public.start_report_run(
  p_session_id uuid,
  p_user_id uuid,
  p_model text,
  p_kind text default 'report'
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_workspace_id uuid;
  v_count bigint;
  v_length bigint;
  v_team_runs bigint;
  v_user_runs bigint;
  v_all_runs bigint;
  v_sources jsonb;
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

  -- 동시에 요청해도 하루 횟수를 넘지 않도록 한 번에 하나씩 처리한다. (함수가 끝나면 풀린다)
  perform pg_advisory_xact_lock(hashtext('start_report_run'));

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

  -- 정본은 리포트에서 찾은 의견 차이를 참고해 만든다. 리포트를 만든 뒤 정리가 바뀌었으면
  -- 새로 생긴 의견 차이가 빠지므로 리포트부터 다시 만들게 한다.
  if p_kind = 'canonical' then
    select r.sources into v_sources
    from public.report_runs r
    where r.session_id = p_session_id and r.kind = 'report' and r.status = 'succeeded'
    order by r.created_at desc
    limit 1;
    if v_sources is null then
      raise exception 'no_report' using errcode = 'P0001';
    end if;
    if jsonb_array_length(v_sources) <> v_count or exists (
      select 1 from public.submissions b
      where b.session_id = p_session_id and not exists (
        select 1 from jsonb_array_elements(v_sources) e
        where (e ->> 'id')::uuid = b.id and (e ->> 'updated_at')::timestamptz = b.updated_at
      )
    ) then
      raise exception 'report_outdated' using errcode = 'P0001';
    end if;
  end if;

  -- 시작하지 못한 실행은 비용이 들지 않았으므로 세지 않는다.
  select
    count(*) filter (where workspace_id = v_workspace_id),
    count(*) filter (where requested_by = p_user_id),
    count(*)
  into v_team_runs, v_user_runs, v_all_runs
  from public.report_runs
  where created_at >= date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul'
    and error_code is distinct from 'not_started';
  if v_team_runs >= 5 then
    raise exception 'daily_limit' using errcode = 'P0001';
  end if;
  if v_user_runs >= 10 then
    raise exception 'daily_limit_user' using errcode = 'P0001';
  end if;
  if v_all_runs >= 30 then
    raise exception 'daily_limit_service' using errcode = 'P0001';
  end if;

  insert into public.report_runs (workspace_id, session_id, kind, model, requested_by)
  values (v_workspace_id, p_session_id, p_kind, p_model, p_user_id)
  returning id into v_run_id;
  return v_run_id;
end;
$$;

revoke execute on function public.start_report_run(uuid, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.start_report_run(uuid, uuid, text, text) to service_role;

commit;
