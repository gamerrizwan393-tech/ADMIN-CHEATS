import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Banner } from '../types';
import { BrandEmblem } from './BrandLogo';

export function BannerSlider({ banners }: { banners: Banner[] }) {
  const activeBanners = banners.filter((b) => b.active).sort((a, b) => a.sortOrder - b.sortOrder);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (activeBanners.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % activeBanners.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [activeBanners.length]);

  if (activeBanners.length === 0) return null;

  const safeIndex = index % activeBanners.length;
  const current = activeBanners[safeIndex];

  const prev = () => setIndex((safeIndex - 1 + activeBanners.length) % activeBanners.length);
  const next = () => setIndex((safeIndex + 1) % activeBanners.length);

  return (
    <div className="relative overflow-hidden rounded-3xl ac-card shadow-sm">
      <div className="relative aspect-[16/8.2] sm:aspect-[16/6.2] lg:aspect-[16/5] w-full overflow-hidden bg-slate-950">
        <img
          src={current.imageUrl.startsWith('/src/assets/') ? `.${current.imageUrl}` : current.imageUrl}
          alt={current.title}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover transition-opacity duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-black/15" />

        <div className="absolute inset-0 flex items-center px-5 sm:px-9 lg:px-12">
          <div className="max-w-lg text-white">
            <div className="inline-flex items-center gap-2.5">
              <BrandEmblem size={42} />
              <span className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight leading-none text-white drop-shadow">
                {current.title === 'ADMIN CHEATS' ? (
                  <>
                    ADMIN <span className="text-[#ff3b4f]">CHEATS</span>
                  </>
                ) : (
                  current.title
                )}
              </span>
            </div>
            {current.subtitle && (
              <p className="mt-2 sm:mt-3 text-xs sm:text-sm md:text-base text-slate-200 leading-relaxed max-w-md line-clamp-2">
                {current.subtitle}
              </p>
            )}
            {current.ctaText && (
              <div className="mt-3 sm:mt-5">
                {current.ctaLink?.startsWith('/#') ? (
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = current.ctaLink?.slice(2) || '';
                      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="inline-flex h-9 sm:h-10 items-center justify-center rounded-xl bg-[#e11d2e] px-4 sm:px-5 text-xs sm:text-sm font-bold text-white shadow-lg shadow-red-600/30 hover:bg-red-600 transition whitespace-nowrap"
                  >
                    {current.ctaText}
                  </button>
                ) : (
                  <Link
                    to={current.ctaLink || '/'}
                    className="inline-flex h-9 sm:h-10 items-center justify-center rounded-xl bg-[#e11d2e] px-4 sm:px-5 text-xs sm:text-sm font-bold text-white shadow-lg shadow-red-600/30 hover:bg-red-600 transition whitespace-nowrap"
                  >
                    {current.ctaText}
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>

        {activeBanners.length > 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              aria-label="Previous banner"
              className="absolute left-2.5 sm:left-4 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/65 transition"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next banner"
              className="absolute right-2.5 sm:right-4 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/65 transition"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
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
