-- 0007_team_ai_keys.sql
-- 무료 횟수를 다 쓰면 운영자가 등록한 Anthropic API 키로 리포트와 정본을 만든다.
--
-- 설계 메모
-- - 계정마다 무료로 5번 만들 수 있다. 실패한 실행은 세지 않지만, 실패를 포함해 15번까지만 시도할 수 있다.
--   이 마이그레이션 이전의 실행은 세지 않는다.
-- - 키는 Supabase Vault에 암호화해 저장한다. 테이블에는 Vault의 id와 끝 4자리만 둔다.
-- - 저장하고 꺼내는 함수는 서버(service_role)만 부를 수 있다. 운영자도 등록한 키를 다시 볼 수 없다.
-- - 키를 등록한 사람이 팀에서 빠지거나 탈퇴하면 키도 함께 지워진다.
-- - Supabase SQL Editor 또는 supabase CLI로 0006 다음에 한 번만 적용한다. 새 화면을 배포하기 전에 적용해야 한다.

begin;

create extension if not exists supabase_vault;

create table private.team_ai_keys (
  workspace_id uuid primary key,
  user_id uuid not null,
  secret_id uuid not null,
  hint text not null check (char_length(hint) = 4),
  saved_at timestamptz not null default now(),
  foreign key (workspace_id, user_id)
    references public.workspace_members (workspace_id, user_id) on delete cascade
);

create index team_ai_keys_member_idx on private.team_ai_keys (workspace_id, user_id);

-- Data API에 노출되지 않는 스키마지만 권한도 막아 둔다.
alter table private.team_ai_keys enable row level security;
revoke all on private.team_ai_keys from public, anon, authenticated, service_role;

-- 행이 지워지면 Vault에 있는 키도 지운다.
create function private.delete_ai_key_secret()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from vault.secrets where id = old.secret_id;
  return null;
end;
$$;

create trigger on_team_ai_key_deleted
  after delete on private.team_ai_keys
  for each row execute function private.delete_ai_key_secret();

-- 누구의 비용으로 만들었는지. 이전 실행은 null로 남아 무료 횟수에서 빠진다.
alter table public.report_runs
  add column paid_by text check (paid_by in ('free', 'team'));

create function private.free_runs_left(p_user_id uuid)
returns integer
language sql stable security definer set search_path = ''
as $$
  select greatest(0, least(
    -- 만들고 있는 것까지 5번. 서버가 멈춰 끝나지 않은 실행은 15분 뒤부터 세지 않는다.
    5 - count(*) filter (
      where status = 'succeeded'
        or (status in ('queued', 'running') and created_at >= now() - interval '15 minutes')
    ),
    -- 실패해도 비용이 들 수 있어, 일부러 실패를 반복하지 못하게 시도 횟수도 제한한다.
    15 - count(*) filter (where error_code is null or error_code not in ('not_started', 'ai_config'))
  ))::integer
  from public.report_runs
  where requested_by = p_user_id and paid_by = 'free';
$$;

-- ── 운영자가 화면에서 부르는 함수 ──────────────────────────────

-- 등록한 키의 끝 4자리와 내 무료 횟수. 운영자가 아니면 아무것도 돌려주지 않는다.
create function public.ai_access(p_workspace_id uuid)
returns table (key_hint text, free_left integer)
language sql stable security definer set search_path = ''
as $$
  select k.hint, private.free_runs_left(m.user_id)
  from public.workspace_members m
  left join private.team_ai_keys k on k.workspace_id = m.workspace_id
  where m.workspace_id = p_workspace_id
    and m.user_id = (select auth.uid())
    and m.role = 'owner';
$$;

