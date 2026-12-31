import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ProductArtwork } from '../components/ProductArtwork';
import { useAuth } from '../hooks/useAuth';
import { useMarketplace } from '../hooks/useMarketplace';
import { normalizeTrxId, roundMoney } from '../services/paymentService';
import type { Order } from '../types';
import { applyDiscount, effectiveExtraDiscount, formatMoney } from '../utils/currency';

type CheckoutMethod = 'Wallet' | 'bKash' | 'Nagad';

function makeCheckoutKey(): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `ord-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { profile } = useAuth();
  const { products, settings, placePaidOrder } = useMarketplace();

  const userPct = Number(profile?.discountPercent) || 0;
  const globalPct = Number(settings.globalDiscountPercent) || 0;
  const extraDiscount = effectiveExtraDiscount(userPct, globalPct);
  const isVipDiscount = userPct >= globalPct && userPct > 0;
  const usdToBdtRate = Math.max(1, Number(settings.usdToBdtRate) || 120);
  const walletBalance = roundMoney(Number(profile?.walletBalance) || 0);

  const product = useMemo(() => products.find((p) => p.id === id), [products, id]);
  const [selectedPkgId, setSelectedPkgId] = useState<string>('');
  const [showCheckout, setShowCheckout] = useState(false);
  const [method, setMethod] = useState<CheckoutMethod>('Wallet');
  const [senderNumber, setSenderNumber] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [orderNote, setOrderNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedNum, setCopiedNum] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => makeCheckoutKey());

  const [rippling, setRippling] = useState(false);
  const rippleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (product && product.packages.length > 0) {
      setSelectedPkgId((prev) =>
        product.packages.some((p) => p.id === prev) ? prev : product.packages[0].id
      );
    }
  }, [product]);

  useEffect(() => {
    return () => {
      if (rippleTimerRef.current !== null) {
        window.clearTimeout(rippleTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!showCheckout) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) setShowCheckout(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showCheckout, submitting]);

  const selectedPkg = useMemo(() => {
    if (!product || product.packages.length === 0) return null;
    return product.packages.find((p) => p.id === selectedPkgId) || product.packages[0];
  }, [product, selectedPkgId]);

  const pricing = useMemo(() => {
    if (!product || !selectedPkg) {
      return { basePrice: 0, finalPrice: 0, strikePrice: 0, displayPct: 0, amountBdt: 0 };
    }
    const basePrice = selectedPkg.discountedPrice;
    const finalPrice = extraDiscount > 0 ? applyDiscount(basePrice, extraDiscount) : basePrice;
    const strikePrice = extraDiscount > 0 ? basePrice : selectedPkg.originalPrice;
    const displayPct = extraDiscount > 0 ? extraDiscount : selectedPkg.discountPercent;
    const amountBdt =
      product.currency === 'BDT'
        ? roundMoney(finalPrice)
        : roundMoney(finalPrice * usdToBdtRate);
    return { basePrice, finalPrice, strikePrice, displayPct, amountBdt };
  }, [product, selectedPkg, extraDiscount, usdToBdtRate]);

  const openCheckout = () => {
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
    setErrorMsg('');
    setPlacedOrder(null);
    setTransactionId('');
    setSenderNumber('');
    setIdempotencyKey(makeCheckoutKey());
    setShowCheckout(true);
  };

  const handleCopyNumber = async (key: string, num: string) => {
    try {
      await navigator.clipboard.writeText(num);
      setCopiedNum(key);
      window.setTimeout(() => setCopiedNum(null), 1600);
    } catch {
      setCopiedNum(null);
    }
  };

  const activeNumber =
    method === 'bKash' ? (settings.bkashNumber || '').trim() : (settings.nagadNumber || '').trim();
  const activeAccountType =
    method === 'bKash'
      ? settings.bkashAccountType || 'Personal (Send Money)'
      : settings.nagadAccountType || 'Personal (Send Money)';
  const normalizedTrx = normalizeTrxId(transactionId);
  const insufficientWallet = method === 'Wallet' && walletBalance < pricing.amountBdt;

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || !selectedPkg || !profile) return;
    setErrorMsg('');

    if (pricing.amountBdt <= 0) {
      setErrorMsg('This package has an invalid price. Please contact support.');
      return;
    }

    if (method === 'Wallet' && walletBalance < pricing.amountBdt) {
      setErrorMsg('Insufficient wallet balance. Please Add Money or choose bKash/Nagad.');
      return;
    }

    if ((method === 'bKash' || method === 'Nagad') && !activeNumber) {
      setErrorMsg(`${method} payment number is not configured yet. Please try another method.`);
      return;
    }

    if ((method === 'bKash' || method === 'Nagad') && normalizedTrx.length < 4) {
      setErrorMsg(`Please enter a valid ${method} Transaction ID (4–40 letters/numbers).`);
      return;
    }

    setSubmitting(true);
    try {
      const { order } = await placePaidOrder({
        product,
        pkg: selectedPkg,
        finalPrice: pricing.finalPrice,
        originalPrice: pricing.strikePrice,
        discountPercent: pricing.displayPct,
        amountBdt: pricing.amountBdt,
        paymentMethod: method,
        transactionId: method === 'Wallet' ? undefined : normalizedTrx,
        senderNumber: method === 'Wallet' ? undefined : senderNumber.trim() || undefined,
        note: orderNote.trim() || undefined,
        idempotencyKey,
      });
      setPlacedOrder(order);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to place order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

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

  const checkoutModal = showCheckout
    ? createPortal(
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4 backdrop-blur-sm"
          onClick={() => {
            if (!submitting) setShowCheckout(false);
          }}
        >
          <div
            className="ac-card w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 animate-ac-fade space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Secure Checkout
                </p>
                <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white truncate">
                  {product.name}
                </h2>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowCheckout(false)}
                aria-label="Close checkout"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!profile ? (
              <div className="space-y-4 py-3 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400">
                  <Wallet className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                    Sign in to complete your order
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Pay easily with your Website Wallet, bKash, or Nagad and track your order in Order History.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <Link
                    to="/login"
                    state={{ from: location.pathname }}
                    className="inline-flex h-11 flex-1 items-center justify-center rounded-xl ac-btn-gradient text-sm font-bold text-white"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    className="inline-flex h-11 flex-1 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Create Account
                  </Link>
                </div>
              </div>
            ) : placedOrder ? (
              <div className="space-y-4 py-2 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                    Order Placed!
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {placedOrder.paymentMethod === 'Wallet'
                      ? 'Paid instantly from your Website Wallet. Delivery will appear in Order History.'
                      : `Your ${placedOrder.paymentMethod} payment is pending admin verification.`}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/70 p-4 text-left text-xs space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Order Code</span>
                    <span className="font-mono font-extrabold text-slate-900 dark:text-white">
                      {placedOrder.orderCode}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Package</span>
                    <span className="font-bold text-slate-900 dark:text-white">{placedOrder.packageLabel}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Payment</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {placedOrder.paymentMethod} ·{' '}
                      <span
                        className={
                          placedOrder.paymentStatus === 'Paid'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }
                      >
                        {placedOrder.paymentStatus}
                      </span>
                    </span>
                  </div>
                  {placedOrder.transactionId && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">TrxID</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {placedOrder.transactionId}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-slate-200 dark:border-slate-800 pt-2">
                    <span className="text-slate-500">Total Paid</span>
                    <span className="font-display text-sm font-extrabold text-blue-700 dark:text-blue-400 tabular-nums">
                      ৳{Number(placedOrder.amountBdt || 0).toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2.5">
                  <Link
                    to="/history"
                    className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl ac-btn-gradient text-xs sm:text-sm font-bold text-white"
                  >
                    Order History
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setShowCheckout(false)}
                    className="h-11 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitOrder} className="space-y-4">
                {/* Package Picker */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Selected Package
                  </label>
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                    {product.packages.map((pkg) => {
                      const active = pkg.id === selectedPkg?.id;
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          onClick={() => {
                            setSelectedPkgId(pkg.id);
                            setErrorMsg('');
                            setIdempotencyKey(makeCheckoutKey());
                          }}
                          className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-extrabold uppercase transition whitespace-nowrap ${
                            active
                              ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {pkg.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between rounded-2xl bg-slate-50 dark:bg-slate-900/70 px-3.5 py-2.5">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Total Payable
                    </span>
                    <div className="text-right tabular-nums">
                      <p className="font-display text-lg font-extrabold text-blue-700 dark:text-blue-400">
                        {formatMoney(pricing.finalPrice, product.currency)}
                      </p>
                      {product.currency === 'USD' && (
                        <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          ≈ ৳{pricing.amountBdt.toFixed(2)} (৳{usdToBdtRate}/$1)
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Payment Method
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMethod('Wallet');
                        setErrorMsg('');
                      }}
                      className={`flex flex-col items-center justify-center gap-1 rounded-2xl border p-2.5 text-center transition ${
                        method === 'Wallet'
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 shadow-sm'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Wallet className="h-4 w-4" />
                      <span className="text-xs font-extrabold">Wallet</span>
                      <span className="text-[10px] font-bold tabular-nums opacity-85">
                        ৳{walletBalance.toFixed(0)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMethod('bKash');
                        setErrorMsg('');
                      }}
                      className={`flex flex-col items-center justify-center gap-1 rounded-2xl border p-2.5 text-center transition ${
                        method === 'bKash'
                          ? 'border-pink-500 bg-pink-50 dark:bg-pink-500/15 text-pink-700 dark:text-pink-300 shadow-sm'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Smartphone className="h-4 w-4" />
                      <span className="text-xs font-extrabold">bKash</span>
                      <span className="text-[10px] font-semibold opacity-80">Send Money</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMethod('Nagad');
                        setErrorMsg('');
                      }}
                      className={`flex flex-col items-center justify-center gap-1 rounded-2xl border p-2.5 text-center transition ${
                        method === 'Nagad'
                          ? 'border-orange-500 bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300 shadow-sm'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Smartphone className="h-4 w-4" />
                      <span className="text-xs font-extrabold">Nagad</span>
                      <span className="text-[10px] font-semibold opacity-80">Send Money</span>
                    </button>
                  </div>
                </div>

                {/* Method Details */}
                {method === 'Wallet' ? (
                  <div
                    className={`rounded-2xl border p-3.5 text-xs space-y-2 ${
                      insufficientWallet
                        ? 'border-amber-300 dark:border-amber-500/35 bg-amber-50/90 dark:bg-amber-500/10'
                        : 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/80 dark:bg-emerald-500/10'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">Current Balance</span>
                      <span className="font-display font-extrabold text-sm tabular-nums text-slate-900 dark:text-white">
                        ৳{walletBalance.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">Order Cost</span>
                      <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                        -৳{pricing.amountBdt.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-t border-black/10 dark:border-white/10 pt-2">
                      <span className="font-bold text-slate-700 dark:text-slate-200">
                        {insufficientWallet ? 'Shortfall' : 'Balance After'}
                      </span>
                      <span
                        className={`font-display font-extrabold text-sm tabular-nums ${
                          insufficientWallet
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        ৳{Math.abs(walletBalance - pricing.amountBdt).toFixed(2)}
                      </span>
                    </div>
                    {insufficientWallet && (
                      <div className="pt-1 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-200">
                          Not enough balance in your wallet.
                        </span>
                        <Link
                          to="/add-money"
                          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg ac-btn-gradient px-3 text-[11px] font-extrabold text-white"
                        >
                          Add Money
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {activeNumber ? (
                      <div
                        className={`rounded-2xl border p-3.5 space-y-2 ${
                          method === 'bKash'
                            ? 'border-pink-200 dark:border-pink-500/30 bg-pink-50/70 dark:bg-pink-500/10'
                            : 'border-orange-200 dark:border-orange-500/30 bg-orange-50/70 dark:bg-orange-500/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              Send ৳{pricing.amountBdt.toFixed(2)} to {method} ({activeAccountType})
                            </p>
                            <p className="font-mono text-lg font-extrabold text-slate-900 dark:text-white tracking-wide">
                              {activeNumber}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyNumber(method, activeNumber)}
                            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl bg-slate-900 dark:bg-white px-3 text-xs font-bold text-white dark:text-slate-900"
                          >
                            {copiedNum === method ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                Copy
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-3 text-xs font-semibold text-amber-800 dark:text-amber-200">
                        {method} number is not configured yet by admin. Please use another payment method.
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          Your {method} Number (optional)
                        </label>
                        <input
                          type="tel"
                          value={senderNumber}
                          onChange={(e) => setSenderNumber(e.target.value)}
                          placeholder="01XXXXXXXXX"
                          className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          Transaction ID (TrxID) *
                        </label>
                        <input
                          type="text"
                          required
                          value={transactionId}
                          onChange={(e) => setTransactionId(e.target.value.toUpperCase())}
                          placeholder="e.g. BL94X72KQ1"
                          className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-mono font-bold uppercase"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Optional Note */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">
                    Game UID / Note (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={orderNote}
                    onChange={(e) => setOrderNote(e.target.value)}
                    placeholder="Optional UID, email, or delivery instruction..."
                    className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                  />
                </div>

                {errorMsg && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/10 p-3 text-xs font-semibold text-red-700 dark:text-red-300">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    submitting ||
                    (method === 'Wallet' && insufficientWallet) ||
                    ((method === 'bKash' || method === 'Nagad') && (!activeNumber || normalizedTrx.length < 4))
                  }
                  className="ac-btn-buy-gloss flex h-12 w-full items-center justify-center gap-2 rounded-2xl font-display text-sm sm:text-base font-extrabold uppercase tracking-wider text-white disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin relative z-10" />
                      <span className="relative z-10">Processing...</span>
                    </>
                  ) : method === 'Wallet' ? (
                    <span className="relative z-10">
                      Pay ৳{pricing.amountBdt.toFixed(2)} from Wallet
                    </span>
                  ) : (
                    <span className="relative z-10">
                      Place Order (৳{pricing.amountBdt.toFixed(2)})
                    </span>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>,
        document.body
      )
    : null;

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

      {/* Selectable Price List Card */}
      <div className="ac-card rounded-3xl p-4 sm:p-6">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              Price List
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Tap a package to select it before buying
            </p>
          </div>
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
            const isSelected = selectedPkg?.id === pkg.id;
            return (
              <button
                key={pkg.id}
                type="button"
                onClick={() => setSelectedPkgId(pkg.id)}
                className={`relative flex flex-col justify-between rounded-2xl border p-3 sm:p-4 text-left min-h-[92px] transition cursor-pointer ${
                  isSelected
                    ? 'border-blue-600 ring-2 ring-blue-500/30 bg-blue-50/70 dark:bg-blue-500/15 shadow-sm'
                    : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0f172a]/70 hover:border-blue-400'
                }`}
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  <span className="inline-flex items-center gap-1.5 font-display text-xs sm:text-sm font-extrabold uppercase tracking-tight text-slate-900 dark:text-white truncate">
                    {isSelected && (
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white">
                        <Check className="h-2.5 w-2.5" />
                      </span>
                    )}
                    <span className="truncate">{pkg.label}</span>
                  </span>
                  {displayPct > 0 && (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${
                        extraDiscount > 0
                          ? 'bg-red-100 text-[#b9091b] dark:bg-red-500/20 dark:text-red-200'
                          : 'bg-[#ffe9a8] text-[#7a4a00]'
                      }`}
                    >
                      {isVipDiscount && extraDiscount > 0 ? `VIP ${displayPct}%` : `${displayPct}% OFF`}
                    </span>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-baseline justify-end gap-x-1.5 gap-y-0.5 w-full tabular-nums">
                  {strikePrice > finalPrice && (
                    <span className="text-xs sm:text-sm font-semibold text-emerald-700/75 dark:text-emerald-400/70 line-through decoration-red-500/80">
                      {formatMoney(strikePrice, product.currency)}
                    </span>
                  )}
                  <span className="font-display text-base sm:text-xl font-extrabold text-blue-700 dark:text-blue-400">
                    {formatMoney(finalPrice, product.currency)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Futuristic Neon Glassmorphism BUY NOW Button */}
        <div className="mt-7 flex justify-center">
          <button
            type="button"
            disabled={product.availability === 'Out of Stock' || !selectedPkg}
            onClick={openCheckout}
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
          Pay securely with Website Wallet, bKash, or Nagad
        </p>
      </div>

      {checkoutModal}
    </div>
  );
}
