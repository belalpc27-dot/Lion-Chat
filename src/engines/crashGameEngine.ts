import { ensureSessionRecovered, getAuthHeaders, getAuthToken } from '../utils/authToken.ts';

export const CRASH_BET_STEPS = [
  100, 500, 1000, 2000, 5000, 10000, 25000, 50000,
  100000, 250000, 500000, 1000000, 2000000, 5000000, 10000000,
] as const;

export const CRASH_AC_STEPS = [1.2, 1.5, 2, 2.5, 3, 5, 10, 20] as const;

export type CrashWirePhase = 'wait' | 'launch' | 'fly' | 'crash';
export type CrashPanelState = 'idle' | 'queued' | 'active';
export type CrashAdjustKind = 'minus' | 'plus' | 'min' | 'half' | 'dbl' | 'max';

export interface CrashLiveBetItem {
  betId: string;
  roundId: number;
  userId: number;
  userName: string;
  userAvatar?: string;
  panelId: number;
  betAmount: number;
  status: 'locked' | 'queued' | 'active' | 'cashed' | 'crashed' | 'cancelled';
  cashoutMult: number | null;
  winAmount: number;
  createdAt: number;
  autoTargetMult?: number | null;
  isPendingLocal?: boolean;
}

export interface CrashHistoryChip {
  roundId: number;
  crashAt: number;
  ts: number;
  win: boolean;
  wonBet: boolean;
}

export interface CrashPanelSnapshot {
  n: 1 | 2;
  bet: number;
  state: CrashPanelState;
  stake: number;
  betId: string | null;
  betRoundId: number;
  busy: boolean;
  auto: boolean;
  acOn: boolean;
  acAt: number;
}

export interface CrashPopupSnapshot {
  id: number;
  mult: number;
  profit: number;
  winAmount: number;
  betAmount: number;
  createdAt: number;
}

export interface CrashToastSnapshot {
  id: number;
  msg: string;
  createdAt: number;
}

export interface CrashEngineSnapshot {
  roundId: number;
  stateSeq: number;
  phase: CrashWirePhase;
  engineState: string;
  serverTime: number;
  serverClockOffsetMs: number;
  waitMs: number;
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
  serverSeedHash: string | null;
  serverSeed: string | null;
  balance: number;
  balanceLoaded: boolean;
  userId: number;
  reconnecting: boolean;
  hasBetThisRound: boolean;
  myRoundBet: CrashLiveBetItem | null;
  panels: [CrashPanelSnapshot, CrashPanelSnapshot];
  liveBets: CrashLiveBetItem[];
  totalBetsCount: number;
  history: CrashHistoryChip[];
  popup: CrashPopupSnapshot | null;
  toast: CrashToastSnapshot | null;
  sfxQueue: Array<{ id: number; clip: string }>;
}

export interface CrashGameEngineOptions {
  userId?: number;
  initialBalance?: number;
  initialWalletVersion?: number;
  onWalletSync?: (balance: number, walletVersion?: number) => void;
  onSnapshot?: (snapshot: CrashEngineSnapshot) => void;
}

export class CrashGameEngine {
  private readonly listeners = new Set<(snap: CrashEngineSnapshot) => void>();
  private readonly onWalletSync?: (balance: number, walletVersion?: number) => void;

  private userId = 0;
  private balance = 0;
  private balanceLoaded = false;
  private lastWalletVersion = 0;
  private defaultBetAdjusted = false;

  private roundId = 0;
  private lastStateSeq = 0;
  private phase: CrashWirePhase = 'wait';
  private engineState = 'WAITING';
  private serverTime = Date.now();
  private serverClockOffsetMs = 0;
  private waitMs = 15_000;
  private launchMs = 1_300;
  private afterMs = 3_200;
  private phaseStartedAt = 0;
  private phaseEndsAt = 0;
  private flightStartedAt = 0;
  private growth = 0.07;
  private maxMult = 40;
  private liveMult = 1.0;
  private crashAt: number | null = null;
  private lastCrashMult: number | null = null;
  private serverSeedHash: string | null = null;
  private serverSeed: string | null = null;
  private lastServerStateAt = 0;
  private reconnecting = false;

  private panels: [CrashPanelSnapshot, CrashPanelSnapshot] = [
    { n: 1, bet: 1000, state: 'idle', stake: 0, betId: null, betRoundId: 0, busy: false, auto: false, acOn: false, acAt: 2 },
    { n: 2, bet: 1000, state: 'idle', stake: 0, betId: null, betRoundId: 0, busy: false, auto: false, acOn: false, acAt: 2 },
  ];

  private serverLiveBets: CrashLiveBetItem[] = [];
  private totalBetsCount = 0;
  private myRoundBet: CrashLiveBetItem | null = null;
  private rawHistory: Array<{ roundId: number; crashAt: number; ts: number }> = [];
  private readonly myWonRounds = new Set<number>();
  private readonly serverPoppedBetIds = new Set<string>();
  private readonly pendingBetKeys = new Map<string, string>();

