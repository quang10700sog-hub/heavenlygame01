-- ============================================================================
-- S_Play Migration 0002: Internal Company Workspace, Admin Approval,
-- Company Branding, Custom Audio & Shared Library
-- ============================================================================

-- 1. Extend profiles with email, role, approval status, and department
alter table public.profiles
  add column if not exists email text not null default '',
  add column if not exists role text not null default 'creator' check (role in ('admin', 'creator')),
  add column if not exists status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  add column if not exists department text not null default 'Chung';

create index if not exists idx_profiles_status_created
  on public.profiles (status, created_at desc);

-- Backfill existing profiles (if any already exist, promote earliest to admin & approve)
update public.profiles p
set email = coalesce(u.email, p.email)
from auth.users u
where p.id = u.id and p.email = '';

-- Helper functions inside private schema (not callable via public RPC)
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
      and status = 'approved'
  );
$$;

create or replace function private.is_approved()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and status = 'approved'
  );
$$;

-- Updated signup trigger: FIRST account ever automatically becomes approved Admin;
-- all subsequent internal signups start as 'pending' awaiting Admin approval.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  has_admin boolean;
begin
  -- Advisory lock prevents race condition on first signup
  perform pg_advisory_xact_lock(98234101);

  select exists (
    select 1 from public.profiles where role = 'admin'
  ) into has_admin;

  insert into public.profiles (id, email, display_name, department, role, status)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1)),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'department'), ''), 'Chung'),
    case when has_admin then 'creator' else 'admin' end,
    case when has_admin then 'pending' else 'approved' end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- Tighten profiles RLS so users cannot self-approve or elevate their own role
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id or private.is_admin());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own_safe"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and role = (select p.role from public.profiles p where p.id = (select auth.uid()))
    and status = (select p.status from public.profiles p where p.id = (select auth.uid()))
  );

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin"
  on public.profiles for update
  to authenticated
  using (private.is_admin())
  with check (private.is_admin());

-- 2. Extend quizzes for Company Shared Library (department + visibility)
alter table public.quizzes
  add column if not exists department text not null default 'Chung',
  add column if not exists visibility text not null default 'company' check (visibility in ('private', 'company'));

create index if not exists idx_quizzes_company_library
  on public.quizzes (visibility, department, updated_at desc);

-- Update quizzes RLS for approved internal creators + shared company quizzes
drop policy if exists "quizzes_select_own_or_public" on public.quizzes;
create policy "quizzes_select_internal"
  on public.quizzes for select
  to authenticated
  using (
    (select auth.uid()) = host_id
    or (private.is_approved() and visibility = 'company')
    or private.is_admin()
  );

drop policy if exists "quizzes_insert_own" on public.quizzes;
create policy "quizzes_insert_approved"
  on public.quizzes for insert
  to authenticated
  with check ((select auth.uid()) = host_id and private.is_approved());

drop policy if exists "quizzes_update_own" on public.quizzes;
create policy "quizzes_update_own_or_admin"
  on public.quizzes for update
  to authenticated
  using ((select auth.uid()) = host_id or private.is_admin())
  with check ((select auth.uid()) = host_id or private.is_admin());

drop policy if exists "quizzes_delete_own" on public.quizzes;
create policy "quizzes_delete_own_or_admin"
  on public.quizzes for delete
  to authenticated
  using ((select auth.uid()) = host_id or private.is_admin());

-- Allow approved colleagues to read questions of company-shared quizzes (for cloning/hosting)
drop policy if exists "questions_select_host" on public.questions;
create policy "questions_select_internal"
  on public.questions for select
  to authenticated
  using (
    exists (
      select 1 from public.quizzes q
      where q.id = questions.quiz_id
        and (
          q.host_id = (select auth.uid())
          or (private.is_approved() and q.visibility = 'company')
          or private.is_admin()
        )
    )
  );

-- Allow approved colleagues to host live/solo sessions from company-shared quizzes
drop policy if exists "game_sessions_insert_host" on public.game_sessions;
create policy "game_sessions_insert_approved"
  on public.game_sessions for insert
  to authenticated
  with check ((select auth.uid()) = host_id and private.is_approved());

-- 3. Company Branding & Audio Settings (singleton row id = 1)
create table if not exists public.company_settings (
  id integer primary key default 1 check (id = 1),
  company_name text not null default 'S_Play Internal',
  logo_url text,
  primary_color text not null default '#7c3aed',
  default_bgm_theme text not null default 'classic' check (default_bgm_theme in ('classic', 'corporate', 'party')),
  custom_lobby_bgm_url text,
  updated_at timestamptz not null default now()
);

insert into public.company_settings (id, company_name)
values (1, 'S_Play Internal')
on conflict (id) do nothing;

alter table public.company_settings enable row level security;

drop policy if exists "company_settings_read_all" on public.company_settings;
create policy "company_settings_read_all"
  on public.company_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "company_settings_admin_update" on public.company_settings;
create policy "company_settings_admin_update"
  on public.company_settings for update
  to authenticated
  using (private.is_admin())
  with check (private.is_admin());

drop trigger if exists trg_company_settings_updated_at on public.company_settings;
create trigger trg_company_settings_updated_at
  before update on public.company_settings
  for each row execute function private.set_updated_at();

-- 4. Allow MP3/OGG/WAV audio uploads up to 10MB in quiz-media bucket for custom BGM
update storage.buckets
set
  file_size_limit = 10485760,
  allowed_mime_types = array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml',
    'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/mp4'
  ]
where id = 'quiz-media';
