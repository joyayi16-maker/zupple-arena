-- Database ZUPPLE. Tempel seluruh isi file ke Supabase -> SQL Editor -> Run. Aman dijalankan ulang.

create table if not exists public.leaderboard_entries (
  user_id uuid primary key references auth.users (id) on delete cascade,
  player_name text not null check (char_length(player_name) between 2 and 16),
  best_score integer not null default 0 check (best_score between 0 and 10000000),
  best_distance integer not null default 0 check (best_distance between 0 and 1000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists leaderboard_entries_score_idx on public.leaderboard_entries (best_score desc, user_id);
create index if not exists leaderboard_entries_distance_idx on public.leaderboard_entries (best_distance desc, user_id);

-- Tabel tidak bisa diakses langsung; semua lewat fungsi di bawah.
alter table public.leaderboard_entries enable row level security;
revoke all on public.leaderboard_entries from anon, authenticated;

-- Permainan yang terdaftar, untuk memeriksa skor yang dikirim.
create table if not exists public.game_runs (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  mode text not null check (mode in ('endless','level','daily')),
  level integer not null check (level between 1 and 10),
  started_at timestamptz not null default now(),
  used boolean not null default false
);
create index if not exists game_runs_user_idx on public.game_runs (user_id, started_at);
alter table public.game_runs enable row level security;
revoke all on public.game_runs from anon, authenticated;

create or replace function public.start_run(p_run uuid, p_mode text, p_level integer)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  -- Kunci per akun supaya permintaan bersamaan tidak melewati batas.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  delete from public.game_runs where user_id = auth.uid() and started_at < now() - interval '24 hours';
  if (select count(*) from public.game_runs where user_id = auth.uid() and started_at > now() - interval '1 minute') >= 20 then
    raise exception 'Too many runs';
  end if;
  update public.game_runs set used = true where user_id = auth.uid() and not used;
  insert into public.game_runs (id, user_id, mode, level) values (p_run, auth.uid(), p_mode, p_level);
end;
$$;

create or replace function public.submit_run(p_run uuid, p_name text, p_distance integer, p_coins integer, p_stars integer)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  r public.game_runs;
  elapsed double precision;
  needed double precision;
  speed double precision;
  target integer;
  z double precision := 26;
  row_count integer := 0;
  total integer;
begin
  if p_distance is null or p_coins is null or p_stars is null or p_distance < 0 or p_coins < 0 or p_stars < 0 then
    raise exception 'Invalid run';
  end if;
  update public.game_runs set used = true
    where id = p_run and user_id = auth.uid() and not used and started_at > now() - interval '24 hours'
    returning * into r;
  if not found then raise exception 'Unknown or used run'; end if;

  target := case r.mode when 'level' then 200 + 60 * (r.level - 1) when 'daily' then 500 end;
  if p_distance > coalesce(target + 1, 20000) then raise exception 'Implausible run'; end if;

  -- Hitung baris lintasan yang bisa dicapai (lihat tick di lib/game/sim.ts). Paling banyak 5 koin per baris.
  while z <= p_distance + 4 and (target is null or z < target - 12) loop
    row_count := row_count + 1;
    speed := case r.mode
      when 'level' then 9 + 0.9 * (r.level - 1)
      when 'daily' then 13
      else 9 + 12 * least(1.0, greatest(0, z - 70) / 1500.0)
    end;
    z := z + greatest(10, least(20, speed * 0.95));
  end loop;
  if p_coins > 5 * row_count or p_stars > (p_distance + 1) / 130 then raise exception 'Implausible run'; end if;

  needed := case
    when r.mode = 'level' then p_distance / (9 + 0.9 * (r.level - 1))
    when r.mode = 'daily' then p_distance / 13.0
    when p_distance <= 1500 then ln(1 + p_distance / 1125.0) / 0.008
    else ln(1 + 1500 / 1125.0) / 0.008 + (p_distance - 1500) / 21.0
  end;
  elapsed := extract(epoch from clock_timestamp() - r.started_at);
  if elapsed < needed * 0.95 - 5 then raise exception 'Run too fast'; end if;

  total := p_distance + 10 * p_coins + 50 * p_stars;
  insert into public.leaderboard_entries as e (user_id, player_name, best_score, best_distance)
  values (auth.uid(), btrim(p_name), total, p_distance)
  on conflict (user_id) do update set
    player_name = excluded.player_name,
    best_score = greatest(e.best_score, excluded.best_score),
    best_distance = greatest(e.best_distance, excluded.best_distance),
    updated_at = now();
end;
$$;

create or replace function public.set_player_name(p_name text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  insert into public.leaderboard_entries (user_id, player_name)
  values (auth.uid(), btrim(p_name))
  on conflict (user_id) do update set player_name = excluded.player_name, updated_at = now();
end;
$$;

create or replace function public.get_leaderboard(p_board text)
returns jsonb language sql stable security definer set search_path = ''
as $$
  with ranked as (
    select user_id, player_name, best_score, best_distance,
      row_number() over (order by case when p_board = 'distance' then best_distance else best_score end desc, user_id) as rank
    from public.leaderboard_entries
    where best_score > 0 or best_distance > 0
  ), shaped as (
    select rank, user_id, jsonb_build_object(
      'rank', rank, 'name', player_name, 'score', best_score, 'distance', best_distance,
      'isMe', coalesce(user_id = auth.uid(), false)) as item
    from ranked
  )
  select jsonb_build_object(
    'entries', coalesce((select jsonb_agg(item order by rank) from shaped where rank <= 50), '[]'::jsonb),
    'me', (select item from shaped where user_id = auth.uid()));
$$;

-- Fungsi versi lama yang menerima angka apa pun.
drop function if exists public.submit_record(text, integer, integer);

revoke execute on function public.start_run(uuid, text, integer) from public, anon;
grant execute on function public.start_run(uuid, text, integer) to authenticated;
revoke execute on function public.submit_run(uuid, text, integer, integer, integer) from public, anon;
grant execute on function public.submit_run(uuid, text, integer, integer, integer) to authenticated;
revoke execute on function public.set_player_name(text) from public, anon;
grant execute on function public.set_player_name(text) to authenticated;
revoke execute on function public.get_leaderboard(text) from public, anon;
grant execute on function public.get_leaderboard(text) to authenticated;
