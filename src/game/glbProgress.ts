import type { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

interface TrackedAssetEntry {
  loaded: number;
  total: number;
  done: boolean;
}

export interface GlbProgressSnapshot {
  loadedBytes: number;
  totalBytes: number;
  percent: number;
  speedBps: number;
  ready: boolean;
  fromCache: boolean;
}

const CORE_STARTUP_GLBS: Record<string, number> = {
  '/assets/custom_bus.glb': 3_027_560,
  '/assets/custom_bus_2.glb': 6_296_316,
  '/assets/custom_bus_city_buildings.glb': 452_604,
  '/assets/custom_bus_stop.glb': 1_974_452,
  '/assets/custom_rickshaw_1.glb': 1_691_020,
  '/assets/custom_rickshaw_2.glb': 1_918_956,
  '/assets/custom_rickshaw_3.glb': 4_843_360,
  '/assets/custom_rickshaw_4.glb': 3_148_236,
};

const entries = new Map<string, TrackedAssetEntry>();
for (const [url, size] of Object.entries(CORE_STARTUP_GLBS)) {
  entries.set(url, { loaded: 0, total: size, done: false });
}

const listeners = new Set<(snap: GlbProgressSnapshot) => void>();
const speedSamples: Array<{ t: number; bytes: number }> = [];
const startTimeMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
let lastLoadedSum = 0;

function computeSnapshot(): GlbProgressSnapshot {
  let loadedBytes = 0;
  let totalBytes = 0;
  let allDone = true;

  for (const entry of entries.values()) {
    totalBytes += entry.total;
    loadedBytes += entry.done ? entry.total : Math.min(entry.loaded, entry.total);
    if (!entry.done) allDone = false;
  }

  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (loadedBytes > lastLoadedSum) {
    speedSamples.push({ t: now, bytes: loadedBytes });
    lastLoadedSum = loadedBytes;
  }
  const cutoff = now - 1_400;
  while (speedSamples.length > 2 && speedSamples[0].t < cutoff) {
    speedSamples.shift();
  }

  let speedBps = 0;
  if (speedSamples.length >= 2) {
    const first = speedSamples[0];
    const last = speedSamples[speedSamples.length - 1];
    const dtSec = Math.max(0.08, (last.t - first.t) / 1000);
    speedBps = Math.max(0, (last.bytes - first.bytes) / dtSec);
  } else if (loadedBytes > 0) {
    const elapsedSec = Math.max(0.25, (now - startTimeMs) / 1000);
    speedBps = loadedBytes / elapsedSec;
  }

  const rawPercent = totalBytes > 0 ? (loadedBytes / totalBytes) * 100 : 100;
  const percent = allDone ? 100 : Math.min(99, Math.max(0, rawPercent));
  const fromCache = allDone && now - startTimeMs < 450;

  return {
    loadedBytes,
    totalBytes,
    percent,
    speedBps,
    ready: allDone,
    fromCache,
  };
}

function notify(): void {
  const snap = computeSnapshot();
  for (const cb of listeners) {
    cb(snap);
  }
}

export function reportGlbProgress(url: string, loaded: number, total: number): void {
  const entry = entries.get(url);
  if (!entry) return;
  if (total > 0) entry.total = total;
  entry.loaded = Math.max(entry.loaded, Math.min(loaded, entry.total));
  notify();
}

export function markGlbFinished(url: string): void {
  const entry = entries.get(url);
  if (!entry) return;
  entry.loaded = entry.total;
  entry.done = true;
  notify();
}

export function getGlbProgressSnapshot(): GlbProgressSnapshot {
  return computeSnapshot();
}

export function subscribeGlbProgress(cb: (snap: GlbProgressSnapshot) => void): () => void {
  listeners.add(cb);
  cb(computeSnapshot());
  return () => {
    listeners.delete(cb);
  };
}

export function loadGlbWithProgress(loader: GLTFLoader, url: string): Promise<GLTF> {
  return loader
    .loadAsync(url, (evt) => {
      reportGlbProgress(url, evt.loaded, evt.total);
    })
    .then((gltf) => {
      markGlbFinished(url);
      return gltf;
    })
    .catch((err) => {
      markGlbFinished(url);
      throw err;
    });
}
