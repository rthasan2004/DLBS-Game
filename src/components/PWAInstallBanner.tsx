import React, { useEffect, useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);

  useEffect(() => {
    const rawUa = window.navigator.userAgent || '';
    const isAndroidWebView = /;\s*wv\)/i.test(rawUa);
    const isPackagedWrapper =
      isAndroidWebView ||
      document.referrer.startsWith('android-app://') ||
      Boolean((window as unknown as { Capacitor?: unknown; Android?: unknown }).Capacitor);
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
      isPackagedWrapper;
    setIsInstalled(isStandalone);

    const userAgent = rawUa.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(userAgent));

    try {
      setIsInIframe(window.self !== window.top);
    } catch {
      setIsInIframe(true);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    isInIframe,
    install,
  };
}

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) return;
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="flex items-center gap-1.5 rounded-lg bg-[#dce84f] hover:bg-[#e7f263] text-slate-950 px-2.5 py-1.5 text-[11px] font-black shadow-lg transition active:scale-95"
      >
        <Download className="w-3.5 h-3.5" />
        <span>অ্যাপ ইনস্টল</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#0e171b] border border-[#dce84f]/45 p-5 shadow-2xl text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-[#dce84f] text-slate-950 flex items-center justify-center">
                  <Smartphone className="w-4 h-4" />
                </span>
                <h3 className="text-base font-black text-[#dce84f]">DLBS অ্যাপ ইনস্টল করুন</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
                aria-label="বন্ধ করুন"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2 text-xs text-slate-200 leading-relaxed">
                <p className="flex items-center gap-1.5">
                  ১. Safari ব্রাউজারের নিচের <Share className="w-3.5 h-3.5 text-[#dce84f] inline" /> <strong>Share</strong> বাটনে চাপ দিন।
                </p>
                <p>
                  ২. নিচে স্ক্রল করে <strong>Add to Home Screen</strong> চাপুন।
                </p>
                <p>
                  ৩. উপরে <strong>Add</strong> চাপলেই ফোনে অ্যাপ হিসেবে সেভ হয়ে যাবে।
                </p>
              </div>
            ) : (
              <div className="space-y-2 text-xs text-slate-200 leading-relaxed">
                {isInIframe && (
                  <p className="rounded-lg bg-amber-500/15 border border-amber-400/35 px-3 py-2 text-amber-200 font-medium">
                    প্রিভিউ ফ্রেমের ভেতর সরাসরি ইনস্টল পপআপ ব্লক থাকে। অ্যাপটি <strong>Publish</strong> করে সরাসরি লিংক Chrome-এ খুলুন।
                  </p>
                )}
                <p>
                  ১. Android Chrome-এ ডান দিকের <strong>⋮ (থ্রি-ডট)</strong> মেনুতে চাপ দিন।
                </p>
                <p>
                  ২. <strong>Install app</strong> বা <strong>Add to Home screen</strong> চাপুন।
                </p>
                <p>
                  ৩. ডেস্কটপ Chrome/Edge-এ অ্যাড্রেস বারের ডানে থাকা <strong>Install</strong> আইকনে ক্লিক করুন।
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full rounded-xl bg-[#dce84f] hover:bg-[#e7f263] py-2 text-xs font-black text-slate-950"
            >
              বুঝেছি
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>অফলাইন মোড — ক্যাশ করা ডেটা থেকে চলছে</span>
    </div>
  );
};
