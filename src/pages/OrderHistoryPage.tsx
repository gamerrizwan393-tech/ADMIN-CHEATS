import { useMemo, useState } from 'react';
import { Check, Copy, History, Package, Search, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useMarketplace } from '../hooks/useMarketplace';
import type { Order, OrderStatus } from '../types';
import { formatMoney } from '../utils/currency';

const STATUS_TABS: ('All' | OrderStatus)[] = ['All', 'Pending', 'Processing', 'Completed', 'Cancelled', 'Refunded'];

function paymentStatusBadge(status?: Order['paymentStatus']) {
  switch (status) {
    case 'Paid':
    case 'Verified':
      return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300';
    case 'Rejected':
      return 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300';
    case 'Pending':
    default:
      return 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300';
  }
}

function methodBadge(method?: Order['paymentMethod']) {
  switch (method) {
    case 'bKash':
      return 'bg-pink-600 text-white';
    case 'Nagad':
      return 'bg-orange-500 text-white';
    case 'Wallet':
      return 'bg-blue-600 text-white';
    default:
      return 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200';
  }
}

function statusBadge(status: OrderStatus) {
  switch (status) {
    case 'Completed':
      return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300';
    case 'Processing':
      return 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300';
    case 'Pending':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300';
    case 'Cancelled':
      return 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300';
    case 'Refunded':
      return 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300';
  }
}

