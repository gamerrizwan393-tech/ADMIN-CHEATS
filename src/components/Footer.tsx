import { ArrowRight, ChevronRight, Globe } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useMarketplace } from '../hooks/useMarketplace';
import { BrandEmblem } from './BrandLogo';
import { getSupportChannels, safeExternalUrl } from './ContactChannels';

export function Footer() {
  const { settings } = useMarketplace();
  const siteName = settings.siteName?.trim() || 'ADMIN CHEATS';
  const parts = siteName.split(' ');
  const firstWord = parts.slice(0, -1).join(' ') || siteName;
  const lastWord = parts.length > 1 ? parts[parts.length - 1] : '';

  const socials = [
    { label: 'Facebook', href: safeExternalUrl(settings.facebookUrl, ''), short: 'FB' },
    { label: 'Instagram', href: safeExternalUrl(settings.instagramUrl, ''), short: 'IG' },
    { label: 'YouTube', href: safeExternalUrl(settings.youtubeUrl, ''), short: 'YT' },
    { label: 'Telegram', href: safeExternalUrl(settings.telegramUrl, ''), short: 'TG' },
    { label: 'WhatsApp', href: safeExternalUrl(settings.whatsappUrl, ''), short: 'WA' },
    { label: 'Discord', href: safeExternalUrl(settings.discordUrl, ''), short: 'DC' },
  ].filter((s): s is { label: string; href: string; short: string } => Boolean(s.href));

  const supportChannels = getSupportChannels(settings);

  const footerDescription =
    settings.footerDescription?.trim() ||
    'Choose a gaming product or digital license, select your package duration, and track every purchase together in one account.';

  const copyrightLine =
    settings.copyrightText?.trim() || `© ${new Date().getFullYear()} ${siteName}. All rights reserved.`;

  return (
    <footer className="mt-10 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1528] pb-36 md:pb-12 pt-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          {/* Brand Column */}
          <div className="md:col-span-4">
            <div className="flex items-center gap-3">
              <BrandEmblem size={42} logoUrl={settings.logoUrl} alt={siteName} />
              <div>
                <div className="font-display text-xl font-extrabold tracking-tight leading-none text-slate-900 dark:text-white">
                  {lastWord ? (
                    <>
                      {firstWord} <span className="text-[#e11d2e]">{lastWord}</span>
                    </>
                  ) : (
                    siteName
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{settings.tagline}</p>
              </div>
            </div>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 max-w-sm leading-relaxed">
              {footerDescription}
            </p>
            {settings.domainLabel?.trim() && (
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="mt-4 inline-flex items-center gap-2 rounded-full border border-red-200 dark:border-red-500/30 bg-red-50/70 dark:bg-red-500/10 px-3.5 py-1.5 text-xs font-semibold text-[#e11d2e] dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-500/20 transition"
              >
                <Globe className="h-3.5 w-3.5" />
                {settings.domainLabel}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Explore Column */}
          <div className="md:col-span-2">
            <h4 className="font-display text-xs font-extrabold tracking-wider text-slate-900 dark:text-white uppercase">
              {settings.footerExploreTitle?.trim() || 'Explore'}
            </h4>
            <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800/80">
              <li>
                <Link to="/categories" className="flex items-center justify-between py-2.5 text-sm text-slate-600 dark:text-slate-300 hover:text-[#e11d2e] transition">
                  <span>{settings.footerBrowseLabel?.trim() || 'Browse Products'}</span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </Link>
              </li>
              <li>
                <Link to="/tutorial" className="flex items-center justify-between py-2.5 text-sm text-slate-600 dark:text-slate-300 hover:text-[#e11d2e] transition">
                  <span>{settings.footerTutorialsLabel?.trim() || 'Guides & Tutorials'}</span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </Link>
              </li>
            </ul>
          </div>

          {/* Your Account Column */}
          <div className="md:col-span-3">
            <h4 className="font-display text-xs font-extrabold tracking-wider text-slate-900 dark:text-white uppercase">
              {settings.footerAccountTitle?.trim() || 'Your Account'}
            </h4>
            <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800/80">
              <li>
                <Link to="/account" className="flex items-center justify-between py-2.5 text-sm text-slate-600 dark:text-slate-300 hover:text-[#e11d2e] transition">
                  <span>{settings.footerAccountLabel?.trim() || 'My Account'}</span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </Link>
              </li>
              <li>
                <Link to="/history" className="flex items-center justify-between py-2.5 text-sm text-slate-600 dark:text-slate-300 hover:text-[#e11d2e] transition">
                  <span>{settings.footerOrdersLabel?.trim() || 'Order History'}</span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </Link>
              </li>
              <li>
                <Link to="/add-money" className="flex items-center justify-between py-2.5 text-sm text-slate-600 dark:text-slate-300 hover:text-[#e11d2e] transition">
                  <span>Add Money / Wallet</span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </Link>
              </li>
            </ul>
          </div>

          {/* Dedicated Support Column */}
          <div className="md:col-span-3">
            <h4 className="font-display text-xs font-extrabold tracking-wider text-slate-900 dark:text-white uppercase">
              Support
            </h4>
            <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800/80">
              <li>
                <Link to="/support" className="flex items-center justify-between py-2.5 text-sm font-semibold text-[#e11d2e] dark:text-red-400 hover:underline transition">
                  <span>{settings.footerSupportLabel?.trim() || 'Customer Support'}</span>
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </li>
              {supportChannels.map((ch) => (
                <li key={ch.id}>
                  <a
                    href={ch.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between py-2.5 text-sm text-slate-600 dark:text-slate-300 hover:text-[#e11d2e] transition"
                  >
                    <span>{ch.name}</span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Copyright + Social Links */}
        <div className="mt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-t border-slate-100 dark:border-slate-800 pt-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            <p className="font-semibold text-slate-700 dark:text-slate-300">
              {copyrightLine}
            </p>
            {settings.domainLabel?.trim() && <p className="mt-0.5">{settings.domainLabel}</p>}
          </div>
          {socials.length > 0 && (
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
          )}
        </div>
      </div>
    </footer>
  );
}
