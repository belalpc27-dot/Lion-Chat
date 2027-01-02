// Server-side Cloudflare Realtime SFU (Calls WebRTC) proxy, room publisher registry,
// serialized per-session signaling mutex, and monthly egress quota guard (900GB auto-fallback).
// Secrets (REALTIME_SFU_APP_ID, REALTIME_SFU_BEARER_TOKEN) are read strictly on the server
// and are never logged or returned to clients.

const CF_SFU_API_BASE = 'https://rtc.live.cloudflare.com/v1';
const CF_GRAPHQL_ANALYTICS_URL = 'https://api.cloudflare.com/client/v4/graphql';
const CF_HTTP_TIMEOUT_MS = 10_000;

// Cloudflare Realtime free allowance is 1,000 GB/month egress:
// - 850 GiB pre-limit buffer: stop starting NEW rooms on Cloudflare (drain/avoid cliff)
// - 900 GiB hard cutoff: automatically fail over all active rooms to fallback & lock month
export const CF_SFU_FREE_LIMIT_BYTES = 1000 * 1024 * 1024 * 1024;
export const CF_SFU_PRE_LIMIT_BYTES = 850 * 1024 * 1024 * 1024;
export const CF_SFU_FALLBACK_THRESHOLD_BYTES = 900 * 1024 * 1024 * 1024;

// Failover damping: require repeated SFU failures within this window before flipping
// a room to the WebSocket fallback, so one transient hiccup doesn't kill room audio.
const CF_FAILOVER_WINDOW_MS = 30_000;
const CF_FAILOVER_MIN_FAILURES = 3;

// Conservative audio egress estimate per active remote subscriber pull:
// ~24kbps Opus + RTP/SRTP/UDP/DTLS overhead ~= 34.5kbps (~4,312 bytes/sec)
export const ESTIMATED_BYTES_PER_PULL_SEC = 4312;

export type SfuTransportMode = 'cloudflare' | 'websocket';

export interface SfuSessionDescription {
  type: 'offer' | 'answer';
  sdp: string;
}

export interface SfuPublishedTrack {
  sessionId: string;
  userId: string;
  roomId: string;
  trackName: string;
  mid: string;
  publishedAt: number;
}

export interface SfuSubscribedTrack {
  key: string; // `${publisherSessionId}:${trackName}`
  mid: string;
  publisherSessionId: string;
  publisherUserId: string;
  trackName: string;
  startedAt: number;
}

export interface SfuSessionRecord {
  sessionId: string;
  userId: string;
  roomId: string;
  publishedTracks: Map<string, SfuPublishedTrack>;
  subscribedTracks: Map<string, SfuSubscribedTrack>;
  createdAt: number;
  lastSeenAt: number;
  lastAccountedAt: number;
  mutex: Promise<void>;
}

export interface SfuUsageSnapshot {
  monthKey: string;
  estimatedBytes: number;
  apiReportedBytes?: number;
  apiSyncedAt?: number;
  quotaLocked?: boolean;
  lockedReason?: string;
  updatedAt: number;
}

export interface RoomSfuState {
  roomId: string;
  mode: SfuTransportMode;
  version: number;
  reason: string;
  updatedAt: number;
  failureCount: number;
}

export interface SfuPublicStatus {
  mode: SfuTransportMode;
  configured: boolean;
  quotaExceeded: boolean;
  preLimitReached: boolean;
  quotaLocked: boolean;
  monthKey: string;
  estimatedBytes: number;
  apiReportedBytes: number;
  preLimitBytes: number;
  thresholdBytes: number;
  freeLimitBytes: number;
  percentOfThreshold: number;
  activeSessions: number;
  activePublishers: number;
  activePulls: number;
  roomMode?: SfuTransportMode;
  roomModeVersion?: number;
  roomReason?: string;
}

export interface CloudflareSfuConfig {
  appId: string;
  bearerToken: string;
  accountId?: string;
  analyticsToken?: string;
}

