import crypto from 'node:crypto';
import zlib from 'node:zlib';
import type { Request, Response, NextFunction } from 'express';

/**
 * Lightweight, zero-dependency HTTP gzip compression middleware using Node's built-in node:zlib.
 * Compresses JSON, HTML, JS, CSS, SVG, and text responses >= 1 KB when the client accepts gzip.
 * Safely skips already-compressed binary media (mp4, mp3, jpg, png, webp, svga, woff2),
 * WebSocket upgrades, HEAD/204/304 responses, and Server-Sent Events.
 */
const COMPRESSIBLE_CONTENT_TYPE_RE =
  /^(?:text\/|application\/(?:json|javascript|xml|manifest\+json|x-javascript)|image\/svg\+xml)/i;

const BINARY_SKIP_EXT_RE =
  /\.(?:mp4|webm|mov|mp3|ogg|wav|m4a|jpe?g|png|webp|gif|avif|ico|svga|zip|gz|br|woff2?|ttf|eot)$/i;

export interface CompressionOptions {
  thresholdBytes?: number;
  level?: number;
}

function acceptsGzip(req: Request): boolean {
  const header = req.headers['accept-encoding'];
  if (!header) return false;
  const raw = Array.isArray(header) ? header.join(',') : String(header);
  return /\bgzip\b/i.test(raw);
}

function appendVaryAcceptEncoding(res: Response): void {
  const existing = res.getHeader('Vary');
  if (!existing) {
    res.setHeader('Vary', 'Accept-Encoding');
    return;
  }
  const str = Array.isArray(existing) ? existing.join(', ') : String(existing);
  if (!/\baccept-encoding\b/i.test(str)) {
    res.setHeader('Vary', `${str}, Accept-Encoding`);
  }
}

export function createGzipMiddleware(options: CompressionOptions = {}) {
  const threshold = Math.max(256, options.thresholdBytes ?? 1024);
  const level = options.level ?? zlib.constants.Z_BEST_SPEED;

  return function gzipMiddleware(req: Request, res: Response, next: NextFunction): void {
    if (req.method === 'HEAD' || req.method === 'OPTIONS') return next();
    if (!acceptsGzip(req)) return next();

    const urlPath = (req.originalUrl || req.url || '').split('?')[0];
    if (BINARY_SKIP_EXT_RE.test(urlPath)) return next();

    const originalEnd = res.end.bind(res);
    const originalWrite = res.write.bind(res);

    let decided = false;
    let compressing = false;
    let chunks: Buffer[] = [];
    let totalBytes = 0;

    const shouldCompress = (): boolean => {
      if (res.headersSent) return false;
      if (res.statusCode === 204 || res.statusCode === 304 || res.statusCode < 200) return false;
      if (res.getHeader('Content-Encoding')) return false;
      if (req.headers['range']) return false;
      const ct = String(res.getHeader('Content-Type') || '');
      if (!ct || !COMPRESSIBLE_CONTENT_TYPE_RE.test(ct)) return false;
      if (ct.toLowerCase().includes('text/event-stream')) return false;
      return true;
    };

    const flushUncompressed = () => {
      if (chunks.length > 0) {
        for (const chunk of chunks) {
          originalWrite(chunk);
        }
        chunks = [];
        totalBytes = 0;
      }
    };

    res.write = function patchedWrite(chunk: any, encoding?: any, callback?: any): boolean {
      if (chunk === undefined || chunk === null) {
        return originalWrite(chunk, encoding, callback);
      }
      if (!decided) {
        decided = true;
        compressing = shouldCompress();
        if (compressing) {
          appendVaryAcceptEncoding(res);
        }
      }
      if (!compressing) {
        return originalWrite(chunk, encoding, callback);
      }
      const buf = Buffer.isBuffer(chunk)
        ? chunk
        : Buffer.from(chunk, typeof encoding === 'string' ? (encoding as BufferEncoding) : 'utf8');
      chunks.push(buf);
      totalBytes += buf.length;
      if (typeof encoding === 'function') encoding();
      else if (typeof callback === 'function') callback();
      return true;
    } as typeof res.write;

    res.end = function patchedEnd(chunk?: any, encoding?: any, callback?: any): Response {
      const cb =
        typeof chunk === 'function'
          ? chunk
          : typeof encoding === 'function'
            ? encoding
            : typeof callback === 'function'
              ? callback
              : undefined;

      if (chunk !== undefined && chunk !== null && typeof chunk !== 'function') {
        const buf = Buffer.isBuffer(chunk)
          ? chunk
          : Buffer.from(chunk, typeof encoding === 'string' ? (encoding as BufferEncoding) : 'utf8');
        if (!decided) {
          decided = true;
          compressing = shouldCompress();
          if (compressing) {
            appendVaryAcceptEncoding(res);
          }
        }
        if (compressing) {
          chunks.push(buf);
          totalBytes += buf.length;
        } else {
          return originalEnd(chunk, encoding, callback);
        }
      }

      if (!compressing) {
        flushUncompressed();
        return originalEnd(undefined as any, undefined as any, cb);
      }

      const rawBuffer = chunks.length === 1 ? chunks[0] : Buffer.concat(chunks, totalBytes);
      chunks = [];
      totalBytes = 0;

      if (rawBuffer.length < threshold) {
        return originalEnd(rawBuffer, undefined as any, cb);
      }

      zlib.gzip(rawBuffer, { level }, (err, gzipped) => {
        if (err || !gzipped || gzipped.length >= rawBuffer.length) {
          if (!res.headersSent) {
            return originalEnd(rawBuffer, undefined as any, cb);
          }
          return originalEnd(undefined as any, undefined as any, cb);
        }
        if (!res.headersSent) {
          res.removeHeader('Content-Length');
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Content-Length', String(gzipped.length));
        }
        return originalEnd(gzipped, undefined as any, cb);
      });

      return res;
    } as typeof res.end;

    next();
  };
}

/**
 * Computes a short, deterministic SHA-1 hash for a JSON-serializable state snapshot
 * so /api/state can reply with a tiny ~150-byte delta when global state is unchanged.
 */
export function computeStateHash(payload: unknown): string {
  const json = typeof payload === 'string' ? payload : JSON.stringify(payload);
  return crypto.createHash('sha1').update(json).digest('base64url').slice(0, 16);
}