  private popup: CrashPopupSnapshot | null = null;
  private popupSeq = 0;
  private toast: CrashToastSnapshot | null = null;
  private toastSeq = 0;
  private sfxSeq = 0;
  private sfxQueue: Array<{ id: number; clip: string }> = [];

  // Anti-race & concurrency guards
  private stateReqSeq = 0;
  private lastAppliedGetSeq = 0;
  private getSyncInFlight = false;
  private pendingAuthRefresh = false;
  private actionInFlight = false;
  private actionStartedAt = 0;
  private panelMutationAt: Record<1 | 2, number> = { 1: 0, 2: 0 };
  private serverAutoBetFiredRound = 0;
  private lastAutoFallbackAt = 0;
  private lastPollAttemptAt = 0;
  private loopTimer: ReturnType<typeof setInterval> | null = null;
  private destroyed = false;

  constructor(options: CrashGameEngineOptions = {}) {
    this.onWalletSync = options.onWalletSync;
    if (options.onSnapshot) {
      this.listeners.add(options.onSnapshot);
    }
    if (typeof options.userId === 'number' && options.userId > 0) {
      this.userId = Math.floor(options.userId);
    }
    if (typeof options.initialBalance === 'number' && Number.isFinite(options.initialBalance)) {
      this.balance = Math.max(0, Math.floor(options.initialBalance));
      this.balanceLoaded = true;
      this.adjustDefaultBetsOnce();
    }
    if (typeof options.initialWalletVersion === 'number' && options.initialWalletVersion > 0) {
      this.lastWalletVersion = Math.floor(options.initialWalletVersion);
    }
    this.startLoop();
  }

  public subscribe(fn: (snap: CrashEngineSnapshot) => void): () => void {
    this.listeners.add(fn);
    try {
      fn(this.getSnapshot());
    } catch {
      // ignore subscriber failure
    }
    return () => {
      this.listeners.delete(fn);
    };
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    this.listeners.clear();
  }

  public setExternalWallet(userId: number, balance: number, walletVersion?: number): void {
    const uid = Math.floor(Number(userId) || 0);
    if (uid > 0 && uid !== this.userId) {
      this.userId = uid;
      this.lastWalletVersion = 0;
    }
    if (this.applyWalletUpdate(balance, walletVersion, false)) {
      this.emitSnapshot();
    }
  }

  private startLoop(): void {
    if (this.loopTimer) return;
    this.loopTimer = setInterval(() => {
      if (this.destroyed) return;
      this.maintenanceTick();
    }, 220);
  }

  private serverNow(): number {
    return Date.now() - this.serverClockOffsetMs;
  }

  private pushSfx(clip: string): void {
    this.sfxSeq += 1;
    this.sfxQueue.push({ id: this.sfxSeq, clip });
    if (this.sfxQueue.length > 16) {
      this.sfxQueue.splice(0, this.sfxQueue.length - 16);
    }
  }

  private showToast(msg: string): void {
    this.toastSeq += 1;
    this.toast = { id: this.toastSeq, msg: String(msg || ''), createdAt: Date.now() };
    this.emitSnapshot();
  }

  private triggerPopupForBet(
    multVal: number,
    winAmount: number,
    betAmount: number,
    betId?: string | null,
    roundId?: number
  ): void {
    if (betId) {
      if (this.serverPoppedBetIds.has(betId)) return;
      this.serverPoppedBetIds.add(betId);
    }
    if (roundId) {
      this.myWonRounds.add(roundId);
    }
    const safeMult = Number(multVal) || this.computeCurrentLiveMult() || 1;
    const profit = Math.max(0, (Number(winAmount) || 0) - (Number(betAmount) || 0));
    this.popupSeq += 1;
    this.popup = {
      id: this.popupSeq,
      mult: safeMult,
      profit,
      winAmount: Number(winAmount) || 0,
      betAmount: Number(betAmount) || 0,
      createdAt: Date.now(),
    };
    this.pushSfx('U8');
    this.pushSfx(safeMult >= 10 ? 'U2' : 'U1');
  }

  private adjustDefaultBetsOnce(): void {
    if (this.defaultBetAdjusted || !this.balanceLoaded || this.balance <= 0) return;
    this.defaultBetAdjusted = true;
    if (this.balance < this.panels[0].bet) {
      const affordable =
        [...CRASH_BET_STEPS].reverse().find((s) => s <= this.balance) || CRASH_BET_STEPS[0];
      for (const p of this.panels) {
        if (p.state === 'idle') p.bet = affordable;
      }
    }
  }

