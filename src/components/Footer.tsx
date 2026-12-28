import { ArrowRight, ChevronRight, Globe, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useMarketplace } from '../hooks/useMarketplace';
import { BrandEmblem } from './BrandLogo';

export function Footer() {
  const { settings } = useMarketplace();
  const socials = [
    { label: 'Facebook', href: settings.facebookUrl || 'https://facebook.com', short: 'FB' },
    { label: 'Instagram', href: settings.instagramUrl || 'https://instagram.com', short: 'IG' },
    { label: 'YouTube', href: settings.youtubeUrl || 'https://youtube.com', short: 'YT' },
    { label: 'Telegram', href: settings.telegramUrl || 'https://t.me', short: 'TG' },
    { label: 'WhatsApp', href: settings.whatsappUrl || 'https://whatsapp.com', short: 'WA' },
    { label: 'Discord', href: settings.discordUrl || 'https://discord.com', short: 'DC' },
  ];

  return (
    <footer className="mt-10 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1528] pb-28 pt-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          {/* Brand Column */}
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <BrandEmblem size={42} logoUrl={settings.logoUrl} />
              <div>
                <div className="font-display text-xl font-extrabold tracking-tight leading-none text-slate-900 dark:text-white">
                  ADMIN <span className="text-[#e11d2e]">CHEATS</span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{settings.tagline}</p>
              </div>
            </div>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 max-w-sm leading-relaxed">
              Choose a gaming product or digital license, select your package duration, and track every purchase together in one account.
            </p>
            <a
              href="#top"
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-red-200 dark:border-red-500/30 bg-red-50/70 dark:bg-red-500/10 px-3.5 py-1.5 text-xs font-semibold text-[#e11d2e] dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-500/20 transition"
            >
              <Globe className="h-3.5 w-3.5" />
              {settings.domainLabel}
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* Explore Column */}
          <div className="md:col-span-3">
            <h4 className="font-display text-xs font-extrabold tracking-wider text-slate-900 dark:text-white uppercase">
              Explore
            </h4>
            <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800/80">
              <li>
                <Link to="/categories" className="flex items-center justify-between py-2.5 text-sm text-slate-600 dark:text-slate-300 hover:text-[#e11d2e] transition">
                  <span>Browse Products</span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </Link>
              </li>
              <li>
                <Link to="/tutorial" className="flex items-center justify-between py-2.5 text-sm text-slate-600 dark:text-slate-300 hover:text-[#e11d2e] transition">
                  <span>Guides & Tutorials</span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </Link>
              </li>
            </ul>
          </div>

          {/* Your Account Column */}
          <div className="md:col-span-4">
            <h4 className="font-display text-xs font-extrabold tracking-wider text-slate-900 dark:text-white uppercase">
              Your Account
            </h4>
            <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800/80">
              <li>
                <Link to="/account" className="flex items-center justify-between py-2.5 text-sm text-slate-600 dark:text-slate-300 hover:text-[#e11d2e] transition">
                  <span>My Account</span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </Link>
              </li>
              <li>
                <Link to="/history" className="flex items-center justify-between py-2.5 text-sm text-slate-600 dark:text-slate-300 hover:text-[#e11d2e] transition">
                  <span>Order History</span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </Link>
              </li>
              <li>
                <Link to="/support" className="flex items-center justify-between py-2.5 text-sm text-slate-600 dark:text-slate-300 hover:text-[#e11d2e] transition">
                  <span>Customer Support</span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Payment & Order Updates Callout */}
        <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-red-200/70 dark:border-red-500/25 bg-red-50/75 dark:bg-red-500/10 p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-slate-900 text-[#e11d2e] shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">Payment & order updates</p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Track license delivery, status changes, and reward credits in Order History.
              </p>
            </div>
          </div>
          <Link
            to="/history"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#e11d2e] px-5 text-xs font-bold text-white shadow-sm hover:bg-red-600 transition whitespace-nowrap"
          >
            View History
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Copyright + Social Links */}
        <div className="mt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-t border-slate-100 dark:border-slate-800 pt-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            <p className="font-semibold text-slate-700 dark:text-slate-300">
              © {new Date().getFullYear()} ADMIN CHEATS. All rights reserved.
            </p>
            <p className="mt-0.5">{settings.domainLabel}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {socials.map((s) => (
              <a
                key={s.label}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={s.label}
                title={s.label}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[10px] font-extrabold text-slate-700 dark:text-slate-200 hover:border-[#e11d2e] hover:text-[#e11d2e] transition"
              >
                {s.short}
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
