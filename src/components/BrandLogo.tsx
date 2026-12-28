import { DEFAULT_LOGO_URL } from '../assets/seedData';

function resolveLogoSrc(logoUrl?: string): string {
  const trimmed = (logoUrl || '').trim();
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('./')
  ) {
    return trimmed;
  }
  if (trimmed.startsWith('/src/assets/')) {
    return `.${trimmed}`;
  }
  if (trimmed.startsWith('/assets/')) {
    return `.${trimmed}`;
  }
  return DEFAULT_LOGO_URL;
}

export function BrandEmblem({
  size = 36,
  logoUrl,
  alt = 'ADMIN CHEATS',
}: {
  size?: number;
  logoUrl?: string;
  alt?: string;
}) {
  const src = resolveLogoSrc(logoUrl);
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      style={{ width: size, height: size }}
      className="rounded-full object-cover shadow-sm shrink-0 bg-black border border-slate-300/60 dark:border-white/20"
    />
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
