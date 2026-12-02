-- Run once in your Supabase SQL Editor (https://supabase.com/dashboard/project/gxheopqcoxdsshzugmlo/sql)
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  reference text not null,
  name text not null,
  email text not null,
  company text,
  discipline text not null,
  message text not null,
  created_at timestamptz not null default now()
);

alter table public.enquiries enable row level security;
