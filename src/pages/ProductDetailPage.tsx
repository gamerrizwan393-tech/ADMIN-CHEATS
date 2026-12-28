import { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Clock, Diamond, ShieldCheck, X } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ProductArtwork } from '../components/ProductArtwork';
import { useAuth } from '../hooks/useAuth';
import { useMarketplace } from '../hooks/useMarketplace';

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { products, settings, placeOrder } = useMarketplace();
  const { profile, enterDemoMode } = useAuth();

  const product = useMemo(() => products.find((p) => p.id === id), [products, id]);
  const [selectedPkgId, setSelectedPkgId] = useState<string>(product?.packages[0]?.id || '3h');
  const [showConfirm, setShowConfirm] = useState(false);
  const [orderNote, setOrderNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successOrderCode, setSuccessOrderCode] = useState<string | null>(null);
  const [pendingKey, setPendingKey] = useState<string>('');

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

  const selectedPkg = product.packages.find((p) => p.id === selectedPkgId) || product.packages[0];
  const estDiamonds = Math.max(0, Math.round(selectedPkg.discountedPrice * settings.earnDiamondsPerDollar));

  const openConfirmModal = () => {
    setError('');
    setPendingKey(`ord-${product.id.slice(0, 12)}-${selectedPkg.id}-${Date.now().toString(36)}`);
    setShowConfirm(true);
  };

  const handleConfirmOrder = async () => {
    if (!profile) {
      setShowConfirm(false);
      navigate('/login', { state: { from: `/product/${product.id}` } });
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const result = await placeOrder(product, selectedPkg, pendingKey, orderNote);
      setShowConfirm(false);
      setSuccessOrderCode(result.order.orderCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order right now.');
    } finally {
      setSubmitting(false);
    }
  };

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

      {/* Product Summary Card (Matches Screenshot 1) */}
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

      {/* Success Order Banner */}
      {successOrderCode && (
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-emerald-900 dark:text-emerald-100">
                Order {successOrderCode} submitted!
              </p>
              <p className="text-xs text-emerald-700 dark:text-emerald-300">
                Track status and receive your key inside Order History.
              </p>
            </div>
          </div>
          <Link
            to="/history"
            className="inline-flex h-9 items-center justify-center rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700 whitespace-nowrap"
          >
            View History
          </Link>
        </div>
      )}

      {/* Package Selection Card (Matches Screenshot 1) */}
      <div className="ac-card rounded-3xl p-4 sm:p-6">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
            Select Recharge
          </h2>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400">
            <Diamond className="h-3.5 w-3.5" />
            Earn +{estDiamonds} diamonds
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
          {product.packages.map((pkg) => {
            const active = selectedPkg.id === pkg.id;
            return (
              <button
                key={pkg.id}
                type="button"
                onClick={() => setSelectedPkgId(pkg.id)}
                className={`relative flex flex-col justify-between rounded-2xl border p-3 sm:p-4 text-left transition-all min-h-[90px] ${
                  active
                    ? 'border-blue-500 bg-blue-50/75 dark:border-blue-400 dark:bg-blue-500/15 ring-2 ring-blue-500/25 shadow-sm'
                    : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0f172a]/70 hover:border-blue-300 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`h-3.5 w-3.5 shrink-0 rounded-full border-2 transition ${
                        active
                          ? 'border-blue-600 bg-blue-600 ring-2 ring-blue-200 dark:ring-blue-500/30'
                          : 'border-slate-300 bg-slate-200 dark:border-slate-600 dark:bg-slate-700'
                      }`}
                    />
                    <span className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-tight text-slate-900 dark:text-white truncate">
                      {pkg.label}
                    </span>
                  </div>
                  {pkg.discountPercent > 0 && (
                    <span className="shrink-0 rounded-full bg-[#ffe9a8] px-2 py-0.5 text-[10px] font-bold text-[#7a4a00] whitespace-nowrap">
                      {pkg.discountPercent}% OFF
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-baseline justify-end gap-1.5 sm:gap-2 tabular-nums">
                  {pkg.originalPrice > pkg.discountedPrice && (
                    <span className="text-xs sm:text-sm font-semibold text-emerald-700/75 dark:text-emerald-400/70 line-through decoration-red-500/80">
                      ${pkg.originalPrice.toFixed(2)}
                    </span>
                  )}
                  <span className="font-display text-base sm:text-xl font-extrabold text-blue-700 dark:text-blue-400">
                    ${pkg.discountedPrice.toFixed(2)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Large Glossy Red BUY NOW Button matching Screenshot 1 */}
        <div className="mt-7 flex justify-center">
          <button
            type="button"
            disabled={product.availability === 'Out of Stock'}
            onClick={openConfirmModal}
            className="ac-btn-buy-gloss h-14 w-full max-w-[260px] rounded-2xl font-display text-xl font-extrabold uppercase tracking-wide text-white disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {product.availability === 'Out of Stock' ? 'OUT OF STOCK' : 'BUY NOW'}
          </button>
        </div>

        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500 dark:text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
          Protected order checkout · Duplicate submission guard enabled
        </p>
      </div>

      {/* Order Confirmation Popup Modal */}
      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl ac-card p-6 animate-ac-fade">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                Confirm Your Order
              </h3>
              <button
                type="button"
                onClick={() => setShowConfirm(false)}
                aria-label="Close modal"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 p-4 text-sm border border-slate-100 dark:border-slate-800">
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">Product</span>
                <span className="font-bold text-slate-900 dark:text-white text-right">{product.name}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">Package</span>
                <span className="font-bold text-slate-900 dark:text-white">{selectedPkg.label}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">Diamonds Earned</span>
                <span className="font-bold text-amber-600 dark:text-amber-400">+{estDiamonds} on completion</span>
              </div>
              <div className="border-t border-slate-200 dark:border-slate-700 pt-2.5 flex justify-between gap-3">
                <span className="font-bold text-slate-900 dark:text-white">Total Price</span>
                <span className="font-display text-xl font-extrabold text-blue-700 dark:text-blue-400 tabular-nums">
                  ${selectedPkg.discountedPrice.toFixed(2)}
                </span>
              </div>
            </div>

            {!profile ? (
              <div className="mt-4 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 p-3 text-xs text-amber-800 dark:text-amber-200">
                Please sign in to save this order to your account, or enter Demo Mode below to test instantly.
              </div>
            ) : (
              <div className="mt-4">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Optional order note (e.g., player ID or UDID)
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={orderNote}
                  onChange={(e) => setOrderNote(e.target.value)}
                  placeholder="Leave blank if not required"
                  className="h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}

            {error && <p className="mt-3 text-xs font-semibold text-red-600 dark:text-red-400">{error}</p>}

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowConfirm(false)}
                className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmOrder}
                className="h-11 rounded-xl ac-btn-gradient text-sm font-bold text-white disabled:opacity-60"
              >
                {!profile ? 'Sign In' : submitting ? 'Placing...' : 'Confirm Order'}
              </button>
            </div>
            {!profile && (
              <button
                type="button"
                onClick={() => {
                  enterDemoMode(false);
                }}
                className="mt-2.5 h-9 w-full rounded-xl border border-dashed border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Try Demo Mode Instead
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
