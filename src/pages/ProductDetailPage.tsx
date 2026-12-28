import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Clock, ShieldCheck } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ContactChannelModal, getContactChannels } from '../components/ContactChannels';
import { ProductArtwork } from '../components/ProductArtwork';
import { useAuth } from '../hooks/useAuth';
import { useMarketplace } from '../hooks/useMarketplace';
import { applyDiscount, effectiveExtraDiscount, formatMoney } from '../utils/currency';

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { products, settings } = useMarketplace();

  const userPct = Number(profile?.discountPercent) || 0;
  const globalPct = Number(settings.globalDiscountPercent) || 0;
  const extraDiscount = effectiveExtraDiscount(userPct, globalPct);
  const isVipDiscount = userPct >= globalPct && userPct > 0;

  const product = useMemo(() => products.find((p) => p.id === id), [products, id]);
  const [showContact, setShowContact] = useState(false);
  const [rippling, setRippling] = useState(false);
  const rippleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rippleTimerRef.current !== null) {
        window.clearTimeout(rippleTimerRef.current);
      }
    };
  }, []);

  const handleBuyClick = () => {
    setRippling(false);
    window.requestAnimationFrame(() => {
      setRippling(true);
      if (rippleTimerRef.current !== null) {
        window.clearTimeout(rippleTimerRef.current);
      }
      rippleTimerRef.current = window.setTimeout(() => {
        setRippling(false);
      }, 560);
    });
    setShowContact(true);
  };

  const channels = useMemo(() => getContactChannels(settings), [settings]);

  if (!product) {
    return (
      <div className="ac-card rounded-3xl p-8 text-center">
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">Product not found</h1>
        <p className="mt-2 text-sm text-slate-500">This item may have been removed or renamed.</p>
        <Link to="/" className="mt-4 inline-flex h-10 items-center rounded-xl ac-btn-gradient px-5 text-sm font-bold text-white">
          Back to Marketplace
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 animate-ac-fade">
      {/* Top Back Bar */}
      <div className="flex items-center gap-3 py-1">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-slate-200/70 dark:hover:bg-slate-800 transition text-slate-700 dark:text-slate-200"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-tight text-slate-900 dark:text-white truncate">
          {product.name}
        </h1>
      </div>

      {/* Product Summary Card */}
      <div className="ac-card flex items-center gap-4 rounded-2xl p-3.5 sm:p-4">
        <ProductArtwork
          product={product}
          rounded="rounded-2xl"
          className="h-20 w-20 sm:h-24 sm:w-24 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
            {product.name} <span className="font-semibold text-slate-500 dark:text-slate-400">({product.availability})</span>
          </h2>
          <p className="mt-0.5 text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
            {product.category} · Digital License
          </p>
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{product.deliveryInfo}</span>
          </p>
        </div>
      </div>

      {/* Description Card */}
      <div className="ac-card rounded-2xl px-4 py-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        {product.description}
      </div>

      {/* Read-Only Price List Card */}
      <div className="ac-card rounded-3xl p-4 sm:p-6">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
            Price List
          </h2>
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {product.currency === 'BDT' ? 'BDT (৳)' : 'USD ($)'}
          </span>
        </div>

        {extraDiscount > 0 && (
          <div className="mb-3.5 rounded-2xl border border-red-200 dark:border-red-500/30 bg-red-50/90 dark:bg-red-500/10 px-3.5 py-2 text-xs font-bold text-[#b9091b] dark:text-red-200">
            {isVipDiscount
              ? `Your VIP ${extraDiscount}% OFF discount is applied automatically!`
              : `Storewide ${extraDiscount}% OFF discount is applied automatically!`}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
          {product.packages.map((pkg) => {
            const basePrice = pkg.discountedPrice;
            const finalPrice = extraDiscount > 0 ? applyDiscount(basePrice, extraDiscount) : basePrice;
            const strikePrice = extraDiscount > 0 ? basePrice : pkg.originalPrice;
            const displayPct = extraDiscount > 0 ? extraDiscount : pkg.discountPercent;
            return (
              <div
                key={pkg.id}
                className="relative flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0f172a]/70 p-3 sm:p-4 text-left min-h-[90px]"
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  <span className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-tight text-slate-900 dark:text-white truncate">
                    {pkg.label}
                  </span>
                  {displayPct > 0 && (
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${
                      extraDiscount > 0
                        ? 'bg-red-100 text-[#b9091b] dark:bg-red-500/20 dark:text-red-200'
                        : 'bg-[#ffe9a8] text-[#7a4a00]'
                    }`}>
                      {isVipDiscount && extraDiscount > 0 ? `VIP ${displayPct}%` : `${displayPct}% OFF`}
                    </span>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-baseline justify-end gap-x-1.5 gap-y-0.5 tabular-nums">
                  {strikePrice > finalPrice && (
                    <span className="text-xs sm:text-sm font-semibold text-emerald-700/75 dark:text-emerald-400/70 line-through decoration-red-500/80">
                      {formatMoney(strikePrice, product.currency)}
                    </span>
                  )}
                  <span className="font-display text-base sm:text-xl font-extrabold text-blue-700 dark:text-blue-400">
                    {formatMoney(finalPrice, product.currency)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Futuristic Neon Glassmorphism BUY NOW Button */}
        <div className="mt-7 flex justify-center">
          <button
            type="button"
            disabled={product.availability === 'Out of Stock'}
            onClick={handleBuyClick}
            className={`ac-btn-buy-gloss h-14 w-full max-w-[260px] rounded-2xl font-display text-lg sm:text-xl font-extrabold uppercase tracking-[0.12em] text-white disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
              rippling ? 'is-rippling' : ''
            }`}
          >
            <span className="relative z-10">
              {product.availability === 'Out of Stock' ? 'OUT OF STOCK' : 'BUY NOW'}
            </span>
          </button>
        </div>

        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500 dark:text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
          Order directly via WhatsApp, Telegram, or Discord
        </p>
      </div>

      {/* Contact-to-Buy Popup Modal */}
      <ContactChannelModal
        open={showContact}
        onClose={() => setShowContact(false)}
        title={`Order ${product.name}`}
        subtitle="Choose where you want to place your order:"
        channels={channels}
      />
    </div>
  );
}
