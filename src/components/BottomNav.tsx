import { History, Home, Phone, PlaySquare, Plus, User } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

export function BottomNav() {
  const { pathname } = useLocation();

  const isActive = (target: string) => {
    if (target === '/') return pathname === '/' || pathname.startsWith('/product/');
    return pathname === target || pathname.startsWith(`${target}/`);
  };

  return (
    <>
      {/* Floating Support Trigger matching screenshots */}
      <Link
        to="/support"
        className="fixed bottom-[82px] right-3.5 sm:right-6 z-40 inline-flex items-center gap-2 group focus-visible:outline-none"
        aria-label="Customer support - Need help?"
      >
        <span className="rounded-xl bg-[#e11d2e] px-3 py-1.5 text-xs font-bold text-white shadow-lg shadow-red-600/30 transition-transform group-hover:scale-105 whitespace-nowrap">
          Need help?
        </span>
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#e11d2e] text-white shadow-xl shadow-red-600/35 ring-2 ring-white/80 dark:ring-slate-900 transition-transform group-hover:scale-105">
          <Phone className="h-5 w-5 fill-current" />
        </span>
      </Link>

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
