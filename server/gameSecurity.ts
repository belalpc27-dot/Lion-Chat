/**
 * Unified Server-Authoritative Game Security Registry & Guards.
 *
 * Every current and future game MUST register here and pass through these
 * checks before debiting or crediting any wallet balance:
 *   1. Authenticated caller (verified HMAC session token / HttpOnly cookie)
 *   2. Per-user sliding-window rate limiting
 *   3. Canonical bet amount & allowed tier validation
 *   4. Round epoch window validation (no future settle, no expired bet)
 *   5. CSPRNG outcomes only (zero client-supplied multipliers, odds, or luckBoost)
 *   6. Atomic SQLite wallet settlement + idempotency key deduplication
 */

export type GameModeKind = 'round' | 'instant' | 'session';

export interface RegisteredGamePolicy {
  gameKey: string;
  mode: GameModeKind;
  /** Round duration in ms for round-based games. */
  epochMs?: number;
  /** Allowed positive integer bet bounds per single wager. */
  minBet: number;
  maxBet: number;
  /** Allowed exact bet steps when the game uses fixed denominations. */
  allowedBetSteps?: ReadonlyArray<number>;
  /** Max mutating requests allowed per user inside `rateWindowMs`. */
  maxRequestsPerWindow: number;
  rateWindowMs: number;
  /** Sanity ceiling multiplier for server-side payout anomaly detection. */
  maxReasonableMultiplier: number;
}

export const REGISTERED_GAME_POLICIES: Record<string, RegisteredGamePolicy> = {
  'bear-feast': {
    gameKey: 'bear-feast',
    mode: 'round',
    epochMs: 38500,
    minBet: 100,
    maxBet: 500_000_000,
    maxRequestsPerWindow: 40,
    rateWindowMs: 5000,
    maxReasonableMultiplier: 100,
  },
  fruit77: {
    gameKey: 'fruit77',
    mode: 'round',
    epochMs: 26500,
    minBet: 100,
    maxBet: 500_000_000,
    maxRequestsPerWindow: 40,
    rateWindowMs: 5000,
    maxReasonableMultiplier: 50,
  },
  'fruit-grid': {
    gameKey: 'fruit-grid',
    mode: 'round',
    epochMs: 37600,
    minBet: 100,
    maxBet: 500_000_000,
    maxRequestsPerWindow: 40,
    rateWindowMs: 5000,
    maxReasonableMultiplier: 60,
  },
  'slots-spin': {
    gameKey: 'slots-spin',
    mode: 'instant',
    minBet: 4000,
    maxBet: 4_000_000,
    allowedBetSteps: [4000, 10000, 20000, 40000, 100000, 200000, 400000, 1000000, 2000000, 4000000],
    maxRequestsPerWindow: 20,
    rateWindowMs: 5000,
    maxReasonableMultiplier: 120,
  },
  'sky-throne': {
    gameKey: 'sky-throne',
    mode: 'session',
    minBet: 4000,
    maxBet: 4_000_000,
    allowedBetSteps: [4000, 10000, 20000, 40000, 100000, 200000, 400000, 1000000, 2000000, 4000000],
    maxRequestsPerWindow: 20,
    rateWindowMs: 5000,
    maxReasonableMultiplier: 5000,
  },
  fishing: {
    gameKey: 'fishing',
    mode: 'session',
    minBet: 10000,
    maxBet: 4_000_000,
    allowedBetSteps: [10000, 50000, 100000, 1000000, 2000000, 4000000],
    maxRequestsPerWindow: 75,
    rateWindowMs: 5000,
    maxReasonableMultiplier: 1200,
  },
  'rsg-crash': {
    gameKey: 'rsg-crash',
    mode: 'session',
    minBet: 100,
    maxBet: 10_000_000,
    maxRequestsPerWindow: 50,
    rateWindowMs: 5000,
    maxReasonableMultiplier: 40,
  },
  'rsg-coinflip': {
    gameKey: 'rsg-coinflip',
    mode: 'session',
    minBet: 100,
    maxBet: 10_000_000,
    maxRequestsPerWindow: 45,
    rateWindowMs: 5000,
    maxReasonableMultiplier: 1000,
  },
  'rsg-keno': {
    gameKey: 'rsg-keno',
    mode: 'instant',
    minBet: 100,
    maxBet: 10_000_000,
    maxRequestsPerWindow: 30,
    rateWindowMs: 5000,
    maxReasonableMultiplier: 200,
  },
};

export function getRegisteredGamePolicy(gameKey: string): RegisteredGamePolicy | null {
  return Object.prototype.hasOwnProperty.call(REGISTERED_GAME_POLICIES, gameKey)
    ? REGISTERED_GAME_POLICIES[gameKey]
    : null;
}

