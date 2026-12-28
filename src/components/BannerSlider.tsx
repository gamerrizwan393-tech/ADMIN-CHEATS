import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useMarketplace } from '../hooks/useMarketplace';
import type { Banner } from '../types';
import { BrandEmblem } from './BrandLogo';

const AUTO_SLIDE_MS = 5000;

function resolveBannerSrc(url: string): string {
  return url.startsWith('/src/assets/') ? `.${url}` : url;
}

export function BannerSlider({ banners }: { banners: Banner[] }) {
  const { settings } = useMarketplace();
  const activeBanners = banners
    .filter((b) => b.active && b.imageUrl?.trim())
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const [index, setIndex] = useState(0);

  const safeIndex = activeBanners.length > 0 ? index % activeBanners.length : 0;

  useEffect(() => {
    if (activeBanners.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % activeBanners.length);
    }, AUTO_SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [activeBanners.length, safeIndex]);

  if (activeBanners.length === 0) return null;

  const prev = () => setIndex((safeIndex - 1 + activeBanners.length) % activeBanners.length);
  const next = () => setIndex((safeIndex + 1) % activeBanners.length);

  return (
    <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl ac-card shadow-sm">
      <div className="relative aspect-[720/300] w-full overflow-hidden bg-black">
        {activeBanners.map((banner, i) => {
          const isCurrent = i === safeIndex;
          const hasOverlayContent = Boolean(banner.subtitle?.trim() || banner.ctaText?.trim());
          const imgSrc = resolveBannerSrc(banner.imageUrl);
          const imageEl = (
            <img
              src={imgSrc}
              alt={banner.title || `Banner ${i + 1}`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          );

          return (
            <div
              key={banner.id}
              aria-hidden={!isCurrent}
              className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                isCurrent ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
              }`}
            >
              {!hasOverlayContent && banner.ctaLink?.trim() ? (
                banner.ctaLink.startsWith('http') ? (
                  <a
                    href={banner.ctaLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block h-full w-full"
                  >
                    {imageEl}
                  </a>
                ) : banner.ctaLink.startsWith('/#') ? (
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = banner.ctaLink?.slice(2) || '';
                      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="block h-full w-full cursor-pointer"
                  >
                    {imageEl}
                  </button>
                ) : (
                  <Link to={banner.ctaLink} className="block h-full w-full">
                    {imageEl}
                  </Link>
                )
              ) : (
                imageEl
              )}

              {hasOverlayContent && (
                <>
                  <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-black/10" />
                  <div className="absolute inset-0 flex items-center px-4 sm:px-9 lg:px-12">
                    <div className="max-w-lg text-white">
                      <div className="inline-flex items-center gap-2 sm:gap-2.5">
                        <BrandEmblem size={36} logoUrl={settings.logoUrl} alt={settings.siteName} />
                        <span className="font-display text-lg sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-none text-white drop-shadow">
                          {banner.title === 'ADMIN CHEATS' ? (
                            <>
                              ADMIN <span className="text-[#ff3b4f]">CHEATS</span>
                            </>
                          ) : (
                            banner.title
                          )}
                        </span>
                      </div>
                      {banner.subtitle && (
                        <p className="mt-1.5 sm:mt-2.5 text-[11px] sm:text-sm md:text-base text-slate-200 leading-snug sm:leading-relaxed max-w-md line-clamp-2">
                          {banner.subtitle}
                        </p>
                      )}
                      {banner.ctaText && (
                        <div className="mt-2 sm:mt-4">
                          {banner.ctaLink?.startsWith('/#') ? (
                            <button
                              type="button"
                              onClick={() => {
                                const targetId = banner.ctaLink?.slice(2) || '';
                                document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
                              }}
                              className="inline-flex h-7 sm:h-9 items-center justify-center rounded-lg sm:rounded-xl bg-[#e11d2e] px-3 sm:px-4 text-[11px] sm:text-xs font-bold text-white shadow-lg shadow-red-600/30 hover:bg-red-600 transition whitespace-nowrap"
                            >
                              {banner.ctaText}
                            </button>
                          ) : banner.ctaLink?.startsWith('http') ? (
                            <a
                              href={banner.ctaLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-7 sm:h-9 items-center justify-center rounded-lg sm:rounded-xl bg-[#e11d2e] px-3 sm:px-4 text-[11px] sm:text-xs font-bold text-white shadow-lg shadow-red-600/30 hover:bg-red-600 transition whitespace-nowrap"
                            >
                              {banner.ctaText}
                            </a>
                          ) : (
                            <Link
                              to={banner.ctaLink || '/'}
                              className="inline-flex h-7 sm:h-9 items-center justify-center rounded-lg sm:rounded-xl bg-[#e11d2e] px-3 sm:px-4 text-[11px] sm:text-xs font-bold text-white shadow-lg shadow-red-600/30 hover:bg-red-600 transition whitespace-nowrap"
                            >
                              {banner.ctaText}
                            </Link>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          );
        })}

        {activeBanners.length > 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              aria-label="Previous banner"
              className="absolute left-2 sm:left-3.5 top-1/2 z-20 -translate-y-1/2 flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/65 transition"
            >
              <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next banner"
              className="absolute right-2 sm:right-3.5 top-1/2 z-20 -translate-y-1/2 flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/65 transition"
            >
              <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>

            <div className="absolute bottom-2 left-1/2 z-20 -translate-x-1/2 flex items-center gap-1.5">
              {activeBanners.map((b, i) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={`Slide ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    i === safeIndex ? 'w-6 bg-white' : 'w-1.5 bg-white/50 hover:bg-white/75'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
