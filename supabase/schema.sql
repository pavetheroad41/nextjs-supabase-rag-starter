-- Run once in the Supabase SQL editor.

-- 1. Enable pgvector
create extension if not exists vector with schema extensions;

-- 2. Documents table: one row per chunk
create table if not exists public.documents (
  id bigserial primary key,
  source text not null,            -- file name the chunk came from
  chunk_index int not null,        -- position of the chunk in that file
  content text not null,
  embedding extensions.vector(768) not null,
  created_at timestamptz not null default now(),
  unique (source, chunk_index)
);

-- 3. HNSW index for fast cosine search
create index if not exists documents_embedding_idx
  on public.documents
  using hnsw (embedding extensions.vector_cosine_ops);

-- 4. Lock the table down: only the server (service role) can read or write
alter table public.documents enable row level security;

-- 5. Similarity search function, called from the API route
create or replace function public.match_documents(
  query_embedding extensions.vector(768),
  match_count int default 5,
  similarity_threshold float default 0.5
)
returns table (id bigint, source text, content text, similarity float)
language sql stable
set search_path = public, extensions
as $$
  select
    d.id,
    d.source,
    d.content,
    1 - (d.embedding <=> query_embedding) as similarity
  from public.documents d
  where 1 - (d.embedding <=> query_embedding) > similarity_threshold
  order by d.embedding <=> query_embedding
  limit match_count;
$$;

-- 6. Grants: newer Supabase projects don't expose new tables to the API roles by default.
--    Only the server's service role gets access; anon/authenticated get nothing.
grant select, insert, update, delete on public.documents to service_role;
grant usage, select on sequence public.documents_id_seq to service_role;
revoke execute on function public.match_documents(extensions.vector, int, float) from public, anon, authenticated;
grant execute on function public.match_documents(extensions.vector, int, float) to service_role;