export function getUtcMonthKey(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function readCloudflareSfuConfig(): CloudflareSfuConfig | null {
  const appId = String(process.env.REALTIME_SFU_APP_ID || '').trim();
  const bearerToken = String(process.env.REALTIME_SFU_BEARER_TOKEN || '').trim();
  if (!appId || !bearerToken) return null;
  // Basic allowlist validation to prevent unexpected URL path injection
  if (!/^[a-zA-Z0-9_-]{8,128}$/.test(appId)) return null;
  const accountId = String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const analyticsToken = String(process.env.CLOUDFLARE_API_TOKEN || '').trim();
  return {
    appId,
    bearerToken,
    ...(accountId && /^[a-fA-F0-9]{16,64}$/.test(accountId) ? { accountId } : {}),
    ...(analyticsToken ? { analyticsToken } : {}),
  };
}

export interface CloudflareSfuManagerOptions {
  fetchImpl?: typeof fetch;
  onQuotaExceeded?: (status: SfuPublicStatus) => void;
  onRoomModeChanged?: (state: RoomSfuState) => void;
  onUsageDirty?: (snapshot: SfuUsageSnapshot) => void;
  onTrackUnpublished?: (roomId: string, userId: string, trackName: string) => void;
  configGetter?: () => CloudflareSfuConfig | null;
  apiBase?: string;
}

export class CloudflareSfuManager {
  private readonly fetchImpl: typeof fetch;
  private readonly configGetter: () => CloudflareSfuConfig | null;
  private readonly apiBase: string;
  private readonly onQuotaExceeded?: (status: SfuPublicStatus) => void;
  private readonly onRoomModeChanged?: (state: RoomSfuState) => void;
  private readonly onUsageDirty?: (snapshot: SfuUsageSnapshot) => void;
  private readonly onTrackUnpublished?: (roomId: string, userId: string, trackName: string) => void;

  private sessions = new Map<string, SfuSessionRecord>();
  // roomId -> Map<userId, SfuPublishedTrack>
  private roomPublishers = new Map<string, Map<string, SfuPublishedTrack>>();
  // userId -> Set<sessionId> (for quick revoke on mute/ban/leave)
  private userSessions = new Map<string, Set<string>>();
  // roomId -> authoritative transport consensus state
  private roomModes = new Map<string, RoomSfuState>();
  private delayedCleanupTimers = new Map<string, ReturnType<typeof setTimeout>>();

  private monthKey = getUtcMonthKey();
  private estimatedBytes = 0;
  private apiReportedBytes = 0;
  private apiSyncedAt = 0;
  private quotaLocked = false;
  private lockedReason = '';
  private usageUpdatedAt = Date.now();
  private quotaNotifiedForMonth = '';
  private accountingTimer: ReturnType<typeof setInterval> | null = null;
  private analyticsTimer: ReturnType<typeof setInterval> | null = null;
  private globalModeVersion = 1;

  constructor(opts?: CloudflareSfuManagerOptions) {
    this.fetchImpl = opts?.fetchImpl || globalThis.fetch.bind(globalThis);
    this.configGetter = opts?.configGetter || readCloudflareSfuConfig;
    this.apiBase = (opts?.apiBase || CF_SFU_API_BASE).replace(/\/+$/, '');
    this.onQuotaExceeded = opts?.onQuotaExceeded;
    this.onRoomModeChanged = opts?.onRoomModeChanged;
    this.onUsageDirty = opts?.onUsageDirty;
    this.onTrackUnpublished = opts?.onTrackUnpublished;
  }

  public startTimers(): void {
    if (!this.accountingTimer) {
      this.accountingTimer = setInterval(() => {
        try {
          this.tickAccountingAndCleanup();
        } catch {}
      }, 15_000);
      if (typeof (this.accountingTimer as any).unref === 'function') {
        (this.accountingTimer as any).unref();
      }
    }
    if (!this.analyticsTimer) {
      this.analyticsTimer = setInterval(() => {
        void this.syncCloudflareAnalyticsUsage();
      }, 5 * 60_000);
      if (typeof (this.analyticsTimer as any).unref === 'function') {
        (this.analyticsTimer as any).unref();
      }
      // Run one deferred initial check after boot if analytics credentials exist
      const cfg = this.configGetter();
      if (cfg?.accountId && cfg?.analyticsToken) {
        const initTimer = setTimeout(() => {
          void this.syncCloudflareAnalyticsUsage();
        }, 10_000);
        if (typeof (initTimer as any).unref === 'function') {
          (initTimer as any).unref();
        }
      }
    }
  }

  public stopTimers(): void {
    if (this.accountingTimer) {
      clearInterval(this.accountingTimer);
      this.accountingTimer = null;
    }
    if (this.analyticsTimer) {
      clearInterval(this.analyticsTimer);
      this.analyticsTimer = null;
    }
    for (const timer of this.delayedCleanupTimers.values()) {
      clearTimeout(timer);
    }
    this.delayedCleanupTimers.clear();
  }

  public hydrateUsage(snapshot?: Partial<SfuUsageSnapshot> | null): void {
    if (!snapshot || typeof snapshot !== 'object') return;
    const currentMonth = getUtcMonthKey();
    if (snapshot.monthKey === currentMonth && Number.isFinite(Number(snapshot.estimatedBytes))) {
      this.monthKey = currentMonth;
      this.estimatedBytes = Math.max(this.estimatedBytes, Math.floor(Number(snapshot.estimatedBytes)));
      if (Number.isFinite(Number(snapshot.apiReportedBytes))) {
        this.apiReportedBytes = Math.max(this.apiReportedBytes, Math.floor(Number(snapshot.apiReportedBytes)));
        this.estimatedBytes = Math.max(this.estimatedBytes, this.apiReportedBytes);
      }
      this.apiSyncedAt = Math.max(this.apiSyncedAt, Number(snapshot.apiSyncedAt) || 0);
      this.usageUpdatedAt = Math.max(this.usageUpdatedAt, Number(snapshot.updatedAt) || Date.now());
      if (snapshot.quotaLocked || this.estimatedBytes >= CF_SFU_FALLBACK_THRESHOLD_BYTES) {
        this.quotaLocked = true;
        this.lockedReason = String(snapshot.lockedReason || this.lockedReason || 'quota_threshold');
        this.quotaNotifiedForMonth = currentMonth;
      }
    }
  }

  public getUsageSnapshot(): SfuUsageSnapshot {
    this.rolloverMonthIfNeeded();
    return {
      monthKey: this.monthKey,
      estimatedBytes: Math.floor(this.estimatedBytes),
      apiReportedBytes: Math.floor(this.apiReportedBytes),
      apiSyncedAt: this.apiSyncedAt,
      quotaLocked: this.quotaLocked,
      lockedReason: this.lockedReason,
      updatedAt: this.usageUpdatedAt,
    };
  }

  private rolloverMonthIfNeeded(nowMs = Date.now()): void {
    const key = getUtcMonthKey(nowMs);
    if (key !== this.monthKey) {
      this.monthKey = key;
      this.estimatedBytes = 0;
      this.apiReportedBytes = 0;
      this.apiSyncedAt = 0;
      this.quotaLocked = false;
      this.lockedReason = '';
      this.usageUpdatedAt = nowMs;
      this.quotaNotifiedForMonth = '';
      this.roomModes.clear();
      this.onUsageDirty?.(this.getUsageSnapshot());
    }
  }

  public lockQuotaForMonth(reason = 'quota_threshold', nowMs = Date.now()): void {
    this.rolloverMonthIfNeeded(nowMs);
    const alreadyNotified = this.quotaNotifiedForMonth === this.monthKey;
    this.quotaLocked = true;
    this.lockedReason = reason;
    this.usageUpdatedAt = nowMs;
    this.globalModeVersion += 1;

    for (const [rId, state] of this.roomModes.entries()) {
      if (state.mode !== 'websocket') {
        state.mode = 'websocket';
        state.version += 1;
        state.reason = reason;
        state.updatedAt = nowMs;
        this.scheduleDelayedRoomCleanup(rId, 4_000);
      }
    }

    this.onUsageDirty?.(this.getUsageSnapshot());
    if (!alreadyNotified) {
      this.quotaNotifiedForMonth = this.monthKey;
      this.onQuotaExceeded?.(this.getPublicStatus());
    }
  }

  public addEstimatedEgressBytes(bytes: number, nowMs = Date.now()): boolean {
    if (!Number.isFinite(bytes) || bytes <= 0) return this.isQuotaExceeded(nowMs);
    this.rolloverMonthIfNeeded(nowMs);
    const prev = this.estimatedBytes;
    this.estimatedBytes = Math.max(0, Math.floor(prev + bytes));
    this.usageUpdatedAt = nowMs;
    const exceeded = this.estimatedBytes >= CF_SFU_FALLBACK_THRESHOLD_BYTES;
    if (exceeded) {
      this.lockQuotaForMonth('quota_threshold', nowMs);
      return true;
    }
    if (this.estimatedBytes - prev >= 1024) {
      this.onUsageDirty?.(this.getUsageSnapshot());
    }
    return false;
  }

  /**
   * Optional authoritative monthly egress sync from Cloudflare GraphQL Analytics API
   * (requires CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN env vars on server).
   * Always takes max(localEstimate, apiReportedBytes) so usage is monotonic within the UTC month.
   */
  public async syncCloudflareAnalyticsUsage(nowMs = Date.now()): Promise<number | null> {
    const cfg = this.configGetter();
    if (!cfg?.accountId || !cfg?.analyticsToken) return null;
    this.rolloverMonthIfNeeded(nowMs);

    const startOfMonthIso = `${this.monthKey}-01T00:00:00Z`;
    const endIso = new Date(nowMs).toISOString();
    const query = `query CallsMonthlyEgress($accountTag: string!, $start: Time!, $end: Time!) {
      viewer {
        accounts(filter: { accountTag: $accountTag }) {
          callsTelemetryAdaptiveGroups(
            limit: 100
            filter: { datetime_geq: $start, datetime_leq: $end }
          ) {
            sum {
              egressBytes
            }
          }
        }
      }
    }`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CF_HTTP_TIMEOUT_MS);
    try {
      const res = await this.fetchImpl(CF_GRAPHQL_ANALYTICS_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.analyticsToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query,
          variables: {
            accountTag: cfg.accountId,
            start: startOfMonthIso,
            end: endIso,
          },
        }),
        signal: controller.signal,
      });
      if (!res.ok) return null;
      const json: any = await res.json().catch(() => null);
      const groups = json?.data?.viewer?.accounts?.[0]?.callsTelemetryAdaptiveGroups;
      if (!Array.isArray(groups)) return null;

      let totalApiBytes = 0;
      for (const g of groups) {
        const b = Number(g?.sum?.egressBytes || 0);
        if (Number.isFinite(b) && b > 0) totalApiBytes += b;
      }
      totalApiBytes = Math.floor(totalApiBytes);
      this.apiReportedBytes = Math.max(this.apiReportedBytes, totalApiBytes);
      this.apiSyncedAt = nowMs;
      if (this.apiReportedBytes > this.estimatedBytes) {
        this.estimatedBytes = this.apiReportedBytes;
        this.usageUpdatedAt = nowMs;
        this.onUsageDirty?.(this.getUsageSnapshot());
      }
      if (this.estimatedBytes >= CF_SFU_FALLBACK_THRESHOLD_BYTES) {
        this.lockQuotaForMonth('cf_analytics_threshold', nowMs);
      }
      return this.apiReportedBytes;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  public isConfigured(): boolean {
    return this.configGetter() !== null;
  }

  public isPreLimitReached(nowMs = Date.now()): boolean {
    this.rolloverMonthIfNeeded(nowMs);
    return this.quotaLocked || this.estimatedBytes >= CF_SFU_PRE_LIMIT_BYTES;
  }

  public isQuotaExceeded(nowMs = Date.now()): boolean {
    this.rolloverMonthIfNeeded(nowMs);
    return this.quotaLocked || this.estimatedBytes >= CF_SFU_FALLBACK_THRESHOLD_BYTES;
  }

  public getActiveMode(): SfuTransportMode {
    if (!this.isConfigured() || this.isQuotaExceeded()) {
      return 'websocket';
    }
    return 'cloudflare';
  }

  public getRoomModeState(roomId: string | number, nowMs = Date.now()): RoomSfuState {
    this.rolloverMonthIfNeeded(nowMs);
    const rId = String(roomId || '').trim();
    if (!this.isConfigured()) {
      return {
        roomId: rId,
        mode: 'websocket',
        version: this.globalModeVersion,
        reason: 'unconfigured',
        updatedAt: nowMs,
        failureCount: 0,
      };
    }
    if (this.isQuotaExceeded(nowMs)) {
      const existing = rId ? this.roomModes.get(rId) : undefined;
      if (existing && existing.mode === 'websocket') {
        return { ...existing };
      }
      const next: RoomSfuState = {
        roomId: rId,
        mode: 'websocket',
        version: (existing?.version || this.globalModeVersion) + 1,
        reason: this.lockedReason || 'quota',
        updatedAt: nowMs,
        failureCount: existing?.failureCount || 0,
      };
      if (rId) this.roomModes.set(rId, next);
      return { ...next };
    }

    if (!rId) {
      return {
        roomId: '',
        mode: this.isPreLimitReached(nowMs) ? 'websocket' : 'cloudflare',
        version: this.globalModeVersion,
        reason: this.isPreLimitReached(nowMs) ? 'pre_limit_buffer' : 'default',
        updatedAt: nowMs,
        failureCount: 0,
      };
    }

    let state = this.roomModes.get(rId);
    if (!state) {
      const nearLimit = this.isPreLimitReached(nowMs);
      state = {
        roomId: rId,
        mode: nearLimit ? 'websocket' : 'cloudflare',
        version: 1,
        reason: nearLimit ? 'pre_limit_buffer' : 'default',
        updatedAt: nowMs,
        failureCount: 0,
      };
      this.roomModes.set(rId, state);
    }
    return { ...state };
  }

  public failoverRoom(
    roomId: string | number,
    reason = 'sfu_failure',
    opts?: { graceCloseMs?: number; nowMs?: number }
  ): RoomSfuState {
    const nowMs = opts?.nowMs ?? Date.now();
    this.rolloverMonthIfNeeded(nowMs);
    const rId = String(roomId || '').trim();
    if (!rId) {
      return {
        roomId: '',
        mode: 'websocket',
        version: this.globalModeVersion,
        reason,
        updatedAt: nowMs,
        failureCount: 1,
      };
    }

    const existing = this.roomModes.get(rId);
    const alreadyFallback = existing?.mode === 'websocket';

    // Damping: a single transient CF error must NOT flip the whole room to fallback
    // (that is what made audio "vanish then reappear"). Only fail over when failures
    // keep piling up within a short window. Quota/billing errors stay immediate.
    const isImmediate = /quota|billing|payment/i.test(reason);
    if (!alreadyFallback && !isImmediate) {
      const priorCount = existing && nowMs - existing.updatedAt <= CF_FAILOVER_WINDOW_MS
        ? existing.failureCount
        : 0;
      if (priorCount + 1 < CF_FAILOVER_MIN_FAILURES) {
        const damped: RoomSfuState = {
          roomId: rId,
          mode: 'cloudflare',
          version: existing?.version || 1,
          reason,
          updatedAt: nowMs,
          failureCount: priorCount + 1,
        };
        this.roomModes.set(rId, damped);
        return { ...damped };
      }
    }

    const next: RoomSfuState = {
      roomId: rId,
      mode: 'websocket',
      version: alreadyFallback ? existing!.version : (existing?.version || 1) + 1,
      reason,
      updatedAt: nowMs,
      failureCount: existing && nowMs - existing.updatedAt <= CF_FAILOVER_WINDOW_MS
        ? (existing?.failureCount || 0) + 1
        : 1,
    };
    this.roomModes.set(rId, next);

    if (!alreadyFallback) {
      const graceMs = Math.max(0, opts?.graceCloseMs ?? 4_000);
      if (graceMs === 0) {
        void this.closeAllRoomSessions(rId);
      } else {
        this.scheduleDelayedRoomCleanup(rId, graceMs);
      }
      this.onRoomModeChanged?.({ ...next });
    }
    return { ...next };
  }

  public clearRoomState(roomId: string | number): void {
    const rId = String(roomId || '').trim();
    if (!rId) return;
    const t = this.delayedCleanupTimers.get(rId);
    if (t) {
      clearTimeout(t);
      this.delayedCleanupTimers.delete(rId);
    }
    this.roomModes.delete(rId);
    void this.closeAllRoomSessions(rId);
  }

  public recordRoomSfuError(roomId: string | number, err: any, nowMs = Date.now()): RoomSfuState {
    const status = Number(err?.status || 0);
    const msg = String(err?.message || '');
    if (status === 402 || /quota|limit exceeded|billing|payment required/i.test(msg)) {
      this.lockQuotaForMonth('cf_api_quota_error', nowMs);
      return this.getRoomModeState(roomId, nowMs);
    }
    // Fail over the entire room synchronously on SFU API outage/rate-limit/auth failure so
    // users inside the same room never split between Cloudflare and WebSocket fallback.
    return this.failoverRoom(roomId, status ? `cf_http_${status}` : 'cf_api_error', {
      graceCloseMs: 3_500,
      nowMs,
    });
  }

  private scheduleDelayedRoomCleanup(roomId: string, delayMs: number): void {
    const existing = this.delayedCleanupTimers.get(roomId);
    if (existing) clearTimeout(existing);
    const timer = setTimeout(() => {
      this.delayedCleanupTimers.delete(roomId);
      void this.closeAllRoomSessions(roomId);
    }, delayMs);
    if (typeof (timer as any).unref === 'function') {
      (timer as any).unref();
    }
    this.delayedCleanupTimers.set(roomId, timer);
  }

  public async closeAllRoomSessions(roomId: string | number): Promise<void> {
    const rId = String(roomId || '').trim();
    if (!rId) return;
    const toClose: string[] = [];
    for (const sess of this.sessions.values()) {
      if (sess.roomId === rId) {
        toClose.push(sess.sessionId);
      }
    }
    await Promise.all(toClose.map((sid) => this.closeSession(sid)));
  }

  public getPublicStatus(roomId?: string | number): SfuPublicStatus {
    this.rolloverMonthIfNeeded();
    const configured = this.isConfigured();
    const quotaExceeded = this.isQuotaExceeded();
    const preLimitReached = this.isPreLimitReached();
    let activePublishers = 0;
    for (const roomMap of this.roomPublishers.values()) {
      activePublishers += roomMap.size;
    }
    let activePulls = 0;
    for (const sess of this.sessions.values()) {
      activePulls += sess.subscribedTracks.size;
    }
    const roomState = roomId !== undefined ? this.getRoomModeState(roomId) : undefined;
    return {
      mode: configured && !quotaExceeded ? 'cloudflare' : 'websocket',
      configured,
      quotaExceeded,
      preLimitReached,
      quotaLocked: this.quotaLocked,
      monthKey: this.monthKey,
      estimatedBytes: Math.floor(this.estimatedBytes),
      apiReportedBytes: Math.floor(this.apiReportedBytes),
      preLimitBytes: CF_SFU_PRE_LIMIT_BYTES,
      thresholdBytes: CF_SFU_FALLBACK_THRESHOLD_BYTES,
      freeLimitBytes: CF_SFU_FREE_LIMIT_BYTES,
      percentOfThreshold: Math.min(100, Number(((this.estimatedBytes / CF_SFU_FALLBACK_THRESHOLD_BYTES) * 100).toFixed(2))),
      activeSessions: this.sessions.size,
      activePublishers,
      activePulls,
      ...(roomState
        ? {
            roomMode: roomState.mode,
            roomModeVersion: roomState.version,
            roomReason: roomState.reason,
          }
        : {}),
    };
  }

  public getSession(sessionId: string): SfuSessionRecord | undefined {
    return this.sessions.get(String(sessionId || '').trim());
  }

  public getRoomPublishers(roomId: string | number): SfuPublishedTrack[] {
    const rId = String(roomId || '').trim();
    const map = this.roomPublishers.get(rId);
    if (!map) return [];
    return Array.from(map.values()).map((t) => ({ ...t }));
  }

  public getPublisherTrack(roomId: string | number, userId: string | number): SfuPublishedTrack | null {
    const rId = String(roomId || '').trim();
    const uId = String(userId || '').trim();
    return this.roomPublishers.get(rId)?.get(uId) || null;
  }

  private runWithSessionLock<T>(session: SfuSessionRecord, task: () => Promise<T>): Promise<T> {
    const prev = session.mutex;
    let release!: () => void;
    session.mutex = new Promise<void>((resolve) => {
      release = resolve;
    });
    return prev.then(task).finally(() => {
      release();
    });
  }

  private async cfRequest<T = any>(
    method: 'GET' | 'POST' | 'PUT',
    subPath: string,
    body?: any
  ): Promise<T> {
    const cfg = this.configGetter();
    if (!cfg) {
      throw new Error('SFU_NOT_CONFIGURED');
    }
    const url = `${this.apiBase}/apps/${encodeURIComponent(cfg.appId)}${subPath}`;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${cfg.bearerToken}`,
    };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CF_HTTP_TIMEOUT_MS);
    try {
      const res = await this.fetchImpl(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      const text = await res.text();
      let parsed: any = null;
      if (text) {
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = null;
        }
      }
      if (!res.ok) {
        const errCode = parsed?.errorCode || `HTTP_${res.status}`;
        const errDesc = parsed?.errorDescription ? ` (${String(parsed.errorDescription).slice(0, 140)})` : '';
        const err = new Error(`Cloudflare SFU error (${res.status}): ${String(errCode).slice(0, 120)}${errDesc}`);
        (err as any).status = res.status;
        throw err;
      }
      return parsed as T;
    } finally {
      clearTimeout(timer);
    }
  }

  private indexUserSession(userId: string, sessionId: string): void {
    let set = this.userSessions.get(userId);
    if (!set) {
      set = new Set<string>();
      this.userSessions.set(userId, set);
    }
    set.add(sessionId);
  }

  private unindexUserSession(userId: string, sessionId: string): void {
    const set = this.userSessions.get(userId);
    if (!set) return;
    set.delete(sessionId);
    if (set.size === 0) {
      this.userSessions.delete(userId);
    }
  }

  private indexRoomPublisher(track: SfuPublishedTrack): void {
    let roomMap = this.roomPublishers.get(track.roomId);
    if (!roomMap) {
      roomMap = new Map<string, SfuPublishedTrack>();
      this.roomPublishers.set(track.roomId, roomMap);
    }
    roomMap.set(track.userId, track);
  }

  private removeRoomPublisher(roomId: string, userId: string, trackName?: string): SfuPublishedTrack | null {
    const roomMap = this.roomPublishers.get(roomId);
    if (!roomMap) return null;
    const existing = roomMap.get(userId);
    if (!existing) return null;
    if (trackName && existing.trackName !== trackName) return null;
    roomMap.delete(userId);
    if (roomMap.size === 0) {
      this.roomPublishers.delete(roomId);
    }
    return existing;
  }

  public async createSession(
    userId: string,
    roomId: string,
    sessionDescription?: SfuSessionDescription
  ): Promise<{ session: SfuSessionRecord; sessionDescription?: SfuSessionDescription }> {
    const cleanUser = String(userId || '').trim();
    const cleanRoom = String(roomId || '').trim();
    if (!cleanUser || !cleanRoom) {
      throw new Error('INVALID_SESSION_IDENTITY');
    }
    const roomState = this.getRoomModeState(cleanRoom);
    if (roomState.mode !== 'cloudflare') {
      throw new Error(this.isQuotaExceeded() ? 'SFU_QUOTA_EXCEEDED' : `SFU_ROOM_FALLBACK:${roomState.reason}`);
    }

    // Cloudflare Calls SFU POST /sessions/new requires an empty body (any body triggers 400 decoding_error)
    const resp = await this.cfRequest<{
      sessionId: string;
      sessionDescription?: SfuSessionDescription;
    }>('POST', '/sessions/new', undefined);

    const sessionId = String(resp?.sessionId || '').trim();
    if (!sessionId) {
      throw new Error('SFU_MISSING_SESSION_ID');
    }

    const now = Date.now();
    const record: SfuSessionRecord = {
      sessionId,
      userId: cleanUser,
      roomId: cleanRoom,
      publishedTracks: new Map(),
      subscribedTracks: new Map(),
      createdAt: now,
      lastSeenAt: now,
      lastAccountedAt: now,
      mutex: Promise.resolve(),
    };
    this.sessions.set(sessionId, record);
    this.indexUserSession(cleanUser, sessionId);

    return {
      session: record,
      sessionDescription: resp.sessionDescription,
    };
  }

  public async publishTrack(
    session: SfuSessionRecord,
    mid: string,
    sessionDescription: SfuSessionDescription
  ): Promise<{
    track: SfuPublishedTrack;
    sessionDescription?: SfuSessionDescription;
    requiresImmediateRenegotiation: boolean;
    rawTracks: any[];
  }> {
    const roomState = this.getRoomModeState(session.roomId);
    if (roomState.mode !== 'cloudflare') {
      throw new Error(this.isQuotaExceeded() ? 'SFU_QUOTA_EXCEEDED' : `SFU_ROOM_FALLBACK:${roomState.reason}`);
    }

    return this.runWithSessionLock(session, async () => {
      const cleanMid = String(mid || '').trim();
      if (!cleanMid || !sessionDescription?.sdp) {
        throw new Error('INVALID_PUBLISH_PARAMS');
      }

      // Close any previous published audio track owned by this user in this room
      const prevPub = this.roomPublishers.get(session.roomId)?.get(session.userId);
      if (prevPub && prevPub.sessionId === session.sessionId) {
        this.removeRoomPublisher(session.roomId, session.userId, prevPub.trackName);
        session.publishedTracks.delete(prevPub.trackName);
        this.onTrackUnpublished?.(session.roomId, session.userId, prevPub.trackName);
      }

      const trackName = `r-${session.roomId}-u-${session.userId}-audio-${Date.now().toString(36)}`;
      const resp = await this.cfRequest<{
        sessionDescription?: SfuSessionDescription;
        requiresImmediateRenegotiation?: boolean;
        tracks?: Array<{ mid?: string; trackName?: string; errorCode?: string; errorDescription?: string }>;
      }>('POST', `/sessions/${encodeURIComponent(session.sessionId)}/tracks/new`, {
        sessionDescription: {
          type: sessionDescription.type,
          sdp: sessionDescription.sdp,
        },
        tracks: [
          {
            location: 'local',
            mid: cleanMid,
            trackName,
          },
        ],
      });

      const returnedTrack = Array.isArray(resp?.tracks) ? resp.tracks[0] : null;
      if (returnedTrack?.errorCode) {
        throw new Error(`SFU_PUBLISH_REJECTED:${returnedTrack.errorCode}`);
      }

      const now = Date.now();
      session.lastSeenAt = now;
      const trackRecord: SfuPublishedTrack = {
        sessionId: session.sessionId,
        userId: session.userId,
        roomId: session.roomId,
        trackName,
        mid: String(returnedTrack?.mid || cleanMid),
        publishedAt: now,
      };
      session.publishedTracks.set(trackName, trackRecord);
      this.indexRoomPublisher(trackRecord);

      return {
        track: trackRecord,
        sessionDescription: resp?.sessionDescription,
        requiresImmediateRenegotiation: Boolean(resp?.requiresImmediateRenegotiation),
        rawTracks: Array.isArray(resp?.tracks) ? resp.tracks : [],
      };
    });
  }

  public async subscribeTracks(
    session: SfuSessionRecord,
    targets: SfuPublishedTrack[],
    sessionDescription?: SfuSessionDescription
  ): Promise<{
    sessionDescription?: SfuSessionDescription;
    requiresImmediateRenegotiation: boolean;
    tracks: Array<{ mid?: string; trackName?: string; sessionId?: string; publisherUserId?: string; errorCode?: string }>;
  }> {
    const roomState = this.getRoomModeState(session.roomId);
    if (roomState.mode !== 'cloudflare') {
      throw new Error(this.isQuotaExceeded() ? 'SFU_QUOTA_EXCEEDED' : `SFU_ROOM_FALLBACK:${roomState.reason}`);
    }

    return this.runWithSessionLock(session, async () => {
      if (!targets.length) {
        return {
          requiresImmediateRenegotiation: false,
          tracks: [],
        };
      }

      // Filter strictly to tracks belonging to the same room & not already subscribed
      const filtered: SfuPublishedTrack[] = [];
      for (const target of targets) {
        if (target.roomId !== session.roomId) continue;
        if (target.userId === session.userId) continue;
        const key = `${target.sessionId}:${target.trackName}`;
        if (session.subscribedTracks.has(key)) continue;
        filtered.push(target);
      }

      if (filtered.length === 0) {
        return {
          requiresImmediateRenegotiation: false,
          tracks: [],
        };
      }

      const payload: any = {
        tracks: filtered.map((t) => ({
          location: 'remote',
          sessionId: t.sessionId,
          trackName: t.trackName,
        })),
      };
      if (sessionDescription && sessionDescription.sdp && sessionDescription.type) {
        payload.sessionDescription = {
          type: sessionDescription.type,
          sdp: sessionDescription.sdp,
        };
      }

      const resp = await this.cfRequest<{
        sessionDescription?: SfuSessionDescription;
        requiresImmediateRenegotiation?: boolean;
        tracks?: Array<{ mid?: string; trackName?: string; sessionId?: string; errorCode?: string }>;
      }>('POST', `/sessions/${encodeURIComponent(session.sessionId)}/tracks/new`, payload);

      const now = Date.now();
      session.lastSeenAt = now;
      const responseTracks = Array.isArray(resp?.tracks) ? resp.tracks : [];
      const enrichedTracks: Array<{
        mid?: string;
        trackName?: string;
        sessionId?: string;
        publisherUserId?: string;
        errorCode?: string;
      }> = [];

      for (let i = 0; i < responseTracks.length; i++) {
        const rt = responseTracks[i];
        const orig = filtered[i];
        if (rt && !rt.errorCode && orig && rt.mid) {
          const key = `${orig.sessionId}:${orig.trackName}`;
          session.subscribedTracks.set(key, {
            key,
            mid: String(rt.mid),
            publisherSessionId: orig.sessionId,
            publisherUserId: orig.userId,
            trackName: orig.trackName,
            startedAt: now,
          });
        }
        enrichedTracks.push({
          ...rt,
          publisherUserId: orig?.userId,
          sessionId: rt?.sessionId || orig?.sessionId,
          trackName: rt?.trackName || orig?.trackName,
        });
      }

      return {
        sessionDescription: resp?.sessionDescription,
        requiresImmediateRenegotiation: Boolean(resp?.requiresImmediateRenegotiation),
        tracks: enrichedTracks,
      };
    });
  }

  public async renegotiate(
    session: SfuSessionRecord,
    sessionDescription: SfuSessionDescription
  ): Promise<{ sessionDescription?: SfuSessionDescription }> {
    return this.runWithSessionLock(session, async () => {
      session.lastSeenAt = Date.now();
      const resp = await this.cfRequest<{ sessionDescription?: SfuSessionDescription }>(
        'PUT',
        `/sessions/${encodeURIComponent(session.sessionId)}/renegotiate`,
        {
          sessionDescription: {
            type: sessionDescription.type,
            sdp: sessionDescription.sdp,
          },
        }
      );
      return { sessionDescription: resp?.sessionDescription };
    });
  }

  public async closeTracks(
    session: SfuSessionRecord,
    mids: string[],
    opts?: { sessionDescription?: SfuSessionDescription; force?: boolean }
  ): Promise<{
    sessionDescription?: SfuSessionDescription;
    requiresImmediateRenegotiation: boolean;
  }> {
    return this.runWithSessionLock(session, async () => {
      const cleanMids = Array.from(new Set(mids.map((m) => String(m || '').trim()).filter(Boolean)));
      if (cleanMids.length === 0) {
        return { requiresImmediateRenegotiation: false };
      }

      const now = Date.now();
      session.lastSeenAt = now;

      // Capture egress from closing subscribed tracks immediately
      this.accountSessionDelta(session, now);

      const midSet = new Set(cleanMids);
      const removedPubs: SfuPublishedTrack[] = [];
      for (const [tName, pub] of session.publishedTracks.entries()) {
        if (midSet.has(pub.mid)) {
          session.publishedTracks.delete(tName);
          this.removeRoomPublisher(session.roomId, session.userId, tName);
          removedPubs.push(pub);
        }
      }
      for (const [key, sub] of session.subscribedTracks.entries()) {
        if (midSet.has(sub.mid)) {
          session.subscribedTracks.delete(key);
        }
      }

      let resp: any = null;
      if (this.isConfigured()) {
        const body: any = {
          tracks: cleanMids.map((mid) => ({ mid })),
          force: opts?.force !== false,
        };
        if (opts?.sessionDescription?.sdp && opts?.sessionDescription?.type) {
          body.sessionDescription = {
            type: opts.sessionDescription.type,
            sdp: opts.sessionDescription.sdp,
          };
        }
        resp = await this.cfRequest<any>(
          'PUT',
          `/sessions/${encodeURIComponent(session.sessionId)}/tracks/close`,
          body
        ).catch(() => null);
      }

      for (const pub of removedPubs) {
        this.onTrackUnpublished?.(session.roomId, session.userId, pub.trackName);
      }

      return {
        sessionDescription: resp?.sessionDescription,
        requiresImmediateRenegotiation: Boolean(resp?.requiresImmediateRenegotiation),
      };
    });
  }

  public async closeSession(sessionId: string): Promise<void> {
    const sess = this.sessions.get(String(sessionId || '').trim());
    if (!sess) return;
    this.accountSessionDelta(sess, Date.now());
    this.sessions.delete(sess.sessionId);
    this.unindexUserSession(sess.userId, sess.sessionId);

    const pubs = Array.from(sess.publishedTracks.values());
    const allMids: string[] = [
      ...pubs.map((p) => p.mid),
      ...Array.from(sess.subscribedTracks.values()).map((s) => s.mid),
    ];
    sess.publishedTracks.clear();
    sess.subscribedTracks.clear();

    for (const pub of pubs) {
      this.removeRoomPublisher(pub.roomId, pub.userId, pub.trackName);
      this.onTrackUnpublished?.(pub.roomId, pub.userId, pub.trackName);
    }

    if (allMids.length > 0 && this.isConfigured()) {
      await this.cfRequest('PUT', `/sessions/${encodeURIComponent(sess.sessionId)}/tracks/close`, {
        tracks: allMids.map((mid) => ({ mid })),
        force: true,
      }).catch(() => {});
    }
  }

  /**
   * Immediately closes any published audio track(s) for a user inside a room
   * (called when vacating seat, leaving room, switching room, muting, or banning).
   */
  public async revokeUserPublishInRoom(roomId: string | number, userId: string | number): Promise<void> {
    const rId = String(roomId || '').trim();
    const uId = String(userId || '').trim();
    if (!rId || !uId) return;

    const sessionIds = this.userSessions.get(uId);
    if (!sessionIds || sessionIds.size === 0) {
      const stale = this.removeRoomPublisher(rId, uId);
      if (stale) {
        this.onTrackUnpublished?.(rId, uId, stale.trackName);
      }
      return;
    }

    const tasks: Array<Promise<any>> = [];
    for (const sid of Array.from(sessionIds)) {
      const sess = this.sessions.get(sid);
      if (!sess || sess.roomId !== rId) continue;
      const pubMids = Array.from(sess.publishedTracks.values()).map((p) => p.mid);
      if (pubMids.length > 0) {
        tasks.push(this.closeTracks(sess, pubMids, { force: true }).catch(() => {}));
      }
    }
    await Promise.all(tasks);
  }

  /**
   * Immediately closes all SFU sessions belonging to a user in a given room (leave / kick / ban).
   */
  public async closeUserSessionsInRoom(roomId: string | number, userId: string | number): Promise<void> {
    const rId = String(roomId || '').trim();
    const uId = String(userId || '').trim();
    if (!rId || !uId) return;
    const sessionIds = this.userSessions.get(uId);
    if (!sessionIds) return;
    const toClose: string[] = [];
    for (const sid of Array.from(sessionIds)) {
      const sess = this.sessions.get(sid);
      if (sess && sess.roomId === rId) {
        toClose.push(sid);
      }
    }
    await Promise.all(toClose.map((sid) => this.closeSession(sid)));
  }

  private accountSessionDelta(sess: SfuSessionRecord, nowMs: number): void {
    const elapsedSec = Math.max(0, (nowMs - sess.lastAccountedAt) / 1000);
    sess.lastAccountedAt = nowMs;
    if (elapsedSec <= 0) return;
    const pulls = sess.subscribedTracks.size;
    if (pulls > 0) {
      this.addEstimatedEgressBytes(pulls * elapsedSec * ESTIMATED_BYTES_PER_PULL_SEC, nowMs);
    }
  }

  public tickAccountingAndCleanup(nowMs = Date.now(), staleTimeoutMs = 120_000): void {
    this.rolloverMonthIfNeeded(nowMs);
    const staleIds: string[] = [];
    for (const sess of this.sessions.values()) {
      this.accountSessionDelta(sess, nowMs);
      if (nowMs - sess.lastSeenAt > staleTimeoutMs) {
        staleIds.push(sess.sessionId);
      }
    }
    for (const sid of staleIds) {
      void this.closeSession(sid);
    }
  }
}
