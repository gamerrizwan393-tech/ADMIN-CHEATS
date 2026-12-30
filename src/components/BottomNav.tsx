import { useMemo, useState } from 'react';
import { ExternalLink, Headphones, History, Home, Phone, PlaySquare, Plus, User, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useMarketplace } from '../hooks/useMarketplace';
import { getSupportChannels } from './ContactChannels';

export function BottomNav() {
  const { pathname } = useLocation();
  const { settings } = useMarketplace();
  const [helpOpen, setHelpOpen] = useState(false);
  const channels = useMemo(() => getSupportChannels(settings), [settings]);

  const isActive = (target: string) => {
    if (target === '/') return pathname === '/' || pathname.startsWith('/product/');
    return pathname === target || pathname.startsWith(`${target}/`);
  };

  return (
    <>
      {/* Backdrop when Need help? quick menu is open */}
      {helpOpen && (
        <div
          className="fixed inset-0 z-30"
          onClick={() => setHelpOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Floating Need help? quick menu (WhatsApp, Telegram, Discord) */}
      {helpOpen && (
        <div
          role="dialog"
          aria-label="Contact support channels"
          className="fixed bottom-[134px] right-3.5 sm:right-6 z-40 w-[236px] rounded-2xl ac-card p-2.5 shadow-2xl animate-ac-fade space-y-1.5"
        >
          <p className="px-2 pt-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Need help? Reach us on
          </p>
          {channels.map((ch) => {
            const Icon = ch.icon;
            return (
              <a
                key={ch.id}
                href={ch.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setHelpOpen(false)}
                className={`flex items-center justify-between gap-2.5 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-[#0f172a] px-2.5 py-2 transition ${ch.hoverClass}`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg shadow-sm ${ch.badgeClass}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="font-display text-xs font-extrabold text-slate-900 dark:text-white truncate">
                    {ch.name}
                  </span>
                </span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </a>
            );
          })}
          <Link
            to="/support"
            onClick={() => setHelpOpen(false)}
            className="flex items-center justify-between gap-2.5 rounded-xl border border-red-200/80 dark:border-red-500/35 bg-red-50/70 dark:bg-red-500/10 px-2.5 py-2 text-xs font-extrabold text-[#e11d2e] dark:text-red-300 hover:bg-red-100/80 dark:hover:bg-red-500/20 transition"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#e11d2e] text-white shadow-sm">
                <Headphones className="h-4 w-4" />
              </span>
              <span className="font-display truncate">Support Center</span>
            </span>
          </Link>
        </div>
      )}

      {/* Floating Support Trigger matching screenshots */}
      <button
        type="button"
        onClick={() => setHelpOpen((prev) => !prev)}
        aria-expanded={helpOpen}
        className="fixed bottom-[82px] right-3.5 sm:right-6 z-40 inline-flex items-center gap-2 group focus-visible:outline-none"
        aria-label="Customer support - Need help?"
      >
        <span className="rounded-xl bg-[#e11d2e] px-3 py-1.5 text-xs font-bold text-white shadow-lg shadow-red-600/30 transition-transform group-hover:scale-105 whitespace-nowrap">
          Need help?
        </span>
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#e11d2e] text-white shadow-xl shadow-red-600/35 ring-2 ring-white/80 dark:ring-slate-900 transition-transform group-hover:scale-105">
          {helpOpen ? <X className="h-5 w-5" /> : <Phone className="h-5 w-5 fill-current" />}
        </span>
      </button>

      {/* Fixed Floating Translucent Bottom Nav Bar */}
      <div className="fixed bottom-2.5 left-0 right-0 z-40 flex justify-center px-3 pointer-events-none">
        <nav
          aria-label="Bottom navigation"
          className="ac-bottom-nav pointer-events-auto relative grid w-full max-w-[460px] grid-cols-5 items-center rounded-[28px] px-2 h-[64px]"
        >
          <Link
            to="/"
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold transition ${
              isActive('/') ? 'text-[#ff3b4f]' : 'text-white/95 hover:text-white'
            }`}
          >
            <Home className="h-5 w-5" />
            <span>Home</span>
          </Link>

          <Link
            to="/tutorial"
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold transition ${
              isActive('/tutorial') ? 'text-[#ff3b4f]' : 'text-white/95 hover:text-white'
            }`}
          >
            <PlaySquare className="h-5 w-5" />
            <span>Tutorial</span>
          </Link>

          {/* Raised Center Categories Button */}
          <div className="flex flex-col items-center justify-center">
            <Link
              to="/categories"
              aria-label="Categories"
              className={`-mt-2 flex h-12 w-12 items-center justify-center rounded-full border-2 border-white/65 shadow-lg transition-transform hover:scale-105 active:scale-95 ${
                isActive('/categories')
                  ? 'bg-[#e11d2e] text-white'
                  : 'bg-slate-400/75 text-white backdrop-blur-md dark:bg-slate-600/80'
              }`}
            >
              <Plus className="h-6 w-6 stroke-[2.5]" />
            </Link>
          </div>

          <Link
            to="/history"
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold transition ${
              isActive('/history') ? 'text-[#ff3b4f]' : 'text-white/95 hover:text-white'
            }`}
          >
            <History className="h-5 w-5" />
            <span>History</span>
          </Link>

          <Link
            to="/account"
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold transition ${
              isActive('/account') || isActive('/rewards') || isActive('/login') || isActive('/register')
                ? 'text-[#ff3b4f]'
                : 'text-white/95 hover:text-white'
            }`}
          >
            <User className="h-5 w-5" />
            <span>Account</span>
          </Link>
        </nav>
      </div>
    </>
  );
}
