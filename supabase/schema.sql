-- Moss Snake leaderboard
-- Paste this whole file into Supabase → SQL Editor → New query, then click Run.
--
-- How it stays fair:
--   * Names are unique ignoring upper/lower case ("Ali" and "ali" count as the same name).
--   * Names are never deleted or reassigned, so a taken name stays taken.
--   * Players can't edit the table directly. They can only call the functions below,
--     and a score can only be posted with the private code stored on the player's own device.

create table if not exists public.players (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 16 and name ~ '^[A-Za-z0-9 _.-]+$'),
  secret      uuid not null default gen_random_uuid(),
  best        integer not null default 0 check (best between 0 and 3970),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create unique index if not exists players_name_unique on public.players (lower(name));

alter table public.players enable row level security;
revoke all on public.players from anon, authenticated;

-- Public view: names and best scores only (no ids or private codes).
create or replace view public.leaderboard as
  select name, best, updated_at from public.players where best > 0;
grant select on public.leaderboard to anon, authenticated;

-- Is this name still free?
create or replace function public.name_available(p_name text)
returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (
    select 1 from players
    where lower(name) = lower(regexp_replace(btrim(p_name), '\s+', ' ', 'g'))
  );
$$;

-- Claim a name. Returns the player's id and private code; fails with "name_taken" if it's gone.
create or replace function public.claim_name(p_name text)
returns json
language plpgsql security definer set search_path = public as $$
declare
  clean text := regexp_replace(btrim(p_name), '\s+', ' ', 'g');
  v_id uuid;
  v_secret uuid;
begin
  if char_length(clean) < 2 or char_length(clean) > 16 or clean !~ '^[A-Za-z0-9 _.-]+$' then
    raise exception 'invalid_name' using errcode = '22023';
  end if;
  begin
    insert into players (name) values (clean) returning id, secret into v_id, v_secret;
  exception when unique_violation then
    raise exception 'name_taken' using errcode = '23505';
  end;
  return json_build_object('id', v_id, 'secret', v_secret, 'name', clean);
end;
$$;

-- Post a score. Only raises the player's best; returns their best and current rank.
create or replace function public.submit_score(p_id uuid, p_secret uuid, p_score integer)
returns json
language plpgsql security definer set search_path = public as $$
declare
  v_best integer;
  v_rank integer;
begin
  if p_score is null or p_score < 0 or p_score > 3970 or p_score % 10 <> 0 then
    raise exception 'invalid_score' using errcode = '22023';
  end if;
  update players
     set updated_at = case when p_score > best then now() else updated_at end,
         best = greatest(best, p_score)
   where id = p_id and secret = p_secret
  returning best into v_best;
  if not found then
    raise exception 'unknown_player' using errcode = '28000';
  end if;
  select count(*) + 1 into v_rank from players where best > v_best;
  return json_build_object('best', v_best, 'rank', v_rank);
end;
$$;

-- A player's own best and rank (for showing "You: #12" under the top list).
create or replace function public.player_rank(p_id uuid)
returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'name', p.name,
    'best', p.best,
    'rank', (select count(*) + 1 from players q where q.best > p.best)
  )
  from players p where p.id = p_id;
$$;

revoke execute on function public.name_available(text)               from public;
revoke execute on function public.claim_name(text)                   from public;
revoke execute on function public.submit_score(uuid, uuid, integer)  from public;
revoke execute on function public.player_rank(uuid)                  from public;
grant execute on function public.name_available(text)                to anon, authenticated;
grant execute on function public.claim_name(text)                    to anon, authenticated;
grant execute on function public.submit_score(uuid, uuid, integer)   to anon, authenticated;
grant execute on function public.player_rank(uuid)                   to anon, authenticated;
