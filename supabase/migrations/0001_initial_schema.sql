-- ============================================================================
-- S_Play Initial Database Schema & RLS Policies
-- Compatible with Supabase Postgres 15+ / 17
-- ============================================================================

-- 1. Private schema for internal trigger functions (not exposed via Data API)
create schema if not exists private;

-- 2. Profiles table (Host accounts linked to auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Trigger to auto-create profile on signup
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- 3. Quizzes table
create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  cover_image_url text,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_quizzes_host_created
  on public.quizzes (host_id, created_at desc);

create index if not exists idx_quizzes_public
  on public.quizzes (created_at desc)
  where is_public = true;

alter table public.quizzes enable row level security;

create policy "quizzes_select_own_or_public"
  on public.quizzes for select
  to authenticated
  using ((select auth.uid()) = host_id or is_public = true);

create policy "quizzes_select_public_anon"
  on public.quizzes for select
  to anon
  using (is_public = true);

create policy "quizzes_insert_own"
  on public.quizzes for insert
  to authenticated
  with check ((select auth.uid()) = host_id);

create policy "quizzes_update_own"
  on public.quizzes for update
  to authenticated
  using ((select auth.uid()) = host_id)
  with check ((select auth.uid()) = host_id);

create policy "quizzes_delete_own"
  on public.quizzes for delete
  to authenticated
  using ((select auth.uid()) = host_id);

-- 4. Questions table (Pluggable via `type` + `config` jsonb)
-- IMPORTANT: Only quiz hosts can read questions directly via Data API.
-- Players receive answer-stripped payloads via Next.js server API routes (anti-cheat).
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  order_index integer not null default 0,
  type text not null check (type in ('single_choice', 'multi_select', 'true_false', 'image_reveal')),
  prompt text not null,
  media_url text,
  time_limit integer not null default 20 check (time_limit between 5 and 180),
  points integer not null default 1000 check (points between 0 and 5000),
  explanation text not null default '',
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_questions_quiz_order
  on public.questions (quiz_id, order_index asc);

alter table public.questions enable row level security;

create policy "questions_select_host"
  on public.questions for select
  to authenticated
  using (
    exists (
      select 1 from public.quizzes q
      where q.id = questions.quiz_id
        and q.host_id = (select auth.uid())
    )
  );

create policy "questions_insert_host"
  on public.questions for insert
  to authenticated
  with check (
    exists (
      select 1 from public.quizzes q
      where q.id = questions.quiz_id
        and q.host_id = (select auth.uid())
    )
  );

create policy "questions_update_host"
  on public.questions for update
  to authenticated
  using (
    exists (
      select 1 from public.quizzes q
      where q.id = questions.quiz_id
        and q.host_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.quizzes q
      where q.id = questions.quiz_id
        and q.host_id = (select auth.uid())
    )
  );

create policy "questions_delete_host"
  on public.questions for delete
  to authenticated
  using (
    exists (
      select 1 from public.quizzes q
      where q.id = questions.quiz_id
        and q.host_id = (select auth.uid())
    )
  );

-- 5. Game Sessions table (Both Live & Async/Solo sessions)
create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  host_id uuid not null references auth.users(id) on delete cascade,
  pin text not null unique check (char_length(pin) = 6),
  mode text not null default 'live' check (mode in ('live', 'async')),
  status text not null default 'lobby' check (
    status in ('lobby', 'question_intro', 'question_active', 'question_reveal', 'leaderboard', 'finished')
  ),
  current_question_index integer not null default 0,
  question_started_at timestamptz,
  reveal_seed integer not null default 1,
  settings jsonb not null default '{"showQuestionsOnPlayerDevice": true}'::jsonb,
  created_at timestamptz not null default now(),
  ended_at timestamptz
);

create index if not exists idx_game_sessions_host_created
  on public.game_sessions (host_id, created_at desc);

create index if not exists idx_game_sessions_quiz_id
  on public.game_sessions (quiz_id);

alter table public.game_sessions enable row level security;

create policy "game_sessions_select_host"
  on public.game_sessions for select
  to authenticated
  using ((select auth.uid()) = host_id);

create policy "game_sessions_insert_host"
  on public.game_sessions for insert
  to authenticated
  with check ((select auth.uid()) = host_id);

create policy "game_sessions_update_host"
  on public.game_sessions for update
  to authenticated
  using ((select auth.uid()) = host_id)
  with check ((select auth.uid()) = host_id);

create policy "game_sessions_delete_host"
  on public.game_sessions for delete
  to authenticated
  using ((select auth.uid()) = host_id);

-- 6. Session Players table
-- Managed via Next.js server routes using player_token for players; Hosts can inspect/kick their session's players.
create table if not exists public.session_players (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  nickname text not null check (char_length(trim(nickname)) between 1 and 24),
  avatar text not null default '🦊',
  player_token text not null unique,
  score integer not null default 0,
  streak integer not null default 0,
  current_question_index integer not null default 0,
  finished_at timestamptz,
  joined_at timestamptz not null default now()
);

create index if not exists idx_session_players_leaderboard
  on public.session_players (session_id, score desc, joined_at asc);

alter table public.session_players enable row level security;

create policy "session_players_select_host"
  on public.session_players for select
  to authenticated
  using (
    exists (
      select 1 from public.game_sessions gs
      where gs.id = session_players.session_id
        and gs.host_id = (select auth.uid())
    )
  );

create policy "session_players_delete_host"
  on public.session_players for delete
  to authenticated
  using (
    exists (
      select 1 from public.game_sessions gs
      where gs.id = session_players.session_id
        and gs.host_id = (select auth.uid())
    )
  );

-- 7. Player Answers table
create table if not exists public.player_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  player_id uuid not null references public.session_players(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  selected_payload jsonb not null default '{}'::jsonb,
  is_correct boolean not null default false,
  points_awarded integer not null default 0,
  response_time_ms integer not null default 0,
  tiles_remaining integer,
  answered_at timestamptz not null default now(),
  unique (player_id, question_id)
);

create index if not exists idx_player_answers_session_question
  on public.player_answers (session_id, question_id);

create index if not exists idx_player_answers_player_id
  on public.player_answers (player_id);

alter table public.player_answers enable row level security;

create policy "player_answers_select_host"
  on public.player_answers for select
  to authenticated
  using (
    exists (
      select 1 from public.game_sessions gs
      where gs.id = player_answers.session_id
        and gs.host_id = (select auth.uid())
    )
  );

-- 8. Updated_at helper trigger
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

drop trigger if exists trg_quizzes_updated_at on public.quizzes;
create trigger trg_quizzes_updated_at
  before update on public.quizzes
  for each row execute function private.set_updated_at();

-- 9. Storage bucket & RLS policies for quiz images (`quiz-media`)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'quiz-media',
  'quiz-media',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']
)
on conflict (id) do nothing;

-- Public read for quiz media
drop policy if exists "quiz_media_public_read" on storage.objects;
create policy "quiz_media_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'quiz-media');

-- Authenticated upload inside user's own folder: <user_id>/<filename>
drop policy if exists "quiz_media_insert_own" on storage.objects;
create policy "quiz_media_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'quiz-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Authenticated update (required for upsert) inside user's own folder
drop policy if exists "quiz_media_update_own" on storage.objects;
create policy "quiz_media_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'quiz-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'quiz-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Authenticated delete inside user's own folder
drop policy if exists "quiz_media_delete_own" on storage.objects;
create policy "quiz_media_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'quiz-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
