/**
 * Centralized Server-Authoritative Crash Game Engine (Single Source of Truth).
 *
 * Explicit 5-State Lifecycle:
 *   WAITING (15s betting open)
 *     -> LOCKED (bets closed & locked, private CSPRNG crash point sealed)
 *     -> RUNNING (rocket flying, server multiplier advancing, manual TAKE & Auto Collect active)
 *     -> CRASHED (crash multiplier reached)
 *     -> SETTLED (all non-cashed bets atomically marked crashed, history/stats updated)
 *     -> next round WAITING
 */

import crypto from 'crypto';
import type { CrashBetRecord, CrashEngineState, EconomyDatabase, WalletRecord } from './economyDb.ts';
import {
  RSG_CRASH_GROWTH,
  RSG_CRASH_MAX_MULT,
  computeProvablyFairCrashFromSeed,
  generateCrashRoundProvablyFair,
} from './gameEngines.ts';

export type CrashWirePhase = 'wait' | 'launch' | 'fly' | 'crash';

export interface PublicCrashBet {
  betId: string;
  roundId: number;
  userId: number;
  userName: string;
  userAvatar: string;
  panelId: number;
  betAmount: number;
  status: CrashBetRecord['status'];
  cashoutMult: number | null;
  winAmount: number;
  createdAt: number;
}

export interface CrashHistoryEntry {
  roundId: number;
  crashAt: number;
  ts: number;
}

export interface PublicCrashState {
  roundId: number;
  stateSeq: number;
  engineState: CrashEngineState;
  phase: CrashWirePhase;
  serverTime: number;
  waitMs: number;
  lockedMs: number;
  launchMs: number;
  afterMs: number;
  phaseStartedAt: number;
  phaseEndsAt: number;
  flightStartedAt: number;
  growth: number;
  maxMult: number;
  liveMult: number;
  crashAt: number | null;
  lastCrashMult: number | null;
  serverSeedHash?: string | null;
  serverSeed?: string | null;
  clientSeed?: string | null;
  history: CrashHistoryEntry[];
  bets: PublicCrashBet[];
  totalBetsCount: number;
  myBets?: Array<PublicCrashBet & { autoTargetMult: number | null }>;
  myRoundBet?: (PublicCrashBet & { autoTargetMult: number | null }) | null;
  hasBetThisRound?: boolean;
}

export interface CrashEngineError extends Error {
  status: number;
  code: string;
}

function makeCrashError(code: string, message: string, status: number): CrashEngineError {
  const err = new Error(message) as CrashEngineError;
  err.code = code;
  err.status = status;
  return err;
}

export interface CrashEngineOptions {
  db: EconomyDatabase;
  waitMs?: number;
  lockedMs?: number;
  afterMs?: number;
  growth?: number;
  maxMult?: number;
  historyLimit?: number;
  tickBroadcastMs?: number;
  minBet?: number;
  maxBet?: number;
  nowFn?: () => number;
  rollCrashPoint?: () => number;
  getUserProfile?: (userId: number) => {
    userName?: string;
    userAvatar?: string;
    seedCoins?: number;
    seedDiamonds?: number;
  } | null;
  onWalletSync?: (userId: number, wallet: WalletRecord) => void;
  onLeaderboardStat?: (userId: number, wager: number, winAmount: number) => void;
  onBroadcast?: (event: string, state: PublicCrashState) => void;
}

export function engineStateToWirePhase(state: CrashEngineState): CrashWirePhase {
  switch (state) {
    case 'WAITING':
      return 'wait';
    case 'LOCKED':
      return 'launch';
    case 'RUNNING':
      return 'fly';
    case 'CRASHED':
    case 'SETTLED':
      return 'crash';
  }
}

export class CrashGameEngine {
  public readonly waitMs: number;
  public readonly lockedMs: number;
  public readonly afterMs: number;
  public readonly growth: number;
  public readonly maxMult: number;
  public readonly historyLimit: number;
  public readonly tickBroadcastMs: number;
  public readonly minBet: number;
  public readonly maxBet: number;

