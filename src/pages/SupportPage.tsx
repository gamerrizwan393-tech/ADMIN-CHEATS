import React, { useState } from 'react';
import { Check, CheckCircle2, Copy, Headphones, Mail, MessageCircle, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { safeExternalUrl } from '../components/ContactChannels';
import { useAuth } from '../hooks/useAuth';
import { useMarketplace } from '../hooks/useMarketplace';

export function SupportPage() {
  const { profile } = useAuth();
  const { settings, tickets, submitSupportTicket } = useMarketplace();
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const channels = [
    { name: 'WhatsApp', sub: 'Instant support chat', href: safeExternalUrl(settings.supportWhatsappUrl, safeExternalUrl(settings.whatsappUrl, 'https://whatsapp.com')), icon: MessageCircle, cls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' },
    { name: 'Telegram', sub: 'Official channel & desk', href: safeExternalUrl(settings.supportTelegramUrl, safeExternalUrl(settings.telegramUrl, 'https://t.me')), icon: Send, cls: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300' },
    { name: 'Discord', sub: 'Community ticket room', href: safeExternalUrl(settings.supportDiscordUrl, safeExternalUrl(settings.discordUrl, 'https://discord.com')), icon: Headphones, cls: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300' },
    { name: 'Email', sub: settings.supportEmail || 'support@admincheats.store', href: `mailto:${(settings.supportEmail || 'support@admincheats.store').trim()}`, icon: Mail, cls: 'bg-red-50 text-[#e11d2e] dark:bg-red-500/15 dark:text-red-300' },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess(false);
    if (!profile) {
      setError('Please sign in first to submit a support request.');
      return;
    }
    if (subject.trim().length < 2 || message.trim().length < 5) {
      setError('Please enter a subject and message (at least 5 characters).');
      return;
    }
    setSubmitting(true);
    try {
      await submitSupportTicket(subject, message);
      setSubject('');
      setMessage('');
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send support ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5 animate-ac-fade">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">Customer Support</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Reach the ADMIN CHEATS team directly or open a ticket tied to your Support ID.
        </p>
      </div>

      {/* Direct Support Channels */}
      <div className="grid grid-cols-2 gap-3">
        {channels.map((c) => {
          const Icon = c.icon;
          return (
            <a
              key={c.name}
              href={c.href}
              target={c.href.startsWith('http') ? '_blank' : undefined}
              rel={c.href.startsWith('http') ? 'noopener noreferrer' : undefined}
              className="ac-card flex items-center gap-3 rounded-2xl p-3.5 hover:-translate-y-0.5 transition"
            >
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${c.cls}`}>
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white">{c.name}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{c.sub}</p>
              </div>
            </a>
          );
        })}
      </div>

      {/* Submit Ticket Form */}
      <div className="ac-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">Submit a Request</h2>
          {profile && (
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(profile.supportId);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1500);
                } catch {
                  setCopied(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 font-mono text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              {profile.supportId}
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>

        {!profile ? (
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/70 p-4 text-sm text-slate-600 dark:text-slate-300 flex items-center justify-between gap-3">
            <span>Sign in to link tickets with your Support ID.</span>
            <Link to="/login" className="rounded-xl ac-btn-gradient px-4 py-2 text-xs font-bold text-white whitespace-nowrap">
              Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Subject</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Order delay, key help, or account question"
                className="h-11 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Message</label>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe your issue and include your Order ID if relevant..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            {error && <p className="text-xs font-semibold text-red-600 dark:text-red-400">{error}</p>}
            {success && (
              <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                Support request submitted! Check status below.
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="h-11 w-full rounded-xl ac-btn-gradient text-sm font-bold text-white"
            >
              {submitting ? 'Submitting...' : 'Submit Request'}
            </button>
          </form>
        )}
      </div>

      {/* My Recent Support Requests */}
      {profile && tickets.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">Your Tickets</h3>
          {tickets.map((t) => (
            <div key={t.id} className="ac-card rounded-2xl p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-sm text-slate-900 dark:text-white">{t.subject}</p>
                <span className="rounded-full bg-blue-100 dark:bg-blue-500/20 px-2.5 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-300">
                  {t.status}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">{t.message}</p>
              {t.adminReply && (
                <div className="mt-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 p-2.5 text-xs text-emerald-800 dark:text-emerald-200">
                  <strong>Support Reply:</strong> {t.adminReply}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
