import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { CapoteBadge } from '../components/CapoteBadge';
import { Icon } from '../components/Icon';
import { NewDuoModal } from '../components/NewDuoModal';
import {
  buildAutoDuoName,
  formatMatchNumber,
  formatPlayerType,
  formatPoints,
  normalizeDuoPair,
  previewMatchOutcome,
  validateMatchDuos,
} from '../domain/scoring';
import type {
  DailySession,
  DuoWithPlayers,
  MatchSide,
  MatchWithDetails,
  Player,
  PlayerType,
} from '../domain/types';

interface NewMatchProps {
  session: DailySession | null;
  sessionPlayerIds: string[];
  draftMatches: MatchWithDetails[];
  nextMatchNumber: number;
  duos: DuoWithPlayers[];
  players: Player[];
  canWrite: boolean;
  onRequestLogin: () => void;
  onStartSession: (playerIds: string[]) => Promise<void>;
  onToggleSessionPlayer: (playerId: string, present: boolean) => Promise<void>;
  onQuickCreatePlayer: (
    name: string,
    playerType: PlayerType,
  ) => Promise<Player>;
  onCreateOrReuseDuo: (
    player1Id: string,
    player2Id: string,
    customName?: string,
  ) => Promise<string>;
  onAddDraftMatch: (params: {
    duoAId: string;
    duoBId: string;
    winningSide: MatchSide;
    isCapote: boolean;
  }) => Promise<void>;
  onRemoveDraftMatch: (matchId: string) => Promise<void>;
  onFinalizeSession: () => Promise<void>;
}

interface ActiveTableMatch {
  sessionId: string;
  duoA: DuoWithPlayers;
  duoB: DuoWithPlayers;
}

const ACTIVE_TABLE_STORAGE_KEY = 'sinuca_active_table_v1';

function saveActiveTable(match: ActiveTableMatch | null): void {
  try {
    if (!match) {
      sessionStorage.removeItem(ACTIVE_TABLE_STORAGE_KEY);
    } else {
      sessionStorage.setItem(ACTIVE_TABLE_STORAGE_KEY, JSON.stringify(match));
    }
  } catch {
    // Ignore storage errors
  }
}

