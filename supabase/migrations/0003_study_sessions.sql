-- 0003_study_sessions.sql
-- 회차와 정리(제출물)
--
-- 설계 메모
-- - 회차는 운영자가 만들고, 정리는 회차마다 한 사람이 하나씩 낸다.
-- - 제출한 정리는 바로 팀원 모두에게 보인다. 수정·삭제는 작성자만 할 수 있다.
-- - 팀을 나가도 정리는 팀에 남는다. 나간 사람은 더 이상 볼 수 없다.
-- - Supabase SQL Editor 또는 supabase CLI로 0002 다음에 한 번만 적용한다.

create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null check (title = btrim(title) and char_length(title) between 1 and 100),
  held_on date not null check (held_on between '2000-01-01' and '2100-12-31'),
  created_at timestamptz not null default now(),
  unique (workspace_id, id) -- submissions가 다른 팀의 회차를 가리키지 못하게 하는 복합 FK 대상
);

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  session_id uuid not null,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (btrim(body, E' \t\r\n') <> '' and char_length(body) <= 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, author_id),
  foreign key (workspace_id, session_id)
    references public.study_sessions (workspace_id, id) on delete cascade
);

create index submissions_workspace_session_idx on public.submissions (workspace_id, session_id);
create index submissions_author_id_idx on public.submissions (author_id);

alter table public.study_sessions enable row level security;
alter table public.submissions enable row level security;

create policy "study_sessions_select_member"
  on public.study_sessions for select
  to authenticated
  using (workspace_id in (select private.my_workspace_ids()));

create policy "study_sessions_insert_owner"
  on public.study_sessions for insert
  to authenticated
  with check (workspace_id in (select private.my_owned_workspace_ids()));

create policy "submissions_select_member"
  on public.submissions for select
  to authenticated
  using (workspace_id in (select private.my_workspace_ids()));

create policy "submissions_insert_own"
  on public.submissions for insert
  to authenticated
  with check (
    author_id = (select auth.uid())
    and workspace_id in (select private.my_workspace_ids())
  );

create policy "submissions_update_own"
  on public.submissions for update
  to authenticated
  using (
    author_id = (select auth.uid())
    and workspace_id in (select private.my_workspace_ids())
  )
  with check (
    author_id = (select auth.uid())
    and workspace_id in (select private.my_workspace_ids())
  );

create policy "submissions_delete_own"
  on public.submissions for delete
  to authenticated
  using (
    author_id = (select auth.uid())
    and workspace_id in (select private.my_workspace_ids())
  );

-- 작성자와 시각은 DB가 채우므로 직접 넣거나 바꿀 권한을 주지 않는다.
revoke all on public.study_sessions, public.submissions from anon, authenticated;
grant select, insert (workspace_id, title, held_on) on public.study_sessions to authenticated;
grant select, insert (workspace_id, session_id, body), update (body), delete
  on public.submissions to authenticated;

create function private.set_updated_at()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke execute on function private.set_updated_at() from public, anon, authenticated;

create trigger on_submission_updated
  before update on public.submissions
  for each row execute function private.set_updated_at();
