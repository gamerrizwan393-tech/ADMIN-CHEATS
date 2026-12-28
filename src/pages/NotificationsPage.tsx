import { Bell, CheckCheck, Diamond, Megaphone, Package } from 'lucide-react';
import { useMarketplace } from '../hooks/useMarketplace';

export function NotificationsPage() {
  const { notifications, unreadNotificationsCount, markNotificationRead, markAllNotificationsRead } = useMarketplace();

  const iconFor = (type: string) => {
    switch (type) {
      case 'order':
        return <Package className="h-4 w-4 text-blue-600 dark:text-blue-300" />;
      case 'reward':
        return <Diamond className="h-4 w-4 text-amber-600 dark:text-amber-300" />;
      default:
        return <Megaphone className="h-4 w-4 text-[#e11d2e]" />;
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4 animate-ac-fade">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">Notifications</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Order updates, reward credits, and marketplace announcements.
          </p>
        </div>
        {unreadNotificationsCount > 0 && (
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap"
          >
            <CheckCheck className="h-4 w-4" />
            Mark all read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="ac-card rounded-3xl p-10 text-center">
          <Bell className="mx-auto h-9 w-9 text-slate-400" />
          <p className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">You&apos;re all caught up</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => markNotificationRead(n.id)}
              className={`ac-card flex w-full items-start gap-3 rounded-2xl p-4 text-left transition ${
                n.read ? 'opacity-75' : 'border-blue-300 dark:border-blue-500/40'
              }`}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
                {iconFor(n.type)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</p>
                  {!n.read && <span className="h-2 w-2 shrink-0 rounded-full bg-[#e11d2e]" />}
                </div>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
