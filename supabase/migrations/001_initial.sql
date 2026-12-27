create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  weekly_budget_minutes integer not null default 90 check (weekly_budget_minutes between 15 and 600),
  created_at timestamptz not null default now()
);

create table public.skills (
  id text primary key,
  name text not null,
  target numeric(2,1) not null check (target between 1 and 5)
);

create table public.skill_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  skill_id text not null references public.skills(id),
  knowledge numeric(2,1) not null default 1 check (knowledge between 0 and 5),
  demonstrated numeric(2,1) not null default 1 check (demonstrated between 0 and 5),
  impact numeric(2,1) not null default 0 check (impact between 0 and 5),
  updated_at timestamptz not null default now(),
  primary key (user_id, skill_id)
);

create table public.resources (
  id text primary key,
  name text not null,
  url text not null check (url ~ '^https://'),
  author_publisher text not null,
  format text not null check (format in ('video','article','book','podcast','research')),
  skill_category text not null,
  difficulty text not null,
  estimated_minutes integer not null check (estimated_minutes > 0),
  outcomes jsonb not null,
  quality_score integer not null check (quality_score between 0 and 100),
  access text not null check (access in ('Free','Paid','Freemium')),
  last_verified date not null
);

create table public.resource_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  resource_id text not null references public.resources(id),
  status text not null check (status in ('saved','in-progress','completed','dismissed')),
  assessment_score integer check (assessment_score between 0 and 100),
  updated_at timestamptz not null default now(),
  primary key (user_id, resource_id)
);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  skill_id text not null references public.skills(id),
  title text not null,
  planned_minutes integer not null check (planned_minutes between 15 and 30),
  status text not null default 'attempting' check (status in ('attempting','submitted','evaluated','completed')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null unique references public.sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  response text not null check (length(response) >= 20),
  submitted_at timestamptz not null default now()
);

create table public.evaluations (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null unique references public.attempts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  overall numeric(2,1) not null check (overall between 1 and 5),
  scores jsonb not null,
  summary text not null,
  source text not null check (source in ('heuristic','llm')),
  prompt_version text not null,
  created_at timestamptz not null default now()
);

create table public.impact_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  skill_id text references public.skills(id),
  description text not null,
  outcome text,
  happened_on date not null,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.skill_progress enable row level security;
alter table public.resources enable row level security;
alter table public.resource_progress enable row level security;
alter table public.sessions enable row level security;
alter table public.attempts enable row level security;
alter table public.evaluations enable row level security;
alter table public.impact_logs enable row level security;

create policy "own profile" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy "own skill progress" on public.skill_progress for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "read resources" on public.resources for select to authenticated using (true);
create policy "own resource progress" on public.resource_progress for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own sessions" on public.sessions for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own attempts" on public.attempts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "read own evaluations" on public.evaluations for select using (user_id = auth.uid());
create policy "own impact logs" on public.impact_logs for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Evaluations are written only by a service-role Edge Function.
-- There is intentionally no client insert/update/delete policy on evaluations.
