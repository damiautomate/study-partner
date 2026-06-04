-- ============================================================
-- StudyOS schema
-- Multi-course, multi-user from day one. Nothing hardcoded.
-- Paste into Supabase SQL editor (run once on a fresh project).
-- ============================================================

create extension if not exists "pgcrypto";

-- ---------- enums ----------
do $$ begin
  create type course_kind   as enum ('school', 'elective');
  create type material_type as enum ('slides','textbook','notes','past_test','past_exam','assignment','other');
  create type material_src  as enum ('drive','upload','paste');
  create type mastery_state as enum ('untouched','learning','solid');
  create type self_rating   as enum ('got_it','with_help','couldnt');
exception when duplicate_object then null; end $$;

-- ---------- profiles (mirrors auth.users) ----------
create table if not exists profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text,
  created_at  timestamptz not null default now()
);

-- ---------- courses ----------
-- start_date + the two week-numbers let the app turn "week 6" into a real countdown.
create table if not exists courses (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  code            text not null,                 -- e.g. EEG 335
  title           text not null,
  kind            course_kind not null default 'school',
  semester_label  text,                          -- e.g. "2025/26 Harmattan"
  start_date      date,                          -- week 1, day 1
  test_start_week int  default 6,                -- tests usually wk 5/6/7
  exam_start_week int  default 12,               -- exams usually wk 12/13
  color           text default '#C6F24E',
  created_at      timestamptz not null default now()
);

-- ---------- materials ----------
-- What a file IS matters: past papers are gold, slides are the skeleton.
create table if not exists materials (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  course_id     uuid not null references courses(id) on delete cascade,
  name          text not null,
  type          material_type not null default 'other',
  source        material_src  not null default 'paste',
  drive_file_id text,
  storage_path  text,
  mime_type     text,
  raw_text      text,                            -- extracted/pasted text fed to the model
  processed     boolean not null default false,  -- has this been turned into topics/questions?
  created_at    timestamptz not null default now()
);

-- ---------- topics (the heart) ----------
-- The examinable universe for a course, ordered, with a frequency signal.
create table if not exists topics (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users(id) on delete cascade,
  course_id           uuid not null references courses(id) on delete cascade,
  title               text not null,
  sequence_order      int  not null default 0,
  summary             text,
  mastery             mastery_state not null default 'untouched',
  mastery_updated_at  timestamptz not null default now(),
  exam_frequency      int  not null default 0,   -- # of past papers this topic appears in
  source_material_ids uuid[] default '{}',
  created_at          timestamptz not null default now()
);

-- ---------- questions ----------
-- Past questions are the gold standard; AI fills the gaps.
create table if not exists questions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  course_id        uuid not null references courses(id) on delete cascade,
  topic_id         uuid references topics(id) on delete set null,
  prompt           text not null,
  worked_solution  text,
  difficulty       int default 2,                -- 1 easy .. 3 hard
  is_past_question boolean not null default false,
  source_year      text,
  created_at       timestamptz not null default now()
);

-- ---------- attempts (where consistency is actually measured) ----------
create table if not exists attempts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  question_id   uuid references questions(id) on delete set null,
  topic_id      uuid references topics(id) on delete set null,
  course_id     uuid not null references courses(id) on delete cascade,
  self_rating   self_rating not null,
  seconds_spent int,
  attempted_at  timestamptz not null default now()
);

-- ---------- application_cards (the "where this is used" reward) ----------
create table if not exists application_cards (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  course_id  uuid not null references courses(id) on delete cascade,
  topic_id   uuid references topics(id) on delete set null,
  content    text not null,
  created_at timestamptz not null default now()
);

-- ---------- indexes ----------
create index if not exists idx_courses_user      on courses(user_id);
create index if not exists idx_materials_course  on materials(course_id);
create index if not exists idx_topics_course     on topics(course_id);
create index if not exists idx_questions_course  on questions(course_id);
create index if not exists idx_questions_topic   on questions(topic_id);
create index if not exists idx_attempts_course   on attempts(course_id);
create index if not exists idx_attempts_topic    on attempts(topic_id);
create index if not exists idx_appcards_course   on application_cards(course_id);

-- ============================================================
-- Row Level Security: every row is owned by exactly one user.
-- Flip "open to classmates" later = signups + these already hold.
-- ============================================================
alter table profiles          enable row level security;
alter table courses           enable row level security;
alter table materials         enable row level security;
alter table topics            enable row level security;
alter table questions         enable row level security;
alter table attempts          enable row level security;
alter table application_cards enable row level security;

do $$ begin
  create policy "own profile"  on profiles          for all using (id = auth.uid())      with check (id = auth.uid());
  create policy "own courses"  on courses           for all using (user_id = auth.uid()) with check (user_id = auth.uid());
  create policy "own mats"     on materials         for all using (user_id = auth.uid()) with check (user_id = auth.uid());
  create policy "own topics"   on topics            for all using (user_id = auth.uid()) with check (user_id = auth.uid());
  create policy "own qs"       on questions         for all using (user_id = auth.uid()) with check (user_id = auth.uid());
  create policy "own attempts" on attempts          for all using (user_id = auth.uid()) with check (user_id = auth.uid());
  create policy "own cards"    on application_cards for all using (user_id = auth.uid()) with check (user_id = auth.uid());
exception when duplicate_object then null; end $$;

-- auto-create a profile row on signup
create or replace function handle_new_user() returns trigger as $$
begin
  insert into public.profiles (id, name) values (new.id, new.raw_user_meta_data->>'name')
  on conflict (id) do nothing;
  return new;
end; $$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();
