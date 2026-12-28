-- JARVIS RAG vector storage for Supabase pgvector.
-- Run this in the Supabase SQL Editor before running the ingestion script.

create extension if not exists vector;

create table if not exists public.jarvis_rag_chunks (
  id text primary key,
  source text not null,
  section text not null,
  title text not null,
  start_line integer not null,
  end_line integer not null,
  content text not null,
  embedding vector(1536) not null,
  created_at timestamptz not null default now()
);

create index if not exists jarvis_rag_chunks_embedding_idx
  on public.jarvis_rag_chunks using hnsw (embedding vector_cosine_ops);

-- Service-role backend access only. No public read or write policies.
alter table public.jarvis_rag_chunks enable row level security;
