const PAUSE_EVENT = 'lion-media-pause-change';
const VISIBILITY_EVENT = 'lion-visibility-change';

let globalMediaPaused = false;

export function isGlobalMediaPaused(): boolean {
  return globalMediaPaused;
}

export function setGlobalMediaPaused(paused: boolean): void {
  if (globalMediaPaused === paused) return;
  globalMediaPaused = paused;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PAUSE_EVENT, { detail: paused }));
  }
}

export function notifyVisibilityLayersChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(VISIBILITY_EVENT));
  }
}

export function subscribeMediaPause(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(PAUSE_EVENT, cb);
  window.addEventListener(VISIBILITY_EVENT, cb);
  return () => {
    window.removeEventListener(PAUSE_EVENT, cb);
    window.removeEventListener(VISIBILITY_EVENT, cb);
  };
}

export function isElementEffectivelyHidden(el: Element | null | undefined): boolean {
  if (!el) return false;
  try {
    return Boolean(el.closest('[aria-hidden="true"], [data-covered="true"]'));
  } catch {
    return false;
  }
}

export function shouldPauseMediaForElement(el: Element | null | undefined): boolean {
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
    return true;
  }
  if (globalMediaPaused && el && !el.closest('[data-allow-media-in-modal="true"]')) {
    return true;
  }
  return isElementEffectivelyHidden(el);
}
