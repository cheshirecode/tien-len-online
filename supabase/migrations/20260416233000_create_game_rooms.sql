create table if not exists public.game_rooms (
  code text primary key,
  state jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists game_rooms_updated_at_idx on public.game_rooms (updated_at desc);

alter table public.game_rooms replica identity full;

alter publication supabase_realtime add table public.game_rooms;