  private readonly db: EconomyDatabase;
  private readonly nowFn: () => number;
  private readonly hasCustomRoller: boolean;
  private readonly rollCrashPoint: () => number;
  private readonly getUserProfile?: CrashEngineOptions['getUserProfile'];
  private readonly onWalletSync?: CrashEngineOptions['onWalletSync'];
  private readonly onLeaderboardStat?: CrashEngineOptions['onLeaderboardStat'];
  private readonly onBroadcast?: CrashEngineOptions['onBroadcast'];

  private readonly roundBetsCache = new Map<string, CrashBetRecord>();
  private readonly history: CrashHistoryEntry[] = [];
  private readonly inFlightUsers = new Set<number>();

  private roundId: number;
  private engineState: CrashEngineState = 'WAITING';
  private stateSeq = 1;
  private phaseStartedAt: number;
  private phaseEndsAt: number;
  private flightStartedAt = 0;
  private secretCrashAt = 2.0;
  private roundServerSeed = '';
  private roundServerSeedHash = '';
  private roundClientSeed = '';
  private lastCrashMult: number | null = null;
  private lastTickBroadcastAt = 0;
  private intervalHandle: ReturnType<typeof setInterval> | null = null;

  constructor(options: CrashEngineOptions) {
    this.db = options.db;
    this.waitMs = options.waitMs ?? 15_000;
    this.lockedMs = options.lockedMs ?? 1_300;
    this.afterMs = options.afterMs ?? 3_200;
    this.growth = options.growth ?? RSG_CRASH_GROWTH;
    this.maxMult = options.maxMult ?? RSG_CRASH_MAX_MULT;
    this.historyLimit = options.historyLimit ?? 20;
    this.tickBroadcastMs = options.tickBroadcastMs ?? 150;
    this.minBet = options.minBet ?? 100;
    this.maxBet = options.maxBet ?? 10_000_000;
    this.nowFn = options.nowFn ?? (() => Date.now());
    this.hasCustomRoller = typeof options.rollCrashPoint === 'function';
    this.rollCrashPoint =
      options.rollCrashPoint ?? (() => generateCrashRoundProvablyFair(this.roundId).crashAt);
    this.getUserProfile = options.getUserProfile;
    this.onWalletSync = options.onWalletSync;
    this.onLeaderboardStat = options.onLeaderboardStat;
    this.onBroadcast = options.onBroadcast;

    // 1. Recover any orphaned bets left over from a prior interrupted process
    const recovered = this.db.recoverOrphanedCrashBets();
    for (const item of recovered) {
      this.onWalletSync?.(item.bet.userId, item.wallet);
    }

    // 2. Load recent settled rounds into history cache
    const persistedRounds = this.db.getRecentCrashRounds(this.historyLimit);
    for (const r of persistedRounds) {
      this.history.push({
        roundId: r.roundId,
        crashAt: Number(r.crashAt || 1),
        ts: Number(r.settledAt || r.startedAt || this.nowFn()),
      });
    }

    const startNow = this.nowFn();
    this.roundId = this.db.getNextCrashRoundId(Math.floor(startNow / Math.max(1, this.waitMs)));
    this.phaseStartedAt = startNow;
    this.phaseEndsAt = startNow + this.waitMs;
    this.lastCrashMult = this.history.length > 0 ? this.history[this.history.length - 1].crashAt : null;
    this.prepareProvablyFairRound(this.roundId, this.hasCustomRoller);

    this.db.upsertCrashRound({
      roundId: this.roundId,
      phase: 'wait',
      engineState: 'WAITING',
      serverSeedHash: this.roundServerSeedHash,
      clientSeed: this.roundClientSeed,
      startedAt: startNow,
    });
  }

  private prepareProvablyFairRound(roundId: number, hasCustomRoller: boolean): void {
    const pf = generateCrashRoundProvablyFair(roundId);
    this.roundServerSeed = pf.serverSeed;
    this.roundServerSeedHash = pf.serverSeedHash;
    this.roundClientSeed = pf.clientSeed;
    this.secretCrashAt = hasCustomRoller
      ? Math.max(1.0, Math.min(this.maxMult, this.rollCrashPoint()))
      : pf.crashAt;
  }

