-- 0006_canonical_versions.sql
-- 사람이 고치고 확정한 팀 정본
--
-- 설계 메모
-- - AI가 만든 초안(report_runs)은 그대로 두고, 고친 부분(edits)만 저장한다.
--   출처와 원문은 여기로 받지 않으므로 운영자도 다른 사람의 인용을 바꿀 수 없다.
-- - 회차마다 판(version)이 쌓인다. 초안은 하나만 둘 수 있고, 확정한 판은 누구도 고치지 못한다.
-- - 팀원은 읽기만 한다. 운영자는 save_canonical로 저장·확정하고, 초안만 지울 수 있다.
-- - Supabase SQL Editor 또는 supabase CLI로 0005 다음에 한 번만 적용한다. 새 화면을 배포하기 전에 적용해야 한다.

begin;

create table public.canonical_versions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  session_id uuid not null,
  run_id uuid not null references public.report_runs (id) on delete cascade,
  version integer not null check (version > 0),
  status text not null default 'draft' check (status in ('draft', 'confirmed')),
  -- 형식이 틀린 채로 확정되면 지울 수도 없어 정본 화면이 계속 열리지 않는다.
  edits jsonb not null check (
    char_length(edits::text) <= 300000
    and coalesce(jsonb_typeof(edits -> 'texts') = 'object', false)
    and coalesce(jsonb_typeof(edits -> 'removed') = 'array', false)
    and coalesce(jsonb_typeof(edits -> 'conclusions') = 'object', false)
    and not jsonb_path_exists(edits, 'strict $.texts.* ? (@.type() != "string")')
    and not jsonb_path_exists(edits, 'strict $.removed[*] ? (@.type() != "string")')
    and not jsonb_path_exists(edits, 'strict $.conclusions.* ? (@.type() != "string")')
  ),
  confirmed_by uuid references public.profiles (id) on delete set null,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, version),
  check ((status = 'confirmed') = (confirmed_at is not null)),
  foreign key (workspace_id, session_id)
    references public.study_sessions (workspace_id, id) on delete cascade
);

create unique index canonical_versions_one_draft_idx
  on public.canonical_versions (session_id) where status = 'draft';
create index canonical_versions_workspace_session_idx
  on public.canonical_versions (workspace_id, session_id);
create index canonical_versions_run_id_idx on public.canonical_versions (run_id);
create index canonical_versions_confirmed_by_idx on public.canonical_versions (confirmed_by);

alter table public.canonical_versions enable row level security;

create policy "canonical_versions_select_member"
  on public.canonical_versions for select
  to authenticated
  using (workspace_id in (select private.my_workspace_ids()));

create policy "canonical_versions_delete_draft_owner"
  on public.canonical_versions for delete
  to authenticated
  using (status = 'draft' and workspace_id in (select private.my_owned_workspace_ids()));

-- 추가와 수정은 아래 함수로만 한다.
revoke all on public.canonical_versions from anon, authenticated, service_role;
grant select, delete on public.canonical_versions to authenticated;

-- 초안을 저장하거나 확정한다. 확정한 판이 마지막이면 다음 판을 새로 만든다.
-- p_base는 고치기 시작할 때 본 마지막 판의 updated_at이다. 그사이 바뀌었으면 덮어쓰지 않는다.
create function public.save_canonical(
  p_run_id uuid,
  p_edits jsonb,
  p_base timestamptz,
  p_confirm boolean
)
returns public.canonical_versions
language plpgsql security definer set search_path = ''
as $$
declare
  v_run public.report_runs;
  v_last public.canonical_versions;
  v_id uuid;
  v_saved public.canonical_versions;
begin
  select r.* into v_run
  from public.report_runs r
  join public.workspace_members m
    on m.workspace_id = r.workspace_id and m.user_id = (select auth.uid()) and m.role = 'owner'
  where r.id = p_run_id and r.kind = 'canonical' and r.status = 'succeeded';
  if v_run.id is null then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;

  -- 같은 회차를 동시에 저장하면 한 번에 하나씩 처리한다.
  perform 1 from public.study_sessions where id = v_run.session_id for update;

  select v.* into v_last
  from public.canonical_versions v
  where v.session_id = v_run.session_id
  order by v.version desc
  limit 1;
  if v_last.updated_at is distinct from p_base then
    raise exception 'conflict' using errcode = 'P0001';
  end if;

  if v_last.status = 'draft' then
    v_id := v_last.id;
    update public.canonical_versions
    set run_id = p_run_id, edits = p_edits, updated_at = clock_timestamp()
    where id = v_id;
  else
    insert into public.canonical_versions
      (workspace_id, session_id, run_id, version, edits, updated_at)
    values
      (v_run.workspace_id, v_run.session_id, p_run_id, coalesce(v_last.version, 0) + 1, p_edits,
        clock_timestamp())
    returning id into v_id;
  end if;

  if p_confirm then
    update public.canonical_versions
    set status = 'confirmed', confirmed_by = (select auth.uid()), confirmed_at = now()
    where id = v_id;
  end if;

  select v.* into v_saved from public.canonical_versions v where v.id = v_id;
  return v_saved;
end;
$$;

revoke execute on function public.save_canonical(uuid, jsonb, timestamptz, boolean)
  from public, anon, service_role;
grant execute on function public.save_canonical(uuid, jsonb, timestamptz, boolean) to authenticated;

commit;
