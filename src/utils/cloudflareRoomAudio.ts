// Client-side Cloudflare Realtime SFU (WebRTC) room audio controller.
// - Opus mono ~24kbps (with DTX + in-band FEC)
// - Serialized negotiation queue (prevents overlapping SDP mutations / HTTP 406)
// - Strict room isolation (receives only server-authorized tracks for the active room)
// - Immediate track & session teardown on unseat / leave / mute / ban
// - Automatic reconnect on transient mobile network drops
// - Seamless fallback to WebSocket SFU when unconfigured, quota >= 900GB, or WebRTC fails

import { getAuthHeaders } from './authToken.ts';
import {
  setUserVoiceLevel,
  clearUserVoiceLevel,
  clearAllVoiceLevels,
} from './voiceLevelStore.ts';

export interface SfuPublisherInfo {
  sessionId: string;
  userId: string;
  roomId: string;
  trackName: string;
  mid?: string;
}

export interface SfuServerStatus {
  mode: 'cloudflare' | 'websocket';
  roomMode?: 'cloudflare' | 'websocket';
  roomModeVersion?: number;
  roomReason?: string;
  configured: boolean;
  quotaExceeded: boolean;
  preLimitReached?: boolean;
  quotaLocked?: boolean;
  monthKey?: string;
  estimatedBytes?: number;
  apiReportedBytes?: number;
  preLimitBytes?: number;
  thresholdBytes?: number;
  freeLimitBytes?: number;
  percentOfThreshold?: number;
}

export interface CloudflareRoomAudioOptions {
  onFallbackToWebSocket?: (reason: string) => void;
  onLocalSpeakingChange?: (speaking: boolean, level: number) => void;
  onStateChange?: (state: 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'fallback') => void;
}

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] },
];

/**
 * Tunes SDP offer/answer so Opus is strictly mono ~24kbps with DTX & in-band FEC.
 */
export function preferOpusMono24kbps(sdp: string): string {
  if (!sdp || typeof sdp !== 'string') return sdp;
  const lines = sdp.split(/\r?\n/);
  let opusPayloadType: string | null = null;
  for (const line of lines) {
    const m = /^a=rtpmap:(\d+)\s+opus\/48000/i.exec(line);
    if (m) {
      opusPayloadType = m[1];
      break;
    }
  }
  if (!opusPayloadType) return sdp;

  const targetParams: Record<string, string> = {
    maxaveragebitrate: '24000',
    stereo: '0',
    'sprop-stereo': '0',
    usedtx: '1',
    useinbandfec: '1',
    minptime: '10',
    ptime: '20',
  };

  let foundFmtp = false;
  const out = lines.map((line) => {
    const re = new RegExp(`^a=fmtp:${opusPayloadType}\\s+(.*)$`, 'i');
    const m = re.exec(line);
    if (!m) return line;
    foundFmtp = true;
    const params = new Map<string, string>();
    for (const part of m[1].split(';')) {
      const clean = part.trim();
      if (!clean) continue;
      const eq = clean.indexOf('=');
      if (eq === -1) continue;
      params.set(clean.slice(0, eq).trim().toLowerCase(), clean.slice(eq + 1).trim());
    }
    for (const [k, v] of Object.entries(targetParams)) {
      params.set(k, v);
    }
    const serialized = Array.from(params.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join(';');
    return `a=fmtp:${opusPayloadType} ${serialized}`;
  });

  if (!foundFmtp) {
    const rtpmapIdx = out.findIndex((l) => new RegExp(`^a=rtpmap:${opusPayloadType}\\s+opus/48000`, 'i').test(l));
    if (rtpmapIdx !== -1) {
      const serialized = Object.entries(targetParams)
        .map(([k, v]) => `${k}=${v}`)
        .join(';');
      out.splice(rtpmapIdx + 1, 0, `a=fmtp:${opusPayloadType} ${serialized}`);
    }
  }
  return out.join('\r\n');
}

function waitForIceGathering(pc: RTCPeerConnection, timeoutMs = 2500): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      pc.removeEventListener('icegatheringstatechange', onState);
      clearTimeout(timer);
      resolve();
    };
    const onState = () => {
      if (pc.iceGatheringState === 'complete') finish();
    };
    const timer = setTimeout(finish, timeoutMs);
    pc.addEventListener('icegatheringstatechange', onState);
  });
}

interface RemoteAudioEntry {
  key: string; // `${sessionId}:${trackName}`
  publisherUserId: string;
  publisherSessionId: string;
  trackName: string;
  mid: string;
  stream: MediaStream | null;
  audioEl: HTMLAudioElement | null;
  sourceNode: MediaStreamAudioSourceNode | null;
  analyser: AnalyserNode | null;
  meterBuf: Float32Array | null;
}

