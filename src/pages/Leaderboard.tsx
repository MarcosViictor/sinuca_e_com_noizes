import { useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { CapoteBadge } from '../components/CapoteBadge';
import { CapoteMiniAvatar } from '../components/CapotePortrait';
import {
  CapoteShowcaseModal,
  type CapoteShowcaseTarget,
} from '../components/CapoteShowcaseModal';
import { Icon } from '../components/Icon';
import { PlayerAvatar } from '../components/PlayerAvatar';
import {
  daysUntilExpiration,
  formatMatchNumber,
  formatPlayerType,
  formatPoints,
  getZueiraLeaderPhrase,
  getZueiraSubtitle,
  hasPointsTie,
} from '../domain/scoring';
import type {
  ActiveCapoteMark,
  AppPreferences,
  DuoRankingEntry,
  RankingEntry,
  RankingPeriod,
} from '../domain/types';

interface LeaderboardProps {
  period: RankingPeriod;
  onChangePeriod: (period: RankingPeriod) => void;
  duoPeriod: RankingPeriod;
  onChangeDuoPeriod: (period: RankingPeriod) => void;
  individualRanking: RankingEntry[];
  duoRanking: DuoRankingEntry[];
  activeCapotes: ActiveCapoteMark[];
  matchCountToday: number;
  preferences: AppPreferences;
  loading: boolean;
  isAuthenticated: boolean;
  onRefresh: () => Promise<void>;
  onRequestLogin: () => void;
}

const MONTH_SHORT_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export function Leaderboard({
  period,
  onChangePeriod,
  duoPeriod,
  onChangeDuoPeriod,
  individualRanking,
  duoRanking,
  activeCapotes,
  matchCountToday,
  preferences,
  loading,
  isAuthenticated,
  onRefresh,
  onRequestLogin,
}: LeaderboardProps) {
  const [subTab, setSubTab] = useState<'individual' | 'duplas'>('individual');
  const [refreshing, setRefreshing] = useState(false);
  const [showcaseTarget, setShowcaseTarget] =
    useState<CapoteShowcaseTarget | null>(null);

  const openCapoteShowcase = (entry: RankingEntry) => {
    if (entry.active_capote_marks <= 0) return;
    setShowcaseTarget({
      name: entry.name,
      avatarUrl: entry.avatar_url,
      capoteCount: entry.active_capote_marks,
      daysRemaining: entry.nearest_capote_expires_at
        ? daysUntilExpiration(entry.nearest_capote_expires_at)
        : undefined,
    });
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const now = new Date();
  const monthLabel = MONTH_SHORT_PT[now.getMonth()];
  const yearLabel = now.getFullYear();

  const leader = individualRanking[0] ?? null;
  const rest = individualRanking.slice(1);

  const uniqueCapotados = Array.from(
    new Map(activeCapotes.map((m) => [m.player_id, m.player_name])).values(),
  );

  return (
    <>
      <AppHeader
        subtitle="Placar ao vivo"
        badgeText="AO VIVO"
        badgeMono
        isAuthenticated={isAuthenticated}
        onRequestLogin={onRequestLogin}
      >
        {/* Segmented Switch: Individual vs Duplas de Hoje */}
        <div
          role="tablist"
          aria-label="Tipo de ranking"
          className="grid grid-cols-2 gap-gutter-xs bg-light-surface-container-low dark:bg-dark-surface-container-low rounded-full p-gutter-xs"
        >
          <button
            role="tab"
            type="button"
            aria-selected={subTab === 'individual'}
            onClick={() => setSubTab('individual')}
            className={`py-gutter-xs px-gutter-md rounded-full font-label text-label-md transition-colors duration-state-change ease-state-change ${
              subTab === 'individual'
                ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                : 'text-light-on-surface-variant hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:text-dark-on-surface'
            }`}
          >
            Individual
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={subTab === 'duplas'}
            onClick={() => setSubTab('duplas')}
            className={`py-gutter-xs px-gutter-md rounded-full font-label text-label-md transition-colors duration-state-change ease-state-change ${
              subTab === 'duplas'
                ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                : 'text-light-on-surface-variant hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:text-dark-on-surface'
            }`}
          >
            Duplas
          </button>
        </div>
      </AppHeader>

      <main className="px-page-margin flex flex-col gap-gutter-lg pt-gutter-xs pb-28">
        {subTab === 'individual' ? (
          <section className="flex flex-col gap-gutter-md">
            {/* Period Filter */}
            <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
              <div className="flex items-center gap-gutter-xs flex-wrap">
                {(
                  [
                    { id: 'mensal', label: `Mensal (${monthLabel})` },
                    { id: 'anual', label: `Anual (${yearLabel})` },
                    { id: 'dia', label: 'Hoje' },
                  ] as const
                ).map((item) => {
                  const selected = period === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onChangePeriod(item.id)}
                      className={`inline-flex items-center gap-gutter-xs min-h-9 px-gutter-md py-gutter-xs rounded-full transition-colors duration-state-change ease-state-change ${
                        selected
                          ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                          : 'bg-light-surface-container-high text-light-on-surface hover:bg-light-surface-container-highest dark:bg-dark-surface-container-high dark:text-dark-on-surface'
                      }`}
                    >
                      {selected && <Icon name="check" className="text-label-md" />}
                      <span className="font-label text-label-md">{item.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-gutter-xs">
                {matchCountToday > 0 && (
                  <span className="font-mono text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {formatMatchNumber(matchCountToday)}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => void handleRefresh()}
                  aria-label="Atualizar ranking"
                  className="w-9 h-9 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary flex items-center justify-center active:scale-95 transition-transform"
                >
                  <Icon
                    name="refresh"
                    className={`text-title-md ${refreshing ? 'animate-spin' : ''}`}
                  />
                </button>
              </div>
            </div>

            {loading ? (
              <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-lg text-center font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Carregando ranking...
              </div>
            ) : !leader ? (
              <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-lg text-center flex flex-col items-center gap-gutter-xs">
                <Icon
                  name="emoji_events"
                  className="text-display-lg-mobile text-light-outline dark:text-dark-outline"
                />
                <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Sem partidas no período
                </p>
              </div>
            ) : (
              <>
                {/* Leader Spotlight Card (#1) */}
                <article className="w-full rounded-lg bg-light-primary-container text-light-on-primary-container p-gutter-md flex flex-col gap-gutter-sm">
                  <header className="flex items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <div className="relative shrink-0">
                        {leader.active_capote_marks > 0 ? (
                          <button
                            type="button"
                            onClick={() => openCapoteShowcase(leader)}
                            className="active:scale-95 transition-transform"
                          >
                            <CapoteMiniAvatar
                              name={leader.name}
                              avatarUrl={leader.avatar_url}
                            />
                          </button>
                        ) : (
                          <PlayerAvatar
                            name={leader.name}
                            avatarUrl={leader.avatar_url}
                            size="lg"
                            tone="leader"
                          />
                        )}
                        <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shadow">
                          <Icon name="emoji_events" filled className="text-body-sm" />
                        </span>
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="font-label text-label-md text-light-on-primary-container">
                          #1 Dono da Mesa • {leader.wins}V {leader.losses}D
                          {hasPointsTie(individualRanking, 0) ? ' • Desempate vitórias' : ''}
                        </span>
                        <h2 className="font-headline text-headline-lg-mobile text-light-on-primary leading-tight truncate">
                          {leader.name}
                        </h2>
                      </div>
                    </div>
                    <span className="font-mono text-mono-lg text-light-on-primary tabular-nums shrink-0">
                      {formatPoints(leader.points)}
                    </span>
                  </header>

                  <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
                    <p className="font-body text-body-md text-light-on-primary-container text-pretty">
                      {preferences.zueiraPesada
                        ? getZueiraLeaderPhrase(period)
                        : `${leader.wins}V ${leader.losses}D • ${Math.round(leader.win_rate * 100)}% aproveitamento`}
                    </p>
                    {leader.active_capote_marks > 0 && (
                      <button
                        type="button"
                        onClick={() => openCapoteShowcase(leader)}
                        className="active:scale-95 transition-transform"
                      >
                        <CapoteBadge
                          count={leader.active_capote_marks}
                          nearestExpiresAt={leader.nearest_capote_expires_at}
                          showExpiration={preferences.contadorExpiracao}
                        />
                      </button>
                    )}
                  </div>
                </article>

                {/* Individual Standings List (#2+) */}
                <div className="flex flex-col gap-gutter-sm">
                  {rest.map((entry, idx) => {
                    const globalIdx = idx + 1;
                    const position = idx + 2;
                    const hasCapote = entry.active_capote_marks > 0;
                    const isNegative = entry.points < 0;
                    const tied = hasPointsTie(individualRanking, globalIdx);

                    return (
                      <div
                        key={entry.player_id}
                        onClick={() => {
                          if (hasCapote) openCapoteShowcase(entry);
                        }}
                        className={`rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex items-center justify-between gap-gutter-sm ${
                          hasCapote ? 'cursor-pointer hover:ring-1 hover:ring-light-secondary/40 transition-all' : ''
                        }`}
                      >
                        <div className="flex items-center gap-gutter-sm min-w-0">
                          <span
                            className={`font-mono text-label-md w-6 text-center tabular-nums shrink-0 ${
                              hasCapote
                                ? 'text-light-secondary dark:text-dark-secondary'
                                : position === 2
                                  ? 'text-light-primary dark:text-dark-primary'
                                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                            }`}
                          >
                            {position}º
                          </span>
                          {hasCapote ? (
                            <CapoteMiniAvatar
                              name={entry.name}
                              avatarUrl={entry.avatar_url}
                            />
                          ) : (
                            <PlayerAvatar
                              name={entry.name}
                              avatarUrl={entry.avatar_url}
                              size="md"
                            />
                          )}
                          <div className="flex flex-col gap-gutter-xs min-w-0">
                            <div className="flex items-center gap-gutter-xs flex-wrap">
                              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                                {entry.name}
                              </span>
                              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                                • {formatPlayerType(entry.player_type)}
                              </span>
                              {tied && (
                                <span className="px-1.5 py-0.5 rounded-full bg-light-surface-variant dark:bg-dark-surface-variant font-mono text-label-sm text-light-primary dark:text-dark-primary">
                                  {entry.wins}V
                                </span>
                              )}
                            </div>

                            {hasCapote ? (
                              <div className="flex items-center gap-gutter-xs flex-wrap">
                                <CapoteBadge
                                  count={entry.active_capote_marks}
                                  nearestExpiresAt={entry.nearest_capote_expires_at}
                                  showExpiration={preferences.contadorExpiracao}
                                />
                                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                  {entry.wins}V {entry.losses}D
                                </span>
                              </div>
                            ) : (
                              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                                {getZueiraSubtitle(
                                  entry,
                                  globalIdx,
                                  individualRanking.length,
                                  preferences.zueiraPesada,
                                )}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col items-end shrink-0">
                          <span
                            className={`font-mono text-mono-md tabular-nums ${
                              isNegative
                                ? 'text-light-secondary dark:text-dark-secondary'
                                : position === 2
                                  ? 'text-light-primary dark:text-dark-primary'
                                  : 'text-light-on-surface dark:text-dark-on-surface'
                            }`}
                          >
                            {formatPoints(entry.points)}
                          </span>
                          {tied && (
                            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              desempate
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Zueira Callout Card: Plantão do Capote */}
                {uniqueCapotados.length > 0 && (
                  <article className="rounded-lg bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container p-gutter-md flex items-start gap-gutter-sm">
                    <Icon
                      name="campaign"
                      filled
                      className="text-light-secondary dark:text-dark-on-error-container shrink-0"
                    />
                    <div className="flex flex-col gap-gutter-xs">
                      <h3 className="font-title text-title-md">Plantão do Capote</h3>
                      <p className="font-body text-body-sm text-pretty">
                        <strong>{uniqueCapotados.join(', ')}</strong> com marca ativa.
                      </p>
                    </div>
                  </article>
                )}
              </>
            )}
          </section>
        ) : (
          /* PANEL 2: DUPLAS (MENSAL, ANUAL E HOJE) */
          <section className="flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
              <div className="flex items-center gap-gutter-xs flex-wrap">
                {(
                  [
                    { id: 'mensal', label: `Mensal (${monthLabel})` },
                    { id: 'anual', label: `Anual (${yearLabel})` },
                    { id: 'dia', label: 'Hoje' },
                  ] as const
                ).map((item) => {
                  const selected = duoPeriod === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onChangeDuoPeriod(item.id)}
                      className={`inline-flex items-center gap-gutter-xs min-h-9 px-gutter-md py-gutter-xs rounded-full transition-colors duration-state-change ease-state-change ${
                        selected
                          ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                          : 'bg-light-surface-container-high text-light-on-surface hover:bg-light-surface-container-highest dark:bg-dark-surface-container-high dark:text-dark-on-surface'
                      }`}
                    >
                      {selected && <Icon name="check" className="text-label-md" />}
                      <span className="font-label text-label-md">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => void handleRefresh()}
                aria-label="Atualizar ranking de duplas"
                className="w-9 h-9 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary flex items-center justify-center active:scale-95 transition-transform"
              >
                <Icon
                  name="refresh"
                  className={`text-title-md ${refreshing ? 'animate-spin' : ''}`}
                />
              </button>
            </div>

            {duoRanking.length === 0 ? (
              <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-lg text-center flex flex-col items-center gap-gutter-xs">
                <Icon
                  name="groups"
                  className="text-display-lg-mobile text-light-outline dark:text-dark-outline"
                />
                <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Sem duplas no período
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-sm">
                {duoRanking.map((duo, idx) => {
                  const isLeader = idx === 0;
                  const position = idx + 1;
                  const tied = hasPointsTie(duoRanking, idx);
                  const capoteSuffix =
                    duo.capotes_suffered > 0
                      ? ` • ${duo.capotes_suffered} ${duo.capotes_suffered === 1 ? 'capote' : 'capotes'}`
                      : '';
                  const leaderTag =
                    duoPeriod === 'mensal'
                      ? '#1 Dupla do Mês'
                      : duoPeriod === 'anual'
                        ? '#1 Dupla do Ano'
                        : duo.losses === 0
                          ? '#1 Invictos hoje'
                          : '#1 Líderes hoje';

                  if (isLeader) {
                    return (
                      <article
                        key={duo.duo_id}
                        className="rounded-lg bg-light-primary-container text-light-on-primary-container p-gutter-md flex items-center justify-between gap-gutter-sm"
                      >
                        <div className="flex items-center gap-gutter-sm min-w-0">
                          <div className="flex -space-x-2 shrink-0">
                            <PlayerAvatar
                              name={duo.player_low_name}
                              avatarUrl={duo.player_low_avatar_url}
                              size="sm"
                              tone="leader"
                            />
                            <PlayerAvatar
                              name={duo.player_high_name}
                              avatarUrl={duo.player_high_avatar_url}
                              size="sm"
                              tone="leader"
                            />
                          </div>
                          <div className="flex flex-col gap-gutter-xs min-w-0">
                            <span className="font-label text-label-md text-light-on-primary-container">
                              {leaderTag} • {duo.matches_played}{' '}
                              {duo.matches_played === 1 ? 'jogo' : 'jogos'}
                            </span>
                            <h3 className="font-headline text-headline-md text-light-on-primary truncate">
                              {duo.duo_name}
                            </h3>
                            <span className="font-body text-body-sm text-light-on-primary-container">
                              {duo.player_low_name} &amp; {duo.player_high_name} • {duo.wins}V{' '}
                              {duo.losses}D{capoteSuffix}
                            </span>
                          </div>
                        </div>
                        <span className="font-mono text-mono-lg text-light-on-primary tabular-nums shrink-0">
                          {formatPoints(duo.points)}
                        </span>
                      </article>
                    );
                  }

                  return (
                    <article
                      key={duo.duo_id}
                      className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex items-center justify-between gap-gutter-sm"
                    >
                      <div className="flex items-center gap-gutter-sm min-w-0">
                        <span className="font-mono text-label-md w-6 text-center text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                          {position}º
                        </span>
                        <div className="flex -space-x-2 shrink-0">
                          <PlayerAvatar
                            name={duo.player_low_name}
                            avatarUrl={duo.player_low_avatar_url}
                            size="sm"
                          />
                          <PlayerAvatar
                            name={duo.player_high_name}
                            avatarUrl={duo.player_high_avatar_url}
                            size="sm"
                          />
                        </div>
                        <div className="flex flex-col gap-gutter-xs min-w-0">
                          <div className="flex items-center gap-gutter-xs flex-wrap">
                            <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
                              {duo.duo_name}
                            </h3>
                            {tied && (
                              <span className="px-1.5 py-0.5 rounded-full bg-light-surface-variant dark:bg-dark-surface-variant font-mono text-label-sm text-light-primary dark:text-dark-primary">
                                {duo.wins}V
                              </span>
                            )}
                          </div>
                          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {duo.player_low_name} &amp; {duo.player_high_name} • {duo.wins}V{' '}
                            {duo.losses}D ({duo.matches_played}j){capoteSuffix}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`font-mono text-mono-md tabular-nums shrink-0 ${
                          duo.points < 0
                            ? 'text-light-secondary dark:text-dark-secondary'
                            : duo.points > 0
                              ? 'text-light-primary dark:text-dark-primary'
                              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      >
                        {formatPoints(duo.points)}
                      </span>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      <CapoteShowcaseModal
        target={showcaseTarget}
        onClose={() => setShowcaseTarget(null)}
      />
    </>
  );
}
