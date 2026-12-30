import { ExternalLink, Headphones, MessageCircle, Send, X } from 'lucide-react';
import type { SiteSettings } from '../types';

export interface ContactChannel {
  id: 'whatsapp' | 'telegram' | 'discord';
  name: string;
  subtitle: string;
  href: string;
  icon: typeof MessageCircle;
  badgeClass: string;
  hoverClass: string;
}

export function safeExternalUrl(raw: string | undefined, fallback: string): string {
  const candidate = (raw || '').trim();
  if (!candidate) return fallback;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function getContactChannels(settings: SiteSettings): ContactChannel[] {
  return [
    {
      id: 'whatsapp',
      name: 'WhatsApp',
      subtitle: 'Chat with us directly',
      href: safeExternalUrl(settings.whatsappUrl, 'https://whatsapp.com'),
      icon: MessageCircle,
      badgeClass: 'bg-emerald-500 text-white shadow-emerald-500/25',
      hoverClass: 'hover:border-emerald-300 dark:hover:border-emerald-500/50 hover:bg-emerald-50/70 dark:hover:bg-emerald-500/10',
    },
    {
      id: 'telegram',
      name: 'Telegram',
      subtitle: 'Message on Telegram',
      href: safeExternalUrl(settings.telegramUrl, 'https://t.me'),
      icon: Send,
      badgeClass: 'bg-sky-500 text-white shadow-sky-500/25',
      hoverClass: 'hover:border-sky-300 dark:hover:border-sky-500/50 hover:bg-sky-50/70 dark:hover:bg-sky-500/10',
    },
    {
      id: 'discord',
      name: 'Discord',
      subtitle: 'Open a Discord ticket',
      href: safeExternalUrl(settings.discordUrl, 'https://discord.com'),
      icon: Headphones,
      badgeClass: 'bg-indigo-500 text-white shadow-indigo-500/25',
      hoverClass: 'hover:border-indigo-300 dark:hover:border-indigo-500/50 hover:bg-indigo-50/70 dark:hover:bg-indigo-500/10',
    },
  ];
}

/**
 * Returns dedicated Customer Support channels configured separately in Admin Panel,
 * falling back to the main social/community links if a support link is left blank.
 */
export function getSupportChannels(settings: SiteSettings): ContactChannel[] {
  return [
    {
      id: 'whatsapp',
      name: 'WhatsApp Support',
      subtitle: 'Instant support chat',
      href: safeExternalUrl(settings.supportWhatsappUrl, safeExternalUrl(settings.whatsappUrl, 'https://whatsapp.com')),
      icon: MessageCircle,
      badgeClass: 'bg-emerald-500 text-white shadow-emerald-500/25',
      hoverClass: 'hover:border-emerald-300 dark:hover:border-emerald-500/50 hover:bg-emerald-50/70 dark:hover:bg-emerald-500/10',
    },
    {
      id: 'telegram',
      name: 'Telegram Support',
      subtitle: 'Official support desk',
      href: safeExternalUrl(settings.supportTelegramUrl, safeExternalUrl(settings.telegramUrl, 'https://t.me')),
      icon: Send,
      badgeClass: 'bg-sky-500 text-white shadow-sky-500/25',
      hoverClass: 'hover:border-sky-300 dark:hover:border-sky-500/50 hover:bg-sky-50/70 dark:hover:bg-sky-500/10',
    },
    {
      id: 'discord',
      name: 'Discord Support',
      subtitle: 'Open a support ticket',
      href: safeExternalUrl(settings.supportDiscordUrl, safeExternalUrl(settings.discordUrl, 'https://discord.com')),
      icon: Headphones,
      badgeClass: 'bg-indigo-500 text-white shadow-indigo-500/25',
      hoverClass: 'hover:border-indigo-300 dark:hover:border-indigo-500/50 hover:bg-indigo-50/70 dark:hover:bg-indigo-500/10',
    },
  ];
}

interface ContactChannelModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  channels: ContactChannel[];
}

export function ContactChannelModal({
  open,
  onClose,
  title,
  subtitle,
  channels,
}: ContactChannelModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-3xl ac-card p-5 sm:p-6 animate-ac-fade"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
              {title}
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          {channels.map((ch) => {
            const Icon = ch.icon;
            return (
              <a
                key={ch.id}
                href={ch.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className={`flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0f172a]/80 p-3.5 transition ${ch.hoverClass}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-md ${ch.badgeClass}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                      {ch.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {ch.subtitle}
                    </p>
                  </div>
                </div>
                <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
              </a>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