  public startLoop(intervalMs = 150): void {
    if (this.intervalHandle) return;
    this.intervalHandle = setInterval(() => {
      try {
        this.tick();
      } catch (err) {
        console.error('[CrashEngine Tick Error]:', err);
      }
    }, intervalMs);
    if (typeof (this.intervalHandle as { unref?: () => void }).unref === 'function') {
      (this.intervalHandle as { unref?: () => void }).unref?.();
    }
  }

  public stopLoop(): void {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
  }

  public computeLiveMult(nowMs = this.nowFn()): number {
    if (this.engineState === 'RUNNING') {
      const elapsed = Math.max(0, (nowMs - this.flightStartedAt) / 1000);
      return Math.min(this.maxMult, Math.exp(this.growth * elapsed));
    }
    if (this.engineState === 'CRASHED' || this.engineState === 'SETTLED') {
      return this.secretCrashAt;
    }
    return 1.0;
  }

  private bumpSeq(): number {
    this.stateSeq += 1;
    return this.stateSeq;
  }

  private toPublicBet(b: CrashBetRecord): PublicCrashBet {
    return {
      betId: b.betId,
      roundId: b.roundId,
      userId: b.userId,
      userName: b.userName,
      userAvatar: b.userAvatar,
      panelId: b.panelId,
      betAmount: b.betAmount,
      status: b.status,
      cashoutMult: b.cashoutMult,
      winAmount: b.winAmount,
      createdAt: b.createdAt,
    };
  }

  private loadCurrentRoundBets(): CrashBetRecord[] {
    const rows = this.db.getCrashRoundBets(this.roundId);
    for (const r of rows) {
      this.roundBetsCache.set(r.betId, r);
    }
    return rows;
  }

  private pruneOldBetCache(nowMs: number): void {
    const cutoff = nowMs - 25 * 60 * 1000;
    const minKeep = this.roundId - 2;
    for (const [key, bet] of this.roundBetsCache.entries()) {
      if (
        bet.roundId < minKeep &&
        (bet.status === 'cashed' || bet.status === 'crashed' || bet.status === 'cancelled' || bet.createdAt < cutoff)
      ) {
        this.roundBetsCache.delete(key);
      }
    }
  }

  public getPublicState(viewerUserId?: number, nowMs = this.nowFn()): PublicCrashState {
    const betsDb = this.loadCurrentRoundBets();
    const bets: PublicCrashBet[] = [];
    const myBets: Array<PublicCrashBet & { autoTargetMult: number | null }> = [];

    for (const b of betsDb) {
      if (b.status === 'cancelled') continue;
      const pub = this.toPublicBet(b);
      bets.push(pub);
      if (viewerUserId && b.userId === viewerUserId) {
        myBets.push({ ...pub, autoTargetMult: b.autoTargetMult });
      }
    }

    bets.sort((a, b) => b.betAmount - a.betAmount || b.createdAt - a.createdAt);
    const myRoundBet = myBets.length > 0 ? myBets[0] : null;
    const wirePhase = engineStateToWirePhase(this.engineState);
    const showCrash = this.engineState === 'CRASHED' || this.engineState === 'SETTLED';

    return {
      roundId: this.roundId,
      stateSeq: this.stateSeq,
      engineState: this.engineState,
      phase: wirePhase,
      serverTime: nowMs,
      waitMs: this.waitMs,
      lockedMs: this.lockedMs,
      launchMs: this.lockedMs,
      afterMs: this.afterMs,
      phaseStartedAt: this.phaseStartedAt,
      phaseEndsAt: this.phaseEndsAt,
      flightStartedAt: this.flightStartedAt,
      growth: this.growth,
      maxMult: this.maxMult,
      liveMult: Math.floor(this.computeLiveMult(nowMs) * 100 + 1e-9) / 100,
      // Strict secrecy: NEVER leak serverSeed or crashAt prior to CRASHED/SETTLED
      crashAt: showCrash ? this.secretCrashAt : null,
      lastCrashMult: this.lastCrashMult,
      serverSeedHash: this.roundServerSeedHash || null,
      serverSeed: showCrash ? this.roundServerSeed || null : null,
      clientSeed: this.roundClientSeed || null,
      history: this.history.slice(-this.historyLimit),
      bets: bets.slice(0, 40),
      totalBetsCount: bets.length,
      ...(viewerUserId
        ? {
            myBets,
            myRoundBet,
            hasBetThisRound: Boolean(myRoundBet),
          }
        : {}),
    };
  }

