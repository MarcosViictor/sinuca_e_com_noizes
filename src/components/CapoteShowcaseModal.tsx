import { useState } from 'react';
import { shareOrDownloadCapoteCard } from '../services/capoteShareService';
import { CapotePortrait } from './CapotePortrait';
import { Icon } from './Icon';

export interface CapoteShowcaseTarget {
  name: string;
  avatarUrl?: string | null;
  capoteCount: number;
  daysRemaining?: number;
}

interface CapoteShowcaseModalProps {
  target: CapoteShowcaseTarget | null;
  onClose: () => void;
}

export function CapoteShowcaseModal({
  target,
  onClose,
}: CapoteShowcaseModalProps) {
  const [sharing, setSharing] = useState(false);

  if (!target) return null;

  const handleShare = async () => {
    try {
      setSharing(true);
      await shareOrDownloadCapoteCard(target);
    } catch {
      // Usuário cancelou compartilhamento nativo
    } finally {
      setSharing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-gutter-md"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xs bg-light-surface dark:bg-dark-surface-container rounded-xl p-gutter-md flex flex-col gap-gutter-md shadow-2xl"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="font-headline text-headline-md text-light-secondary dark:text-dark-secondary">
            Mural do Capote
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-9 h-9 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface flex items-center justify-center"
          >
            <Icon name="close" />
          </button>
        </div>

        <CapotePortrait
          name={target.name}
          avatarUrl={target.avatarUrl}
          capoteCount={target.capoteCount}
          daysRemaining={target.daysRemaining}
        />

        <button
          type="button"
          disabled={sharing}
          onClick={() => void handleShare()}
          className="w-full min-h-11 rounded-full bg-light-secondary text-light-on-secondary dark:bg-dark-secondary-container dark:text-dark-on-secondary-container font-label text-label-lg inline-flex items-center justify-center gap-gutter-xs active:scale-95 transition-transform disabled:opacity-50"
        >
          <Icon name="share" className="text-title-md" />
          <span>{sharing ? 'Gerando...' : 'Compartilhar / Baixar'}</span>
        </button>
      </div>
    </div>
  );
}
