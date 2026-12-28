-- 0001_profiles.sql
-- 앱 프로필 (auth.users 1:1) + "인증된 이메일 1개 = 사람 1명" 규칙
--
-- 설계 메모
-- - 사람의 식별 기준은 auth.users.id 하나다. Google·카카오(추후 네이버)는 auth.identities로 같은 사용자에 연결된다.
-- - Supabase Auth는 같은 이메일의 OAuth 로그인을 자동으로 한 사용자에 연결한다(공식 문서).
-- - 카카오에서 이메일이 오지 않으면 온보딩에서 supabase.auth.updateUser({ email })로 이메일 인증을 받는다.
--   이미 다른 사용자가 쓰는 이메일이면 Auth가 거부하므로, 앱은 "기존 방식으로 로그인 후 연결" 안내를 띄운다.
-- - profiles.email은 auth.users.email의 사본(조회용)이며, 대소문자 무시 고유 인덱스로 한 번 더 중복을 막는다.
-- - Supabase SQL Editor 또는 supabase CLI로 한 번만 적용한다.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text,
  avatar_url text,
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists profiles_email_unique_ci
  on public.profiles (lower(email))
  where email is not null;

alter table public.profiles enable row level security;

-- 본인 프로필만 읽기
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

-- 본인 프로필의 표시 정보만 수정 (email, onboarded_at은 트리거·서버가 관리)
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

revoke all on public.profiles from anon;
revoke insert, delete on public.profiles from authenticated;
revoke update on public.profiles from authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;

-- auth.users 생성·이메일 변경 시 profiles 동기화
create or replace function public.sync_profile_from_auth()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name, avatar_url, onboarded_at)
  values (
    new.id,
    case when new.email_confirmed_at is not null then nullif(new.email, '') end,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'),
    case when new.email_confirmed_at is not null and nullif(new.email, '') is not null then now() end
  )
  on conflict (id) do update
    set email = excluded.email,
        onboarded_at = coalesce(public.profiles.onboarded_at, excluded.onboarded_at),
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.sync_profile_from_auth();

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email, email_confirmed_at on auth.users
  for each row execute function public.sync_profile_from_auth();

-- 마이그레이션 이전에 가입한 사용자 채우기
insert into public.profiles (id, email, display_name, avatar_url, onboarded_at)
select u.id,
  case when u.email_confirmed_at is not null then nullif(u.email, '') end,
  coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
  coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture'),
  case when u.email_confirmed_at is not null and nullif(u.email, '') is not null then now() end
from auth.users u
on conflict (id) do nothing;
