import { describe, expect, it } from 'vitest';
import {
  buildAutoDuoName,
  calculateMatchPoints,
  compareRankingEntries,
  daysUntilExpiration,
  formatMatchNumber,
  formatPoints,
  hasPointsTie,
  isCapoteMarkActive,
  normalizeDuoPair,
  previewMatchOutcome,
  validateMatchDuos,
} from './scoring';

describe('Regras de pontuação de sinuca', () => {
  it('calcula corretamente vitória e derrota normal (+1 / 0)', () => {
    expect(calculateMatchPoints(true, false)).toBe(1);
    expect(calculateMatchPoints(false, false)).toBe(0);
  });

  it('calcula corretamente vitória e derrota de capote (+3 / -7)', () => {
    expect(calculateMatchPoints(true, true)).toBe(3);
    expect(calculateMatchPoints(false, true)).toBe(-7);
  });

  it('gera prévia correta para Lado A e Lado B', () => {
    expect(previewMatchOutcome('A', false)).toEqual({
      sideADelta: 1,
      sideBDelta: 0,
      winDelta: 1,
      loseDelta: 0,
    });

    expect(previewMatchOutcome('B', true)).toEqual({
      sideADelta: -7,
      sideBDelta: 3,
      winDelta: 3,
      loseDelta: -7,
    });
  });

  it('formata pontos com sinal e singular/plural corretos', () => {
    expect(formatPoints(1)).toBe('+1 pt');
    expect(formatPoints(3)).toBe('+3 pts');
    expect(formatPoints(0)).toBe('0 pt');
    expect(formatPoints(-1)).toBe('-1 pt');
    expect(formatPoints(-7)).toBe('-7 pts');
    expect(formatMatchNumber(5)).toBe('#05');
  });
});

describe('Duplas e validações 2x2', () => {
  it('normaliza o par de jogadores independente da ordem', () => {
    expect(normalizeDuoPair('uuid-b', 'uuid-a')).toEqual(['uuid-a', 'uuid-b']);
    expect(normalizeDuoPair('uuid-a', 'uuid-b')).toEqual(['uuid-a', 'uuid-b']);
  });

  it('impede dupla com o mesmo jogador repetido', () => {
    expect(() => normalizeDuoPair('p1', 'p1')).toThrow();
  });

  it('gera nome automático limpo para dupla', () => {
    expect(buildAutoDuoName(' João ', ' Maria ')).toBe('João & Maria');
  });

  it('valida que os 4 jogadores da partida são distintos', () => {
    const duoA = { id: 'd1', player_low_id: 'p1', player_high_id: 'p2' };
    const duoB = { id: 'd2', player_low_id: 'p3', player_high_id: 'p4' };
    const duoConflito = { id: 'd3', player_low_id: 'p2', player_high_id: 'p4' };

    expect(validateMatchDuos(duoA, duoB).valid).toBe(true);
    expect(validateMatchDuos(duoA, duoA).valid).toBe(false);
    expect(validateMatchDuos(duoA, duoConflito).valid).toBe(false);
  });
});

describe('Critérios de desempate do ranking (vitórias primeiro)', () => {
  it('desempata por pontos, vitórias, vitórias de capote, menos capotes sofridos e win rate', () => {
    const list = [
      { name: 'Carlão', points: 5, wins: 3, capotes_applied: 0, capotes_suffered: 1, win_rate: 0.6 },
      { name: 'Beto', points: 5, wins: 4, capotes_applied: 0, capotes_suffered: 1, win_rate: 0.5 },
      { name: 'Juninho', points: 5, wins: 3, capotes_applied: 0, capotes_suffered: 0, win_rate: 0.5 },
      { name: 'Lucas', points: 5, wins: 3, capotes_applied: 1, capotes_suffered: 0, win_rate: 0.5 },
      { name: 'Dudu', points: 8, wins: 2, capotes_applied: 1, capotes_suffered: 0, win_rate: 1 },
    ];

    const sorted = [...list].sort(compareRankingEntries);
    expect(sorted.map((x) => x.name)).toEqual([
      'Dudu',
      'Beto',
      'Lucas',
      'Juninho',
      'Carlão',
    ]);
  });

  it('identifica corretamente empate de pontos para sinalizar o desempate por vitórias', () => {
    const entries = [{ points: 10 }, { points: 5 }, { points: 5 }, { points: 2 }];
    expect(hasPointsTie(entries, 0)).toBe(false);
    expect(hasPointsTie(entries, 1)).toBe(true);
    expect(hasPointsTie(entries, 2)).toBe(true);
    expect(hasPointsTie(entries, 3)).toBe(false);
  });
});

describe('Regras da marca de capote (+1 ano)', () => {
  it('considera ativa apenas marca não removida, não cancelada e não expirada', () => {
    const now = new Date('2026-12-07T12:00:00Z');

    expect(
      isCapoteMarkActive(
        {
          removed_at: null,
          canceled_at: null,
          expires_at: '2027-12-07T12:00:00Z',
        },
        now,
      ),
    ).toBe(true);

    expect(
      isCapoteMarkActive(
        {
          removed_at: '2026-12-08T12:00:00Z',
          canceled_at: null,
          expires_at: '2027-12-07T12:00:00Z',
        },
        now,
      ),
    ).toBe(false);

    expect(
      isCapoteMarkActive(
        {
          removed_at: null,
          canceled_at: '2026-12-07T12:05:00Z',
          expires_at: '2027-12-07T12:00:00Z',
        },
        now,
      ),
    ).toBe(false);

    expect(
      isCapoteMarkActive(
        {
          removed_at: null,
          canceled_at: null,
          expires_at: '2026-12-06T12:00:00Z',
        },
        now,
      ),
    ).toBe(false);
  });

  it('calcula dias restantes até a expiração', () => {
    const now = new Date('2026-12-07T12:00:00Z');
    expect(daysUntilExpiration('2026-12-17T12:00:00Z', now)).toBe(10);
    expect(daysUntilExpiration('2026-12-01T12:00:00Z', now)).toBe(0);
  });
});
