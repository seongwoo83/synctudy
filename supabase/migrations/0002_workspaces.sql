-- 0002_workspaces.sql
-- 팀(workspace), 멤버, 초대 링크
--
-- 설계 메모
-- - 화면에서는 "팀", DB에서는 workspace라고 부른다. 이후 팀 데이터 테이블은 모두 workspace_id를 가진다.
-- - 팀 생성과 초대 발급·수락은 여러 테이블을 함께 바꾸거나 아직 멤버가 아닌 사용자가 호출하므로
--   security definer 함수로만 처리한다. 테이블에 직접 insert/update할 권한은 주지 않는다.
-- - 초대 링크는 팀마다 하나이며 7일간 여러 명이 쓸 수 있다. 다시 발급하면 이전 링크는 무효가 된다.
-- - 토큰 원문은 저장하지 않고 sha256 해시만 저장한다.
-- - Supabase SQL Editor 또는 supabase CLI로 0001 다음에 한 번만 적용한다.

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 50),
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create index workspace_members_user_id_idx on public.workspace_members (user_id);

create table public.invitations (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  token_hash bytea not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.invitations enable row level security;

-- ── RLS 정책에서 쓰는 함수 ─────────────────────────────────────
-- workspace_members 정책이 자기 자신을 조회하면 무한 재귀가 되므로 정의자 권한 함수로 조회한다.
-- private 스키마는 Data API에 노출되지 않는다.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create function private.my_workspace_ids()
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select workspace_id from public.workspace_members where user_id = (select auth.uid());
$$;

create function private.my_owned_workspace_ids()
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select workspace_id from public.workspace_members
  where user_id = (select auth.uid()) and role = 'owner';
$$;

create function private.my_teammate_ids()
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select mate.user_id
  from public.workspace_members me
  join public.workspace_members mate on mate.workspace_id = me.workspace_id
  where me.user_id = (select auth.uid());
$$;

-- ── 조회·삭제 정책 ─────────────────────────────────────────────

create policy "workspaces_select_member"
  on public.workspaces for select
  to authenticated
  using (id in (select private.my_workspace_ids()));

create policy "workspace_members_select_member"
  on public.workspace_members for select
  to authenticated
  using (workspace_id in (select private.my_workspace_ids()));

-- 멤버는 스스로 나가고, 운영자는 멤버를 내보낸다. 운영자 자신은 삭제할 수 없다.
create policy "workspace_members_delete_self_or_owner"
  on public.workspace_members for delete
  to authenticated
  using (
    role <> 'owner'
    and (
      user_id = (select auth.uid())
      or workspace_id in (select private.my_owned_workspace_ids())
    )
  );

create policy "invitations_select_owner"
  on public.invitations for select
  to authenticated
  using (workspace_id in (select private.my_owned_workspace_ids()));

create policy "profiles_select_teammate"
  on public.profiles for select
  to authenticated
  using (id in (select private.my_teammate_ids()));

revoke all on public.workspaces, public.workspace_members, public.invitations
  from anon, authenticated;
grant select on public.workspaces to authenticated;
grant select, delete on public.workspace_members to authenticated;
grant select (workspace_id, expires_at) on public.invitations to authenticated;

-- 팀원에게 이메일이 보이지 않도록 공개 컬럼만 읽게 한다. (본인 이메일은 로그인 세션에 있다.)
revoke select on public.profiles from authenticated;
grant select (id, display_name, avatar_url) on public.profiles to authenticated;

-- 내보낸 사람이 가지고 있던 링크로 다시 들어오지 못하게 초대 링크를 무효로 만든다.
create function private.revoke_invitation_on_removal()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null and auth.uid() <> old.user_id then
    delete from public.invitations where workspace_id = old.workspace_id;
  end if;
  return null;
end;
$$;

create trigger on_workspace_member_removed
  after delete on public.workspace_members
  for each row execute function private.revoke_invitation_on_removal();

-- ── 화면에서 호출하는 함수 (RPC) ───────────────────────────────

-- 온보딩(인증된 이메일 확보)을 마친 사용자의 id. 아니면 오류.
create function private.require_onboarded_user()
returns uuid
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if not exists (
    select 1 from public.profiles where id = v_user_id and onboarded_at is not null
  ) then
    raise exception 'onboarding_required' using errcode = '42501';
  end if;
  return v_user_id;
end;
$$;

create function public.create_workspace(p_name text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := private.require_onboarded_user();
  v_workspace_id uuid;
begin
  insert into public.workspaces (name) values (btrim(p_name)) returning id into v_workspace_id;
  insert into public.workspace_members (workspace_id, user_id, role)
  values (v_workspace_id, v_user_id, 'owner');
  return v_workspace_id;
end;
$$;

-- 토큰 원문은 이 함수의 결과로 한 번만 볼 수 있다.
create function public.issue_invitation(p_workspace_id uuid)
returns table (token text, expires_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_expires_at timestamptz := now() + interval '7 days';
begin
  if not exists (
    select 1 from private.my_owned_workspace_ids() as owned (id) where owned.id = p_workspace_id
  ) then
    raise exception 'not_workspace_owner' using errcode = '42501';
  end if;

  insert into public.invitations as i (workspace_id, token_hash, expires_at)
  values (p_workspace_id, sha256(convert_to(v_token, 'UTF8')), v_expires_at)
  on conflict (workspace_id) do update
    set token_hash = excluded.token_hash,
        expires_at = excluded.expires_at,
        created_at = now();

  return query select v_token, v_expires_at;
end;
$$;

-- 유효하지 않은 초대면 결과가 없다.
create function public.preview_invitation(p_token text)
returns table (workspace_id uuid, workspace_name text, is_member boolean)
language sql stable security definer set search_path = ''
as $$
  select w.id, w.name, exists (
    select 1 from public.workspace_members m
    where m.workspace_id = w.id and m.user_id = (select auth.uid())
  )
  from public.invitations i
  join public.workspaces w on w.id = i.workspace_id
  where i.token_hash = sha256(convert_to(p_token, 'UTF8')) and i.expires_at > now();
$$;

create function public.accept_invitation(p_token text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := private.require_onboarded_user();
  v_workspace_id uuid;
begin
  -- 수락하는 동안 링크가 재발급되거나 무효가 되지 않도록 잠근다.
  select i.workspace_id into v_workspace_id
  from public.invitations i
  where i.token_hash = sha256(convert_to(p_token, 'UTF8')) and i.expires_at > now()
  for share;

  if v_workspace_id is null then
    raise exception 'invitation_invalid' using errcode = 'P0001';
  end if;

  insert into public.workspace_members (workspace_id, user_id)
  values (v_workspace_id, v_user_id)
  on conflict do nothing;
  return v_workspace_id;
end;
$$;

-- 함수는 기본적으로 누구나 실행할 수 있으므로 로그인한 사용자로 좁힌다.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function
  private.my_workspace_ids(),
  private.my_owned_workspace_ids(),
  private.my_teammate_ids()
  to authenticated;

revoke execute on function
  public.create_workspace(text),
  public.issue_invitation(uuid),
  public.preview_invitation(text),
  public.accept_invitation(text)
  from public, anon;
grant execute on function
  public.create_workspace(text),
  public.issue_invitation(uuid),
  public.preview_invitation(text),
  public.accept_invitation(text)
  to authenticated;