  public getSnapshotSummary(): {
    roundId: number;
    stateSeq: number;
    engineState: CrashEngineState;
    phase: CrashWirePhase;
    phaseStartedAt: number;
    phaseEndsAt: number;
    flightStartedAt: number;
    crashAt: number | null;
  } {
    const showCrash = this.engineState === 'CRASHED' || this.engineState === 'SETTLED';
    return {
      roundId: this.roundId,
      stateSeq: this.stateSeq,
      engineState: this.engineState,
      phase: engineStateToWirePhase(this.engineState),
      phaseStartedAt: this.phaseStartedAt,
      phaseEndsAt: this.phaseEndsAt,
      flightStartedAt: this.flightStartedAt,
      crashAt: showCrash ? this.secretCrashAt : null,
    };
  }

  public getHistory(userId = 0, limit = 30) {
    return {
      rounds: this.db.getRecentCrashRounds(limit).reverse(),
      myBets: userId > 0 ? this.db.getUserCrashBetHistory(userId, limit) : [],
    };
  }

  public verifyRound(roundId: number) {
    const rid = Math.floor(Number(roundId) || 0);
    if (!Number.isFinite(rid) || rid <= 0) {
      throw makeCrashError('INVALID_ROUND', 'رقم الجولة غير صالح', 400);
    }
    if (rid === this.roundId && this.engineState !== 'CRASHED' && this.engineState !== 'SETTLED') {
      throw makeCrashError('ROUND_NOT_FINISHED', 'لا يمكن كشف البذرة قبل انتهاء الجولة', 409);
    }

    let serverSeed = rid === this.roundId ? this.roundServerSeed : '';
    let crashAt: number | null = rid === this.roundId ? this.secretCrashAt : null;
    let storedHash = rid === this.roundId ? this.roundServerSeedHash : '';

    if (!serverSeed) {
      const rec = this.db.getCrashRoundById(rid);
      if (!rec) {
        throw makeCrashError('NOT_FOUND', 'الجولة غير موجودة', 404);
      }
      if (rec.phase !== 'crash' || !rec.serverSeed) {
        throw makeCrashError('ROUND_NOT_FINISHED', 'لا تتوفر بيانات التحقق لهذه الجولة بعد', 409);
      }
      serverSeed = rec.serverSeed;
      crashAt = rec.crashAt;
      storedHash = rec.serverSeedHash || '';
    }

    const computed = computeProvablyFairCrashFromSeed(serverSeed, rid);
    const hashMatches = !storedHash || storedHash === computed.serverSeedHash;
    return {
      status: 'ok' as const,
      roundId: rid,
      serverSeed: computed.serverSeed,
      serverSeedHash: computed.serverSeedHash,
      clientSeed: computed.clientSeed,
      hmacHex: computed.hmacHex,
      crashAt: crashAt ?? computed.crashAt,
      computedCrashAt: computed.crashAt,
      verified: hashMatches,
    };
  }

  private emitBroadcast(event: string, nowMs = this.nowFn()): void {
    if (!this.onBroadcast) return;
    this.lastTickBroadcastAt = nowMs;
    this.onBroadcast(event, this.getPublicState(undefined, nowMs));
  }

