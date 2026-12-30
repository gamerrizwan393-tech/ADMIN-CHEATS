import { Bell, Moon, ShieldCheck, Sun, User, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useMarketplace } from '../hooks/useMarketplace';
import { useTheme } from '../hooks/useTheme';
import { BrandLockup } from './BrandLogo';

export function Header() {
  const { theme, toggleTheme } = useTheme();
  const { profile, isAdmin } = useAuth();
  const { settings, unreadNotificationsCount } = useMarketplace();

  return (
    <header className="sticky top-0 z-40 h-14 sm:h-16 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/92 dark:bg-[#0b1224]/92 backdrop-blur-lg">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-3 px-3.5 sm:px-6">
        <Link to="/" className="flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 rounded-lg">
          <BrandLockup siteName={settings.siteName} logoUrl={settings.logoUrl} />
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600 dark:text-slate-300">
          <Link to="/" className="hover:text-[#e11d2e] transition whitespace-nowrap shrink-0">
            Home
          </Link>
          <Link to="/categories" className="hover:text-[#e11d2e] transition whitespace-nowrap shrink-0">
            Categories
          </Link>
          <Link to="/tutorial" className="hover:text-[#e11d2e] transition whitespace-nowrap shrink-0">
            Tutorials
          </Link>
          <Link to="/history" className="hover:text-[#e11d2e] transition whitespace-nowrap shrink-0">
            Orders
          </Link>
          <Link to="/support" className="hover:text-[#e11d2e] transition whitespace-nowrap shrink-0">
            Support
          </Link>
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {profile && (
            <Link
              to="/add-money"
              title="Add Money / Wallet"
              aria-label="Wallet Balance"
              className="inline-flex h-9 sm:h-10 items-center gap-1 rounded-full border border-blue-200 dark:border-blue-500/35 bg-blue-50 dark:bg-blue-500/15 px-2.5 sm:px-3 text-[11px] sm:text-xs font-extrabold text-blue-700 dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-500/25 transition whitespace-nowrap tabular-nums"
            >
              <Wallet className="h-3.5 w-3.5 shrink-0" />
              <span>৳{(Number(profile.walletBalance) || 0).toFixed(0)}</span>
            </Link>
          )}
          {isAdmin && (
            <Link
              to="/admin"
              title="Admin Dashboard"
              aria-label="Admin Dashboard"
              className="hidden sm:inline-flex h-10 items-center gap-1.5 rounded-full border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3 text-xs font-bold text-[#e11d2e] dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-500/20 transition whitespace-nowrap"
            >
              <ShieldCheck className="h-4 w-4" />
              Admin
            </Link>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-indigo-600 dark:text-amber-300 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition"
          >
            {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
          </button>

          <Link
            to="/notifications"
            aria-label="Notifications"
            className="relative flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-200 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition"
          >
            <Bell className="h-[18px] w-[18px]" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#e11d2e] px-1 text-[10px] font-bold text-white leading-none">
                {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
              </span>
            )}
          </Link>

          <Link
            to={profile ? '/account' : '/login'}
            aria-label={profile ? 'Account' : 'Sign In'}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-200 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition overflow-hidden"
          >
            {profile ? (
              <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-blue-500 to-indigo-600 text-sm font-extrabold text-white">
                {profile.fullName.charAt(0).toUpperCase()}
              </span>
            ) : (
              <User className="h-[18px] w-[18px]" />
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}
