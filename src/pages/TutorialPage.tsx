import { useState } from 'react';
import { BookOpen, Play, PlayCircle, X } from 'lucide-react';
import { safeExternalUrl } from '../components/ContactChannels';
import { useMarketplace } from '../hooks/useMarketplace';
import type { Tutorial } from '../types';

function toYouTubeEmbed(rawUrl?: string): string | null {
  const safe = safeExternalUrl(rawUrl, '');
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    if (parsed.hostname.includes('youtube.com')) {
      if (parsed.pathname.startsWith('/embed/')) return safe;
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) return `https://www.youtube.com/embed/${v}`;
    }
    if (parsed.hostname === 'youtu.be') {
      const id = parsed.pathname.replace('/', '').trim();
      if (/^[a-zA-Z0-9_-]{6,20}$/.test(id)) return `https://www.youtube.com/embed/${id}`;
    }
  } catch {
    return null;
  }
  return null;
}

export function TutorialPage() {
  const { tutorials } = useMarketplace();
  const [active, setActive] = useState<Tutorial | null>(null);

  return (
    <div className="space-y-5 animate-ac-fade">
      <div>
        <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
          <PlayCircle className="h-6 w-6 text-[#e11d2e]" />
          Guides & Tutorials
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Step-by-step walkthroughs for ordering and activating your packages.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tutorials.map((tut) => (
          <article key={tut.id} className="ac-card overflow-hidden rounded-3xl flex flex-col">
            <button
              type="button"
              onClick={() => setActive(tut)}
              className="group relative aspect-video w-full overflow-hidden bg-slate-950 text-left"
            >
              {tut.thumbnailUrl ? (
                <img
                  src={tut.thumbnailUrl.startsWith('/src/assets/') ? `.${tut.thumbnailUrl}` : tut.thumbnailUrl}
                  alt={tut.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="h-full w-full bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-950 flex items-center justify-center">
                  <BookOpen className="h-10 w-10 text-blue-300/70" />
                </div>
              )}
              <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#e11d2e] text-white shadow-lg transition-transform group-hover:scale-110">
                  <Play className="h-5 w-5 fill-current ml-0.5" />
                </span>
              </div>
              {tut.duration && (
                <span className="absolute bottom-2 right-2 rounded-lg bg-black/75 px-2 py-0.5 text-[11px] font-bold text-white tabular-nums">
                  {tut.duration}
                </span>
              )}
            </button>

            <div className="flex flex-1 flex-col p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                {tut.category}
              </p>
              <h2 className="mt-1 font-display text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                {tut.title}
              </h2>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 line-clamp-2 flex-1">
                {tut.description}
              </p>
              <button
                type="button"
                onClick={() => setActive(tut)}
                className="mt-3.5 h-9 w-full rounded-xl ac-btn-gradient text-xs font-bold text-white"
              >
                Open Guide
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Tutorial Viewer Modal */}
      {active && (() => {
        const embedUrl = toYouTubeEmbed(active.videoUrl);
        const externalVideoUrl = safeExternalUrl(active.videoUrl, '');
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={() => setActive(null)}
          >
            <div
              className="w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-3xl ac-card p-5 sm:p-6 animate-ac-fade space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    {active.category}
                  </p>
                  <h3 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                    {active.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActive(null)}
                  aria-label="Close tutorial"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {embedUrl ? (
                <div className="aspect-video w-full overflow-hidden rounded-2xl bg-black">
                  <iframe
                    src={embedUrl}
                    title={active.title}
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : externalVideoUrl ? (
                <a
                  href={externalVideoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center justify-center rounded-xl ac-btn-gradient px-4 text-xs font-bold text-white"
                >
                  Watch Tutorial Video
                </a>
              ) : null}

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{active.description}</p>

            <div>
              <h4 className="font-display text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white mb-2.5">
                Step-by-Step Instructions
              </h4>
              <ol className="space-y-2">
                {active.steps.map((step, i) => (
                  <li
                    key={i}
                    className="flex gap-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 p-3 text-sm text-slate-700 dark:text-slate-200"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
        );
      })()}
    </div>
  );
}