  /**
   * Transitions current round from RUNNING (or instant-1.00x LOCKED) into CRASHED -> SETTLED.
   */
  private crashAndSettleRound(finalCrashAt: number, nowMs: number): void {
    if (this.engineState === 'CRASHED' || this.engineState === 'SETTLED') return;

    const clampedCrashAt = Math.max(1.0, Math.min(this.maxMult, Math.floor(finalCrashAt * 100 + 1e-9) / 100));
    this.engineState = 'CRASHED';
    this.secretCrashAt = clampedCrashAt;
    this.lastCrashMult = clampedCrashAt;
    this.phaseStartedAt = nowMs;
    this.phaseEndsAt = nowMs + this.afterMs;
    this.bumpSeq();

    // Immediately settle all remaining locked/active bets atomically in SQLite & reveal serverSeed
    const settledLosers = this.db.settleCrashRoundAtomic(this.roundId, clampedCrashAt, nowMs, {
      serverSeed: this.roundServerSeed || null,
      serverSeedHash: this.roundServerSeedHash || null,
      clientSeed: this.roundClientSeed || null,
    });
    this.engineState = 'SETTLED';
    this.bumpSeq();

    for (const loser of settledLosers) {
      this.roundBetsCache.set(loser.betId, loser);
      this.onLeaderboardStat?.(loser.userId, loser.betAmount, 0);
    }

    this.history.push({
      roundId: this.roundId,
      crashAt: clampedCrashAt,
      ts: nowMs,
    });
    if (this.history.length > this.historyLimit) {
      this.history.splice(0, this.history.length - this.historyLimit);
    }

    this.emitBroadcast('crash', nowMs);
  }

  /**
   * Unified Cashout Settlement Pipeline — used by BOTH manual TAKE and Auto Collect.
   */
  private settleWinningBetInternal(
    bet: CrashBetRecord,
    multToPay: number,
    source: 'manual' | 'auto',
    nowMs: number
  ): {
    ok: boolean;
    alreadyCashed: boolean;
    crashed: boolean;
    crashAt: number | null;
    winAmount: number;
    multiplier: number;
    bet: CrashBetRecord | null;
    wallet: WalletRecord;
  } {
    const profile = this.getUserProfile?.(bet.userId) || {};
    if (bet.status === 'cashed') {
      const wallet = this.db.ensureWallet(bet.userId, profile.seedCoins, profile.seedDiamonds);
      return {
        ok: true,
        alreadyCashed: true,
        crashed: false,
        crashAt: null,
        winAmount: bet.winAmount,
        multiplier: bet.cashoutMult || 1,
        bet,
        wallet,
      };
    }

    if (bet.status !== 'active' || bet.roundId !== this.roundId || this.engineState !== 'RUNNING') {
      const wallet = this.db.ensureWallet(bet.userId, profile.seedCoins, profile.seedDiamonds);
      const isCrashedState =
        this.engineState === 'CRASHED' || this.engineState === 'SETTLED' || bet.status === 'crashed';
      return {
        ok: false,
        alreadyCashed: false,
        crashed: isCrashedState,
        crashAt: isCrashedState ? this.secretCrashAt : null,
        winAmount: 0,
        multiplier: 0,
        bet,
        wallet,
      };
    }

    const safeMult = Math.max(1.0, Math.min(this.maxMult, Math.floor(multToPay * 100 + 1e-9) / 100));
    if (safeMult >= this.secretCrashAt || this.secretCrashAt <= 1.0) {
      this.crashAndSettleRound(this.secretCrashAt, nowMs);
      const wallet = this.db.ensureWallet(bet.userId, profile.seedCoins, profile.seedDiamonds);
      const latestBet = this.db.getCrashBetById(bet.betId) || bet;
      return {
        ok: false,
        alreadyCashed: false,
        crashed: true,
        crashAt: this.secretCrashAt,
        winAmount: 0,
        multiplier: 0,
        bet: latestBet,
        wallet,
      };
    }

    const paid = this.db.cashoutCrashBetAtomic({
      betId: bet.betId,
      userId: bet.userId,
      roundId: this.roundId,
      safeMult,
      seedCoins: profile.seedCoins,
      seedDiamonds: profile.seedDiamonds,
    });

    if (paid.bet) {
      this.roundBetsCache.set(paid.bet.betId, paid.bet);
    }

    if (!paid.ok) {
      const isCrashedNow = paid.bet?.status === 'crashed';
      return {
        ok: false,
        alreadyCashed: false,
        crashed: isCrashedNow,
        crashAt: isCrashedNow ? this.secretCrashAt : null,
        winAmount: 0,
        multiplier: 0,
        bet: paid.bet,
        wallet: paid.wallet,
      };
    }

    if (!paid.alreadyCashed) {
      this.bumpSeq();
      this.onWalletSync?.(bet.userId, paid.wallet);
      this.onLeaderboardStat?.(bet.userId, bet.betAmount, paid.winAmount);
      this.emitBroadcast(source === 'auto' ? 'auto-cashout' : 'cashout', nowMs);
    }

    return {
      ok: true,
      alreadyCashed: paid.alreadyCashed,
      crashed: false,
      crashAt: null,
      winAmount: paid.winAmount,
      multiplier: paid.multiplier,
      bet: paid.bet,
      wallet: paid.wallet,
    };
  }

