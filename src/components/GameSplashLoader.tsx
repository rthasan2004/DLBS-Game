import React, { useEffect, useRef, useState } from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import {
  getGlbProgressSnapshot,
  subscribeGlbProgress,
  type GlbProgressSnapshot,
} from '../game/glbProgress';

interface GameSplashLoaderProps {
  onReady: () => void;
}

function formatBytesMb(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

function formatSpeed(bps: number, fromCache: boolean, isOnline: boolean): string {
  if (!isOnline) return 'অফলাইন মোড';
  if (fromCache) return 'ক্যাশ থেকে প্রস্তুত';
  if (bps <= 0) return 'সংযোগ যাচাই...';
  if (bps >= 1024 * 1024) {
    return `${(bps / (1024 * 1024)).toFixed(1)} MB/s`;
  }
  return `${Math.max(1, Math.round(bps / 1024))} KB/s`;
}

export const GameSplashLoader: React.FC<GameSplashLoaderProps> = ({ onReady }) => {
  const [snap, setSnap] = useState<GlbProgressSnapshot>(() => getGlbProgressSnapshot());
  const [displayPct, setDisplayPct] = useState<number>(() => getGlbProgressSnapshot().percent);
  const [fadingOut, setFadingOut] = useState(false);
  const [stalled, setStalled] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const targetPctRef = useRef(snap.percent);
  const finishedRef = useRef(false);
  const lastMoveAtRef = useRef(Date.now());
  const lastBytesRef = useRef(snap.loadedBytes);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    return subscribeGlbProgress((next) => {
      setSnap(next);
      targetPctRef.current = next.percent;
      if (next.loadedBytes > lastBytesRef.current) {
        lastBytesRef.current = next.loadedBytes;
        lastMoveAtRef.current = Date.now();
        setStalled(false);
      }
    });
  }, []);

  // Watchdog so users with broken/offline network can always enter cleanly
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!navigator.onLine || Date.now() - lastMoveAtRef.current > 14_000) {
        setStalled(true);
      }
    }, 1500);
    return () => window.clearInterval(id);
  }, []);

  // Smooth visual glide toward actual downloaded percentage (never exceeds real bytes)
  useEffect(() => {
    let raf = 0;
    const step = () => {
      setDisplayPct((prev) => {
        const target = targetPctRef.current;
        if (Math.abs(target - prev) < 0.25) return target;
        const speed = target >= 100 ? 0.28 : 0.16;
        return prev + (target - prev) * speed;
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (!snap.ready || finishedRef.current) return;
    if (displayPct < 99.4) return;
    finishedRef.current = true;
    const t1 = window.setTimeout(() => setFadingOut(true), 180);
    const t2 = window.setTimeout(() => onReady(), 460);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [snap.ready, displayPct, onReady]);

  const roundedPct = Math.min(100, Math.round(displayPct));

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b1215] px-6 text-white transition-opacity duration-300 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle studio ambient glow */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-1/3 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#dce84f]/10 blur-3xl" />
        <div className="absolute left-1/2 bottom-1/4 h-64 w-64 -translate-x-1/2 rounded-full bg-emerald-500/10 blur-3xl" />
      </div>

      <div className="relative z-10 flex w-full max-w-md flex-col items-center">
        {/* Game Logo */}
        <div className="mb-5 h-24 w-24 overflow-hidden rounded-3xl border border-[#dce84f]/40 bg-[#131f26] shadow-[0_12px_40px_rgba(220,232,79,0.18)] sm:h-28 sm:w-28">
          <img
            src="/pwa-512x512.png"
            alt="DLBS"
            className="h-full w-full object-cover"
          />
        </div>

        <h1 className="font-display text-center text-xl font-extrabold tracking-wide text-white sm:text-2xl">
          <span className="text-[#dce84f]">D.LINK</span> BUS SIMULATOR
        </h1>
        <p className="mt-1 text-center text-xs text-slate-400 sm:text-sm">
          ধামরাই ঢুলিভিটা – গুলিস্তান · ৩ডি বাস ও রিকশা
        </p>

        {/* Network-speed-driven Loading Bar ("লোডিং দাগ") */}
        <div className="mt-8 w-full rounded-2xl border border-white/10 bg-[#111c22]/90 p-4 shadow-2xl">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">
              {snap.ready ? 'গেম প্রস্তুত হচ্ছে...' : 'রিসোর্স লোড হচ্ছে...'}
            </span>
            <span className="font-mono text-sm font-bold text-[#dce84f]">
              {roundedPct}%
            </span>
          </div>

          <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-[#091014] p-0.5 ring-1 ring-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#a3e635] via-[#dce84f] to-[#34d399] shadow-[0_0_14px_rgba(220,232,79,0.55)] transition-[width] duration-75 ease-out"
              style={{ width: `${Math.max(3, displayPct)}%` }}
            />
          </div>

          <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
            <span className="font-mono">
              {formatBytesMb(snap.loadedBytes)} / {formatBytesMb(snap.totalBytes)}
            </span>
            <span className="flex items-center gap-1.5 font-mono text-emerald-300">
              {isOnline ? (
                <Wifi className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <WifiOff className="h-3.5 w-3.5 text-amber-400" />
              )}
              <span>{formatSpeed(snap.speedBps, snap.fromCache, isOnline)}</span>
            </span>
          </div>
        </div>

        {stalled && !snap.ready && (
          <button
            type="button"
            onClick={() => {
              if (finishedRef.current) return;
              finishedRef.current = true;
              onReady();
            }}
            className="mt-4 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/10"
          >
            সরাসরি প্রবেশ করুন
          </button>
        )}
      </div>
    </div>
  );
};
