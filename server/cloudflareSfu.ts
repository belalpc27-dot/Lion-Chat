// Server-side Cloudflare Realtime SFU (Calls WebRTC) proxy, room publisher registry,
// serialized per-session signaling mutex, and monthly egress quota guard (900GB auto-fallback).
// Secrets (REALTIME_SFU_APP_ID, REALTIME_SFU_BEARER_TOKEN) are read strictly on the server
// and are never logged or returned to clients.

const CF_SFU_API_BASE = 'https://rtc.live.cloudflare.com/v1';
const CF_HTTP_TIMEOUT_MS = 10_000;

// Cloudflare Realtime free allowance is 1,000 GB/month egress; fall back cleanly to WebSocket at 900 GB.
export const CF_SFU_FREE_LIMIT_BYTES = 1000 * 1024 * 1024 * 1024;
export const CF_SFU_FALLBACK_THRESHOLD_BYTES = 900 * 1024 * 1024 * 1024;

// Conservative audio egress estimate per active remote subscriber pull:
// ~24kbps Opus + RTP/SRTP/UDP/DTLS overhead ~= 34.5kbps (~4,312 bytes/sec)
export const ESTIMATED_BYTES_PER_PULL_SEC = 4312;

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
  updatedAt: number;
}

export interface SfuPublicStatus {
  mode: 'cloudflare' | 'websocket';
  configured: boolean;
  quotaExceeded: boolean;
  monthKey: string;
  estimatedBytes: number;
  thresholdBytes: number;
  freeLimitBytes: number;
  percentOfThreshold: number;
  activeSessions: number;
  activePublishers: number;
  activePulls: number;
}

export interface CloudflareSfuConfig {
  appId: string;
  bearerToken: string;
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
  return { appId, bearerToken };
}

export interface CloudflareSfuManagerOptions {
  fetchImpl?: typeof fetch;
  onQuotaExceeded?: (status: SfuPublicStatus) => void;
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
  private readonly onUsageDirty?: (snapshot: SfuUsageSnapshot) => void;
  private readonly onTrackUnpublished?: (roomId: string, userId: string, trackName: string) => void;

  private sessions = new Map<string, SfuSessionRecord>();
  // roomId -> Map<userId, SfuPublishedTrack>
  private roomPublishers = new Map<string, Map<string, SfuPublishedTrack>>();
  // userId -> Set<sessionId> (for quick revoke on mute/ban/leave)
  private userSessions = new Map<string, Set<string>>();

  private monthKey = getUtcMonthKey();
  private estimatedBytes = 0;
  private usageUpdatedAt = Date.now();
  private quotaNotifiedForMonth = '';
  private accountingTimer: ReturnType<typeof setInterval> | null = null;

  constructor(opts?: CloudflareSfuManagerOptions) {
    this.fetchImpl = opts?.fetchImpl || globalThis.fetch.bind(globalThis);
    this.configGetter = opts?.configGetter || readCloudflareSfuConfig;
    this.apiBase = (opts?.apiBase || CF_SFU_API_BASE).replace(/\/+$/, '');
    this.onQuotaExceeded = opts?.onQuotaExceeded;
    this.onUsageDirty = opts?.onUsageDirty;
    this.onTrackUnpublished = opts?.onTrackUnpublished;
  }

  public startTimers(): void {
    if (this.accountingTimer) return;
    this.accountingTimer = setInterval(() => {
      try {
        this.tickAccountingAndCleanup();
      } catch {}
    }, 15_000);
    if (typeof (this.accountingTimer as any).unref === 'function') {
      (this.accountingTimer as any).unref();
    }
  }

  public stopTimers(): void {
    if (this.accountingTimer) {
      clearInterval(this.accountingTimer);
      this.accountingTimer = null;
    }
  }

  public hydrateUsage(snapshot?: Partial<SfuUsageSnapshot> | null): void {
    if (!snapshot || typeof snapshot !== 'object') return;
    const currentMonth = getUtcMonthKey();
    if (snapshot.monthKey === currentMonth && Number.isFinite(Number(snapshot.estimatedBytes))) {
      this.monthKey = currentMonth;
      this.estimatedBytes = Math.max(0, Math.floor(Number(snapshot.estimatedBytes)));
      this.usageUpdatedAt = Number(snapshot.updatedAt) || Date.now();
      if (this.estimatedBytes >= CF_SFU_FALLBACK_THRESHOLD_BYTES) {
        this.quotaNotifiedForMonth = currentMonth;
      }
    }
  }

