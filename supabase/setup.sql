-- Einmal in Supabase ausführen: SQL Editor → New query → einfügen → Run.
-- Eigene Tabelle für Hantelheld, getrennt vom Lernstand von Avanti Italiano.
-- Row Level Security: jeder sieht und ändert nur seine eigenen Daten.

create table if not exists public.gym_stand (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.gym_stand enable row level security;

create policy "gym: eigene Daten lesen"   on public.gym_stand for select using (auth.uid() = user_id);
create policy "gym: eigene Daten anlegen" on public.gym_stand for insert with check (auth.uid() = user_id);
create policy "gym: eigene Daten ändern"  on public.gym_stand for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update on public.gym_stand to authenticated;
