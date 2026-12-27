-- Online matches for Dicemarch. Run once in Supabase: SQL Editor > New query > paste > Run.
-- Safe to run again. It adds a schema of its own and touches nothing that Omenstead uses.
--
-- How it works: a match is a numbered list of rows. A row holds one player's moves and some random
-- text, its luck, that the database makes at the moment it saves the row. Every browser plays the
-- same list through the same rules (src/dicemarch/online.js), and the dice and cards come from the
-- luck. So nobody can choose their dice or see them early, and a move against the rules counts for
-- nothing in anybody's browser.
--
-- Browsers can't reach these tables. They can only call the functions at the end.

create schema if not exists dicemarch;
revoke all on schema dicemarch from public;

create table if not exists dicemarch.matches (
  code text primary key,
  v int not null,                       -- the version of the online rules it is played by
  rules text not null check (rules in ('classic', 'omen')),
  death boolean not null,               -- a death match, or eight rounds for points
  seed text not null check (seed ~ '^[0-9]{1,12}$'),  -- which island
  started boolean not null default false,
  rows int not null default 0,          -- how many rows its list has
  next text,                            -- the match its players went on to
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now()
);
create index if not exists matches_last_at on dicemarch.matches (last_at);
create index if not exists matches_created_at on dicemarch.matches (created_at);

create table if not exists dicemarch.people (
  code text not null references dicemarch.matches (code) on delete cascade,
  hash text not null,                   -- of the secret key kept in that player's browser
  seat smallint not null,               -- in order of arrival, then drawn by lot at the start
  name text not null,
  host boolean not null default false,
  gone boolean not null default false,  -- left for good
  joined_at timestamptz not null default clock_timestamp(),
  seen_at timestamptz not null default now(),
  primary key (code, hash)
);

create table if not exists dicemarch.log (
  code text not null references dicemarch.matches (code) on delete cascade,
  n int not null,
  seat smallint not null,               -- who sent it, worked out here from their key
  kind text not null check (kind in ('play', 'cover', 'back', 'quit')),
  moves jsonb not null,                 -- for 'cover', the seat the computer takes over
  luck text not null,
  primary key (code, n)
);

alter table dicemarch.matches enable row level security;
alter table dicemarch.people enable row level security;
alter table dicemarch.log enable row level security;

-- ---- Helpers, out of reach of browsers ----

create or replace function dicemarch.hash_of(key text) returns text
language sql immutable set search_path = '' as $$
  select pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(key, 'UTF8')), 'hex')
$$;

create or replace function dicemarch.random_text() returns text
language sql volatile set search_path = '' as $$
  select pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', '')
$$;

-- A name people can read: no markup, no control characters, 16 letters at most.
create or replace function dicemarch.clean_name(raw text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(nullif(btrim(left(btrim(regexp_replace(regexp_replace(coalesce(raw, ''), '[<>&"\\[:cntrl:]]', '', 'g'), '\s+', ' ', 'g')), 16)), ''), 'Player')
$$;

-- Everything a browser may know about a match, with the rows of its list after number `after`.
create or replace function dicemarch.show(p_code text, p_hash text, after int) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'code', m.code, 'v', m.v, 'rules', m.rules, 'death', m.death, 'seed', m.seed, 'started', m.started,
    'rows', m.rows, 'next', m.next, 'idle', floor(extract(epoch from now() - m.last_at)),
    'you', (select p.seat from dicemarch.people p where p.code = m.code and p.hash = p_hash),
    'people', coalesce((
      select jsonb_agg(jsonb_build_object('seat', p.seat, 'name', p.name, 'host', p.host, 'gone', p.gone,
        'away', floor(extract(epoch from now() - p.seen_at))) order by p.seat)
      from dicemarch.people p where p.code = m.code), '[]'::jsonb),
    'log', coalesce((
      select jsonb_agg(jsonb_build_array(l.n, l.seat, l.kind, l.moves, l.luck) order by l.n)
      from (select * from dicemarch.log x where x.code = m.code and x.n > coalesce(after, 0) order by x.n limit 500) l), '[]'::jsonb))
  from dicemarch.matches m where m.code = p_code
$$;

-- Adds a row to the list. The luck is made here and nowhere else.
create or replace function dicemarch.add_row(p_code text, p_seat int, p_kind text, p_moves jsonb) returns void
language sql volatile set search_path = '' as $$
  with m as (update dicemarch.matches set rows = rows + 1, last_at = now() where code = p_code returning rows)
  insert into dicemarch.log (code, n, seat, kind, moves, luck)
  select p_code, m.rows, p_seat, p_kind, p_moves, dicemarch.random_text() from m
$$;

revoke all on all functions in schema dicemarch from public;

-- ---- What browsers can call ----
-- `key` is a secret a browser makes up once per match. It is what lets a player back into their seat.

