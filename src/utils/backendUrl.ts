const RAW_BACKEND_URL = (
  import.meta.env.VITE_BACKEND_URL ||
  import.meta.env.VITE_WORKER_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  ''
).trim();

function normalizeBaseUrl(raw: string): string {
  if (!raw) return '';
  return raw.replace(/\/+$/, '');
}

export function getApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const base = normalizeBaseUrl(RAW_BACKEND_URL);
  if (!base) return normalizedPath;
  return `${base}${normalizedPath}`;
}

export function getWsUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const base = normalizeBaseUrl(RAW_BACKEND_URL);
  if (base) {
    try {
      const parsed = new URL(base);
      const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${wsProto}//${parsed.host}${parsed.pathname.replace(/\/+$/, '')}${normalizedPath}`;
    } catch {
      // Fall back to current location host if VITE_BACKEND_URL is malformed
    }
  }
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${window.location.host}${normalizedPath}`;
}
