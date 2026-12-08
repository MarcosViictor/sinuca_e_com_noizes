-- =============================================================================
-- Sinuca é com Noizes (PWA) — Schema Completo para Supabase (PostgreSQL)
-- =============================================================================
-- Como usar:
--   1. Crie um projeto gratuito no Supabase (https://supabase.com).
--   2. Abra o SQL Editor e cole todo este arquivo.
--   3. Execute (Run).
--   4. Em Authentication -> Providers -> Email, desative "Allow new users to sign up"
--      e crie os logins dos mesários manualmente em Authentication -> Users.
--   5. Copie Project URL e anon public key para o arquivo .env do frontend.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. TABELAS PRINCIPAIS
-- -----------------------------------------------------------------------------

-- Jogadores (fixos ou convidados)
create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  nickname text,
  player_type text not null default 'fixo'
    constraint players_type_check check (player_type in ('fixo', 'convidado')),
  avatar_url text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint players_name_nonempty check (length(trim(name)) > 0)
);

create unique index if not exists idx_players_name_unique_ci
  on public.players (lower(trim(name)));

-- Duplas (nome único + par normalizado de jogadores)
create table if not exists public.duos (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  player_low_id uuid not null references public.players(id) on delete restrict,
  player_high_id uuid not null references public.players(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint duos_name_nonempty check (length(trim(name)) > 0),
  constraint duos_distinct_ordered_players check (player_low_id < player_high_id),
  constraint duos_unique_pair unique (player_low_id, player_high_id)
);

create unique index if not exists idx_duos_name_unique_ci
  on public.duos (lower(trim(name)));

-- Jogada do Dia / Roda (agrupa jogadores presentes e N partidas até finalizar e computar)
create table if not exists public.daily_sessions (
  id uuid primary key default gen_random_uuid(),
  session_date date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  status text not null default 'open'
    constraint daily_sessions_status_check check (status in ('open', 'closed')),
  started_at timestamptz not null default now(),
  closed_at timestamptz,
  created_by uuid references auth.users(id) on delete set null
);

-- Apenas uma roda pode estar aberta por vez
create unique index if not exists idx_daily_sessions_single_open
  on public.daily_sessions ((true))
  where status = 'open';

create index if not exists idx_daily_sessions_date
  on public.daily_sessions (session_date desc, started_at desc);

-- Jogadores presentes na roda atual
create table if not exists public.session_players (
  session_id uuid not null references public.daily_sessions(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete restrict,
  joined_at timestamptz not null default now(),
  primary key (session_id, player_id)
);

-- Partidas (2x2: nascem como 'draft' na roda e viram 'computed' ao finalizar a roda)
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.daily_sessions(id) on delete restrict,
  match_number integer not null,
  duo_a_id uuid not null references public.duos(id) on delete restrict,
  duo_b_id uuid not null references public.duos(id) on delete restrict,
  winning_side char(1) not null
    constraint matches_winning_side_check check (winning_side in ('A', 'B')),
  is_capote boolean not null default false,
  status text not null default 'draft'
    constraint matches_status_check check (status in ('draft', 'computed')),
  notes text,
  played_at timestamptz not null default now(),
  computed_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  canceled_at timestamptz,
  constraint matches_distinct_duos check (duo_a_id <> duo_b_id)
);

create index if not exists idx_matches_session_played
  on public.matches (session_id, match_number asc);

create index if not exists idx_matches_computed_played
  on public.matches (played_at desc)
  where canceled_at is null and status = 'computed';

-- Ledger de pontuação individual por partida (gravado somente ao finalizar/computar)
create table if not exists public.match_participants (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete restrict,
  duo_id uuid not null references public.duos(id) on delete restrict,
  side char(1) not null
    constraint match_participants_side_check check (side in ('A', 'B')),
  points_delta smallint not null
    constraint match_participants_points_check check (points_delta in (-7, 0, 1, 3)),
  constraint match_participants_unique_player_per_match unique (match_id, player_id)
);

create index if not exists idx_match_participants_player
  on public.match_participants (player_id);

create index if not exists idx_match_participants_match
  on public.match_participants (match_id);

-- Marcas de Capote (expira em +1 ano ou quando o jogador aplica um capote)
create table if not exists public.capote_marks (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete restrict,
  match_id uuid not null references public.matches(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '1 year'),
  removed_at timestamptz,
  removed_by_match_id uuid references public.matches(id) on delete set null,
  canceled_at timestamptz
);

create index if not exists idx_capote_marks_active
  on public.capote_marks (player_id, expires_at)
  where removed_at is null and canceled_at is null;

-- -----------------------------------------------------------------------------
-- 2. ROW LEVEL SECURITY (RLS) — Leitura Pública / Escrita Autenticada (Mesário)
-- -----------------------------------------------------------------------------

alter table public.players enable row level security;
alter table public.duos enable row level security;
alter table public.daily_sessions enable row level security;
alter table public.session_players enable row level security;
alter table public.matches enable row level security;
alter table public.match_participants enable row level security;
alter table public.capote_marks enable row level security;

drop policy if exists "Leitura pública de jogadores" on public.players;
create policy "Leitura pública de jogadores"
  on public.players for select to anon, authenticated using (true);

drop policy if exists "Leitura pública de duplas" on public.duos;
create policy "Leitura pública de duplas"
  on public.duos for select to anon, authenticated using (true);

drop policy if exists "Leitura pública de jogadas" on public.daily_sessions;
create policy "Leitura pública de jogadas"
  on public.daily_sessions for select to anon, authenticated using (true);

drop policy if exists "Leitura pública de jogadores da roda" on public.session_players;
create policy "Leitura pública de jogadores da roda"
  on public.session_players for select to anon, authenticated using (true);

drop policy if exists "Leitura pública de partidas" on public.matches;
create policy "Leitura pública de partidas"
  on public.matches for select to anon, authenticated using (true);

drop policy if exists "Leitura pública de participantes" on public.match_participants;
create policy "Leitura pública de participantes"
  on public.match_participants for select to anon, authenticated using (true);

drop policy if exists "Leitura pública de marcas de capote" on public.capote_marks;
create policy "Leitura pública de marcas de capote"
  on public.capote_marks for select to anon, authenticated using (true);

drop policy if exists "Mesários gerenciam jogadores" on public.players;
create policy "Mesários gerenciam jogadores"
  on public.players for all to authenticated using (true) with check (true);

drop policy if exists "Mesários gerenciam duplas" on public.duos;
create policy "Mesários gerenciam duplas"
  on public.duos for all to authenticated using (true) with check (true);

drop policy if exists "Mesários gerenciam jogadas" on public.daily_sessions;
create policy "Mesários gerenciam jogadas"
  on public.daily_sessions for all to authenticated using (true) with check (true);

drop policy if exists "Mesários gerenciam jogadores da roda" on public.session_players;
create policy "Mesários gerenciam jogadores da roda"
  on public.session_players for all to authenticated using (true) with check (true);

drop policy if exists "Mesários gerenciam partidas" on public.matches;
create policy "Mesários gerenciam partidas"
  on public.matches for all to authenticated using (true) with check (true);

drop policy if exists "Mesários gerenciam participantes" on public.match_participants;
create policy "Mesários gerenciam participantes"
  on public.match_participants for all to authenticated using (true) with check (true);

drop policy if exists "Mesários gerenciam marcas de capote" on public.capote_marks;
create policy "Mesários gerenciam marcas de capote"
  on public.capote_marks for all to authenticated using (true) with check (true);

-- -----------------------------------------------------------------------------
-- 3. FUNÇÕES RPC ATÔMICAS
-- -----------------------------------------------------------------------------

-- Inicia (ou retorna) a roda aberta do dia com a lista inicial de jogadores
create or replace function public.start_daily_session(
  p_player_ids uuid[] default '{}'
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_session_id uuid;
begin
  select id into v_session_id
    from public.daily_sessions
   where status = 'open'
   order by started_at desc
   limit 1;

  if v_session_id is null then
    insert into public.daily_sessions (session_date, status, created_by)
    values (v_today, 'open', auth.uid())
    returning id into v_session_id;
  end if;

  if array_length(p_player_ids, 1) is not null then
    insert into public.session_players (session_id, player_id)
    select v_session_id, unnest(p_player_ids)
    on conflict (session_id, player_id) do nothing;
  end if;

  return v_session_id;
end;
$$;

-- Cria ou reutiliza uma dupla normalizada pelo par (LEAST, GREATEST)
create or replace function public.upsert_duo(
  p_player_1 uuid,
  p_player_2 uuid,
  p_custom_name text default null
)
returns public.duos
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_low uuid;
  v_high uuid;
  v_existing public.duos;
  v_name text;
  v_p1_name text;
  v_p2_name text;
  v_clean_custom text := nullif(trim(coalesce(p_custom_name, '')), '');
  v_result public.duos;
begin
  if p_player_1 is null or p_player_2 is null then
    raise exception 'Selecione dois jogadores para formar a dupla.';
  end if;

  if p_player_1 = p_player_2 then
    raise exception 'Os dois jogadores da dupla devem ser diferentes.';
  end if;

  if p_player_1 < p_player_2 then
    v_low := p_player_1;
    v_high := p_player_2;
  else
    v_low := p_player_2;
    v_high := p_player_1;
  end if;

  select *
    into v_existing
    from public.duos
   where player_low_id = v_low
     and player_high_id = v_high;

  if v_existing.id is not null then
    if v_clean_custom is not null and lower(trim(v_existing.name)) <> lower(v_clean_custom) then
      if exists (
        select 1 from public.duos
         where lower(trim(name)) = lower(v_clean_custom)
           and id <> v_existing.id
      ) then
        raise exception 'Já existe outra dupla cadastrada com o nome "%".', v_clean_custom;
      end if;

      update public.duos
         set name = v_clean_custom
       where id = v_existing.id
      returning * into v_result;

      return v_result;
    end if;

    return v_existing;
  end if;

  if v_clean_custom is not null then
    if exists (select 1 from public.duos where lower(trim(name)) = lower(v_clean_custom)) then
      raise exception 'Já existe uma dupla com o nome "%" com outros integrantes.', v_clean_custom;
    end if;
    v_name := v_clean_custom;
  else
    select name into v_p1_name from public.players where id = p_player_1;
    select name into v_p2_name from public.players where id = p_player_2;
    v_name := coalesce(v_p1_name, 'Jogador 1') || ' & ' || coalesce(v_p2_name, 'Jogador 2');
  end if;

  insert into public.duos (name, player_low_id, player_high_id)
  values (v_name, v_low, v_high)
  returning * into v_result;

  return v_result;
end;
$$;

-- Adiciona uma partida à roda aberta (status = 'draft'; ainda NÃO altera rankings)
create or replace function public.add_match_to_session(
  p_duo_a_id uuid,
  p_duo_b_id uuid,
  p_winning_side char(1),
  p_is_capote boolean default false,
  p_notes text default null,
  p_session_id uuid default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_session_id uuid;
  v_duo_a public.duos;
  v_duo_b public.duos;
  v_match_number integer;
  v_match_id uuid;
begin
  if p_duo_a_id is null or p_duo_b_id is null then
    raise exception 'Selecione as duas duplas da partida.';
  end if;

  if p_duo_a_id = p_duo_b_id then
    raise exception 'As duplas A e B precisam ser diferentes.';
  end if;

  if p_winning_side not in ('A', 'B') then
    raise exception 'Lado vencedor inválido. Use A ou B.';
  end if;

  select * into v_duo_a from public.duos where id = p_duo_a_id;
  select * into v_duo_b from public.duos where id = p_duo_b_id;

  if v_duo_a.id is null or v_duo_b.id is null then
    raise exception 'Dupla não encontrada.';
  end if;

  if v_duo_a.player_low_id in (v_duo_b.player_low_id, v_duo_b.player_high_id)
     or v_duo_a.player_high_id in (v_duo_b.player_low_id, v_duo_b.player_high_id) then
    raise exception 'Um mesmo jogador não pode estar nas duas duplas ao mesmo tempo.';
  end if;

  v_session_id := coalesce(p_session_id, public.start_daily_session());

  select coalesce(max(match_number), 0) + 1
    into v_match_number
    from public.matches
   where session_id = v_session_id;

  insert into public.matches (
    session_id,
    match_number,
    duo_a_id,
    duo_b_id,
    winning_side,
    is_capote,
    status,
    notes,
    created_by
  )
  values (
    v_session_id,
    v_match_number,
    p_duo_a_id,
    p_duo_b_id,
    p_winning_side,
    p_is_capote,
    'draft',
    nullif(trim(coalesce(p_notes, '')), ''),
    auth.uid()
  )
  returning id into v_match_id;

  -- Garante os 4 jogadores vinculados à roda
  insert into public.session_players (session_id, player_id)
  values
    (v_session_id, v_duo_a.player_low_id),
    (v_session_id, v_duo_a.player_high_id),
    (v_session_id, v_duo_b.player_low_id),
    (v_session_id, v_duo_b.player_high_id)
  on conflict (session_id, player_id) do nothing;

  return jsonb_build_object(
    'match_id', v_match_id,
    'session_id', v_session_id,
    'match_number', v_match_number,
    'is_capote', p_is_capote,
    'status', 'draft'
  );
end;
$$;

-- Remove uma partida ainda em rascunho antes da finalização da roda
create or replace function public.remove_draft_match(p_match_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_deleted integer;
begin
  delete from public.matches
   where id = p_match_id
     and status = 'draft';

  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;

-- FINALIZA a roda e COMPUTA atomicamente todas as partidas pendentes (+ pontos + marcas de capote)
create or replace function public.finalize_daily_session(
  p_session_id uuid default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_session_id uuid;
  v_match record;
  v_duo_a public.duos;
  v_duo_b public.duos;
  v_win_delta smallint;
  v_lose_delta smallint;
  v_winners uuid[];
  v_losers uuid[];
  v_computed_matches integer := 0;
  v_capotes_count integer := 0;
  v_marks_cleared integer := 0;
  v_step_cleared integer := 0;
begin
  if p_session_id is not null then
    select id into v_session_id
      from public.daily_sessions
     where id = p_session_id
       and status = 'open';
  else
    select id into v_session_id
      from public.daily_sessions
     where status = 'open'
     order by started_at desc
     limit 1;
  end if;

  if v_session_id is null then
    raise exception 'Nenhuma roda aberta encontrada para finalizar.';
  end if;

  -- Processa cada partida da roda em ordem cronológica (match_number ASC)
  for v_match in
    select *
      from public.matches
     where session_id = v_session_id
       and status = 'draft'
       and canceled_at is null
     order by match_number asc, played_at asc
  loop
    select * into v_duo_a from public.duos where id = v_match.duo_a_id;
    select * into v_duo_b from public.duos where id = v_match.duo_b_id;

    v_win_delta := case when v_match.is_capote then 3 else 1 end;
    v_lose_delta := case when v_match.is_capote then -7 else 0 end;

    insert into public.match_participants (match_id, player_id, duo_id, side, points_delta)
    values
      (v_match.id, v_duo_a.player_low_id,  v_duo_a.id, 'A', case when v_match.winning_side = 'A' then v_win_delta else v_lose_delta end),
      (v_match.id, v_duo_a.player_high_id, v_duo_a.id, 'A', case when v_match.winning_side = 'A' then v_win_delta else v_lose_delta end),
      (v_match.id, v_duo_b.player_low_id,  v_duo_b.id, 'B', case when v_match.winning_side = 'B' then v_win_delta else v_lose_delta end),
      (v_match.id, v_duo_b.player_high_id, v_duo_b.id, 'B', case when v_match.winning_side = 'B' then v_win_delta else v_lose_delta end);

    if v_match.is_capote then
      v_capotes_count := v_capotes_count + 1;

      if v_match.winning_side = 'A' then
        v_winners := array[v_duo_a.player_low_id, v_duo_a.player_high_id];
        v_losers  := array[v_duo_b.player_low_id, v_duo_b.player_high_id];
      else
        v_winners := array[v_duo_b.player_low_id, v_duo_b.player_high_id];
        v_losers  := array[v_duo_a.player_low_id, v_duo_a.player_high_id];
      end if;

      insert into public.capote_marks (player_id, match_id, expires_at)
      select unnest(v_losers), v_match.id, now() + interval '1 year';

      update public.capote_marks
         set removed_at = now(),
             removed_by_match_id = v_match.id
       where player_id = any(v_winners)
         and removed_at is null
         and canceled_at is null
         and expires_at > now();

      get diagnostics v_step_cleared = row_count;
      v_marks_cleared := v_marks_cleared + v_step_cleared;
    end if;

    update public.matches
       set status = 'computed',
           computed_at = now()
     where id = v_match.id;

    v_computed_matches := v_computed_matches + 1;
  end loop;

  update public.daily_sessions
     set status = 'closed',
         closed_at = now()
   where id = v_session_id;

  return jsonb_build_object(
    'session_id', v_session_id,
    'computed_matches', v_computed_matches,
    'capotes_count', v_capotes_count,
    'capote_marks_cleared', v_marks_cleared
  );
end;
$$;

-- Estorna (soft delete) uma partida já computada e reverte marcas de capote
create or replace function public.cancel_match(p_match_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_updated integer;
begin
  update public.matches
     set canceled_at = now()
   where id = p_match_id
     and status = 'computed'
     and canceled_at is null;

  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    return false;
  end if;

  update public.capote_marks
     set canceled_at = now()
   where match_id = p_match_id
     and canceled_at is null;

  update public.capote_marks
     set removed_at = null,
         removed_by_match_id = null
   where removed_by_match_id = p_match_id;

  return true;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. VIEWS DE RANKING E MARCAS DE CAPOTE (America/Sao_Paulo)
-- Critério de desempate:
--   1. Maior pontuação (points DESC)
--   2. Maior número de vitórias (wins DESC)
--   3. Mais vitórias de capote (capotes_applied DESC)
--   4. Menor número de capotes sofridos (capotes_suffered ASC)
--   5. Maior taxa de vitória (win_rate DESC)
--   6. Ordem alfabética
-- -----------------------------------------------------------------------------

create or replace view public.v_active_capote_marks
with (security_invoker = true) as
select
  cm.id,
  cm.player_id,
  p.name as player_name,
  p.nickname as player_nickname,
  p.player_type,
  p.avatar_url as player_avatar_url,
  cm.match_id,
  cm.created_at,
  cm.expires_at,
  greatest(0, ceil(extract(epoch from (cm.expires_at - now())) / 86400.0))::int as days_remaining
from public.capote_marks cm
join public.players p on p.id = cm.player_id
join public.matches m on m.id = cm.match_id
where cm.removed_at is null
  and cm.canceled_at is null
  and m.canceled_at is null
  and m.status = 'computed'
  and cm.expires_at > now()
order by cm.expires_at asc;

create or replace view public.v_ranking_mensal
with (security_invoker = true) as
with active_marks as (
  select
    player_id,
    count(*)::int as active_capote_marks,
    min(expires_at) as nearest_capote_expires_at
  from public.v_active_capote_marks
  group by player_id
),
stats as (
  select
    p.id as player_id,
    p.name,
    p.nickname,
    p.player_type,
    p.avatar_url,
    coalesce(sum(mp.points_delta), 0)::int as points,
    count(mp.id)::int as matches_played,
    count(mp.id) filter (where mp.side = m.winning_side)::int as wins,
    count(mp.id) filter (where mp.side <> m.winning_side)::int as losses,
    count(mp.id) filter (where m.is_capote and mp.side = m.winning_side)::int as capotes_applied,
    count(mp.id) filter (where m.is_capote and mp.side <> m.winning_side)::int as capotes_suffered,
    coalesce(
      round(
        (count(mp.id) filter (where mp.side = m.winning_side))::numeric / nullif(count(mp.id), 0),
        4
      ),
      0
    ) as win_rate
  from public.match_participants mp
  join public.matches m on m.id = mp.match_id
  join public.players p on p.id = mp.player_id
  where m.canceled_at is null
    and m.status = 'computed'
    and date_trunc('month', m.played_at at time zone 'America/Sao_Paulo')
      = date_trunc('month', now() at time zone 'America/Sao_Paulo')
  group by p.id, p.name, p.nickname, p.player_type, p.avatar_url
)
select
  s.*,
  coalesce(am.active_capote_marks, 0)::int as active_capote_marks,
  am.nearest_capote_expires_at
from stats s
left join active_marks am on am.player_id = s.player_id
order by
  s.points desc,
  s.wins desc,
  s.capotes_applied desc,
  s.capotes_suffered asc,
  s.win_rate desc,
  s.name asc;

create or replace view public.v_ranking_anual
with (security_invoker = true) as
with active_marks as (
  select
    player_id,
    count(*)::int as active_capote_marks,
    min(expires_at) as nearest_capote_expires_at
  from public.v_active_capote_marks
  group by player_id
),
stats as (
  select
    p.id as player_id,
    p.name,
    p.nickname,
    p.player_type,
    p.avatar_url,
    coalesce(sum(mp.points_delta), 0)::int as points,
    count(mp.id)::int as matches_played,
    count(mp.id) filter (where mp.side = m.winning_side)::int as wins,
    count(mp.id) filter (where mp.side <> m.winning_side)::int as losses,
    count(mp.id) filter (where m.is_capote and mp.side = m.winning_side)::int as capotes_applied,
    count(mp.id) filter (where m.is_capote and mp.side <> m.winning_side)::int as capotes_suffered,
    coalesce(
      round(
        (count(mp.id) filter (where mp.side = m.winning_side))::numeric / nullif(count(mp.id), 0),
        4
      ),
      0
    ) as win_rate
  from public.match_participants mp
  join public.matches m on m.id = mp.match_id
  join public.players p on p.id = mp.player_id
  where m.canceled_at is null
    and m.status = 'computed'
    and date_trunc('year', m.played_at at time zone 'America/Sao_Paulo')
      = date_trunc('year', now() at time zone 'America/Sao_Paulo')
  group by p.id, p.name, p.nickname, p.player_type, p.avatar_url
)
select
  s.*,
  coalesce(am.active_capote_marks, 0)::int as active_capote_marks,
  am.nearest_capote_expires_at
from stats s
left join active_marks am on am.player_id = s.player_id
order by
  s.points desc,
  s.wins desc,
  s.capotes_applied desc,
  s.capotes_suffered asc,
  s.win_rate desc,
  s.name asc;

create or replace view public.v_ranking_dia
with (security_invoker = true) as
with active_marks as (
  select
    player_id,
    count(*)::int as active_capote_marks,
    min(expires_at) as nearest_capote_expires_at
  from public.v_active_capote_marks
  group by player_id
),
stats as (
  select
    p.id as player_id,
    p.name,
    p.nickname,
    p.player_type,
    p.avatar_url,
    coalesce(sum(mp.points_delta), 0)::int as points,
    count(mp.id)::int as matches_played,
    count(mp.id) filter (where mp.side = m.winning_side)::int as wins,
    count(mp.id) filter (where mp.side <> m.winning_side)::int as losses,
    count(mp.id) filter (where m.is_capote and mp.side = m.winning_side)::int as capotes_applied,
    count(mp.id) filter (where m.is_capote and mp.side <> m.winning_side)::int as capotes_suffered,
    coalesce(
      round(
        (count(mp.id) filter (where mp.side = m.winning_side))::numeric / nullif(count(mp.id), 0),
        4
      ),
      0
    ) as win_rate
  from public.match_participants mp
  join public.matches m on m.id = mp.match_id
  join public.players p on p.id = mp.player_id
  where m.canceled_at is null
    and m.status = 'computed'
    and (m.played_at at time zone 'America/Sao_Paulo')::date
      = (now() at time zone 'America/Sao_Paulo')::date
  group by p.id, p.name, p.nickname, p.player_type, p.avatar_url
)
select
  s.*,
  coalesce(am.active_capote_marks, 0)::int as active_capote_marks,
  am.nearest_capote_expires_at
from stats s
left join active_marks am on am.player_id = s.player_id
order by
  s.points desc,
  s.wins desc,
  s.capotes_applied desc,
  s.capotes_suffered asc,
  s.win_rate desc,
  s.name asc;

-- Ranking de Duplas de Hoje (todas as partidas COMPUTADAS na data de hoje em Brasília)
create or replace view public.v_duplas_sessao
with (security_invoker = true) as
with duo_matches as (
  select
    m.session_id,
    m.id as match_id,
    m.duo_a_id as duo_id,
    (m.winning_side = 'A') as won,
    m.is_capote,
    case
      when m.winning_side = 'A' and m.is_capote then 3
      when m.winning_side = 'A' and not m.is_capote then 1
      when m.winning_side <> 'A' and m.is_capote then -7
      else 0
    end as points_delta
  from public.matches m
  where m.canceled_at is null
    and m.status = 'computed'
    and (m.played_at at time zone 'America/Sao_Paulo')::date
      = (now() at time zone 'America/Sao_Paulo')::date

  union all

  select
    m.session_id,
    m.id as match_id,
    m.duo_b_id as duo_id,
    (m.winning_side = 'B') as won,
    m.is_capote,
    case
      when m.winning_side = 'B' and m.is_capote then 3
      when m.winning_side = 'B' and not m.is_capote then 1
      when m.winning_side <> 'B' and m.is_capote then -7
      else 0
    end as points_delta
  from public.matches m
  where m.canceled_at is null
    and m.status = 'computed'
    and (m.played_at at time zone 'America/Sao_Paulo')::date
      = (now() at time zone 'America/Sao_Paulo')::date
)
select
  max(dm.session_id::text)::uuid as session_id,
  d.id as duo_id,
  d.name as duo_name,
  p1.id as player_low_id,
  p1.name as player_low_name,
  p1.player_type as player_low_type,
  p1.avatar_url as player_low_avatar_url,
  p2.id as player_high_id,
  p2.name as player_high_name,
  p2.player_type as player_high_type,
  p2.avatar_url as player_high_avatar_url,
  coalesce(sum(dm.points_delta), 0)::int as points,
  count(dm.match_id)::int as matches_played,
  count(dm.match_id) filter (where dm.won)::int as wins,
  count(dm.match_id) filter (where not dm.won)::int as losses,
  count(dm.match_id) filter (where dm.won and dm.is_capote)::int as capotes_applied,
  count(dm.match_id) filter (where not dm.won and dm.is_capote)::int as capotes_suffered,
  coalesce(
    round(
      (count(dm.match_id) filter (where dm.won))::numeric / nullif(count(dm.match_id), 0),
      4
    ),
    0
  ) as win_rate
from duo_matches dm
join public.duos d on d.id = dm.duo_id
join public.players p1 on p1.id = d.player_low_id
join public.players p2 on p2.id = d.player_high_id
group by
  d.id,
  d.name,
  p1.id, p1.name, p1.player_type, p1.avatar_url,
  p2.id, p2.name, p2.player_type, p2.avatar_url
order by
  points desc,
  wins desc,
  capotes_applied desc,
  capotes_suffered asc,
  win_rate desc,
  d.name asc;

-- Ranking de Duplas Mensal (mês corrente em Brasília — acumula recorrência)
create or replace view public.v_duplas_mensal
with (security_invoker = true) as
with duo_matches as (
  select
    m.session_id,
    m.id as match_id,
    m.duo_a_id as duo_id,
    (m.winning_side = 'A') as won,
    m.is_capote,
    case
      when m.winning_side = 'A' and m.is_capote then 3
      when m.winning_side = 'A' and not m.is_capote then 1
      when m.winning_side <> 'A' and m.is_capote then -7
      else 0
    end as points_delta
  from public.matches m
  where m.canceled_at is null
    and m.status = 'computed'
    and date_trunc('month', m.played_at at time zone 'America/Sao_Paulo')
      = date_trunc('month', now() at time zone 'America/Sao_Paulo')

  union all

  select
    m.session_id,
    m.id as match_id,
    m.duo_b_id as duo_id,
    (m.winning_side = 'B') as won,
    m.is_capote,
    case
      when m.winning_side = 'B' and m.is_capote then 3
      when m.winning_side = 'B' and not m.is_capote then 1
      when m.winning_side <> 'B' and m.is_capote then -7
      else 0
    end as points_delta
  from public.matches m
  where m.canceled_at is null
    and m.status = 'computed'
    and date_trunc('month', m.played_at at time zone 'America/Sao_Paulo')
      = date_trunc('month', now() at time zone 'America/Sao_Paulo')
)
select
  max(dm.session_id::text)::uuid as session_id,
  d.id as duo_id,
  d.name as duo_name,
  p1.id as player_low_id,
  p1.name as player_low_name,
  p1.player_type as player_low_type,
  p1.avatar_url as player_low_avatar_url,
  p2.id as player_high_id,
  p2.name as player_high_name,
  p2.player_type as player_high_type,
  p2.avatar_url as player_high_avatar_url,
  coalesce(sum(dm.points_delta), 0)::int as points,
  count(dm.match_id)::int as matches_played,
  count(dm.match_id) filter (where dm.won)::int as wins,
  count(dm.match_id) filter (where not dm.won)::int as losses,
  count(dm.match_id) filter (where dm.won and dm.is_capote)::int as capotes_applied,
  count(dm.match_id) filter (where not dm.won and dm.is_capote)::int as capotes_suffered,
  coalesce(
    round(
      (count(dm.match_id) filter (where dm.won))::numeric / nullif(count(dm.match_id), 0),
      4
    ),
    0
  ) as win_rate
from duo_matches dm
join public.duos d on d.id = dm.duo_id
join public.players p1 on p1.id = d.player_low_id
join public.players p2 on p2.id = d.player_high_id
group by
  d.id,
  d.name,
  p1.id, p1.name, p1.player_type, p1.avatar_url,
  p2.id, p2.name, p2.player_type, p2.avatar_url
order by
  points desc,
  wins desc,
  capotes_applied desc,
  capotes_suffered asc,
  win_rate desc,
  d.name asc;

-- Ranking de Duplas Anual (ano corrente em Brasília — acumula recorrência)
create or replace view public.v_duplas_anual
with (security_invoker = true) as
with duo_matches as (
  select
    m.session_id,
    m.id as match_id,
    m.duo_a_id as duo_id,
    (m.winning_side = 'A') as won,
    m.is_capote,
    case
      when m.winning_side = 'A' and m.is_capote then 3
      when m.winning_side = 'A' and not m.is_capote then 1
      when m.winning_side <> 'A' and m.is_capote then -7
      else 0
    end as points_delta
  from public.matches m
  where m.canceled_at is null
    and m.status = 'computed'
    and date_trunc('year', m.played_at at time zone 'America/Sao_Paulo')
      = date_trunc('year', now() at time zone 'America/Sao_Paulo')

  union all

  select
    m.session_id,
    m.id as match_id,
    m.duo_b_id as duo_id,
    (m.winning_side = 'B') as won,
    m.is_capote,
    case
      when m.winning_side = 'B' and m.is_capote then 3
      when m.winning_side = 'B' and not m.is_capote then 1
      when m.winning_side <> 'B' and m.is_capote then -7
      else 0
    end as points_delta
  from public.matches m
  where m.canceled_at is null
    and m.status = 'computed'
    and date_trunc('year', m.played_at at time zone 'America/Sao_Paulo')
      = date_trunc('year', now() at time zone 'America/Sao_Paulo')
)
select
  max(dm.session_id::text)::uuid as session_id,
  d.id as duo_id,
  d.name as duo_name,
  p1.id as player_low_id,
  p1.name as player_low_name,
  p1.player_type as player_low_type,
  p1.avatar_url as player_low_avatar_url,
  p2.id as player_high_id,
  p2.name as player_high_name,
  p2.player_type as player_high_type,
  p2.avatar_url as player_high_avatar_url,
  coalesce(sum(dm.points_delta), 0)::int as points,
  count(dm.match_id)::int as matches_played,
  count(dm.match_id) filter (where dm.won)::int as wins,
  count(dm.match_id) filter (where not dm.won)::int as losses,
  count(dm.match_id) filter (where dm.won and dm.is_capote)::int as capotes_applied,
  count(dm.match_id) filter (where not dm.won and dm.is_capote)::int as capotes_suffered,
  coalesce(
    round(
      (count(dm.match_id) filter (where dm.won))::numeric / nullif(count(dm.match_id), 0),
      4
    ),
    0
  ) as win_rate
from duo_matches dm
join public.duos d on d.id = dm.duo_id
join public.players p1 on p1.id = d.player_low_id
join public.players p2 on p2.id = d.player_high_id
group by
  d.id,
  d.name,
  p1.id, p1.name, p1.player_type, p1.avatar_url,
  p2.id, p2.name, p2.player_type, p2.avatar_url
order by
  points desc,
  wins desc,
  capotes_applied desc,
  capotes_suffered asc,
  win_rate desc,
  d.name asc;

-- -----------------------------------------------------------------------------
-- 5. PERMISSÕES EXPLÍCITAS PARA API REST / RPC DO SUPABASE
-- -----------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.start_daily_session(uuid[]) to authenticated;
grant execute on function public.upsert_duo(uuid, uuid, text) to authenticated;
grant execute on function public.add_match_to_session(uuid, uuid, char, boolean, text, uuid) to authenticated;
grant execute on function public.remove_draft_match(uuid) to authenticated;
grant execute on function public.finalize_daily_session(uuid) to authenticated;
grant execute on function public.cancel_match(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 6. SUPABASE STORAGE — Bucket Público para Fotos dos Jogadores (avatars)
-- -----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Leitura pública de avatares" on storage.objects;
create policy "Leitura pública de avatares"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'avatars');

drop policy if exists "Mesários enviam avatares" on storage.objects;
create policy "Mesários enviam avatares"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'avatars');

drop policy if exists "Mesários atualizam avatares" on storage.objects;
create policy "Mesários atualizam avatares"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'avatars')
  with check (bucket_id = 'avatars');

drop policy if exists "Mesários removem avatares" on storage.objects;
create policy "Mesários removem avatares"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'avatars');
