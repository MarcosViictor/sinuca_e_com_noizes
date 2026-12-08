interface PlayerAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  tone?: 'default' | 'leader' | 'capote';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<PlayerAvatarProps['size']>, string> = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-label-sm',
  md: 'w-11 h-11 text-label-lg',
  lg: 'w-14 h-14 text-title-md',
  xl: 'w-20 h-20 text-headline-md',
};

const TONE_CLASSES: Record<NonNullable<PlayerAvatarProps['tone']>, string> = {
  default:
    'bg-light-surface-variant text-light-primary dark:bg-dark-surface-variant dark:text-dark-primary ring-1 ring-light-outline-variant/40 dark:ring-dark-outline-variant/50',
  leader:
    'bg-light-primary text-light-on-primary ring-2 ring-light-on-primary/80 shadow-sm',
  capote:
    'bg-light-error-container text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container ring-2 ring-light-secondary dark:ring-dark-secondary',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function PlayerAvatar({
  name,
  avatarUrl,
  size = 'md',
  tone = 'default',
  className = '',
}: PlayerAvatarProps) {
  return (
    <div
      className={`rounded-full overflow-hidden flex items-center justify-center shrink-0 font-display select-none ${SIZE_CLASSES[size]} ${TONE_CLASSES[tone]} ${className}`}
    >
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={name}
          loading="lazy"
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );
}
