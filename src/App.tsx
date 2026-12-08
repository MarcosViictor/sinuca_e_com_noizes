import { useCallback, useEffect, useRef, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { MesarioLoginModal } from './components/MesarioLoginModal';
import { Toast, type ToastMessage } from './components/Toast';
import type {
  ActiveCapoteMark,
  AppPreferences,
  AuthUserInfo,
  DailySession,
  DuoRankingEntry,
  DuoWithPlayers,
  MatchSide,
  MatchWithDetails,
  Player,
  PlayerType,
  RankingEntry,
  RankingPeriod,
  TabId,
} from './domain/types';
import { Leaderboard } from './pages/Leaderboard';
import { MatchHistory } from './pages/MatchHistory';
import { NewMatch } from './pages/NewMatch';
import { Settings } from './pages/Settings';
import { downloadBackupJson } from './services/backupService';
import {
  addMatchToSession,
  addPlayerToSession,
  cancelMatch,
  finalizeDailySession,
  getCurrentSessionInfo,
  listRecentMatches,
  removeDraftMatch,
  removePlayerFromSession,
  startDailySession,
} from './services/matchService';
import {
  createPlayer,
  listDuosWithPlayers,
  listPlayers,
  updatePlayer,
  upsertDuo,
} from './services/playerService';
import {
  applyThemeClass,
  loadPreferences,
  savePreferences,
} from './services/preferencesService';
import {
  getActiveCapoteMarks,
  getDuoRanking,
  getIndividualRanking,
} from './services/rankingService';
import { playCapoteHorn } from './services/soundService';
import {
  getCurrentUser,
  isSupabaseConfigured,
  onAuthStateChange,
  signInMesario,
  signOutMesario,
} from './services/supabase';

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('rankings');
  const [rankingPeriod, setRankingPeriod] = useState<RankingPeriod>('mensal');
  const [duoPeriod, setDuoPeriod] = useState<RankingPeriod>('mensal');
  const [preferences, setPreferences] = useState<AppPreferences>(() =>
    loadPreferences(),
  );

  const [user, setUser] = useState<AuthUserInfo | null>(null);
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  const [players, setPlayers] = useState<Player[]>([]);
  const [duos, setDuos] = useState<DuoWithPlayers[]>([]);
  const [session, setSession] = useState<DailySession | null>(null);
  const [sessionPlayerIds, setSessionPlayerIds] = useState<string[]>([]);
  const [draftMatches, setDraftMatches] = useState<MatchWithDetails[]>([]);
  const [matchCountToday, setMatchCountToday] = useState(0);
  const [nextMatchNumber, setNextMatchNumber] = useState(1);

  const [individualRanking, setIndividualRanking] = useState<RankingEntry[]>([]);
  const [duoRanking, setDuoRanking] = useState<DuoRankingEntry[]>([]);
  const [activeCapotes, setActiveCapotes] = useState<ActiveCapoteMark[]>([]);
  const [recentMatches, setRecentMatches] = useState<MatchWithDetails[]>([]);
  const [loading, setLoading] = useState(true);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const toastTimerRef = useRef<number | null>(null);

  const canWrite = Boolean(user);

  const showToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'success') => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), text, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3400);
    },
    [],
  );

  const refreshAll = useCallback(
    async (
      indPeriod: RankingPeriod = rankingPeriod,
      dPeriod: RankingPeriod = duoPeriod,
    ) => {
      try {
        const [
          playersData,
          duosData,
          sessionInfo,
          indRank,
          duoRank,
          capotesData,
          matchesData,
        ] = await Promise.all([
          listPlayers(),
          listDuosWithPlayers(),
          getCurrentSessionInfo(),
          getIndividualRanking(indPeriod),
          getDuoRanking(dPeriod),
          getActiveCapoteMarks(),
          listRecentMatches(30),
        ]);

        setPlayers(playersData);
        setDuos(duosData);
        setSession(sessionInfo.session);
        setSessionPlayerIds(sessionInfo.playerIds);
        setDraftMatches(sessionInfo.draftMatches);
        setMatchCountToday(sessionInfo.matchCountTodayComputed);
        setNextMatchNumber(sessionInfo.nextMatchNumber);
        setIndividualRanking(indRank);
        setDuoRanking(duoRank);
        setActiveCapotes(capotesData);
        setRecentMatches(matchesData);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Erro ao carregar dados.',
          'error',
        );
      } finally {
        setLoading(false);
      }
    },
    [rankingPeriod, duoPeriod, showToast],
  );

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    applyThemeClass(preferences.darkMode);
  }, [preferences.darkMode]);

  useEffect(() => {
    let active = true;
    void getCurrentUser().then((u) => {
      if (active) {
        setUser(u);
        if (u) setActiveTab('partida');
      }
    });
    const unsubscribe = onAuthStateChange((u) => {
      if (active) {
        setUser(u);
        if (!u) {
          setActiveTab((prev) => (prev === 'partida' ? 'rankings' : prev));
        }
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    void refreshAll(rankingPeriod, duoPeriod);
  }, [rankingPeriod, duoPeriod, refreshAll]);

  const handleUpdatePreferences = (patch: Partial<AppPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      savePreferences(next);
      return next;
    });
  };

  const handleLogin = async (email: string, password: string) => {
    const logged = await signInMesario(email, password);
    setUser(logged);
    setActiveTab('partida');
    showToast('Mesário autenticado! Mesa liberada.');
  };

  const handleLogout = async () => {
    await signOutMesario();
    setUser(null);
    setActiveTab((prev) => (prev === 'partida' ? 'rankings' : prev));
    showToast('Saiu do modo Mesário. Visualização livre ativa.');
  };

  const handleStartSession = async (playerIds: string[]) => {
    try {
      await startDailySession(playerIds);
      await refreshAll();
      showToast('Roda aberta! Escale a primeira dupla x dupla.');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao iniciar a roda.',
        'error',
      );
      throw err;
    }
  };

  const handleToggleSessionPlayer = async (
    playerId: string,
    present: boolean,
  ) => {
    if (!session) return;
    try {
      if (present) {
        await addPlayerToSession(session.id, playerId);
      } else {
        await removePlayerFromSession(session.id, playerId);
      }
      await refreshAll();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao atualizar jogadores da roda.',
        'error',
      );
    }
  };

  const handleQuickCreatePlayer = async (
    name: string,
    playerType: PlayerType,
  ): Promise<Player> => {
    try {
      const player = await createPlayer(name, playerType);
      await refreshAll();
      showToast(`${player.name} entrou pra galera!`);
      return player;
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao cadastrar jogador.',
        'error',
      );
      throw err;
    }
  };

  const handleSavePlayer = async (params: {
    id?: string;
    name: string;
    playerType: PlayerType;
    nickname?: string;
    avatarFile?: File | null;
    removeAvatar?: boolean;
  }) => {
    if (params.id) {
      const updated = await updatePlayer(params.id, {
        name: params.name,
        player_type: params.playerType,
        nickname: params.nickname ?? null,
        avatarFile: params.avatarFile,
        removeAvatar: params.removeAvatar,
      });
      await refreshAll();
      showToast(`${updated.name} atualizado!`);
    } else {
      const created = await createPlayer(
        params.name,
        params.playerType,
        params.nickname,
        params.avatarFile,
      );
      await refreshAll();
      showToast(`${created.name} entrou pra galera!`);
    }
  };

  const handleCreateOrReuseDuo = async (
    player1Id: string,
    player2Id: string,
    customName?: string,
  ): Promise<string> => {
    const duo = await upsertDuo(player1Id, player2Id, customName);
    await refreshAll();
    return duo.id;
  };

  const handleAddDraftMatch = async (params: {
    duoAId: string;
    duoBId: string;
    winningSide: MatchSide;
    isCapote: boolean;
  }) => {
    if (!session) return;
    try {
      const result = await addMatchToSession({
        sessionId: session.id,
        ...params,
      });
      if (params.isCapote) {
        if (preferences.buzinaCapote) {
          playCapoteHorn();
        }
        showToast(
          `CAPOTE na #${String(result.match_number).padStart(2, '0')}! Salvo na roda.`,
          'capote',
        );
      } else {
        showToast(
          `Partida #${String(result.match_number).padStart(2, '0')} salva na roda!`,
        );
      }
      await refreshAll();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao salvar partida na roda.',
        'error',
      );
      throw err;
    }
  };

  const handleRemoveDraftMatch = async (matchId: string) => {
    try {
      const removed = await removeDraftMatch(matchId);
      if (removed) {
        await refreshAll();
        showToast('Partida removida da roda.');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao remover partida.',
        'error',
      );
    }
  };

  const handleFinalizeSession = async () => {
    try {
      const res = await finalizeDailySession(session?.id);
      await refreshAll();
      if (res.computed_matches > 0) {
        if (res.capotes_count > 0 && preferences.buzinaCapote) {
          playCapoteHorn();
        }
        const clearedTxt =
          res.capote_marks_cleared > 0
            ? ` • ${res.capote_marks_cleared} marca(s) limpa(s)!`
            : '';
        showToast(
          `Roda finalizada! ${res.computed_matches} ${res.computed_matches === 1 ? 'jogo computado' : 'jogos computados'}${clearedTxt}`,
          res.capotes_count > 0 ? 'capote' : 'success',
        );
        setActiveTab('rankings');
      } else {
        showToast('Roda encerrada sem partidas.');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao finalizar roda.',
        'error',
      );
    }
  };

  const handleCancelMatch = async (matchId: string) => {
    try {
      const ok = await cancelMatch(matchId);
      if (ok) {
        await refreshAll();
        showToast('Partida estornada! Pontos e marcas revertidos.');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao estornar partida.',
        'error',
      );
    }
  };

  const handleExportBackup = async () => {
    try {
      const filename = await downloadBackupJson();
      showToast(`Backup salvo: ${filename}`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao exportar backup.',
        'error',
      );
    }
  };

  return (
    <div className="min-h-screen w-full max-w-md mx-auto bg-light-surface dark:bg-dark-surface flex flex-col justify-between relative">
      {!isSupabaseConfigured && (
        <div className="bg-light-secondary text-light-on-secondary text-center py-1 px-gutter-md font-label text-label-sm">
          Banco não configurado (.env)
        </div>
      )}
      {isOffline && isSupabaseConfigured && (
        <div className="bg-light-secondary text-light-on-secondary text-center py-1 px-gutter-md font-label text-label-sm">
          Sem conexão — reconecte para sincronizar
        </div>
      )}
      <Toast toast={toast} onDismiss={() => setToast(null)} />

      {activeTab === 'partida' && canWrite && (
        <NewMatch
          session={session}
          sessionPlayerIds={sessionPlayerIds}
          draftMatches={draftMatches}
          nextMatchNumber={nextMatchNumber}
          duos={duos}
          players={players}
          canWrite={canWrite}
          onRequestLogin={() => setLoginModalOpen(true)}
          onStartSession={handleStartSession}
          onToggleSessionPlayer={handleToggleSessionPlayer}
          onQuickCreatePlayer={handleQuickCreatePlayer}
          onCreateOrReuseDuo={handleCreateOrReuseDuo}
          onAddDraftMatch={handleAddDraftMatch}
          onRemoveDraftMatch={handleRemoveDraftMatch}
          onFinalizeSession={handleFinalizeSession}
        />
      )}

      {activeTab === 'rankings' && (
        <Leaderboard
          period={rankingPeriod}
          onChangePeriod={setRankingPeriod}
          duoPeriod={duoPeriod}
          onChangeDuoPeriod={setDuoPeriod}
          individualRanking={individualRanking}
          duoRanking={duoRanking}
          activeCapotes={activeCapotes}
          matchCountToday={matchCountToday}
          preferences={preferences}
          loading={loading}
          isAuthenticated={canWrite}
          onRefresh={() => refreshAll(rankingPeriod, duoPeriod)}
          onRequestLogin={() => setLoginModalOpen(true)}
        />
      )}

      {activeTab === 'historico' && (
        <MatchHistory
          activeCapotes={activeCapotes}
          matches={recentMatches}
          canWrite={canWrite}
          onCancelMatch={handleCancelMatch}
          onRequestLogin={() => setLoginModalOpen(true)}
        />
      )}

      {activeTab === 'ajustes' && (
        <Settings
          preferences={preferences}
          onUpdatePreferences={handleUpdatePreferences}
          players={players}
          sessionOpen={Boolean(session)}
          user={user}
          canWrite={canWrite}
          onRequestLogin={() => setLoginModalOpen(true)}
          onLogout={handleLogout}
          onSavePlayer={handleSavePlayer}
          onExportBackup={handleExportBackup}
          onCloseDailySession={handleFinalizeSession}
        />
      )}

      {/* Fixed Bottom PWA Navigation */}
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-sm px-page-margin pt-gutter-sm safe-pb">
        <BottomNav
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          isAuthenticated={canWrite}
          activeCapotesCount={activeCapotes.length}
        />
      </div>

      <MesarioLoginModal
        open={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        onLogin={handleLogin}
      />
    </div>
  );
}
