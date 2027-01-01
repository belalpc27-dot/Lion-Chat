import JSZip from 'jszip';

const MAX_SVGA_BUFFER_CACHE = 32;
const MAX_CONCURRENT_FETCHES = 2;
const MAX_RETRY_ATTEMPTS = 4;
const BASE_RETRY_DELAY_MS = 600;

const svgaBufferCache = new Map<string, ArrayBuffer>();
const inFlightFetches = new Map<string, Promise<ArrayBuffer>>();
const pendingQueue: Array<() => void> = [];
let activeFetchCount = 0;
let globalCooldownUntil = 0;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

function getCachedBuffer(path: string): ArrayBuffer | null {
  const hit = svgaBufferCache.get(path);
  if (!hit) return null;
  svgaBufferCache.delete(path);
  svgaBufferCache.set(path, hit);
  return hit.slice(0);
}

function setCachedBuffer(path: string, buf: ArrayBuffer): void {
  if (svgaBufferCache.has(path)) {
    svgaBufferCache.delete(path);
  } else if (svgaBufferCache.size >= MAX_SVGA_BUFFER_CACHE) {
    const oldest = svgaBufferCache.keys().next().value;
    if (oldest !== undefined) svgaBufferCache.delete(oldest);
  }
  svgaBufferCache.set(path, buf);
}

function pumpQueue(): void {
  while (activeFetchCount < MAX_CONCURRENT_FETCHES && pendingQueue.length > 0) {
    const next = pendingQueue.shift();
    if (!next) break;
    activeFetchCount += 1;
    next();
  }
}

function runWithConcurrency<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const start = () => {
      task()
        .then(resolve, reject)
        .finally(() => {
          activeFetchCount = Math.max(0, activeFetchCount - 1);
          pumpQueue();
        });
    };
    pendingQueue.push(start);
    pumpQueue();
  });
}

function parseRetryAfterMs(res: Response, attempt: number): number {
  const hdr = res.headers.get('Retry-After');
  if (hdr) {
    const asSec = Number(hdr);
    if (Number.isFinite(asSec) && asSec > 0) {
      return Math.min(8000, Math.round(asSec * 1000));
    }
    const asDate = Date.parse(hdr);
    if (Number.isFinite(asDate) && asDate > Date.now()) {
      return Math.min(8000, asDate - Date.now());
    }
  }
  const jitter = Math.floor(Math.random() * 250);
  return Math.min(6000, BASE_RETRY_DELAY_MS * Math.pow(2, attempt) + jitter);
}

function fetchSvgaArrayBuffer(path: string): Promise<ArrayBuffer> {
  const cached = getCachedBuffer(path);
  if (cached) return Promise.resolve(cached);

  const existing = inFlightFetches.get(path);
  if (existing) {
    return existing.then((buf) => buf.slice(0));
  }

  const promise = runWithConcurrency(async () => {
    let lastErr: unknown = null;
    for (let attempt = 0; attempt <= MAX_RETRY_ATTEMPTS; attempt++) {
      const waitMs = globalCooldownUntil - Date.now();
      if (waitMs > 0) {
        await sleep(waitMs);
      }
      try {
        const res = await fetch(path);
        if (res.status === 429 || res.status === 503) {
          const delay = parseRetryAfterMs(res, attempt);
          globalCooldownUntil = Math.max(globalCooldownUntil, Date.now() + delay);
          lastErr = new Error(`HTTP ${res.status} loading SVGA ${path}`);
          if (attempt < MAX_RETRY_ATTEMPTS) {
            await sleep(delay);
            continue;
          }
          throw lastErr;
        }
        if (!res.ok) {
          const httpErr = new Error(`HTTP ${res.status} loading SVGA ${path}`) as Error & { nonRetryable?: boolean };
          httpErr.nonRetryable = res.status >= 400 && res.status < 500;
          throw httpErr;
        }
        const buf = await res.arrayBuffer();
        setCachedBuffer(path, buf);
        return buf;
      } catch (err: any) {
        lastErr = err;
        if (err?.nonRetryable || attempt >= MAX_RETRY_ATTEMPTS) {
          throw err;
        }
        await sleep(BASE_RETRY_DELAY_MS * Math.pow(2, attempt));
      }
    }
    throw lastErr || new Error(`Failed loading SVGA ${path}`);
  });

  inFlightFetches.set(path, promise);
  promise.finally(() => inFlightFetches.delete(path));
  return promise.then((buf) => buf.slice(0));
}

export function ensureSvgaZipGlobals(): void {
  const g = (typeof globalThis !== 'undefined' ? globalThis : window) as any;
  if (!g.JSZip) {
    g.JSZip = JSZip;
  }
  if (!g.JSZipUtils) {
    g.JSZipUtils = {
      getBinaryContent(
        path: string,
        callback: (err: unknown, data?: ArrayBuffer) => void
      ) {
        fetchSvgaArrayBuffer(path)
          .then((buf) => callback(null, buf))
          .catch((err) => callback(err));
      },
    };
  }
  if (typeof window !== 'undefined') {
    const w = window as any;
    if (!w.JSZip) w.JSZip = g.JSZip;
    if (!w.JSZipUtils) w.JSZipUtils = g.JSZipUtils;
  }
}
