import { memo, useEffect, useMemo, useState } from 'react';
import { SvgaPlayerBox } from './SvgaPlayerBox.tsx';

const svgBlobUrlCache = new Map<string, string>();

function hashString(str: string): string {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/**
 * Normalizes arbitrary SVG markup (including Telegram/Lottie SVGs and hand-authored icons)
 * so it scales cleanly inside any box via viewBox + preserveAspectRatio and loads reliably inside <img>.
 */
function sanitizeSvgMarkup(svgStr: string): string {
  return svgStr
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<script\b[^>]*\/?>/gi, '')
    .replace(/<foreignObject\b[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<foreignObject\b[^>]*\/?>/gi, '')
    .replace(/<(?:iframe|object|embed|applet|meta|link|base)\b[\s\S]*?<\/\s*(?:iframe|object|embed|applet|meta|link|base)\s*>/gi, '')
    .replace(/<(?:iframe|object|embed|applet|meta|link|base)\b[^>]*\/?>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\b(?:xlink:href|href|src|action|formaction)\s*=\s*(["'])\s*(?:javascript:|vbscript:|data:(?!image\/(?:png|jpeg|jpg|webp|gif);base64,))[^"']*\1/gi, '')
    .replace(/\b(?:xlink:href|href)\s*=\s*(["'])\s*https?:\/\/[^"']*\1/gi, '')
    .replace(/url\(\s*(["']?)\s*(?:javascript:|vbscript:|data:text\/html)[^)]*\1\s*\)/gi, 'none');
}

export function normalizeEmojiSvg(rawSvg: string): string {
  if (!rawSvg || typeof rawSvg !== 'string') return '';
  let trimmed = sanitizeSvgMarkup(rawSvg.trim());

  // Extract from <svg ...> if wrapped with XML prologue / comments / garbage
  const svgStartIdx = trimmed.search(/<svg[\s>]/i);
  if (svgStartIdx > 0) {
    trimmed = trimmed.slice(svgStartIdx);
  }
  const svgEndIdx = trimmed.lastIndexOf('</svg>');
  if (svgEndIdx !== -1) {
    trimmed = trimmed.slice(0, svgEndIdx + 6);
  }

  const openTagMatch = trimmed.match(/^<svg([^>]*)>/i);
  if (!openTagMatch) return '';

  let attrs = openTagMatch[1];

  // Ensure standard SVG XML namespace
  if (!/\bxmlns\s*=/i.test(attrs)) {
    attrs += ' xmlns="http://www.w3.org/2000/svg"';
  }
  if (/xlink:/i.test(trimmed) && !/\bxmlns:xlink\s*=/i.test(attrs)) {
    attrs += ' xmlns:xlink="http://www.w3.org/1999/xlink"';
  }

  // Extract or infer viewBox so emojis without viewBox scale completely instead of clipping
  let vbMatch = attrs.match(/\bviewBox\s*=\s*["']([^"']+)["']/i);
  let vbW = 512;
  let vbH = 512;

  if (vbMatch) {
    const parts = vbMatch[1].trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts.every(n => !Number.isNaN(n)) && parts[2] > 0 && parts[3] > 0) {
      vbW = parts[2];
      vbH = parts[3];
    }
  } else {
    const wMatch = attrs.match(/\bwidth\s*=\s*["']\s*([0-9.]+)(?:px)?\s*["']/i);
    const hMatch = attrs.match(/\bheight\s*=\s*["']\s*([0-9.]+)(?:px)?\s*["']/i);
    const wNum = wMatch ? parseFloat(wMatch[1]) : 512;
    const hNum = hMatch ? parseFloat(hMatch[1]) : 512;
    vbW = Number.isFinite(wNum) && wNum > 0 ? wNum : 512;
    vbH = Number.isFinite(hNum) && hNum > 0 ? hNum : 512;
    attrs += ` viewBox="0 0 ${vbW} ${vbH}"`;
  }

  // Give the standalone SVG explicit numeric intrinsic dimensions matching its viewBox
  // so <img> with object-fit: contain never collapses or clips on Safari/Chrome
  attrs = attrs
    .replace(/\s*\bwidth\s*=\s*["'][^"']*["']/gi, '')
    .replace(/\s*\bheight\s*=\s*["'][^"']*["']/gi, '')
    .replace(/\s*\bpreserveAspectRatio\s*=\s*["'][^"']*["']/gi, '');

  attrs += ` width="${vbW}" height="${vbH}" preserveAspectRatio="xMidYMid meet"`;

  // Provide warm gold fallback for SVGs relying on CSS currentColor
  if (!/\bcolor\s*=/i.test(attrs)) {
    attrs += ' color="#FFD700"';
  }

  return `<svg${attrs}>${trimmed.slice(openTagMatch[0].length)}`;
}

/**
 * Fallback helper: scopes SVG internal IDs when rendered inline so multiple SVGs never collide on #i0, #i1, etc.
 */
function scopeInlineSvgIds(normalizedSvg: string, scopePrefix: string): string {
  const idMap = new Map<string, string>();
  let idx = 0;
  let result = normalizedSvg.replace(/\bid=(["'])([^"']+)\1/g, (_full, quote, idVal) => {
    let scoped = idMap.get(idVal);
    if (!scoped) {
      scoped = `${scopePrefix}_${idx++}`;
      idMap.set(idVal, scoped);
    }
    return `id=${quote}${scoped}${quote}`;
  });
  if (idMap.size > 0) {
    result = result.replace(/url\(\s*#([^)\s"']+)\s*\)/g, (full, refId) => {
      const scoped = idMap.get(refId);
      return scoped ? `url(#${scoped})` : full;
    });
    result = result.replace(/(xlink:href|href)=(["'])#([^"']+)\2/g, (full, attr, quote, refId) => {
      const scoped = idMap.get(refId);
      return scoped ? `${attr}=${quote}#${scoped}${quote}` : full;
    });
  }
  return result;
}

function getOrCreateSvgBlobUrl(normalizedSvg: string): string {
  const cached = svgBlobUrlCache.get(normalizedSvg);
  if (cached) return cached;

  const blob = new Blob([normalizedSvg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  // Bounded LRU cache to prevent memory leaks across long sessions
  if (svgBlobUrlCache.size > 120) {
    const oldestKey = svgBlobUrlCache.keys().next().value;
    if (oldestKey) {
      const oldUrl = svgBlobUrlCache.get(oldestKey);
      if (oldUrl) URL.revokeObjectURL(oldUrl);
      svgBlobUrlCache.delete(oldestKey);
    }
  }
  svgBlobUrlCache.set(normalizedSvg, url);
  return url;
}

interface SvgEmojiDisplayProps {
  svg: string;
  fallbackImage?: string;
  alt?: string;
  className?: string;
  disableShadow?: boolean;
}

function isSvgaUrlValue(val: string): boolean {
  if (!val || typeof val !== 'string') return false;
  const clean = val.trim().split('?')[0].split('#')[0].toLowerCase();
  return clean.endsWith('.svga');
}

function isImageUrlValue(val: string): boolean {
  if (!val || typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (isSvgaUrlValue(trimmed)) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return true;
  return /^data:image\/(?:png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(trimmed);
}

export const SvgEmojiDisplay = memo(({ svg, fallbackImage, alt = '', className = '', disableShadow = false }: SvgEmojiDisplayProps) => {
  const [useInlineFallback, setUseInlineFallback] = useState(false);

  const isSvgaUrl = useMemo(() => isSvgaUrlValue(svg), [svg]);
  const isImageUrl = useMemo(() => isImageUrlValue(svg), [svg]);
  const normalized = useMemo(() => (isImageUrl || isSvgaUrl ? '' : normalizeEmojiSvg(svg)), [svg, isImageUrl, isSvgaUrl]);
  const blobUrl = useMemo(() => {
    if (isImageUrl || !normalized || useInlineFallback) return '';
    try {
      return getOrCreateSvgBlobUrl(normalized);
    } catch {
      return '';
    }
  }, [isImageUrl, normalized, useInlineFallback]);

  const scopedInline = useMemo(() => {
    if (isImageUrl || !normalized || (blobUrl && !useInlineFallback)) return '';
    const prefix = `em_${hashString(normalized)}`;
    return scopeInlineSvgIds(normalized, prefix);
  }, [isImageUrl, normalized, blobUrl, useInlineFallback]);

  useEffect(() => {
    setUseInlineFallback(false);
  }, [svg]);

  if (isSvgaUrl) {
    return (
      <SvgaPlayerBox
        svgaUrl={svg.trim()}
        fallbackImage={fallbackImage}
        alt={alt}
        loops={0}
        className={`w-full h-full ${disableShadow ? '' : 'drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]'} ${className}`}
      />
    );
  }

  if (isImageUrl) {
    return (
      <img
        src={svg.trim()}
        alt={alt}
        draggable={false}
        decoding="async"
        className={`block w-full h-full object-contain pointer-events-none select-none ${disableShadow ? '' : 'drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]'} ${className}`}
      />
    );
  }

  if (!normalized) return null;

  if (blobUrl && !useInlineFallback) {
    return (
      <img
        src={blobUrl}
        alt={alt}
        draggable={false}
        decoding="async"
        onError={() => setUseInlineFallback(true)}
        className={`block w-full h-full object-contain pointer-events-none select-none ${className}`}
      />
    );
  }

  return (
    <div
      className={`w-full h-full flex items-center justify-center emoji-svg-inline pointer-events-none select-none ${className}`}
      dangerouslySetInnerHTML={{ __html: scopedInline }}
    />
  );
});
