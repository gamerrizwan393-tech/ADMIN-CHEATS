import { useEffect, useState } from 'react';
import { Bot, Cpu, Shield, Smartphone, Sparkles, Terminal, Zap } from 'lucide-react';
import type { Product } from '../types';

function categoryVisual(category: string) {
  switch (category) {
    case 'ROOT':
      return { bg: 'from-slate-950 via-red-950 to-slate-900', accent: 'text-red-400', glow: 'bg-red-500/25', Icon: Cpu };
    case 'iOS':
      return { bg: 'from-slate-950 via-sky-950 to-indigo-950', accent: 'text-sky-300', glow: 'bg-sky-400/25', Icon: Smartphone };
    case 'PC':
      return { bg: 'from-slate-950 via-blue-950 to-slate-900', accent: 'text-cyan-300', glow: 'bg-cyan-400/25', Icon: Terminal };
    case 'FF Guild Bot':
      return { bg: 'from-slate-950 via-purple-950 to-amber-950/60', accent: 'text-amber-300', glow: 'bg-amber-400/25', Icon: Bot };
    case 'Gaming Tools':
      return { bg: 'from-slate-950 via-rose-950 to-indigo-950', accent: 'text-rose-300', glow: 'bg-rose-500/25', Icon: Zap };
    case 'Digital Products':
      return { bg: 'from-slate-950 via-violet-950 to-slate-900', accent: 'text-violet-300', glow: 'bg-violet-500/25', Icon: Sparkles };
    default:
      return { bg: 'from-slate-950 via-indigo-950 to-slate-900', accent: 'text-indigo-300', glow: 'bg-indigo-500/25', Icon: Shield };
  }
}

export function ProductArtwork({
  product,
  className = '',
  rounded = 'rounded-2xl',
}: {
  product: Pick<Product, 'name' | 'category' | 'imageUrl' | 'imageStyle'>;
  className?: string;
  rounded?: string;
}) {
  const [imgError, setImgError] = useState(false);
  useEffect(() => {
    setImgError(false);
  }, [product.imageUrl]);
  const { bg, accent, glow, Icon } = categoryVisual(product.category);

  const initials = product.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  if (product.imageUrl && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-slate-950 ${rounded} ${className}`}>
        <img
          src={product.imageUrl.startsWith('/src/assets/') ? `.${product.imageUrl}` : product.imageUrl}
          alt={product.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${bg} flex flex-col items-center justify-center p-3 text-center select-none ${rounded} ${className}`}
    >
      <div className={`pointer-events-none absolute -top-6 -right-6 h-20 w-20 rounded-full blur-2xl ${glow}`} />
      <div className={`pointer-events-none absolute -bottom-6 -left-6 h-20 w-20 rounded-full blur-2xl ${glow}`} />
      <div className="relative flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-white/10 backdrop-blur-sm shadow-lg">
        <Icon className={`h-6 w-6 ${accent}`} />
      </div>
      <span className="relative mt-2.5 font-display text-xs font-extrabold tracking-wider text-white/95 line-clamp-1">
        {product.name}
      </span>
      <span className={`relative mt-0.5 text-[10px] font-semibold uppercase tracking-widest ${accent}/90`}>
        {initials} · {product.category}
      </span>
    </div>
  );
}
