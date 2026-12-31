-- SEIRA Monthly Student Idea Validation & Rankings (SUPER ADMIN ONLY)
-- Run in Supabase SQL Editor. Strictly locked to service_role (no public access).

create table if not exists public.seira_student_ideas (
  id text primary key,
  month_key text not null, -- e.g. '2026-12'
  student_name text not null,
  student_email text,
  team_name text,
  title text not null,
  description text not null,
  tech_stack text default '',
  matched_concept_number text, -- '01'..'34'
  matched_concept_name text,
  status text not null default 'pending', -- pending | ranked | approved_for_training
  created_at timestamptz not null default now()
);

create index if not exists seira_student_ideas_month_idx
  on public.seira_student_ideas (month_key, created_at desc);

create table if not exists public.seira_idea_rankings (
  id text primary key,
  idea_id text not null references public.seira_student_ideas(id) on delete cascade,
  month_key text not null,
  rank integer not null,
  total_score integer not null, -- 0..100
  tier text not null, -- Top Class | Strong Contender | Promising | Needs Refinement
  concept_score integer not null, -- 0..25
  innovation_score integer not null, -- 0..25
  feasibility_score integer not null, -- 0..20
  impact_score integer not null, -- 0..20
  safety_score integer not null, -- 0..10
  feedback text not null,
  approved_for_training boolean not null default false,
  validated_by text not null default 'SEIRA-Monthly-Validator',
  validated_at timestamptz not null default now()
);

create index if not exists seira_idea_rankings_month_rank_idx
  on public.seira_idea_rankings (month_key, rank asc);

create table if not exists public.seira_training_runs (
  id text primary key,
  month_key text not null,
  base_model text not null default 'mistralai/Mistral-7B-Instruct-v0.3',
  architecture text not null default 'QLoRA+PEFT+RAG+KVCache',
  adapter_version text not null,
  examples_count integer not null default 0,
  approved_ideas_count integer not null default 0,
  status text not null default 'queued', -- queued | training | completed | failed
  notes text default '',
  created_at timestamptz not null default now()
);

-- STRICT SECURITY: Enable RLS with ZERO public read/write policies.
-- Only backend service_role (verified Super Admin routes) may read or write.
alter table public.seira_student_ideas enable row level security;
alter table public.seira_idea_rankings enable row level security;
alter table public.seira_training_runs enable row level security;

revoke all on table public.seira_student_ideas from anon, authenticated;
revoke all on table public.seira_idea_rankings from anon, authenticated;
revoke all on table public.seira_training_runs from anon, authenticated;
