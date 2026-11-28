-- Run once in the Supabase SQL editor (Dashboard > SQL Editor).
create table if not exists public.feedback (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  conversation_id text not null,
  message_id      text not null,
  rating          smallint not null check (rating in (-1, 1)),
  reason          text check (reason is null or char_length(reason) <= 500),
  created_at      timestamptz not null default now(),
  unique (user_id, message_id)
);

alter table public.feedback enable row level security;

create policy "feedback insert own" on public.feedback
  for insert to authenticated with check (auth.uid() = user_id);
create policy "feedback select own" on public.feedback
  for select to authenticated using (auth.uid() = user_id);
create policy "feedback update own" on public.feedback
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- To analyse later: select rating, count(*) from public.feedback group by rating;
