import { formatPlayerType } from '../domain/scoring';
import type {
  AddDraftMatchResult,
  DailySession,
  Duo,
  FinalizeSessionResult,
  MatchRecord,
  MatchSide,
  MatchWithDetails,
  Player,
} from '../domain/types';
import { isSupabaseConfigured, requireSupabase, supabase } from './supabase';

export interface CurrentSessionInfo {
  session: DailySession | null;
  playerIds: string[];
  draftMatches: MatchWithDetails[];
  matchCountTodayComputed: number;
  nextMatchNumber: number;
}

function enrichSupabaseMatches(
  matches: MatchRecord[],
  duos: Duo[],
  players: Player[],
): MatchWithDetails[] {
  const duoMap = new Map(duos.map((d) => [d.id, d]));
  const playerMap = new Map(players.map((p) => [p.id, p]));

  const formatDuoPlayers = (duoId: string): string => {
    const duo = duoMap.get(duoId);
    if (!duo) return '';
    const p1 = playerMap.get(duo.player_low_id);
    const p2 = playerMap.get(duo.player_high_id);
    if (!p1 || !p2) return '';
    return `${p1.name} (${formatPlayerType(p1.player_type)}) & ${p2.name} (${formatPlayerType(p2.player_type)})`;
  };

  return matches.map((m) => ({
    ...m,
    duo_a_name: duoMap.get(m.duo_a_id)?.name ?? 'Dupla A',
    duo_a_players: formatDuoPlayers(m.duo_a_id),
    duo_b_name: duoMap.get(m.duo_b_id)?.name ?? 'Dupla B',
    duo_b_players: formatDuoPlayers(m.duo_b_id),
  }));
}

export async function getCurrentSessionInfo(): Promise<CurrentSessionInfo> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      session: null,
      playerIds: [],
      draftMatches: [],
      matchCountTodayComputed: 0,
      nextMatchNumber: 1,
    };
  }

  const [sessionsRes, todayMatchesRes] = await Promise.all([
    supabase
      .from('daily_sessions')
      .select('*')
      .eq('status', 'open')
      .order('started_at', { ascending: false })
      .limit(1),
    supabase.from('v_duplas_sessao').select('matches_played'),
  ]);

  if (sessionsRes.error) throw new Error(sessionsRes.error.message);

  const totalDuoEntries = (
    (todayMatchesRes.data ?? []) as Array<{ matches_played: number }>
  ).reduce((sum, row) => sum + Number(row.matches_played), 0);
  const matchCountTodayComputed = Math.floor(totalDuoEntries / 2);

  const openSession =
    ((sessionsRes.data ?? [])[0] as DailySession | undefined) ?? null;

  if (!openSession) {
    return {
      session: null,
      playerIds: [],
      draftMatches: [],
      matchCountTodayComputed,
      nextMatchNumber: 1,
    };
  }

  const [spRes, matchesRes, duosRes, playersRes] = await Promise.all([
    supabase
      .from('session_players')
      .select('player_id')
      .eq('session_id', openSession.id),
    supabase
      .from('matches')
      .select('*')
      .eq('session_id', openSession.id)
      .order('match_number', { ascending: true }),
    supabase.from('duos').select('*'),
    supabase.from('players').select('*'),
  ]);

  if (spRes.error) throw new Error(spRes.error.message);
  if (matchesRes.error) throw new Error(matchesRes.error.message);
  if (duosRes.error) throw new Error(duosRes.error.message);
  if (playersRes.error) throw new Error(playersRes.error.message);

  const sessionMatches = (matchesRes.data ?? []) as MatchRecord[];
  const drafts = sessionMatches.filter(
    (m) => m.status === 'draft' && m.canceled_at === null,
  );
  const maxNum = sessionMatches.reduce(
    (acc, m) => Math.max(acc, m.match_number),
    0,
  );

  return {
    session: openSession,
    playerIds: ((spRes.data ?? []) as Array<{ player_id: string }>).map(
      (r) => r.player_id,
    ),
    draftMatches: enrichSupabaseMatches(
      drafts,
      (duosRes.data ?? []) as Duo[],
      (playersRes.data ?? []) as Player[],
    ),
    matchCountTodayComputed,
    nextMatchNumber: maxNum + 1,
  };
}

export async function startDailySession(playerIds: string[]): Promise<string> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('start_daily_session', {
    p_player_ids: playerIds,
  });

  if (error) throw new Error(error.message);
  return String(data);
}

export async function addPlayerToSession(
  sessionId: string,
  playerId: string,
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('session_players')
    .upsert({ session_id: sessionId, player_id: playerId });

  if (error) throw new Error(error.message);
}

export async function removePlayerFromSession(
  sessionId: string,
  playerId: string,
): Promise<void> {
  const client = requireSupabase();
  const { error } = await client
    .from('session_players')
    .delete()
    .eq('session_id', sessionId)
    .eq('player_id', playerId);

  if (error) throw new Error(error.message);
}

export async function addMatchToSession(params: {
  sessionId: string;
  duoAId: string;
  duoBId: string;
  winningSide: MatchSide;
  isCapote: boolean;
  notes?: string;
}): Promise<AddDraftMatchResult> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('add_match_to_session', {
    p_duo_a_id: params.duoAId,
    p_duo_b_id: params.duoBId,
    p_winning_side: params.winningSide,
    p_is_capote: params.isCapote,
    p_notes: params.notes?.trim() || null,
    p_session_id: params.sessionId,
  });

  if (error) throw new Error(error.message);
  return data as AddDraftMatchResult;
}

export async function removeDraftMatch(matchId: string): Promise<boolean> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('remove_draft_match', {
    p_match_id: matchId,
  });

  if (error) throw new Error(error.message);
  return Boolean(data);
}

export async function finalizeDailySession(
  sessionId?: string,
): Promise<FinalizeSessionResult> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('finalize_daily_session', {
    p_session_id: sessionId ?? null,
  });

  if (error) throw new Error(error.message);
  return data as FinalizeSessionResult;
}

export async function cancelMatch(matchId: string): Promise<boolean> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('cancel_match', {
    p_match_id: matchId,
  });

  if (error) throw new Error(error.message);
  return Boolean(data);
}

export async function listRecentMatches(limit = 30): Promise<MatchWithDetails[]> {
  if (!isSupabaseConfigured || !supabase) return [];

  const [matchesRes, duosRes, playersRes] = await Promise.all([
    supabase
      .from('matches')
      .select('*')
      .eq('status', 'computed')
      .order('played_at', { ascending: false })
      .limit(limit),
    supabase.from('duos').select('*'),
    supabase.from('players').select('*'),
  ]);

  if (matchesRes.error) throw new Error(matchesRes.error.message);
  if (duosRes.error) throw new Error(duosRes.error.message);
  if (playersRes.error) throw new Error(playersRes.error.message);

  return enrichSupabaseMatches(
    (matchesRes.data ?? []) as MatchRecord[],
    (duosRes.data ?? []) as Duo[],
    (playersRes.data ?? []) as Player[],
  );
}
