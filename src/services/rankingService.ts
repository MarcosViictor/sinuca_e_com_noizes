import type {
  ActiveCapoteMark,
  DuoRankingEntry,
  RankingEntry,
  RankingPeriod,
} from '../domain/types';
import { isSupabaseConfigured, supabase } from './supabase';

const INDIVIDUAL_VIEW: Record<RankingPeriod, string> = {
  mensal: 'v_ranking_mensal',
  anual: 'v_ranking_anual',
  dia: 'v_ranking_dia',
};

const DUO_VIEW: Record<RankingPeriod, string> = {
  dia: 'v_duplas_sessao',
  mensal: 'v_duplas_mensal',
  anual: 'v_duplas_anual',
};

export async function getIndividualRanking(
  period: RankingPeriod,
): Promise<RankingEntry[]> {
  if (!isSupabaseConfigured || !supabase) return [];

  const { data, error } = await supabase.from(INDIVIDUAL_VIEW[period]).select('*');
  if (error) throw new Error(error.message);

  return ((data ?? []) as RankingEntry[]).map((row) => ({
    ...row,
    points: Number(row.points),
    matches_played: Number(row.matches_played),
    wins: Number(row.wins),
    losses: Number(row.losses),
    capotes_applied: Number(row.capotes_applied),
    capotes_suffered: Number(row.capotes_suffered),
    win_rate: Number(row.win_rate),
    active_capote_marks: Number(row.active_capote_marks),
  }));
}

export async function getDuoRanking(
  period: RankingPeriod = 'dia',
): Promise<DuoRankingEntry[]> {
  if (!isSupabaseConfigured || !supabase) return [];

  const { data, error } = await supabase.from(DUO_VIEW[period]).select('*');
  if (error) throw new Error(error.message);

  return ((data ?? []) as DuoRankingEntry[]).map((row) => ({
    ...row,
    points: Number(row.points),
    matches_played: Number(row.matches_played),
    wins: Number(row.wins),
    losses: Number(row.losses),
    capotes_applied: Number(row.capotes_applied),
    capotes_suffered: Number(row.capotes_suffered),
    win_rate: Number(row.win_rate),
  }));
}

export async function getActiveCapoteMarks(): Promise<ActiveCapoteMark[]> {
  if (!isSupabaseConfigured || !supabase) return [];

  const { data, error } = await supabase
    .from('v_active_capote_marks')
    .select('*');
  if (error) throw new Error(error.message);

  return ((data ?? []) as ActiveCapoteMark[]).map((row) => ({
    ...row,
    days_remaining: Number(row.days_remaining),
  }));
}
