import { CONDUCTOR_CALLOUTS, type ConductorCalloutId } from './conductorVoice';

const DB_NAME = 'dlbs_conductor_audio_v1';
const STORE_NAME = 'clips';

export interface StoredConductorClipMeta {
  url: string;
  fileName: string;
}

interface StoredClipRecord {
  id: ConductorCalloutId;
  blob: Blob;
  fileName: string;
  updatedAt: number;
}

// Optional bundled audio files placed in src/assets/conductor/<calloutId>.<ext>
const bundledConductorFiles = import.meta.glob<string>(
  '../assets/conductor/*.{mp3,wav,ogg,m4a,webm}',
  { eager: true, import: 'default' },
);

function openAudioDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveCustomConductorAudio(
  id: ConductorCalloutId,
  file: Blob,
  fileName: string,
): Promise<string> {
  const url = URL.createObjectURL(file);
  const db = await openAudioDb();
  if (!db) return url;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const record: StoredClipRecord = {
        id,
        blob: file,
        fileName,
        updatedAt: Date.now(),
      };
      store.put(record);
      tx.oncomplete = () => {
        db.close();
        resolve(url);
      };
      tx.onerror = () => {
        db.close();
        resolve(url);
      };
    } catch {
      db.close();
      resolve(url);
    }
  });
}

export async function deleteCustomConductorAudio(id: ConductorCalloutId): Promise<void> {
  const db = await openAudioDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function loadAllCustomConductorAudio(): Promise<
  Partial<Record<ConductorCalloutId, StoredConductorClipMeta>>
> {
  const db = await openAudioDb();
  if (!db) return {};
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const result: Partial<Record<ConductorCalloutId, StoredConductorClipMeta>> = {};
        const rows = (req.result as StoredClipRecord[]) || [];
        for (const row of rows) {
          if (row?.id && row.blob) {
            result[row.id] = {
              url: URL.createObjectURL(row.blob),
              fileName: row.fileName || `${row.id}.audio`,
            };
          }
        }
        db.close();
        resolve(result);
      };
      req.onerror = () => {
        db.close();
        resolve({});
      };
    } catch {
      db.close();
      resolve({});
    }
  });
}

export async function loadStaticConductorManifest(): Promise<Partial<Record<ConductorCalloutId, string>>> {
  const map: Partial<Record<ConductorCalloutId, string>> = {};
  const validIds = new Set<string>(CONDUCTOR_CALLOUTS.map((c) => c.id));

  for (const [path, url] of Object.entries(bundledConductorFiles)) {
    const base = path.split('/').pop()?.replace(/\.[^.]+$/, '') || '';
    if (validIds.has(base) && typeof url === 'string' && url) {
      map[base as ConductorCalloutId] = url;
    }
  }

  if (typeof window !== 'undefined') {
    try {
      const res = await fetch('/assets/conductor/manifest.json', { cache: 'no-cache' });
      if (res.ok) {
        const json = (await res.json()) as Record<string, unknown>;
        for (const [k, v] of Object.entries(json)) {
          if (validIds.has(k) && typeof v === 'string' && v.trim()) {
            map[k as ConductorCalloutId] = v.trim();
          }
        }
      }
    } catch {
      // ignore missing/offline manifest
    }
  }

  return map;
}