function formatDateTime(ts: unknown) {
  if (!ts) return 'Just now';
  let date: Date;
  if (typeof ts === 'number') date = new Date(ts);
  else if (typeof ts === 'string') date = new Date(ts);
  else if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    date = new Date((ts as { seconds: number }).seconds * 1000);
  } else {
    return 'Recent';
  }
  return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function OrderHistoryPage() {
  const { profile } = useAuth();
  const { orders, cancelOrder } = useMarketplace();
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [queryText, setQueryText] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.productName.toLowerCase().includes(q) ||
        o.packageLabel.toLowerCase().includes(q) ||
        (o.transactionId || '').toLowerCase().includes(q) ||
        (o.paymentMethod || '').toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, queryText]);

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  if (!profile) {
    return (
      <div className="mx-auto max-w-md py-8 text-center animate-ac-fade">
        <div className="ac-card rounded-3xl p-7">
          <History className="mx-auto h-10 w-10 text-blue-600 dark:text-blue-400" />
          <h1 className="mt-3 font-display text-xl font-extrabold text-slate-900 dark:text-white">Order History</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Sign in to view your personal orders and delivered license keys.
          </p>
          <Link to="/login" className="mt-5 inline-flex h-11 items-center justify-center rounded-xl ac-btn-gradient px-6 text-sm font-bold text-white">
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4 animate-ac-fade">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">Order History</h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Track status updates and access delivered license keys for your purchases.
        </p>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder="Search by Order ID, product, or package..."
          className="h-11 w-full rounded-2xl ac-card pl-10 pr-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* Status Filter Buttons */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {STATUS_TABS.map((s) => {
          const active = statusFilter === s;
          return (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`h-9 shrink-0 rounded-full px-3.5 text-xs font-bold transition whitespace-nowrap border ${
                active
                  ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-500/20 dark:text-blue-200'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131c31] text-slate-600 dark:text-slate-300'
              }`}
            >
              {s}
            </button>
          );
        })}
      </div>

      {/* Order Cards */}
      {filtered.length === 0 ? (
        <div className="ac-card rounded-3xl p-10 text-center">
          <Package className="mx-auto h-9 w-9 text-slate-400" />
          <p className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">No orders found</p>
          <p className="mt-1 text-xs text-slate-500">Orders you place will appear here immediately.</p>
          <Link to="/" className="mt-4 inline-flex h-10 items-center rounded-xl ac-btn-gradient px-5 text-xs font-bold text-white">
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => (
            <button
              key={order.id}
              type="button"
              onClick={() => setSelectedOrder(order)}
              className="ac-card w-full rounded-2xl p-4 text-left hover:border-blue-400 transition"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
                      {order.orderCode}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${statusBadge(order.status)}`}>
                      {order.status}
                    </span>
                    {order.paymentMethod && (
                      <span className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${methodBadge(order.paymentMethod)}`}>
                        {order.paymentMethod}
                      </span>
                    )}
                    {order.paymentStatus && (
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${paymentStatusBadge(order.paymentStatus)}`}>
                        {order.paymentStatus}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1 font-display text-base font-extrabold text-slate-900 dark:text-white truncate">
                    {order.productName}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {order.packageLabel} · {formatDateTime(order.createdAt)}
                  </p>
                  {order.transactionId && (
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      TrxID: {order.transactionId}
                    </p>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <p className="font-display text-lg font-extrabold text-blue-700 dark:text-blue-400 tabular-nums">
                    {formatMoney(order.price, order.currency)}
                  </p>
                  {order.currency !== 'BDT' && order.amountBdt ? (
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                      ≈ ৳{Number(order.amountBdt).toFixed(2)}
                    </p>
                  ) : null}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Order Details Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => {
            setCancelError('');
            setSelectedOrder(null);
          }}
        >
          <div
            className="w-full max-w-md rounded-3xl ac-card p-6 animate-ac-fade space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-xs font-bold text-slate-500">{selectedOrder.orderCode}</p>
                <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                  {selectedOrder.productName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 rounded-2xl bg-slate-50 dark:bg-slate-900/70 p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Status</span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${statusBadge(selectedOrder.status)}`}>
                  {selectedOrder.status}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Package</span>
                <span className="font-bold text-slate-900 dark:text-white">{selectedOrder.packageLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Price</span>
                <span className="font-bold text-blue-700 dark:text-blue-400 tabular-nums text-right">
                  {formatMoney(selectedOrder.price, selectedOrder.currency)}
                  {selectedOrder.currency !== 'BDT' && selectedOrder.amountBdt ? (
                    <span className="block text-[11px] text-slate-500">
                      ≈ ৳{Number(selectedOrder.amountBdt).toFixed(2)}
                    </span>
                  ) : null}
                </span>
              </div>
              {selectedOrder.paymentMethod && (
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">Payment Method</span>
                  <span className="flex items-center gap-1.5">
                    <span className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${methodBadge(selectedOrder.paymentMethod)}`}>
                      {selectedOrder.paymentMethod}
                    </span>
                    {selectedOrder.paymentStatus && (
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${paymentStatusBadge(selectedOrder.paymentStatus)}`}>
                        {selectedOrder.paymentStatus}
                      </span>
                    )}
                  </span>
                </div>
              )}
              {selectedOrder.senderNumber && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Sender Number</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {selectedOrder.senderNumber}
                  </span>
                </div>
              )}
              {selectedOrder.transactionId && (
                <div className="flex justify-between items-center gap-2">
                  <span className="text-slate-500">Transaction ID</span>
                  <div className="flex items-center gap-1.5">
                    <code className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                      {selectedOrder.transactionId}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyText(`trx-${selectedOrder.id}`, selectedOrder.transactionId!)}
                      className="inline-flex h-6 items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-1.5 text-[10px] font-bold text-slate-600 dark:text-slate-300"
                    >
                      {copiedId === `trx-${selectedOrder.id}` ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                    </button>
                  </div>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Ordered</span>
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {formatDateTime(selectedOrder.createdAt)}
                </span>
              </div>
            </div>

            {selectedOrder.deliveryCode && (
              <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  Delivered Key / Code
                </p>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <code className="font-mono text-xs sm:text-sm font-bold text-emerald-950 dark:text-emerald-100 break-all">
                    {selectedOrder.deliveryCode}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyText(selectedOrder.id, selectedOrder.deliveryCode!)}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-xs font-bold text-white"
                  >
                    {copiedId === selectedOrder.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedId === selectedOrder.id ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            )}

            {selectedOrder.note && (
              <p className="text-xs text-slate-600 dark:text-slate-300">
                <strong>Note:</strong> {selectedOrder.note}
              </p>
            )}

            {cancelError && (
              <p className="rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 p-2.5 text-xs font-semibold text-red-700 dark:text-red-300">
                {cancelError}
              </p>
            )}

            <div className="flex gap-2.5">
              {selectedOrder.status === 'Pending' && (
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={async () => {
                    setCancelling(true);
                    setCancelError('');
                    try {
                      await cancelOrder(selectedOrder.id);
                      setSelectedOrder(null);
                    } catch (err) {
                      setCancelError(err instanceof Error ? err.message : 'Unable to cancel order.');
                    } finally {
                      setCancelling(false);
                    }
                  }}
                  className="h-10 flex-1 rounded-xl border border-red-200 dark:border-red-500/30 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 disabled:opacity-60"
                >
                  {cancelling ? 'Cancelling...' : 'Cancel Order'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setCancelError('');
                  setSelectedOrder(null);
                }}
                className="h-10 flex-1 rounded-xl ac-btn-gradient text-xs font-bold text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