create or replace function public.dicemarch_create(key text, name text, v int, rules text, death boolean, seed text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  made text;
  letters constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if length(key) not between 20 and 100 then raise exception 'bad key'; end if;
  -- Matches nobody has touched for a while go, and one busy minute can't fill the database.
  delete from dicemarch.matches m where m.last_at < now() - interval '14 days' or (not m.started and m.last_at < now() - interval '2 days');
  if (select count(*) from dicemarch.matches m where m.created_at > now() - interval '1 minute') >= 30
    or (select count(*) from dicemarch.matches) >= 5000 then raise exception 'busy'; end if;
  loop
    -- 32 letters, so each byte picks one evenly. The bytes chosen are all random ones.
    select string_agg(substr(letters, 1 + get_byte(b.bytes, i) % 32, 1), '') into made
      from (select decode(dicemarch.random_text(), 'hex') as bytes) b, unnest(array[0, 1, 2, 3, 4, 5]) i;
    insert into dicemarch.matches (code, v, rules, death, seed) values (made, dicemarch_create.v, dicemarch_create.rules, dicemarch_create.death, dicemarch_create.seed) on conflict do nothing;
    exit when found;
  end loop;
  insert into dicemarch.people (code, hash, seat, name, host) values (made, dicemarch.hash_of(key), 0, dicemarch.clean_name(name), true);
  return dicemarch.show(made, dicemarch.hash_of(key), 0);
end $$;

-- Reading a match also says "I'm here". Anyone with the code can watch; only a key has a seat.
create or replace function public.dicemarch_look(code text, key text, after int default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare h text := dicemarch.hash_of(coalesce(key, ''));
begin
  update dicemarch.people p set seen_at = now() where p.code = dicemarch_look.code and p.hash = h and p.seen_at < now() - interval '10 seconds';
  return dicemarch.show(code, h, after);
end $$;

create or replace function public.dicemarch_join(code text, key text, name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  m dicemarch.matches;
  h text := dicemarch.hash_of(key);
  called text := dicemarch.clean_name(name);
begin
  if length(key) not between 20 and 100 then raise exception 'bad key'; end if;
  select * into m from dicemarch.matches x where x.code = dicemarch_join.code for update;
  if not found then return null; end if;
  if not m.started then
    if exists (select 1 from dicemarch.people p where p.code = m.code and p.hash <> h and lower(p.name) = lower(called)) then called := left(called, 14) || ' 2'; end if;
    update dicemarch.people p set name = called, seen_at = now() where p.code = m.code and p.hash = h;
    if not found and (select count(*) from dicemarch.people p where p.code = m.code) < 3 then
      insert into dicemarch.people (code, hash, seat, name)
        select m.code, h, min(s), called from generate_series(0, 2) s where s not in (select p.seat from dicemarch.people p where p.code = m.code);
      update dicemarch.matches x set last_at = now() where x.code = m.code;
    end if;
  end if;
  return dicemarch.show(m.code, h, 0);
end $$;

-- The host starts it with two or three people. Who sits where, and so who goes first, is drawn by lot.
create or replace function public.dicemarch_start(code text, key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  m dicemarch.matches;
  h text := dicemarch.hash_of(key);
begin
  select * into m from dicemarch.matches x where x.code = dicemarch_start.code for update;
  if not found then return null; end if;
  if not m.started and exists (select 1 from dicemarch.people p where p.code = m.code and p.hash = h and p.host)
    and (select count(*) from dicemarch.people p where p.code = m.code) >= 2 then
    with lots as (select s, row_number() over (order by gen_random_uuid()) as r from generate_series(0, 2) s),
      line as (select p.hash, row_number() over (order by p.seat) as r from dicemarch.people p where p.code = m.code)
    update dicemarch.people p set seat = lots.s from lots join line using (r) where p.code = m.code and p.hash = line.hash;
    update dicemarch.matches x set started = true, last_at = now() where x.code = m.code;
  end if;
  return dicemarch.show(m.code, h, 0);
end $$;

-- Saves a player's moves as row `n`. If that number is taken, nothing is saved and the browser
-- catches up from the answer, so sending the same row twice after a lost connection is harmless.
create or replace function public.dicemarch_play(code text, key text, n int, moves jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  m dicemarch.matches;
  h text := dicemarch.hash_of(key);
  mine int;
begin
  if jsonb_typeof(moves) is distinct from 'array' or jsonb_array_length(moves) not between 1 and 200 or length(moves::text) > 6000 then raise exception 'bad moves'; end if;
  select * into m from dicemarch.matches x where x.code = dicemarch_play.code for update;
  if not found then return null; end if;
  select p.seat into mine from dicemarch.people p where p.code = m.code and p.hash = h and not p.gone;
  if mine is not null and m.started and dicemarch_play.n = m.rows + 1 and m.rows < 6000 then
    perform dicemarch.add_row(m.code, mine, 'play', moves);
    update dicemarch.people p set seen_at = now() where p.code = m.code and p.hash = h;
  end if;
  return dicemarch.show(m.code, h, dicemarch_play.n - 1);
end $$;

-- Someone is holding everyone up: let the computer play for them until they're back.
-- Allowed after a minute if they aren't there, or after three if they are.
create or replace function public.dicemarch_cover(code text, key text, seat int, after int default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  m dicemarch.matches;
  h text := dicemarch.hash_of(key);
  mine int;
begin
  select * into m from dicemarch.matches x where x.code = dicemarch_cover.code for update;
  if not found then return null; end if;
  select p.seat into mine from dicemarch.people p where p.code = m.code and p.hash = h and not p.gone;
  if mine is not null and m.started and mine <> dicemarch_cover.seat and m.rows < 6000
    and exists (select 1 from dicemarch.people p where p.code = m.code and p.seat = dicemarch_cover.seat and not p.gone
      and m.last_at < now() - case when p.seen_at < now() - interval '45 seconds' then interval '1 minute' else interval '3 minutes' end) then
    perform dicemarch.add_row(m.code, mine, 'cover', to_jsonb(dicemarch_cover.seat));
  end if;
  return dicemarch.show(m.code, h, after);
end $$;

-- Back in the seat the computer was keeping.
create or replace function public.dicemarch_back(code text, key text, after int default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  m dicemarch.matches;
  h text := dicemarch.hash_of(key);
  mine int;
begin
  select * into m from dicemarch.matches x where x.code = dicemarch_back.code for update;
  if not found then return null; end if;
  select p.seat into mine from dicemarch.people p where p.code = m.code and p.hash = h and not p.gone;
  if mine is not null and m.started and m.rows < 6000 then
    perform dicemarch.add_row(m.code, mine, 'back', '[]'::jsonb);
    update dicemarch.people p set seen_at = now() where p.code = m.code and p.hash = h;
  end if;
  return dicemarch.show(m.code, h, after);
end $$;

-- Leaving for good. Before the start the seat is free again; after it, the computer has it.
create or replace function public.dicemarch_quit(code text, key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  m dicemarch.matches;
  h text := dicemarch.hash_of(key);
  mine int;
begin
  select * into m from dicemarch.matches x where x.code = dicemarch_quit.code for update;
  if not found then return null; end if;
  select p.seat into mine from dicemarch.people p where p.code = m.code and p.hash = h and not p.gone;
  if mine is null then return null; end if;
  if m.started then
    perform dicemarch.add_row(m.code, mine, 'quit', '[]'::jsonb);
    update dicemarch.people p set gone = true where p.code = m.code and p.hash = h;
  else
    delete from dicemarch.people p where p.code = m.code and p.hash = h;
    if not exists (select 1 from dicemarch.people p where p.code = m.code) then
      delete from dicemarch.matches x where x.code = m.code;
    elsif not exists (select 1 from dicemarch.people p where p.code = m.code and p.host) then
      update dicemarch.people p set host = true where p.code = m.code and p.hash = (select q.hash from dicemarch.people q where q.code = m.code order by q.joined_at limit 1);
    end if;
  end if;
  return null;
end $$;

-- After a match, the first to ask sets up another one like it, and the old one points there.
create or replace function public.dicemarch_again(code text, key text, new_key text, seed text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  m dicemarch.matches;
  me dicemarch.people;
  made jsonb;
begin
  select * into m from dicemarch.matches x where x.code = dicemarch_again.code for update;
  if not found then return null; end if;
  select * into me from dicemarch.people p where p.code = m.code and p.hash = dicemarch.hash_of(key);
  if me.hash is null then return null; end if;
  if m.next is not null and exists (select 1 from dicemarch.matches x where x.code = m.next) then
    return public.dicemarch_join(m.next, new_key, me.name);
  end if;
  made := public.dicemarch_create(new_key, me.name, m.v, m.rules, m.death, seed);
  update dicemarch.matches x set next = made ->> 'code' where x.code = m.code;
  return made;
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'dicemarch_create(text, text, int, text, boolean, text)', 'dicemarch_look(text, text, int)', 'dicemarch_join(text, text, text)',
    'dicemarch_start(text, text)', 'dicemarch_play(text, text, int, jsonb)', 'dicemarch_cover(text, text, int, int)',
    'dicemarch_back(text, text, int)', 'dicemarch_quit(text, text)', 'dicemarch_again(text, text, text, text)'] loop
    execute 'revoke all on function public.' || f || ' from public';
    execute 'grant execute on function public.' || f || ' to anon, authenticated';
  end loop;
end $$;

-- Tells Supabase's API about the new functions.
notify pgrst, 'reload schema';
