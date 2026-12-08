import { useMemo, useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { CapotePortrait } from '../components/CapotePortrait';
import {
  CapoteShowcaseModal,
  type CapoteShowcaseTarget,
} from '../components/CapoteShowcaseModal';
import { Icon } from '../components/Icon';
import { formatMatchNumber } from '../domain/scoring';
import type { ActiveCapoteMark, MatchWithDetails } from '../domain/types';

interface MatchHistoryProps {
  activeCapotes: ActiveCapoteMark[];
  matches: MatchWithDetails[];
  canWrite: boolean;
  onCancelMatch: (matchId: string) => Promise<void>;
  onRequestLogin: () => void;
}

function formatDateTimePt(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'America/Sao_Paulo',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16);
  }
}

export function MatchHistory({
  activeCapotes,
  matches,
  canWrite,
  onCancelMatch,
  onRequestLogin,
}: MatchHistoryProps) {
  const [subTab, setSubTab] = useState<'capotes' | 'partidas'>('capotes');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancelingId, setCancelingId] = useState<string | null>(null);
  const [showcaseTarget, setShowcaseTarget] =
    useState<CapoteShowcaseTarget | null>(null);

  // Agrupa marcas ativas por jogador para exibir 1 card épico por capotado no mural
  const groupedCapotes = useMemo(() => {
    const map = new Map<
      string,
      {
        player_id: string;
        name: string;
        avatar_url: string | null;
        count: number;
        days_remaining: number;
      }
    >();

    for (const mark of activeCapotes) {
      const existing = map.get(mark.player_id);
      if (!existing) {
        map.set(mark.player_id, {
          player_id: mark.player_id,
          name: mark.player_name,
          avatar_url: mark.player_avatar_url,
          count: 1,
          days_remaining: mark.days_remaining,
        });
      } else {
        existing.count += 1;
        existing.days_remaining = Math.min(
          existing.days_remaining,
          mark.days_remaining,
        );
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => b.count - a.count || a.days_remaining - b.days_remaining,
    );
  }, [activeCapotes]);

  const handleConfirmCancel = async (matchId: string) => {
    try {
      setCancelingId(matchId);
      await onCancelMatch(matchId);
      setConfirmCancelId(null);
    } finally {
      setCancelingId(null);
    }
  };

  return (
    <>
      <AppHeader
        subtitle="Capotes e partidas"
        badgeText={`${activeCapotes.length} ${activeCapotes.length === 1 ? 'marca' : 'marcas'}`}
        badgeMono
        isAuthenticated={canWrite}
        onRequestLogin={onRequestLogin}
      >
        <div
          role="tablist"
          aria-label="Capotes e histórico"
          className="grid grid-cols-2 gap-gutter-xs bg-light-surface-container-low dark:bg-dark-surface-container-low rounded-full p-gutter-xs"
        >
          <button
            role="tab"
            type="button"
            aria-selected={subTab === 'capotes'}
            onClick={() => setSubTab('capotes')}
            className={`py-gutter-xs px-gutter-md rounded-full font-label text-label-md transition-colors duration-state-change ease-state-change ${
              subTab === 'capotes'
                ? 'bg-light-secondary text-light-on-secondary dark:bg-dark-secondary-container dark:text-dark-on-secondary-container'
                : 'text-light-on-surface-variant hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:text-dark-on-surface'
            }`}
          >
            Capotes Ativos ({activeCapotes.length})
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={subTab === 'partidas'}
            onClick={() => setSubTab('partidas')}
            className={`py-gutter-xs px-gutter-md rounded-full font-label text-label-md transition-colors duration-state-change ease-state-change ${
              subTab === 'partidas'
                ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                : 'text-light-on-surface-variant hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:text-dark-on-surface'
            }`}
          >
            Partidas ({matches.length})
          </button>
        </div>
      </AppHeader>

      <main className="px-page-margin flex flex-col gap-gutter-lg pt-gutter-xs pb-28">
        {subTab === 'capotes' ? (
          <section className="flex flex-col gap-gutter-sm">
            {groupedCapotes.length === 0 ? (
              <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-lg text-center flex flex-col items-center gap-gutter-xs">
                <Icon
                  name="verified"
                  filled
                  className="text-display-lg-mobile text-light-primary dark:text-dark-primary"
                />
                <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Nenhum capote ativo
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-gutter-sm">
                {groupedCapotes.map((item) => (
                  <button
                    key={item.player_id}
                    type="button"
                    onClick={() =>
                      setShowcaseTarget({
                        name: item.name,
                        avatarUrl: item.avatar_url,
                        capoteCount: item.count,
                        daysRemaining: item.days_remaining,
                      })
                    }
                    className="text-left active:scale-95 transition-transform duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary rounded-lg"
                  >
                    <CapotePortrait
                      name={item.name}
                      avatarUrl={item.avatar_url}
                      capoteCount={item.count}
                      daysRemaining={item.days_remaining}
                      compact
                    />
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : (
          <section className="flex flex-col gap-gutter-sm">
            {matches.length === 0 ? (
              <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-lg text-center font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Nenhuma partida registrada ainda.
              </div>
            ) : (
              matches.map((match) => {
                const isCanceled = match.canceled_at !== null;
                const winnerName =
                  match.winning_side === 'A' ? match.duo_a_name : match.duo_b_name;
                const loserName =
                  match.winning_side === 'A' ? match.duo_b_name : match.duo_a_name;
                const winnerPlayers =
                  match.winning_side === 'A'
                    ? match.duo_a_players
                    : match.duo_b_players;
                const loserPlayers =
                  match.winning_side === 'A'
                    ? match.duo_b_players
                    : match.duo_a_players;

                return (
                  <article
                    key={match.id}
                    className={`rounded-lg p-gutter-md flex flex-col gap-gutter-sm ${
                      isCanceled
                        ? 'bg-light-surface-container/60 dark:bg-dark-surface-container/50 opacity-65'
                        : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low'
                    }`}
                  >
                    <header className="flex items-center justify-between gap-gutter-sm">
                      <div className="flex items-center gap-gutter-xs">
                        <span className="font-mono text-mono-md text-light-primary dark:text-dark-primary bg-light-surface-variant dark:bg-dark-surface-variant px-gutter-sm py-0.5 rounded-full tabular-nums">
                          {formatMatchNumber(match.match_number)}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {formatDateTimePt(match.played_at)}
                        </span>
                      </div>

                      {isCanceled ? (
                        <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant bg-light-surface-container-highest dark:bg-dark-surface-container-highest px-gutter-sm py-0.5 rounded-full">
                          Estornada
                        </span>
                      ) : match.is_capote ? (
                        <span className="inline-flex items-center gap-1 font-label text-label-md text-light-on-secondary bg-light-secondary dark:bg-dark-secondary-container dark:text-dark-on-secondary-container px-gutter-sm py-0.5 rounded-full">
                          <Icon name="local_fire_department" filled className="text-label-md" />
                          Capote (+3 / -7)
                        </span>
                      ) : (
                        <span className="font-mono text-mono-md text-light-primary dark:text-dark-primary">
                          +1 pt
                        </span>
                      )}
                    </header>

                    <div className="flex flex-col gap-gutter-xs">
                      <div className="flex items-center gap-gutter-xs">
                        <Icon
                          name="emoji_events"
                          filled
                          className="text-light-primary dark:text-dark-primary text-title-md shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {winnerName}
                          </p>
                          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                            {winnerPlayers}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-gutter-xs pl-1">
                        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                          vs
                        </span>
                        <div className="min-w-0">
                          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                            {loserName}{' '}
                            <span className="text-body-sm">({loserPlayers})</span>
                          </p>
                        </div>
                      </div>
                    </div>

                    {!isCanceled && canWrite && (
                      <div className="pt-gutter-xs border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 flex items-center justify-end gap-gutter-xs">
                        {confirmCancelId === match.id ? (
                          <>
                            <span className="font-body text-body-sm text-light-secondary dark:text-dark-secondary mr-auto">
                              Desfazer pontos{match.is_capote ? ' e marcas' : ''}?
                            </span>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(null)}
                              className="px-gutter-sm py-gutter-xs rounded-full font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                            >
                              Não
                            </button>
                            <button
                              type="button"
                              disabled={cancelingId === match.id}
                              onClick={() => handleConfirmCancel(match.id)}
                              className="px-gutter-md py-gutter-xs rounded-full bg-light-secondary text-light-on-secondary font-label text-label-md disabled:opacity-50"
                            >
                              {cancelingId === match.id ? 'Estornando...' : 'Sim, estornar'}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(match.id)}
                            className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-full font-label text-label-md text-light-on-surface-variant hover:text-light-secondary dark:text-dark-on-surface-variant dark:hover:text-dark-secondary transition-colors"
                          >
                            <Icon name="undo" className="text-label-md" />
                            <span>Estornar</span>
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                );
              })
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
