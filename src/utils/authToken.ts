/**
 * Holds the server-signed expiring session token strictly in JS memory
 * (never persisted in localStorage or sessionStorage).
 */
let inMemoryAuthToken: string | null = null;
let sessionRehydrator: (() => Promise<string | null>) | null = null;
let inFlightRecovery: Promise<string | null> | null = null;
let authFetchGuardInstalled = false;

export function setAuthToken(token: string | null | undefined): void {
  if (typeof token === 'string' && token.trim().length > 0) {
    inMemoryAuthToken = token.trim();
  } else {
    inMemoryAuthToken = null;
  }
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function clearAuthToken(): void {
  inMemoryAuthToken = null;
}

export function getAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  if (inMemoryAuthToken) {
    headers['Authorization'] = `Bearer ${inMemoryAuthToken}`;
  }
  return headers;
}

export function registerSessionRehydrator(fn: (() => Promise<string | null>) | null): void {
  sessionRehydrator = fn;
}

export function ensureSessionRecovered(): Promise<string | null> {
  if (!sessionRehydrator) return Promise.resolve(inMemoryAuthToken);
  if (inFlightRecovery) return inFlightRecovery;
  inFlightRecovery = Promise.resolve()
    .then(() => (sessionRehydrator ? sessionRehydrator() : null))
    .catch(() => null)
    .finally(() => {
      inFlightRecovery = null;
    });
  return inFlightRecovery;
}

function isProtectedApiPath(rawUrl: string): boolean {
  const pathOnly = rawUrl.replace(/^https?:\/\/[^/]+/i, '').split('?')[0];
  if (!pathOnly.startsWith('/api/')) return false;
  if (
    pathOnly === '/api/health' ||
    pathOnly === '/api/state' ||
    pathOnly === '/api/auth/login' ||
    pathOnly === '/api/auth/signup' ||
    pathOnly === '/api/auth/logout' ||
    pathOnly === '/api/auth/google' ||
    pathOnly === '/api/auth/me' ||
    pathOnly.startsWith('/api/auth/email/') ||
    pathOnly.startsWith('/api/auth/mobile-google/')
  ) {
    return false;
  }
  return true;
}

function isSameOrConfiguredApiUrl(rawUrl: string): boolean {
  if (rawUrl.startsWith('/api/')) return true;
  if (typeof window === 'undefined') return false;
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    if (!parsed.pathname.startsWith('/api/')) return false;
    if (parsed.origin === window.location.origin) return true;
    const host = parsed.hostname.toLowerCase();
    return host === 'lionchat00.ai.studio' || host.endsWith('.ai.studio');
  } catch {
    return false;
  }
}

function tryInstallWindowFetch(wrapped: typeof window.fetch): boolean {
  try {
    const desc = Object.getOwnPropertyDescriptor(window, 'fetch');
    if (desc && desc.get && !desc.set) {
      if (desc.configurable) {
        Object.defineProperty(window, 'fetch', {
          value: wrapped,
          writable: true,
          configurable: true,
          enumerable: Boolean(desc.enumerable),
        });
        return true;
      }
      return false;
    }
    if (desc && !desc.writable) {
      if (desc.configurable) {
        Object.defineProperty(window, 'fetch', {
          value: wrapped,
          writable: true,
          configurable: true,
          enumerable: Boolean(desc.enumerable),
        });
        return true;
      }
      return false;
    }
    window.fetch = wrapped;
    return true;
  } catch {
    return false;
  }
}

/**
 * Ensures same-origin/app API calls always include session cookies + Bearer token,
 * and silently recovers + retries once if a transient 401 happens while logged in.
 */
export function installAuthFetchGuard(): void {
  if (authFetchGuardInstalled || typeof window === 'undefined' || typeof window.fetch !== 'function') {
    return;
  }
  const baseFetch = window.fetch.bind(window);

  const wrappedFetch: typeof window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : typeof Request !== 'undefined' && input instanceof Request
            ? input.url
            : '';

    if (!rawUrl || !isSameOrConfiguredApiUrl(rawUrl)) {
      return baseFetch(input, init);
    }

    const canRetryBody =
      !init?.body ||
      typeof init.body === 'string' ||
      init.body instanceof URLSearchParams ||
      init.body instanceof FormData ||
      init.body instanceof Blob ||
      init.body instanceof ArrayBuffer ||
      ArrayBuffer.isView(init.body);

    const buildInit = (overrideToken?: string | null): RequestInit => {
      const headers = new Headers(
        init?.headers || (typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined)
      );
      const tokenToUse = overrideToken !== undefined ? overrideToken : inMemoryAuthToken;
      if (overrideToken) {
        headers.set('Authorization', `Bearer ${overrideToken}`);
      } else if (tokenToUse && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${tokenToUse}`);
      }
      return {
        ...init,
        headers,
        credentials: init?.credentials ?? 'include',
      };
    };

    const response = await baseFetch(input, buildInit());
    if (
      response.status !== 401 ||
      !canRetryBody ||
      !isProtectedApiPath(rawUrl) ||
      typeof Request !== 'undefined' && input instanceof Request
    ) {
      return response;
    }

    // Respect explicit logout — never silently re-authenticate after the user signed out
    try {
      if (localStorage.getItem('lion_explicit_logout') === 'true') {
        return response;
      }
    } catch {}

    const recoveredToken = await ensureSessionRecovered();
    if (!recoveredToken) {
      return response;
    }

    return baseFetch(input, buildInit(recoveredToken));
  };

  if (tryInstallWindowFetch(wrappedFetch)) {
    authFetchGuardInstalled = true;
  }
}

