import { useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { Icon } from '../components/Icon';
import { NewPlayerModal } from '../components/NewPlayerModal';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { formatPlayerType } from '../domain/scoring';
import type {
  AppPreferences,
  AuthUserInfo,
  Player,
  PlayerType,
} from '../domain/types';
import { playCapoteHorn } from '../services/soundService';

interface SettingsProps {
  preferences: AppPreferences;
  onUpdatePreferences: (patch: Partial<AppPreferences>) => void;
  players: Player[];
  sessionOpen: boolean;
  user: AuthUserInfo | null;
  canWrite: boolean;
  onRequestLogin: () => void;
  onLogout: () => Promise<void>;
  onSavePlayer: (params: {
    id?: string;
    name: string;
    playerType: PlayerType;
    nickname?: string;
    avatarFile?: File | null;
    removeAvatar?: boolean;
  }) => Promise<void>;
  onExportBackup: () => Promise<void>;
  onCloseDailySession: () => Promise<void>;
}

export function Settings({
  preferences,
  onUpdatePreferences,
  players,
  sessionOpen,
  user,
  canWrite,
  onRequestLogin,
  onLogout,
  onSavePlayer,
  onExportBackup,
  onCloseDailySession,
}: SettingsProps) {
  const [playerModalOpen, setPlayerModalOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [confirmCloseSession, setConfirmCloseSession] = useState(false);
  const [closingSession, setClosingSession] = useState(false);
  const [exporting, setExporting] = useState(false);

  const handleCloseSession = async () => {
    if (!canWrite) {
      onRequestLogin();
      return;
    }
    try {
      setClosingSession(true);
      await onCloseDailySession();
      setConfirmCloseSession(false);
    } finally {
      setClosingSession(false);
    }
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      await onExportBackup();
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <AppHeader
        subtitle="Ajustes"
        badgeText="v1.1"
        badgeMono
        isAuthenticated={canWrite}
        onRequestLogin={onRequestLogin}
      />

      <main className="px-page-margin flex flex-col gap-gutter-lg pt-gutter-sm pb-28">
        {/* Card de Acesso do Mesário */}
        {canWrite ? (
          <section className="rounded-lg bg-light-primary-container text-light-on-primary-container p-gutter-md flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm min-w-0">
              <div className="w-10 h-10 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                <Icon name="verified_user" filled />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-title text-title-md text-light-on-primary truncate">
                  Mesário
                </span>
                <span className="font-body text-body-sm text-light-on-primary-container truncate">
                  {user?.email ?? 'Conectado'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void onLogout()}
              className="px-gutter-md py-gutter-xs rounded-full bg-light-on-primary/15 text-light-on-primary hover:bg-light-on-primary/25 font-label text-label-md shrink-0 transition-colors"
            >
              Sair
            </button>
          </section>
        ) : (
          <section className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-md flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm min-w-0">
              <div className="w-10 h-10 rounded-full bg-light-surface-variant dark:bg-dark-surface-variant text-light-primary dark:text-dark-primary flex items-center justify-center shrink-0">
                <Icon name="lock" filled />
              </div>
              <div className="flex flex-col min-w-0">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                  Acesso de Mesário
                </h2>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  Iniciar partidas e configurar
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onRequestLogin}
              className="inline-flex items-center gap-1 min-h-10 px-gutter-md rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-md active:scale-95 transition-transform shrink-0"
            >
              <Icon name="login" className="text-label-md" />
              <span>Entrar</span>
            </button>
          </section>
        )}

        {/* Section 1: Preferências */}
        <section aria-labelledby="zueira-heading" className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2
              id="zueira-heading"
              className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Preferências
            </h2>
            <span className="font-label text-label-md text-light-secondary dark:text-dark-secondary">
              {preferences.zueiraPesada ? 'Zueira ON' : 'Zueira OFF'}
            </span>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            {/* Toggle 1: Zueira Pesada */}
            <div
              role="button"
              tabIndex={0}
              onClick={() =>
                onUpdatePreferences({ zueiraPesada: !preferences.zueiraPesada })
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onUpdatePreferences({ zueiraPesada: !preferences.zueiraPesada });
                }
              }}
              className={`flex items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm rounded-lg cursor-pointer transition-colors duration-state-change ${
                preferences.zueiraPesada
                  ? 'bg-light-error-container dark:bg-dark-error-container'
                  : 'bg-light-surface-container-low dark:bg-dark-surface-container-low'
              }`}
            >
              <div className="flex flex-col">
                <span
                  className={`font-title text-title-md ${
                    preferences.zueiraPesada
                      ? 'text-light-on-error-container dark:text-dark-on-error-container'
                      : 'text-light-on-surface dark:text-dark-on-surface'
                  }`}
                >
                  Modo Zueira
                </span>
                <span
                  className={`font-body text-body-sm ${
                    preferences.zueiraPesada
                      ? 'text-light-on-error-container dark:text-dark-on-error-container'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Apelidos e provocações no ranking
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.zueiraPesada}
                aria-label="Modo Zueira"
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdatePreferences({ zueiraPesada: !preferences.zueiraPesada });
                }}
                className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full p-gutter-xs transition-colors ${
                  preferences.zueiraPesada
                    ? 'justify-end bg-light-secondary dark:bg-dark-secondary'
                    : 'justify-start bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
                }`}
              >
                <span
                  className={`inline-block h-6 w-6 rounded-full ${
                    preferences.zueiraPesada
                      ? 'bg-light-on-secondary dark:bg-dark-on-secondary'
                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest'
                  }`}
                />
              </button>
            </div>

            {/* Toggle 2: Buzina no Capote */}
            {canWrite && (
              <div
                role="button"
                tabIndex={0}
                onClick={() =>
                  onUpdatePreferences({ buzinaCapote: !preferences.buzinaCapote })
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onUpdatePreferences({ buzinaCapote: !preferences.buzinaCapote });
                  }
                }}
                className="flex items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low cursor-pointer transition-colors"
              >
                <div className="flex flex-col">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Buzina no Capote
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playCapoteHorn();
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high font-label text-label-sm text-light-primary dark:text-dark-primary"
                    >
                      <Icon name="volume_up" className="text-label-sm" />
                      Testar
                    </button>
                  </div>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Som ao registrar -7 pts
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.buzinaCapote}
                  aria-label="Buzina no Capote"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdatePreferences({ buzinaCapote: !preferences.buzinaCapote });
                  }}
                  className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full p-gutter-xs transition-colors ${
                    preferences.buzinaCapote
                      ? 'justify-end bg-light-primary dark:bg-dark-primary'
                      : 'justify-start bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
                  }`}
                >
                  <span
                    className={`inline-block h-6 w-6 rounded-full ${
                      preferences.buzinaCapote
                        ? 'bg-light-on-primary dark:bg-dark-on-primary'
                        : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest'
                    }`}
                  />
                </button>
              </div>
            )}

            {/* Toggle 3: Contador de expiração */}
            <div
              role="button"
              tabIndex={0}
              onClick={() =>
                onUpdatePreferences({
                  contadorExpiracao: !preferences.contadorExpiracao,
                })
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onUpdatePreferences({
                    contadorExpiracao: !preferences.contadorExpiracao,
                  });
                }
              }}
              className="flex items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low cursor-pointer transition-colors"
            >
              <div className="flex flex-col">
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Dias de expiração
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Mostrar contagem regressiva no ranking
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.contadorExpiracao}
                aria-label="Dias de expiração"
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdatePreferences({
                    contadorExpiracao: !preferences.contadorExpiracao,
                  });
                }}
                className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full p-gutter-xs transition-colors ${
                  preferences.contadorExpiracao
                    ? 'justify-end bg-light-primary dark:bg-dark-primary'
                    : 'justify-start bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
                }`}
              >
                <span
                  className={`inline-block h-6 w-6 rounded-full ${
                    preferences.contadorExpiracao
                      ? 'bg-light-on-primary dark:bg-dark-on-primary'
                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest'
                  }`}
                />
              </button>
            </div>

            {/* Toggle 4: Modo Escuro */}
            <div
              role="button"
              tabIndex={0}
              onClick={() =>
                onUpdatePreferences({ darkMode: !preferences.darkMode })
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onUpdatePreferences({ darkMode: !preferences.darkMode });
                }
              }}
              className="flex items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low cursor-pointer transition-colors"
            >
              <div className="flex flex-col">
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Tema escuro
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Azul noturno de alto contraste
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.darkMode}
                aria-label="Tema escuro"
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdatePreferences({ darkMode: !preferences.darkMode });
                }}
                className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full p-gutter-xs transition-colors ${
                  preferences.darkMode
                    ? 'justify-end bg-light-primary dark:bg-dark-primary'
                    : 'justify-start bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
                }`}
              >
                <span
                  className={`inline-block h-6 w-6 rounded-full ${
                    preferences.darkMode
                      ? 'bg-light-on-primary dark:bg-dark-on-primary'
                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest'
                  }`}
                />
              </button>
            </div>
          </div>
        </section>

        {/* Section 2: Pontuação (resumo compacto) */}
        <section aria-labelledby="regras-heading" className="flex flex-col gap-gutter-sm">
          <h2
            id="regras-heading"
            className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface"
          >
            Pontuação
          </h2>

          <article className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                Vitória normal
              </span>
              <span className="font-mono text-mono-md text-light-primary dark:text-dark-primary tabular-nums">
                +1 pt
              </span>
            </div>
            <div className="h-px bg-light-outline-variant dark:bg-dark-outline-variant" />
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                Capote (vence / perde)
              </span>
              <span className="font-mono text-mono-md text-light-secondary dark:text-dark-secondary tabular-nums">
                +3 / -7 pts
              </span>
            </div>
            <div className="h-px bg-light-outline-variant dark:bg-dark-outline-variant" />
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Desempate
              </span>
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Vitórias → Capotes → Win Rate
              </span>
            </div>
          </article>
        </section>

        {/* Section 3: Galera da Mesa */}
        <section aria-labelledby="galera-heading" className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2
              id="galera-heading"
              className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Jogadores ({players.filter((p) => p.active).length})
            </h2>
            {canWrite && (
              <button
                type="button"
                onClick={() => {
                  setEditingPlayer(null);
                  setPlayerModalOpen(true);
                }}
                className="inline-flex items-center gap-gutter-xs min-h-9 px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary hover:bg-light-surface-variant dark:hover:bg-dark-surface-variant transition-colors"
              >
                <Icon name="person_add" className="text-label-md" />
                <span className="font-label text-label-md">Novo</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-gutter-xs">
            {players
              .filter((p) => p.active)
              .map((player) =>
                canWrite ? (
                  <button
                    key={player.id}
                    type="button"
                    onClick={() => {
                      setEditingPlayer(player);
                      setPlayerModalOpen(true);
                    }}
                    className="inline-flex items-center gap-gutter-xs pl-1.5 pr-gutter-md py-1 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:ring-2 hover:ring-light-primary/40 transition-all"
                  >
                    <PlayerAvatar
                      name={player.name}
                      avatarUrl={player.avatar_url}
                      size="xs"
                    />
                    <span className="font-label text-label-md">{player.name}</span>
                    <span
                      className={`font-label text-label-sm ${
                        player.player_type === 'fixo'
                          ? 'text-light-primary dark:text-dark-primary'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {formatPlayerType(player.player_type)}
                    </span>
                  </button>
                ) : (
                  <span
                    key={player.id}
                    className="inline-flex items-center gap-gutter-xs pl-1.5 pr-gutter-md py-1 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface"
                  >
                    <PlayerAvatar
                      name={player.name}
                      avatarUrl={player.avatar_url}
                      size="xs"
                    />
                    <span className="font-label text-label-md">{player.name}</span>
                    <span
                      className={`font-label text-label-sm ${
                        player.player_type === 'fixo'
                          ? 'text-light-primary dark:text-dark-primary'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {formatPlayerType(player.player_type)}
                    </span>
                  </span>
                ),
              )}
          </div>
        </section>

        {/* Section 4: Gestão do Mesário */}
        {canWrite && (
          <section
            aria-label="Gestão do mesário"
            className="pt-gutter-xs flex flex-col gap-gutter-sm"
          >
            <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
              Gestão
            </h2>

            <button
              type="button"
              disabled={exporting}
              onClick={handleExport}
              className="w-full inline-flex items-center justify-center gap-gutter-sm min-h-12 px-gutter-lg py-gutter-sm rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-variant dark:hover:bg-dark-surface-variant transition-colors"
            >
              <Icon name="download" />
              <span className="font-label text-label-lg">
                {exporting ? 'Gerando...' : 'Exportar backup (.json)'}
              </span>
            </button>

            {confirmCloseSession ? (
              <div className="rounded-xl bg-light-error-container dark:bg-dark-error-container p-gutter-md flex flex-col gap-gutter-sm">
                <p className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
                  Finalizar e computar a roda aberta agora?
                </p>
                <div className="grid grid-cols-2 gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => setConfirmCloseSession(false)}
                    className="min-h-10 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-label text-label-md"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={closingSession}
                    onClick={handleCloseSession}
                    className="min-h-10 rounded-full bg-light-secondary text-light-on-secondary font-label text-label-md disabled:opacity-50"
                  >
                    {closingSession ? 'Finalizando...' : 'Finalizar'}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={!sessionOpen}
                onClick={() => setConfirmCloseSession(true)}
                className="w-full inline-flex items-center justify-center gap-gutter-sm min-h-12 px-gutter-lg py-gutter-sm rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container hover:bg-light-secondary hover:text-light-on-secondary transition-colors disabled:opacity-45"
              >
                <Icon name="restart_alt" />
                <span className="font-label text-label-lg">
                  {sessionOpen ? 'Finalizar roda aberta' : 'Nenhuma roda aberta'}
                </span>
              </button>
            )}
          </section>
        )}
      </main>

      <NewPlayerModal
        open={playerModalOpen}
        editingPlayer={editingPlayer}
        onClose={() => {
          setPlayerModalOpen(false);
          setEditingPlayer(null);
        }}
        onSave={onSavePlayer}
      />
    </>
  );
}