  public getUsageSnapshot(): SfuUsageSnapshot {
    this.rolloverMonthIfNeeded();
    return {
      monthKey: this.monthKey,
      estimatedBytes: Math.floor(this.estimatedBytes),
      updatedAt: this.usageUpdatedAt,
    };
  }

  private rolloverMonthIfNeeded(nowMs = Date.now()): void {
    const key = getUtcMonthKey(nowMs);
    if (key !== this.monthKey) {
      this.monthKey = key;
      this.estimatedBytes = 0;
      this.usageUpdatedAt = nowMs;
      this.quotaNotifiedForMonth = '';
      this.onUsageDirty?.(this.getUsageSnapshot());
    }
  }

  public addEstimatedEgressBytes(bytes: number, nowMs = Date.now()): boolean {
    if (!Number.isFinite(bytes) || bytes <= 0) return this.isQuotaExceeded(nowMs);
    this.rolloverMonthIfNeeded(nowMs);
    const prev = this.estimatedBytes;
    this.estimatedBytes = Math.max(0, Math.floor(prev + bytes));
    this.usageUpdatedAt = nowMs;
    if (this.estimatedBytes - prev >= 1024 || this.estimatedBytes >= CF_SFU_FALLBACK_THRESHOLD_BYTES) {
      this.onUsageDirty?.(this.getUsageSnapshot());
    }
    const exceeded = this.estimatedBytes >= CF_SFU_FALLBACK_THRESHOLD_BYTES;
    if (exceeded && this.quotaNotifiedForMonth !== this.monthKey) {
      this.quotaNotifiedForMonth = this.monthKey;
      this.onQuotaExceeded?.(this.getPublicStatus());
    }
    return exceeded;
  }

  public isConfigured(): boolean {
    return this.configGetter() !== null;
  }

  public isQuotaExceeded(nowMs = Date.now()): boolean {
    this.rolloverMonthIfNeeded(nowMs);
    return this.estimatedBytes >= CF_SFU_FALLBACK_THRESHOLD_BYTES;
  }

  public getActiveMode(): 'cloudflare' | 'websocket' {
    if (!this.isConfigured() || this.isQuotaExceeded()) {
      return 'websocket';
    }
    return 'cloudflare';
  }

  public getPublicStatus(): SfuPublicStatus {
    this.rolloverMonthIfNeeded();
    const configured = this.isConfigured();
    const quotaExceeded = this.estimatedBytes >= CF_SFU_FALLBACK_THRESHOLD_BYTES;
    let activePublishers = 0;
    for (const roomMap of this.roomPublishers.values()) {
      activePublishers += roomMap.size;
    }
    let activePulls = 0;
    for (const sess of this.sessions.values()) {
      activePulls += sess.subscribedTracks.size;
    }
    return {
      mode: configured && !quotaExceeded ? 'cloudflare' : 'websocket',
      configured,
      quotaExceeded,
      monthKey: this.monthKey,
      estimatedBytes: Math.floor(this.estimatedBytes),
      thresholdBytes: CF_SFU_FALLBACK_THRESHOLD_BYTES,
      freeLimitBytes: CF_SFU_FREE_LIMIT_BYTES,
      percentOfThreshold: Math.min(100, Number(((this.estimatedBytes / CF_SFU_FALLBACK_THRESHOLD_BYTES) * 100).toFixed(2))),
      activeSessions: this.sessions.size,
      activePublishers,
      activePulls,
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
    if (this.getActiveMode() !== 'cloudflare') {
      throw new Error(this.isQuotaExceeded() ? 'SFU_QUOTA_EXCEEDED' : 'SFU_NOT_CONFIGURED');
    }
    const cleanUser = String(userId || '').trim();
    const cleanRoom = String(roomId || '').trim();
    if (!cleanUser || !cleanRoom) {
      throw new Error('INVALID_SESSION_IDENTITY');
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
    if (this.getActiveMode() !== 'cloudflare') {
      throw new Error(this.isQuotaExceeded() ? 'SFU_QUOTA_EXCEEDED' : 'SFU_NOT_CONFIGURED');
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
    if (this.getActiveMode() !== 'cloudflare') {
      throw new Error(this.isQuotaExceeded() ? 'SFU_QUOTA_EXCEEDED' : 'SFU_NOT_CONFIGURED');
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