  /**
   * Advances state machine deterministically to `nowMs`.
   */
  public tick(nowMs = this.nowFn()): void {
    if (this.engineState === 'WAITING') {
      if (nowMs >= this.phaseEndsAt) {
        this.engineState = 'LOCKED';
        this.phaseStartedAt = nowMs;
        this.phaseEndsAt = nowMs + this.lockedMs;
        if (this.hasCustomRoller) {
          this.secretCrashAt = Math.max(1.0, Math.min(this.maxMult, this.rollCrashPoint()));
        }
        this.bumpSeq();
        this.db.upsertCrashRound({
          roundId: this.roundId,
          phase: 'launch',
          engineState: 'LOCKED',
          serverSeedHash: this.roundServerSeedHash,
          clientSeed: this.roundClientSeed,
          startedAt: this.phaseStartedAt,
          lockedAt: nowMs,
        });
        this.emitBroadcast('launch', nowMs);
      }
      return;
    }

    if (this.engineState === 'LOCKED') {
      if (nowMs >= this.phaseEndsAt) {
        this.engineState = 'RUNNING';
        this.phaseStartedAt = nowMs;
        this.flightStartedAt = nowMs;
        this.phaseEndsAt = 0;
        this.bumpSeq();
        this.db.activateCrashRoundBets(this.roundId);
        for (const bet of this.roundBetsCache.values()) {
          if (bet.roundId === this.roundId && bet.status === 'locked') {
            bet.status = 'active';
          }
        }
        if (this.secretCrashAt <= 1.0) {
          this.crashAndSettleRound(1.0, nowMs);
          return;
        }
        this.emitBroadcast('fly', nowMs);
      }
      return;
    }

    if (this.engineState === 'RUNNING') {
      const liveMult = this.computeLiveMult(nowMs);

      // Process server-authoritative Auto Collect BEFORE crash boundary if autoTargetMult < crashAt
      const currentBets = this.loadCurrentRoundBets();
      for (const bet of currentBets) {
        if (
          bet.roundId === this.roundId &&
          bet.status === 'active' &&
          bet.autoTargetMult !== null &&
          bet.autoTargetMult >= 1.05 &&
          liveMult >= bet.autoTargetMult &&
          bet.autoTargetMult < this.secretCrashAt
        ) {
          try {
            this.settleWinningBetInternal(bet, bet.autoTargetMult, 'auto', nowMs);
          } catch (err) {
            console.error('[CrashEngine AutoCollect Error]:', err);
          }
        }
      }

      if (liveMult >= this.secretCrashAt || liveMult >= this.maxMult) {
        this.crashAndSettleRound(Math.min(this.maxMult, this.secretCrashAt), nowMs);
        return;
      }

      if (nowMs - this.lastTickBroadcastAt >= this.tickBroadcastMs) {
        this.bumpSeq();
        this.emitBroadcast('tick', nowMs);
      }
      return;
    }

    if (this.engineState === 'CRASHED' || this.engineState === 'SETTLED') {
      if (nowMs >= this.phaseEndsAt) {
        this.roundId = this.db.getNextCrashRoundId(this.roundId + 1);
        this.engineState = 'WAITING';
        this.phaseStartedAt = nowMs;
        this.phaseEndsAt = nowMs + this.waitMs;
        this.flightStartedAt = 0;
        this.prepareProvablyFairRound(this.roundId, this.hasCustomRoller);
        this.bumpSeq();
        this.db.upsertCrashRound({
          roundId: this.roundId,
          phase: 'wait',
          engineState: 'WAITING',
          serverSeedHash: this.roundServerSeedHash,
          clientSeed: this.roundClientSeed,
          startedAt: nowMs,
        });
        this.pruneOldBetCache(nowMs);
        this.emitBroadcast('wait', nowMs);
      }
    }
  }