  private applyWalletUpdate(balance: number, walletVersion?: number, notifyOwner = true): boolean {
    if (typeof balance !== 'number' || !Number.isFinite(balance)) return false;
    const ver =
      typeof walletVersion === 'number' && Number.isFinite(walletVersion) && walletVersion > 0
        ? Math.floor(walletVersion)
        : 0;
    if (ver > 0 && this.lastWalletVersion > 0 && ver < this.lastWalletVersion) {
      return false;
    }
    if (ver > this.lastWalletVersion) {
      this.lastWalletVersion = ver;
    }
    this.balance = Math.max(0, Math.floor(balance));
    this.balanceLoaded = true;
    this.adjustDefaultBetsOnce();
    if (notifyOwner) {
      this.onWalletSync?.(this.balance, ver > 0 ? ver : undefined);
    }
    return true;
  }

  private computeCurrentLiveMult(): number {
    if (this.phase === 'fly' && this.flightStartedAt > 0) {
      const elapsed = Math.max(0, (this.serverNow() - this.flightStartedAt) / 1000);
      return Math.min(this.maxMult, Math.exp(this.growth * elapsed));
    }
    if (this.phase === 'crash' && this.crashAt !== null) {
      return this.crashAt;
    }
    return this.liveMult || 1.0;
  }

  public hasBetThisRound(): boolean {
    return Boolean(
      (this.myRoundBet &&
        this.myRoundBet.roundId === this.roundId &&
        this.myRoundBet.status !== 'cancelled') ||
        this.panels.some((p) => p.state !== 'idle' && p.betRoundId === this.roundId)
    );
  }

  public isBettingOpen(): boolean {
    if (this.phase !== 'wait' || this.roundId <= 0) return false;
    if (this.phaseEndsAt > 0) {
      return Math.max(0, (this.phaseEndsAt - this.serverNow()) / 1000) > 0.05;
    }
    return true;
  }

  private canEditPanelControls(p: CrashPanelSnapshot): boolean {
    return p.state === 'idle' && !p.busy && !this.actionInFlight && !this.hasBetThisRound();
  }

