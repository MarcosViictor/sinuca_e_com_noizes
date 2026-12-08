import { daysUntilExpiration } from '../domain/scoring';
import { Icon } from './Icon';

interface CapoteBadgeProps {
  count: number;
  nearestExpiresAt?: string | null;
  showExpiration?: boolean;
}

export function CapoteBadge({
  count,
  nearestExpiresAt,
  showExpiration = false,
}: CapoteBadgeProps) {
  if (count <= 0) return null;

  const days =
    showExpiration && nearestExpiresAt
      ? daysUntilExpiration(nearestExpiresAt)
      : null;

  return (
    <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-error-container text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container w-fit shrink-0">
      <Icon name="local_fire_department" filled className="text-label-md" />
      <span className="font-label text-label-md">
        {count === 1 ? '1 capote ativo' : `${count} capotes ativos`}
        {days !== null ? ` • ${days}d` : ''}
      </span>
    </span>
  );
}