  public placeBet(params: {
    userId: number;
    userName?: string;
    userAvatar?: string;
    betAmount: number;
    panelId?: number;
    autoTargetMult?: number | null;
    clientRequestId?: string;
    idempotencyKey?: string;
    seedCoins?: number;
    seedDiamonds?: number;
  }) {
    const uid = Math.floor(Number(params.userId));
    if (!Number.isFinite(uid) || uid <= 0) {
      throw makeCrashError('UNAUTHORIZED', 'يرجى تسجيل الدخول أولاً', 401);
    }
    if (this.inFlightUsers.has(uid)) {
      throw makeCrashError('CONCURRENT_ACTION', 'جاري معالجة طلبك السابق، انتظر لحظة', 409);
    }
    this.inFlightUsers.add(uid);
    try {
      const now = this.nowFn();
      this.tick(now);

      if (this.engineState !== 'WAITING' || now >= this.phaseEndsAt) {
        throw makeCrashError('BETTING_CLOSED', 'انتهت مهلة الرهان لهذه الجولة، انتظر الجولة القادمة', 409);
      }

      const rawAmount = Number(params.betAmount);
      if (!Number.isFinite(rawAmount) || !Number.isInteger(rawAmount) || rawAmount < this.minBet || rawAmount > this.maxBet) {
        throw makeCrashError('INVALID_AMOUNT', 'قيمة الرهان غير صالحة', 400);
      }

      const panelId = Number(params.panelId) === 2 ? 2 : 1;
      const rawAuto = Number(params.autoTargetMult);
      const autoTargetMult =
        Number.isFinite(rawAuto) && rawAuto >= 1.05 && rawAuto <= this.maxMult
          ? Math.round(rawAuto * 100) / 100
          : null;

      const profile = this.getUserProfile?.(uid) || {};
      const userName = String(params.userName || profile.userName || 'لاعب').slice(0, 32);
      const userAvatar = String(params.userAvatar || profile.userAvatar || '').slice(0, 500);

      const clientIdem = String(params.clientRequestId || params.idempotencyKey || '').trim();
      const betId = clientIdem
        ? `cr_${uid}_${this.roundId}_${crypto.createHash('sha256').update(clientIdem).digest('hex').slice(0, 12)}`
        : `cr_${uid}_${panelId}_${this.roundId}_${now}_${crypto.randomBytes(3).toString('hex')}`;

      const placed = this.db.placeCrashBetAtomic({
        betId,
        roundId: this.roundId,
        userId: uid,
        userName,
        userAvatar,
        panelId,
        betAmount: rawAmount,
        autoTargetMult,
        idempotencyKey: betId,
        seedCoins: params.seedCoins ?? profile.seedCoins,
        seedDiamonds: params.seedDiamonds ?? profile.seedDiamonds,
      });

      this.roundBetsCache.set(placed.bet.betId, placed.bet);
      if (!placed.replayed) {
        this.bumpSeq();
        this.onWalletSync?.(uid, placed.wallet);
        this.emitBroadcast('bet', now);
      }

      return {
        status: 'ok' as const,
        replayed: placed.replayed,
        betId: placed.bet.betId,
        roundId: placed.bet.roundId,
        queuedForNext: false,
        panelId: placed.bet.panelId,
        betAmount: placed.bet.betAmount,
        autoTargetMult: placed.bet.autoTargetMult,
        balance: placed.wallet.coins,
        walletVersion: placed.wallet.version,
        state: this.getPublicState(uid, now),
      };
    } finally {
      this.inFlightUsers.delete(uid);
    }
  }