export class CloudflareRoomAudioClient {
  private readonly onFallbackToWebSocket?: (reason: string) => void;
  private readonly onLocalSpeakingChange?: (speaking: boolean, level: number) => void;
  private readonly onStateChange?: (state: 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'fallback') => void;

  private active = false;
  private destroyed = false;
  private roomId = '';
  private selfUserId = '';
  private sessionId = '';
  private pc: RTCPeerConnection | null = null;
  private queue: Promise<void> = Promise.resolve();

  private isPlaybackMuted = false;
  private blockedUserIds = new Set<string>();
  private handedOffSpeakers = new Set<string>();

  // Local publish state
  private localStream: MediaStream | null = null;
  private localTransceiver: RTCRtpTransceiver | null = null;
  private localPublishedMid = '';
  private localPublishedTrackName = '';
  private localMeterSource: MediaStreamAudioSourceNode | null = null;
  private localMeterAnalyser: AnalyserNode | null = null;
  private localMeterBuf: Float32Array | null = null;
  private lastLocalSpeaking = false;

  // Remote subscription state
  private remoteEntries = new Map<string, RemoteAudioEntry>();
  private midToEntryKey = new Map<string, string>();
  private knownPublishers = new Map<string, SfuPublisherInfo>(); // userId -> info

  // Shared lightweight meter AudioContext (never outputs audio, zero double playback)
  private meterCtx: AudioContext | null = null;
  private meterTimer: ReturnType<typeof setInterval> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  // Reconnect control
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private disconnectGraceTimer: ReturnType<typeof setTimeout> | null = null;
  private intentionalLeave = false;
  private joinSeq = 0;

  constructor(opts?: CloudflareRoomAudioOptions) {
    this.onFallbackToWebSocket = opts?.onFallbackToWebSocket;
    this.onLocalSpeakingChange = opts?.onLocalSpeakingChange;
    this.onStateChange = opts?.onStateChange;
  }

  public isActive(): boolean {
    return this.active && Boolean(this.sessionId) && Boolean(this.pc);
  }

  public getRoomId(): string {
    return this.roomId;
  }

  public getSessionId(): string {
    return this.sessionId;
  }

  public setSelfUserId(uid: string | number | null | undefined): void {
    this.selfUserId = uid ? String(uid) : '';
  }

  public setPlaybackMuted(muted: boolean): void {
    this.isPlaybackMuted = muted;
    this.applyMuteStateToAllElements();
  }

  public setBlockedUsers(ids: Array<string | number> | undefined): void {
    this.blockedUserIds = new Set((ids || []).map(String));
    this.applyMuteStateToAllElements();
  }

  /**
   * Called during Make-Before-Break failover the exact millisecond fallback WebSocket audio
   * begins rendering for a specific remote speaker, eliminating double audio / echo.
   */
  public muteRemoteSpeaker(userId: string | number): void {
    const uId = String(userId || '').trim();
    if (!uId) return;
    this.handedOffSpeakers.add(uId);
    this.applyMuteStateToAllElements();
  }

  public muteAllRemoteAudio(): void {
    for (const entry of this.remoteEntries.values()) {
      this.handedOffSpeakers.add(entry.publisherUserId);
      if (entry.audioEl) {
        entry.audioEl.muted = true;
      }
    }
  }

  private applyMuteStateToAllElements(): void {
    for (const entry of this.remoteEntries.values()) {
      if (entry.audioEl) {
        entry.audioEl.muted =
          this.isPlaybackMuted ||
          this.blockedUserIds.has(entry.publisherUserId) ||
          this.handedOffSpeakers.has(entry.publisherUserId);
      }
    }
  }

  private enqueue(task: () => Promise<void>): Promise<void> {
    const next = this.queue.then(task).catch(() => {});
    this.queue = next;
    return next;
  }

