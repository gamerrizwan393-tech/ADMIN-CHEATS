import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed left-3 right-3 top-16 z-50 mx-auto flex max-w-md items-center justify-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white shadow-lg">
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>Offline mode — showing cached catalog data.</span>
    </div>
  );
}
