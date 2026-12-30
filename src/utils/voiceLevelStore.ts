// Zero-rerender live voice energy bus for smooth 60fps mic wave reactivity.

interface VoiceLevelEntry {
  level: number;
  updatedAt: number;
}

const VOICE_STALE_MS = 380;
const TICK_INTERVAL_MS = 33; // ~30fps smooth envelope updates only while speakers are active

const voiceLevelMap = new Map<string, VoiceLevelEntry>();
const tickerSubscribers = new Set<(nowMs: number) => void>();

let tickerRafId: number | null = null;
let lastTickMs = 0;

function runTicker(now: number) {
  if (tickerSubscribers.size === 0) {
    tickerRafId = null;
    return;
  }
  if (now - lastTickMs >= TICK_INTERVAL_MS) {
    lastTickMs = now;
    const wallNow = Date.now();
    tickerSubscribers.forEach((cb) => {
      try {
        cb(wallNow);
      } catch {
        // Ignore subscriber errors so ticker keeps running cleanly
      }
    });
  }
  tickerRafId = window.requestAnimationFrame(runTicker);
}

export function setUserVoiceLevel(
  userId: string | number | null | undefined,
  rawLevel: number
): void {
  if (userId === null || userId === undefined || userId === '') return;
  const key = String(userId);
  const clamped = Number.isFinite(rawLevel) ? Math.max(0, Math.min(1, rawLevel)) : 0;
  if (clamped <= 0.005) {
    voiceLevelMap.delete(key);
    return;
  }
  voiceLevelMap.set(key, {
    level: clamped,
    updatedAt: Date.now(),
  });
}

export function clearUserVoiceLevel(userId: string | number | null | undefined): void {
  if (userId === null || userId === undefined || userId === '') return;
  voiceLevelMap.delete(String(userId));
}

export function clearAllVoiceLevels(): void {
  voiceLevelMap.clear();
}

export function getUserVoiceLevel(
  userId: string | number | null | undefined,
  nowMs: number = Date.now()
): number {
  if (userId === null || userId === undefined || userId === '') return 0;
  const entry = voiceLevelMap.get(String(userId));
  if (!entry) return 0;
  const age = nowMs - entry.updatedAt;
  if (age > VOICE_STALE_MS) {
    voiceLevelMap.delete(String(userId));
    return 0;
  }
  if (age <= 140) return entry.level;
  // Smooth linear fade tail between 140ms and 380ms
  return entry.level * Math.max(0, 1 - (age - 140) / (VOICE_STALE_MS - 140));
}

export function subscribeVoiceEnergyTicker(cb: (nowMs: number) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  tickerSubscribers.add(cb);
  if (tickerRafId === null) {
    lastTickMs = 0;
    tickerRafId = window.requestAnimationFrame(runTicker);
  }
  return () => {
    tickerSubscribers.delete(cb);
    if (tickerSubscribers.size === 0 && tickerRafId !== null) {
      window.cancelAnimationFrame(tickerRafId);
      tickerRafId = null;
    }
  };
}
