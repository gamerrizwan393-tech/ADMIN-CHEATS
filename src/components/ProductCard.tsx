import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Product } from '../types';
import { formatMoney } from '../utils/currency';
import { ProductArtwork } from './ProductArtwork';

function badgeStyle(tone?: Product['badgeTone']) {
  switch (tone) {
    case 'purple':
      return 'bg-gradient-to-r from-violet-600 to-purple-500 text-white shadow-sm';
    case 'red':
      return 'bg-gradient-to-r from-red-600 to-rose-500 text-white shadow-sm';
    case 'blue':
      return 'bg-gradient-to-r from-blue-600 to-indigo-500 text-white shadow-sm';
    default:
      return 'bg-[#ffe9a8] text-[#7a4a00] border border-[#f5d06d] shadow-sm';
  }
}

export function ProductCard({ product }: { product: Product }) {
  const isWide = product.imageStyle === 'wide';
  const badgeText = product.badgeLabel || (product.discountPercent > 0 ? `${product.discountPercent}% OFF` : '');
  const lowestPrice =
    product.packages.length > 0
      ? Math.min(...product.packages.map((p) => p.discountedPrice))
      : 0;

  return (
    <Link
      to={`/product/${product.id}`}
      className="group ac-card flex flex-col overflow-hidden rounded-[22px] p-2.5 sm:p-3 transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
    >
      <div className="relative w-full">
        <ProductArtwork
          product={product}
          rounded="rounded-2xl"
          className={isWide ? 'aspect-[16/10] w-full' : 'aspect-square w-full'}
        />
        {badgeText && (
          <span
            className={`absolute left-2 top-2 rounded-full px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold tracking-wide leading-tight ${badgeStyle(product.badgeTone)}`}
          >
            {badgeText}
          </span>
        )}
      </div>

      <div className="mt-2.5 flex flex-1 flex-col items-center text-center px-1">
        <h3 className="font-display text-[13px] sm:text-sm font-extrabold uppercase tracking-tight text-slate-900 dark:text-white line-clamp-1">
          {product.name}
        </h3>
        <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
          {product.availability} · From {formatMoney(lowestPrice, product.currency)}
        </p>

        <div className="mt-2.5 w-full">
          <span className="ac-btn-gradient inline-flex h-9 sm:h-10 w-full items-center justify-center gap-1.5 rounded-xl text-xs sm:text-[13px] font-bold text-white whitespace-nowrap">
            Buy Now
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