  private async apiJson<T = any>(path: string, body?: any, keepalive = false): Promise<{ ok: boolean; status: number; data: T | null }> {
    try {
      const res = await fetch(path, {
        method: body === undefined ? 'GET' : 'POST',
        headers: getAuthHeaders(body === undefined ? undefined : { 'Content-Type': 'application/json' }),
        body: body === undefined ? undefined : JSON.stringify(body),
        keepalive,
        credentials: 'include',
      });
      let data: any = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }
      return { ok: res.ok, status: res.status, data };
    } catch {
      return { ok: false, status: 0, data: null };
    }
  }

  public async fetchServerStatus(roomId?: string | number): Promise<SfuServerStatus | null> {
    const qs = roomId !== undefined ? `?roomId=${encodeURIComponent(String(roomId))}` : '';
    const res = await this.apiJson<SfuServerStatus>(`/api/sfu/status${qs}`);
    if (!res.ok || !res.data) return null;
    return res.data;
  }

  public async reportFallbackToServer(roomId: string | number, reason: string): Promise<void> {
    const rId = String(roomId || '').trim();
    if (!rId) return;
    await this.apiJson('/api/sfu/report-fallback', {
      roomId: rId,
      sessionId: this.sessionId || undefined,
      reason,
    }, true);
  }

  private ensureMeterCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.meterCtx || this.meterCtx.state === 'closed') {
      const Ctor = window.AudioContext || (window as any).webkitAudioContext;
      if (!Ctor) return null;
      try {
        this.meterCtx = new Ctor();
      } catch {
        return null;
      }
    }
    if (this.meterCtx.state === 'suspended') {
      this.meterCtx.resume().catch(() => {});
    }
    return this.meterCtx;
  }

  private startMetersAndHeartbeat(): void {
    if (!this.meterTimer) {
      this.meterTimer = setInterval(() => {
        // Local voice activity indicator
        if (this.localMeterAnalyser && this.localMeterBuf && this.localStream) {
          const liveTrack = this.localStream.getAudioTracks()[0];
          if (liveTrack && liveTrack.enabled && liveTrack.readyState === 'live') {
            this.localMeterAnalyser.getFloatTimeDomainData(this.localMeterBuf as any);
            let sq = 0;
            for (let i = 0; i < this.localMeterBuf.length; i += 2) {
              const s = this.localMeterBuf[i];
              sq += s * s;
            }
            const rms = Math.sqrt(sq / Math.max(1, this.localMeterBuf.length / 2));
            const speaking = rms > 0.012;
            const level = speaking ? Math.min(1, Math.max(0.22, rms * 6.5)) : 0;
            if (this.selfUserId) {
              if (speaking) setUserVoiceLevel(this.selfUserId, level);
              else clearUserVoiceLevel(this.selfUserId);
            }
            if (speaking !== this.lastLocalSpeaking) {
              this.lastLocalSpeaking = speaking;
              this.onLocalSpeakingChange?.(speaking, level);
            }
          } else if (this.lastLocalSpeaking) {
            this.lastLocalSpeaking = false;
            this.onLocalSpeakingChange?.(false, 0);
            if (this.selfUserId) clearUserVoiceLevel(this.selfUserId);
          }
        }

        // Remote speaking indicators: read audioLevel from RTCRtpReceiver synchronization sources
        if (this.pc) {
          try {
            const receivers = this.pc.getReceivers();
            for (const r of receivers) {
              if (r.track && r.track.kind === 'audio') {
                const mid = (r as any).mid;
                const entryKey = mid ? this.midToEntryKey.get(mid) : undefined;
                const entry = entryKey ? this.remoteEntries.get(entryKey) : undefined;
                if (!entry) continue;
                if (this.isPlaybackMuted || this.blockedUserIds.has(entry.publisherUserId)) {
                  clearUserVoiceLevel(entry.publisherUserId);
                  continue;
                }
                const ssrcs = (r as any).getSynchronizationSources?.();
                if (Array.isArray(ssrcs) && ssrcs[0] && typeof ssrcs[0].audioLevel === 'number') {
                  const lvl = ssrcs[0].audioLevel;
                  if (lvl > 0.008) {
                    setUserVoiceLevel(entry.publisherUserId, Math.min(1, Math.max(0.2, lvl * 3.5)));
                  } else {
                    clearUserVoiceLevel(entry.publisherUserId);
                  }
                  continue;
                }
                if (entry.analyser && entry.meterBuf) {
                  entry.analyser.getFloatTimeDomainData(entry.meterBuf as any);
                  let sq = 0;
                  for (let i = 0; i < entry.meterBuf.length; i += 2) {
                    const s = entry.meterBuf[i];
                    sq += s * s;
                  }
                  const rms = Math.sqrt(sq / Math.max(1, entry.meterBuf.length / 2));
                  const level = rms > 0.008 ? Math.min(1, Math.max(0.2, rms * 6.5)) : 0;
                  if (level > 0) setUserVoiceLevel(entry.publisherUserId, level);
                  else clearUserVoiceLevel(entry.publisherUserId);
                }
              }
            }
          } catch {}
        }
      }, 65);
    }

    if (!this.heartbeatTimer) {
      this.heartbeatTimer = setInterval(() => {
        if (!this.active || !this.sessionId || !this.roomId) return;
        void this.apiJson('/api/sfu/heartbeat', {
          roomId: this.roomId,
          sessionId: this.sessionId,
        });
      }, 25_000);
    }
  }

  private stopMetersAndHeartbeat(): void {
    if (this.meterTimer) {
      clearInterval(this.meterTimer);
      this.meterTimer = null;
    }
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  public resumePlayback(): void {
    if (this.meterCtx && this.meterCtx.state === 'suspended') {
      this.meterCtx.resume().catch(() => {});
    }
    for (const entry of this.remoteEntries.values()) {
      if (entry.audioEl && entry.audioEl.paused) {
        entry.audioEl.play().catch(() => {});
      }
    }
  }

  public async joinRoom(roomId: string | number, initialPublishers?: SfuPublisherInfo[]): Promise<boolean> {
    if (this.destroyed || typeof RTCPeerConnection !== 'function') {
      this.onStateChange?.('fallback');
      return false;
    }
    const cleanRoomId = String(roomId || '').trim();
    if (!cleanRoomId) return false;

    if (this.active && this.roomId === cleanRoomId && this.pc) {
      if (Array.isArray(initialPublishers) && initialPublishers.length > 0) {
        await this.syncPublishers(initialPublishers);
      }
      return true;
    }

    await this.leaveRoom();
    const myJoinSeq = ++this.joinSeq;
    this.intentionalLeave = false;
    this.handedOffSpeakers.clear();
    this.roomId = cleanRoomId;
    this.reconnectAttempts = 0;
    this.knownPublishers.clear();
    if (Array.isArray(initialPublishers)) {
      for (const p of initialPublishers) {
        if (p && p.userId && p.userId !== this.selfUserId && p.roomId === cleanRoomId) {
          this.knownPublishers.set(String(p.userId), p);
        }
      }
    }

    return this.openSessionAndSubscribe(cleanRoomId, myJoinSeq);
  }

  private async openSessionAndSubscribe(roomId: string, myJoinSeq = this.joinSeq): Promise<boolean> {
    this.onStateChange?.(this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting');

    const sessRes = await this.apiJson<{
      sessionId: string;
      mode: 'cloudflare' | 'websocket';
      publishers?: SfuPublisherInfo[];
      error?: string;
    }>('/api/sfu/session', { roomId });

    if (this.intentionalLeave || this.roomId !== roomId || myJoinSeq !== this.joinSeq) {
      if (sessRes.data?.sessionId) {
        void this.apiJson('/api/sfu/close-session', { roomId, sessionId: sessRes.data.sessionId }, true);
      }
      return false;
    }

    if (!sessRes.ok || !sessRes.data?.sessionId || sessRes.data.mode !== 'cloudflare') {
      this.cleanupPeerOnly();
      this.active = false;
      this.onStateChange?.('fallback');
      this.onFallbackToWebSocket?.(sessRes.data?.error || 'sfu_unavailable');
      return false;
    }

    const pc = new RTCPeerConnection({
      iceServers: DEFAULT_ICE_SERVERS,
      iceTransportPolicy: 'all',
      bundlePolicy: 'max-bundle',
      rtcpMuxPolicy: 'require',
    });

    pc.ontrack = (ev) => {
      let mid = ev.transceiver?.mid || '';
      if (!mid && ev.track) {
        const match = pc.getTransceivers().find((tr) => tr.receiver?.track === ev.track);
        mid = match?.mid || '';
      }
      const entryKey = mid ? this.midToEntryKey.get(mid) : undefined;
      if (!entryKey) return;
      const entry = this.remoteEntries.get(entryKey);
      if (!entry) return;
      const stream = ev.streams?.[0] || new MediaStream([ev.track]);
      entry.stream = stream;
      this.attachRemotePlayback(entry, stream);
    };

    pc.onconnectionstatechange = () => {
      if (this.pc !== pc || this.intentionalLeave) return;
      const st = pc.connectionState;
      if (st === 'connected') {
        if (this.disconnectGraceTimer) {
          clearTimeout(this.disconnectGraceTimer);
          this.disconnectGraceTimer = null;
        }
        this.reconnectAttempts = 0;
        this.onStateChange?.('connected');
      } else if (st === 'disconnected') {
        // Brief mobile Wi-Fi/4G handoffs transiently mark ICE 'disconnected' and often self-recover in <2s
        if (!this.disconnectGraceTimer) {
          this.disconnectGraceTimer = setTimeout(() => {
            this.disconnectGraceTimer = null;
            if (this.pc === pc && !this.intentionalLeave && pc.connectionState !== 'connected') {
              this.scheduleReconnect();
            }
          }, 2500);
        }
      } else if (st === 'failed') {
        if (this.disconnectGraceTimer) {
          clearTimeout(this.disconnectGraceTimer);
          this.disconnectGraceTimer = null;
        }
        this.scheduleReconnect();
      }
    };

    this.pc = pc;
    this.sessionId = sessRes.data.sessionId;
    this.active = true;
    this.startMetersAndHeartbeat();

    // Merge server-authoritative publisher list for this room
    if (Array.isArray(sessRes.data.publishers)) {
      for (const p of sessRes.data.publishers) {
        if (p && p.userId && p.userId !== this.selfUserId && p.roomId === roomId) {
          this.knownPublishers.set(String(p.userId), p);
        }
      }
    }

    if (this.knownPublishers.size > 0) {
      await this.subscribeToPublishersInternal(Array.from(this.knownPublishers.values()));
    }

    // Re-publish local microphone track after reconnect if still active
    if (this.localStream && this.localStream.getAudioTracks().some((t) => t.readyState === 'live' && t.enabled)) {
      await this.publishStream(this.localStream);
    }

    if (this.active && this.pc === pc) {
      this.onStateChange?.('connected');
    }
    return this.active;
  }

  private scheduleReconnect(): void {
    if (this.intentionalLeave || this.destroyed || !this.roomId || this.reconnectTimer) return;
    if (this.reconnectAttempts >= 3) {
      const targetRoom = this.roomId;
      void this.reportFallbackToServer(targetRoom, 'webrtc_reconnect_exhausted');
      this.cleanupPeerOnly();
      this.active = false;
      this.onStateChange?.('fallback');
      this.onFallbackToWebSocket?.('webrtc_reconnect_exhausted');
      return;
    }
    const delayMs = Math.min(4000, 800 * Math.pow(2, this.reconnectAttempts));
    this.reconnectAttempts += 1;
    this.onStateChange?.('reconnecting');

    this.reconnectTimer = setTimeout(async () => {
      this.reconnectTimer = null;
      if (this.intentionalLeave || this.destroyed || !this.roomId) return;
      const targetRoom = this.roomId;
      const status = await this.fetchServerStatus(targetRoom);
      if (this.intentionalLeave || this.destroyed || this.roomId !== targetRoom) return;
      if (status && (status.quotaExceeded || status.roomMode === 'websocket' || status.mode === 'websocket')) {
        this.cleanupPeerOnly();
        this.active = false;
        this.onStateChange?.('fallback');
        this.onFallbackToWebSocket?.(status.roomReason || 'quota_or_room_fallback');
        return;
      }
      const oldSessionId = this.sessionId;
      this.cleanupPeerOnly();
      if (oldSessionId) {
        void this.apiJson('/api/sfu/close-session', { roomId: targetRoom, sessionId: oldSessionId }, true);
      }
      void this.openSessionAndSubscribe(targetRoom, this.joinSeq);
    }, delayMs);
  }

  private attachRemotePlayback(entry: RemoteAudioEntry, stream: MediaStream): void {
    if (typeof document === 'undefined') return;
    if (!entry.audioEl) {
      const el = document.createElement('audio');
      el.autoplay = true;
      (el as any).playsInline = true;
      el.style.display = 'none';
      el.dataset.sfuUser = entry.publisherUserId;
      document.body.appendChild(el);
      entry.audioEl = el;
    }
    entry.audioEl.srcObject = stream;
    entry.audioEl.volume = 1.0;
    entry.audioEl.muted =
      this.isPlaybackMuted ||
      this.blockedUserIds.has(entry.publisherUserId) ||
      this.handedOffSpeakers.has(entry.publisherUserId);
    entry.audioEl.play().catch(() => {});
  }

  private disposeRemoteEntry(entry: RemoteAudioEntry): void {
    if (entry.mid) {
      this.midToEntryKey.delete(entry.mid);
    }
    if (entry.audioEl) {
      try {
        entry.audioEl.pause();
        entry.audioEl.srcObject = null;
        entry.audioEl.remove();
      } catch {}
      entry.audioEl = null;
    }
    if (entry.sourceNode) {
      try {
        entry.sourceNode.disconnect();
      } catch {}
      entry.sourceNode = null;
    }
    if (entry.analyser) {
      try {
        entry.analyser.disconnect();
      } catch {}
      entry.analyser = null;
    }
    entry.meterBuf = null;
    entry.stream = null;
    clearUserVoiceLevel(entry.publisherUserId);
  }

  public async syncPublishers(publishers: SfuPublisherInfo[]): Promise<void> {
    if (!this.active || !this.pc) return;
    const valid = publishers.filter((p) => p && p.userId && p.userId !== this.selfUserId && p.roomId === this.roomId);
    const keepKeys = new Set(valid.map((p) => `${p.sessionId}:${p.trackName}`));

    this.knownPublishers.clear();
    for (const p of valid) {
      this.knownPublishers.set(String(p.userId), p);
    }

    const toCloseMids: string[] = [];
    for (const [key, entry] of this.remoteEntries.entries()) {
      if (!keepKeys.has(key)) {
        if (entry.mid) toCloseMids.push(entry.mid);
        this.disposeRemoteEntry(entry);
        this.remoteEntries.delete(key);
      }
    }
    if (toCloseMids.length > 0) {
      await this.closeTrackMids(toCloseMids);
    }

    const toPull = valid.filter((p) => !this.remoteEntries.has(`${p.sessionId}:${p.trackName}`));
    if (toPull.length > 0) {
      await this.subscribeToPublishersInternal(toPull);
    }
  }

  public async handleTrackPublished(pub: SfuPublisherInfo): Promise<void> {
    if (this.intentionalLeave || !pub || pub.roomId !== this.roomId) return;
    if (String(pub.userId) === this.selfUserId) return;
    this.knownPublishers.set(String(pub.userId), pub);
    if (!this.active || !this.pc) return;
    const key = `${pub.sessionId}:${pub.trackName}`;
    if (this.remoteEntries.has(key)) return;
    await this.subscribeToPublishersInternal([pub]);
  }

  public async handleTrackUnpublished(publisherUserId: string | number, trackName?: string): Promise<void> {
    const uId = String(publisherUserId || '');
    if (!uId) return;
    const existingPub = this.knownPublishers.get(uId);
    if (existingPub && (!trackName || existingPub.trackName === trackName)) {
      this.knownPublishers.delete(uId);
    }
    const toCloseMids: string[] = [];
    for (const [key, entry] of this.remoteEntries.entries()) {
      if (entry.publisherUserId === uId && (!trackName || entry.trackName === trackName)) {
        if (entry.mid) toCloseMids.push(entry.mid);
        this.disposeRemoteEntry(entry);
        this.remoteEntries.delete(key);
      }
    }
    if (toCloseMids.length > 0) {
      await this.closeTrackMids(toCloseMids);
    }
  }

  private async subscribeToPublishersInternal(pubs: SfuPublisherInfo[]): Promise<void> {
    return this.enqueue(async () => {
      const pc = this.pc;
      if (!pc || !this.active || !this.sessionId) return;

      const fresh = pubs.filter((p) => {
        if (!p || p.roomId !== this.roomId || String(p.userId) === this.selfUserId) return false;
        return !this.remoteEntries.has(`${p.sessionId}:${p.trackName}`);
      });
      if (fresh.length === 0) return;

      const res = await this.apiJson<{
        requiresImmediateRenegotiation?: boolean;
        sessionDescription?: RTCSessionDescriptionInit;
        tracks?: Array<{ mid?: string; trackName?: string; sessionId?: string; publisherUserId?: string; errorCode?: string }>;
        fallback?: boolean;
      }>('/api/sfu/subscribe', {
        roomId: this.roomId,
        sessionId: this.sessionId,
        publishers: fresh.map((p) => ({
          userId: String(p.userId),
          sessionId: p.sessionId,
          trackName: p.trackName,
        })),
      });

      if (!res.ok || res.data?.fallback) {
        if (res.status === 503 || res.data?.fallback) {
          this.cleanupPeerOnly();
          this.active = false;
          this.onStateChange?.('fallback');
          this.onFallbackToWebSocket?.('quota_or_unavailable');
        }
        return;
      }

      const returnedTracks = Array.isArray(res.data?.tracks) ? res.data!.tracks! : [];
      for (const rt of returnedTracks) {
        if (!rt || rt.errorCode || !rt.mid || !rt.sessionId || !rt.trackName) continue;
        const pubUserId = String(rt.publisherUserId || '');
        const key = `${rt.sessionId}:${rt.trackName}`;
        const entry: RemoteAudioEntry = {
          key,
          publisherUserId: pubUserId,
          publisherSessionId: rt.sessionId,
          trackName: rt.trackName,
          mid: String(rt.mid),
          stream: null,
          audioEl: null,
          sourceNode: null,
          analyser: null,
          meterBuf: null,
        };
        this.remoteEntries.set(key, entry);
        this.midToEntryKey.set(entry.mid, key);
      }

      if (res.data?.requiresImmediateRenegotiation && res.data.sessionDescription) {
        try {
          await pc.setRemoteDescription(res.data.sessionDescription);
          const answer = await pc.createAnswer();
          const tunedAnswer: RTCSessionDescriptionInit = {
            type: answer.type,
            sdp: preferOpusMono24kbps(answer.sdp || ''),
          };
          await pc.setLocalDescription(tunedAnswer);
          await waitForIceGathering(pc);
          const localDesc = pc.localDescription;
          if (localDesc?.sdp && this.sessionId) {
            await this.apiJson('/api/sfu/renegotiate', {
              roomId: this.roomId,
              sessionId: this.sessionId,
              sessionDescription: {
                type: localDesc.type,
                sdp: preferOpusMono24kbps(localDesc.sdp),
              },
            });
          }
        } catch {
          try { await pc.setLocalDescription({ type: 'rollback' }); } catch {}
        }
      }
    });
  }

  public async publishStream(stream: MediaStream): Promise<boolean> {
    this.localStream = stream;
    if (!this.active || !this.pc || !this.sessionId) return false;
    const audioTrack = stream.getAudioTracks()[0];
    if (!audioTrack || audioTrack.readyState !== 'live' || !audioTrack.enabled) {
      await this.unpublish();
      return false;
    }

    let ok = false;
    await this.enqueue(async () => {
      const pc = this.pc;
      if (!pc || !this.active || !this.sessionId) return;

      // Setup lightweight local RMS meter
      this.cleanupLocalMeter();
      const mCtx = this.ensureMeterCtx();
      if (mCtx) {
        try {
          const src = mCtx.createMediaStreamSource(stream);
          const analyser = mCtx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          this.localMeterSource = src;
          this.localMeterAnalyser = analyser;
          this.localMeterBuf = new Float32Array(analyser.fftSize);
        } catch {}
      }

      // Close previous transceiver if replacing track
      if (this.localPublishedMid) {
        await this.apiJson('/api/sfu/close-tracks', {
          roomId: this.roomId,
          sessionId: this.sessionId,
          mids: [this.localPublishedMid],
          force: true,
        });
        this.localPublishedMid = '';
        this.localPublishedTrackName = '';
      }
      if (this.localTransceiver) {
        try {
          this.localTransceiver.stop();
        } catch {}
        this.localTransceiver = null;
      }

      const transceiver = pc.addTransceiver(audioTrack, {
        direction: 'sendonly',
        streams: [stream],
      });
      this.localTransceiver = transceiver;

      // Enforce Opus ~24kbps ceiling on sender
      try {
        const params = transceiver.sender.getParameters();
        if (!params.encodings || params.encodings.length === 0) {
          params.encodings = [{}];
        }
        params.encodings[0].maxBitrate = 24000;
        await transceiver.sender.setParameters(params);
      } catch {}

      const offer = await pc.createOffer();
      const tunedOffer: RTCSessionDescriptionInit = {
        type: offer.type,
        sdp: preferOpusMono24kbps(offer.sdp || ''),
      };
      await pc.setLocalDescription(tunedOffer);
      await waitForIceGathering(pc);

      const mid = transceiver.mid;
      const localDesc = pc.localDescription;
      if (!mid || !localDesc?.sdp) return;

      const pubRes = await this.apiJson<{
        track?: SfuPublisherInfo;
        sessionDescription?: RTCSessionDescriptionInit;
        requiresImmediateRenegotiation?: boolean;
        fallback?: boolean;
      }>('/api/sfu/publish', {
        roomId: this.roomId,
        sessionId: this.sessionId,
        mid,
        sessionDescription: {
          type: localDesc.type,
          sdp: preferOpusMono24kbps(localDesc.sdp),
        },
      });

      if (!pubRes.ok || !pubRes.data?.track) {
        try {
          transceiver.stop();
        } catch {}
        this.localTransceiver = null;
        if (pubRes.status === 503 || pubRes.data?.fallback) {
          this.cleanupPeerOnly();
          this.active = false;
          this.onStateChange?.('fallback');
          this.onFallbackToWebSocket?.('quota_or_unavailable');
        }
        return;
      }

      if (pubRes.data.sessionDescription) {
        await pc.setRemoteDescription(pubRes.data.sessionDescription);
      }
      const publishedMid = pubRes.data.track.mid || mid;

      // Guard against mute/unseat/leave occurring while /api/sfu/publish was in flight
      if (this.localStream !== stream || !this.active || !this.pc || !audioTrack.enabled || audioTrack.readyState !== 'live') {
        try { await transceiver.sender.replaceTrack(null); } catch {}
        try { transceiver.stop(); } catch {}
        this.localTransceiver = null;
        if (publishedMid && this.sessionId && this.roomId) {
          await this.apiJson('/api/sfu/close-tracks', {
            roomId: this.roomId,
            sessionId: this.sessionId,
            mids: [publishedMid],
            force: true,
          });
        }
        return;
      }

      this.localPublishedMid = publishedMid;
      this.localPublishedTrackName = pubRes.data.track.trackName;
      ok = true;
    });
    return ok;
  }

  public async unpublish(): Promise<void> {
    this.localStream = null;
    this.cleanupLocalMeter();
    if (this.lastLocalSpeaking) {
      this.lastLocalSpeaking = false;
      this.onLocalSpeakingChange?.(false, 0);
    }
    if (this.selfUserId) clearUserVoiceLevel(this.selfUserId);

    if (this.localTransceiver) {
      try {
        await this.localTransceiver.sender.replaceTrack(null);
      } catch {}
      try {
        this.localTransceiver.stop();
      } catch {}
      this.localTransceiver = null;
    }

    await this.enqueue(async () => {
      const midToClose = this.localPublishedMid;
      this.localPublishedMid = '';
      this.localPublishedTrackName = '';
      if (midToClose && this.sessionId && this.roomId) {
        await this.apiJson('/api/sfu/close-tracks', {
          roomId: this.roomId,
          sessionId: this.sessionId,
          mids: [midToClose],
          force: true,
        });
      }
    });
  }

  private async closeTrackMids(mids: string[]): Promise<void> {
    if (!mids.length || !this.sessionId || !this.roomId) return;
    await this.enqueue(async () => {
      if (!this.sessionId || !this.roomId) return;
      await this.apiJson('/api/sfu/close-tracks', {
        roomId: this.roomId,
        sessionId: this.sessionId,
        mids,
        force: true,
      });
    });
  }

  private cleanupLocalMeter(): void {
    if (this.localMeterSource) {
      try {
        this.localMeterSource.disconnect();
      } catch {}
      this.localMeterSource = null;
    }
    if (this.localMeterAnalyser) {
      try {
        this.localMeterAnalyser.disconnect();
      } catch {}
      this.localMeterAnalyser = null;
    }
    this.localMeterBuf = null;
  }

  private cleanupPeerOnly(): void {
    if (this.disconnectGraceTimer) {
      clearTimeout(this.disconnectGraceTimer);
      this.disconnectGraceTimer = null;
    }
    this.stopMetersAndHeartbeat();
    this.cleanupLocalMeter();
    for (const entry of this.remoteEntries.values()) {
      this.disposeRemoteEntry(entry);
    }
    this.remoteEntries.clear();
    this.midToEntryKey.clear();
    this.handedOffSpeakers.clear();
    if (this.localTransceiver) {
      try {
        this.localTransceiver.stop();
      } catch {}
      this.localTransceiver = null;
    }
    this.localPublishedMid = '';
    this.localPublishedTrackName = '';
    if (this.pc) {
      try {
        this.pc.ontrack = null;
        this.pc.onconnectionstatechange = null;
        this.pc.close();
      } catch {}
      this.pc = null;
    }
    this.sessionId = '';
  }

  public async leaveRoom(): Promise<void> {
    this.intentionalLeave = true;
    this.joinSeq += 1;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.disconnectGraceTimer) {
      clearTimeout(this.disconnectGraceTimer);
      this.disconnectGraceTimer = null;
    }
    const oldRoomId = this.roomId;
    const oldSessionId = this.sessionId;
    this.localStream = null;
    this.roomId = '';
    this.active = false;
    this.knownPublishers.clear();
    this.cleanupPeerOnly();
    clearAllVoiceLevels();
    if (this.lastLocalSpeaking) {
      this.lastLocalSpeaking = false;
      this.onLocalSpeakingChange?.(false, 0);
    }
    this.onStateChange?.('idle');
    if (oldRoomId && oldSessionId) {
      void this.apiJson('/api/sfu/close-session', { roomId: oldRoomId, sessionId: oldSessionId }, true);
    }
  }

  public destroy(): void {
    this.destroyed = true;
    void this.leaveRoom();
    if (this.meterCtx && this.meterCtx.state !== 'closed') {
      this.meterCtx.close().catch(() => {});
    }
    this.meterCtx = null;
  }
}
