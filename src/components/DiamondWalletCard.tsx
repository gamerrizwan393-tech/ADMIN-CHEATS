import { useState } from 'react';
import { ChevronDown, ChevronUp, Diamond, List, Sparkles } from 'lucide-react';
import { useMarketplace } from '../hooks/useMarketplace';
import type { DiamondTransaction } from '../types';

export function DiamondWalletCard({
  balance,
  transactions,
  defaultExpanded = false,
}: {
  balance: number;
  transactions: DiamondTransaction[];
  defaultExpanded?: boolean;
}) {
  const { settings } = useMarketplace();
  const [expanded, setExpanded] = useState(defaultExpanded);

  const approxUsd =
    settings.redeemRateDiamonds > 0
      ? (balance / settings.redeemRateDiamonds) * (settings.redeemValueUsd || 0.05)
      : 0;

  return (
    <div className="ac-card rounded-3xl p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-md shadow-indigo-500/30">
          <Diamond className="h-5 w-5 fill-white/20" />
        </span>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            ADMIN CHEATS REWARDS
          </p>
          <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
            Diamond Wallet
          </h3>
        </div>
      </div>

      {/* Three Colorful Cards matching Screenshots 4 & 5 */}
      <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
        <div className="rounded-2xl border border-blue-200/70 dark:border-blue-500/30 bg-blue-50/90 dark:bg-blue-500/12 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-blue-200/80">
            Available
          </p>
          <p className="mt-1 font-display text-xl sm:text-2xl font-extrabold text-blue-700 dark:text-blue-300 tabular-nums leading-none">
            {balance}
          </p>
          <p className="mt-1 text-[10px] sm:text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
            diamonds · ${approxUsd.toFixed(2)}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200/80 dark:border-amber-500/30 bg-[#fff7dc] dark:bg-amber-500/12 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-amber-800/80 dark:text-amber-200/80">
            Earn
          </p>
          <p className="mt-1 flex items-center gap-1 font-display text-xl sm:text-2xl font-extrabold text-amber-700 dark:text-amber-300 tabular-nums leading-none">
            {settings.earnDiamondsPerDollar}
            <Sparkles className="h-4 w-4 fill-amber-500 text-amber-500" />
          </p>
          <p className="mt-1 text-[10px] sm:text-[11px] text-amber-900/70 dark:text-amber-200/75">
            per $1 eligible spend
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-500/30 bg-[#e6fbf1] dark:bg-emerald-500/12 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-800/80 dark:text-emerald-200/80">
            Diamond Pay
          </p>
          <p className="mt-1 flex items-center gap-1 font-display text-xl sm:text-2xl font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums leading-none">
            {settings.redeemRateDiamonds}
            <Sparkles className="h-4 w-4 fill-emerald-500 text-emerald-500" />
          </p>
          <p className="mt-1 text-[10px] sm:text-[11px] text-emerald-900/70 dark:text-emerald-200/75">
            redeems ${(settings.redeemValueUsd || 0.05).toFixed(2)}
          </p>
        </div>
      </div>

      {/* Expandable Recent Diamond Activity */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="mt-4 flex w-full items-center justify-between rounded-xl border-t border-slate-100 dark:border-slate-800 pt-3 text-left text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 transition"
      >
        <span className="flex items-center gap-2">
          <List className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          Recent diamond activity
        </span>
        {expanded ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
      </button>

      {expanded && (
        <div className="mt-3 space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
          {transactions.length === 0 ? (
            <p className="py-3 text-center text-xs text-slate-500 dark:text-slate-400">
              No diamond transactions yet. Complete an order to start earning rewards.
            </p>
          ) : (
            transactions.map((tx) => {
              const positive = tx.amount >= 0;
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 px-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white truncate">{tx.description}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                      {tx.type}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-display text-sm font-extrabold tabular-nums ${
                      positive ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {positive ? `+${tx.amount}` : tx.amount}
                  </span>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
