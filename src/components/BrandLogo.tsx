export function BrandEmblem({
  size = 36,
  logoUrl,
  alt = 'Site logo',
}: {
  size?: number;
  logoUrl?: string;
  alt?: string;
}) {
  const validLogo =
    logoUrl &&
    (logoUrl.startsWith('http://') ||
      logoUrl.startsWith('https://') ||
      logoUrl.startsWith('data:image/') ||
      logoUrl.startsWith('/src/assets/'));

  if (validLogo && logoUrl) {
    return (
      <img
        src={logoUrl.startsWith('/src/assets/') ? `.${logoUrl}` : logoUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        style={{ width: size, height: size }}
        className="rounded-full object-cover shadow-sm shrink-0 border border-red-500/30"
      />
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-label="ADMIN CHEATS emblem"
      className="shrink-0 drop-shadow-sm"
    >
      <defs>
        <radialGradient id="ac-emblem-bg" cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#3c0711" />
          <stop offset="68%" stopColor="#140407" />
          <stop offset="100%" stopColor="#070204" />
        </radialGradient>
        <linearGradient id="ac-emblem-red" x1="0" y1="0" x2="64" y2="64">
          <stop offset="0%" stopColor="#ff3b54" />
          <stop offset="100%" stopColor="#b9091b" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="url(#ac-emblem-bg)" stroke="#e11d2e" strokeWidth="2" />
      <path d="M21 21L24.5 13L32 18.5L39.5 13L43 21H21Z" fill="url(#ac-emblem-red)" />
      <path
        d="M19 24H45L43 39C42 44.5 37.5 49 32 51.5C26.5 49 22 44.5 21 39L19 24Z"
        stroke="url(#ac-emblem-red)"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path d="M26 41L32 28L38 41" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M28 36.5H36" stroke="#ff3b54" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function BrandLockup({ siteName = 'ADMIN CHEATS', logoUrl }: { siteName?: string; logoUrl?: string }) {
  const parts = siteName.trim().split(' ');
  const first = parts.slice(0, -1).join(' ') || siteName;
  const last = parts.length > 1 ? parts[parts.length - 1] : '';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <BrandEmblem size={34} logoUrl={logoUrl} alt={siteName} />
      <span className="font-display text-lg font-extrabold tracking-tight leading-none text-slate-900 dark:text-white">
        {last ? (
          <>
            {first} <span className="text-[#e11d2e]">{last}</span>
          </>
        ) : (
          siteName
        )}
      </span>
    </span>
  );
}
