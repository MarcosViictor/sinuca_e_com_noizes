import type {
  CapoteMark,
  Duo,
  MatchOutcomePreview,
  MatchSide,
  RankingEntry,
} from './types';

export const SCORING_RULES = {
  NORMAL_WIN: 1,
  NORMAL_LOSS: 0,
  CAPOTE_WIN: 3,
  CAPOTE_LOSS: -7,
  CAPOTE_EXPIRATION_YEARS: 1,
} as const;

export function calculateMatchPoints(isWinner: boolean, isCapote: boolean): number {
  if (isWinner) {
    return isCapote ? SCORING_RULES.CAPOTE_WIN : SCORING_RULES.NORMAL_WIN;
  }
  return isCapote ? SCORING_RULES.CAPOTE_LOSS : SCORING_RULES.NORMAL_LOSS;
}

export function previewMatchOutcome(
  winningSide: MatchSide,
  isCapote: boolean,
): MatchOutcomePreview {
  const winDelta = calculateMatchPoints(true, isCapote);
  const loseDelta = calculateMatchPoints(false, isCapote);

  return {
    sideADelta: winningSide === 'A' ? winDelta : loseDelta,
    sideBDelta: winningSide === 'B' ? winDelta : loseDelta,
    winDelta,
    loseDelta,
  };
}

export function normalizeDuoPair(player1Id: string, player2Id: string): [string, string] {
  if (!player1Id || !player2Id) {
    throw new Error('Selecione dois jogadores para formar a dupla.');
  }
  if (player1Id === player2Id) {
    throw new Error('Os dois jogadores da dupla precisam ser diferentes.');
  }
  return player1Id < player2Id ? [player1Id, player2Id] : [player2Id, player1Id];
}

export function buildAutoDuoName(player1Name: string, player2Name: string): string {
  return `${player1Name.trim()} & ${player2Name.trim()}`;
}

export function validateMatchDuos(
  duoA: Pick<Duo, 'id' | 'player_low_id' | 'player_high_id'> | null | undefined,
  duoB: Pick<Duo, 'id' | 'player_low_id' | 'player_high_id'> | null | undefined,
): { valid: boolean; error?: string } {
  if (!duoA || !duoB) {
    return { valid: false, error: 'Selecione as duas duplas na mesa.' };
  }
  if (duoA.id === duoB.id) {
    return { valid: false, error: 'Escolha duas duplas diferentes para a partida.' };
  }

  const uniquePlayers = new Set([
    duoA.player_low_id,
    duoA.player_high_id,
    duoB.player_low_id,
    duoB.player_high_id,
  ]);

  if (uniquePlayers.size !== 4) {
    return {
      valid: false,
      error: 'Um mesmo jogador não pode jogar nos dois lados ao mesmo tempo.',
    };
  }

  return { valid: true };
}

export interface RankableStats {
  points: number;
  wins: number;
  capotes_applied?: number;
  capotes_suffered: number;
  win_rate: number;
  name?: string;
  duo_name?: string;
}

/**
 * Critérios oficiais de desempate:
 * 1. Maior pontuação total
 * 2. Maior número de vitórias (desempate principal)
 * 3. Maior número de vitórias de capote
 * 4. Menor número de capotes sofridos
 * 5. Maior taxa de vitória (Win Rate)
 * 6. Ordem alfabética
 */
export function compareRankingEntries(a: RankableStats, b: RankableStats): number {
  if (b.points !== a.points) return b.points - a.points;
  if (b.wins !== a.wins) return b.wins - a.wins;

  const capAppA = a.capotes_applied ?? 0;
  const capAppB = b.capotes_applied ?? 0;
  if (capAppB !== capAppA) return capAppB - capAppA;

  if (a.capotes_suffered !== b.capotes_suffered) {
    return a.capotes_suffered - b.capotes_suffered;
  }
  if (b.win_rate !== a.win_rate) return b.win_rate - a.win_rate;

  const labelA = a.name ?? a.duo_name ?? '';
  const labelB = b.name ?? b.duo_name ?? '';
  return labelA.localeCompare(labelB, 'pt-BR');
}

export function hasPointsTie(
  entries: ReadonlyArray<{ points: number }>,
  index: number,
): boolean {
  const current = entries[index];
  if (!current) return false;
  const prev = entries[index - 1];
  const next = entries[index + 1];
  return (
    (prev !== undefined && prev.points === current.points) ||
    (next !== undefined && next.points === current.points)
  );
}

export function isCapoteMarkActive(
  mark: Pick<CapoteMark, 'removed_at' | 'canceled_at' | 'expires_at'>,
  now: Date = new Date(),
): boolean {
  if (mark.removed_at !== null || mark.canceled_at !== null) {
    return false;
  }
  return new Date(mark.expires_at).getTime() > now.getTime();
}

export function daysUntilExpiration(expiresAt: string, now: Date = new Date()): number {
  const diffMs = new Date(expiresAt).getTime() - now.getTime();
  if (diffMs <= 0) return 0;
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function formatPoints(points: number): string {
  const abs = Math.abs(points);
  const unit = abs <= 1 ? 'pt' : 'pts';
  if (points > 0) return `+${points} ${unit}`;
  if (points < 0) return `${points} ${unit}`;
  return `0 pt`;
}

export function formatMatchNumber(matchNumber: number): string {
  return `#${String(matchNumber).padStart(2, '0')}`;
}

export function formatPlayerType(playerType: 'fixo' | 'convidado'): string {
  return playerType === 'fixo' ? 'Fixo' : 'Convidado';
}

const MID_RANK_ZUEIRAS = [
  'Só na cola do líder',
  'Joga bonito, mas entrega na 8',
  'Especialista em bola espirrada',
  'Aqueceu o giz e esqueceu a mira',
  'Taco afiado no discurso, tímido na caçapa',
  'Prometeu virada depois da sobremesa',
];

export function getZueiraLeaderPhrase(period: 'mensal' | 'anual' | 'dia'): string {
  if (period === 'anual') {
    return 'Líder absoluto da temporada. Rei da caçapa no ano.';
  }
  if (period === 'dia') {
    return 'Mandando na mesa hoje. Quem desafia?';
  }
  return 'Tá impossível no almoço. Ninguém tira o taco da mão dele.';
}

export function getZueiraSubtitle(
  entry: RankingEntry,
  rankIndex: number,
  totalPlayers: number,
  zueiraEnabled: boolean,
): string {
  const record = `${entry.wins}V ${entry.losses}D`;
  if (!zueiraEnabled) {
    const wr = Math.round(entry.win_rate * 100);
    return `${record} • ${wr}% aproveitamento`;
  }

  if (entry.nickname && entry.nickname.trim().length > 0) {
    return `${record} • "${entry.nickname.trim()}"`;
  }

  if (rankIndex === totalPlayers - 1 && totalPlayers >= 3) {
    return `${record} • Segurando a lanterna com carinho`;
  }

  if (rankIndex === 1) {
    return `${record} • ${MID_RANK_ZUEIRAS[0]}`;
  }

  const hash = entry.name
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const idx = (hash + rankIndex) % MID_RANK_ZUEIRAS.length;
  return `${record} • ${MID_RANK_ZUEIRAS[idx]}`;
}
