import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  History,
  RefreshCw,
  ShieldCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useMarketplace } from '../hooks/useMarketplace';
import { normalizeTrxId, timestampToMs } from '../services/paymentService';
import type { PaymentMethod, PaymentStatus } from '../types';

const QUICK_AMOUNTS = [100, 250, 500, 1000];
const STATUS_FILTERS: ('All' | PaymentStatus)[] = ['All', 'Pending', 'Approved', 'Rejected'];

function formatDateTime(ts: unknown): string {
  const ms = timestampToMs(ts);
  if (!ms) return 'Just now';
  return new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function statusPill(status: PaymentStatus) {
  switch (status) {
    case 'Approved':
      return {
        cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
        icon: CheckCircle2,
      };
    case 'Rejected':
      return {
        cls: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300',
        icon: XCircle,
      };
    default:
      return {
        cls: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
        icon: Clock,
      };
  }
}

export function AddMoneyPage() {
  const { profile, authReady } = useAuth();
  const { settings, paymentRequests, walletTxs, submitAddMoneyRequest, refreshPayments } = useMarketplace();

  const [method, setMethod] = useState<PaymentMethod>('bKash');
  const [amount, setAmount] = useState('');
  const [senderNumber, setSenderNumber] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'All' | PaymentStatus>('All');
  const [historyTab, setHistoryTab] = useState<'requests' | 'ledger'>('requests');

  const minAmount = Math.max(1, Number(settings.minAddMoneyAmount) || 10);
  const activeNumber = (method === 'bKash' ? settings.bkashNumber : settings.nagadNumber)?.trim() || '';
  const activeType =
    (method === 'bKash' ? settings.bkashAccountType : settings.nagadAccountType)?.trim() || 'Personal (Send Money)';
  const instructions =
    settings.paymentInstructions?.trim() ||
    'Send money to the number above, then enter the exact amount and Transaction ID (TrxID) below. Admin will verify manually and add the balance to your wallet.';

  const pendingCount = useMemo(
    () => paymentRequests.filter((r) => r.status === 'Pending').length,
    [paymentRequests]
  );

  const filteredRequests = useMemo(() => {
    if (statusFilter === 'All') return paymentRequests;
    return paymentRequests.filter((r) => r.status === statusFilter);
  }, [paymentRequests, statusFilter]);

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      setCopiedKey(null);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setError('');
    try {
      await refreshPayments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not refresh payment history.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!activeNumber) {
      setError(`${method} payment number is not configured yet. Please contact support or try the other method.`);
      return;
    }

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < minAmount) {
      setError(`Minimum Add Money amount is ৳${minAmount}.`);
      return;
    }

    const normalizedTrx = normalizeTrxId(transactionId);
    if (normalizedTrx.length < 4) {
      setError('Please enter a valid Transaction ID (at least 4 letters/numbers).');
      return;
    }

    setSubmitting(true);
    try {
      const created = await submitAddMoneyRequest({
        method,
        amount: numericAmount,
        senderNumber: senderNumber.trim() || undefined,
        transactionId: normalizedTrx,
      });
      setAmount('');
      setSenderNumber('');
      setTransactionId('');
      setSuccessMsg(
        `Request submitted! ${created.method} ৳${created.amount.toFixed(2)} (TrxID: ${created.transactionId}) is now Pending manual admin verification.`
      );
      setHistoryTab('requests');
      setStatusFilter('All');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit payment request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!authReady) {
    return null;
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-md py-8 text-center animate-ac-fade">
        <div className="ac-card rounded-3xl p-7">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-violet-600 text-white shadow-lg">
            <Wallet className="h-8 w-8" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            Add Money to Wallet
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Sign in to add balance via bKash or Nagad and track your payment verification history.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              to="/login"
              state={{ from: '/add-money' }}
              className="inline-flex h-11 items-center justify-center rounded-xl ac-btn-gradient text-sm font-bold text-white"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-800 dark:text-slate-100"
            >
              Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const walletBalance = Number(profile.walletBalance) || 0;

  return (
    <div className="mx-auto max-w-3xl space-y-5 animate-ac-fade">
      {/* Page Header & Real-time Wallet Balance Card */}
      <div className="ac-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white shadow-lg shadow-blue-500/25">
              <Wallet className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Current Wallet Balance
              </p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                ৳{walletBalance.toFixed(2)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {pendingCount > 0 && (
              <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/15 px-3 text-xs font-bold text-amber-800 dark:text-amber-300">
                <Clock className="h-3.5 w-3.5" />
                {pendingCount} Pending
              </span>
            )}
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/70 dark:bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>
            Manual Verification — balance is added only after an authorized Admin verifies your Transaction ID.
          </span>
        </div>
      </div>

      {/* Add Money Form */}
      <form onSubmit={handleSubmit} className="ac-card rounded-3xl p-5 sm:p-6 space-y-5">
        <div>
          <h1 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
            Add Money (bKash / Nagad)
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Select your payment method, send money, and submit the Transaction ID below.
          </p>
        </div>

        {/* Payment Method Selector */}
        <div className="grid grid-cols-2 gap-3">
          {(['bKash', 'Nagad'] as PaymentMethod[]).map((m) => {
            const active = method === m;
            const isBkash = m === 'bKash';
            const num = (isBkash ? settings.bkashNumber : settings.nagadNumber)?.trim();
            return (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMethod(m);
                  setError('');
                }}
                className={`flex flex-col items-start rounded-2xl border p-3.5 sm:p-4 text-left transition ${
                  active
                    ? isBkash
                      ? 'border-pink-500 bg-pink-50/80 dark:bg-pink-500/15 ring-2 ring-pink-500/30'
                      : 'border-orange-500 bg-orange-50/80 dark:bg-orange-500/15 ring-2 ring-orange-500/30'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0f172a]/70 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span
                    className={`inline-flex h-8 items-center rounded-xl px-2.5 text-xs font-extrabold text-white shadow-sm ${
                      isBkash
                        ? 'bg-gradient-to-r from-pink-600 to-rose-500'
                        : 'bg-gradient-to-r from-orange-500 to-amber-500'
                    }`}
                  >
                    {m}
                  </span>
                  <span
                    className={`h-4 w-4 rounded-full border-2 flex items-center justify-center ${
                      active
                        ? isBkash
                          ? 'border-pink-500 bg-pink-500'
                          : 'border-orange-500 bg-orange-500'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {active && <Check className="h-2.5 w-2.5 text-white stroke-[3]" />}
                  </span>
                </div>
                <p className="mt-2.5 font-mono text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate w-full">
                  {num || 'Not set yet'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate w-full">
                  {isBkash
                    ? settings.bkashAccountType || 'Personal (Send Money)'
                    : settings.nagadAccountType || 'Personal (Send Money)'}
                </p>
              </button>
            );
          })}
        </div>

        {/* Active Payment Number Box */}
        <div
          className={`rounded-2xl border p-4 space-y-2 ${
            method === 'bKash'
              ? 'border-pink-200 dark:border-pink-500/30 bg-pink-50/50 dark:bg-pink-500/10'
              : 'border-orange-200 dark:border-orange-500/30 bg-orange-50/50 dark:bg-orange-500/10'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {method} Number · {activeType}
              </p>
              {activeNumber ? (
                <p className="mt-0.5 font-mono text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-wide">
                  {activeNumber}
                </p>
              ) : (
                <p className="mt-0.5 text-xs font-bold text-red-600 dark:text-red-400">
                  Admin has not set a {method} number yet. Please configure it in Admin Panel → Payments or contact support.
                </p>
              )}
            </div>
            {activeNumber && (
              <button
                type="button"
                onClick={() => copyValue('pay-num', activeNumber)}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 text-xs font-bold text-slate-800 dark:text-slate-100 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition"
              >
                {copiedKey === 'pay-num' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedKey === 'pay-num' ? 'Copied' : 'Copy Number'}
              </button>
            )}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{instructions}</p>
        </div>

        {/* Amount Input + Quick Chips */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
            Amount (BDT ৳) <span className="text-slate-400 font-normal">· Min ৳{minAmount}</span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-display text-base font-extrabold text-blue-600 dark:text-blue-400">
              ৳
            </span>
            <input
              type="number"
              inputMode="decimal"
              min={minAmount}
              max={1000000}
              step="any"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={`Enter amount (min ${minAmount})`}
              className="h-12 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-4 font-display text-base font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 tabular-nums"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {QUICK_AMOUNTS.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setAmount(String(val))}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition tabular-nums"
              >
                +৳{val}
              </button>
            ))}
          </div>
        </div>

        {/* Optional Sender Number */}
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
            Sender Number <span className="text-slate-400 font-normal">(optional, helps faster verification)</span>
          </label>
          <input
            type="tel"
            value={senderNumber}
            onChange={(e) => setSenderNumber(e.target.value)}
            placeholder="01XXXXXXXXX"
            className="h-11 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Transaction ID Input */}
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
            Transaction ID (TrxID) <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            value={transactionId}
            onChange={(e) => setTransactionId(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 40))}
            placeholder="e.g. BL74K92MPX"
            className="h-12 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 font-mono text-sm font-bold tracking-wider text-slate-900 dark:text-white uppercase focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Duplicate Transaction IDs are automatically blocked to keep your account safe.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/10 p-3.5 text-xs font-semibold text-red-700 dark:text-red-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-2xl border border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/10 p-3.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || !activeNumber}
          className="h-12 w-full rounded-2xl ac-btn-buy-gloss text-sm font-extrabold uppercase tracking-wider text-white disabled:opacity-50"
        >
          {submitting ? 'Submitting Request...' : 'Submit Payment Request'}
        </button>
      </form>

      {/* Payment History & Wallet Ledger */}
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setHistoryTab('requests')}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold border transition ${
                historyTab === 'requests'
                  ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-500/20 dark:text-blue-200'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131c31] text-slate-600 dark:text-slate-300'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              Payment History ({paymentRequests.length})
            </button>
            <button
              type="button"
              onClick={() => setHistoryTab('ledger')}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold border transition ${
                historyTab === 'ledger'
                  ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-500/20 dark:text-blue-200'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131c31] text-slate-600 dark:text-slate-300'
              }`}
            >
              <Wallet className="h-3.5 w-3.5" />
              Balance Ledger ({walletTxs.length})
            </button>
          </div>
        </div>

        {historyTab === 'requests' ? (
          <>
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {STATUS_FILTERS.map((s) => {
                const active = statusFilter === s;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatusFilter(s)}
                    className={`h-8 shrink-0 rounded-full px-3 text-[11px] font-bold border transition whitespace-nowrap ${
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

            {filteredRequests.length === 0 ? (
              <div className="ac-card rounded-3xl p-8 text-center">
                <Wallet className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-600" />
                <p className="mt-2 font-display text-sm font-bold text-slate-800 dark:text-slate-200">
                  No payment requests yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Your submitted bKash and Nagad requests will appear here with live verification status.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredRequests.map((req) => {
                  const pill = statusPill(req.status);
                  const StatusIcon = pill.icon;
                  return (
                    <div key={req.id} className="ac-card rounded-2xl p-4 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-lg px-2 py-0.5 text-[10px] font-extrabold text-white ${
                                req.method === 'bKash' ? 'bg-pink-600' : 'bg-orange-500'
                              }`}
                            >
                              {req.method}
                            </span>
                            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${pill.cls}`}>
                              <StatusIcon className="h-3 w-3" />
                              {req.status}
                            </span>
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100">
                              TrxID: {req.transactionId}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyValue(req.id, req.transactionId)}
                              aria-label="Copy Transaction ID"
                              className="inline-flex h-6 items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 text-[10px] font-bold text-slate-600 dark:text-slate-300"
                            >
                              {copiedKey === req.id ? (
                                <Check className="h-3 w-3 text-emerald-500" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              {copiedKey === req.id ? 'Copied' : 'Copy'}
                            </button>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {formatDateTime(req.createdAt)}
                            {req.senderNumber ? ` · From ${req.senderNumber}` : ''}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="font-display text-lg font-extrabold text-blue-700 dark:text-blue-400 tabular-nums">
                            ৳{Number(req.amount).toFixed(2)}
                          </p>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            {req.provider === 'manual' ? 'Manual' : req.provider}
                          </p>
                        </div>
                      </div>

                      {req.adminNote && (
                        <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
                          <strong>Admin Note:</strong> {req.adminNote}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : walletTxs.length === 0 ? (
          <div className="ac-card rounded-3xl p-8 text-center">
            <History className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-600" />
            <p className="mt-2 font-display text-sm font-bold text-slate-800 dark:text-slate-200">
              No wallet transactions yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Approved deposits will be permanently recorded here.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {walletTxs.map((tx) => (
              <div key={tx.id} className="ac-card rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                    {tx.description}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {formatDateTime(tx.createdAt)} · Balance after:{' '}
                    <strong className="text-slate-700 dark:text-slate-200 tabular-nums">
                      ৳{Number(tx.balanceAfter).toFixed(2)}
                    </strong>
                  </p>
                </div>
                <span
                  className={`font-display text-base font-extrabold tabular-nums shrink-0 ${
                    tx.amount >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {tx.amount >= 0 ? '+' : ''}৳{Number(tx.amount).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
