import type { TabId } from '../domain/types';
import { Icon } from './Icon';

interface BottomNavProps {
  activeTab: TabId;
  onChangeTab: (tab: TabId) => void;
  isAuthenticated: boolean;
  activeCapotesCount?: number;
}

const ALL_NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  icon: string;
  requiresAuth?: boolean;
}> = [
  { id: 'partida', label: 'Partida', icon: 'scoreboard', requiresAuth: true },
  { id: 'rankings', label: 'Rankings', icon: 'leaderboard' },
  { id: 'historico', label: 'Capotes', icon: 'local_fire_department' },
  { id: 'ajustes', label: 'Ajustes', icon: 'tune' },
];

export function BottomNav({
  activeTab,
  onChangeTab,
  isAuthenticated,
  activeCapotesCount = 0,
}: BottomNavProps) {
  const items = ALL_NAV_ITEMS.filter(
    (item) => !item.requiresAuth || isAuthenticated,
  );

  return (
    <nav
      aria-label="Navegação principal"
      className={`grid ${
        items.length === 4 ? 'grid-cols-4' : 'grid-cols-3'
      } gap-gutter-xs bg-light-surface-container-low dark:bg-dark-surface-container-low rounded-full p-gutter-xs`}
    >
      {items.map((item) => {
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChangeTab(item.id)}
            aria-current={isActive ? 'page' : undefined}
            className={`relative flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-gutter-xs py-gutter-xs px-gutter-xs rounded-full transition-colors duration-state-change ease-state-change ${
              isActive
                ? 'bg-light-surface-container-lowest text-light-primary dark:bg-dark-surface-container-highest dark:text-dark-primary'
                : 'text-light-on-surface-variant hover:text-light-on-surface dark:text-dark-on-surface-variant dark:hover:text-dark-on-surface'
            }`}
          >
            <Icon name={item.icon} filled={isActive} className="text-title-md" />
            <span className="font-label text-label-sm sm:text-label-md">
              {item.label}
            </span>
            {item.id === 'historico' && activeCapotesCount > 0 && !isActive && (
              <span
                aria-label={`${activeCapotesCount} capotes ativos`}
                className="absolute top-1 right-2 w-2 h-2 rounded-full bg-light-secondary dark:bg-dark-secondary"
              />
            )}
          </button>
        );
      })}
    </nav>
  );
}
