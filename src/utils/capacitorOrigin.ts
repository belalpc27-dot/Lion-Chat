const configuredOrigin =
  typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_APP_SERVER_ORIGIN
    ? String((import.meta as any).env.VITE_APP_SERVER_ORIGIN).trim().replace(/\/+$/, '')
    : '';
export const APP_SERVER_ORIGIN = configuredOrigin || 'https://lionchat00.ai.studio';

export function isBundledCapacitorOrigin(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const cap = (window as any).Capacitor;
    const isNative = Boolean(cap?.isNativePlatform?.());
    if (!isNative) return false;
    const host = String(window.location?.hostname || '').toLowerCase();
    const proto = String(window.location?.protocol || '').toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || proto === 'capacitor:' || proto === 'file:';
  } catch {
    return false;
  }
}

export function getApiServerOrigin(): string {
  if (isBundledCapacitorOrigin()) {
    return APP_SERVER_ORIGIN;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return APP_SERVER_ORIGIN;
}

export function getWebSocketServerUrl(): string {
  if (isBundledCapacitorOrigin()) {
    return APP_SERVER_ORIGIN.replace(/^http/i, 'ws');
  }
  const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${wsProtocol}//${window.location.host}`;
}

export function resolveServerMediaUrl(rawUrl: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  if (
    isBundledCapacitorOrigin() &&
    (rawUrl.startsWith('/uploads/') || rawUrl.startsWith('/api/'))
  ) {
    return `${APP_SERVER_ORIGIN}${rawUrl}`;
  }
  return rawUrl;
}

function rewriteUploadsUrlsDeep(value: any): any {
  if (typeof value === 'string') {
    if (value.startsWith('/uploads/') || (value.startsWith('/api/rooms/') && value.includes('/music/stream/'))) {
      return `${APP_SERVER_ORIGIN}${value}`;
    }
    return value;
  }
  if (Array.isArray(value)) {
    let changed = false;
    const next = value.map((item) => {
      const updated = rewriteUploadsUrlsDeep(item);
      if (updated !== item) changed = true;
      return updated;
    });
    return changed ? next : value;
  }
  if (value && typeof value === 'object') {
    let changed = false;
    const out: Record<string, any> = {};
    for (const key of Object.keys(value)) {
      const orig = value[key];
      const updated = rewriteUploadsUrlsDeep(orig);
      if (updated !== orig) changed = true;
      out[key] = updated;
    }
    return changed ? out : value;
  }
  return value;
}

let shimsInstalled = false;

export function installCapacitorOriginShims(): void {
  if (shimsInstalled || typeof window === 'undefined' || !isBundledCapacitorOrigin()) {
    return;
  }
  if (typeof window.fetch !== 'function') {
    return;
  }

  const originalFetch = window.fetch.bind(window);

  const wrappedFetch: typeof window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    let rawUrl = '';
    if (typeof input === 'string') {
      rawUrl = input;
    } else if (input instanceof URL) {
      rawUrl = input.toString();
    } else if (typeof Request !== 'undefined' && input instanceof Request) {
      rawUrl = input.url;
    }

    const isRelativeApi = rawUrl.startsWith('/api/');
    const isRelativeUpload = rawUrl.startsWith('/uploads/');
    const isLocalhostApi =
      rawUrl.startsWith('https://localhost/api/') || rawUrl.startsWith('http://localhost/api/');
    const isLocalhostUpload =
      rawUrl.startsWith('https://localhost/uploads/') || rawUrl.startsWith('http://localhost/uploads/');

    if (!isRelativeApi && !isRelativeUpload && !isLocalhostApi && !isLocalhostUpload) {
      return originalFetch(input, init);
    }

    const rewrittenPath = rawUrl.replace(/^https?:\/\/localhost(?=\/)/i, '');
    const targetUrl = `${APP_SERVER_ORIGIN}${rewrittenPath}`;
    const isApiCall = isRelativeApi || isLocalhostApi;

    let finalInput: RequestInfo | URL = targetUrl;
    if (typeof Request !== 'undefined' && input instanceof Request) {
      finalInput = new Request(targetUrl, input);
    }

    const finalInit: RequestInit | undefined = isApiCall
      ? { ...init, credentials: init?.credentials ?? 'include' }
      : init;
    const response = await originalFetch(finalInput, finalInit);
    if (!isApiCall) {
      return response;
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return response;
    }

    try {
      const cloned = response.clone();
      const text = await cloned.text();
      if (!text.includes('"/uploads/') && !text.includes('/music/stream/')) {
        return response;
      }
      const parsed = JSON.parse(text);
      const rewritten = rewriteUploadsUrlsDeep(parsed);
      const headers = new Headers(response.headers);
      headers.delete('content-length');
      return new Response(JSON.stringify(rewritten), {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    } catch {
      return response;
    }
  };

  try {
    const desc = Object.getOwnPropertyDescriptor(window, 'fetch');
    if (desc && ((desc.get && !desc.set) || desc.writable === false)) {
      if (!desc.configurable) return;
      Object.defineProperty(window, 'fetch', {
        value: wrappedFetch,
        writable: true,
        configurable: true,
        enumerable: Boolean(desc.enumerable),
      });
    } else {
      window.fetch = wrappedFetch;
    }
    shimsInstalled = true;
  } catch {
    // Gracefully skip if host environment locks window.fetch
  }
}
