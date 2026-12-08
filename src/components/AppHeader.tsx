import type { ReactNode } from 'react';
import { Icon } from './Icon';

interface AppHeaderProps {
  subtitle: string;
  badgeText?: string;
  badgeMono?: boolean;
  isAuthenticated?: boolean;
  onRequestLogin?: () => void;
  children?: ReactNode;
}

export function AppHeader({
  subtitle,
  badgeText,
  badgeMono = false,
  isAuthenticated = false,
  onRequestLogin,
  children,
}: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-20 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-sm px-page-margin pt-gutter-md pb-gutter-sm flex flex-col gap-gutter-sm">
      <div className="flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <div className="w-12 h-12 rounded-full bg-white ring-2 ring-light-primary/25 dark:ring-dark-primary/35 overflow-hidden flex items-center justify-center shrink-0 shadow-sm">
            <img
              src="/logo.jpeg"
              alt="Logo Sinuca é com Noizes"
              className="w-full h-full object-cover scale-110"
            />
          </div>
          <div className="flex flex-col min-w-0">
            <h1 className="font-display text-headline-lg-mobile text-light-on-surface dark:text-dark-on-surface leading-none truncate">
              Sinuca é com Noizes
            </h1>
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {subtitle}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-gutter-xs shrink-0">
          {!isAuthenticated && onRequestLogin ? (
            <button
              type="button"
              onClick={onRequestLogin}
              className="inline-flex items-center gap-1 min-h-9 px-gutter-sm py-gutter-xs rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-md hover:bg-light-primary-container active:scale-95 transition-all duration-state-change"
            >
              <Icon name="login" className="text-label-md" />
              <span>Entrar</span>
            </button>
          ) : (
            badgeText && (
              <span
                className={`${
                  badgeMono
                    ? 'font-mono text-mono-md tabular-nums'
                    : 'font-label text-label-md'
                } text-light-primary bg-light-surface-variant dark:text-dark-primary dark:bg-dark-surface-variant px-gutter-sm py-gutter-xs rounded-full shrink-0`}
              >
                {badgeText}
              </span>
            )
          )}
        </div>
      </div>
      {children}
    </header>
  );
}