function loadActiveTable(sessionId: string | null): ActiveTableMatch | null {
  if (!sessionId) return null;
  try {
    const raw = sessionStorage.getItem(ACTIVE_TABLE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveTableMatch;
    if (parsed.sessionId !== sessionId) return null;
    return parsed;
  } catch {
    return null;
  }
}

function formatDuoPlayersLine(duo: DuoWithPlayers): string {
  return `${duo.player_low.name} (${formatPlayerType(duo.player_low.player_type)}) & ${duo.player_high.name} (${formatPlayerType(duo.player_high.player_type)})`;
}

export function NewMatch({
  session,
  sessionPlayerIds,
  draftMatches,
  nextMatchNumber,
  duos,
  players,
  canWrite,
  onRequestLogin,
  onStartSession,
  onToggleSessionPlayer,
  onQuickCreatePlayer,
  onCreateOrReuseDuo,
  onAddDraftMatch,
  onRemoveDraftMatch,
  onFinalizeSession,
}: NewMatchProps) {
  const activePlayers = useMemo(() => players.filter((p) => p.active), [players]);

  const [selectedStartIds, setSelectedStartIds] = useState<string[]>([]);
  const [startingSession, setStartingSession] = useState(false);

  const [quickName, setQuickName] = useState('');
  const [quickType, setQuickType] = useState<PlayerType>('convidado');
  const [addingQuickPlayer, setAddingQuickPlayer] = useState(false);
  const [showManagePlayers, setShowManagePlayers] = useState(false);

  const [builderMode, setBuilderMode] = useState<'players' | 'duos'>('players');
  const [activeSideBuilder, setActiveSideBuilder] = useState<'A' | 'B'>('A');
  const [sideAPlayerIds, setSideAPlayerIds] = useState<string[]>([]);
  const [sideBPlayerIds, setSideBPlayerIds] = useState<string[]>([]);
  const [customDuoAName, setCustomDuoAName] = useState('');
  const [customDuoBName, setCustomDuoBName] = useState('');

  const [selectedDuoAId, setSelectedDuoAId] = useState('');
  const [selectedDuoBId, setSelectedDuoBId] = useState('');
  const [newDuoModalOpen, setNewDuoModalOpen] = useState(false);

  const [activeMatch, setActiveMatch] = useState<ActiveTableMatch | null>(() =>
    loadActiveTable(session?.id ?? null),
  );
  const [winningSide, setWinningSide] = useState<MatchSide>('A');
  const [isCapote, setIsCapote] = useState(false);
  const [preparingMatch, setPreparingMatch] = useState(false);
  const [savingResult, setSavingResult] = useState(false);

  const [confirmFinalizeOpen, setConfirmFinalizeOpen] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  // Restaura partida em andamento caso o mesário volte pra aba Partida ou dê F5
  useEffect(() => {
    if (!session) {
      setActiveMatch(null);
      saveActiveTable(null);
      setSideAPlayerIds([]);
      setSideBPlayerIds([]);
      setConfirmFinalizeOpen(false);
      return;
    }
    const restored = loadActiveTable(session.id);
    if (restored && !activeMatch) {
      setActiveMatch(restored);
    }
  }, [session?.id]);

  // Pré-seleciona os fixos quando não há roda aberta
  useEffect(() => {
    if (!session && selectedStartIds.length === 0 && activePlayers.length > 0) {
      const fixos = activePlayers
        .filter((p) => p.player_type === 'fixo')
        .map((p) => p.id);
      setSelectedStartIds(fixos.length >= 4 ? fixos : activePlayers.map((p) => p.id));
    }
  }, [session, activePlayers, selectedStartIds.length]);

  const updateActiveMatch = (next: ActiveTableMatch | null) => {
    setActiveMatch(next);
    saveActiveTable(next);
  };

  const playerMap = useMemo(
    () => new Map(activePlayers.map((p) => [p.id, p])),
    [activePlayers],
  );

  const rosterPlayers = useMemo(() => {
    if (!session) return [];
    if (sessionPlayerIds.length === 0) return activePlayers;
    const idSet = new Set(sessionPlayerIds);
    return activePlayers.filter((p) => idSet.has(p.id));
  }, [session, sessionPlayerIds, activePlayers]);

  const outsideRosterPlayers = useMemo(() => {
    if (!session) return [];
    const idSet = new Set(sessionPlayerIds);
    return activePlayers.filter((p) => !idSet.has(p.id));
  }, [session, sessionPlayerIds, activePlayers]);

  const lastDraftMatch =
    draftMatches.length > 0 ? draftMatches[draftMatches.length - 1] : null;

  const findExistingDuoByPlayers = (p1Id: string, p2Id: string): DuoWithPlayers | null => {
    if (!p1Id || !p2Id || p1Id === p2Id) return null;
    const [low, high] = normalizeDuoPair(p1Id, p2Id);
    return (
      duos.find((d) => d.player_low_id === low && d.player_high_id === high) ?? null
    );
  };

  const matchedDuoA = useMemo(() => {
    if (sideAPlayerIds.length !== 2) return null;
    return findExistingDuoByPlayers(sideAPlayerIds[0], sideAPlayerIds[1]);
  }, [sideAPlayerIds, duos]);

  const matchedDuoB = useMemo(() => {
    if (sideBPlayerIds.length !== 2) return null;
    return findExistingDuoByPlayers(sideBPlayerIds[0], sideBPlayerIds[1]);
  }, [sideBPlayerIds, duos]);

  const previewNameForSide = (
    ids: string[],
    matched: DuoWithPlayers | null,
    custom: string,
  ): string => {
    if (custom.trim()) return custom.trim();
    if (matched) return matched.name;
    if (ids.length === 2) {
      const p1 = playerMap.get(ids[0]);
      const p2 = playerMap.get(ids[1]);
      if (p1 && p2) return buildAutoDuoName(p1.name, p2.name);
    }
    return '2 jogadores';
  };

  const handleToggleStartPlayer = (playerId: string) => {
    setSelectedStartIds((prev) =>
      prev.includes(playerId)
        ? prev.filter((id) => id !== playerId)
        : [...prev, playerId],
    );
  };

  const handleQuickAddPlayer = async (e: FormEvent) => {
    e.preventDefault();
    const clean = quickName.trim();
    if (!clean) return;
    try {
      setAddingQuickPlayer(true);
      const created = await onQuickCreatePlayer(clean, quickType);
      setQuickName('');
      if (session) {
        await onToggleSessionPlayer(created.id, true);
      } else {
        setSelectedStartIds((prev) =>
          prev.includes(created.id) ? prev : [...prev, created.id],
        );
      }
    } finally {
      setAddingQuickPlayer(false);
    }
  };

  const handleStartRoda = async () => {
    if (!canWrite) {
      onRequestLogin();
      return;
    }
    try {
      setStartingSession(true);
      await onStartSession(selectedStartIds);
    } finally {
      setStartingSession(false);
    }
  };

  const handleTapRosterPlayer = (playerId: string) => {
    if (sideAPlayerIds.includes(playerId)) {
      setSideAPlayerIds((prev) => prev.filter((id) => id !== playerId));
      return;
    }
    if (sideBPlayerIds.includes(playerId)) {
      setSideBPlayerIds((prev) => prev.filter((id) => id !== playerId));
      return;
    }

    if (activeSideBuilder === 'A') {
      if (sideAPlayerIds.length < 2) {
        const next = [...sideAPlayerIds, playerId];
        setSideAPlayerIds(next);
        if (next.length === 2 && sideBPlayerIds.length < 2) {
          setActiveSideBuilder('B');
        }
      } else if (sideBPlayerIds.length < 2) {
        setSideBPlayerIds((prev) => [...prev, playerId]);
        setActiveSideBuilder('B');
      }
    } else {
      if (sideBPlayerIds.length < 2) {
        const next = [...sideBPlayerIds, playerId];
        setSideBPlayerIds(next);
        if (next.length === 2 && sideAPlayerIds.length < 2) {
          setActiveSideBuilder('A');
        }
      } else if (sideAPlayerIds.length < 2) {
        setSideAPlayerIds((prev) => [...prev, playerId]);
        setActiveSideBuilder('A');
      }
    }
  };

  const canStartMatchInTable = useMemo(() => {
    if (builderMode === 'players') {
      return sideAPlayerIds.length === 2 && sideBPlayerIds.length === 2;
    }
    const dA = duos.find((d) => d.id === selectedDuoAId);
    const dB = duos.find((d) => d.id === selectedDuoBId);
    return validateMatchDuos(dA, dB).valid;
  }, [builderMode, sideAPlayerIds, sideBPlayerIds, duos, selectedDuoAId, selectedDuoBId]);

  const handleStartMatchOnTable = async () => {
    if (!session || !canStartMatchInTable) return;

    try {
      setPreparingMatch(true);
      let duoAObj: DuoWithPlayers | null = null;
      let duoBObj: DuoWithPlayers | null = null;

      if (builderMode === 'players') {
        const [a1, a2] = sideAPlayerIds;
        const [b1, b2] = sideBPlayerIds;
        const duoAId = await onCreateOrReuseDuo(
          a1,
          a2,
          customDuoAName.trim() || undefined,
        );
        const duoBId = await onCreateOrReuseDuo(
          b1,
          b2,
          customDuoBName.trim() || undefined,
        );

        const pA1 = playerMap.get(a1)!;
        const pA2 = playerMap.get(a2)!;
        const [aLow, aHigh] = a1 < a2 ? [pA1, pA2] : [pA2, pA1];

        const pB1 = playerMap.get(b1)!;
        const pB2 = playerMap.get(b2)!;
        const [bLow, bHigh] = b1 < b2 ? [pB1, pB2] : [pB2, pB1];

        const existingA = duos.find((d) => d.id === duoAId);
        const existingB = duos.find((d) => d.id === duoBId);

        duoAObj = existingA ?? {
          id: duoAId,
          name: previewNameForSide(sideAPlayerIds, matchedDuoA, customDuoAName),
          player_low_id: aLow.id,
          player_high_id: aHigh.id,
          created_at: new Date().toISOString(),
          player_low: aLow,
          player_high: aHigh,
          active_capote_marks: 0,
        };
        duoBObj = existingB ?? {
          id: duoBId,
          name: previewNameForSide(sideBPlayerIds, matchedDuoB, customDuoBName),
          player_low_id: bLow.id,
          player_high_id: bHigh.id,
          created_at: new Date().toISOString(),
          player_low: bLow,
          player_high: bHigh,
          active_capote_marks: 0,
        };
      } else {
        duoAObj = duos.find((d) => d.id === selectedDuoAId) ?? null;
        duoBObj = duos.find((d) => d.id === selectedDuoBId) ?? null;
      }

      if (duoAObj && duoBObj) {
        updateActiveMatch({
          sessionId: session.id,
          duoA: duoAObj,
          duoB: duoBObj,
        });
        setWinningSide('A');
        setIsCapote(false);
      }
    } finally {
      setPreparingMatch(false);
    }
  };

  const handleQuickRematch = () => {
    if (!session || !lastDraftMatch) return;
    const dA = duos.find((d) => d.id === lastDraftMatch.duo_a_id);
    const dB = duos.find((d) => d.id === lastDraftMatch.duo_b_id);
    if (!dA || !dB) return;
    updateActiveMatch({ sessionId: session.id, duoA: dA, duoB: dB });
    setWinningSide('A');
    setIsCapote(false);
  };

  const handleSaveMatchResultToRoda = async () => {
    if (!activeMatch) return;
    try {
      setSavingResult(true);
      await onAddDraftMatch({
        duoAId: activeMatch.duoA.id,
        duoBId: activeMatch.duoB.id,
        winningSide,
        isCapote,
      });
      updateActiveMatch(null);
      setIsCapote(false);
      setCustomDuoAName('');
      setCustomDuoBName('');
      setSideAPlayerIds([]);
      setSideBPlayerIds([]);
      setActiveSideBuilder('A');
    } finally {
      setSavingResult(false);
    }
  };

  const handleConfirmFinalize = async () => {
    try {
      setFinalizing(true);
      await onFinalizeSession();
      updateActiveMatch(null);
      setConfirmFinalizeOpen(false);
    } finally {
      setFinalizing(false);
    }
  };

  const outcomePreview = useMemo(
    () => previewMatchOutcome(winningSide, isCapote),
    [winningSide, isCapote],
  );

  const capotesInRoda = useMemo(
    () => draftMatches.filter((m) => m.is_capote).length,
    [draftMatches],
  );

  // =========================================================================
  // ESTADO 1: NOVA RODA
  // =========================================================================
  if (!session) {
    return (
      <>
        <AppHeader
          subtitle="Nova roda"
          badgeText="MESA 1"
          isAuthenticated={canWrite}
          onRequestLogin={onRequestLogin}
        />

        <main className="px-page-margin flex flex-col gap-gutter-lg pt-gutter-sm pb-44">
          <section className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Quem joga hoje? ({selectedStartIds.length})
              </h2>
              <button
                type="button"
                onClick={() =>
                  setSelectedStartIds(
                    selectedStartIds.length === activePlayers.length
                      ? []
                      : activePlayers.map((p) => p.id),
                  )
                }
                className="font-label text-label-md text-light-primary dark:text-dark-primary"
              >
                {selectedStartIds.length === activePlayers.length
                  ? 'Limpar'
                  : 'Todos'}
              </button>
            </div>

            <div className="flex flex-wrap gap-gutter-xs">
              {activePlayers.map((player) => {
                const selected = selectedStartIds.includes(player.id);
                return (
                  <button
                    key={player.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleToggleStartPlayer(player.id)}
                    className={`inline-flex items-center gap-gutter-xs min-h-9 px-gutter-md py-gutter-xs rounded-full transition-colors duration-state-change ${
                      selected
                        ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                        : 'bg-light-surface-container-high text-light-on-surface dark:bg-dark-surface-container-high dark:text-dark-on-surface'
                    }`}
                  >
                    {selected && <Icon name="check" className="text-label-md" />}
                    <span className="font-label text-label-md">{player.name}</span>
                    <span
                      className={`font-label text-label-sm ${
                        selected
                          ? 'opacity-80'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      • {formatPlayerType(player.player_type)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="flex flex-col gap-gutter-sm">
            <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Adicionar jogador
            </h3>
            <form
              onSubmit={handleQuickAddPlayer}
              className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-md flex flex-col gap-gutter-sm"
            >
              <div className="flex gap-gutter-xs">
                <input
                  type="text"
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  placeholder="Nome"
                  maxLength={32}
                  className="flex-1 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-none px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                <button
                  type="submit"
                  disabled={addingQuickPlayer || !quickName.trim()}
                  className="px-gutter-md rounded-lg bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-md disabled:opacity-45 shrink-0"
                >
                  {addingQuickPlayer ? '...' : '+ Add'}
                </button>
              </div>
              <div className="flex items-center gap-gutter-xs">
                {(['convidado', 'fixo'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setQuickType(t)}
                    className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm transition-colors ${
                      quickType === t
                        ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                        : 'bg-light-surface-container-high text-light-on-surface-variant dark:bg-dark-surface-container-high dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {t === 'convidado' ? 'Convidado' : 'Fixo'}
                  </button>
                ))}
              </div>
            </form>
          </section>
        </main>

        <div className="fixed bottom-[76px] left-1/2 -translate-x-1/2 w-full max-w-md z-20 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-sm px-page-margin pt-gutter-xs pb-gutter-xs">
          <button
            type="button"
            disabled={startingSession || selectedStartIds.length < 4}
            onClick={handleStartRoda}
            className="w-full inline-flex items-center justify-center gap-gutter-sm min-h-12 px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-lg active:scale-95 transition-transform disabled:opacity-45"
          >
            <Icon name="play_arrow" filled />
            <span>
              {startingSession
                ? 'Abrindo...'
                : selectedStartIds.length < 4
                  ? `Selecione 4+ jogadores (${selectedStartIds.length}/4)`
                  : `Iniciar Roda (${selectedStartIds.length})`}
            </span>
          </button>
        </div>
      </>
    );
  }

  // =========================================================================
  // ESTADO 2: RODA ABERTA
  // =========================================================================
  const renderTableTeamCard = (side: MatchSide, duo: DuoWithPlayers) => {
    const isWinner = winningSide === side;
    const delta = side === 'A' ? outcomePreview.sideADelta : outcomePreview.sideBDelta;

    return (
      <div
        role="button"
        tabIndex={0}
        aria-pressed={isWinner}
        onClick={() => setWinningSide(side)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setWinningSide(side);
          }
        }}
        className={`w-full rounded-lg p-gutter-md flex flex-col gap-gutter-sm cursor-pointer transition-colors duration-state-change ease-state-change ${
          isWinner
            ? 'bg-light-primary-container text-light-on-primary-container dark:bg-dark-primary-container dark:text-dark-on-primary-container'
            : 'bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container dark:bg-dark-surface-container-low dark:text-dark-on-surface dark:hover:bg-dark-surface-container'
        }`}
      >
        <header className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <Icon
              name={isWinner ? 'emoji_events' : 'radio_button_unchecked'}
              filled={isWinner}
              className={
                isWinner
                  ? 'text-light-on-primary shrink-0'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0'
              }
            />
            <h3
              className={`font-headline text-headline-md truncate ${
                isWinner
                  ? 'text-light-on-primary'
                  : 'text-light-on-surface dark:text-dark-on-surface'
              }`}
            >
              {duo.name}
            </h3>
          </div>
          <span
            className={`font-mono text-mono-lg tabular-nums shrink-0 ${
              isWinner
                ? 'text-light-on-primary'
                : isCapote
                  ? 'text-light-secondary dark:text-dark-secondary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            {formatPoints(delta)}
          </span>
        </header>

        <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
          <p
            className={`font-body text-body-md ${
              isWinner
                ? 'text-light-on-primary-container'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            {formatDuoPlayersLine(duo)}
          </p>

          <div className="flex items-center gap-gutter-xs shrink-0">
            {duo.active_capote_marks > 0 && (
              <CapoteBadge count={duo.active_capote_marks} />
            )}
            {isWinner && (
              <span className="font-label text-label-md text-light-on-primary bg-light-primary px-gutter-sm py-gutter-xs rounded-full shrink-0">
                Vencedora
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <AppHeader
        subtitle="Roda ativa"
        badgeText={formatMatchNumber(nextMatchNumber)}
        badgeMono
        isAuthenticated={canWrite}
        onRequestLogin={onRequestLogin}
      >
        <div className="flex items-center justify-between gap-gutter-sm bg-light-surface-container-low dark:bg-dark-surface-container-low rounded-lg px-gutter-md py-gutter-sm">
          <div className="flex items-center gap-gutter-xs min-w-0">
            <Icon
              name="groups"
              filled
              className="text-light-primary dark:text-dark-primary text-title-md shrink-0"
            />
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
              {rosterPlayers.length} jogadores
            </span>
            <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
              • {draftMatches.length} {draftMatches.length === 1 ? 'jogo' : 'jogos'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowManagePlayers((prev) => !prev)}
            className="inline-flex items-center gap-gutter-xs min-h-9 px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary font-label text-label-md shrink-0"
          >
            <Icon
              name={showManagePlayers ? 'expand_less' : 'person_add'}
              className="text-label-md"
            />
            <span>{showManagePlayers ? 'Fechar' : '+ Jogador'}</span>
          </button>
        </div>
      </AppHeader>

      <main className="px-page-margin flex flex-col gap-gutter-lg pt-gutter-sm pb-48">
        {showManagePlayers && (
          <section className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-md flex flex-col gap-gutter-md">
            <form onSubmit={handleQuickAddPlayer} className="flex flex-col gap-gutter-xs">
              <div className="flex gap-gutter-xs">
                <input
                  type="text"
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  placeholder="Novo jogador"
                  maxLength={32}
                  className="flex-1 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-none px-gutter-sm py-gutter-xs text-body-md text-light-on-surface dark:text-dark-on-surface focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                <button
                  type="submit"
                  disabled={addingQuickPlayer || !quickName.trim()}
                  className="px-gutter-md rounded-lg bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-md disabled:opacity-45 shrink-0"
                >
                  + Add
                </button>
              </div>
              <div className="flex items-center gap-gutter-xs">
                {(['convidado', 'fixo'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setQuickType(t)}
                    className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${
                      quickType === t
                        ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                        : 'bg-light-surface-container-high text-light-on-surface-variant dark:bg-dark-surface-container-high dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {t === 'convidado' ? 'Convidado' : 'Fixo'}
                  </button>
                ))}
              </div>
            </form>

            {outsideRosterPlayers.length > 0 && (
              <div className="flex flex-wrap gap-gutter-xs">
                {outsideRosterPlayers.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => void onToggleSessionPlayer(p.id, true)}
                    className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-label-md"
                  >
                    <Icon name="add" className="text-label-md text-light-primary dark:text-dark-primary" />
                    <span>{p.name}</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ARENA DA PARTIDA */}
        {!activeMatch ? (
          <section className="flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Partida {formatMatchNumber(nextMatchNumber)}
              </h2>
              <div className="inline-flex rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low p-0.5">
                <button
                  type="button"
                  onClick={() => setBuilderMode('players')}
                  className={`px-gutter-sm py-1 rounded-full font-label text-label-sm transition-colors ${
                    builderMode === 'players'
                      ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Jogadores
                </button>
                <button
                  type="button"
                  onClick={() => setBuilderMode('duos')}
                  className={`px-gutter-sm py-1 rounded-full font-label text-label-sm transition-colors ${
                    builderMode === 'duos'
                      ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Duplas
                </button>
              </div>
            </div>

            {builderMode === 'players' ? (
              <div className="flex flex-col gap-gutter-sm">
                <div className="grid grid-cols-2 gap-gutter-sm">
                  {(
                    [
                      {
                        side: 'A' as const,
                        ids: sideAPlayerIds,
                        matched: matchedDuoA,
                        custom: customDuoAName,
                        setCustom: setCustomDuoAName,
                      },
                      {
                        side: 'B' as const,
                        ids: sideBPlayerIds,
                        matched: matchedDuoB,
                        custom: customDuoBName,
                        setCustom: setCustomDuoBName,
                      },
                    ] as const
                  ).map((slot) => {
                    const isFocused = activeSideBuilder === slot.side;
                    return (
                      <div
                        key={slot.side}
                        onClick={() => setActiveSideBuilder(slot.side)}
                        className={`rounded-lg p-gutter-sm flex flex-col gap-gutter-xs cursor-pointer transition-all ${
                          isFocused
                            ? 'bg-light-surface-variant/80 dark:bg-dark-surface-variant/70 ring-2 ring-light-primary dark:ring-dark-primary'
                            : 'bg-light-surface-container-low dark:bg-dark-surface-container-low'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                            Dupla {slot.side}
                          </span>
                          <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {slot.ids.length}/2
                          </span>
                        </div>

                        <p className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface truncate">
                          {previewNameForSide(slot.ids, slot.matched, slot.custom)}
                        </p>

                        <div className="flex flex-wrap gap-1 min-h-[26px]">
                          {slot.ids.map((pid) => {
                            const p = playerMap.get(pid);
                            return (
                              <span
                                key={pid}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-sm"
                              >
                                {p?.name}
                              </span>
                            );
                          })}
                        </div>

                        {slot.ids.length === 2 && !slot.matched && (
                          <input
                            type="text"
                            value={slot.custom}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => slot.setCustom(e.target.value)}
                            placeholder="Nome (opcional)"
                            maxLength={36}
                            className="w-full rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-none px-2 py-1 text-body-sm text-light-on-surface dark:text-dark-on-surface focus:ring-1 focus:ring-light-primary"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-gutter-xs">
                  {rosterPlayers.map((player) => {
                    const inA = sideAPlayerIds.includes(player.id);
                    const inB = sideBPlayerIds.includes(player.id);
                    return (
                      <button
                        key={player.id}
                        type="button"
                        onClick={() => handleTapRosterPlayer(player.id)}
                        className={`inline-flex items-center gap-1 min-h-9 px-gutter-md py-gutter-xs rounded-full transition-colors duration-state-change ${
                          inA
                            ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                            : inB
                              ? 'bg-light-tertiary text-light-on-tertiary dark:bg-dark-tertiary-container dark:text-dark-on-tertiary-container'
                              : 'bg-light-surface-container-high text-light-on-surface dark:bg-dark-surface-container-high dark:text-dark-on-surface'
                        }`}
                      >
                        {(inA || inB) && (
                          <span className="font-mono text-label-sm font-bold">
                            {inA ? 'A' : 'B'}
                          </span>
                        )}
                        <span className="font-label text-label-md">{player.name}</span>
                      </button>
                    );
                  })}
                  {(sideAPlayerIds.length > 0 || sideBPlayerIds.length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSideAPlayerIds([]);
                        setSideBPlayerIds([]);
                        setActiveSideBuilder('A');
                      }}
                      className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-secondary dark:text-dark-secondary"
                    >
                      Limpar
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-sm">
                <div className="grid grid-cols-2 gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => setActiveSideBuilder('A')}
                    className={`flex items-center justify-between gap-1 px-gutter-md py-gutter-sm rounded-full ${
                      activeSideBuilder === 'A'
                        ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                        : 'bg-light-surface-container-high text-light-on-surface dark:bg-dark-surface-container-high dark:text-dark-on-surface'
                    }`}
                  >
                    <span className="font-label text-label-md">Lado A</span>
                    <span className="font-label text-label-sm truncate">
                      {duos.find((d) => d.id === selectedDuoAId)?.name ?? 'Escolher'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSideBuilder('B')}
                    className={`flex items-center justify-between gap-1 px-gutter-md py-gutter-sm rounded-full ${
                      activeSideBuilder === 'B'
                        ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                        : 'bg-light-surface-container-high text-light-on-surface dark:bg-dark-surface-container-high dark:text-dark-on-surface'
                    }`}
                  >
                    <span className="font-label text-label-md">Lado B</span>
                    <span className="font-label text-label-sm truncate">
                      {duos.find((d) => d.id === selectedDuoBId)?.name ?? 'Escolher'}
                    </span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-gutter-xs">
                  {duos.map((duo) => {
                    const isActive =
                      (activeSideBuilder === 'A' && selectedDuoAId === duo.id) ||
                      (activeSideBuilder === 'B' && selectedDuoBId === duo.id);
                    return (
                      <button
                        key={duo.id}
                        type="button"
                        onClick={() =>
                          activeSideBuilder === 'A'
                            ? setSelectedDuoAId(duo.id)
                            : setSelectedDuoBId(duo.id)
                        }
                        className={`inline-flex items-center gap-1 min-h-9 px-gutter-md py-gutter-xs rounded-full ${
                          isActive
                            ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                            : 'bg-light-surface-container-high text-light-on-surface dark:bg-dark-surface-container-high dark:text-dark-on-surface'
                        }`}
                      >
                        {isActive && <Icon name="check" className="text-label-md" />}
                        <span className="font-label text-label-md">{duo.name}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setNewDuoModalOpen(true)}
                    className="inline-flex items-center gap-1 min-h-9 px-gutter-md py-gutter-xs rounded-full bg-light-surface-variant text-light-primary dark:bg-dark-surface-variant dark:text-dark-primary font-label text-label-md"
                  >
                    <Icon name="add" className="text-label-md" />
                    <span>Nova</span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex gap-gutter-sm">
              <button
                type="button"
                disabled={!canStartMatchInTable || preparingMatch}
                onClick={handleStartMatchOnTable}
                className="flex-1 inline-flex items-center justify-center gap-gutter-sm min-h-12 px-gutter-lg py-gutter-sm rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-lg active:scale-95 transition-transform disabled:opacity-45"
              >
                <Icon name="play_arrow" filled />
                <span>
                  {preparingMatch
                    ? 'Iniciando...'
                    : `Iniciar ${formatMatchNumber(nextMatchNumber)}`}
                </span>
              </button>

              {lastDraftMatch && (
                <button
                  type="button"
                  onClick={handleQuickRematch}
                  title="Repetir duplas da última partida"
                  className="inline-flex items-center justify-center gap-1 min-h-12 px-gutter-md rounded-full bg-light-surface-variant text-light-primary dark:bg-dark-surface-variant dark:text-dark-primary font-label text-label-md active:scale-95 transition-transform shrink-0"
                >
                  <Icon name="replay" className="text-title-md" />
                  <span>Revanche</span>
                </button>
              )}
            </div>
          </section>
        ) : (
          /* PARTIDA EM JOGO */
          <section className="flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-mono text-label-sm">
                EM JOGO {formatMatchNumber(nextMatchNumber)}
              </span>
              <button
                type="button"
                onClick={() => updateActiveMatch(null)}
                className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Trocar duplas
              </button>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              {renderTableTeamCard('A', activeMatch.duoA)}

              <div className="flex items-center justify-center gap-gutter-sm">
                <div className="h-px flex-1 bg-light-outline-variant dark:bg-dark-outline-variant" />
                <span className="font-headline text-headline-md text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-xs">
                  VS
                </span>
                <div className="h-px flex-1 bg-light-outline-variant dark:bg-dark-outline-variant" />
              </div>

              {renderTableTeamCard('B', activeMatch.duoB)}
            </div>

            <div
              role="button"
              tabIndex={0}
              onClick={() => setIsCapote((prev) => !prev)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setIsCapote((prev) => !prev);
                }
              }}
              className={`flex items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm rounded-lg cursor-pointer transition-colors ${
                isCapote
                  ? 'bg-light-error-container dark:bg-dark-error-container'
                  : 'bg-light-surface-container-low dark:bg-dark-surface-container-low'
              }`}
            >
              <div className="flex flex-col">
                <div className="flex items-center gap-gutter-xs">
                  <Icon
                    name="local_fire_department"
                    filled={isCapote}
                    className="text-light-secondary dark:text-dark-secondary"
                  />
                  <span
                    className={`font-title text-title-md ${
                      isCapote
                        ? 'text-light-on-error-container dark:text-dark-on-error-container'
                        : 'text-light-on-surface dark:text-dark-on-surface'
                    }`}
                  >
                    {isCapote ? 'Deu Capote!' : 'Foi Capote?'}
                  </span>
                </div>
                <span
                  className={`font-body text-body-sm ${
                    isCapote
                      ? 'text-light-on-error-container dark:text-dark-on-error-container'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  +3 / -7 pts • marca 1 ano
                </span>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={isCapote}
                aria-label="Foi Capote?"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsCapote((prev) => !prev);
                }}
                className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full p-gutter-xs transition-colors ${
                  isCapote
                    ? 'justify-end bg-light-secondary dark:bg-dark-secondary'
                    : 'justify-start bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
                }`}
              >
                <span
                  className={`inline-block h-6 w-6 rounded-full ${
                    isCapote
                      ? 'bg-light-on-secondary dark:bg-dark-on-secondary'
                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest'
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              disabled={savingResult}
              onClick={handleSaveMatchResultToRoda}
              className={`w-full inline-flex items-center justify-center gap-gutter-sm min-h-12 px-gutter-lg py-gutter-sm rounded-full font-label text-label-lg active:scale-95 transition-transform disabled:opacity-50 ${
                isCapote
                  ? 'bg-light-secondary text-light-on-secondary dark:bg-dark-secondary-container dark:text-dark-on-secondary-container'
                  : 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
              }`}
            >
              <Icon name="add_task" />
              <span>
                {savingResult
                  ? 'Salvando...'
                  : isCapote
                    ? `Registrar Capote ${formatMatchNumber(nextMatchNumber)}`
                    : `Registrar ${formatMatchNumber(nextMatchNumber)}`}
              </span>
            </button>
          </section>
        )}

        {/* PARTIDAS DA RODA */}
        {draftMatches.length > 0 && (
          <section className="flex flex-col gap-gutter-sm">
            <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
              Na roda ({draftMatches.length})
            </h2>

            <div className="flex flex-col gap-gutter-xs">
              {draftMatches.map((m) => {
                const winName = m.winning_side === 'A' ? m.duo_a_name : m.duo_b_name;
                const loseName = m.winning_side === 'A' ? m.duo_b_name : m.duo_a_name;
                return (
                  <article
                    key={m.id}
                    className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-sm px-gutter-md flex items-center justify-between gap-gutter-sm"
                  >
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <span className="font-mono text-label-md text-light-primary dark:text-dark-primary bg-light-surface-variant dark:bg-dark-surface-variant px-2 py-0.5 rounded-full tabular-nums shrink-0">
                        {formatMatchNumber(m.match_number)}
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-body-md text-light-on-surface dark:text-dark-on-surface truncate">
                          {winName}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          vs {loseName}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-gutter-xs shrink-0">
                      {m.is_capote ? (
                        <span className="px-2 py-0.5 rounded-full bg-light-error-container text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container font-mono text-label-sm">
                          +3/-7
                        </span>
                      ) : (
                        <span className="font-mono text-label-md text-light-primary dark:text-dark-primary">
                          +1
                        </span>
                      )}
                      <button
                        type="button"
                        aria-label={`Remover partida ${formatMatchNumber(m.match_number)}`}
                        onClick={() => void onRemoveDraftMatch(m.id)}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant hover:text-light-secondary dark:text-dark-on-surface-variant dark:hover:text-dark-secondary"
                      >
                        <Icon name="delete" className="text-title-md" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* Finalizar Roda */}
      <div className="fixed bottom-[76px] left-1/2 -translate-x-1/2 w-full max-w-md z-20 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-sm px-page-margin pt-gutter-xs pb-gutter-xs">
        <button
          type="button"
          disabled={finalizing || Boolean(activeMatch)}
          onClick={() => setConfirmFinalizeOpen(true)}
          className={`w-full inline-flex items-center justify-center gap-gutter-sm min-h-12 px-gutter-lg py-gutter-sm rounded-full font-label text-label-lg active:scale-95 transition-transform disabled:opacity-45 ${
            draftMatches.length > 0
              ? 'bg-light-inverse-surface text-light-inverse-on-surface dark:bg-dark-primary dark:text-dark-on-primary'
              : 'bg-light-surface-container-high text-light-on-surface-variant dark:bg-dark-surface-container-high dark:text-dark-on-surface-variant'
          }`}
        >
          <Icon name="sports_score" />
          <span>
            {activeMatch
              ? 'Finalize a partida em jogo'
              : draftMatches.length > 0
                ? `Finalizar e computar (${draftMatches.length})`
                : 'Fechar roda'}
          </span>
        </button>
      </div>

      {/* Modal Confirmação */}
      {confirmFinalizeOpen && (
        <div
          className="fixed inset-0 z-50 bg-light-on-surface/50 dark:bg-black/70 flex items-end justify-center p-gutter-md"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmFinalizeOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-light-surface dark:bg-dark-surface-container rounded-xl p-gutter-lg flex flex-col gap-gutter-md shadow-xl"
          >
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              {draftMatches.length > 0
                ? 'Finalizar e computar?'
                : 'Fechar roda vazia?'}
            </h2>
            {draftMatches.length > 0 && (
              <p className="font-mono text-body-md text-light-primary dark:text-dark-primary">
                {draftMatches.length}{' '}
                {draftMatches.length === 1 ? 'partida' : 'partidas'}
                {capotesInRoda > 0
                  ? ` • ${capotesInRoda} ${capotesInRoda === 1 ? 'capote' : 'capotes'}`
                  : ''}
              </p>
            )}
            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={() => setConfirmFinalizeOpen(false)}
                className="min-h-11 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-label-md"
              >
                Voltar
              </button>
              <button
                type="button"
                disabled={finalizing}
                onClick={handleConfirmFinalize}
                className="min-h-11 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-md disabled:opacity-50"
              >
                {finalizing
                  ? 'Computando...'
                  : draftMatches.length > 0
                    ? 'Computar'
                    : 'Fechar'}
              </button>
            </div>
          </div>
        </div>
      )}

      <NewDuoModal
        open={newDuoModalOpen}
        players={players}
        onClose={() => setNewDuoModalOpen(false)}
        onSave={async (p1, p2, name) => {
          const id = await onCreateOrReuseDuo(p1, p2, name);
          if (activeSideBuilder === 'A') setSelectedDuoAId(id);
          else setSelectedDuoBId(id);
        }}
      />
    </>
  );
}
