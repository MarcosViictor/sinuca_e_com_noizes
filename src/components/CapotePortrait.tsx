interface CapotePortraitProps {
  name: string;
  avatarUrl?: string | null;
  capoteCount?: number;
  daysRemaining?: number;
  compact?: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Monta o rosto do jogador diretamente na abertura do pescoço da imagem
 * /capote-body.jpeg (proporção 2:3, pescoço centralizado em left 46.5%, top 20.5%).
 */
export function CapotePortrait({
  name,
  avatarUrl,
  capoteCount = 1,
  daysRemaining,
  compact = false,
}: CapotePortraitProps) {
  return (
    <div className="relative w-full aspect-[2/3] rounded-lg overflow-hidden bg-light-inverse-surface select-none shadow-md">
      <img
        src="/capote-body.jpeg"
        alt={`Capote de ${name}`}
        className="w-full h-full object-cover"
      />

      {/* Cabeça do jogador encaixada no pescoço do capote */}
      <div
        style={{ left: '46.5%', top: '21%' }}
        className="absolute -translate-x-1/2 -translate-y-1/2 w-[35%] aspect-square rounded-full overflow-hidden ring-2 ring-black/60 shadow-lg bg-light-surface-variant flex items-center justify-center"
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={name}
            className="w-full h-full object-cover"
          />
        ) : (
          <span
            className={`font-display text-light-primary ${
              compact ? 'text-title-md' : 'text-headline-lg-mobile'
            }`}
          >
            {getInitials(name)}
          </span>
        )}
      </div>

      {/* Badge de quantidade / dias no topo */}
      <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1">
        <span className="px-2 py-0.5 rounded-full bg-light-secondary/95 text-light-on-secondary font-mono text-[11px] font-bold shadow">
          {capoteCount > 1 ? `${capoteCount}x CAPOTE` : 'CAPOTADO'}
        </span>
        {daysRemaining !== undefined && (
          <span className="px-2 py-0.5 rounded-full bg-black/70 text-white font-mono text-[11px] tabular-nums">
            {daysRemaining}d
          </span>
        )}
      </div>

      {/* Faixa inferior com o nome */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/55 to-transparent pt-6 pb-2.5 px-2.5 flex flex-col">
        <span
          className={`font-display text-white leading-tight truncate ${
            compact ? 'text-title-lg' : 'text-headline-lg-mobile'
          }`}
        >
          {name}
        </span>
        {!compact && (
          <span className="font-mono text-label-md text-light-error-container">
            -7 pts • Sinuca é com Noizes
          </span>
        )}
      </div>
    </div>
  );
}

interface CapoteMiniAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: 'sm' | 'md';
}

/**
 * Miniatura compacta do corpo do capote com o rosto do jogador no pescoço,
 * pensada para exibir direto nas linhas do Ranking.
 */
export function CapoteMiniAvatar({
  name,
  avatarUrl,
  size = 'md',
}: CapoteMiniAvatarProps) {
  const dims = size === 'sm' ? 'w-10 h-14' : 'w-12 h-16';
  return (
    <div
      className={`relative ${dims} rounded-md overflow-hidden shrink-0 ring-2 ring-light-secondary dark:ring-dark-secondary shadow-sm bg-light-inverse-surface select-none`}
    >
      <img
        src="/capote-body.jpeg"
        alt={`Capote de ${name}`}
        loading="lazy"
        className="w-full h-full object-cover"
      />
      <div
        style={{ left: '46.5%', top: '21%' }}
        className="absolute -translate-x-1/2 -translate-y-1/2 w-[46%] aspect-square rounded-full overflow-hidden ring-1 ring-black/70 bg-light-surface-variant flex items-center justify-center shadow"
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={name}
            loading="lazy"
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="font-display text-[9px] text-light-primary leading-none">
            {getInitials(name)}
          </span>
        )}
      </div>
    </div>
  );
}