export function isValidGameBetAmount(
  policy: RegisteredGamePolicy,
  rawAmount: unknown
): { valid: boolean; amount: number } {
  const num = Number(rawAmount);
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    return { valid: false, amount: 0 };
  }
  if (num < policy.minBet || num > policy.maxBet) {
    return { valid: false, amount: 0 };
  }
  if (policy.allowedBetSteps && !policy.allowedBetSteps.includes(num)) {
    return { valid: false, amount: 0 };
  }
  return { valid: true, amount: num };
}

/**
 * Validates that a round-based game epoch is within an acceptable window of
 * server time so clients cannot bet on expired/future rounds or settle future rounds early.
 */
export function validateRoundEpochWindow(
  gameKey: string,
  rawEpoch: unknown,
  action: 'bet' | 'clear' | 'settle',
  nowMs = Date.now()
): { valid: boolean; epoch: number; currentEpoch: number; error?: string } {
  const policy = getRegisteredGamePolicy(gameKey);
  if (!policy || policy.mode !== 'round' || !policy.epochMs) {
    return { valid: false, epoch: 0, currentEpoch: 0, error: 'اللعبة غير صالحة' };
  }
  const epochNum = Number(rawEpoch);
  if (!Number.isFinite(epochNum) || !Number.isInteger(epochNum) || epochNum <= 0) {
    return { valid: false, epoch: 0, currentEpoch: 0, error: 'رقم الجولة غير صالح' };
  }
  const currentEpoch = Math.floor(nowMs / policy.epochMs);

  if (action === 'bet' || action === 'clear') {
    // Allow ±1 epoch clock skew so legitimate mobile clients stay smooth
    if (epochNum < currentEpoch - 1 || epochNum > currentEpoch + 1) {
      return {
        valid: false,
        epoch: epochNum,
        currentEpoch,
        error: 'انتهى وقت هذه الجولة أو لم تبدأ بعد',
      };
    }
  } else if (action === 'settle') {
    // Never allow settling a far-future epoch or ancient arbitrary epoch
    if (epochNum > currentEpoch + 1) {
      return {
        valid: false,
        epoch: epochNum,
        currentEpoch,
        error: 'لا يمكن تسوية جولة مستقبلية قبل وقتها',
      };
    }
    if (epochNum < currentEpoch - 120) {
      return {
        valid: false,
        epoch: epochNum,
        currentEpoch,
        error: 'انتهت صلاحية هذه الجولة',
      };
    }
  }

  return { valid: true, epoch: epochNum, currentEpoch };
}

interface RateBucket {
  timestamps: number[];
}

const gameRateBuckets = new Map<string, RateBucket>();
let lastRatePruneAt = 0;

/**
 * Lightweight per-user, per-game sliding-window rate limiter to stop spam/flood scripts.
 */
export function checkGameRateLimit(
  userId: number | string,
  gameKey: string,
  customMax?: number,
  customWindowMs?: number,
  nowMs = Date.now()
): { allowed: boolean; retryAfterMs: number } {
  const policy = getRegisteredGamePolicy(gameKey);
  const maxReq = customMax ?? policy?.maxRequestsPerWindow ?? 25;
  const windowMs = customWindowMs ?? policy?.rateWindowMs ?? 5000;
  const bucketKey = `${gameKey}:${userId}`;

  if (nowMs - lastRatePruneAt > 60_000) {
    lastRatePruneAt = nowMs;
    const cutoffGlobal = nowMs - 60_000;
    for (const [k, b] of gameRateBuckets.entries()) {
      const fresh = b.timestamps.filter((t) => t > cutoffGlobal);
      if (fresh.length === 0) gameRateBuckets.delete(k);
      else b.timestamps = fresh;
    }
  }

  const cutoff = nowMs - windowMs;
  let bucket = gameRateBuckets.get(bucketKey);
  if (!bucket) {
    bucket = { timestamps: [] };
    gameRateBuckets.set(bucketKey, bucket);
  }
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= maxReq) {
    const oldest = bucket.timestamps[0] ?? nowMs;
    return { allowed: false, retryAfterMs: Math.max(200, oldest + windowMs - nowMs) };
  }

  bucket.timestamps.push(nowMs);
  return { allowed: true, retryAfterMs: 0 };
}

/**
 * Validates that a future game can only payout within its registered policy bounds.
 */
export function isPayoutWithinPolicy(
  gameKey: string,
  wager: number,
  payout: number
): boolean {
  const policy = getRegisteredGamePolicy(gameKey);
  if (!policy) return false;
  if (!Number.isFinite(payout) || payout < 0 || !Number.isFinite(wager) || wager < 0) return false;
  if (payout === 0) return true;
  if (wager === 0) return false;
  return payout <= Math.floor(wager * policy.maxReasonableMultiplier);
}
