import { ArrowLeft, Diamond, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DiamondWalletCard } from '../components/DiamondWalletCard';
import { useAuth } from '../hooks/useAuth';
import { useMarketplace } from '../hooks/useMarketplace';

export function RewardsPage() {
  const { profile } = useAuth();
  const { diamondTxs, settings } = useMarketplace();
  const balance = Math.max(
    profile?.diamondBalance || 0,
    diamondTxs.reduce((acc, t) => acc + t.amount, 0)
  );

  return (
    <div className="mx-auto max-w-3xl space-y-4 animate-ac-fade">
      <div className="flex items-center gap-3">
        <Link to="/account" className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-slate-200/70 dark:hover:bg-slate-800">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">Diamond Rewards</h1>
      </div>

      <DiamondWalletCard balance={balance} transactions={diamondTxs} defaultExpanded />

      <div className="ac-card rounded-3xl p-5 space-y-3">
        <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-slate-900 dark:text-white">
          <Diamond className="h-4 w-4 text-blue-600" />
          How Diamond Rewards Work
        </h2>
        <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
          <li>1. Earn <strong>{settings.earnDiamondsPerDollar} diamonds</strong> for every $1 spent on completed orders.</li>
          <li>2. Every <strong>{settings.redeemRateDiamonds} diamonds</strong> equals roughly <strong>${(settings.redeemValueUsd || 0.05).toFixed(2)}</strong> in loyalty value.</li>
          <li>3. Reward calculations and ledger entries are protected so balances cannot be forged from the browser.</li>
        </ul>
        <p className="pt-1 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
          <ShieldCheck className="h-4 w-4" />
          Rates are configurable by ADMIN CHEATS administrators in Settings.
        </p>
      </div>
    </div>
  );
}
