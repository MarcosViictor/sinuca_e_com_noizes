import { type FormEvent, useEffect, useState } from 'react';
import { Icon } from './Icon';

interface MesarioLoginModalProps {
  open: boolean;
  onClose: () => void;
  onLogin: (email: string, password: string) => Promise<void>;
}

export function MesarioLoginModal({
  open,
  onClose,
  onLogin,
}: MesarioLoginModalProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setPassword('');
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Preencha e-mail e senha.');
      return;
    }
    try {
      setLoading(true);
      await onLogin(email.trim(), password);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao entrar.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-light-on-surface/50 dark:bg-black/70 flex items-end justify-center p-gutter-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-light-surface dark:bg-dark-surface-container rounded-xl p-gutter-lg flex flex-col gap-gutter-md shadow-xl"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <div className="w-11 h-11 rounded-full bg-white ring-2 ring-light-primary/20 overflow-hidden shrink-0">
              <img
                src="/logo.jpeg"
                alt="Sinuca é com Noizes"
                className="w-full h-full object-cover scale-110"
              />
            </div>
            <h2
              id="login-modal-title"
              className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
            >
              Login do Mesário
            </h2>
          </div>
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
            htmlFor="mesario-email"
            className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
          >
            E-mail
          </label>
          <input
            id="mesario-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="seu@email.com"
            autoComplete="email"
            className="w-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-none px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
          />
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="mesario-password"
            className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
          >
            Senha
          </label>
          <input
            id="mesario-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            autoComplete="current-password"
            className="w-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-none px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
          />
        </div>

        {error && (
          <p className="font-body text-body-sm text-light-secondary dark:text-dark-error bg-light-error-container/60 dark:bg-dark-error-container/50 rounded-lg px-gutter-md py-gutter-sm">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full min-h-12 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-lg disabled:opacity-50 active:scale-95 transition-transform duration-state-change"
        >
          {loading ? 'Entrando...' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
