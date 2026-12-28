create table if not exists simulazioni (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) default auth.uid(),
  app text not null,
  timestamp timestamptz default now(),
  stato jsonb,
  storico jsonb,
  versione int default 2,
  dispositivo text
);

create unique index if not exists simulazioni_user_app on simulazioni(user_id, app);

alter table simulazioni enable row level security;

drop policy if exists "solo i miei dati" on simulazioni;
create policy "solo i miei dati" on simulazioni
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
