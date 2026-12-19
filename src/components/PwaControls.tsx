import { useEffect, useState } from 'react';
import { Download, Wifi, WifiOff, CheckCircle2, Smartphone } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const checkStandalone = () =>
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as { standalone?: boolean }).standalone);

    if (checkStandalone()) {
      setIsInstalled(true);
    }

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const promptInstall = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    return outcome === 'accepted';
  };

  return {
    canInstall: Boolean(deferredPrompt) && !isInstalled,
    isInstalled,
    promptInstall,
  };
}

export function useOnlineStatus() {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return online;
}

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { canInstall, isInstalled, promptInstall } = usePWAInstall();
  const [showHint, setShowHint] = useState(false);

  if (isInstalled) {
    return compact ? null : (
      <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5" />
        App Installed
      </span>
    );
  }

  if (canInstall) {
    return (
      <button
        type="button"
        onClick={() => void promptInstall()}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AD60] bg-[#0F294A] px-3 py-1.5 text-xs font-semibold text-[#F7F6F1] hover:bg-[#183B66] transition whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5 text-[#D4AD60]" />
        <span>{compact ? 'Install App' : 'Install RIS App'}</span>
      </button>
    );
  }

  if (compact) return null;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setShowHint((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2DDD0] bg-[#F7F6F1] px-2.5 py-1.5 text-[11px] font-semibold text-[#0F294A] hover:border-[#D4AD60] transition whitespace-nowrap shrink-0"
        title="Install Progressive Web App"
      >
        <Smartphone className="w-3.5 h-3.5 text-[#D4AD60]" />
        <span>PWA App</span>
      </button>
      {showHint && (
        <div className="absolute right-0 top-full mt-2 w-72 rounded-xl border border-[#E2DDD0] bg-white p-3 text-xs text-slate-600 shadow-lg z-50">
          <p className="font-semibold text-[#0F294A] mb-1">Install Royal International School</p>
          <p className="leading-relaxed">
            Use your browser menu (&ldquo;Install App&rdquo; or &ldquo;Add to Home Screen&rdquo;) to install RIS ERP as an app. Sensitive student and financial data stays uncached for security.
          </p>
        </div>
      )}
    </div>
  );
}

export function OfflineStatusBanner() {
  const online = useOnlineStatus();

  if (online) return null;

  return (
    <div className="bg-amber-900 text-amber-50 px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 border-b border-amber-700 print:hidden">
      <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
      <span>
        Offline Mode: Static school shell cached locally. Live database sync and financial records are protected and require an active connection.
      </span>
    </div>
  );
}

export function ConnectionBadge() {
  const online = useOnlineStatus();
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
        online ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
      }`}
      title={online ? 'Connected' : 'Offline'}
    >
      {online ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
      <span>{online ? 'Online' : 'Offline'}</span>
    </span>
  );
}
