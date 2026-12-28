-- Run after 001_create_jarvis_rag.sql in Supabase SQL Editor.

create or replace function public.match_jarvis_rag_chunks(
  query_embedding vector(1536),
  match_count integer default 5
)
returns table (
  id text,
  source text,
  section text,
  title text,
  start_line integer,
  end_line integer,
  content text,
  similarity double precision
)
language sql
stable
as $$
  select
    j.id,
    j.source,
    j.section,
    j.title,
    j.start_line,
    j.end_line,
    j.content,
    1 - (j.embedding <=> query_embedding) as similarity
  from public.jarvis_rag_chunks as j
  order by j.embedding <=> query_embedding
  limit coalesce(match_count, 5);
$$;

revoke all on function public.match_jarvis_rag_chunks(vector, integer) from public;
grant execute on function public.match_jarvis_rag_chunks(vector, integer) to service_role;