  private getOrCreateClientRequestId(p: CrashPanelSnapshot, roundId: number, amount: number): { sig: string; key: string } {
    const sig = `${p.n}:${roundId}:${amount}:${p.acOn ? p.acAt : 0}`;
    let key = this.pendingBetKeys.get(sig);
    if (!key) {
      key = `cb_${roundId}_${p.n}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      this.pendingBetKeys.set(sig, key);
    }
    return { sig, key };
  }

  private buildDisplayLiveBets(): CrashLiveBetItem[] {
    const list = this.serverLiveBets.slice();
    if (this.myRoundBet && this.myRoundBet.roundId === this.roundId && this.myRoundBet.status !== 'cancelled') {
      const existsInServer = list.some(
        (lb) =>
          (this.myRoundBet!.betId && lb.betId === this.myRoundBet!.betId) ||
          (this.userId > 0 && Number(lb.userId) === this.userId)
      );
      if (!existsInServer) {
        const panelNum = this.myRoundBet.panelId === 2 ? 2 : 1;
        list.unshift({
          ...this.myRoundBet,
          userName: `You (P${panelNum})`,
          isPendingLocal: true,
        });
      }
    } else {
      const activeLocal = this.panels.find((p) => p.state !== 'idle' && p.betRoundId === this.roundId);
      if (activeLocal) {
        const existsInServer = list.some(
          (lb) =>
            (activeLocal.betId && lb.betId === activeLocal.betId) ||
            (this.userId > 0 && Number(lb.userId) === this.userId)
        );
        if (!existsInServer) {
          list.unshift({
            betId: activeLocal.betId || `local_p${activeLocal.n}`,
            roundId: this.roundId,
            userId: this.userId,
            userName: `You (P${activeLocal.n})`,
            panelId: activeLocal.n,
            betAmount: activeLocal.stake || activeLocal.bet,
            status: activeLocal.state === 'active' ? 'active' : 'queued',
            cashoutMult: null,
            winAmount: 0,
            createdAt: Date.now(),
            isPendingLocal: true,
          });
        }
      }
    }
    return list;
  }

  public getSnapshot(): CrashEngineSnapshot {
    const liveBets = this.buildDisplayLiveBets();
    const history: CrashHistoryChip[] = this.rawHistory.slice(-20).map((item) => {
      const m = Number(item.crashAt) || 1;
      const rid = Number(item.roundId) || 0;
      return {
        roundId: rid,
        crashAt: m,
        ts: Number(item.ts) || 0,
        win: m >= 2.0,
        wonBet: this.myWonRounds.has(rid),
      };
    });

    return {
      roundId: this.roundId,
      stateSeq: this.lastStateSeq,
      phase: this.phase,
      engineState: this.engineState,
      serverTime: this.serverTime,
      serverClockOffsetMs: this.serverClockOffsetMs,
      waitMs: this.waitMs,
      launchMs: this.launchMs,
      afterMs: this.afterMs,
      phaseStartedAt: this.phaseStartedAt,
      phaseEndsAt: this.phaseEndsAt,
      flightStartedAt: this.flightStartedAt,
      growth: this.growth,
      maxMult: this.maxMult,
      liveMult: this.computeCurrentLiveMult(),
      crashAt: this.crashAt,
      lastCrashMult: this.lastCrashMult,
      serverSeedHash: this.serverSeedHash,
      serverSeed: this.serverSeed,
      balance: this.balance,
      balanceLoaded: this.balanceLoaded,
      userId: this.userId,
      reconnecting: this.reconnecting,
      hasBetThisRound: this.hasBetThisRound(),
      myRoundBet: this.myRoundBet ? { ...this.myRoundBet } : null,
      panels: [{ ...this.panels[0] }, { ...this.panels[1] }],
      liveBets,
      totalBetsCount: Math.max(this.totalBetsCount, liveBets.length),
      history,
      popup: this.popup ? { ...this.popup } : null,
      toast: this.toast ? { ...this.toast } : null,
      sfxQueue: this.sfxQueue.slice(),
    };
  }

  private emitSnapshot(): void {
    if (this.destroyed) return;
    const snap = this.getSnapshot();
    for (const fn of this.listeners) {
      try {
        fn(snap);
      } catch {
        // ignore listener failure
      }
    }
  }

  public handleWsState(st: any, eventName = 'ws'): void {
    this.applyServerState(st, { source: 'ws', eventName });
  }

  private applyServerState(
    st: any,
    meta: { source: 'ws' | 'get' | 'post'; reqSeq?: number; eventName?: string }
  ): void {
    if (!st || typeof st.roundId !== 'number') return;

    // Anti-Race Guard 1: ignore stale GET responses superseded by newer GETs
    if (meta.source === 'get' && typeof meta.reqSeq === 'number' && meta.reqSeq < this.lastAppliedGetSeq) {
      return;
    }

    // Anti-Race Guard 2: ignore strictly older round or out-of-order stateSeq
    if (this.roundId > 0 && st.roundId < this.roundId) return;
    if (st.roundId === this.roundId && typeof st.stateSeq === 'number' && st.stateSeq < this.lastStateSeq) {
      return;
    }

    if (meta.source === 'get' && typeof meta.reqSeq === 'number') {
      this.lastAppliedGetSeq = meta.reqSeq;
    }

    const nowMs = Date.now();
    this.lastServerStateAt = nowMs;
    this.reconnecting = false;

    if (typeof st.serverTime === 'number' && Number.isFinite(st.serverTime)) {
      this.serverTime = st.serverTime;
      this.serverClockOffsetMs = nowMs - st.serverTime;
    }
    if (typeof st.waitMs === 'number' && st.waitMs > 0) this.waitMs = st.waitMs;
    if (typeof st.launchMs === 'number' && st.launchMs > 0) this.launchMs = st.launchMs;
    else if (typeof st.lockedMs === 'number' && st.lockedMs > 0) this.launchMs = st.lockedMs;
    if (typeof st.afterMs === 'number' && st.afterMs > 0) this.afterMs = st.afterMs;
    if (typeof st.growth === 'number' && st.growth > 0) this.growth = st.growth;
    if (typeof st.maxMult === 'number' && st.maxMult > 1) this.maxMult = st.maxMult;

    if (typeof st.balance === 'number' && Number.isFinite(st.balance)) {
      this.applyWalletUpdate(st.balance, st.walletVersion, true);
    }

    const prevRoundId = this.roundId;
    const prevPhase = this.phase;
    const roundChanged = prevRoundId !== 0 && prevRoundId !== st.roundId;

    if (roundChanged) {
      this.lastStateSeq = 0;
      this.myRoundBet = null;
      this.serverAutoBetFiredRound = 0;
      for (const p of this.panels) {
        if (p.betRoundId && p.betRoundId !== st.roundId && !p.busy) {
          p.state = 'idle';
          p.stake = 0;
          p.betId = null;
          p.betRoundId = 0;
        }
      }
    }

    if (typeof st.stateSeq === 'number' && st.stateSeq > this.lastStateSeq) {
      this.lastStateSeq = st.stateSeq;
    }

    this.roundId = st.roundId;
    this.engineState = String(st.engineState || this.engineState);
    this.phase = (st.phase || 'wait') as CrashWirePhase;
    this.phaseStartedAt = Number(st.phaseStartedAt) || this.serverNow();
    this.phaseEndsAt = Number(st.phaseEndsAt) || (this.phaseStartedAt + this.waitMs);
    if (typeof st.flightStartedAt === 'number' && st.flightStartedAt > 0) {
      this.flightStartedAt = st.flightStartedAt;
    } else if (this.phase === 'wait') {
      this.flightStartedAt = 0;
    }
    this.liveMult = typeof st.liveMult === 'number' ? st.liveMult : this.liveMult;
    this.lastCrashMult = typeof st.lastCrashMult === 'number' ? st.lastCrashMult : this.lastCrashMult;
    this.crashAt = this.phase === 'crash' ? (Number(st.crashAt) || this.lastCrashMult || 1) : null;
    this.serverSeedHash = typeof st.serverSeedHash === 'string' ? st.serverSeedHash : this.serverSeedHash;
    this.serverSeed = this.phase === 'crash' && typeof st.serverSeed === 'string' ? st.serverSeed : null;

    if (Array.isArray(st.history)) {
      this.rawHistory = st.history.slice(-20).map((item: any) => ({
        roundId: Number(item.roundId) || 0,
        crashAt: Number(item.crashAt) || 1,
        ts: Number(item.ts) || 0,
      }));
    }

    this.serverLiveBets = Array.isArray(st.bets) ? st.bets : [];
    this.totalBetsCount = Number(st.totalBetsCount) || this.serverLiveBets.length;

    // Detect server-side cashed bets (e.g. Auto Collect or manual cashout broadcast)
    let shouldSyncAfterAutoCash = false;
    for (const lb of this.serverLiveBets) {
      if (!lb) continue;
      const isMine =
        (this.userId > 0 && Number(lb.userId) === this.userId) ||
        this.panels.some((p) => p.betId && p.betId === lb.betId);

      if (isMine && Number(lb.roundId) === st.roundId && lb.status !== 'cancelled') {
        if (!this.myRoundBet || this.myRoundBet.betId === lb.betId || this.myRoundBet.roundId !== st.roundId) {
          this.myRoundBet = { ...this.myRoundBet, ...lb };
        } else if (lb.status === 'cashed' || lb.status === 'crashed') {
          this.myRoundBet = { ...this.myRoundBet, ...lb };
        }
      }

      if (lb.status === 'cashed' && isMine && !this.serverPoppedBetIds.has(lb.betId)) {
        for (const p of this.panels) {
          if (p.betId === lb.betId) {
            p.state = 'idle';
            p.stake = 0;
            p.betId = null;
            p.betRoundId = 0;
            p.busy = false;
          }
        }
        this.myRoundBet = { ...(this.myRoundBet || {}), ...lb, status: 'cashed' };
        this.triggerPopupForBet(
          Number(lb.cashoutMult) || this.computeCurrentLiveMult(),
          lb.winAmount,
          lb.betAmount,
          lb.betId,
          lb.roundId
        );
        shouldSyncAfterAutoCash = true;
      }
    }

    // Reconcile myBets from authenticated HTTP state/session responses, guarded by panelMutationAt barrier
    if (Array.isArray(st.myBets)) {
      const serverCurrent =
        st.myBets.find((mb: any) => Number(mb.roundId) === st.roundId && mb.status !== 'cancelled') || null;
      const barrierActive = this.panels.some((p) => nowMs - this.panelMutationAt[p.n] < 1600);
      if (!barrierActive || serverCurrent) {
        this.myRoundBet = serverCurrent ? { ...serverCurrent } : null;
      }
      for (const p of this.panels) {
        const recentlyMutated = meta.source === 'get' && nowMs - this.panelMutationAt[p.n] < 1600;
        const live = st.myBets.find(
          (mb: any) =>
            Number(mb.roundId) === st.roundId &&
            Number(mb.panelId) === p.n &&
            (mb.status === 'active' || mb.status === 'locked' || mb.status === 'queued')
        );
        if (live) {
          p.betId = live.betId;
          p.stake = Number(live.betAmount) || p.stake || p.bet;
          p.betRoundId = Number(live.roundId) || st.roundId;
          p.state = live.status === 'active' ? 'active' : 'queued';
          if (typeof live.autoTargetMult === 'number' && live.autoTargetMult >= 1.05) {
            p.acOn = true;
            p.acAt = live.autoTargetMult;
          }
        } else if (!p.busy && !recentlyMutated) {
          p.state = 'idle';
          p.stake = 0;
          p.betId = null;
          p.betRoundId = 0;
        }
      }
    } else if (st.myRoundBet && Number(st.myRoundBet.roundId) === st.roundId && st.myRoundBet.status !== 'cancelled') {
      this.myRoundBet = { ...st.myRoundBet };
    }

    // Phase transitions
    if (this.phase === 'fly' && prevPhase !== 'fly') {
      for (const p of this.panels) {
        if (p.state === 'queued' && p.betRoundId === this.roundId) {
          p.state = 'active';
        }
      }
      if (this.myRoundBet && this.myRoundBet.roundId === this.roundId && (this.myRoundBet.status === 'locked' || this.myRoundBet.status === 'queued')) {
        this.myRoundBet = { ...this.myRoundBet, status: 'active' };
      }
      this.pushSfx('C2');
    } else if (this.phase === 'crash' && prevPhase !== 'crash') {
      const hadActive = this.panels.some(
        (p) => p.state === 'active' || (p.state === 'queued' && p.betRoundId === this.roundId)
      );
      if (hadActive) this.pushSfx('U3');
      this.pushSfx('C7');
      for (const p of this.panels) {
        if (p.state === 'active' || (p.state === 'queued' && p.betRoundId === this.roundId)) {
          if (this.myRoundBet && this.myRoundBet.betId === p.betId && this.myRoundBet.status !== 'cashed') {
            this.myRoundBet = { ...this.myRoundBet, status: 'crashed', winAmount: 0 };
          }
          p.state = 'idle';
          p.stake = 0;
          p.betId = null;
          p.betRoundId = 0;
          p.busy = false;
        }
      }
    } else if (this.phase === 'wait' && prevRoundId && prevRoundId !== this.roundId) {
      if (this.userId > 0 && !Array.isArray(st.myBets)) {
        void this.refresh(true);
      }
    }

    if (shouldSyncAfterAutoCash) {
      void this.refresh(true);
    }

    this.emitSnapshot();
  }

  public async refresh(preferAuth = true): Promise<void> {
    if (this.destroyed) return;
    if (this.getSyncInFlight) {
      if (preferAuth) this.pendingAuthRefresh = true;
      return;
    }

    const reqSeq = ++this.stateReqSeq;
    this.getSyncInFlight = true;
    this.lastPollAttemptAt = Date.now();

    try {
      let useAuth = preferAuth;
      if (useAuth && !getAuthToken()) {
        await ensureSessionRecovered().catch(() => null);
        if (!getAuthToken()) {
          useAuth = false;
        }
      }

      const url = useAuth ? '/api/games/rsg-crash/session' : '/api/games/rsg-crash/state';
      const res = await fetch(url, {
        method: 'GET',
        credentials: 'include',
        headers: getAuthHeaders({ Accept: 'application/json' }),
      });

      if (res.status === 401 && useAuth) {
        await ensureSessionRecovered().catch(() => null);
        const retryUrl = getAuthToken() ? '/api/games/rsg-crash/session' : '/api/games/rsg-crash/state';
        const retryRes = await fetch(retryUrl, {
          method: 'GET',
          credentials: 'include',
          headers: getAuthHeaders({ Accept: 'application/json' }),
        });
        if (!retryRes.ok) return;
        const retryData = await retryRes.json().catch(() => null);
        this.processHttpStatePayload(retryData, reqSeq);
        return;
      }

      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      this.processHttpStatePayload(data, reqSeq);
    } catch {
      // non-fatal transient polling error
    } finally {
      this.getSyncInFlight = false;
      if (this.pendingAuthRefresh) {
        this.pendingAuthRefresh = false;
        void this.refresh(true);
      }
    }
  }

  private processHttpStatePayload(data: any, reqSeq: number): void {
    if (!data || this.destroyed) return;
    if (typeof data.userId === 'number' && data.userId > 0) {
      this.userId = Math.floor(data.userId);
    }
    if (typeof data.balance === 'number' && Number.isFinite(data.balance)) {
      this.applyWalletUpdate(data.balance, data.walletVersion, true);
    }
    if (data.state && typeof data.state.roundId === 'number') {
      this.applyServerState(data.state, { source: 'get', reqSeq });
    } else if (typeof data.roundId === 'number') {
      this.applyServerState(data, { source: 'get', reqSeq });
    } else {
      this.emitSnapshot();
    }
  }

  private setActionBusy(p: CrashPanelSnapshot, busy: boolean): void {
    p.busy = busy;
    this.actionInFlight = busy;
    this.actionStartedAt = busy ? Date.now() : 0;
    this.emitSnapshot();
  }

  public async placeBet(panelId: 1 | 2): Promise<void> {
    const p = this.panels[panelId === 2 ? 1 : 0];
    if (p.state !== 'idle' || p.busy || this.actionInFlight) return;

    if (!this.isBettingOpen()) {
      this.showToast('Betting closed — wait next round');
      return;
    }
    if (this.hasBetThisRound()) {
      this.showToast('1 bet per round only');
      return;
    }
    if (this.balance < p.bet) {
      p.auto = false;
      this.showToast(this.balanceLoaded ? 'Not enough points' : 'Syncing balance...');
      return;
    }

    if (!getAuthToken()) {
      await ensureSessionRecovered().catch(() => null);
    }

    this.setActionBusy(p, true);
    const amount = Math.floor(p.bet);
    const roundIdAtSend = this.roundId;
    const { sig, key } = this.getOrCreateClientRequestId(p, roundIdAtSend, amount);
    this.panelMutationAt[p.n] = Date.now();
    this.stateReqSeq += 1;

    const body: Record<string, unknown> = {
      betAmount: amount,
      panelId: p.n,
      clientRequestId: key,
    };
    if (p.acOn && p.acAt >= 1.05) {
      body.autoTargetMult = p.acAt;
    }

    try {
      const res = await fetch('/api/games/rsg-crash/bet', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders({
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-Idempotency-Key': key,
        }),
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status >= 400 && res.status < 500) {
          this.pendingBetKeys.delete(sig);
        }
        this.setActionBusy(p, false);
        p.auto = false;
        this.showToast(data?.error || data?.message || 'Bet failed');
        void this.refresh(true);
        return;
      }

      this.pendingBetKeys.delete(sig);
      this.panelMutationAt[p.n] = Date.now();
      this.lastAppliedGetSeq = Math.max(this.lastAppliedGetSeq, this.stateReqSeq);
      this.setActionBusy(p, false);

      if (typeof data.balance === 'number') {
        this.applyWalletUpdate(data.balance, data.walletVersion, true);
      }
      p.betId = data.betId;
      p.stake = Number(data.betAmount) || amount;
      p.betRoundId = Number(data.roundId) || roundIdAtSend;
      p.state = 'queued';
      this.myRoundBet = {
        betId: data.betId,
        roundId: p.betRoundId,
        userId: this.userId,
        userName: 'You',
        panelId: p.n,
        betAmount: p.stake,
        autoTargetMult:
          typeof data.autoTargetMult === 'number' ? data.autoTargetMult : p.acOn ? p.acAt : null,
        status: 'queued',
        cashoutMult: null,
        winAmount: 0,
        createdAt: Date.now(),
      };
      this.pushSfx('C8');
      if (data.state) {
        this.applyServerState(data.state, { source: 'post', eventName: 'bet' });
      } else {
        this.emitSnapshot();
      }
    } catch {
      this.setActionBusy(p, false);
      p.auto = false;
      this.showToast('Network error placing bet');
      void this.refresh(true);
    }
  }

  public async cashout(panelId: 1 | 2, autoTargetMult?: number): Promise<void> {
    const p = this.panels[panelId === 2 ? 1 : 0];
    if (p.state !== 'active' || this.phase !== 'fly' || p.busy || this.actionInFlight || !p.betId) {
      return;
    }

    this.setActionBusy(p, true);
    const stake = p.stake;
    const betId = p.betId;
    const rid = p.betRoundId || this.roundId;
    this.panelMutationAt[p.n] = Date.now();
    this.stateReqSeq += 1;

    try {
      const res = await fetch('/api/games/rsg-crash/cashout', {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders({
          Accept: 'application/json',
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify({
          betId,
          autoTargetMult: typeof autoTargetMult === 'number' ? autoTargetMult : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      this.panelMutationAt[p.n] = Date.now();
      this.lastAppliedGetSeq = Math.max(this.lastAppliedGetSeq, this.stateReqSeq);
      this.setActionBusy(p, false);

      if (!res.ok) {
        this.showToast(data?.error || data?.message || 'Cashout failed');
        void this.refresh(true);
        return;
      }

      if (typeof data.balance === 'number') {
        this.applyWalletUpdate(data.balance, data.walletVersion, true);
      }
      if (data.state) {
        this.applyServerState(data.state, { source: 'post', eventName: 'cashout' });
      }
      if (!data.crashed && Number(data.winAmount) > 0) {
        const m = Number(data.multiplier) || this.computeCurrentLiveMult();
        const winAmt = Number(data.winAmount);
        p.state = 'idle';
        p.stake = 0;
        p.betId = null;
        p.betRoundId = 0;
        this.myRoundBet = {
          betId,
          roundId: rid,
          userId: this.userId,
          userName: 'You',
          panelId: p.n,
          betAmount: stake,
          status: 'cashed',
          cashoutMult: m,
          winAmount: winAmt,
          createdAt: Date.now(),
        };
        this.triggerPopupForBet(m, winAmt, stake, betId, rid);
        this.emitSnapshot();
      } else if (data.crashed) {
        p.state = 'idle';
        p.stake = 0;
        p.betId = null;
        p.betRoundId = 0;
        if (this.myRoundBet && this.myRoundBet.betId === betId) {
          this.myRoundBet = { ...this.myRoundBet, status: 'crashed', winAmount: 0 };
        }
        this.emitSnapshot();
      }
    } catch {
      this.setActionBusy(p, false);
      this.showToast('Cashout failed');
      void this.refresh(true);
    }
  }

  public pressMain(panelId: 1 | 2): void {
    const p = this.panels[panelId === 2 ? 1 : 0];
    if (p.busy || this.actionInFlight) return;
    if (p.state === 'active') {
      if (this.phase !== 'fly') return;
      void this.cashout(p.n);
      return;
    }
    this.pushSfx('U4');
    if (p.state === 'queued') {
      this.showToast('Bet locked — cannot cancel');
      return;
    }
    void this.placeBet(p.n);
  }

  public toggleAuto(panelId: 1 | 2): void {
    const p = this.panels[panelId === 2 ? 1 : 0];
    const next = !p.auto;
    if (next) {
      for (const other of this.panels) {
        if (other.n !== p.n) other.auto = false;
      }
    }
    p.auto = next;
    this.pushSfx(p.auto ? 'U7' : 'U6');
    this.emitSnapshot();
    if (
      p.auto &&
      this.isBettingOpen() &&
      !this.hasBetThisRound() &&
      p.state === 'idle' &&
      !p.busy &&
      !this.actionInFlight
    ) {
      this.serverAutoBetFiredRound = this.roundId;
      void this.placeBet(p.n);
    }
  }

  public toggleAutoCash(panelId: 1 | 2): void {
    const p = this.panels[panelId === 2 ? 1 : 0];
    if (!this.canEditPanelControls(p)) {
      this.showToast(this.hasBetThisRound() ? 'Auto collect locked for this round' : 'Wait for next round');
      return;
    }
    p.acOn = !p.acOn;
    this.pushSfx('U6');
    this.emitSnapshot();
  }

  public stepAutoCash(panelId: 1 | 2, dir = 1): void {
    const p = this.panels[panelId === 2 ? 1 : 0];
    if (!this.canEditPanelControls(p)) {
      this.showToast(this.hasBetThisRound() ? 'Auto collect locked for this round' : 'Wait for next round');
      return;
    }
    const stepDir = dir < 0 ? -1 : 1;
    let curIdx = CRASH_AC_STEPS.indexOf(p.acAt as (typeof CRASH_AC_STEPS)[number]);
    if (curIdx === -1) curIdx = CRASH_AC_STEPS.indexOf(2);
    const nextIdx = (curIdx + stepDir + CRASH_AC_STEPS.length) % CRASH_AC_STEPS.length;
    p.acAt = CRASH_AC_STEPS[nextIdx];
    this.pushSfx('U6');
    this.emitSnapshot();
  }

  public adjust(panelId: 1 | 2, how: CrashAdjustKind): void {
    const p = this.panels[panelId === 2 ? 1 : 0];
    if (!this.canEditPanelControls(p)) return;
    this.pushSfx('U5');
    const minBet = CRASH_BET_STEPS[0];
    const maxBet = CRASH_BET_STEPS[CRASH_BET_STEPS.length - 1];
    const idx = CRASH_BET_STEPS.findIndex((s) => s >= p.bet);
    let v = p.bet;

    if (how === 'minus') {
      v = CRASH_BET_STEPS[Math.max(0, (idx === -1 ? CRASH_BET_STEPS.length - 1 : idx) - 1)];
    } else if (how === 'plus') {
      const nextI =
        idx === -1
          ? CRASH_BET_STEPS.length - 1
          : CRASH_BET_STEPS[idx] > p.bet
            ? idx
            : idx + 1;
      v = CRASH_BET_STEPS[Math.min(CRASH_BET_STEPS.length - 1, nextI)];
    } else if (how === 'min') {
      v = minBet;
    } else if (how === 'max') {
      v = Math.max(minBet, Math.min(maxBet, Math.floor(this.balance || maxBet)));
    } else if (how === 'half') {
      v = Math.floor(p.bet / 2);
    } else if (how === 'dbl') {
      v = Math.floor(p.bet * 2);
    }

    p.bet = Math.floor(Math.max(minBet, Math.min(maxBet, v)));
    this.emitSnapshot();
  }

  private maintenanceTick(): void {
    const nowMs = Date.now();
    let changed = false;

    if (this.actionInFlight && this.actionStartedAt > 0 && nowMs - this.actionStartedAt > 11_000) {
      this.actionInFlight = false;
      this.actionStartedAt = 0;
      for (const p of this.panels) p.busy = false;
      changed = true;
    }

    if (this.popup && nowMs - this.popup.createdAt > 2200) {
      this.popup = null;
      changed = true;
    }

    if (this.toast && nowMs - this.toast.createdAt > 1900) {
      this.toast = null;
      changed = true;
    }

    const nextReconnect = this.lastServerStateAt > 0 && nowMs - this.lastServerStateAt > 4500;
    if (nextReconnect !== this.reconnecting) {
      this.reconnecting = nextReconnect;
      changed = true;
    }

    // Dual sync fallback polling: 450ms during fly, 1000ms in other phases if WS delayed
    const pollMs = this.phase === 'fly' ? 450 : 1000;
    if (!this.getSyncInFlight && nowMs - Math.max(this.lastServerStateAt, this.lastPollAttemptAt) >= pollMs) {
      void this.refresh(this.userId > 0 || Boolean(getAuthToken()));
    }

    // Auto-Bet trigger in open WAIT window
    if (
      this.isBettingOpen() &&
      !this.hasBetThisRound() &&
      !this.actionInFlight &&
      this.serverAutoBetFiredRound !== this.roundId
    ) {
      const autoPanel = this.panels.find((p) => p.auto && p.state === 'idle' && !p.busy);
      if (autoPanel) {
        this.serverAutoBetFiredRound = this.roundId;
        void this.placeBet(autoPanel.n);
      }
    }

    // Auto-Collect fallback if WS missed target by >0.15x
    if (this.phase === 'fly') {
      const liveM = this.computeCurrentLiveMult();
      for (const p of this.panels) {
        if (
          p.state === 'active' &&
          !p.busy &&
          !this.actionInFlight &&
          p.acOn &&
          liveM >= p.acAt + 0.15 &&
          nowMs - this.lastAutoFallbackAt > 1200
        ) {
          this.lastAutoFallbackAt = nowMs;
          void this.cashout(p.n, p.acAt);
        }
      }
    }

    if (changed) {
      this.emitSnapshot();
    }
  }
}
