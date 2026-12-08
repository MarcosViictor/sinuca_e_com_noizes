import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from 'react';
import type { Player, PlayerType } from '../domain/types';
import { Icon } from './Icon';
import { PlayerAvatar } from './PlayerAvatar';

interface NewPlayerModalProps {
  open: boolean;
  editingPlayer?: Player | null;
  onClose: () => void;
  onSave: (params: {
    id?: string;
    name: string;
    playerType: PlayerType;
    nickname?: string;
    avatarFile?: File | null;
    removeAvatar?: boolean;
  }) => Promise<void>;
}

export function NewPlayerModal({
  open,
  editingPlayer = null,
  onClose,
  onSave,
}: NewPlayerModalProps) {
  const [name, setName] = useState('');
  const [nickname, setNickname] = useState('');
  const [playerType, setPlayerType] = useState<PlayerType>('fixo');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(editingPlayer?.name ?? '');
    setNickname(editingPlayer?.nickname ?? '');
    setPlayerType(editingPlayer?.player_type ?? 'fixo');
    setAvatarFile(null);
    setRemoveAvatar(false);
    setPreviewUrl(editingPlayer?.avatar_url ?? null);
    setError(null);
  }, [open, editingPlayer]);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  if (!open) return null;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Escolha uma foto válida (JPG, PNG ou WebP).');
      return;
    }
    setError(null);
    setAvatarFile(file);
    setRemoveAvatar(false);
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
  };

  const handleClearPhoto = () => {
    setAvatarFile(null);
    setPreviewUrl(null);
    setRemoveAvatar(true);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Digite o nome do jogador.');
      return;
    }
    try {
      setSaving(true);
      await onSave({
        id: editingPlayer?.id,
        name: name.trim(),
        playerType,
        nickname: nickname.trim() || undefined,
        avatarFile,
        removeAvatar,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar jogador.');
    } finally {
      setSaving(false);
    }
  };

  const isEditing = Boolean(editingPlayer);

  return (
    <div
      className="fixed inset-0 z-50 bg-light-on-surface/50 dark:bg-black/70 flex items-end justify-center p-gutter-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-player-modal-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-light-surface dark:bg-dark-surface-container rounded-xl p-gutter-lg flex flex-col gap-gutter-md shadow-xl"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2
            id="new-player-modal-title"
            className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
          >
            {isEditing ? 'Editar jogador' : 'Novo jogador'}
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

        {/* Foto do jogador */}
        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="relative group shrink-0"
            aria-label="Escolher foto do jogador"
          >
            <PlayerAvatar
              name={name || editingPlayer?.name || '?'}
              avatarUrl={previewUrl}
              size="xl"
            />
            <span className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary flex items-center justify-center shadow">
              <Icon name="photo_camera" className="text-body-md" />
            </span>
          </button>

          <div className="flex flex-col gap-gutter-xs">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded-full bg-light-surface-variant text-light-primary dark:bg-dark-surface-variant dark:text-dark-primary font-label text-label-md w-fit"
            >
              <Icon name="upload" className="text-label-md" />
              <span>{previewUrl ? 'Trocar foto' : 'Adicionar foto'}</span>
            </button>
            {previewUrl && (
              <button
                type="button"
                onClick={handleClearPhoto}
                className="font-label text-label-sm text-light-secondary dark:text-dark-secondary text-left px-1"
              >
                Remover foto
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="player-name-input"
            className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
          >
            Nome
          </label>
          <input
            id="player-name-input"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: Marquinhos"
            maxLength={32}
            className="w-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-none px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
          />
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="player-nick-input"
            className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
          >
            Apelido (opcional)
          </label>
          <input
            id="player-nick-input"
            type="text"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Ex: Mão de Alface"
            maxLength={36}
            className="w-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-none px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
          />
        </div>

        <div className="grid grid-cols-2 gap-gutter-sm">
          {(['fixo', 'convidado'] as const).map((type) => {
            const selected = playerType === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => setPlayerType(type)}
                className={`py-gutter-sm px-gutter-md rounded-full font-label text-label-md transition-colors duration-state-change ${
                  selected
                    ? 'bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary'
                    : 'bg-light-surface-container-high text-light-on-surface dark:bg-dark-surface-container-high dark:text-dark-on-surface'
                }`}
              >
                {type === 'fixo' ? 'Fixo' : 'Convidado'}
              </button>
            );
          })}
        </div>

        {error && (
          <p className="font-body text-body-sm text-light-secondary dark:text-dark-error bg-light-error-container/60 dark:bg-dark-error-container/50 rounded-lg px-gutter-md py-gutter-sm">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-12 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-lg disabled:opacity-50 active:scale-95 transition-transform duration-state-change"
        >
          {saving ? 'Salvando...' : isEditing ? 'Salvar alterações' : 'Adicionar jogador'}
        </button>
      </form>
    </div>
  );
}
