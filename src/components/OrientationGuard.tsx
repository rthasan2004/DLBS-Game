import { useEffect, useState } from 'react';

async function tryNativeLandscapeLock(): Promise<void> {
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: 'landscape' | 'landscape-primary') => Promise<void>;
    };
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape').catch(() => {});
    }
  } catch {
    // Browser/WebView without orientation lock support falls back to CSS 90deg landscape rotation
  }
}

export function toLandscapeDragDelta(dxRaw: number, dyRaw: number): [number, number] {
  if (typeof document !== 'undefined' && document.documentElement.dataset.cssLandscape === '1') {
    return [dyRaw, -dxRaw];
  }
  return [dxRaw, dyRaw];
}

/**
 * Forces the game into landscape immediately on entry with zero prompt or buttons:
 * - Attempts native Screen Orientation API lock (works in PWA standalone / APK / TWA)
 * - Falls back automatically to 90deg CSS landscape rotation whenever a mobile viewport stays portrait
 */
export function useAutoLandscape(): boolean {
  const [isCssLandscape, setIsCssLandscape] = useState(false);

  useEffect(() => {
    const compute = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const isMobileOrTouch =
        w <= 920 ||
        (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) ||
        navigator.maxTouchPoints > 0;
      const active = h > w && isMobileOrTouch;
      document.documentElement.dataset.cssLandscape = active ? '1' : '0';
      setIsCssLandscape(active);
    };

    compute();
    window.addEventListener('resize', compute);
    window.addEventListener('orientationchange', compute);

    void tryNativeLandscapeLock();
    const onFirstGesture = () => {
      void tryNativeLandscapeLock();
    };
    window.addEventListener('pointerdown', onFirstGesture, { once: true });

    return () => {
      delete document.documentElement.dataset.cssLandscape;
      window.removeEventListener('resize', compute);
      window.removeEventListener('orientationchange', compute);
      window.removeEventListener('pointerdown', onFirstGesture);
    };
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
    });
    return () => cancelAnimationFrame(raf);
  }, [isCssLandscape]);

  return isCssLandscape;
}
