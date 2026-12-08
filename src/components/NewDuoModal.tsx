import { type FormEvent, useEffect, useState } from 'react';
import { buildAutoDuoName, formatPlayerType } from '../domain/scoring';
import type { Player } from '../domain/types';
import { Icon } from './Icon';

interface NewDuoModalProps {
  open: boolean;
  players: Player[];
  onClose: () => void;
  onSave: (player1Id: string, player2Id: string, customName?: string) => Promise<void>;
}

export function NewDuoModal({ open, players, onClose, onSave }: NewDuoModalProps) {
  const activePlayers = players.filter((p) => p.active);
  const [customName, setCustomName] = useState('');
  const [player1Id, setPlayer1Id] = useState('');
  const [player2Id, setPlayer2Id] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCustomName('');
    setError(null);
    setPlayer1Id(activePlayers[0]?.id ?? '');
    setPlayer2Id(activePlayers[1]?.id ?? '');
  }, [open, players]);

  if (!open) return null;

  const p1 = activePlayers.find((p) => p.id === player1Id);
  const p2 = activePlayers.find((p) => p.id === player2Id);
  const previewAutoName =
    p1 && p2 ? buildAutoDuoName(p1.name, p2.name) : 'Jogador 1 & Jogador 2';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!player1Id || !player2Id) {
      setError('Cadastre pelo menos 2 jogadores em Ajustes.');
      return;
    }
    if (player1Id === player2Id) {
      setError('Escolha dois jogadores diferentes para a dupla.');
      return;
    }
    try {
      setSaving(true);
      await onSave(player1Id, player2Id, customName.trim() || undefined);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar a dupla.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-light-on-surface/50 dark:bg-black/70 flex items-end justify-center p-gutter-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-duo-modal-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-light-surface dark:bg-dark-surface-container rounded-xl p-gutter-lg flex flex-col gap-gutter-md shadow-xl"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2
            id="new-duo-modal-title"
            className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
          >
            Criar ou reutilizar dupla
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface"
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="pair-name-input"
            className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
          >
            Nome da dupla (opcional — único)
          </label>
          <input
            id="pair-name-input"
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder={`Opcional (${previewAutoName})`}
            maxLength={40}
            className="w-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-none px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/60 dark:placeholder:text-dark-on-surface-variant/60 focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
          />
        </div>

        <div className="grid grid-cols-2 gap-gutter-sm">
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="player1-select"
              className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
            >
              Jogador 1
            </label>
            <select
              id="player1-select"
              value={player1Id}
              onChange={(e) => setPlayer1Id(e.target.value)}
              className="w-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-none px-gutter-sm py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
            >
              {activePlayers.map((player) => (
                <option key={player.id} value={player.id}>
                  {player.name} ({formatPlayerType(player.player_type)})
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="player2-select"
              className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
            >
              Jogador 2
            </label>
            <select
              id="player2-select"
              value={player2Id}
              onChange={(e) => setPlayer2Id(e.target.value)}
              className="w-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-none px-gutter-sm py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
            >
              {activePlayers.map((player) => (
                <option key={player.id} value={player.id}>
                  {player.name} ({formatPlayerType(player.player_type)})
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <p className="font-body text-body-sm text-light-secondary dark:text-dark-error bg-light-error-container/60 dark:bg-dark-error-container/50 rounded-lg px-gutter-md py-gutter-sm">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={saving || activePlayers.length < 2}
          className="w-full min-h-12 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-lg disabled:opacity-50 active:scale-95 transition-transform duration-state-change"
        >
          {saving ? 'Salvando...' : 'Salvar e colocar na mesa'}
        </button>
      </form>
    </div>
  );
}
