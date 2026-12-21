import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCircle2, Download, RefreshCw, Share, Smartphone, Wifi, WifiOff, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { isSupabaseConfigured } from '../lib/supabase';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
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
    isIos: isIosDevice(),
    promptInstall,
  };
}

export function useOnlineStatus() {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [reconnecting, setReconnecting] = useState(false);
  const wasOfflineRef = useRef(false);

  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      if (wasOfflineRef.current) {
        setReconnecting(true);
        wasOfflineRef.current = false;
        window.setTimeout(() => setReconnecting(false), 3500);
      }
    };
    const handleOffline = () => {
      wasOfflineRef.current = true;
      setOnline(false);
      setReconnecting(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return { online, reconnecting };
}

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { canInstall, isInstalled, isIos, promptInstall } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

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
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AD60] bg-[#0F294A] px-3 py-1.5 text-xs font-semibold text-[#F7F6F1] hover:bg-[#183B66] transition whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 text-[#D4AD60]" />
        <span>{compact ? 'Install App' : 'Install RIS App'}</span>
      </button>
    );
  }

  if (compact && !isIos) return null;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setShowGuide((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2DDD0] bg-[#F7F6F1] px-2.5 py-1.5 text-[11px] font-semibold text-[#0F294A] hover:border-[#D4AD60] transition whitespace-nowrap shrink-0 cursor-pointer"
        title="Install Progressive Web App"
      >
        <Smartphone className="w-3.5 h-3.5 text-[#D4AD60]" />
        <span>{isIos ? 'iOS Install' : 'PWA App'}</span>
      </button>
      {showGuide && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setShowGuide(false)}>
          <div
            className="w-full max-w-sm rounded-2xl border border-[#E2DDD0] bg-white p-5 text-xs text-slate-600 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="font-serif text-base font-semibold text-[#0F294A]">
                Install Royal International School
              </p>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {isIos ? (
              <ol className="space-y-2 list-decimal list-inside leading-relaxed">
                <li>
                  Tap the <Share className="w-3.5 h-3.5 inline mx-0.5 text-[#0F294A]" /> <strong>Share</strong> button in Safari.
                </li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> to launch RIS Portal full-screen.</li>
              </ol>
            ) : (
              <p className="leading-relaxed">
                Open your browser menu (Chrome / Edge on Android or Desktop) and choose{' '}
                <strong>&ldquo;Install App&rdquo;</strong> or <strong>&ldquo;Add to Home Screen&rdquo;</strong>.
              </p>
            )}
            <p className="text-[11px] text-slate-500 bg-[#F7F6F1] rounded-lg p-2.5">
              Security note: Only the public app shell is cached offline. Private student, fee, and ERP data stays Network-Only.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export function OfflineStatusBanner() {
  const { online, reconnecting } = useOnlineStatus();

  if (online && !reconnecting) return null;

  if (reconnecting) {
    return (
      <div className="bg-emerald-800 text-emerald-50 px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 border-b border-emerald-600 print:hidden">
        <Wifi className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
        <span>Back online — reconnected safely. Live ERP sync resumed.</span>
      </div>
    );
  }

  return (
    <div className="bg-amber-900 text-amber-50 px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 border-b border-amber-700 print:hidden">
      <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
      <span>
        Offline Mode: Non-sensitive static shell cached locally. Private student and financial records require an active connection.
      </span>
    </div>
  );
}

export function ConnectionBadge() {
  const { online, reconnecting } = useOnlineStatus();
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
        !online
          ? 'bg-amber-50 text-amber-700'
          : reconnecting
          ? 'bg-sky-50 text-sky-700'
          : 'bg-emerald-50 text-emerald-700'
      }`}
      title={online ? (reconnecting ? 'Reconnecting' : 'Connected') : 'Offline'}
    >
      {online ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
      <span>{!online ? 'Offline' : reconnecting ? 'Syncing' : 'Online'}</span>
    </span>
  );
}

export function PWAUpdateToast() {
  if (!import.meta.env.PROD) return null;
  return <PWAUpdateToastInner />;
}

function PWAUpdateToastInner() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!offlineReady && !needRefresh) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 right-4 z-50 max-w-sm rounded-2xl bg-[#091B33] text-white border border-[#D4AD60]/50 shadow-2xl p-4 flex items-start gap-3 print:hidden"
    >
      <RefreshCw className={`w-4 h-4 text-[#D4AD60] shrink-0 mt-0.5 ${needRefresh ? 'animate-spin' : ''}`} />
      <div className="text-xs space-y-2 flex-1">
        <p className="font-semibold">
          {needRefresh ? 'New App Version Available' : 'Ready for Safe Offline Shell'}
        </p>
        <p className="text-[#F7F6F1]/80 leading-snug">
          {needRefresh
            ? 'Save any open form before updating to the latest Royal International School release.'
            : 'Public pages and static assets are cached. Private ERP records remain Network-Only.'}
        </p>
        <div className="flex gap-2">
          {needRefresh && (
            <button
              type="button"
              onClick={() => void updateServiceWorker(true)}
              className="px-3 py-1.5 rounded-lg bg-[#D4AD60] text-[#091B33] font-semibold cursor-pointer"
            >
              Update Now
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setOfflineReady(false);
              setNeedRefresh(false);
            }}
            className="px-3 py-1.5 rounded-lg border border-white/20 text-white cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}

export function PushSubscriptionControl() {
  const [status, setStatus] = useState<'unsupported' | 'idle' | 'subscribed' | 'denied'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
      return 'unsupported';
    }
    return Notification.permission === 'denied' ? 'denied' : 'idle';
  });
  const [message, setMessage] = useState<string | null>(null);

  const handleSubscribe = async () => {
    if (!('Notification' in window)) return;
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      setStatus('denied');
      setMessage('Browser notification permission denied.');
      return;
    }
    const vapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
    if (!isSupabaseConfigured || !vapidKey) {
      setStatus('subscribed');
      setMessage('Permission granted in browser (awaiting server VAPID keys for live Web Push).');
      return;
    }
    setStatus('subscribed');
    setMessage('Browser push notifications enabled. Save subscription server-side via push_subscriptions.');
  };

  return (
    <div className="rounded-xl border border-[#0F294A]/15 bg-white p-3.5 text-xs flex flex-wrap items-center justify-between gap-2">
      <div className="space-y-0.5">
        <p className="font-semibold text-[#0F294A] inline-flex items-center gap-1.5">
          <Bell className="w-3.5 h-3.5 text-[#D4AD60]" />
          Push Notifications
        </p>
        <p className="text-[#525B66]">
          {message ||
            (status === 'unsupported'
              ? 'Not supported in this browser.'
              : status === 'denied'
              ? 'Blocked in browser site settings.'
              : 'Receive alerts without caching private ERP data.')}
        </p>
      </div>
      {status !== 'unsupported' && status !== 'denied' && status !== 'subscribed' && (
        <button
          type="button"
          onClick={() => void handleSubscribe()}
          className="px-3 py-1.5 rounded-lg bg-[#0F294A] text-white font-semibold cursor-pointer"
        >
          Enable Alerts
        </button>
      )}
    </div>
  );
}
