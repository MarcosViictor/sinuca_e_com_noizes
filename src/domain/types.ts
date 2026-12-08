export type PlayerType = 'fixo' | 'convidado';
export type MatchSide = 'A' | 'B';
export type SessionStatus = 'open' | 'closed';
export type MatchStatus = 'draft' | 'computed';
export type RankingPeriod = 'mensal' | 'anual' | 'dia';
export type TabId = 'partida' | 'rankings' | 'historico' | 'ajustes';

export interface Player {
  id: string;
  name: string;
  nickname: string | null;
  player_type: PlayerType;
  avatar_url: string | null;
  active: boolean;
  created_at: string;
}

export interface Duo {
  id: string;
  name: string;
  player_low_id: string;
  player_high_id: string;
  created_at: string;
}

export interface DuoWithPlayers extends Duo {
  player_low: Player;
  player_high: Player;
  active_capote_marks: number;
}

export interface DailySession {
  id: string;
  session_date: string;
  status: SessionStatus;
  started_at: string;
  closed_at: string | null;
  created_by: string | null;
}

export interface SessionPlayer {
  session_id: string;
  player_id: string;
  joined_at: string;
}

export interface MatchRecord {
  id: string;
  session_id: string;
  match_number: number;
  duo_a_id: string;
  duo_b_id: string;
  winning_side: MatchSide;
  is_capote: boolean;
  status: MatchStatus;
  notes: string | null;
  played_at: string;
  computed_at: string | null;
  created_by: string | null;
  canceled_at: string | null;
}

export interface MatchWithDetails extends MatchRecord {
  duo_a_name: string;
  duo_a_players: string;
  duo_b_name: string;
  duo_b_players: string;
}

export interface MatchParticipant {
  id: string;
  match_id: string;
  player_id: string;
  duo_id: string;
  side: MatchSide;
  points_delta: number;
}

export interface CapoteMark {
  id: string;
  player_id: string;
  match_id: string;
  created_at: string;
  expires_at: string;
  removed_at: string | null;
  removed_by_match_id: string | null;
  canceled_at: string | null;
}

export interface ActiveCapoteMark {
  id: string;
  player_id: string;
  player_name: string;
  player_nickname: string | null;
  player_type: PlayerType;
  player_avatar_url: string | null;
  match_id: string;
  created_at: string;
  expires_at: string;
  days_remaining: number;
}

export interface RankingEntry {
  player_id: string;
  name: string;
  nickname: string | null;
  player_type: PlayerType;
  avatar_url: string | null;
  points: number;
  matches_played: number;
  wins: number;
  losses: number;
  capotes_applied: number;
  capotes_suffered: number;
  win_rate: number;
  active_capote_marks: number;
  nearest_capote_expires_at: string | null;
}

export interface DuoRankingEntry {
  session_id: string;
  duo_id: string;
  duo_name: string;
  player_low_id: string;
  player_low_name: string;
  player_low_type: PlayerType;
  player_low_avatar_url: string | null;
  player_high_id: string;
  player_high_name: string;
  player_high_type: PlayerType;
  player_high_avatar_url: string | null;
  points: number;
  matches_played: number;
  wins: number;
  losses: number;
  capotes_applied: number;
  capotes_suffered: number;
  win_rate: number;
}

export interface MatchOutcomePreview {
  sideADelta: number;
  sideBDelta: number;
  winDelta: number;
  loseDelta: number;
}

export interface AddDraftMatchResult {
  match_id: string;
  session_id: string;
  match_number: number;
  is_capote: boolean;
  status: 'draft';
}

export interface FinalizeSessionResult {
  session_id: string;
  computed_matches: number;
  capotes_count: number;
  capote_marks_cleared: number;
}

export interface AppPreferences {
  zueiraPesada: boolean;
  buzinaCapote: boolean;
  contadorExpiracao: boolean;
  darkMode: boolean;
}

export interface AuthUserInfo {
  id: string;
  email: string | null;
}

export interface BackupSnapshot {
  exported_at: string;
  source: 'supabase';
  app_version: string;
  data: {
    players: Player[];
    duos: Duo[];
    daily_sessions: DailySession[];
    session_players?: SessionPlayer[];
    matches: MatchRecord[];
    match_participants: MatchParticipant[];
    capote_marks: CapoteMark[];
  };
}