  public cashout(params: {
    userId: number;
    betId?: string;
    seedCoins?: number;
    seedDiamonds?: number;
  }) {
    const uid = Math.floor(Number(params.userId));
    if (!Number.isFinite(uid) || uid <= 0) {
      throw makeCrashError('UNAUTHORIZED', 'يرجى تسجيل الدخول أولاً', 401);
    }
    if (this.inFlightUsers.has(uid)) {
      throw makeCrashError('CONCURRENT_ACTION', 'جاري معالجة السحب، انتظر لحظة', 409);
    }
    this.inFlightUsers.add(uid);
    try {
      const now = this.nowFn();
      this.tick(now);

      const requestedBetId = String(params.betId || '').trim();
      let bet: CrashBetRecord | null = requestedBetId
        ? this.db.getCrashBetById(requestedBetId) || this.roundBetsCache.get(requestedBetId) || null
        : null;

      if (!bet) {
        const roundBets = this.loadCurrentRoundBets();
        bet = roundBets.find((b) => b.userId === uid && b.status !== 'cancelled') || null;
      }

      const profile = this.getUserProfile?.(uid) || {};
      const seedCoins = params.seedCoins ?? profile.seedCoins;
      const seedDiamonds = params.seedDiamonds ?? profile.seedDiamonds;

      // Explicit idempotent return if already cashed out (e.g. Auto Collect fired a few ms earlier)
      if (bet && bet.userId === uid && bet.roundId === this.roundId && bet.status === 'cashed') {
        const wallet = this.db.ensureWallet(uid, seedCoins, seedDiamonds);
        return {
          status: 'ok' as const,
          alreadyCashed: true,
          crashed: false,
          multiplier: bet.cashoutMult || 1,
          winAmount: bet.winAmount,
          profit: Math.max(0, bet.winAmount - bet.betAmount),
          balance: wallet.coins,
          walletVersion: wallet.version,
          state: this.getPublicState(uid, now),
        };
      }

      if (!bet || bet.userId !== uid || bet.roundId !== this.roundId || bet.status !== 'active' || this.engineState !== 'RUNNING') {
        const wallet = this.db.ensureWallet(uid, seedCoins, seedDiamonds);
        const crashedNow =
          this.engineState === 'CRASHED' || this.engineState === 'SETTLED' || bet?.status === 'crashed';
        return {
          status: 'ok' as const,
          alreadyCashed: false,
          crashed: crashedNow,
          crashAt: crashedNow ? this.secretCrashAt : null,
          winAmount: 0,
          balance: wallet.coins,
          walletVersion: wallet.version,
          state: this.getPublicState(uid, now),
        };
      }

      const liveMult = this.computeLiveMult(now);
      const targetMult =
        bet.autoTargetMult !== null &&
        bet.autoTargetMult >= 1.05 &&
        liveMult >= bet.autoTargetMult &&
        bet.autoTargetMult < this.secretCrashAt
          ? bet.autoTargetMult
          : liveMult;

      const settled = this.settleWinningBetInternal(bet, targetMult, 'manual', now);
      if (!settled.ok) {
        return {
          status: 'ok' as const,
          alreadyCashed: false,
          crashed: true,
          crashAt: settled.crashAt ?? this.secretCrashAt,
          winAmount: 0,
          balance: settled.wallet.coins,
          walletVersion: settled.wallet.version,
          state: this.getPublicState(uid, now),
        };
      }

      return {
        status: 'ok' as const,
        alreadyCashed: settled.alreadyCashed,
        crashed: false,
        multiplier: settled.multiplier,
        winAmount: settled.winAmount,
        profit: Math.max(0, settled.winAmount - bet.betAmount),
        balance: settled.wallet.coins,
        walletVersion: settled.wallet.version,
        state: this.getPublicState(uid, now),
      };
    } finally {
      this.inFlightUsers.delete(uid);
    }
  }
}