create function public.delete_ai_key(p_workspace_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_workspace_id is null or p_workspace_id not in (select private.my_owned_workspace_ids()) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  delete from private.team_ai_keys where workspace_id = p_workspace_id;
end;
$$;

-- ── 서버만 부르는 함수 ─────────────────────────────────────────

-- p_user_id는 서버가 로그인 토큰을 확인해 넘긴다.
create function public.save_ai_key(p_workspace_id uuid, p_user_id uuid, p_key text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_secret_id uuid;
begin
  -- 같은 팀에서 동시에 저장해도 Vault에 주인 없는 키가 남지 않게 한 번에 하나씩 처리한다.
  perform 1 from public.workspace_members
  where workspace_id = p_workspace_id and user_id = p_user_id and role = 'owner'
  for update;
  if not found then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if p_key is null or char_length(p_key) not between 20 and 500 then
    raise exception 'invalid_key' using errcode = 'P0001';
  end if;

  delete from private.team_ai_keys where workspace_id = p_workspace_id;
  v_secret_id := vault.create_secret(p_key);
  insert into private.team_ai_keys (workspace_id, user_id, secret_id, hint)
  values (p_workspace_id, p_user_id, v_secret_id, right(p_key, 4));
end;
$$;

-- 실행 중인 작업에 쓸 키. 팀 키로 만들기로 한 실행이 아니거나 키가 지워졌으면 null
create function public.read_ai_key(p_run_id uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select s.decrypted_secret
  from public.report_runs r
  join private.team_ai_keys k on k.workspace_id = r.workspace_id
  join vault.decrypted_secrets s on s.id = k.secret_id
  where r.id = p_run_id and r.paid_by = 'team' and r.status = 'running';
$$;

-- 0005의 함수에서 횟수를 세는 부분만 바꾼다. 인자가 같아 실행 권한(service_role)은 그대로 남는다.
create or replace function public.start_report_run(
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
  v_paid_by text;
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

  -- 팀에 키가 있으면 언제나 그 키를 쓴다. 없으면 요청한 사람의 무료 횟수를 쓴다.
  if exists (select 1 from private.team_ai_keys where workspace_id = v_workspace_id) then
    v_paid_by := 'team';
  elsif private.free_runs_left(p_user_id) > 0 then
    v_paid_by := 'free';
  else
    raise exception 'free_used_up' using errcode = 'P0001';
  end if;

  -- 하루 횟수. 시작하지 못한 실행은 비용이 들지 않았으므로 세지 않는다.
  -- 실패한 실행은 무료 횟수에서 빼지 않지만 비용은 들 수 있어 여기서는 센다.
  select
    count(*) filter (where workspace_id = v_workspace_id),
    count(*) filter (where requested_by = p_user_id and paid_by = 'free'),
    count(*) filter (where paid_by = 'free')
  into v_team_runs, v_user_runs, v_all_runs
  from public.report_runs
  where created_at >= date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul'
    and error_code is distinct from 'not_started';
  if v_paid_by = 'team' then
    -- 실수로 계속 눌러 운영자에게 큰 비용이 나가지 않게 한다.
    if v_team_runs >= 20 then
      raise exception 'daily_limit' using errcode = 'P0001';
    end if;
  else
    -- 계정을 여러 개 만들어도 서비스 비용이 정해진 만큼을 넘지 않게 한다.
    if v_user_runs >= 10 then
      raise exception 'daily_limit_user' using errcode = 'P0001';
    end if;
    if v_all_runs >= 30 then
      raise exception 'daily_limit_service' using errcode = 'P0001';
    end if;
  end if;

  insert into public.report_runs (workspace_id, session_id, kind, model, requested_by, paid_by)
  values (v_workspace_id, p_session_id, p_kind, p_model, p_user_id, v_paid_by)
  returning id into v_run_id;
  return v_run_id;
end;
$$;

revoke execute on function private.delete_ai_key_secret(), private.free_runs_left(uuid)
  from public, anon, authenticated, service_role;
revoke execute on function public.ai_access(uuid), public.delete_ai_key(uuid)
  from public, anon, service_role;
grant execute on function public.ai_access(uuid), public.delete_ai_key(uuid) to authenticated;
revoke execute on function
  public.save_ai_key(uuid, uuid, text),
  public.read_ai_key(uuid)
  from public, anon, authenticated;
grant execute on function
  public.save_ai_key(uuid, uuid, text),
  public.read_ai_key(uuid)
  to service_role;

commit;
