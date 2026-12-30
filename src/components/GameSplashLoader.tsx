import React, { useEffect, useRef, useState } from 'react';
import {
  getGlbProgressSnapshot,
  subscribeGlbProgress,
  type GlbProgressSnapshot,
} from '../game/glbProgress';

interface GameSplashLoaderProps {
  onReady: () => void;
}

export const GameSplashLoader: React.FC<GameSplashLoaderProps> = ({ onReady }) => {
  const [snap, setSnap] = useState<GlbProgressSnapshot>(() => getGlbProgressSnapshot());
  const [displayPct, setDisplayPct] = useState<number>(() => getGlbProgressSnapshot().percent);
  const [fadingOut, setFadingOut] = useState(false);
  const [stalled, setStalled] = useState(false);

  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  const targetPctRef = useRef(snap.percent);
  const finishedRef = useRef(false);
  const lastMoveAtRef = useRef(Date.now());
  const lastBytesRef = useRef(snap.loadedBytes);
  const finishTimerRef = useRef<number | null>(null);
  const fadeTimerRef = useRef<number | null>(null);

  const triggerFinish = useRef(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    targetPctRef.current = 100;
    setDisplayPct(100);
    // Start fade-out immediately and enter the game right after the quick transition
    fadeTimerRef.current = window.setTimeout(() => setFadingOut(true), 40);
    finishTimerRef.current = window.setTimeout(() => onReadyRef.current(), 240);
  });

  useEffect(() => {
    return () => {
      if (fadeTimerRef.current !== null) window.clearTimeout(fadeTimerRef.current);
      if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);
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
      if (next.ready) {
        triggerFinish.current();
      }
    });
  }, []);

  // Watchdog: if offline or stalled after 8s, show quick Enter button;
  // if bytes already hit >=99% and GLB parsing takes too long, enter cleanly after 1.5s
  useEffect(() => {
    const id = window.setInterval(() => {
      if (finishedRef.current) return;
      const idleMs = Date.now() - lastMoveAtRef.current;
      if (targetPctRef.current >= 99 && idleMs > 1500) {
        triggerFinish.current();
        return;
      }
      if (!navigator.onLine || idleMs > 8000) {
        setStalled(true);
      }
    }, 500);
    return () => window.clearInterval(id);
  }, []);

  // Fast, smooth glide toward actual downloaded percentage
  useEffect(() => {
    let raf = 0;
    const step = () => {
      if (finishedRef.current) return;
      setDisplayPct((prev) => {
        const target = targetPctRef.current;
        if (Math.abs(target - prev) < 0.25) return target;
        const speed = target >= 99 ? 0.45 : 0.25;
        return prev + (target - prev) * speed;
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  const roundedPct = Math.min(100, Math.round(displayPct));

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b1215] px-6 text-white transition-opacity duration-200 ${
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

        {/* Clean Loading Bar: English label + % only */}
        <div className="mt-8 w-full rounded-2xl border border-white/10 bg-[#111c22]/90 p-4 shadow-2xl">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">
              {snap.ready || roundedPct >= 100 ? 'Preparing game...' : 'Loading...'}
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
        </div>

        {stalled && !snap.ready && (
          <button
            type="button"
            onClick={() => triggerFinish.current()}
            className="mt-4 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/10"
          >
            Enter
          </button>
        )}
      </div>
    </div>
  );
};
