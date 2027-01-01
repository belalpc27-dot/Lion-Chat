import express from "express";
import path from "path";
import dotenv from "dotenv";
import fs from "fs";
import crypto from "crypto";
import http from "http";
import { WebSocketServer, WebSocket } from "ws";
import { calculateLevelFromXp, LEVEL_THRESHOLDS, MAX_LEVEL } from "./src/utils/levels.ts";
import { getStoreFrameById, getPurchasableStoreFrameById, getStoreEntranceById, getStoreBubbleById, getStoreBackgroundById, StoreEntranceItem } from "./src/data/storeCatalog.ts";
import { getVipTierByLevel, MAX_VIP_LEVEL } from "./src/data/vipCatalog.ts";
import { FAMILY_CREATE_COST, FAMILY_SUPPORT_MILESTONES, getFamilyPalaceTier } from "./src/data/familyCatalog.ts";
import { evaluateUserHonorMedals } from "./src/data/honorMedalsCatalog.ts";
import {
  LUCKY_GIFT_ID_SET,
  resolveAuthoritativeGiftPrice,
  calculateAuthoritativeExchangeCoins,
  FAMILY_ALLOWED_DAILY_MISSIONS,
  FAMILY_DAILY_MISSION_REWARD_COINS,
} from "./src/data/giftCatalog.ts";
import {
  getEconomyDb,
  secureRandomInt,
  rollLuckyGiftMultiplierCSPRNG,
  type WalletRecord,
  type EconomyTxError,
} from "./server/economyDb.ts";
import { CloudflareSfuManager, type SfuUsageSnapshot } from "./server/cloudflareSfu.ts";
import { isCloudSqlConfigured } from "./src/db/index.ts";
import {
  deleteMomentFromCloudSql,
  deleteRoomFromCloudSql,
  deleteUserFromCloudSql,
  getCloudSqlCounts,
  getServerSecretFromCloudSql,
  loadAppDataFromCloudSql,
  migrateUserIdInCloudSql,
  saveServerSecretToCloudSql,
  syncAppDataToCloudSql,
  syncBannersToCloudSql,
  upsertMomentToCloudSql,
} from "./src/db/cloudSqlStore.ts";
import {
  SLOTS_BET_STEPS,
  spinSlotsCSPRNG,
  ST_BET_STEPS,
  ST_ANTE_BET_FACTOR,
  ST_BUY_FREE_SPINS_MULT,
  simulateSkyThroneSpinCSPRNG,
  FISHING_CANNON_COSTS,
  FISHING_SPECIES_MAP,
  FISHING_BARREL_COOLDOWN_MS,
  FISHING_BARREL_MAX_TARGETS,
  computeFishingBarrelPct,
  getFishingBarrelThreshold,
  rollBombCrabChainCSPRNG,
  rollFishingCaptureCSPRNG,
  rollFishingCaptureMultiplierCSPRNG,
  RSG_COINFLIP_MAX_FLIPS,
  getCoinflipMultiplier,
  rollCoinflipSideCSPRNG,
  getKenoPaytableRow,
  drawKenoCSPRNG,
} from "./server/gameEngines.ts";
import { CrashGameEngine } from "./server/crashEngine.ts";
import {
  checkGameRateLimit,
  getRegisteredGamePolicy,
  isValidGameBetAmount,
  validateRoundEpochWindow,
} from "./server/gameSecurity.ts";
import { createGzipMiddleware, computeStateHash } from "./server/httpPerf.ts";
import { renderPrivacyPolicyHtml, renderTermsHtml, renderDeleteAccountHtml } from "./server/legalPages.ts";
import { DEFAULT_UNIFIED_FLUENT_EMOJIS, isLegacyDefaultEmojiId } from "./src/data/defaultSeatEmojis.ts";
import {
  OWNER_USER_ID,
  getUserStaffRole,
  getStaffRoleRank,
  normalizeAdminPermissions,
  hasStaffPermission,
  canCallerActOnTarget,
  type StaffPermissionKey,
} from "./src/utils/staffPermissions.ts";
import { ALL_STAFF_FRAME_IDS, ALL_STAFF_BADGE_IDS } from "./src/data/adminCosmeticsCatalog.ts";
import { analyzeSpecialId } from "./src/utils/specialId.ts";
import {
  normalizeEmailAddress,
  isSyntacticallyValidRealEmail,
  isEmailDeliveryConfigured,
  getEmailDeliveryConfig,
  verifyEmailDeliveryConnection,
  issueAndSendEmailOtp,
  verifyAndConsumeEmailOtp,
  type EmailOtpPurpose,
} from "./server/emailOtpService.ts";

dotenv.config();

process.on("unhandledRejection", (reason) => {
  console.error("[Process] Unhandled Rejection:", reason);
});

process.on("uncaughtException", (err: any) => {
  console.error("[Process] Uncaught Exception:", err);
  if (err?.code === "EADDRINUSE" || err?.code === "EACCES") {
    process.exit(1);
  }
});

const firebaseProjectId = (() => {
  try {
    const cfgPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (!fs.existsSync(cfgPath)) return "";
    const raw = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    const projectId = typeof raw?.projectId === "string" ? raw.projectId.trim() : "";
    if (!projectId || projectId === "remixed-project-id") return "";
    return projectId;
  } catch (err) {
    console.warn("[Firebase Config Init]:", err);
    return "";
  }
})();

let cachedFirebaseCerts: Record<string, string> = {};
let cachedFirebaseCertsExpiry = 0;

async function getFirebasePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && now < cachedFirebaseCertsExpiry && Object.keys(cachedFirebaseCerts).length > 0) {
    return cachedFirebaseCerts;
  }
  const resp = await fetch("https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com");
  if (!resp.ok) {
    throw new Error(`Failed to fetch Firebase certs (${resp.status})`);
  }
  const cacheControl = resp.headers.get("cache-control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) : 3600;
  cachedFirebaseCerts = (await resp.json()) as Record<string, string>;
  cachedFirebaseCertsExpiry = now + maxAgeSec * 1000;
  return cachedFirebaseCerts;
}

function decodeBase64UrlJson(segment: string): any {
  const pad = segment.length % 4 === 0 ? "" : "=".repeat(4 - (segment.length % 4));
  const b64 = segment.replace(/-/g, "+").replace(/_/g, "/") + pad;
  return JSON.parse(Buffer.from(b64, "base64").toString("utf8"));
}

async function verifyFirebaseIdTokenServer(idToken: string): Promise<any> {
  if (!firebaseProjectId) {
    throw new Error("Firebase project is not configured");
  }
  const parts = idToken.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed JWT");
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeBase64UrlJson(headerB64);
  const payload = decodeBase64UrlJson(payloadB64);

  if (header?.alg !== "RS256" || typeof header?.kid !== "string" || !header.kid) {
    throw new Error("Unsupported JWT header");
  }

  let certs = await getFirebasePublicCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await getFirebasePublicCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new Error("Unknown Firebase signing key");
  }

  const sigPad = sigB64.length % 4 === 0 ? "" : "=".repeat(4 - (sigB64.length % 4));
  const sigBuf = Buffer.from(sigB64.replace(/-/g, "+").replace(/_/g, "/") + sigPad, "base64");
  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  if (!verifier.verify(certPem, sigBuf)) {
    throw new Error("Invalid token signature");
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload?.aud !== firebaseProjectId) {
    throw new Error("Invalid token audience");
  }
  if (payload?.iss !== `https://securetoken.google.com/${firebaseProjectId}`) {
    throw new Error("Invalid token issuer");
  }
  if (typeof payload?.sub !== "string" || !payload.sub || payload.sub.length > 128) {
    throw new Error("Invalid token subject");
  }
  if (typeof payload?.exp !== "number" || payload.exp <= nowSec) {
    throw new Error("Expired token");
  }
  if (typeof payload?.iat !== "number" || payload.iat > nowSec + 300) {
    throw new Error("Invalid iat claim");
  }
  if (typeof payload?.auth_time !== "number" || payload.auth_time > nowSec + 300) {
    throw new Error("Invalid auth_time claim");
  }

  return {
    ...payload,
    uid: payload.sub,
  };
}

// Initial Banners list as fallback (empty so only owner banners show)
const INITIAL_BANNERS: any[] = [];

function resolveInitialPort(): number {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--port" && args[i + 1]) {
      const parsed = Number(args[i + 1]);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    } else if (args[i].startsWith("--port=")) {
      const parsed = Number(args[i].split("=")[1]);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
  }
  return Number(process.env.PORT) || 3000;
}

async function startServer() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  const isProdRuntime =
    process.env.NODE_ENV === "production" ||
    (typeof __filename === "string" && __filename.endsWith("server.cjs"));

  // --- Signed Expiring Session Tokens (HMAC-SHA256) + HttpOnly Cookie Persistence ---
  const loadOrCreateSessionSecret = (): string => {
    const envSecret = typeof process.env.AUTH_TOKEN_SECRET === "string" ? process.env.AUTH_TOKEN_SECRET.trim() : "";
    if (envSecret.length >= 16) return envSecret;
    const secretFile = path.join(process.cwd(), "data", ".session-secret");
    try {
      if (fs.existsSync(secretFile)) {
        const stored = fs.readFileSync(secretFile, "utf8").trim();
        if (stored.length >= 32) return stored;
      }
      const generated = crypto.randomBytes(32).toString("hex");
      fs.mkdirSync(path.dirname(secretFile), { recursive: true });
      fs.writeFileSync(secretFile, generated, { encoding: "utf8", mode: 0o600 });
      return generated;
    } catch {
      return crypto.randomBytes(32).toString("hex");
    }
  };
  const hasEnvAuthSecret = typeof process.env.AUTH_TOKEN_SECRET === "string" && process.env.AUTH_TOKEN_SECRET.trim().length >= 16;
  const AUTH_SECRET_CLOUD_KEY = "server_session_secret";
  let AUTH_TOKEN_SECRET = loadOrCreateSessionSecret();
  const AUTH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
  const AUTH_COOKIE_NAME = "lion_session";

  function isHttpsRequest(req: express.Request): boolean {
    if (req.secure) return true;
    const fwdProto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
    return fwdProto === "https";
  }

  function setAuthCookie(req: express.Request, res: express.Response, token: string): void {
    const maxAgeSec = Math.floor(AUTH_TOKEN_TTL_MS / 1000);
    const secure = isHttpsRequest(req);
    const attrs = secure
      ? `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`
      : `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; SameSite=Lax`;
    res.setHeader("Set-Cookie", attrs);
  }

  function clearAuthCookie(req: express.Request, res: express.Response): void {
    const secure = isHttpsRequest(req);
    const attrs = secure
      ? `${AUTH_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
      : `${AUTH_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`;
    res.setHeader("Set-Cookie", attrs);
  }

  function extractCookieToken(req: express.Request): string | null {
    const rawCookie = req.headers.cookie;
    if (typeof rawCookie !== "string" || !rawCookie) return null;
    const parts = rawCookie.split(";");
    for (const part of parts) {
      const eqIdx = part.indexOf("=");
      if (eqIdx === -1) continue;
      const key = part.slice(0, eqIdx).trim();
      if (key === AUTH_COOKIE_NAME) {
        try {
          return decodeURIComponent(part.slice(eqIdx + 1).trim());
        } catch {
          return part.slice(eqIdx + 1).trim();
        }
      }
    }
    return null;
  }

  function issueAuthToken(userId: number | string, role: string = "user"): string {
    const uid = Number(userId);
    const now = Date.now();
    const payloadObj = {
      uid,
      role: String(role || "user"),
      iat: now,
      exp: now + AUTH_TOKEN_TTL_MS,
    };
    const payloadB64 = Buffer.from(JSON.stringify(payloadObj), "utf8").toString("base64url");
    const sigB64 = crypto
      .createHmac("sha256", AUTH_TOKEN_SECRET)
      .update(payloadB64, "utf8")
      .digest("base64url");
    return `v1.${payloadB64}.${sigB64}`;
  }

  function verifyAuthToken(rawToken?: string | null): { uid: number; role: string; iat: number; exp: number } | null {
    if (!rawToken || typeof rawToken !== "string") return null;
    const token = rawToken.trim();
    const parts = token.split(".");
    if (parts.length !== 3 || parts[0] !== "v1") return null;
    const [, payloadB64, sigB64] = parts;
    if (!payloadB64 || !sigB64) return null;
    try {
      const expectedSig = crypto
        .createHmac("sha256", AUTH_TOKEN_SECRET)
        .update(payloadB64, "utf8")
        .digest();
      const actualSig = Buffer.from(sigB64, "base64url");
      if (actualSig.length !== expectedSig.length || !crypto.timingSafeEqual(actualSig, expectedSig)) {
        return null;
      }
      const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
      const uid = Number(parsed?.uid);
      const exp = Number(parsed?.exp);
      const iat = Number(parsed?.iat);
      if (!Number.isFinite(uid) || uid <= 0 || !Number.isFinite(exp) || Date.now() >= exp) {
        return null;
      }
      return {
        uid,
        role: typeof parsed?.role === "string" ? parsed.role : "user",
        iat: Number.isFinite(iat) ? iat : 0,
        exp,
      };
    } catch {
      return null;
    }
  }

  function extractBearerToken(req: express.Request): string | null {
    const authHeader = req.headers.authorization;
    if (typeof authHeader !== "string") return null;
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    return match ? match[1].trim() : null;
  }

  function getVerifiedAuth(req: express.Request): { uid: number; role: string; user: any } | null {
    const bearer = extractBearerToken(req);
    let claims = verifyAuthToken(bearer);
    if (!claims) {
      const cookieTok = extractCookieToken(req);
      if (cookieTok) {
        // Basic CSRF safeguard for cookie-only mutations: verify Origin host matches if provided
        const method = String(req.method || "GET").toUpperCase();
        if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
          const originHeader = String(req.headers.origin || "");
          const hostHeader = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim().toLowerCase();
          if (originHeader && hostHeader) {
            try {
              const originHost = new URL(originHeader).host.toLowerCase();
              const isTrustedOrigin =
                originHost === hostHeader ||
                originHeader === "capacitor://localhost" ||
                originHeader === "ionic://localhost" ||
                originHeader === "https://localhost" ||
                originHeader === "http://localhost" ||
                originHeader === "https://lionchat00.ai.studio" ||
                /^https?:\/\/localhost(?::\d+)?$/i.test(originHeader) ||
                /^https:\/\/[a-z0-9-]+\.ai\.studio$/i.test(originHeader);
              if (!isTrustedOrigin) {
                return null;
              }
            } catch {
              return null;
            }
          }
        }
        claims = verifyAuthToken(cookieTok);
      }
    }
    if (!claims) return null;
    const resolvedClaimId = resolveMigratedUserId(claims.uid);
    const userObj = findRegisteredUserById(resolvedClaimId) || findRegisteredUserById(claims.uid);
    if (!userObj) return null;
    return {
      uid: Number(userObj.id),
      role: String(userObj.role || claims.role || "user"),
      user: userObj,
    };
  }

  function getVerifiedCaller(req: express.Request): any | null {
    return getVerifiedAuth(req)?.user || null;
  }

  // --- Sliding-Window In-Memory Rate Limiter ---
  interface RateLimitEntry {
    count: number;
    resetAt: number;
  }
  const rateLimitBuckets = new Map<string, RateLimitEntry>();
  const wsPrivateMsgRateMap = new Map<string, RateLimitEntry>();

  const rateLimitCleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of rateLimitBuckets.entries()) {
      if (now >= v.resetAt) rateLimitBuckets.delete(k);
    }
    for (const [k, v] of wsPrivateMsgRateMap.entries()) {
      if (now >= v.resetAt) wsPrivateMsgRateMap.delete(k);
    }
  }, 60_000);
  if (typeof (rateLimitCleanupInterval as any).unref === "function") {
    (rateLimitCleanupInterval as any).unref();
  }

  function checkRateLimitBucket(
    map: Map<string, RateLimitEntry>,
    key: string,
    windowMs: number,
    max: number
  ): { allowed: boolean; retryAfterSec: number } {
    const now = Date.now();
    let entry = map.get(key);
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      map.set(key, entry);
    }
    if (entry.count >= max) {
      return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
    }
    entry.count += 1;
    return { allowed: true, retryAfterSec: 0 };
  }

  function createRateLimiter(options: {
    prefix: string;
    windowMs: number;
    max: number;
    message?: string;
    keyFn?: (req: express.Request) => string;
  }) {
    const { prefix, windowMs, max, message, keyFn } = options;
    return (req: express.Request, res: express.Response, next: express.NextFunction) => {
      const dynamicKey = keyFn ? keyFn(req) : (req.ip || "unknown");
      const fullKey = `${prefix}:${dynamicKey}`;
      const result = checkRateLimitBucket(rateLimitBuckets, fullKey, windowMs, max);
      if (!result.allowed) {
        res.setHeader("Retry-After", String(result.retryAfterSec));
        return res.status(429).json({
          error: message || "طلبات كثيرة جداً، يرجى الانتظار قليلاً والمحاولة مجدداً",
          retryAfterSeconds: result.retryAfterSec,
        });
      }
      next();
    };
  }

  const loginRateLimiter = createRateLimiter({
    prefix: "auth-login",
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: "تجاوزت عدد محاولات تسجيل الدخول، يرجى المحاولة بعد قليل",
    keyFn: (req) => `${req.ip || "ip"}:${String(req.body?.email || req.body?.identifier || "").trim().toLowerCase()}`,
  });
  const loginIpRateLimiter = createRateLimiter({
    prefix: "auth-login-ip",
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: "طلبات تسجيل دخول كثيرة من هذا العنوان، يرجى الانتظار",
  });
  const otpSendRateLimiter = createRateLimiter({
    prefix: "auth-otp-send",
    windowMs: 15 * 60 * 1000,
    max: 6,
    message: "تم تجاوز الحد المسموح لطلب رمز التحقق، يرجى الانتظار",
  });
  const otpVerifyRateLimiter = createRateLimiter({
    prefix: "auth-otp-verify",
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: "محاولات تحقق كثيرة، يرجى الانتظار ثم المحاولة مجدداً",
    keyFn: (req) => `${req.ip || "ip"}:${String(req.body?.email || req.body?.identifier || "").trim().toLowerCase()}`,
  });
  const signupRateLimiter = createRateLimiter({
    prefix: "auth-signup",
    windowMs: 15 * 60 * 1000,
    max: 8,
    message: "محاولات إنشاء حساب كثيرة، يرجى الانتظار قليلاً",
  });
  const ownerClaimRateLimiter = createRateLimiter({
    prefix: "owner-claim",
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: "محاولات كثيرة، يرجى الانتظار",
  });
  const messageRateLimiter = createRateLimiter({
    prefix: "msg-send",
    windowMs: 10 * 1000,
    max: 20,
    message: "أنت ترسل الرسائل بسرعة كبيرة، يرجى التمهل قليلاً",
    keyFn: (req) => {
      const authUser = getVerifiedCaller(req);
      return authUser?.id ? `u:${authUser.id}` : `ip:${req.ip || "unknown"}`;
    },
  });
  // Express 4 does not catch rejected promises from async route handlers; wrap them so errors reach Express error middleware instead of crashing Node.
  const wrapExpressHandler = (fn: any) => {
    if (typeof fn !== "function" || fn.length === 4) return fn;
    return function wrappedHandler(req: any, res: any, next: any) {
      try {
        const result = fn(req, res, next);
        if (result && typeof result.catch === "function") {
          result.catch(next);
        }
        return result;
      } catch (err) {
        return next(err);
      }
    };
  };
  for (const method of ["get", "post", "put", "delete", "patch", "all"] as const) {
    const original = (app as any)[method].bind(app);
    (app as any)[method] = (...args: any[]) => {
      if (method === "get" && args.length <= 1) {
        return original(...args);
      }
      const wrappedArgs = args.map((arg, idx) =>
        idx === 0 && (typeof arg === "string" || arg instanceof RegExp || Array.isArray(arg))
          ? arg
          : Array.isArray(arg)
            ? arg.map(wrapExpressHandler)
            : wrapExpressHandler(arg)
      );
      return original(...wrappedArgs);
    };
  }

  const PORT = resolveInitialPort();
  const server = http.createServer(app);
  // Keep persistent connections warm for mobile/proxy clients without hanging dead sockets
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  server.requestTimeout = 30_000;
  const wss = new WebSocketServer({
    noServer: true,
    perMessageDeflate: false,
    maxPayload: 2 * 1024 * 1024,
  });

  wss.on("error", (err) => {
    console.error("[WebSocketServer Error]", err);
  });

  server.on("upgrade", (request, socket, head) => {
    socket.on("error", (err: NodeJS.ErrnoException) => {
      const code = err?.code;
      if (
        code !== "EPIPE" &&
        code !== "ECONNRESET" &&
        code !== "ECONNABORTED" &&
        code !== "ERR_STREAM_DESTROYED"
      ) {
        console.error("[WebSocket Upgrade Socket Error]", err);
      }
      if (!socket.destroyed) {
        try { socket.destroy(); } catch {}
      }
    });

    if (socket.destroyed || !socket.writable) {
      return;
    }

    const protocol = String(request.headers["sec-websocket-protocol"] || "");
    const reqUrl = String(request.url || "");
    if (
      protocol === "vite-hmr" ||
      protocol === "vite-ping" ||
      reqUrl.startsWith("/__vite_hmr")
    ) {
      if (process.env.DISABLE_HMR === "true") {
        try { socket.destroy(); } catch {}
      }
      return;
    }
    try {
      if (typeof (socket as any).setNoDelay === "function") {
        (socket as any).setNoDelay(true);
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    } catch (err) {
      console.error("[WebSocket HandleUpgrade Error]", err);
      if (!socket.destroyed) {
        try { socket.destroy(); } catch {}
      }
    }
  });

  interface PeerConnection {
    ws: WebSocket;
    userId: string;
    userName: string;
    userAvatar?: string;
    userLevel?: number;
    userCountry?: string;
    equippedFrameId?: string | null;
    equippedEntranceId?: string | null;
    roomId: string;
    isMicOn?: boolean;
    isSpeaking?: boolean;
    supportsOpusWebCodecs?: boolean | null;
    verifiedUserId?: string;
    senderIdBytes?: Buffer;
  }

  const activePeers = new Map<WebSocket, PeerConnection & { isAlive?: boolean; missedPings?: number }>();
  // O(1) per-room and per-user WebSocket indexes
  const roomPeersMap = new Map<string, Set<WebSocket>>();
  const peerRoomIndexMap = new Map<WebSocket, string>();
  const userPeersMap = new Map<string, Set<WebSocket>>();
  const peerUserIndexMap = new Map<WebSocket, string>();
  // High-concurrency short-TTL caches (invalidated cleanly on state mutations)
  const roomAudioAclCache = new Map<string, { builtAt: number; seated: Set<string>; blocked: Set<string> }>();
  const roomActiveSpeakerCleanupAt = new Map<string, number>();
  const apiStateResponseCache = new Map<string, { json: string; hash: string; builtAt: number }>();
  let sharedStateVersion = 1;
  let sharedPublicStateCache: {
    version: number;
    needsCloudHydrate: boolean;
    builtAt: number;
    publicRoomsJson: string;
    publicUsersJson: string;
    tailJsonFragment: string;
    publicStateJson: string;
    publicStateHash: string;
    ownerIdsWithPasscode: Set<string>;
  } | null = null;
  let dedupedUsersCache: {
    version: number;
    len: number;
    list: any[];
    publicList: any[];
    byIdMap: Map<string, { raw: any; pub: any; idx: number }>;
  } | null = null;
  let registeredUsersIndexCache: { builtAt: number; len: number; map: Map<string, any> } | null = null;
  let roomCountsCache: { builtAt: number; counts: Record<string, number> } | null = null;
  let roomCountsBroadcastTimer: ReturnType<typeof setTimeout> | null = null;
  const roomParticipantsPendingTimers = new Map<string, ReturnType<typeof setTimeout>>();

  function invalidateHotScalabilityCaches() {
    sharedStateVersion += 1;
    apiStateResponseCache.clear();
    sharedPublicStateCache = null;
    dedupedUsersCache = null;
    registeredUsersIndexCache = null;
    roomCountsCache = null;
  }

  function invalidateRoomAudioAcl(roomId?: string | number | null) {
    if (roomId === undefined || roomId === null || roomId === "") {
      roomAudioAclCache.clear();
      return;
    }
    roomAudioAclCache.delete(String(roomId).trim());
  }

  function setPeerUserIndex(ws: WebSocket, nextUserId?: string | number | null) {
    const cleanNext = String(nextUserId || "").trim();
    const prev = peerUserIndexMap.get(ws) || "";
    if (prev === cleanNext) return;
    if (prev) {
      const oldSet = userPeersMap.get(prev);
      if (oldSet) {
        oldSet.delete(ws);
        if (oldSet.size === 0) userPeersMap.delete(prev);
      }
    }
    if (cleanNext && cleanNext !== "0") {
      let nextSet = userPeersMap.get(cleanNext);
      if (!nextSet) {
        nextSet = new Set<WebSocket>();
        userPeersMap.set(cleanNext, nextSet);
      }
      nextSet.add(ws);
      peerUserIndexMap.set(ws, cleanNext);
    } else {
      peerUserIndexMap.delete(ws);
    }
  }

  function removePeerFromUserIndex(ws: WebSocket) {
    setPeerUserIndex(ws, "");
  }

  function sendToUserPeers(userId: string | number, payload: string) {
    const uId = String(userId || "").trim();
    if (!uId) return;
    const sockets = userPeersMap.get(uId);
    if (!sockets || sockets.size === 0) return;
    for (const peerWs of sockets) {
      if (peerWs.readyState === WebSocket.OPEN && peerWs.bufferedAmount < 512 * 1024) {
        try { peerWs.send(payload); } catch {}
      }
    }
  }

  function buildLightRoomDetailForBroadcast(detail: any) {
    if (!detail || typeof detail !== "object") return detail;
    const { messages: _omitMessages, ...lightDetail } = detail;
    return lightDetail;
  }

  function setPeerRoomIndex(ws: WebSocket, nextRoomId?: string | null) {
    const cleanNext = String(nextRoomId || "").trim();
    const prev = peerRoomIndexMap.get(ws) || "";
    if (prev === cleanNext) return;
    if (prev) {
      const oldSet = roomPeersMap.get(prev);
      if (oldSet) {
        oldSet.delete(ws);
        if (oldSet.size === 0) roomPeersMap.delete(prev);
      }
    }
    if (cleanNext) {
      let nextSet = roomPeersMap.get(cleanNext);
      if (!nextSet) {
        nextSet = new Set<WebSocket>();
        roomPeersMap.set(cleanNext, nextSet);
      }
      nextSet.add(ws);
      peerRoomIndexMap.set(ws, cleanNext);
    } else {
      peerRoomIndexMap.delete(ws);
    }
  }

  function removePeerFromRoomIndex(ws: WebSocket) {
    setPeerRoomIndex(ws, "");
  }

  function getRoomPeerSockets(roomId: string | number): Set<WebSocket> | undefined {
    const rId = String(roomId || "").trim();
    if (!rId) return undefined;
    return roomPeersMap.get(rId);
  }

  let cloudflareSfuUsageStore: SfuUsageSnapshot | null = null;
  const cloudflareSfu = new CloudflareSfuManager({
    onQuotaExceeded: (status) => {
      console.warn(`[Cloudflare SFU] Monthly egress reached 900GB threshold (${status.estimatedBytes} bytes). Switching rooms to fallback and locking month ${status.monthKey}.`);
      cloudflareSfuUsageStore = cloudflareSfu.getUsageSnapshot();
      broadcastGlobalWs({
        type: "sfu-mode-changed",
        mode: "websocket",
        reason: "quota",
        handoff: true,
        monthKey: status.monthKey,
        modeVersion: Date.now(),
      });
      if (typeof saveLocalBackup === "function") {
        saveLocalBackup();
      }
    },
    onRoomModeChanged: (state) => {
      if (!state?.roomId) return;
      broadcastRoomEvent(state.roomId, {
        type: "sfu-mode-changed",
        roomId: String(state.roomId),
        mode: state.mode,
        modeVersion: state.version,
        reason: state.reason,
        handoff: true,
        publishers: state.mode === "cloudflare" ? cloudflareSfu.getRoomPublishers(state.roomId) : [],
      });
    },
    onUsageDirty: (snapshot) => {
      cloudflareSfuUsageStore = snapshot;
      if (typeof scheduleLocalBackup === "function") {
        scheduleLocalBackup(2500);
      }
    },
    onTrackUnpublished: (roomId, userId, trackName) => {
      broadcastRoomEvent(roomId, {
        type: "sfu-track-unpublished",
        roomId: String(roomId),
        userId: String(userId),
        trackName: String(trackName),
      });
    },
  });
  cloudflareSfu.startTimers();

  const serverBootTime = Date.now();
  const pendingSeatDisconnectTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const DISCONNECT_SEAT_GRACE_MS = 3 * 60 * 1000;
  const STALE_SEAT_GRACE_MS = 3 * 60 * 1000;
  let cloudHydratedOnce = false;

  interface GameRoundBetRecord {
    betId: string;
    type: 'fruit-bet' | 'bear-bet' | 'fruit-grid-bet';
    userId: string;
    userName: string;
    userAvatar?: string;
    slotId?: string;
    betType?: string;
    amount: number;
    epoch: number;
    ts: number;
  }

  const gameRoundBetsStore: Record<'fruit-bet' | 'bear-bet' | 'fruit-grid-bet', Map<number, GameRoundBetRecord[]>> = {
    'fruit-bet': new Map(),
    'bear-bet': new Map(),
    'fruit-grid-bet': new Map(),
  };

  interface FruitGridDailyStat {
    userId: string;
    userName: string;
    userAvatar?: string;
    totalWin: number;
    totalBet: number;
    roundsPlayed: number;
    updatedAt: number;
  }

  let fruitGridDailyStatsStore: Record<string, Record<string, FruitGridDailyStat>> = {};
  let gameDailyStatsStore: Record<string, Record<string, Record<string, FruitGridDailyStat>>> = {};

  function getServerDateKey(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getServerWeekKey(): string {
    const now = new Date();
    const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  }

  function getServerMonthKey(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }

  function getPrevServerDateKey(): string {
    const now = new Date();
    now.setDate(now.getDate() - 1);
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatLeaderboardMap(dayMap: Record<string, FruitGridDailyStat>): FruitGridDailyStat[] {
    const regUserMap = getRegisteredUserByIdMap();
    return Object.values(dayMap)
      .filter((entry) => entry && entry.userId && entry.totalWin > 0)
      .map((entry) => {
        const regUser = regUserMap.get(String(entry.userId));
        let peerAvatar: string | undefined;
        let peerName: string | undefined;
        const userSockets = userPeersMap.get(String(entry.userId));
        if (userSockets) {
          for (const peerWs of userSockets) {
            const p = activePeers.get(peerWs);
            if (p) {
              if (p.userAvatar) peerAvatar = p.userAvatar;
              if (p.userName) peerName = p.userName;
              break;
            }
          }
        }
        return {
          ...entry,
          userName: String(peerName || regUser?.name || entry.userName || 'لاعب').trim() || 'لاعب',
          userAvatar: String(peerAvatar || regUser?.avatar || entry.userAvatar || '').trim() || undefined,
        };
      })
      .sort((a, b) => {
        if (b.totalWin !== a.totalWin) return b.totalWin - a.totalWin;
        if (b.totalBet !== a.totalBet) return b.totalBet - a.totalBet;
        return a.updatedAt - b.updatedAt;
      });
  }

  function getFruitGridLeaderboard(dateKey: string): FruitGridDailyStat[] {
    const dayMap = fruitGridDailyStatsStore[dateKey] || {};
    return formatLeaderboardMap(dayMap);
  }

  function getGameLeaderboard(gameKey: string, dateKey: string): FruitGridDailyStat[] {
    if (gameKey === 'fruit-grid') {
      return getFruitGridLeaderboard(dateKey);
    }
    const dayMap = gameDailyStatsStore[gameKey]?.[dateKey] || {};
    return formatLeaderboardMap(dayMap);
  }

  function recordGameRoundBet(raw: any, sender?: PeerConnection): GameRoundBetRecord | null {
    const gameType =
      raw?.type === 'fruit-bet'
        ? 'fruit-bet'
        : raw?.type === 'bear-bet'
        ? 'bear-bet'
        : raw?.type === 'fruit-grid-bet'
        ? 'fruit-grid-bet'
        : null;
    if (!gameType) return null;
    const epoch = Number(raw?.epoch);
    const amount = Number(raw?.amount);
    const userId = String(raw?.userId || sender?.userId || '').trim();
    if (!Number.isFinite(epoch) || !Number.isFinite(amount) || amount <= 0 || !userId) return null;

    const betId = String(
      raw?.betId || `${userId}-${epoch}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    );
    const store = gameRoundBetsStore[gameType];
    const existingList = store.get(epoch) || [];
    if (existingList.some((b) => b.betId === betId)) {
      return existingList.find((b) => b.betId === betId) || null;
    }

    const regUser = findRegisteredUserById(userId);
    let peerAvatar: string | undefined;
    let peerName: string | undefined;
    const userSockets = userPeersMap.get(userId);
    if (userSockets) {
      for (const peerWs of userSockets) {
        const p = activePeers.get(peerWs);
        if (p) {
          if (p.userAvatar) peerAvatar = p.userAvatar;
          if (p.userName) peerName = p.userName;
          break;
        }
      }
    }

    const resolvedAvatar =
      String(raw?.userAvatar || sender?.userAvatar || peerAvatar || regUser?.avatar || '').trim() || undefined;
    const resolvedName =
      String(raw?.userName || sender?.userName || peerName || regUser?.name || 'لاعب').trim() || 'لاعب';

    const record: GameRoundBetRecord = {
      betId,
      type: gameType,
      userId,
      userName: resolvedName,
      userAvatar: resolvedAvatar,
      slotId: raw?.slotId ? String(raw.slotId) : undefined,
      betType: raw?.betType ? String(raw.betType) : undefined,
      amount,
      epoch,
      ts: Date.now(),
    };

    existingList.push(record);
    store.set(epoch, existingList);

    // Keep only recent epochs
    for (const storedEpoch of store.keys()) {
      if (storedEpoch < epoch - 4) {
        store.delete(storedEpoch);
      }
    }

    return record;
  }

  interface HttpPresenceEntry {
    id: number | string;
    name: string;
    avatar: string;
    level: number;
    country: string;
    role?: string;
    staffBadgeId?: string | null;
    equippedFrameId?: string | null;
    equippedEntranceId?: string | null;
    lastSeen: number;
  }
  const httpRoomPresence = new Map<string, Map<string, HttpPresenceEntry>>();
  const recentRoomEntranceBroadcastAt = new Map<string, number>();
  const recentRoomJoinBannerAt = new Map<string, number>();
  const HTTP_PRESENCE_TTL_MS = 45000;
  const ROOM_SESSION_RECOVERY_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours recovery window after temporary disconnect

  interface UserRoomSession {
    userId: string;
    roomId: number;
    sessionId: string;
    state: 'active' | 'disconnected';
    role: 'owner' | 'admin' | 'member';
    joinedAt: number;
    lastSeenAt: number;
    disconnectedAt?: number;
    expiresAt: number;
    roomName?: string;
    roomImage?: string;
    lastSeatNum?: number | null;
    isMinimized?: boolean;
  }

  let userRoomSessionsStore: Record<string, UserRoomSession> = {};

  function resolveUserRoomRole(roomMeta: any, userId: string | number): 'owner' | 'admin' | 'member' {
    const uIdStr = String(userId || '').trim();
    if (!roomMeta || !uIdStr) return 'member';
    if (String(roomMeta.ownerId) === uIdStr) return 'owner';
    if (Array.isArray(roomMeta.adminIds) && roomMeta.adminIds.some((id: any) => String(id) === uIdStr)) {
      return 'admin';
    }
    return 'member';
  }

  function findUserSeatNumInDetail(detail: any, userId: string | number): number | null {
    if (!detail || !detail.seatOccupants) return null;
    const uIdStr = String(userId || '').trim();
    if (!uIdStr || uIdStr === '0') return null;
    for (const [seatKey, occ] of Object.entries(detail.seatOccupants)) {
      if (occ && String((occ as any).id) === uIdStr) {
        const sNum = Number(seatKey);
        return Number.isFinite(sNum) ? sNum : null;
      }
    }
    return null;
  }

  function upsertUserRoomSession(
    userId: string | number,
    roomId: string | number,
    opts?: {
      isReconnect?: boolean;
      isHeartbeat?: boolean;
      sessionId?: string;
      roomMeta?: any;
      isMinimized?: boolean;
    }
  ): UserRoomSession | null {
    const uIdStr = String(userId || '').trim();
    const rIdNum = Number(roomId);
    if (!uIdStr || uIdStr === '0' || !Number.isFinite(rIdNum) || rIdNum <= 0) return null;
    const now = Date.now();
    const roomMeta =
      opts?.roomMeta || (Array.isArray(roomsStore) ? roomsStore.find((r: any) => Number(r.id) === rIdNum) : undefined);
    const detail = typeof roomDetailsStore !== 'undefined' ? roomDetailsStore[rIdNum] : undefined;
    const seatNum = findUserSeatNumInDetail(detail, uIdStr);
    const existing = userRoomSessionsStore[uIdStr];
    const isSameRoom = Boolean(existing && Number(existing.roomId) === rIdNum);

    // On heartbeat, do not resurrect a session that was explicitly cleared
    if (opts?.isHeartbeat && !isSameRoom) {
      return null;
    }

    const sessionId =
      isSameRoom && existing?.sessionId && (opts?.isReconnect || opts?.isHeartbeat || !opts?.sessionId)
        ? existing.sessionId
        : opts?.sessionId && isSameRoom
          ? opts.sessionId
          : crypto.randomBytes(16).toString('hex');

    const next: UserRoomSession = {
      userId: uIdStr,
      roomId: rIdNum,
      sessionId,
      state: 'active',
      role: resolveUserRoomRole(roomMeta, uIdStr),
      joinedAt: isSameRoom && existing?.joinedAt ? existing.joinedAt : now,
      lastSeenAt: now,
      expiresAt: now + ROOM_SESSION_RECOVERY_TTL_MS,
      roomName: roomMeta?.name || (isSameRoom ? existing?.roomName : undefined),
      roomImage: roomMeta?.image || (isSameRoom ? existing?.roomImage : undefined),
      lastSeatNum: seatNum !== null ? seatNum : isSameRoom ? (existing?.lastSeatNum ?? null) : null,
      isMinimized:
        typeof opts?.isMinimized === 'boolean'
          ? opts.isMinimized
          : isSameRoom
            ? Boolean(existing?.isMinimized)
            : false,
    };
    userRoomSessionsStore[uIdStr] = next;
    if (!opts?.isHeartbeat) {
      scheduleLocalBackup(1500);
    }
    return next;
  }

  function markUserRoomSessionDisconnected(
    userId: string | number,
    roomId?: string | number,
    opts?: { sessionId?: string; isMinimized?: boolean }
  ): boolean {
    const uIdStr = String(userId || '').trim();
    if (!uIdStr || uIdStr === '0') return false;
    const existing = userRoomSessionsStore[uIdStr];
    if (!existing) return false;
    if (roomId !== undefined && roomId !== null && String(roomId).trim() !== '' && Number(existing.roomId) !== Number(roomId)) {
      return false;
    }
    // Ignore stale unload beacons belonging to a superseded session
    if (opts?.sessionId && existing.sessionId && opts.sessionId !== existing.sessionId) {
      return false;
    }
    const now = Date.now();
    const detail = typeof roomDetailsStore !== 'undefined' ? roomDetailsStore[Number(existing.roomId)] : undefined;
    const seatNum = findUserSeatNumInDetail(detail, uIdStr);
    existing.state = 'disconnected';
    existing.disconnectedAt = now;
    existing.expiresAt = now + ROOM_SESSION_RECOVERY_TTL_MS;
    if (seatNum !== null) existing.lastSeatNum = seatNum;
    if (typeof opts?.isMinimized === 'boolean') existing.isMinimized = opts.isMinimized;
    scheduleLocalBackup(1500);
    return true;
  }

  function clearUserRoomSession(
    userId: string | number,
    roomId?: string | number,
    sessionId?: string
  ): boolean {
    const uIdStr = String(userId || '').trim();
    if (!uIdStr || uIdStr === '0') return false;
    const existing = userRoomSessionsStore[uIdStr];
    if (!existing) return false;
    if (roomId !== undefined && roomId !== null && String(roomId).trim() !== '' && Number(existing.roomId) !== Number(roomId)) {
      return false;
    }
    if (sessionId && existing.sessionId && sessionId !== existing.sessionId) {
      return false;
    }
    delete userRoomSessionsStore[uIdStr];
    scheduleLocalBackup(1500);
    return true;
  }

  function pruneSessionsForDeletedRooms(): void {
    const now = Date.now();
    const validRoomIds = new Set<number>(
      Array.isArray(roomsStore) ? roomsStore.map((r: any) => Number(r?.id)).filter((n: number) => Number.isFinite(n) && n > 0) : []
    );
    let dirty = false;
    for (const [uId, sess] of Object.entries(userRoomSessionsStore)) {
      if (!sess || !sess.roomId || !validRoomIds.has(Number(sess.roomId)) || now >= Number(sess.expiresAt || 0)) {
        delete userRoomSessionsStore[uId];
        dirty = true;
      }
    }
    if (dirty) scheduleLocalBackup(1500);
  }

  function getRecoverableUserRoomSession(userId: string | number): {
    canRecover: boolean;
    reason?: string;
    session?: UserRoomSession;
    room?: any;
    ownedRoom?: any;
    detail?: any;
    participants?: any[];
    seatNum?: number | null;
    isOwner?: boolean;
    isAdmin?: boolean;
  } {
    const uIdStr = String(userId || '').trim();
    if (!uIdStr || uIdStr === '0') {
      return { canRecover: false, reason: 'invalid_user' };
    }
    const rawOwned = Array.isArray(roomsStore)
      ? roomsStore.find((r: any) => r && String(r.ownerId) === uIdStr)
      : undefined;
    const ownedRoom = rawOwned ? sanitizeRoomForPublic(rawOwned, uIdStr) : null;

    const sess = userRoomSessionsStore[uIdStr];
    if (!sess || !sess.roomId) {
      return { canRecover: false, reason: 'no_session', ownedRoom };
    }
    const now = Date.now();
    if (now >= Number(sess.expiresAt || 0)) {
      delete userRoomSessionsStore[uIdStr];
      scheduleLocalBackup(1500);
      return { canRecover: false, reason: 'expired', ownedRoom };
    }
    const rIdNum = Number(sess.roomId);
    const roomMeta = Array.isArray(roomsStore) ? roomsStore.find((r: any) => Number(r.id) === rIdNum) : undefined;
    if (!roomMeta) {
      delete userRoomSessionsStore[uIdStr];
      scheduleLocalBackup(1500);
      return { canRecover: false, reason: 'room_deleted', ownedRoom };
    }
    const isAdminLocked =
      Array.isArray(lockedRoomIdsStore) &&
      lockedRoomIdsStore.some((id: any) => String(id) === String(rIdNum)) &&
      Number(uIdStr) !== 52464;
    if (isAdminLocked) {
      delete userRoomSessionsStore[uIdStr];
      scheduleLocalBackup(1500);
      return { canRecover: false, reason: 'room_locked', ownedRoom };
    }
    const isMod = isRoomModerator(roomMeta, uIdStr);
    const detail = typeof roomDetailsStore !== 'undefined' ? roomDetailsStore[rIdNum] : undefined;
    if (Array.isArray(detail?.bannedUserIds) && detail.bannedUserIds.some((id: any) => String(id) === uIdStr) && !isMod) {
      delete userRoomSessionsStore[uIdStr];
      scheduleLocalBackup(1500);
      return { canRecover: false, reason: 'banned', ownedRoom };
    }
    const kickUntil = detail?.kickedUsers?.[uIdStr];
    if (kickUntil && now < kickUntil && !isMod) {
      delete userRoomSessionsStore[uIdStr];
      scheduleLocalBackup(1500);
      return { canRecover: false, reason: 'kicked', ownedRoom };
    }

    const role = resolveUserRoomRole(roomMeta, uIdStr);
    sess.role = role;
    sess.roomName = roomMeta.name;
    sess.roomImage = roomMeta.image;
    const seatNum = findUserSeatNumInDetail(detail, uIdStr);

    return {
      canRecover: true,
      session: { ...sess },
      room: sanitizeRoomForPublic(roomMeta, uIdStr),
      ownedRoom,
      detail,
      participants: getRoomParticipants(String(rIdNum)),
      seatNum,
      isOwner: role === 'owner',
      isAdmin: role === 'admin' || role === 'owner',
    };
  }

  function clearPendingDisconnectTimer(roomId: string | number, userId: string | number) {
    const key = `${String(roomId)}:${String(userId)}`;
    const existing = pendingSeatDisconnectTimers.get(key);
    if (existing) {
      clearTimeout(existing);
      pendingSeatDisconnectTimers.delete(key);
    }
  }

  function isUserActiveInRoom(roomIdStr: string, userIdStr: string): boolean {
    const roomSockets = getRoomPeerSockets(roomIdStr);
    if (roomSockets) {
      for (const peerWs of roomSockets) {
        if (peerWs.readyState !== WebSocket.OPEN) continue;
        const peer = activePeers.get(peerWs);
        if (peer && String(peer.userId) === userIdStr) {
          return true;
        }
      }
    }
    const httpMap = httpRoomPresence.get(roomIdStr);
    const entry = httpMap?.get(userIdStr);
    if (entry && Date.now() - entry.lastSeen <= HTTP_PRESENCE_TTL_MS) {
      return true;
    }
    return false;
  }

  function pruneOrphanSeatCharms(detail: any, maxSeatsLimit?: number): boolean {
    if (!detail || !detail.seatCharms || typeof detail.seatCharms !== 'object') return false;
    const occMap = detail.seatOccupants && typeof detail.seatOccupants === 'object' ? detail.seatOccupants : {};
    let changed = false;
    for (const key of Object.keys(detail.seatCharms)) {
      const seatNum = Number(key);
      const occ = occMap[seatNum];
      const val = Number(detail.seatCharms[key]);
      const outOfBounds = typeof maxSeatsLimit === 'number' && maxSeatsLimit > 0 && (seatNum < 1 || seatNum > maxSeatsLimit);
      if (isNaN(seatNum) || !occ || !occ.id || !Number.isFinite(val) || val <= 0 || outOfBounds) {
        delete detail.seatCharms[key];
        changed = true;
      }
    }
    return changed;
  }

  function isUserSeatedInRoom(detail: any, userId: any): boolean {
    if (!detail || !detail.seatOccupants || userId === undefined || userId === null || userId === '') {
      return false;
    }
    const uIdStr = String(userId).trim();
    if (!uIdStr || uIdStr === '0') return false;
    return Object.values(detail.seatOccupants).some(
      (occ: any) => occ && String(occ.id) === uIdStr
    );
  }

  type RoomMusicRelayEntry = {
    streamToken: string;
    trackId: string;
    roomId: string;
    ownerId: string;
    mimeType: string;
    totalSize: number;
    receivedBytes: number;
    chunks: Buffer[];
    buffer: Buffer | null;
    isComplete: boolean;
    aborted: boolean;
    canStreamLiveBeforeComplete: boolean;
    waiters: Set<() => void>;
    updatedAt: number;
  };

  const roomMusicRelayBuffers = new Map<string, RoomMusicRelayEntry>();

  function wakeRelayWaiters(entry: RoomMusicRelayEntry) {
    if (!entry || entry.waiters.size === 0) return;
    const list = Array.from(entry.waiters);
    entry.waiters.clear();
    for (const wake of list) {
      try { wake(); } catch {}
    }
  }

  function clearRoomMusicRelayBuffer(roomId: string | number) {
    const rIdStr = String(roomId || "").trim();
    if (!rIdStr) return;
    const existing = roomMusicRelayBuffers.get(rIdStr);
    if (existing) {
      existing.aborted = true;
      existing.chunks = [];
      existing.buffer = null;
      wakeRelayWaiters(existing);
      roomMusicRelayBuffers.delete(rIdStr);
    }
  }

  function sanitizeRoomDetailsForPersistence(detailsObj: Record<number, any>) {
    const out: Record<number, any> = {};
    if (!detailsObj || typeof detailsObj !== "object") return out;
    for (const [k, d] of Object.entries(detailsObj)) {
      if (!d || typeof d !== "object") continue;
      out[Number(k)] = {
        ...d,
        musicState: null,
        musicPlaylist: [],
      };
    }
    return out;
  }

  const pendingMusicExitTimers = new Map<string, ReturnType<typeof setTimeout>>();

  function cancelPendingMusicExitCleanup(roomId: string | number, userId?: string | number) {
    const rIdStr = String(roomId || "").trim();
    if (!rIdStr) return;
    const emptyKey = `${rIdStr}:__empty__`;
    const emptyTimer = pendingMusicExitTimers.get(emptyKey);
    if (emptyTimer) {
      clearTimeout(emptyTimer);
      pendingMusicExitTimers.delete(emptyKey);
    }
    if (userId !== undefined && userId !== null && String(userId).trim()) {
      const userKey = `${rIdStr}:${String(userId).trim()}`;
      const userTimer = pendingMusicExitTimers.get(userKey);
      if (userTimer) {
        clearTimeout(userTimer);
        pendingMusicExitTimers.delete(userKey);
      }
    }
  }

  function cleanupRoomMusicOnUserExit(roomId: string | number, userId: string | number) {
    const rIdNum = Number(roomId);
    const rIdStr = String(roomId || "").trim();
    const uIdStr = String(userId || "").trim();
    if (!rIdStr || isNaN(rIdNum) || typeof roomDetailsStore === "undefined") return;
    const detail = roomDetailsStore[rIdNum];
    if (!detail) return;
    if (!detail.musicState && (!Array.isArray(detail.musicPlaylist) || detail.musicPlaylist.length === 0)) {
      return;
    }

    const isRoomEmpty = (getOnlineRoomCounts()[rIdStr] || 0) === 0;
    const timerKey = isRoomEmpty ? `${rIdStr}:__empty__` : `${rIdStr}:${uIdStr}`;
    if (!timerKey || pendingMusicExitTimers.has(timerKey)) return;

    // 20-second grace period so brief mobile WS drops / tab switches never kill live music
    const timer = setTimeout(() => {
      pendingMusicExitTimers.delete(timerKey);
      const liveDetail = roomDetailsStore[rIdNum];
      if (!liveDetail) return;

      const stillEmpty = (getOnlineRoomCounts()[rIdStr] || 0) === 0;
      const now = Date.now();
      let changed = false;

      if (stillEmpty) {
        if (liveDetail.musicState || (Array.isArray(liveDetail.musicPlaylist) && liveDetail.musicPlaylist.length > 0)) {
          liveDetail.musicState = null;
          liveDetail.musicPlaylist = [];
          changed = true;
        }
        clearRoomMusicRelayBuffer(rIdStr);
      } else if (uIdStr) {
        // Check if this user reconnected to the room during the grace window
        let userStillPresent = false;
        for (const peer of activePeers.values()) {
          if (String(peer.roomId) === rIdStr && String(peer.userId) === uIdStr) {
            userStillPresent = true;
            break;
          }
        }
        if (userStillPresent) return;

        if (Array.isArray(liveDetail.musicPlaylist) && liveDetail.musicPlaylist.length > 0) {
          const beforeLen = liveDetail.musicPlaylist.length;
          liveDetail.musicPlaylist = liveDetail.musicPlaylist.filter(
            (t: any) => String(t?.addedById || "") !== uIdStr
          );
          if (liveDetail.musicPlaylist.length !== beforeLen) {
            changed = true;
          }
        }
        if (liveDetail.musicState && String(liveDetail.musicState.addedById || "") === uIdStr) {
          liveDetail.musicState = null;
          clearRoomMusicRelayBuffer(rIdStr);
          changed = true;
        } else {
          const activeBuf = roomMusicRelayBuffers.get(rIdStr);
          if (activeBuf && String(activeBuf.ownerId || "") === uIdStr) {
            clearRoomMusicRelayBuffer(rIdStr);
          }
        }
      }

      if (changed) {
        (liveDetail as any).updatedAt = now;
        broadcastRoomEvent(rIdStr, {
          type: "room-music-updated",
          roomId: rIdStr,
          musicState: liveDetail.musicState || null,
          musicPlaylist: Array.isArray(liveDetail.musicPlaylist) ? liveDetail.musicPlaylist : [],
          serverNow: now
        });
      }
    }, 20_000);
    pendingMusicExitTimers.set(timerKey, timer);
  }

  function stopMusicIfPlayerNotSeated(roomId: string | number, detail: any): boolean {
    if (!detail || !detail.musicState) return false;
    const playerId = String(detail.musicState.addedById || '').trim();
    if (!playerId) return false;
    const roomMeta = roomsStore.find((r: any) => String(r.id) === String(roomId));
    if (isRoomModerator(roomMeta, playerId)) return false;
    if (isUserSeatedInRoom(detail, playerId)) return false;
    const now = Date.now();
    detail.musicState = null;
    clearRoomMusicRelayBuffer(roomId);
    if (Array.isArray(detail.musicPlaylist)) {
      detail.musicPlaylist = detail.musicPlaylist.filter(
        (t: any) => String(t?.addedById || '') !== playerId
      );
    }
    (detail as any).updatedAt = now;
    broadcastRoomEvent(roomId, {
      type: "room-music-updated",
      roomId: String(roomId),
      musicState: null,
      musicPlaylist: Array.isArray(detail.musicPlaylist) ? detail.musicPlaylist : [],
      serverNow: now
    });
    return true;
  }

  function bumpRoomSeatSeq(detail: any): number {
    const next = (Number(detail?.seatSeq) || 0) + 1;
    if (detail) {
      detail.seatSeq = next;
    }
    return next;
  }

  function broadcastSeatStateUpdated(
    roomId: string | number,
    detail: any,
    meta?: { action?: string; userId?: string | number | null; seatNum?: number | null }
  ) {
    if (!detail) return;
    const seq = Number(detail.seatSeq) || 0;
    broadcastRoomEvent(roomId, {
      type: "seat-state-updated",
      roomId: String(roomId),
      seq,
      seatOccupants: detail.seatOccupants || {},
      lockedSeats: Array.isArray(detail.lockedSeats) ? detail.lockedSeats : [],
      seatCharms: detail.seatCharms || {},
      serverNow: Date.now(),
      ...(meta || {})
    });
  }

  function markUserSeatConnectionState(
    roomId: string | number,
    userId: string | number,
    state: 'online' | 'offline_reserved'
  ): boolean {
    const rIdNum = Number(roomId);
    const uIdStr = String(userId || '').trim();
    if (isNaN(rIdNum) || !uIdStr) return false;
    const detail = typeof roomDetailsStore !== 'undefined' ? roomDetailsStore[rIdNum] : undefined;
    if (!detail || !detail.seatOccupants) return false;

    const now = Date.now();
    let changed = false;
    for (const occ of Object.values(detail.seatOccupants) as any[]) {
      if (!occ || String(occ.id) !== uIdStr) continue;
      if (state === 'offline_reserved') {
        if (occ.connectionState !== 'offline_reserved' || !occ.reservedUntil) {
          occ.connectionState = 'offline_reserved';
          occ.disconnectedAt = occ.disconnectedAt || now;
          occ.reservedUntil = now + DISCONNECT_SEAT_GRACE_MS;
          changed = true;
        }
      } else {
        if (occ.connectionState === 'offline_reserved' || occ.disconnectedAt || occ.reservedUntil) {
          occ.connectionState = 'online';
          delete occ.disconnectedAt;
          delete occ.reservedUntil;
          changed = true;
        }
      }
    }
    if (changed) {
      bumpRoomSeatSeq(detail);
      (detail as any).updatedAt = now;
      broadcastSeatStateUpdated(rIdNum, detail, {
        action: state === 'offline_reserved' ? 'reserve' : 'restore',
        userId: uIdStr
      });
    }
    return changed;
  }

  function applySeatMutation(params: {
    roomId: number;
    seatNum: number | null;
    user?: any | null;
    vacateUserId?: string | number | null;
    actorUserId?: string | number | null;
    callerDisplayUser?: any | null;
  }): {
    ok: boolean;
    status: number;
    error?: string;
    detail?: any;
    seq?: number;
    kickedTargetId?: string | null;
  } {
    const { roomId, seatNum, user, vacateUserId, actorUserId } = params;
    const targetSeat = seatNum !== null && seatNum !== undefined && !isNaN(Number(seatNum)) ? Number(seatNum) : null;
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
    const maxSeats = Number(roomMeta?.maxSeats || 0) || undefined;
    const detail = ensureRoomDetail(roomId, roomMeta);
    const occupants = detail.seatOccupants;
    if (!detail.seatCharms || typeof detail.seatCharms !== 'object') detail.seatCharms = {};
    const locked = detail.lockedSeats || [];
    let kickedTargetId: string | null = null;

    if (targetSeat !== null && maxSeats && (targetSeat < 1 || targetSeat > maxSeats)) {
      return { ok: false, status: 400, error: "رقم المقعد غير صالح لهذه الغرفة", detail };
    }

    if (!user) {
      let removedUserId: string | null = vacateUserId !== undefined && vacateUserId !== null && vacateUserId !== '' ? String(vacateUserId) : null;
      if (!removedUserId && targetSeat !== null && occupants[targetSeat]?.id) {
        removedUserId = String(occupants[targetSeat].id);
      }
      if (removedUserId && actorUserId !== undefined && actorUserId !== null && actorUserId !== '' && String(actorUserId) !== removedUserId) {
        if (!isRoomModerator(roomMeta, actorUserId)) {
          return { ok: false, status: 403, error: "صلاحيات الإدارة مطلوبة لإنزال عضو آخر" };
        }
        const actorEntry = registeredUsersStore.find((u: any) => u?.user && String(u.user.id) === String(actorUserId));
        const targetEntry = registeredUsersStore.find((u: any) => u?.user && String(u.user.id) === String(removedUserId));
        const isTargetRoomOwner = Number(roomMeta?.ownerId) === Number(removedUserId);
        if (Number(actorUserId) !== OWNER_USER_ID && (isTargetRoomOwner || !canCallerActOnTarget(actorEntry?.user || { id: Number(actorUserId) }, targetEntry?.user || { id: Number(removedUserId) }))) {
          return { ok: false, status: 403, error: "لا يمكنك إنزال المالك أو مشرف أعلى أو مساوٍ لك في الرتبة" };
        }
        kickedTargetId = removedUserId;
      }
      if (removedUserId) {
        clearPendingDisconnectTimer(roomId, removedUserId);
      }
      if (targetSeat !== null) {
        delete occupants[targetSeat];
        delete detail.seatCharms[targetSeat];
      }
      if (vacateUserId !== undefined && vacateUserId !== null && vacateUserId !== '') {
        Object.keys(occupants).forEach((k) => {
          const num = Number(k);
          if (occupants[num] && String(occupants[num].id) === String(vacateUserId)) {
            delete occupants[num];
            delete detail.seatCharms![num];
          }
        });
      }
      if (removedUserId && Array.isArray(detail.mutedUserIds)) {
        detail.mutedUserIds = detail.mutedUserIds.filter((id: string) => id !== removedUserId);
      }
      if (removedUserId) {
        void cloudflareSfu.revokeUserPublishInRoom(roomId, removedUserId);
      }
    } else if (targetSeat !== null) {
      if (!user.id || String(user.id).trim() === '' || Number(user.id) <= 0) {
        return { ok: false, status: 400, error: "بيانات العضو غير صالحة", detail };
      }
      const canBypassLock = isRoomModerator(roomMeta, actorUserId || user.id);
      if (locked.includes(targetSeat) && !canBypassLock) {
        return { ok: false, status: 403, error: "Seat is locked", detail };
      }
      const existingOcc = occupants[targetSeat];
      if (existingOcc && String(existingOcc.id) !== String(user.id)) {
        return { ok: false, status: 409, error: "Seat already occupied", detail };
      }

      clearPendingDisconnectTimer(roomId, user.id);
      touchHttpRoomPresence(roomId, user);

      const wasAlreadySameSeat = Boolean(existingOcc && String(existingOcc.id) === String(user.id));
      Object.keys(occupants).forEach((k) => {
        const num = Number(k);
        if (occupants[num] && String(occupants[num].id) === String(user.id)) {
          delete occupants[num];
          if (num !== targetSeat) {
            delete detail.seatCharms![num];
          }
        }
      });
      if (!wasAlreadySameSeat) {
        delete detail.seatCharms[targetSeat];
      }
      const sanitizedUser = JSON.parse(JSON.stringify(user));
      delete sanitizedUser.disconnectedAt;
      delete sanitizedUser.reservedUntil;
      occupants[targetSeat] = {
        ...sanitizedUser,
        seatedAt: Date.now(),
        connectionState: 'online'
      };
      if (Array.isArray(detail.micRequests)) {
        detail.micRequests = detail.micRequests.filter((r: any) => String(r.userId) !== String(user.id));
      }
    } else {
      return { ok: false, status: 400, error: "رقم المقعد مطلوب", detail };
    }

    pruneOrphanSeatCharms(detail, maxSeats);
    stopMusicIfPlayerNotSeated(roomId, detail);
    const seq = bumpRoomSeatSeq(detail);
    (detail as any).updatedAt = Date.now();

    invalidateRoomAudioAcl(roomId);
    // Broadcast compact seat state immediately BEFORE scheduling disk persistence
    if (kickedTargetId) {
      broadcastRoomEvent(roomId, {
        type: "seat-kicked",
        roomId: String(roomId),
        userId: kickedTargetId,
        seatNum: targetSeat
      });
    }
    broadcastSeatStateUpdated(roomId, detail, {
      action: user ? 'occupy' : 'leave',
      userId: user ? user.id : (kickedTargetId || vacateUserId || null),
      seatNum: targetSeat
    });
    broadcastRoomEvent(roomId, { type: "room-details-updated", roomId: String(roomId), seq, serverNow: Date.now(), detail: buildLightRoomDetailForBroadcast(detail) });
    broadcastRoomParticipants(roomId);
    broadcastRoomCountsToAll();
    scheduleLocalBackup(1200);

    return { ok: true, status: 200, detail, seq, kickedTargetId };
  }

  function vacateUserSeatsInRoom(roomId: string | number, userId: string | number): boolean {
    const rIdNum = Number(roomId);
    const uIdStr = String(userId);
    if (isNaN(rIdNum) || !uIdStr) return false;
    const detail = typeof roomDetailsStore !== 'undefined' ? roomDetailsStore[rIdNum] : undefined;
    if (!detail || !detail.seatOccupants) return false;

    let changed = false;
    for (const [seatKey, occ] of Object.entries(detail.seatOccupants)) {
      if (occ && String(occ.id) === uIdStr) {
        const sNum = Number(seatKey);
        delete detail.seatOccupants[sNum];
        if (detail.seatCharms && Object.prototype.hasOwnProperty.call(detail.seatCharms, sNum)) {
          delete detail.seatCharms[sNum];
        }
        changed = true;
      }
    }
    if (pruneOrphanSeatCharms(detail)) {
      changed = true;
    }
    if (Array.isArray(detail.mutedUserIds) && detail.mutedUserIds.includes(uIdStr)) {
      detail.mutedUserIds = detail.mutedUserIds.filter((id: string) => id !== uIdStr);
      changed = true;
    }
    if (Array.isArray(detail.micRequests) && detail.micRequests.some((r: any) => String(r.userId) === uIdStr)) {
      detail.micRequests = detail.micRequests.filter((r: any) => String(r.userId) !== uIdStr);
      changed = true;
    }
    if (stopMusicIfPlayerNotSeated(rIdNum, detail)) {
      changed = true;
    }
    if (changed) {
      bumpRoomSeatSeq(detail);
      (detail as any).updatedAt = Date.now();
      invalidateRoomAudioAcl(rIdNum);
      scheduleLocalBackup(1200);
      void cloudflareSfu.revokeUserPublishInRoom(rIdNum, uIdStr);
    }
    return changed;
  }

  function pruneStaleHttpPresence(roomIdStr?: string) {
    const now = Date.now();
    if (roomIdStr) {
      const roomMap = httpRoomPresence.get(roomIdStr);
      if (!roomMap) return;
      for (const [uId, entry] of roomMap.entries()) {
        if (now - entry.lastSeen > HTTP_PRESENCE_TTL_MS) {
          roomMap.delete(uId);
        }
      }
      if (roomMap.size === 0) httpRoomPresence.delete(roomIdStr);
      return;
    }
    for (const [rId, roomMap] of httpRoomPresence.entries()) {
      for (const [uId, entry] of roomMap.entries()) {
        if (now - entry.lastSeen > HTTP_PRESENCE_TTL_MS) {
          roomMap.delete(uId);
        }
      }
      if (roomMap.size === 0) httpRoomPresence.delete(rId);
    }
  }

  function touchHttpRoomPresence(roomId: string | number, userObj: any): boolean {
    if (!roomId || !userObj || !userObj.id || Number(userObj.id) <= 0) return false;
    const rId = String(roomId);
    const uId = String(userObj.id);
    clearPendingDisconnectTimer(rId, uId);
    markUserSeatConnectionState(rId, uId, 'online');
    // Remove user from any other room presence & seats first (1 user = 1 active room)
    for (const [otherRoomId, roomMap] of httpRoomPresence.entries()) {
      if (otherRoomId !== rId && roomMap.has(uId)) {
        roomMap.delete(uId);
        recentRoomEntranceBroadcastAt.delete(`${otherRoomId}:${uId}`);
        recentRoomJoinBannerAt.delete(`${otherRoomId}:${uId}`);
        if (roomMap.size === 0) httpRoomPresence.delete(otherRoomId);
        const vacated = vacateUserSeatsInRoom(otherRoomId, uId);
        if (vacated && typeof roomDetailsStore !== 'undefined' && roomDetailsStore[Number(otherRoomId)]) {
          const otherDetail = roomDetailsStore[Number(otherRoomId)];
          broadcastSeatStateUpdated(otherRoomId, otherDetail, { action: 'leave', userId: uId });
          broadcastRoomEvent(otherRoomId, {
            type: "room-details-updated",
            roomId: otherRoomId,
            seq: Number(otherDetail.seatSeq) || 0,
            serverNow: Date.now(),
            detail: buildLightRoomDetailForBroadcast(otherDetail)
          });
        }
        broadcastRoomParticipants(otherRoomId);
      }
    }
    let roomMap = httpRoomPresence.get(rId);
    if (!roomMap) {
      roomMap = new Map<string, HttpPresenceEntry>();
      httpRoomPresence.set(rId, roomMap);
    }
    const wasAbsent = !roomMap.has(uId);
    const regUserForPresence = findRegisteredUserById(uId);
    const resolvedFrame = userObj.equippedFrameId !== undefined
      ? userObj.equippedFrameId
      : (regUserForPresence?.equippedFrameId ?? null);
    const resolvedEntrance = userObj.equippedEntranceId !== undefined
      ? userObj.equippedEntranceId
      : (regUserForPresence?.equippedEntranceId ?? null);
    roomMap.set(uId, {
      id: userObj.id,
      name: userObj.name || `عضو #${uId}`,
      avatar: userObj.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
      level: userObj.level || 1,
      country: userObj.country || 'الوطن العربي 🌍',
      role: userObj.role || regUserForPresence?.role,
      staffBadgeId: userObj.staffBadgeId !== undefined ? userObj.staffBadgeId : (regUserForPresence?.staffBadgeId ?? null),
      equippedFrameId: resolvedFrame,
      equippedEntranceId: resolvedEntrance,
      lastSeen: Date.now()
    });
    return wasAbsent;
  }

  function removeHttpRoomPresence(roomId: string | number, userId: string | number) {
    const rId = String(roomId);
    const uId = String(userId);
    recentRoomEntranceBroadcastAt.delete(`${rId}:${uId}`);
    recentRoomJoinBannerAt.delete(`${rId}:${uId}`);
    const roomMap = httpRoomPresence.get(rId);
    if (!roomMap) return false;
    const existed = roomMap.delete(uId);
    if (roomMap.size === 0) httpRoomPresence.delete(rId);
    return existed;
  }

  function getRegisteredUserByIdMap(): Map<string, any> {
    const now = Date.now();
    const storeLen = typeof registeredUsersStore !== 'undefined' && Array.isArray(registeredUsersStore)
      ? registeredUsersStore.length
      : 0;
    if (registeredUsersIndexCache && registeredUsersIndexCache.len === storeLen && now - registeredUsersIndexCache.builtAt < 1000) {
      return registeredUsersIndexCache.map;
    }
    const map = new Map<string, any>();
    if (typeof registeredUsersStore !== 'undefined' && Array.isArray(registeredUsersStore)) {
      for (let i = 0; i < registeredUsersStore.length; i++) {
        const entry = registeredUsersStore[i];
        const u = entry?.user;
        if (u && u.id !== undefined && u.id !== null) {
          map.set(String(u.id), u);
        }
      }
    }
    registeredUsersIndexCache = { builtAt: now, len: storeLen, map };
    return map;
  }

  function getRoomParticipants(roomId: string | number) {
    const rId = String(roomId);
    const rIdNum = Number(roomId);
    pruneStaleHttpPresence(rId);
    const regUserMap = getRegisteredUserByIdMap();
    const participantsMap = new Map<string, {
      id: number | string;
      name: string;
      avatar: string;
      level: number;
      country: string;
      role?: string;
      staffBadgeId?: string | null;
      ownedStaffBadgeIds?: string[];
      isRechargeAgent?: boolean;
      equippedFrameId?: string | null;
      seatNum: number | null;
      isOnline: boolean;
    }>();

    // 1. Check who is seated in this room
    const detail = (typeof roomDetailsStore !== 'undefined' && roomDetailsStore) ? roomDetailsStore[rIdNum] : undefined;
    const seatByUserId = new Map<string, number>();
    if (detail && detail.seatOccupants) {
      for (const [seatKey, occ] of Object.entries(detail.seatOccupants)) {
        if (occ && occ.id) {
          const sNum = Number(seatKey);
          const uId = String(occ.id);
          const regUser = regUserMap.get(uId);
          seatByUserId.set(uId, sNum);
          participantsMap.set(uId, {
            id: occ.id,
            name: occ.name || `عضو #${uId}`,
            avatar: occ.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
            level: occ.level || 1,
            country: occ.country || 'الوطن العربي 🌍',
            role: regUser?.role || (occ as any).role,
            staffBadgeId: regUser?.staffBadgeId !== undefined ? regUser.staffBadgeId : ((occ as any).staffBadgeId ?? null),
            ownedStaffBadgeIds: Array.isArray(regUser?.ownedStaffBadgeIds) ? regUser.ownedStaffBadgeIds : undefined,
            isRechargeAgent: Boolean(regUser?.isRechargeAgent),
            equippedFrameId: regUser?.equippedFrameId !== undefined ? regUser.equippedFrameId : (occ.equippedFrameId ?? null),
            seatNum: sNum,
            isOnline: true
          });
        }
      }
    }

    // 2. Add active HTTP presence entries for this room
    const httpMap = httpRoomPresence.get(rId);
    if (httpMap) {
      for (const [uId, entry] of httpMap.entries()) {
        const regUser = regUserMap.get(uId);
        const existing = participantsMap.get(uId);
        participantsMap.set(uId, {
          id: entry.id,
          name: entry.name || existing?.name || `عضو #${uId}`,
          avatar: entry.avatar || existing?.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
          level: entry.level || existing?.level || 1,
          country: entry.country || existing?.country || 'الوطن العربي 🌍',
          role: regUser?.role || entry.role || existing?.role,
          staffBadgeId: regUser?.staffBadgeId !== undefined ? regUser.staffBadgeId : (entry.staffBadgeId ?? existing?.staffBadgeId ?? null),
          ownedStaffBadgeIds: Array.isArray(regUser?.ownedStaffBadgeIds) ? regUser.ownedStaffBadgeIds : existing?.ownedStaffBadgeIds,
          isRechargeAgent: Boolean(regUser?.isRechargeAgent ?? existing?.isRechargeAgent),
          equippedFrameId: regUser?.equippedFrameId !== undefined ? regUser.equippedFrameId : (entry.equippedFrameId ?? existing?.equippedFrameId ?? null),
          seatNum: seatByUserId.has(uId) ? seatByUserId.get(uId)! : (existing?.seatNum ?? null),
          isOnline: true
        });
      }
    }

    // 3. Add all live WebSocket peers in this room (O(roomSize) via index)
    const roomSockets = getRoomPeerSockets(rId);
    if (roomSockets) {
      for (const peerWs of roomSockets) {
        const peer = activePeers.get(peerWs);
        if (!peer) continue;
        const uId = String(peer.userId);
        const regUser = regUserMap.get(uId);

        const existing = participantsMap.get(uId);
        participantsMap.set(uId, {
          id: regUser?.id || (isNaN(Number(uId)) ? uId : Number(uId)),
          name: peer.userName || regUser?.name || existing?.name || `عضو #${uId}`,
          avatar: peer.userAvatar || regUser?.avatar || existing?.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
          level: peer.userLevel || regUser?.level || existing?.level || 1,
          country: peer.userCountry || regUser?.country || existing?.country || 'الوطن العربي 🌍',
          role: regUser?.role || (peer as any).role || existing?.role,
          staffBadgeId: regUser?.staffBadgeId !== undefined ? regUser.staffBadgeId : ((peer as any).staffBadgeId ?? existing?.staffBadgeId ?? null),
          ownedStaffBadgeIds: Array.isArray(regUser?.ownedStaffBadgeIds) ? regUser.ownedStaffBadgeIds : existing?.ownedStaffBadgeIds,
          isRechargeAgent: Boolean(regUser?.isRechargeAgent ?? existing?.isRechargeAgent),
          equippedFrameId: regUser?.equippedFrameId !== undefined ? regUser.equippedFrameId : (peer.equippedFrameId ?? existing?.equippedFrameId ?? null),
          seatNum: seatByUserId.has(uId) ? seatByUserId.get(uId)! : (existing?.seatNum ?? null),
          isOnline: true
        });
      }
    }

    return Array.from(participantsMap.values()).sort((a, b) => {
      if (a.seatNum !== null && b.seatNum === null) return -1;
      if (a.seatNum === null && b.seatNum !== null) return 1;
      if (a.seatNum !== null && b.seatNum !== null) return a.seatNum - b.seatNum;
      return 0;
    });
  }

  function flushRoomParticipantsBroadcast(rId: string) {
    const participants = getRoomParticipants(rId);
    broadcastRoomEvent(rId, {
      type: "room-participants",
      roomId: rId,
      participants
    });
  }

  function broadcastRoomParticipants(roomId: string | number) {
    const rId = String(roomId || "").trim();
    if (!rId) return;
    if (roomParticipantsPendingTimers.has(rId)) return;
    const timer = setTimeout(() => {
      roomParticipantsPendingTimers.delete(rId);
      flushRoomParticipantsBroadcast(rId);
    }, 180);
    roomParticipantsPendingTimers.set(rId, timer);
  }

  function getOnlineRoomCounts(forceRefresh = false): Record<string, number> {
    const now = Date.now();
    if (!forceRefresh && roomCountsCache && now - roomCountsCache.builtAt < 600) {
      return roomCountsCache.counts;
    }
    pruneStaleHttpPresence();
    const roomUsersMap = new Map<string, Set<string>>();
    for (const [rId, peerSet] of roomPeersMap.entries()) {
      let userSet = roomUsersMap.get(rId);
      if (!userSet) {
        userSet = new Set<string>();
        roomUsersMap.set(rId, userSet);
      }
      for (const peerWs of peerSet) {
        const peer = activePeers.get(peerWs);
        if (peer && peer.userId) userSet.add(String(peer.userId));
      }
    }
    for (const [rId, httpMap] of httpRoomPresence.entries()) {
      let userSet = roomUsersMap.get(rId);
      if (!userSet) {
        userSet = new Set<string>();
        roomUsersMap.set(rId, userSet);
      }
      for (const uId of httpMap.keys()) {
        userSet.add(uId);
      }
    }
    if (typeof roomDetailsStore !== 'undefined' && roomDetailsStore) {
      for (const [rIdStr, detail] of Object.entries(roomDetailsStore)) {
        if (detail && detail.seatOccupants) {
          for (const occ of Object.values(detail.seatOccupants)) {
            if (occ && occ.id) {
              let userSet = roomUsersMap.get(rIdStr);
              if (!userSet) {
                userSet = new Set<string>();
                roomUsersMap.set(rIdStr, userSet);
              }
              userSet.add(String(occ.id));
            }
          }
        }
      }
    }
    const counts: Record<string, number> = {};
    for (const [rId, userSet] of roomUsersMap.entries()) {
      counts[rId] = userSet.size;
    }
    roomCountsCache = { builtAt: now, counts };
    return counts;
  }

  function flushRoomCountsBroadcast() {
    const counts = getOnlineRoomCounts(true);
    const payload = JSON.stringify({
      type: "room-counts-updated",
      roomCounts: counts
    });
    for (const [peerWs] of activePeers.entries()) {
      if (peerWs.readyState === WebSocket.OPEN && peerWs.bufferedAmount < 512 * 1024) {
        try { peerWs.send(payload); } catch {}
      }
    }
  }

  function broadcastRoomCountsToAll() {
    roomCountsCache = null;
    if (roomCountsBroadcastTimer) return;
    roomCountsBroadcastTimer = setTimeout(() => {
      roomCountsBroadcastTimer = null;
      flushRoomCountsBroadcast();
    }, 1000);
  }

  function broadcastGlobalWs(payload: any) {
    const json = typeof payload === "string" ? payload : JSON.stringify(payload);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN && client.bufferedAmount < 512 * 1024) {
        try { client.send(json); } catch {}
      }
    }
  }

  function broadcastRoomEvent(roomId: string | number, payload: any) {
    const rId = String(roomId || "").trim();
    if (!rId) return;
    const roomSockets = getRoomPeerSockets(rId);
    if (!roomSockets || roomSockets.size === 0) return;
    const json = JSON.stringify(payload);
    for (const peerWs of roomSockets) {
      if (peerWs.readyState === WebSocket.OPEN && peerWs.bufferedAmount < 512 * 1024) {
        try { peerWs.send(json); } catch {}
      }
    }
  }

  function broadcastRoomAudioCodecMode(roomId: string | number) {
    const rId = String(roomId || "").trim();
    if (!rId) return;
    const roomSockets = getRoomPeerSockets(rId);
    if (!roomSockets || roomSockets.size === 0) return;
    let roomPeerCount = 0;
    let allConfirmedOpus = true;
    for (const peerWs of roomSockets) {
      const peer = activePeers.get(peerWs);
      if (!peer) continue;
      roomPeerCount += 1;
      if (peer.supportsOpusWebCodecs !== true) {
        allConfirmedOpus = false;
        break;
      }
    }
    if (roomPeerCount === 0) return;
    broadcastRoomEvent(rId, {
      type: "room-audio-mode",
      roomId: rId,
      codec: allConfirmedOpus ? "opus" : "adpcm",
    });
  }

  // Server-side audio gating state (prevents packet floods & pile-up saturation in 100-user rooms)
  const MAX_AUDIO_PACKETS_PER_SEC = 100; // Allows both 40ms (25 pkt/s) and bursty/20ms mobile clients safely
  const MAX_CONCURRENT_ROOM_SPEAKERS = 16;
  const ACTIVE_SPEAKER_WINDOW_MS = 1100;
  const audioSpeakerRateMap = new Map<string, { windowStart: number; count: number }>();
  const roomActiveSpeakersMap = new Map<string, Map<string, number>>();

  function getRoomAudioAcl(rIdStr: string, rIdNum: number, nowMs: number) {
    const cached = roomAudioAclCache.get(rIdStr);
    if (cached && nowMs - cached.builtAt < 250) {
      return cached;
    }
    const seated = new Set<string>();
    const blocked = new Set<string>();
    if (!isNaN(rIdNum) && typeof roomDetailsStore !== "undefined" && roomDetailsStore) {
      const detail = roomDetailsStore[rIdNum];
      if (detail && detail.seatOccupants) {
        for (const occ of Object.values(detail.seatOccupants) as any[]) {
          if (!occ || !occ.id) continue;
          const occIdStr = String(occ.id);
          seated.add(occIdStr);
          const occNum = Number(occ.id);
          if (Number.isFinite(occNum)) {
            seated.add(String(resolveMigratedUserId(occNum)));
          }
        }
      }
      if (Array.isArray(detail?.mutedUserIds)) {
        for (const id of detail.mutedUserIds) blocked.add(String(id));
      }
      if (Array.isArray(detail?.bannedUserIds)) {
        for (const id of detail.bannedUserIds) blocked.add(String(id));
      }
    }
    const entry = { builtAt: nowMs, seated, blocked };
    roomAudioAclCache.set(rIdStr, entry);
    return entry;
  }

  const WS_BINARY_AUDIO_OPTS = { binary: true, compress: false } as const;

  function handleBinaryRoomAudio(ws: WebSocket, rawMsg: any) {
    const buf = Buffer.isBuffer(rawMsg)
      ? rawMsg
      : Array.isArray(rawMsg)
        ? Buffer.concat(rawMsg)
        : Buffer.from(rawMsg);

    // Header: [magic=0xA1, codec(0x01|0x02), seq(2), ts(4), senderIdLen(1), ...payload]
    if (buf.length < 11 || buf.length > 16384) return;
    if (buf[0] !== 0xa1 || (buf[1] !== 0x01 && buf[1] !== 0x02)) return;

    const peer = activePeers.get(ws);
    if (!peer || !peer.roomId || !peer.userId) return;

    const roomSockets = getRoomPeerSockets(peer.roomId);
    if (!roomSockets || roomSockets.size <= 1) return;

    const nowMs = Date.now();
    const rIdStr = String(peer.roomId);
    const rIdNum = Number(rIdStr);
    const uIdStr = String(peer.userId);
    if (!isNaN(rIdNum) && typeof roomDetailsStore !== "undefined" && roomDetailsStore) {
      const acl = getRoomAudioAcl(rIdStr, rIdNum, nowMs);
      if (acl.blocked.has(uIdStr)) return;
      if (!acl.seated.has(uIdStr)) {
        const uNum = Number(uIdStr);
        if (!Number.isFinite(uNum) || !acl.seated.has(String(resolveMigratedUserId(uNum)))) {
          return;
        }
      }
    }

    // 1. Per-speaker packet rate cap
    const rateKey = `${rIdStr}:${uIdStr}`;
    let rateState = audioSpeakerRateMap.get(rateKey);
    if (!rateState || nowMs - rateState.windowStart >= 1000) {
      rateState = { windowStart: nowMs, count: 1 };
      audioSpeakerRateMap.set(rateKey, rateState);
    } else {
      rateState.count += 1;
      if (rateState.count > MAX_AUDIO_PACKETS_PER_SEC) return;
    }

    // 2. Active-speaker cap per room (throttled cleanup avoids per-packet map scan)
    let roomSpeakers = roomActiveSpeakersMap.get(rIdStr);
    if (!roomSpeakers) {
      roomSpeakers = new Map<string, number>();
      roomActiveSpeakersMap.set(rIdStr, roomSpeakers);
    }
    const lastCleanup = roomActiveSpeakerCleanupAt.get(rIdStr) || 0;
    if (nowMs - lastCleanup > 500) {
      roomActiveSpeakerCleanupAt.set(rIdStr, nowMs);
      for (const [spkId, lastMs] of roomSpeakers.entries()) {
        if (nowMs - lastMs > ACTIVE_SPEAKER_WINDOW_MS) {
          roomSpeakers.delete(spkId);
        }
      }
    }
    if (!roomSpeakers.has(uIdStr) && roomSpeakers.size >= MAX_CONCURRENT_ROOM_SPEAKERS) {
      return;
    }
    roomSpeakers.set(uIdStr, nowMs);

    const clientSenderLen = buf[8];
    const payloadOffset = 9 + clientSenderLen;
    if (payloadOffset >= buf.length) return;
    const payload = buf.subarray(payloadOffset);
    if (payload.length === 0) return;

    let senderIdBytes = peer.senderIdBytes;
    if (!senderIdBytes) {
      senderIdBytes = Buffer.from(uIdStr, "utf8").subarray(0, 64);
      peer.senderIdBytes = senderIdBytes;
    }
    const outBuf = Buffer.allocUnsafe(9 + senderIdBytes.length + payload.length);
    buf.copy(outBuf, 0, 0, 8);
    outBuf[8] = senderIdBytes.length;
    senderIdBytes.copy(outBuf, 9);
    payload.copy(outBuf, 9 + senderIdBytes.length);

    // 96KB (~32s of 24kbps Opus) prevents slow mobile listeners from bloating server RAM
    for (const peerWs of roomSockets) {
      if (
        peerWs !== ws &&
        peerWs.readyState === WebSocket.OPEN &&
        peerWs.bufferedAmount < 96 * 1024
      ) {
        try {
          peerWs.send(outBuf, WS_BINARY_AUDIO_OPTS);
        } catch {}
      }
    }
  }

  // WebSocket heartbeat & stale-seat sweeper
  const wsHeartbeatInterval = setInterval(() => {
    for (const [peerWs, peer] of activePeers.entries()) {
      if (peer.isAlive === false) {
        const misses = (peer.missedPings || 0) + 1;
        peer.missedPings = misses;
        if (misses >= 2) {
          console.log(`[WebSocket] Terminating unresponsive socket for user ${peer.userId}`);
          peerWs.terminate();
          continue;
        }
      } else {
        peer.missedPings = 0;
      }
      peer.isAlive = false;
      try {
        peerWs.ping();
      } catch (_) {}
    }

    // Sweep stale HTTP presence, audio gating maps, and disconnected seat occupants
    pruneStaleHttpPresence();
    const sweepNow = Date.now();
    for (const [k, st] of audioSpeakerRateMap.entries()) {
      if (sweepNow - st.windowStart > 5000) audioSpeakerRateMap.delete(k);
    }
    for (const [rKey, spkMap] of roomActiveSpeakersMap.entries()) {
      for (const [uKey, lastMs] of spkMap.entries()) {
        if (sweepNow - lastMs > ACTIVE_SPEAKER_WINDOW_MS * 2) spkMap.delete(uKey);
      }
      if (spkMap.size === 0) {
        roomActiveSpeakersMap.delete(rKey);
        roomActiveSpeakerCleanupAt.delete(rKey);
      }
    }
    for (const [aclKey, acl] of roomAudioAclCache.entries()) {
      if (sweepNow - acl.builtAt > 5000) roomAudioAclCache.delete(aclKey);
    }
    for (const [cacheKey, entry] of apiStateResponseCache.entries()) {
      if (sweepNow - entry.builtAt > 10_000) apiStateResponseCache.delete(cacheKey);
    }
    if (typeof roomDetailsStore !== 'undefined' && roomDetailsStore && Date.now() - serverBootTime > 12000) {
      let countsChanged = false;
      const now = Date.now();
      for (const [rIdStr, detail] of Object.entries(roomDetailsStore)) {
        if (!detail || !detail.seatOccupants) continue;
        let roomVacated = false;
        let roomReserved = false;
        for (const [seatKey, occ] of Object.entries(detail.seatOccupants)) {
          if (!occ || !occ.id) continue;
          const uIdStr = String(occ.id);
          if (!isUserActiveInRoom(rIdStr, uIdStr)) {
            if (occ.connectionState !== 'offline_reserved' || !occ.reservedUntil) {
              occ.connectionState = 'offline_reserved';
              occ.disconnectedAt = occ.disconnectedAt || now;
              occ.reservedUntil = now + STALE_SEAT_GRACE_MS;
              roomReserved = true;
            } else if (now >= Number(occ.reservedUntil)) {
              const sNum = Number(seatKey);
              delete detail.seatOccupants[sNum];
              if (detail.seatCharms && Object.prototype.hasOwnProperty.call(detail.seatCharms, sNum)) {
                delete detail.seatCharms[sNum];
              }
              roomVacated = true;
            }
          } else if (occ.connectionState === 'offline_reserved' || occ.disconnectedAt || occ.reservedUntil) {
            occ.connectionState = 'online';
            delete occ.disconnectedAt;
            delete occ.reservedUntil;
            roomReserved = true;
          }
        }
        if (pruneOrphanSeatCharms(detail)) {
          roomVacated = true;
        }
        if (roomVacated) {
          stopMusicIfPlayerNotSeated(rIdStr, detail);
          countsChanged = true;
          const seq = bumpRoomSeatSeq(detail);
          (detail as any).updatedAt = now;
          broadcastSeatStateUpdated(rIdStr, detail, { action: 'expire' });
          broadcastRoomEvent(rIdStr, { type: "room-details-updated", roomId: rIdStr, seq, serverNow: now, detail });
          broadcastRoomParticipants(rIdStr);
          scheduleLocalBackup(1200);
        } else if (roomReserved) {
          bumpRoomSeatSeq(detail);
          (detail as any).updatedAt = now;
          broadcastSeatStateUpdated(rIdStr, detail, { action: 'reserve' });
        }
      }
      if (countsChanged) {
        broadcastRoomCountsToAll();
      }
    }
  }, 12000);

  wss.on("close", () => {
    clearInterval(wsHeartbeatInterval);
  });

  wss.on("connection", (ws) => {
    if (!isProdRuntime) {
      console.log("[WebSocket] Client connected directly inside pod");
    }

    ws.on("pong", () => {
      const peer = activePeers.get(ws);
      if (peer) {
        peer.isAlive = true;
        peer.missedPings = 0;
      }
    });

    ws.on("message", (rawMsg, isBinary) => {
      try {
        const peerRecord = activePeers.get(ws);
        if (peerRecord) {
          peerRecord.isAlive = true;
          peerRecord.missedPings = 0;
        }
        if (isBinary) {
          handleBinaryRoomAudio(ws, rawMsg);
          return;
        }
        const data = JSON.parse(rawMsg.toString());

        if (data.type === "heartbeat" || data.type === "ping") {
          const peer = activePeers.get(ws);
          if (peer) {
            peer.isAlive = true;
            if (peer.roomId && peer.userId && Number(peer.userId) > 0) {
              const wasAbsent = touchHttpRoomPresence(peer.roomId, {
                id: isNaN(Number(peer.userId)) ? peer.userId : Number(peer.userId),
                name: peer.userName,
                avatar: peer.userAvatar,
                level: peer.userLevel,
                country: peer.userCountry
              });
              if (wasAbsent) {
                broadcastRoomParticipants(peer.roomId);
                broadcastRoomCountsToAll();
              }
            }
          }
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "pong", ts: Date.now() }));
          }
          return;
        }

        if (data.type === "join") {
          const { roomId, userId, userName, userAvatar, userLevel, userCountry, equippedFrameId, equippedEntranceId, supportsOpusWebCodecs } = data;
          const rId = String(roomId || '').trim();
          const rIdNum = Number(roomId);
          const rawUidNum = Number(userId || 0);
          const resolvedNum = Number.isFinite(rawUidNum) && rawUidNum > 0 ? resolveMigratedUserId(rawUidNum) : 0;
          const uId = resolvedNum > 0 ? String(resolvedNum) : String(userId || '').trim();
          if (!rId || !uId || uId === '0' || isNaN(rIdNum)) return;
          const joinRoomMeta = Array.isArray(roomsStore) ? roomsStore.find((r: any) => Number(r.id) === rIdNum) : undefined;
          const joinDetail = typeof roomDetailsStore !== 'undefined' ? roomDetailsStore[rIdNum] : undefined;
          const isPermBanned = Array.isArray(joinDetail?.bannedUserIds) && joinDetail.bannedUserIds.some((id: any) => String(id) === uId);
          if (isPermBanned && !isRoomModerator(joinRoomMeta, uId)) {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({
                type: "kicked-from-room",
                roomId: rId,
                targetUserId: uId,
                until: Date.now() + 365 * 24 * 60 * 60 * 1000,
                reason: "تم حظرك من دخول هذه الغرفة بقرار إدارة الغرفة"
              }));
            }
            return;
          }
          const kickUntil = joinDetail?.kickedUsers?.[uId];
          if (kickUntil && Date.now() < kickUntil && !isRoomModerator(joinRoomMeta, uId)) {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({
                type: "kicked-from-room",
                roomId: rId,
                targetUserId: uId,
                until: kickUntil,
                reason: "تم طردك مؤقتاً من هذه الغرفة بقرار إداري"
              }));
            }
            return;
          }
          const prevPeer = activePeers.get(ws);
          const oldRoomId = prevPeer?.roomId ? String(prevPeer.roomId) : "";

          clearPendingDisconnectTimer(rId, uId);

          // If switching rooms directly, notify and clean up previous room (including any occupied seat)
          if (oldRoomId && oldRoomId !== rId) {
            clearPendingDisconnectTimer(oldRoomId, uId);
            removeHttpRoomPresence(oldRoomId, uId);
            const vacatedOld = vacateUserSeatsInRoom(oldRoomId, uId);
            if (vacatedOld && typeof roomDetailsStore !== 'undefined' && roomDetailsStore[Number(oldRoomId)]) {
              const oldDetail = roomDetailsStore[Number(oldRoomId)];
              broadcastSeatStateUpdated(oldRoomId, oldDetail, { action: 'leave', userId: uId });
              broadcastRoomEvent(oldRoomId, {
                type: "room-details-updated",
                roomId: oldRoomId,
                seq: Number(oldDetail.seatSeq) || 0,
                serverNow: Date.now(),
                detail: buildLightRoomDetailForBroadcast(oldDetail)
              });
            }
            const oldSockets = getRoomPeerSockets(oldRoomId);
            if (oldSockets) {
              const leftPayload = JSON.stringify({
                type: "peer-left",
                userId: uId
              });
              for (const peerWs of oldSockets) {
                if (peerWs !== ws && peerWs.readyState === WebSocket.OPEN) {
                  peerWs.send(leftPayload);
                }
              }
            }
            void cloudflareSfu.closeUserSessionsInRoom(oldRoomId, uId);
            broadcastRoomParticipants(oldRoomId);
            broadcastRoomAudioCodecMode(oldRoomId);
          }

          // Detach any superseded/stale socket for this same user inside the target room
          // so reconnects never create duplicate peers, double audio streams, or rogue close cleanups.
          const existingSameRoomSockets = getRoomPeerSockets(rId);
          if (existingSameRoomSockets) {
            for (const otherWs of Array.from(existingSameRoomSockets)) {
              if (otherWs === ws) continue;
              const otherPeer = activePeers.get(otherWs);
              if (otherPeer && String(otherPeer.userId) === uId) {
                otherPeer.roomId = "";
                otherPeer.isMicOn = false;
                otherPeer.isSpeaking = false;
                removePeerFromRoomIndex(otherWs);
                try { otherWs.close(4001, 'superseded'); } catch {}
              }
            }
          }

          const existingPeer = activePeers.get(ws);
          activePeers.set(ws, {
            ws,
            userId: uId,
            userName,
            userAvatar,
            userLevel,
            userCountry,
            equippedFrameId: equippedFrameId !== undefined ? equippedFrameId : existingPeer?.equippedFrameId,
            equippedEntranceId: equippedEntranceId !== undefined ? equippedEntranceId : existingPeer?.equippedEntranceId,
            roomId: rId,
            isMicOn: oldRoomId === rId ? existingPeer?.isMicOn : false,
            isSpeaking: oldRoomId === rId ? existingPeer?.isSpeaking : false,
            supportsOpusWebCodecs:
              typeof supportsOpusWebCodecs === "boolean"
                ? supportsOpusWebCodecs
                : existingPeer?.supportsOpusWebCodecs ?? null,
            senderIdBytes: Buffer.from(uId, "utf8").subarray(0, 64),
            isAlive: true
          });
          setPeerRoomIndex(ws, rId);
          setPeerUserIndex(ws, uId);
          cancelPendingMusicExitCleanup(rId, uId);
          touchHttpRoomPresence(rId, {
            id: isNaN(Number(uId)) ? uId : Number(uId),
            name: userName,
            avatar: userAvatar,
            level: userLevel,
            country: userCountry,
            equippedFrameId,
            equippedEntranceId
          });
          upsertUserRoomSession(uId, rIdNum, {
            isReconnect: Boolean(data.isReconnect),
            roomMeta: joinRoomMeta,
          });
          console.log(`[WebSocket] ${userName} (${uId}) joined room ${rId}${data.isReconnect ? ' (reconnected)' : ''}`);

          // Broadcast peer-joined & build room peer list using O(1) room index
          const currentRoomSockets = getRoomPeerSockets(rId);
          const list: any[] = [];
          const joinedMsg = JSON.stringify({
            type: "peer-joined",
            userId: uId,
            userName
          });
          if (currentRoomSockets) {
            for (const peerWs of currentRoomSockets) {
              if (peerWs === ws) continue;
              const peer = activePeers.get(peerWs);
              if (!peer) continue;
              if (peerWs.readyState === WebSocket.OPEN) {
                peerWs.send(joinedMsg);
              }
              list.push({
                userId: peer.userId,
                userName: peer.userName
              });
              if (peer.isMicOn || peer.isSpeaking) {
                ws.send(JSON.stringify({
                  type: "voice-status",
                  userId: peer.userId,
                  isMicOn: !!peer.isMicOn,
                  isSpeaking: !!peer.isSpeaking
                }));
              }
            }
          }

          ws.send(JSON.stringify({
            type: "room-users",
            roomId: rId,
            users: list
          }));

          // Tell joining client the authoritative per-room audio transport & active Cloudflare publishers
          const roomSfuState = cloudflareSfu.getRoomModeState(rId);
          ws.send(JSON.stringify({
            type: "sfu-mode-changed",
            roomId: rId,
            mode: roomSfuState.mode,
            modeVersion: roomSfuState.version,
            reason: roomSfuState.reason,
            publishers: roomSfuState.mode === "cloudflare" ? cloudflareSfu.getRoomPublishers(rId) : [],
          }));

          // Immediately sync room details (seats, locked seats, messages, background) to joining client
          if (typeof roomDetailsStore !== 'undefined' && roomDetailsStore && !isNaN(rIdNum)) {
            const roomMeta = Array.isArray(roomsStore) ? roomsStore.find((r: any) => String(r.id) === rId) : undefined;
            const syncedDetail = typeof ensureRoomDetail === 'function'
              ? ensureRoomDetail(rIdNum, roomMeta)
              : (roomDetailsStore[rIdNum] ||= {
                  id: rIdNum,
                  messages: [],
                  lockedSeats: [],
                  seatOccupants: {},
                  seatSeq: 0,
                  seatCharms: {},
                  ...(roomMeta?.background ? { background: roomMeta.background } : {})
                });
            markUserSeatConnectionState(rIdNum, uId, 'online');
            ws.send(JSON.stringify({
              type: "seat-state-updated",
              roomId: rId,
              seq: Number(syncedDetail.seatSeq) || 0,
              seatOccupants: syncedDetail.seatOccupants || {},
              lockedSeats: Array.isArray(syncedDetail.lockedSeats) ? syncedDetail.lockedSeats : [],
              seatCharms: syncedDetail.seatCharms || {},
              serverNow: Date.now(),
              action: "sync"
            }));
            ws.send(JSON.stringify({
              type: "room-details-updated",
              roomId: rId,
              seq: Number(syncedDetail.seatSeq) || 0,
              serverNow: Date.now(),
              detail: syncedDetail
            }));
          }

          // Broadcast real-time room participants & counts
          broadcastRoomParticipants(rId);
          broadcastRoomAudioCodecMode(rId);
          broadcastRoomCountsToAll();
        }

        else if (data.type === "audio-codec-capability") {
          const sender = activePeers.get(ws);
          if (sender && typeof data.supportsOpusWebCodecs === "boolean") {
            sender.supportsOpusWebCodecs = data.supportsOpusWebCodecs;
            if (sender.roomId) {
              broadcastRoomAudioCodecMode(sender.roomId);
            }
          }
        }

        else if (data.type === "signal") {
          const { targetId, signal } = data;
          const sender = activePeers.get(ws);
          const tId = String(targetId || '').trim();
          if (sender && tId) {
            const targetSockets = userPeersMap.get(tId);
            if (targetSockets) {
              const signalPayload = JSON.stringify({
                type: "signal",
                senderId: sender.userId,
                signal
              });
              for (const peerWs of targetSockets) {
                const peer = activePeers.get(peerWs);
                if (peer && String(peer.roomId) === String(sender.roomId) && peerWs.readyState === WebSocket.OPEN && peerWs.bufferedAmount < 512 * 1024) {
                  try { peerWs.send(signalPayload); } catch {}
                  break;
                }
              }
            }
          }
        }

        else if (data.type === "voice-status") {
          const { isMicOn, isSpeaking } = data;
          const sender = activePeers.get(ws);
          if (sender) {
            sender.isMicOn = !!isMicOn;
            sender.isSpeaking = !!isSpeaking;
            if (sender.roomId) {
              const roomSockets = getRoomPeerSockets(sender.roomId);
              if (roomSockets) {
                const payload = JSON.stringify({
                  type: "voice-status",
                  userId: sender.userId,
                  isMicOn: !!isMicOn,
                  isSpeaking: !!isSpeaking
                });
                for (const peerWs of roomSockets) {
                  if (peerWs !== ws && peerWs.readyState === WebSocket.OPEN && peerWs.bufferedAmount < 512 * 1024) {
                    try { peerWs.send(payload); } catch {}
                  }
                }
              }
            }
          }
        }

        else if (data.type === "fruit-bet" || data.type === "bear-bet" || data.type === "fruit-grid-bet") {
          // Ignored on raw WebSocket: verified bet feed broadcasts are emitted exclusively by POST /api/games/:gameKey/bet after SQLite coin lock.
        }

        else if (data.type === "room-gift") {
          if (data.roomId) {
            broadcastRoomEvent(data.roomId, data);
          }
        }

        else if (data.type === "seat-reaction") {
          if (data.roomId && data.seatNum !== undefined && data.reaction) {
            const rId = Number(data.roomId);
            const sNum = Number(data.seatNum);
            const occ = roomDetailsStore[rId]?.seatOccupants?.[sNum];
            if (occ) {
              occ.reaction = data.reaction;
            }
            broadcastRoomEvent(rId, {
              type: "seat-reaction",
              roomId: String(rId),
              seatNum: sNum,
              reaction: data.reaction
            });
          }
        }

        else if (data.type === "seat-action") {
          const sender = activePeers.get(ws);
          const rIdNum = Number(data.roomId || sender?.roomId || 0);
          const requestId = data.requestId ? String(data.requestId) : '';
          if (!rIdNum || isNaN(rIdNum)) {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({
                type: "seat-action-ack",
                requestId,
                ok: false,
                status: 400,
                error: "معرّف الغرفة غير صالح"
              }));
            }
            return;
          }
          const isLeave = data.action === "leave" || !data.user;
          const result = applySeatMutation({
            roomId: rIdNum,
            seatNum: data.seatNum !== undefined && data.seatNum !== null ? Number(data.seatNum) : null,
            user: isLeave ? null : data.user,
            vacateUserId: isLeave ? (data.vacateUserId ?? sender?.userId ?? null) : null,
            actorUserId: data.actorUserId ?? sender?.userId ?? null
          });
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({
              type: "seat-action-ack",
              requestId,
              roomId: String(rIdNum),
              ok: result.ok,
              status: result.status,
              error: result.error,
              seq: result.seq ?? (Number(result.detail?.seatSeq) || 0),
              seatOccupants: result.detail?.seatOccupants,
              lockedSeats: result.detail?.lockedSeats,
              seatCharms: result.detail?.seatCharms
            }));
          }
        }

        else if (data.type === "seat-invite") {
          const { roomId, seatNum, targetUserId, senderName, roomName } = data;
          const sender = activePeers.get(ws);
          const rId = String(roomId || sender?.roomId || '').trim();
          const tId = String(targetUserId || '').trim();
          if (rId && tId && seatNum !== undefined) {
            const invitePayload = JSON.stringify({
              type: "seat-invite-received",
              id: `inv-${rId}-${tId}-${Date.now()}`,
              roomId: rId,
              roomName: roomName || "الغرفة الصوتية",
              seatNum: Number(seatNum),
              senderId: sender?.userId || "",
              senderName: senderName || sender?.userName || "المضيف",
              targetUserId: tId
            });
            sendToUserPeers(tId, invitePayload);
          }
        }

        else if (data.type === "seat-invite-response") {
          const { roomId, seatNum, accepted, userName } = data;
          const sender = activePeers.get(ws);
          const rId = String(roomId || sender?.roomId || '').trim();
          if (rId) {
            broadcastRoomEvent(rId, {
              type: "seat-invite-responded",
              roomId: rId,
              seatNum: Number(seatNum),
              accepted: Boolean(accepted),
              userId: sender?.userId || "",
              userName: userName || sender?.userName || "عضو"
            });
          }
        }

        else if (data.type === "register-user") {
          const { userId, userName, userAvatar, userLevel, userCountry, equippedFrameId, equippedEntranceId, authToken } = data;
          const tokenClaims = verifyAuthToken(authToken);
          const rawUid = tokenClaims ? tokenClaims.uid : Number(userId || 0);
          const resolvedNum = Number.isFinite(rawUid) && rawUid > 0 ? resolveMigratedUserId(rawUid) : 0;
          const uId = resolvedNum > 0 ? String(resolvedNum) : String(userId || '').trim();
          if (!uId || uId === '0') return;
          const current: PeerConnection = activePeers.get(ws) || { ws, userId: uId, userName, roomId: "" };
          const nextPeer: PeerConnection & { isAlive?: boolean } = {
            ...current,
            userId: uId,
            ...(tokenClaims ? { verifiedUserId: String(tokenClaims.uid) } : {}),
            userName: userName || current.userName,
            userAvatar: userAvatar || current.userAvatar,
            userLevel: userLevel || current.userLevel,
            userCountry: userCountry || current.userCountry,
            equippedFrameId: equippedFrameId !== undefined ? equippedFrameId : current.equippedFrameId,
            equippedEntranceId: equippedEntranceId !== undefined ? equippedEntranceId : current.equippedEntranceId,
            isAlive: true
          };
          activePeers.set(ws, nextPeer);
          setPeerUserIndex(ws, uId);
          recordUserDailyActivityAndMedals(uId, { broadcast: true });
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({
              type: "room-counts-updated",
              roomCounts: getOnlineRoomCounts()
            }));
            const nowBannerMs = Date.now();
            for (const [rIdKey] of rocketCountdownTimers.entries()) {
              const activeBanner = buildActiveRocketBannerForRoom(rIdKey, undefined, nowBannerMs);
              if (activeBanner) {
                ws.send(JSON.stringify({
                  type: "room-rocket-banner",
                  banner: activeBanner
                }));
              }
            }
            if (typeof buildActiveLuckyBagBannerForRoom === 'function' && typeof roomDetailsStore === 'object') {
              for (const rIdKeyStr of Object.keys(roomDetailsStore)) {
                const rIdNum = Number(rIdKeyStr);
                if (!Number.isFinite(rIdNum)) continue;
                const activeLuckyBanner = buildActiveLuckyBagBannerForRoom(rIdNum, nowBannerMs);
                if (activeLuckyBanner) {
                  ws.send(JSON.stringify({
                    type: "room-lucky-bag-banner",
                    banner: activeLuckyBanner
                  }));
                }
              }
            }
          }
          if (nextPeer.roomId) {
            touchHttpRoomPresence(nextPeer.roomId, {
              id: isNaN(Number(uId)) ? uId : Number(uId),
              name: nextPeer.userName,
              avatar: nextPeer.userAvatar,
              level: nextPeer.userLevel,
              country: nextPeer.userCountry
            });
            broadcastRoomParticipants(nextPeer.roomId);
          }
        }

        else if (data.type === "request-peers") {
          const peer = activePeers.get(ws);
          if (peer && peer.roomId) {
            const rId = String(peer.roomId);
            const list: any[] = [];
            const roomSockets = getRoomPeerSockets(rId);
            if (roomSockets) {
              for (const peerWs of roomSockets) {
                if (peerWs === ws) continue;
                const otherPeer = activePeers.get(peerWs);
                if (otherPeer) {
                  list.push({
                    userId: otherPeer.userId,
                    userName: otherPeer.userName
                  });
                }
              }
            }
            ws.send(JSON.stringify({
              type: "room-users",
              roomId: rId,
              users: list
            }));
          }
        }

        else if (data.type === "disconnect") {
          const peer = activePeers.get(ws);
          if (peer && peer.roomId) {
            const oldRoomId = String(peer.roomId);
            const uId = String(peer.userId);
            peer.roomId = "";
            peer.isMicOn = false;
            peer.isSpeaking = false;
            removePeerFromRoomIndex(ws);
            void cloudflareSfu.closeUserSessionsInRoom(oldRoomId, uId);
            markUserRoomSessionDisconnected(uId, Number(oldRoomId));
            markUserSeatConnectionState(oldRoomId, uId, 'offline_reserved');
            const oldRoomSockets = getRoomPeerSockets(oldRoomId);
            if (oldRoomSockets) {
              const leftPayload = JSON.stringify({ type: "peer-left", userId: uId });
              for (const peerWs of oldRoomSockets) {
                if (peerWs !== ws && peerWs.readyState === WebSocket.OPEN) {
                  peerWs.send(leftPayload);
                }
              }
            }
            broadcastRoomAudioCodecMode(oldRoomId);
          }
        }

        else if (data.type === "leave") {
          const peer = activePeers.get(ws);
          if (peer && peer.roomId) {
            const oldRoomId = String(peer.roomId);
            const isTemporaryLeave = data.reason === 'unload' || data.reason === 'temporary' || data.reason === 'task_removed';
            peer.roomId = "";
            peer.isMicOn = false;
            peer.isSpeaking = false;
            removePeerFromRoomIndex(ws);
            void cloudflareSfu.closeUserSessionsInRoom(oldRoomId, peer.userId);
            if (isTemporaryLeave) {
              markUserRoomSessionDisconnected(peer.userId, Number(oldRoomId));
              markUserSeatConnectionState(oldRoomId, peer.userId, 'offline_reserved');
              broadcastRoomAudioCodecMode(oldRoomId);
              return;
            }
            clearPendingDisconnectTimer(oldRoomId, peer.userId);
            clearUserRoomSession(peer.userId, Number(oldRoomId));
            removeHttpRoomPresence(oldRoomId, peer.userId);
            const vacated = vacateUserSeatsInRoom(oldRoomId, peer.userId);
            if (vacated && typeof roomDetailsStore !== 'undefined' && roomDetailsStore[Number(oldRoomId)]) {
              const oldDetail = roomDetailsStore[Number(oldRoomId)];
              broadcastSeatStateUpdated(oldRoomId, oldDetail, { action: 'leave', userId: peer.userId });
              broadcastRoomEvent(oldRoomId, {
                type: "room-details-updated",
                roomId: oldRoomId,
                seq: Number(oldDetail.seatSeq) || 0,
                serverNow: Date.now(),
                detail: buildLightRoomDetailForBroadcast(oldDetail)
              });
            }
            const oldRoomSockets = getRoomPeerSockets(oldRoomId);
            if (oldRoomSockets) {
              const leftPayload = JSON.stringify({
                type: "peer-left",
                userId: peer.userId
              });
              for (const peerWs of oldRoomSockets) {
                if (peerWs !== ws && peerWs.readyState === WebSocket.OPEN) {
                  peerWs.send(leftPayload);
                }
              }
            }
            broadcastRoomParticipants(oldRoomId);
            broadcastRoomAudioCodecMode(oldRoomId);
            cleanupRoomMusicOnUserExit(oldRoomId, peer.userId);
            broadcastRoomCountsToAll();
          }
        }

        else if (data.type === "private-message") {
          const senderPeer = activePeers.get(ws);
          const { fromUserId, toUserId, message, senderUser, otherUser } = data;
          const fromId = senderPeer?.verifiedUserId ? Number(senderPeer.verifiedUserId) : Number(fromUserId);
          const toId = Number(toUserId);
          const rlKey = senderPeer?.verifiedUserId ? `u:${senderPeer.verifiedUserId}` : `uid:${fromId || 'anon'}`;
          const rl = checkRateLimitBucket(wsPrivateMsgRateMap, rlKey, 10_000, 20);
          if (!rl.allowed) {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({
                type: "private-message-blocked",
                fromUserId: fromId,
                toUserId: toId,
                error: "أنت ترسل الرسائل بسرعة كبيرة، يرجى التمهل قليلاً"
              }));
            }
            return;
          }
          if (fromId && toId && message) {
            if (areUsersBlocked(fromId, toId)) {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({
                  type: "private-message-blocked",
                  fromUserId: fromId,
                  toUserId: toId,
                  error: "تعذر إرسال الرسالة لوجود حظر بين الطرفين"
                }));
              }
              return;
            }
            const cleanMessage = {
              id: String(message.id || `pm-${Date.now()}`),
              senderId: fromId,
              senderName: String(message.senderName || senderUser?.name || "عضو"),
              text: String(message.text || "").slice(0, 2000),
              timestamp: Number(message.timestamp) || Date.now(),
              isRead: false,
              ...(isSafeRasterImageDataUrl(message.imageUrl, 900_000)
                ? { imageUrl: isSafeRasterImageDataUrl(message.imageUrl, 900_000) }
                : {}),
              ...(typeof message.audioUrl === "string" && message.audioUrl.startsWith("data:audio/") && message.audioUrl.length <= 1_800_000
                ? { audioUrl: message.audioUrl, audioDurationSec: Math.min(120, Math.max(1, Number(message.audioDurationSec) || 1)) }
                : {}),
              ...(message.roomShare ? { roomShare: message.roomShare } : {}),
            };
            const chatId = Math.min(fromId, toId) + "_" + Math.max(fromId, toId);
            if (!privateMessagesStore[chatId]) {
              privateMessagesStore[chatId] = {
                chatId,
                participants: [fromId, toId],
                users: {
                  [String(fromId)]: senderUser,
                  [String(toId)]: otherUser
                },
                messages: []
              };
            }
            if (!privateMessagesStore[chatId].messages.some((m: any) => m.id === cleanMessage.id)) {
              privateMessagesStore[chatId].messages.push(cleanMessage);
              if (privateMessagesStore[chatId].messages.length > 100) {
                privateMessagesStore[chatId].messages = privateMessagesStore[chatId].messages.slice(-100);
              }
            }
            const previewLabel = cleanMessage.imageUrl
              ? (cleanMessage.text ? `📷 ${cleanMessage.text}` : "📷 صورة")
              : cleanMessage.audioUrl
              ? "🎤 رسالة صوتية"
              : cleanMessage.text;
            privateMessagesStore[chatId].lastMessage = {
              text: previewLabel,
              senderId: fromId,
              timestamp: cleanMessage.timestamp
            };
            privateMessagesStore[chatId].updatedAt = Date.now();
            scheduleLocalBackup(1000);

            // Real-time broadcast to recipient's socket(s) via O(1) user index
            const payload = JSON.stringify({
              type: "private-message-received",
              chatId,
              fromUserId: fromId,
              toUserId: toId,
              message: cleanMessage,
              senderUser
            });
            sendToUserPeers(toId, payload);
          }
        }

        else if (data.type === "dm-typing") {
          const fromId = Number(data.fromUserId);
          const toId = Number(data.toUserId);
          if (fromId && toId && !areUsersBlocked(fromId, toId)) {
            const payload = JSON.stringify({
              type: "dm-typing",
              fromUserId: fromId,
              toUserId: toId,
              isTyping: Boolean(data.isTyping),
            });
            sendToUserPeers(toId, payload);
          }
        }

        else if (data.type === "dm-read") {
          const readerId = Number(data.readerId);
          const otherId = Number(data.otherUserId);
          if (readerId && otherId) {
            const chatId = Math.min(readerId, otherId) + "_" + Math.max(readerId, otherId);
            const chat = privateMessagesStore[chatId];
            if (chat && Array.isArray(chat.messages)) {
              let changed = false;
              for (const msg of chat.messages) {
                if (Number(msg.senderId) === otherId && !msg.isRead) {
                  msg.isRead = true;
                  changed = true;
                }
              }
              if (changed) scheduleLocalBackup(1000);
            }
            const payload = JSON.stringify({
              type: "dm-read",
              readerId,
              otherUserId: otherId,
            });
            sendToUserPeers(otherId, payload);
          }
        }

        else if (data.type === "dm-call-signal") {
          const fromId = Number(data.fromUserId);
          const toId = Number(data.toUserId);
          if (fromId && toId) {
            if (areUsersBlocked(fromId, toId)) {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({
                  type: "dm-call-signal",
                  fromUserId: toId,
                  toUserId: fromId,
                  action: "rejected",
                  reason: "blocked"
                }));
              }
              return;
            }
            const payload = JSON.stringify({
              type: "dm-call-signal",
              fromUserId: fromId,
              toUserId: toId,
              action: String(data.action || ""),
              callerName: data.callerName,
              callerAvatar: data.callerAvatar,
              signal: data.signal,
            });
            sendToUserPeers(toId, payload);
          }
        }

        else if (data.type === "room-soundboard") {
          const peer = activePeers.get(ws);
          const rId = String(data.roomId || peer?.roomId || "").trim();
          const soundId = String(data.soundId || "").trim().slice(0, 40);
          if (rId && soundId) {
            broadcastRoomEvent(rId, {
              type: "room-soundboard",
              roomId: rId,
              soundId,
              userId: peer?.userId || data.userId,
              userName: peer?.userName || data.userName || "عضو",
              ts: Date.now(),
            });
          }
        }

      } catch (err) {
        console.error("[WebSocket Message Error]", err);
      }
    });

    ws.on("close", () => {
      const peer = activePeers.get(ws);
      if (peer) {
        if (!isProdRuntime) {
          console.log(`[WebSocket] ${peer.userName} socket closed in room ${peer.roomId}`);
        }
        activePeers.delete(ws);
        removePeerFromRoomIndex(ws);
        removePeerFromUserIndex(ws);

        const roomIdStr = peer.roomId;
        const userIdStr = peer.userId;

        // Check if there are other websocket connections for this user in this room (O(1) room lookup)
        let stillInRoom = false;
        const roomSockets = roomIdStr ? getRoomPeerSockets(roomIdStr) : undefined;
        if (roomSockets) {
          for (const otherWs of roomSockets) {
            const otherPeer = activePeers.get(otherWs);
            if (otherPeer && String(otherPeer.userId) === String(userIdStr)) {
              stillInRoom = true;
              break;
            }
          }
        }

        if (!stillInRoom && roomIdStr) {
          void cloudflareSfu.closeUserSessionsInRoom(roomIdStr, userIdStr);
          // Broadcast peer-left to other users in the room only
          if (roomSockets) {
            const leftPayload = JSON.stringify({
              type: "peer-left",
              userId: userIdStr
            });
            for (const peerWs of roomSockets) {
              if (peerWs.readyState === WebSocket.OPEN) {
                peerWs.send(leftPayload);
              }
            }
          }
          broadcastRoomAudioCodecMode(roomIdStr);

          // Preserve recoverable room membership (6h) and reserve mic seat for 3 minutes
          // instead of evicting when screen locks / app backgrounds / network drops.
          markUserRoomSessionDisconnected(userIdStr, Number(roomIdStr));
          markUserSeatConnectionState(roomIdStr, userIdStr, 'offline_reserved');
          clearPendingDisconnectTimer(roomIdStr, userIdStr);
          const timerKey = `${String(roomIdStr)}:${String(userIdStr)}`;
          const timer = setTimeout(() => {
            pendingSeatDisconnectTimers.delete(timerKey);
            if (!isUserActiveInRoom(String(roomIdStr), String(userIdStr))) {
              removeHttpRoomPresence(roomIdStr, userIdStr);
              const vacated = vacateUserSeatsInRoom(roomIdStr, userIdStr);
              if (vacated && typeof roomDetailsStore !== 'undefined' && roomDetailsStore[Number(roomIdStr)]) {
                const detail = roomDetailsStore[Number(roomIdStr)];
                console.log(`[Disconnect Cleanup] Vacated mic seat(s) for offline user ${userIdStr} in room ${roomIdStr} after 3m grace`);
                broadcastSeatStateUpdated(roomIdStr, detail, { action: 'expire', userId: userIdStr });
                broadcastRoomEvent(roomIdStr, {
                  type: "room-details-updated",
                  roomId: String(roomIdStr),
                  seq: Number(detail.seatSeq) || 0,
                  serverNow: Date.now(),
                  detail: buildLightRoomDetailForBroadcast(detail)
                });
              }
              broadcastRoomParticipants(roomIdStr);
              cleanupRoomMusicOnUserExit(roomIdStr, userIdStr);
              broadcastRoomCountsToAll();
            }
          }, DISCONNECT_SEAT_GRACE_MS + 500);
          pendingSeatDisconnectTimers.set(timerKey, timer);
        }

        // Only broadcast immediate departure if user is not seated & reserved and not active
        if (roomIdStr && !isUserActiveInRoom(String(roomIdStr), String(userIdStr))) {
          const detailForCheck = roomDetailsStore?.[Number(roomIdStr)];
          if (!isUserSeatedInRoom(detailForCheck, userIdStr)) {
            broadcastRoomParticipants(roomIdStr);
            broadcastRoomCountsToAll();
          }
        }
      }
    });

    ws.on("error", (err: NodeJS.ErrnoException) => {
      const code = err?.code;
      if (
        code !== "EPIPE" &&
        code !== "ECONNRESET" &&
        code !== "ECONNABORTED" &&
        code !== "ERR_STREAM_DESTROYED"
      ) {
        console.error("[WebSocket Socket Error]", err);
      }
    });
  });

  const UPLOADS_ROOT_DIR = path.resolve(process.cwd(), "uploads");
  const CUSTOM_ENTRANCES_DIR = path.resolve(UPLOADS_ROOT_DIR, "entrances");
  const ROOM_MUSIC_DIR = path.resolve(UPLOADS_ROOT_DIR, "room_music");
  const FAMILIES_AVATARS_DIR = path.resolve(UPLOADS_ROOT_DIR, "families");
  fs.mkdirSync(CUSTOM_ENTRANCES_DIR, { recursive: true });
  fs.mkdirSync(FAMILIES_AVATARS_DIR, { recursive: true });
  // Purge any leftover legacy disk music files on startup (music now runs purely as a volatile RAM relay)
  try {
    if (fs.existsSync(ROOM_MUSIC_DIR)) {
      for (const fName of fs.readdirSync(ROOM_MUSIC_DIR)) {
        const fPath = path.resolve(ROOM_MUSIC_DIR, fName);
        if (fPath.startsWith(ROOM_MUSIC_DIR + path.sep)) {
          try { fs.unlinkSync(fPath); } catch {}
        }
      }
    }
  } catch {}
  app.use(createGzipMiddleware({ thresholdBytes: 1024 }));
  app.use("/uploads", express.static(UPLOADS_ROOT_DIR, { maxAge: "7d", etag: true }));

  app.use(express.json({ limit: "20mb" }));
  app.use(express.urlencoded({ limit: "20mb", extended: true }));
  app.use((req, _res, next) => {
    if (!req.body || typeof req.body !== "object") {
      req.body = {};
    }
    next();
  });

  // Request logging & strict no-cache for dynamic API responses
  // Allow bundled Capacitor APK (https://localhost / capacitor://localhost) to talk to live /api and /uploads
  const isAllowedCorsOrigin = (origin: string): boolean => {
    if (!origin) return false;
    if (
      origin === "https://localhost" ||
      origin === "http://localhost" ||
      origin === "capacitor://localhost" ||
      origin === "ionic://localhost" ||
      origin === "https://lionchat00.ai.studio"
    ) {
      return true;
    }
    if (/^https?:\/\/localhost(?::\d+)?$/i.test(origin)) return true;
    if (/^https:\/\/[a-z0-9-]+\.ai\.studio$/i.test(origin)) return true;
    return false;
  };
  app.use((req, res, next) => {
    const origin = typeof req.headers.origin === "string" ? req.headers.origin : "";
    const isApiOrUploads = req.url.startsWith("/api/") || req.url.startsWith("/uploads/");
    if (isApiOrUploads && isAllowedCorsOrigin(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization, Range, X-Device-Id, X-Requested-With, X-Idempotency-Key, X-Actor-Name, X-Track-Title, X-Track-Id, X-File-Ext, X-Queue-Only, X-Total-Size, X-Is-Final, X-Duration-Sec, X-Stream-Token, X-Chunk-Offset"
      );
      res.setHeader(
        "Access-Control-Expose-Headers",
        "Content-Range, Accept-Ranges, Content-Length, Content-Type"
      );
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
      res.setHeader("Access-Control-Max-Age", "86400");
      if (req.method === "OPTIONS") {
        return res.status(204).end();
      }
    }
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    if (req.url.startsWith("/api/")) {
      if (!isProdRuntime || (!req.url.includes("/heartbeat") && req.url !== "/api/health")) {
        console.log(`[Server] ${req.method} ${req.url}`);
      }
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
    }
    next();
  });

  // Self-hosted in-memory state + atomic local JSON persistence (unlimited reads/writes)
  let roomsStore: any[] = [];
  let globalThemeStore = "standard";
  let serverConfigMutated = false;

  const REMOVED_EXTERNAL_GAME_IDS = new Set([
    "dragon_tiger", "rocket_rush", "party_roulette", "teen_patti", "lucky_drop",
    "ludo", "fortune_choice", "camel_racing", "horse_racing", "car_racing",
    "greedy_dragon", "greedy", "crazy_fruit", "greedy_sweets", "greedy_love",
    "greedy_snacks", "greedy_gifts", "thunder_temple", "lucky777", "lucky_gem",
    "jackpot_slots", "jungle_crown", "pyramid_moon",
  ]);
  const DEFAULT_ORIGINAL_BUTTONS = [
    { id: "sky_throne", name: "عرش السماء ⚡", image: "/assets/games/sky_throne/cover.jpg" },
    { id: "slots_spin", name: "سبين SLOTS 🎰", image: "/assets/games/slots_spin_cover.jpg" },
    { id: "fruit_grid", name: "Fruit 🍓", image: "/assets/games/fruit_cover.webp" },
    { id: "bear_feast", name: "وليمة الدب 🐻", image: "/assets/games/bear_feast_cover.webp" },
    { id: "fishing", name: "صيد السمك ⚓", image: "" },
    { id: "fruit77", name: "Fruit77", image: "" },
    { id: "rsg_crash", name: "كراش 🚀", image: "/rsg-games/crash_icon.png" },
    { id: "rsg_coinflip", name: "العملة 🪙", image: "/rsg-games/coinflip_icon.png" },
    { id: "rsg_keno", name: "كينو 🎱", image: "/rsg-games/keno_icon.png" },
  ];
  let customButtonsStore: any[] = [...DEFAULT_ORIGINAL_BUTTONS];
  let slotsJackpotPoolStore: number = 1548340855;

  let customEmojisStore: any[] = [...DEFAULT_UNIFIED_FLUENT_EMOJIS];
  let customEntrancesStore: StoreEntranceItem[] = [];

  let roomDetailsStore: Record<number, {
    id: number;
    messages: any[];
    lockedSeats: number[];
    seatOccupants: Record<number, any>;
    seatSeq?: number;
    background?: string;
    mutedUserIds?: string[];
    micRequests?: Array<{ userId: number | string; name: string; avatar: string; level: number; requestedAt: number }>;
    seatCharms?: Record<number, number>;
    roomHeat?: number;
    kickedUsers?: Record<string, number>;
    bannedUserIds?: number[];
    chatMutedUserIds?: number[];
    groupGame?: any;
    pkBattle?: { active: boolean; redScore: number; blueScore: number; endsAt: number; startedBy: string; durationSec: number } | null;
    musicState?: {
      trackId: string;
      title: string;
      url: string;
      isPlaying: boolean;
      startedAt: number;
      pausedAtSec: number;
      durationSec?: number;
      volume?: number;
      addedById: number | string;
      addedByName: string;
      updatedAt: number;
      isRelay?: boolean;
    } | null;
    musicPlaylist?: Array<{
      trackId: string;
      title: string;
      url: string;
      addedById: number | string;
      addedByName: string;
      addedAt: number;
      isRelay?: boolean;
      mimeType?: string;
      size?: number;
      durationSec?: number;
    }>;
    totalSupportCoins?: number;
    supportBuckets?: {
      hourly?: Record<string, Record<string, { userId: number | string; name: string; avatar: string; level: number; vipLevel?: number; country?: string; equippedFrameId?: string; totalCoins: number; lastGiftAt: number }>>;
      daily: Record<string, Record<string, { userId: number | string; name: string; avatar: string; level: number; vipLevel?: number; country?: string; equippedFrameId?: string; totalCoins: number; lastGiftAt: number }>>;
      weekly: Record<string, Record<string, { userId: number | string; name: string; avatar: string; level: number; vipLevel?: number; country?: string; equippedFrameId?: string; totalCoins: number; lastGiftAt: number }>>;
      monthly: Record<string, Record<string, { userId: number | string; name: string; avatar: string; level: number; vipLevel?: number; country?: string; equippedFrameId?: string; totalCoins: number; lastGiftAt: number }>>;
    };
    weeklyClaims?: Record<string, {
      weekKey: string;
      claimedAt: number;
      lastClaimedAt?: number;
      weeklySupportCoins: number;
      rewardCoins: number;
      claimedCoins?: number;
      history?: Array<{
        claimedAt: number;
        amount: number;
        recipientId: number | string;
        recipientName: string;
      }>;
    }>;
    rocketState?: any;
    luckyBags?: any[];
    luckyBagHistory?: any[];
  }> = {};

  function getRoomSupportKeys(ts: number = Date.now()) {
    const d = new Date(ts);
    const year = d.getUTCFullYear();
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    const hour = String(d.getUTCHours()).padStart(2, '0');
    const hourKey = `${year}-${month}-${day}-H${hour}`;
    const dayKey = `${year}-${month}-${day}`;
    const monthKey = `${year}-${month}`;

    const tmp = new Date(Date.UTC(year, d.getUTCMonth(), d.getUTCDate()));
    const dayNum = tmp.getUTCDay() || 7;
    tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
    const weekKey = `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;

    return { hourKey, dayKey, weekKey, monthKey };
  }

  function pruneBucketMap(map: Record<string, any>, maxKeys: number) {
    const keys = Object.keys(map).sort();
    if (keys.length <= maxKeys) return;
    const toDelete = keys.slice(0, keys.length - maxKeys);
    for (const k of toDelete) {
      delete map[k];
    }
  }

  function findRegisteredUserById(userId: any) {
    if (userId === undefined || userId === null || userId === '') return undefined;
    const uStr = String(userId).trim();
    if (!uStr) return undefined;
    const map = getRegisteredUserByIdMap();
    const hit = map.get(uStr);
    if (hit) return hit;
    return undefined;
  }

  function isRoomModerator(roomMeta: any, userId: any): boolean {
    if (userId === undefined || userId === null || userId === '') return false;
    const uStr = String(userId);
    if (Number(uStr) === OWNER_USER_ID) return true;
    if (roomMeta && String(roomMeta.ownerId) === uStr) return true;
    if (roomMeta && Array.isArray(roomMeta.adminIds) && roomMeta.adminIds.some((id: any) => String(id) === uStr)) return true;
    const regUser = findRegisteredUserById(uStr);
    if (
      regUser &&
      (regUser.role === 'owner' ||
        hasStaffPermission(regUser, 'canKickMuteRoom') ||
        hasStaffPermission(regUser, 'canManageRooms'))
    ) {
      return true;
    }
    return false;
  }

  const ROCKET_TIERS_CONFIG = [
    {
      level: 1,
      key: "green",
      name: "الصاروخ الزمردي",
      targetCoins: 15_000_000,
      rank1: { label: "طائر العنقاء الناري 🔥", entranceId: "ent_baby_phoenix", coins: 1_200_000, diamonds: 0 },
      rank2: { label: "أجنحة النور الذهبية 🖼️", frameId: "svga_violet_scroll", coins: 700_000, diamonds: 0 },
      rank3: { label: "سهم كيوبيد 💘", coins: 400_000, diamonds: 0 },
      rank4: { label: "صندوق الكوينز الكبير 🪙", coins: 220_000, diamonds: 0 },
      participant: { label: "حزمة كوينز الصاروخ الزمردي 🪙", coins: 100_000, diamonds: 0 }
    },
    {
      level: 2,
      key: "blue",
      name: "الصاروخ الياقوتي",
      targetCoins: 35_000_000,
      rank1: { label: "المركبة الفضائية الذهبية 🛸", entranceId: "ent_golden_ufo", coins: 2_800_000, diamonds: 0 },
      rank2: { label: "أجنحة السماء الياقوتية 🖼️", frameId: "svga_celestial_ribbon", coins: 1_600_000, diamonds: 0 },
      rank3: { label: "طاحونة الحظ ✨", coins: 900_000, diamonds: 0 },
      rank4: { label: "صندوق الكوينز الكبير 🪙", coins: 500_000, diamonds: 0 },
      participant: { label: "حزمة كوينز الصاروخ الياقوتي 🪙", coins: 220_000, diamonds: 0 }
    },
    {
      level: 3,
      key: "pink",
      name: "الصاروخ الوردي",
      targetCoins: 75_000_000,
      rank1: { label: "فيراري القرمزية الفاخرة 🏎️", entranceId: "ent_crimson_ferrari", coins: 6_000_000, diamonds: 0 },
      rank2: { label: "أجنحة التاج الإمبراطوري 🖼️", frameId: "pack_golden_crown_wing", coins: 3_400_000, diamonds: 0 },
      rank3: { label: "مدينة الحلوى 🎡", coins: 1_900_000, diamonds: 0 },
      rank4: { label: "صندوق الكوينز الكبير 🪙", coins: 1_000_000, diamonds: 0 },
      participant: { label: "حزمة كوينز الصاروخ الوردي 🪙", coins: 450_000, diamonds: 0 }
    },
    {
      level: 4,
      key: "purple",
      name: "الصاروخ البنفسجي الملكي",
      targetCoins: 150_000_000,
      rank1: { label: "لامبورغيني الذهبية 🚘", entranceId: "ent_gold_lambo", coins: 12_000_000, diamonds: 0 },
      rank2: { label: "الأسد الزائر وتاج الملوك 🖼️", frameId: "pack_lion_king_crown", coins: 6_500_000, diamonds: 0 },
      rank3: { label: "قصر الأحلام الملكي 🏰", coins: 3_600_000, diamonds: 0 },
      rank4: { label: "صندوق الكوينز الكبير 🪙", coins: 2_000_000, diamonds: 0 },
      participant: { label: "حزمة كوينز الصاروخ البنفسجي 🪙", coins: 900_000, diamonds: 0 }
    },
    {
      level: 5,
      key: "gold",
      name: "صاروخ الملاك الذهبي",
      targetCoins: 300_000_000,
      rank1: { label: "التنين السماوي بين الغيوم 🐉", entranceId: "ent_cloud_dragon", coins: 25_000_000, diamonds: 0 },
      rank2: { label: "شعار التنين الإمبراطوري 🖼️", frameId: "svga_royal_dragon", coins: 13_000_000, diamonds: 0 },
      rank3: { label: "التاج الإمبراطوري 👑", coins: 7_500_000, diamonds: 0 },
      rank4: { label: "صندوق الكوينز الكبير 🪙", coins: 4_200_000, diamonds: 0 },
      participant: { label: "حزمة كوينز صاروخ الملاك 🪙", coins: 1_800_000, diamonds: 0 }
    }
  ];

  const ROCKET_COUNTDOWN_MS = 12_000;
  const rocketCountdownTimers = new Map<number, ReturnType<typeof setTimeout>>();

  // Daily reset at 23:00 GMT+3 => +4h shifts 23:00 GMT+3 to 00:00 UTC next day
  function getRocketDayKey(nowMs: number = Date.now()) {
    return new Date(nowMs + 4 * 3600_000).toISOString().slice(0, 10);
  }

  function ensureRocketState(detail: any, nowMs: number = Date.now()) {
    const dayKey = getRocketDayKey(nowMs);
    if (!detail.rocketState || typeof detail.rocketState !== "object" || detail.rocketState.dayKey !== dayKey) {
      detail.rocketState = {
        dayKey,
        level: 1,
        currentCoins: 0,
        targetCoins: ROCKET_TIERS_CONFIG[0].targetCoins,
        launchedCount: 0,
        countdownEndsAt: null,
        pendingLevel: null,
        cycleContributors: {},
        lastExplosion: null,
        updatedAt: nowMs
      };
    } else {
      const rs = detail.rocketState;
      const lvl = Math.min(5, Math.max(1, Math.floor(Number(rs.level) || 1)));
      const tierCfg = ROCKET_TIERS_CONFIG[lvl - 1] || ROCKET_TIERS_CONFIG[0];
      rs.level = lvl;
      rs.targetCoins = tierCfg.targetCoins;
      if (typeof rs.currentCoins !== "number" || isNaN(rs.currentCoins) || rs.currentCoins < 0) rs.currentCoins = 0;
      if (typeof rs.launchedCount !== "number" || isNaN(rs.launchedCount)) rs.launchedCount = 0;
      if (!rs.cycleContributors || typeof rs.cycleContributors !== "object") rs.cycleContributors = {};
      if (typeof rs.countdownEndsAt !== "number" || !Number.isFinite(rs.countdownEndsAt)) {
        rs.countdownEndsAt = null;
        rs.pendingLevel = null;
        delete rs.pendingTriggeredByName;
      } else if (rs.countdownEndsAt <= nowMs && !rocketCountdownTimers.has(Number(detail.id || 0))) {
        rs.countdownEndsAt = null;
        rs.pendingLevel = null;
        delete rs.pendingTriggeredByName;
      }
    }
    return detail.rocketState;
  }

  function buildActiveRocketBannerForRoom(
    roomIdNum: number,
    triggeredByName?: string,
    nowMs: number = Date.now()
  ) {
    const rDetail = roomDetailsStore[roomIdNum];
    if (!rDetail?.rocketState) return null;
    const rs = ensureRocketState(rDetail, nowMs);
    if (!rs.countdownEndsAt || rs.countdownEndsAt <= nowMs) return null;
    const lvl = Math.min(5, Math.max(1, Number(rs.pendingLevel || rs.level || 1)));
    const tierCfg = ROCKET_TIERS_CONFIG[lvl - 1] || ROCKET_TIERS_CONFIG[0];
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomIdNum);
    return {
      id: `rocket-banner-${roomIdNum}-${tierCfg.level}-${rs.countdownEndsAt}`,
      roomId: String(roomIdNum),
      roomName: roomMeta?.name || `غرفة #${roomIdNum}`,
      roomCover: roomMeta?.image || "",
      level: tierCfg.level,
      tierName: tierCfg.name,
      tierKey: tierCfg.key,
      targetCoins: tierCfg.targetCoins,
      triggeredByName: rs.pendingTriggeredByName || triggeredByName || "عضو",
      countdownEndsAt: rs.countdownEndsAt,
      serverNow: nowMs
    };
  }

  function executeRoomRocketExplosion(roomIdNum: number, fallbackTriggeredByName: string = "عضو") {
    const prevTimer = rocketCountdownTimers.get(roomIdNum);
    if (prevTimer) clearTimeout(prevTimer);
    rocketCountdownTimers.delete(roomIdNum);

    const now = Date.now();
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomIdNum);
    const rDetail = ensureRoomDetail(roomIdNum, roomMeta);
    const rocketState = ensureRocketState(rDetail, now);
    const triggeredByName = rocketState.pendingTriggeredByName || fallbackTriggeredByName || "عضو";
    rocketState.countdownEndsAt = null;
    rocketState.pendingLevel = null;
    delete rocketState.pendingTriggeredByName;

    if (rocketState.currentCoins < rocketState.targetCoins) {
      broadcastGlobalWs({ type: "room-rocket-banner-ended", roomId: String(roomIdNum) });
      broadcastRoomEvent(roomIdNum, {
        type: "room-details-updated",
        roomId: String(roomIdNum),
        serverNow: now,
        detail: rDetail
      });
      return;
    }

    const tierIdx = Math.min(4, Math.max(0, (rocketState.level || 1) - 1));
    const tierCfg = ROCKET_TIERS_CONFIG[tierIdx];
    rocketState.currentCoins = Math.max(0, rocketState.currentCoins - tierCfg.targetCoins);
    rocketState.launchedCount = (rocketState.launchedCount || 0) + 1;

    // Build ranked recipient list: top cycle supporters first, then all live room participants (including banner joiners)
    const candidateMap = new Map<string, {
      userId: number | string;
      name: string;
      avatar: string;
      supportCoins: number;
      lastAt: number;
    }>();

    const liveParticipants = getRoomParticipants(roomIdNum);
    for (const p of liveParticipants) {
      if (!p || p.id === undefined) continue;
      const pKey = String(p.id);
      const contrib = rocketState.cycleContributors[pKey];
      candidateMap.set(pKey, {
        userId: p.id,
        name: contrib?.name || p.name || `عضو #${pKey}`,
        avatar: contrib?.avatar || p.avatar || "",
        supportCoins: contrib?.coins || 0,
        lastAt: contrib?.lastAt || now
      });
    }

    for (const [cKey, cVal] of Object.entries(rocketState.cycleContributors)) {
      if (!candidateMap.has(cKey) && cVal) {
        candidateMap.set(cKey, {
          userId: (cVal as any).userId,
          name: (cVal as any).name || `عضو #${cKey}`,
          avatar: (cVal as any).avatar || "",
          supportCoins: (cVal as any).coins || 0,
          lastAt: (cVal as any).lastAt || now
        });
      }
    }

    const rankedRecipients = Array.from(candidateMap.values()).sort((a, b) => {
      if (b.supportCoins !== a.supportCoins) return b.supportCoins - a.supportCoins;
      return a.lastAt - b.lastAt;
    });

    const awards: any[] = [];
    const awardedUserUpdates: any[] = [];

    rankedRecipients.forEach((rec, idx) => {
      const rank = idx + 1;
      let rewardLabel = tierCfg.participant.label;
      let rewardCoins = tierCfg.participant.coins;
      let rewardDiamonds = tierCfg.participant.diamonds;
      let rewardFrameId: string | null = null;
      let rewardEntranceId: string | null = null;

      if (rank === 1) {
        rewardLabel = tierCfg.rank1.label;
        rewardCoins = tierCfg.rank1.coins;
        rewardDiamonds = tierCfg.rank1.diamonds;
        rewardEntranceId = tierCfg.rank1.entranceId || null;
      } else if (rank === 2) {
        rewardLabel = tierCfg.rank2.label;
        rewardCoins = tierCfg.rank2.coins;
        rewardDiamonds = tierCfg.rank2.diamonds;
        rewardFrameId = tierCfg.rank2.frameId || null;
      } else if (rank === 3) {
        rewardLabel = tierCfg.rank3.label;
        rewardCoins = tierCfg.rank3.coins;
        rewardDiamonds = tierCfg.rank3.diamonds;
      } else if (rank === 4) {
        rewardLabel = tierCfg.rank4.label;
        rewardCoins = tierCfg.rank4.coins;
        rewardDiamonds = tierCfg.rank4.diamonds;
      } else if (rank <= 12) {
        const stepDown = Math.max(0.35, 1 - (rank - 5) * 0.08);
        rewardCoins = Math.max(5000, Math.floor(tierCfg.participant.coins * stepDown));
        rewardDiamonds = Math.max(0, Math.floor((tierCfg.participant.diamonds || 0) * stepDown));
      } else {
        // Late joiners / large rooms still get a real chance to win coins from the explosion
        if (Math.random() > 0.8) {
          return;
        }
        const stepDown = Math.max(0.18, 0.42 - (rank - 13) * 0.025);
        rewardCoins = Math.max(5000, Math.floor(tierCfg.participant.coins * stepDown));
        rewardDiamonds = 0;
      }

      const recIdStr = String(rec.userId);
      const uIdx = registeredUsersStore.findIndex(
        (u: any) => u && u.user && String(u.user.id) === recIdStr
      );
      if (uIdx !== -1) {
        const targetEntry = registeredUsersStore[uIdx];
        const recIdNum = Number(targetEntry.user.id);
        const curDiamonds = typeof targetEntry.user.diamonds === "number" ? targetEntry.user.diamonds : 0;
        const curCharismaXp = typeof targetEntry.user.charismaXp === "number" ? targetEntry.user.charismaXp : curDiamonds;
        const rOps: Array<Parameters<typeof economyDb.applyAtomicBatch>[0][number]> = [];
        if (rewardCoins > 0) {
          rOps.push({
            userId: recIdNum,
            currency: 'coins',
            delta: rewardCoins,
            reason: 'rocket_explosion_reward',
            refType: 'rocket',
            refId: `${roomIdNum}:L${rocketState.level || rank}:${now}`,
            actorUserId: null,
            seedCoins: getUserSeedCoins(targetEntry.user),
            seedDiamonds: getUserSeedDiamonds(targetEntry.user),
            meta: { rank, roomId: roomIdNum },
          });
        }
        if (rewardDiamonds > 0) {
          rOps.push({
            userId: recIdNum,
            currency: 'diamonds',
            delta: rewardDiamonds,
            reason: 'rocket_explosion_reward',
            refType: 'rocket',
            refId: `${roomIdNum}:L${rocketState.level || rank}:${now}`,
            actorUserId: null,
            seedCoins: getUserSeedCoins(targetEntry.user),
            seedDiamonds: getUserSeedDiamonds(targetEntry.user),
            meta: { rank, roomId: roomIdNum },
          });
        }
        if (rOps.length > 0) {
          const rTx = economyDb.applyAtomicBatch(rOps);
          const rw = rTx.wallets.get(recIdNum);
          if (rw) {
            syncWalletToUserEntry(targetEntry, rw);
          }
        }
        targetEntry.user.charismaXp = curCharismaXp + rewardDiamonds;
        targetEntry.user.charismaLevel = calculateLevelFromXp(targetEntry.user.charismaXp);

        if (rewardFrameId) {
          const ownedF: string[] = Array.isArray(targetEntry.user.ownedFrameIds)
            ? [...targetEntry.user.ownedFrameIds]
            : [];
          if (!ownedF.includes(rewardFrameId)) ownedF.push(rewardFrameId);
          targetEntry.user.ownedFrameIds = ownedF;
        }
        if (rewardEntranceId) {
          const ownedE: string[] = Array.isArray(targetEntry.user.ownedEntranceIds)
            ? [...targetEntry.user.ownedEntranceIds]
            : [];
          if (!ownedE.includes(rewardEntranceId)) ownedE.push(rewardEntranceId);
          targetEntry.user.ownedEntranceIds = ownedE;
        }
        targetEntry.user.updatedAt = now;
        targetEntry.updatedAt = now;
        registeredUsersStore[uIdx] = { ...normalizeUserEntry(targetEntry), updatedAt: now };
        awardedUserUpdates.push(registeredUsersStore[uIdx]);
      }

      awards.push({
        rank,
        userId: rec.userId,
        name: rec.name,
        avatar: rec.avatar,
        supportCoins: rec.supportCoins,
        rewardLabel,
        coins: rewardCoins,
        diamonds: rewardDiamonds,
        frameId: rewardFrameId,
        entranceId: rewardEntranceId
      });
    });

    const explosionPayload = {
      id: `rocket-exp-${roomIdNum}-${tierCfg.level}-${now}`,
      roomId: String(roomIdNum),
      level: tierCfg.level,
      tierName: tierCfg.name,
      tierKey: tierCfg.key,
      targetCoins: tierCfg.targetCoins,
      triggeredByName,
      awards,
      timestamp: now
    };

    rocketState.lastExplosion = explosionPayload;
    rocketState.level = tierCfg.level >= 5 ? 1 : tierCfg.level + 1;
    rocketState.targetCoins = ROCKET_TIERS_CONFIG[rocketState.level - 1].targetCoins;
    rocketState.cycleContributors = {};
    rocketState.updatedAt = now;

    const winnerSummary = awards
      .slice(0, 3)
      .map((a) => `#${a.rank} ${a.name} (${a.rewardLabel})`)
      .join(" · ");
    rDetail.messages.unshift({
      id: `rocket-msg-${now}`,
      senderName: "المنسق الملكي",
      text: `🚀 انفجر ${tierCfg.name} في الغرفة! تم توزيع الجوائز على ${awards.length} مشاركين: ${winnerSummary}`,
      timestamp: now
    });
    if (rDetail.messages.length > 50) rDetail.messages = rDetail.messages.slice(0, 50);

    broadcastGlobalWs({ type: "room-rocket-banner-ended", roomId: String(roomIdNum) });

    broadcastRoomEvent(roomIdNum, {
      type: "room-rocket-exploded",
      roomId: String(roomIdNum),
      explosion: explosionPayload,
      rocketState,
      serverNow: now
    });

    broadcastRoomEvent(roomIdNum, {
      type: "room-details-updated",
      roomId: String(roomIdNum),
      serverNow: now,
      detail: rDetail
    });

    for (const updatedRec of awardedUserUpdates) {
      broadcastGlobalWs({
        type: "user-recharged",
        userId: updatedRec.user.id,
        balance: updatedRec.user.gifts,
        diamonds: updatedRec.user.diamonds || 0,
        wealthXp: updatedRec.user.wealthXp || 0,
        wealthLevel: updatedRec.user.wealthLevel || 1,
        charismaXp: updatedRec.user.charismaXp || 0,
        charismaLevel: updatedRec.user.charismaLevel || 1,
        updatedAt: now,
        user: updatedRec.user
      });
    }

    scheduleLocalBackup();

    if (rocketState.currentCoins >= rocketState.targetCoins) {
      setTimeout(() => {
        startRoomRocketCountdown(roomIdNum, triggeredByName);
      }, 6500);
    }
  }

  function startRoomRocketCountdown(roomIdNum: number, triggeredByName: string = "عضو"): boolean {
    const now = Date.now();
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomIdNum);
    const rDetail = ensureRoomDetail(roomIdNum, roomMeta);
    const rocketState = ensureRocketState(rDetail, now);

    if (rocketCountdownTimers.has(roomIdNum) || (rocketState.countdownEndsAt && rocketState.countdownEndsAt > now)) {
      return false;
    }
    if (rocketState.currentCoins < rocketState.targetCoins) {
      return false;
    }

    const tierIdx = Math.min(4, Math.max(0, (rocketState.level || 1) - 1));
    const tierCfg = ROCKET_TIERS_CONFIG[tierIdx];
    rocketState.countdownEndsAt = now + ROCKET_COUNTDOWN_MS;
    rocketState.pendingLevel = tierCfg.level;
    rocketState.pendingTriggeredByName = triggeredByName || "عضو";
    rocketState.updatedAt = now;

    const bannerPayload = buildActiveRocketBannerForRoom(roomIdNum, rocketState.pendingTriggeredByName, now);
    if (bannerPayload) {
      broadcastGlobalWs({
        type: "room-rocket-banner",
        banner: bannerPayload
      });
    }

    broadcastRoomEvent(roomIdNum, {
      type: "room-details-updated",
      roomId: String(roomIdNum),
      serverNow: now,
      detail: rDetail
    });

    const timer = setTimeout(() => {
      executeRoomRocketExplosion(roomIdNum, rocketState.pendingTriggeredByName || "عضو");
    }, ROCKET_COUNTDOWN_MS);
    rocketCountdownTimers.set(roomIdNum, timer);
    return true;
  }

  const LUCKY_BAG_ALLOWED_COINS = [100_000, 1_000_000, 5_000_000, 20_000_000, 50_000_000, 100_000_000];
  const LUCKY_BAG_ALLOWED_SLOTS = [10, 20, 30, 50, 70, 100];
  const LUCKY_BAG_COUNTDOWN_MS = 60_000;
  const LUCKY_BAG_CLAIM_WINDOW_MS = 30_000;
  const luckyBagUnlockTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const luckyBagExpiryTimers = new Map<string, ReturnType<typeof setTimeout>>();

  function computeLuckyBagLuckiestUserId(claims: any[]): number | string | null {
    if (!Array.isArray(claims) || claims.length === 0) return null;
    let best = claims[0];
    for (const c of claims) {
      if ((Number(c?.amount) || 0) > (Number(best?.amount) || 0)) {
        best = c;
      }
    }
    return best?.userId ?? null;
  }

  function syncLuckyBagToHistory(detail: any, bag: any) {
    if (!Array.isArray(detail.luckyBagHistory)) detail.luckyBagHistory = [];
    const idx = detail.luckyBagHistory.findIndex((h: any) => h && h.id === bag.id);
    const snapshot = {
      ...bag,
      claims: Array.isArray(bag.claims) ? [...bag.claims] : [],
    };
    if (idx === -1) {
      detail.luckyBagHistory.unshift(snapshot);
      if (detail.luckyBagHistory.length > 30) {
        detail.luckyBagHistory = detail.luckyBagHistory.slice(0, 30);
      }
    } else {
      detail.luckyBagHistory[idx] = snapshot;
    }
  }

  function buildActiveLuckyBagBannerForRoom(roomIdNum: number, nowMs: number = Date.now()) {
    const detail = roomDetailsStore[roomIdNum];
    if (!detail || !Array.isArray(detail.luckyBags) || detail.luckyBags.length === 0) return null;
    const activeBags = detail.luckyBags.filter(
      (b: any) =>
        b &&
        b.status !== 'expired' &&
        b.status !== 'finished' &&
        b.expiresAt > nowMs &&
        (b.claims?.length || 0) < b.totalSlots &&
        b.remainingCoins > 0
    );
    if (activeBags.length === 0) return null;
    const latest = activeBags[activeBags.length - 1];
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomIdNum);
    return {
      id: `lucky-banner-${latest.id}`,
      bagId: latest.id,
      roomId: String(roomIdNum),
      roomName: roomMeta?.name || `غرفة #${roomIdNum}`,
      roomCover: roomMeta?.image || "",
      senderId: latest.senderId,
      senderName: latest.senderName,
      senderAvatar: latest.senderAvatar,
      totalCoins: latest.totalCoins,
      totalSlots: latest.totalSlots,
      activeCount: activeBags.length,
      createdAt: latest.createdAt,
      unlockAt: latest.unlockAt,
      expiresAt: latest.expiresAt,
      serverNow: nowMs,
    };
  }

  function finalizeExpiredLuckyBags(detail: any, nowMs: number = Date.now(), emitUpdates: boolean = false) {
    if (!detail) return false;
    if (!Array.isArray(detail.luckyBags)) detail.luckyBags = [];
    if (!Array.isArray(detail.luckyBagHistory)) detail.luckyBagHistory = [];

    let changed = false;
    const remainingActive: any[] = [];
    const refundedUsers: any[] = [];

    for (const bag of detail.luckyBags) {
      if (!bag) continue;
      if (bag.status === 'countdown' && nowMs >= bag.unlockAt && nowMs < bag.expiresAt) {
        bag.status = 'open';
        changed = true;
      }
      const isDepleted = (bag.claims?.length || 0) >= bag.totalSlots || bag.remainingCoins <= 0;
      const isPastExpiry = nowMs >= bag.expiresAt;

      if (isDepleted || isPastExpiry || bag.status === 'finished' || bag.status === 'expired') {
        if (bag.status !== 'finished' && bag.status !== 'expired') {
          bag.status = isDepleted ? 'finished' : 'expired';
          changed = true;
        }
        if (isPastExpiry && bag.remainingCoins > 0 && !bag.refundedCoins) {
          const refundAmount = Math.max(0, Math.floor(bag.remainingCoins));
          bag.refundedCoins = refundAmount;
          bag.remainingCoins = 0;
          changed = true;

          const senderIdx = registeredUsersStore.findIndex(
            (u: any) => u && u.user && String(u.user.id) === String(bag.senderId)
          );
          if (senderIdx !== -1 && refundAmount > 0) {
            const entry = registeredUsersStore[senderIdx];
            const senderIdNum = Number(entry.user.id);
            const refundIdem = `rlbag_refund:${bag.id}`;
            const refundTx = economyDb.applyAtomicBatch(
              [{
                userId: senderIdNum,
                currency: 'coins',
                delta: refundAmount,
                reason: 'room_lucky_bag_refund',
                refType: 'room_lucky_bag',
                refId: String(bag.id),
                actorUserId: null,
                idempotencyKey: refundIdem,
                seedCoins: getUserSeedCoins(entry.user),
                seedDiamonds: getUserSeedDiamonds(entry.user),
              }],
              { key: refundIdem, userId: senderIdNum, endpoint: 'internal:room_lucky_bag_refund' }
            );
            const rw = refundTx.wallets.get(senderIdNum);
            if (rw) {
              syncWalletToUserEntry(entry, rw);
              economyDb.saveIdempotency(refundIdem, senderIdNum, 'internal:room_lucky_bag_refund', { refunded: refundAmount, balance: rw.coins });
            }
            entry.updatedAt = nowMs;
            entry.user.updatedAt = nowMs;
            registeredUsersStore[senderIdx] = { ...normalizeUserEntry(entry), updatedAt: nowMs };
            refundedUsers.push(registeredUsersStore[senderIdx]);
          }
        }
        bag.luckiestUserId = computeLuckyBagLuckiestUserId(bag.claims);
        syncLuckyBagToHistory(detail, bag);
        const uT = luckyBagUnlockTimers.get(bag.id);
        if (uT) {
          clearTimeout(uT);
          luckyBagUnlockTimers.delete(bag.id);
        }
        const eT = luckyBagExpiryTimers.get(bag.id);
        if (eT) {
          clearTimeout(eT);
          luckyBagExpiryTimers.delete(bag.id);
        }
        changed = true;
      } else {
        syncLuckyBagToHistory(detail, bag);
        remainingActive.push(bag);
      }
    }

    if (remainingActive.length !== detail.luckyBags.length) {
      detail.luckyBags = remainingActive;
      changed = true;
    }

    if (changed && emitUpdates) {
      const roomIdNum = Number(detail.id);
      scheduleLocalBackup();
      for (const updatedRec of refundedUsers) {
        broadcastGlobalWs({
          type: "user-recharged",
          userId: updatedRec.user.id,
          balance: updatedRec.user.gifts,
          diamonds: updatedRec.user.diamonds || 0,
          wealthXp: updatedRec.user.wealthXp || 0,
          wealthLevel: updatedRec.user.wealthLevel || 1,
          charismaXp: updatedRec.user.charismaXp || 0,
          charismaLevel: updatedRec.user.charismaLevel || 1,
          updatedAt: nowMs,
          user: updatedRec.user,
        });
      }
      broadcastRoomEvent(roomIdNum, {
        type: "room-lucky-bag-updated",
        roomId: String(roomIdNum),
        luckyBags: detail.luckyBags,
        luckyBagHistory: detail.luckyBagHistory,
        serverNow: nowMs,
      });
      broadcastRoomEvent(roomIdNum, {
        type: "room-details-updated",
        roomId: String(roomIdNum),
        serverNow: nowMs,
        detail,
      });
      if (detail.luckyBags.length === 0) {
        broadcastGlobalWs({
          type: "room-lucky-bag-banner-ended",
          roomId: String(roomIdNum),
        });
      }
    }

    return changed;
  }

  function scheduleLuckyBagLifecycle(roomIdNum: number, bag: any) {
    const now = Date.now();
    const prevUnlock = luckyBagUnlockTimers.get(bag.id);
    if (prevUnlock) clearTimeout(prevUnlock);
    const prevExpiry = luckyBagExpiryTimers.get(bag.id);
    if (prevExpiry) clearTimeout(prevExpiry);

    const msToUnlock = Math.max(0, bag.unlockAt - now);
    if (msToUnlock > 0) {
      const uTimer = setTimeout(() => {
        luckyBagUnlockTimers.delete(bag.id);
        const rDetail = roomDetailsStore[roomIdNum];
        if (!rDetail) return;
        const ts = Date.now();
        finalizeExpiredLuckyBags(rDetail, ts, true);
        const target = (rDetail.luckyBags || []).find((b: any) => b.id === bag.id);
        if (target && target.status === 'countdown') {
          target.status = 'open';
          syncLuckyBagToHistory(rDetail, target);
          broadcastRoomEvent(roomIdNum, {
            type: "room-lucky-bag-updated",
            roomId: String(roomIdNum),
            bag: target,
            luckyBags: rDetail.luckyBags,
            luckyBagHistory: rDetail.luckyBagHistory,
            serverNow: ts,
          });
          broadcastRoomEvent(roomIdNum, {
            type: "room-details-updated",
            roomId: String(roomIdNum),
            serverNow: ts,
            detail: rDetail,
          });
        }
      }, msToUnlock + 40);
      luckyBagUnlockTimers.set(bag.id, uTimer);
    }

    const msToExpiry = Math.max(50, bag.expiresAt - now);
    const eTimer = setTimeout(() => {
      luckyBagExpiryTimers.delete(bag.id);
      const rDetail = roomDetailsStore[roomIdNum];
      if (!rDetail) return;
      finalizeExpiredLuckyBags(rDetail, Date.now(), true);
    }, msToExpiry + 60);
    luckyBagExpiryTimers.set(bag.id, eTimer);
  }

  function ensureRoomDetail(roomIdNum: number, roomMeta?: any) {
    if (!roomDetailsStore[roomIdNum]) {
      roomDetailsStore[roomIdNum] = {
        id: roomIdNum,
        messages: [],
        lockedSeats: [],
        seatOccupants: {},
        seatSeq: 0,
        mutedUserIds: [],
        micRequests: [],
        seatCharms: {},
        roomHeat: 0,
        kickedUsers: {},
        bannedUserIds: [],
        chatMutedUserIds: [],
        groupGame: null,
        pkBattle: null,
        musicState: null,
        musicPlaylist: [],
        totalSupportCoins: 0,
        supportBuckets: { hourly: {}, daily: {}, weekly: {}, monthly: {} },
        weeklyClaims: {},
        rocketState: null,
        luckyBags: [],
        luckyBagHistory: [],
        ...(roomMeta?.background ? { background: roomMeta.background } : {})
      };
    } else {
      const d = roomDetailsStore[roomIdNum];
      if (!Array.isArray(d.messages)) d.messages = [];
      if (!Array.isArray(d.lockedSeats)) d.lockedSeats = [];
      if (!d.seatOccupants || typeof d.seatOccupants !== 'object') d.seatOccupants = {};
      if (!Number.isFinite(Number(d.seatSeq))) d.seatSeq = 0;
      if (!Array.isArray(d.mutedUserIds)) d.mutedUserIds = [];
      if (!Array.isArray(d.micRequests)) d.micRequests = [];
      if (!d.seatCharms || typeof d.seatCharms !== 'object') d.seatCharms = {};
      if (typeof d.roomHeat !== 'number') d.roomHeat = 0;
      if (!d.kickedUsers || typeof d.kickedUsers !== 'object') d.kickedUsers = {};
      if (!Array.isArray(d.bannedUserIds)) d.bannedUserIds = [];
      if (!Array.isArray(d.chatMutedUserIds)) d.chatMutedUserIds = [];
      if (d.groupGame === undefined) d.groupGame = null;
      if (d.pkBattle && d.pkBattle.active && Date.now() > d.pkBattle.endsAt) {
        d.pkBattle = { ...d.pkBattle, active: false };
      }
      if (d.musicState === undefined) d.musicState = null;
      if (!Array.isArray(d.musicPlaylist)) d.musicPlaylist = [];
      if (typeof d.totalSupportCoins !== 'number' || isNaN(d.totalSupportCoins)) {
        d.totalSupportCoins = 0;
      }
      if (!d.supportBuckets || typeof d.supportBuckets !== 'object') {
        d.supportBuckets = { hourly: {}, daily: {}, weekly: {}, monthly: {} };
      } else {
        if (!d.supportBuckets.hourly) d.supportBuckets.hourly = {};
        if (!d.supportBuckets.daily) d.supportBuckets.daily = {};
        if (!d.supportBuckets.weekly) d.supportBuckets.weekly = {};
        if (!d.supportBuckets.monthly) d.supportBuckets.monthly = {};
      }
      if (!d.weeklyClaims || typeof d.weeklyClaims !== 'object') d.weeklyClaims = {};
      if (!Array.isArray(d.luckyBags)) d.luckyBags = [];
      if (!Array.isArray(d.luckyBagHistory)) d.luckyBagHistory = [];
    }
    const now = Date.now();
    const maxSeatsLimit = roomMeta?.maxSeats ? Number(roomMeta.maxSeats) : undefined;
    pruneOrphanSeatCharms(roomDetailsStore[roomIdNum], maxSeatsLimit);
    ensureRocketState(roomDetailsStore[roomIdNum], now);
    finalizeExpiredLuckyBags(roomDetailsStore[roomIdNum], now, false);
    for (const activeBag of roomDetailsStore[roomIdNum].luckyBags || []) {
      if (activeBag && !luckyBagExpiryTimers.has(activeBag.id)) {
        scheduleLuckyBagLifecycle(roomIdNum, activeBag);
      }
    }
    return roomDetailsStore[roomIdNum];
  }

  let bannedUsersStore: string[] = [];
  let bannedDevicesStore: string[] = [];
  let lockedRoomIdsStore: number[] = [];
  let globalBroadcastStore = "";
  let bannersStore: any[] = INITIAL_BANNERS;
  let registeredUsersStore: any[] = [];
  let privateMessagesStore: Record<string, any> = {};
  let familiesStore: any[] = [];
  let relationshipsStore: any[] = [];
  let relationshipRequestsStore: any[] = [];
  let appRevenueStore: { privateLuckyBagFeesCoins: number; privateLuckyBagCount: number } = {
    privateLuckyBagFeesCoins: 0,
    privateLuckyBagCount: 0,
  };
  let reportsStore: any[] = [];
  let momentsStore: any[] = [];
  let notificationsStore: Record<string, any[]> = {};
  let roomGroupGamesStore: Record<string, any> = {};
  let migratedUserIdsStore: Record<string, number> = {};
  let deletedUserIdsStore: number[] = [];

  function resolveMigratedUserId(rawId: number): number {
    let cur = Math.floor(Number(rawId) || 0);
    if (!Number.isFinite(cur) || cur <= 0) return 0;
    const seen = new Set<number>();
    for (let i = 0; i < 6; i++) {
      if (seen.has(cur)) break;
      seen.add(cur);
      const next = migratedUserIdsStore[String(cur)];
      if (!next || !Number.isFinite(Number(next)) || Number(next) === cur) break;
      cur = Number(next);
    }
    return cur;
  }

  function recordMigratedUserId(oldId: number, newId: number) {
    const oldNum = Math.floor(Number(oldId) || 0);
    const newNum = Math.floor(Number(newId) || 0);
    if (!oldNum || !newNum || oldNum === newNum) return;
    // Update any prior chains pointing to oldNum so they now point directly to newNum
    for (const [k, v] of Object.entries(migratedUserIdsStore)) {
      if (Number(v) === oldNum) {
        migratedUserIdsStore[k] = newNum;
      }
    }
    migratedUserIdsStore[String(oldNum)] = newNum;
    delete migratedUserIdsStore[String(newNum)];
    deletedUserIdsStore = deletedUserIdsStore.filter((id) => id !== oldNum && id !== newNum);
    const keys = Object.keys(migratedUserIdsStore);
    if (keys.length > 500) {
      for (const k of keys.slice(0, keys.length - 500)) {
        delete migratedUserIdsStore[k];
      }
    }
  }

  function getEffectiveVipLevelServer(u: any): number {
    if (!u) return 0;
    const lvl = Number(u.vipLevel || 0);
    if (!Number.isFinite(lvl) || lvl <= 0) return 0;
    const exp = Number(u.vipExpiresAt || 0);
    if (exp > 0 && Date.now() > exp) return 0;
    return Math.min(MAX_VIP_LEVEL, Math.max(1, Math.floor(lvl)));
  }

  function areUsersBlocked(userAId: number | string, userBId: number | string): boolean {
    const aNum = Number(userAId);
    const bNum = Number(userBId);
    if (!aNum || !bNum || aNum === bNum) return false;
    const aUser = findRegisteredUserById(aNum);
    const bUser = findRegisteredUserById(bNum);
    const aBlocksB = Array.isArray(aUser?.blockedUserIds) && aUser.blockedUserIds.some((id: any) => Number(id) === bNum);
    const bBlocksA = Array.isArray(bUser?.blockedUserIds) && bUser.blockedUserIds.some((id: any) => Number(id) === aNum);
    return Boolean(aBlocksB || bBlocksA);
  }

  function pushNotification(
    targetUserId: number | string,
    payload: {
      kind: 'follow' | 'visit' | 'gift' | 'moment' | 'referral' | 'system' | 'report';
      title: string;
      body: string;
      actorId?: number;
      actorName?: string;
      actorAvatar?: string;
      roomId?: number;
    }
  ) {
    const uidNum = Number(targetUserId);
    if (!uidNum || uidNum <= 0) return null;
    if (payload.actorId && Number(payload.actorId) === uidNum) return null;
    const key = String(uidNum);
    if (!Array.isArray(notificationsStore[key])) notificationsStore[key] = [];
    const notif = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      userId: uidNum,
      kind: payload.kind,
      title: String(payload.title || 'إشعار جديد').slice(0, 80),
      body: String(payload.body || '').slice(0, 200),
      ...(payload.actorId ? { actorId: Number(payload.actorId) } : {}),
      ...(payload.actorName ? { actorName: String(payload.actorName).slice(0, 60) } : {}),
      ...(payload.actorAvatar ? { actorAvatar: String(payload.actorAvatar) } : {}),
      ...(payload.roomId ? { roomId: Number(payload.roomId) } : {}),
      isRead: false,
      createdAt: Date.now(),
    };
    notificationsStore[key].unshift(notif);
    if (notificationsStore[key].length > 60) {
      notificationsStore[key] = notificationsStore[key].slice(0, 60);
    }
    const wsStr = JSON.stringify({ type: "notification:new", userId: uidNum, notification: notif });
    sendToUserPeers(uidNum, wsStr);
    return notif;
  }

  function saveFamilyAvatarImage(rawImage: unknown, familyId: number): string {
    const clean = typeof rawImage === 'string' ? rawImage.trim() : '';
    if (!clean) return 'preset:royal';
    if (clean === 'preset:royal' || clean === 'preset:falcon') return clean;
    if (/^\/uploads\/families\/[a-zA-Z0-9._-]+$/.test(clean)) return clean;
    const match = clean.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (match && clean.length <= 2_500_000) {
      try {
        const ext = match[1] === 'png' ? 'png' : match[1] === 'webp' ? 'webp' : 'jpg';
        const fileName = `family_${familyId}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}.${ext}`;
        const filePath = path.resolve(FAMILIES_AVATARS_DIR, fileName);
        fs.writeFileSync(filePath, Buffer.from(match[2], 'base64'));
        return `/uploads/families/${fileName}`;
      } catch (err) {
        console.error("[Family Avatar Upload Error]", err);
        return 'preset:royal';
      }
    }
    return 'preset:royal';
  }

  function normalizeFamilyRecord(raw: any) {
    if (!raw || typeof raw !== 'object') return null;
    const id = Number(raw.id);
    if (!Number.isFinite(id) || id <= 0) return null;
    const members = Array.isArray(raw.members)
      ? raw.members
          .filter((m: any) => m && m.userId)
          .map((m: any) => ({
            userId: Number(m.userId),
            name: String(m.name || `عضو #${m.userId}`),
            avatar: String(m.avatar || ''),
            level: Math.max(1, Number(m.level) || 1),
            role: m.role === 'owner' || m.role === 'deputy' ? m.role : 'member',
            supportCoins: Math.max(0, Math.floor(Number(m.supportCoins) || 0)),
            joinedAt: Number(m.joinedAt) || Date.now(),
          }))
      : [];
    return {
      id,
      name: String(raw.name || `عائلة #${id}`).trim() || `عائلة #${id}`,
      badge: String(raw.badge || 'PALACE').trim().slice(0, 12) || 'PALACE',
      motto: String(raw.motto || '').trim().slice(0, 160),
      announcement: String(raw.announcement || '').trim().slice(0, 260),
      image: String(raw.image || 'preset:royal'),
      ownerId: Number(raw.ownerId) || (members[0]?.userId ?? 0),
      ownerName: String(raw.ownerName || members[0]?.name || 'القائد'),
      ownerAvatar: String(raw.ownerAvatar || members[0]?.avatar || ''),
      joinMode: raw.joinMode === 'approval' ? 'approval' : 'open',
      supportCoins: Math.max(0, Math.floor(Number(raw.supportCoins) || 0)),
      weeklySupportCoins: Math.max(0, Math.floor(Number(raw.weeklySupportCoins) || 0)),
      periodPoints: raw.periodPoints && typeof raw.periodPoints === 'object' ? {
        dayKey: typeof raw.periodPoints.dayKey === 'string' ? raw.periodPoints.dayKey : getServerDateKey(),
        dayPoints: Math.max(0, Math.floor(Number(raw.periodPoints.dayPoints) || 0)),
        weekKey: typeof raw.periodPoints.weekKey === 'string' ? raw.periodPoints.weekKey : getServerWeekKey(),
        weekPoints: Math.max(0, Math.floor(Number(raw.periodPoints.weekPoints) || 0)),
        monthKey: typeof raw.periodPoints.monthKey === 'string' ? raw.periodPoints.monthKey : getServerMonthKey(),
        monthPoints: Math.max(0, Math.floor(Number(raw.periodPoints.monthPoints) || 0)),
      } : undefined,
      treasuryBonusCoins: Math.max(0, Math.floor(Number(raw.treasuryBonusCoins) || 0)),
      claimedTreasuryCoins: Math.max(0, Math.floor(Number(raw.claimedTreasuryCoins) || 0)),
      members,
      joinRequests: Array.isArray(raw.joinRequests) ? raw.joinRequests : [],
      supportLogs: Array.isArray(raw.supportLogs) ? raw.supportLogs.slice(0, 40) : [],
      moments: Array.isArray(raw.moments) ? raw.moments.slice(0, 60) : [],
      claimedMilestonesByUser:
        raw.claimedMilestonesByUser && typeof raw.claimedMilestonesByUser === 'object'
          ? raw.claimedMilestonesByUser
          : {},
      claimedMissionsByUser:
        raw.claimedMissionsByUser && typeof raw.claimedMissionsByUser === 'object'
          ? raw.claimedMissionsByUser
          : {},
      supportersByUserId:
        raw.supportersByUserId && typeof raw.supportersByUserId === 'object'
          ? raw.supportersByUserId
          : {},
      createdAt: Number(raw.createdAt) || Date.now(),
      updatedAt: Number(raw.updatedAt) || Date.now(),
    };
  }

  function generateUniqueFamilyId(): number {
    for (let attempt = 0; attempt < 80; attempt++) {
      const candidate = Math.floor(100000 + Math.random() * 899999);
      if (!familiesStore.some((f: any) => Number(f.id) === candidate)) {
        return candidate;
      }
    }
    return Math.floor(100000 + (Date.now() % 899999));
  }

  function broadcastFamiliesUpdated() {
    broadcastGlobalWs({
      type: "families-updated",
      families: familiesStore,
    });
  }

  function broadcastRelationshipsUpdated() {
    broadcastGlobalWs({
      type: "relationships-updated",
      relationships: relationshipsStore,
      relationshipRequests: relationshipRequestsStore,
    });
  }

  function buildRelationshipUserSnapshot(u: any) {
    return {
      userId: Number(u?.id || 0),
      name: String(u?.name || `عضو #${u?.id || ''}`).trim(),
      avatar: String(u?.avatar || ''),
      level: Math.max(1, Number(u?.wealthLevel || u?.level || 1)),
      vipLevel: Math.max(0, Number(u?.vipLevel || 0)),
      equippedFrameId: typeof u?.equippedFrameId === 'string' && u.equippedFrameId ? u.equippedFrameId : null,
      gender: u?.gender === 'أنثى' ? 'أنثى' : 'ذكر',
    };
  }

  function normalizeRelationshipRecord(raw: any) {
    if (!raw || typeof raw !== 'object' || !raw.id) return null;
    const validTypes = new Set(['cp', 'bestie', 'sisterhood']);
    if (!validTypes.has(raw.type)) return null;
    const type = raw.type;
    const userAId = Number(raw.userA?.userId || 0);
    const userBId = Number(raw.userB?.userId || 0);
    if (!userAId || !userBId || userAId === userBId) return null;
    return {
      id: String(raw.id),
      type,
      userA: {
        userId: userAId,
        name: String(raw.userA?.name || `عضو #${userAId}`),
        avatar: String(raw.userA?.avatar || ''),
        level: Math.max(1, Number(raw.userA?.level || 1)),
        vipLevel: Math.max(0, Number(raw.userA?.vipLevel || 0)),
        equippedFrameId: raw.userA?.equippedFrameId || null,
        gender: raw.userA?.gender === 'أنثى' ? 'أنثى' : raw.userA?.gender === 'ذكر' ? 'ذكر' : undefined,
      },
      userB: {
        userId: userBId,
        name: String(raw.userB?.name || `عضو #${userBId}`),
        avatar: String(raw.userB?.avatar || ''),
        level: Math.max(1, Number(raw.userB?.level || 1)),
        vipLevel: Math.max(0, Number(raw.userB?.vipLevel || 0)),
        equippedFrameId: raw.userB?.equippedFrameId || null,
        gender: raw.userB?.gender === 'أنثى' ? 'أنثى' : raw.userB?.gender === 'ذكر' ? 'ذكر' : undefined,
      },
      affinityPoints: Math.max(0, Math.floor(Number(raw.affinityPoints) || 0)),
      periodPoints: raw.periodPoints && typeof raw.periodPoints === 'object' ? {
        dayKey: typeof raw.periodPoints.dayKey === 'string' ? raw.periodPoints.dayKey : getServerDateKey(),
        dayPoints: Math.max(0, Math.floor(Number(raw.periodPoints.dayPoints) || 0)),
        weekKey: typeof raw.periodPoints.weekKey === 'string' ? raw.periodPoints.weekKey : getServerWeekKey(),
        weekPoints: Math.max(0, Math.floor(Number(raw.periodPoints.weekPoints) || 0)),
        monthKey: typeof raw.periodPoints.monthKey === 'string' ? raw.periodPoints.monthKey : getServerMonthKey(),
        monthPoints: Math.max(0, Math.floor(Number(raw.periodPoints.monthPoints) || 0)),
      } : undefined,
      lastGreetByUserId: raw.lastGreetByUserId && typeof raw.lastGreetByUserId === 'object' ? raw.lastGreetByUserId : {},
      createdAt: Number(raw.createdAt) || Date.now(),
      updatedAt: Number(raw.updatedAt) || Date.now(),
    };
  }

  function addEntityPeriodPoints(entity: any, field: 'periodPoints' | 'wealthPeriods' | 'charismaPeriods', delta: number) {
    if (!entity || delta <= 0) return;
    const dKey = getServerDateKey();
    const wKey = getServerWeekKey();
    const mKey = getServerMonthKey();
    const prev = entity[field] && typeof entity[field] === 'object' ? entity[field] : {};
    entity[field] = {
      dayKey: dKey,
      dayPoints: (prev.dayKey === dKey ? Math.max(0, Math.floor(Number(prev.dayPoints) || 0)) : 0) + delta,
      weekKey: wKey,
      weekPoints: (prev.weekKey === wKey ? Math.max(0, Math.floor(Number(prev.weekPoints) || 0)) : 0) + delta,
      monthKey: mKey,
      monthPoints: (prev.monthKey === mKey ? Math.max(0, Math.floor(Number(prev.monthPoints) || 0)) : 0) + delta,
    };
  }

  function addRelationshipPeriodPoints(rel: any, delta: number) {
    addEntityPeriodPoints(rel, 'periodPoints', delta);
  }

  function normalizeRelationshipRequestRecord(raw: any) {
    if (!raw || typeof raw !== 'object' || !raw.id) return null;
    const validTypes = new Set(['cp', 'bestie', 'sisterhood']);
    if (!validTypes.has(raw.type)) return null;
    const type = raw.type;
    const fromId = Number(raw.fromUser?.userId || 0);
    const toId = Number(raw.toUser?.userId || 0);
    if (!fromId || !toId || fromId === toId) return null;
    const status = raw.status === 'accepted' || raw.status === 'rejected' || raw.status === 'cancelled' ? raw.status : 'pending';
    return {
      id: String(raw.id),
      type,
      fromUser: {
        userId: fromId,
        name: String(raw.fromUser?.name || `عضو #${fromId}`),
        avatar: String(raw.fromUser?.avatar || ''),
        level: Math.max(1, Number(raw.fromUser?.level || 1)),
        vipLevel: Math.max(0, Number(raw.fromUser?.vipLevel || 0)),
        equippedFrameId: raw.fromUser?.equippedFrameId || null,
        gender: raw.fromUser?.gender === 'أنثى' ? 'أنثى' : raw.fromUser?.gender === 'ذكر' ? 'ذكر' : undefined,
      },
      toUser: {
        userId: toId,
        name: String(raw.toUser?.name || `عضو #${toId}`),
        avatar: String(raw.toUser?.avatar || ''),
        level: Math.max(1, Number(raw.toUser?.level || 1)),
        vipLevel: Math.max(0, Number(raw.toUser?.vipLevel || 0)),
        equippedFrameId: raw.toUser?.equippedFrameId || null,
        gender: raw.toUser?.gender === 'أنثى' ? 'أنثى' : raw.toUser?.gender === 'ذكر' ? 'ذكر' : undefined,
      },
      note: typeof raw.note === 'string' ? raw.note.trim().slice(0, 100) : '',
      status,
      createdAt: Number(raw.createdAt) || Date.now(),
      updatedAt: Number(raw.updatedAt) || Date.now(),
    };
  }

  function broadcastUserWalletEvent(targetUser: any, extra?: Record<string, any>) {
    if (!targetUser || !targetUser.id) return;
    const now = Date.now();
    const bal = typeof targetUser.gifts === 'number' ? targetUser.gifts : (targetUser.coins || 0);
    broadcastGlobalWs({
      type: "user-recharged",
      userId: targetUser.id,
      balance: bal,
      diamonds: targetUser.diamonds || 0,
      wealthXp: targetUser.wealthXp || 0,
      wealthLevel: targetUser.wealthLevel || 1,
      charismaXp: targetUser.charismaXp || 0,
      charismaLevel: targetUser.charismaLevel || 1,
      updatedAt: now,
      user: targetUser,
      ...(extra || {}),
    });
  }

  function recordFamilySupportContribution(
    fam: any,
    supporterUser: any,
    amount: number,
    source: 'direct' | 'room_gift',
    giftLabel?: string
  ) {
    if (!fam || !supporterUser || amount <= 0) return 0;
    const now = Date.now();
    const supporterId = Number(supporterUser.id);
    const prevSupport = Math.max(0, Math.floor(Number(fam.supportCoins) || 0));
    const nextSupport = prevSupport + amount;
    const tierAfter = getFamilyPalaceTier(nextSupport);
    const addedTreasury = Math.max(0, Math.floor((amount * tierAfter.treasuryCashbackPct) / 100));

    fam.supportCoins = nextSupport;
    addEntityPeriodPoints(fam, 'periodPoints', amount);
    fam.weeklySupportCoins = Math.max(0, Math.floor(Number(fam.periodPoints?.weekPoints) || amount));
    fam.treasuryBonusCoins = Math.max(0, Math.floor(Number(fam.treasuryBonusCoins) || 0)) + addedTreasury;
    fam.updatedAt = now;

    if (!fam.supportersByUserId || typeof fam.supportersByUserId !== 'object') {
      fam.supportersByUserId = {};
    }
    const uidKey = String(supporterId);
    fam.supportersByUserId[uidKey] = Math.max(0, Number(fam.supportersByUserId[uidKey]) || 0) + amount;

    if (!Array.isArray(fam.members)) fam.members = [];
    const existingMember = fam.members.find((m: any) => Number(m.userId) === supporterId);
    if (existingMember) {
      existingMember.supportCoins = Math.max(0, Number(existingMember.supportCoins) || 0) + amount;
      existingMember.name = supporterUser.name || existingMember.name;
      existingMember.avatar = supporterUser.avatar || existingMember.avatar;
      existingMember.level = supporterUser.wealthLevel || supporterUser.level || existingMember.level || 1;
    }

    if (!Array.isArray(fam.supportLogs)) fam.supportLogs = [];
    fam.supportLogs.unshift({
      id: `fsup-${now}-${Math.random().toString(36).slice(2, 7)}`,
      userId: supporterId,
      userName: String(supporterUser.name || `عضو #${supporterId}`),
      userAvatar: String(supporterUser.avatar || ''),
      amount,
      source,
      giftLabel: giftLabel || 'دعم من هدايا غرفة المؤسس',
      ts: now,
    });
    if (fam.supportLogs.length > 40) {
      fam.supportLogs = fam.supportLogs.slice(0, 40);
    }
    return addedTreasury;
  }

  function getSafeHttpUrlServer(rawUrl: any): string | undefined {
    if (typeof rawUrl !== 'string') return undefined;
    const trimmed = rawUrl.trim();
    if (!trimmed) return undefined;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
      return undefined;
    } catch {
      return undefined;
    }
  }

  function sanitizeSvgMarkupServer(rawSvg: string): string {
    return rawSvg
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

  function sanitizeCustomEmojisServer(emojis: any[]): any[] {
    if (!Array.isArray(emojis)) return [];
    return emojis
      .filter(
        (em) =>
          em &&
          typeof em === 'object' &&
          typeof em.id === 'string' &&
          typeof em.svg === 'string' &&
          !isLegacyDefaultEmojiId(em.id, em.category)
      )
      .map((em) => ({
        ...em,
        name: String(em.name || 'ايموجي').trim().slice(0, 64),
        svg: sanitizeSvgMarkupServer(em.svg),
        ...(typeof em.staticSvg === 'string' ? { staticSvg: sanitizeSvgMarkupServer(em.staticSvg) } : {}),
      }));
  }

  function hashPasswordServer(rawPassword: string): string {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(rawPassword, salt, 64).toString('hex');
    return `scrypt:${salt}:${derived}`;
  }

  function verifyPasswordHashServer(rawPassword: string, storedHash?: string): boolean {
    if (!rawPassword || typeof storedHash !== 'string' || !storedHash.startsWith('scrypt:')) {
      return false;
    }
    const parts = storedHash.split(':');
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    if (!salt || !expectedHex) return false;
    try {
      const actualBuf = crypto.scryptSync(rawPassword, salt, 64);
      const expectedBuf = Buffer.from(expectedHex, 'hex');
      if (actualBuf.length !== expectedBuf.length) return false;
      return crypto.timingSafeEqual(actualBuf, expectedBuf);
    } catch {
      return false;
    }
  }

  function sanitizePublicUserEntry(entry: any, viewerIdStr?: string) {
    if (!entry || typeof entry !== 'object') return entry;
    const { password: _pw, passwordHash: _pwh, firebaseUid: _fuid, ...rest } = entry;
    if (rest.user && typeof rest.user === 'object') {
      const entryIdStr = String(rest.user.id || '');
      const isViewerOwnerOrSelf =
        Boolean(viewerIdStr) &&
        (Number(viewerIdStr) === OWNER_USER_ID || viewerIdStr === entryIdStr);
      if (!isViewerOwnerOrSelf) {
        const { rechargeAgencyLogs: _logs, blockedUserIds: _blocked, isInvisibleMode: _invis, ...safeUser } = rest.user;
        return { ...rest, user: safeUser };
      }
    }
    return rest;
  }

  function getCachedDeduplicatedUsers() {
    const storeLen = typeof registeredUsersStore !== 'undefined' && Array.isArray(registeredUsersStore)
      ? registeredUsersStore.length
      : 0;
    if (
      dedupedUsersCache &&
      dedupedUsersCache.version === sharedStateVersion &&
      dedupedUsersCache.len === storeLen
    ) {
      return dedupedUsersCache;
    }
    const list = getDeduplicatedUsers(registeredUsersStore);
    const publicList = new Array(list.length);
    const byIdMap = new Map<string, { raw: any; pub: any; idx: number }>();
    for (let i = 0; i < list.length; i++) {
      const rawEntry = list[i];
      const pubEntry = sanitizePublicUserEntry(rawEntry);
      publicList[i] = pubEntry;
      const uid = rawEntry?.user?.id;
      if (uid !== undefined && uid !== null) {
        byIdMap.set(String(uid), { raw: rawEntry, pub: pubEntry, idx: i });
      }
    }
    dedupedUsersCache = {
      version: sharedStateVersion,
      len: storeLen,
      list,
      publicList,
      byIdMap,
    };
    return dedupedUsersCache;
  }

  function getPublicRegisteredUsersList(users: any[], viewerIdStr?: string): any[] {
    if (users === registeredUsersStore) {
      const cached = getCachedDeduplicatedUsers();
      if (!viewerIdStr) return cached.publicList;
      const viewerNum = Number(viewerIdStr);
      if (viewerNum === OWNER_USER_ID || cached.byIdMap.get(viewerIdStr)?.raw?.user?.role === 'owner') {
        return cached.list.map((entry) => sanitizePublicUserEntry(entry, viewerIdStr));
      }
      const selfInfo = cached.byIdMap.get(viewerIdStr);
      if (!selfInfo) return cached.publicList;
      const nextList = cached.publicList.slice();
      nextList[selfInfo.idx] = sanitizePublicUserEntry(selfInfo.raw, viewerIdStr);
      return nextList;
    }
    return getDeduplicatedUsers(users).map((entry) => sanitizePublicUserEntry(entry, viewerIdStr));
  }

  function sanitizeRoomForPublic(room: any, callerId?: string) {
    if (!room || typeof room !== 'object') return room;
    let resolvedCountry = typeof room.country === 'string' ? room.country.trim() : '';
    if (!resolvedCountry && room.ownerId) {
      const ownerUser = findRegisteredUserById(room.ownerId);
      if (ownerUser && typeof ownerUser.country === 'string' && ownerUser.country.trim()) {
        resolvedCountry = ownerUser.country.trim();
      }
    }
    const baseRoom = resolvedCountry && resolvedCountry !== room.country
      ? { ...room, country: resolvedCountry }
      : room;
    const hasPasscode = Boolean(baseRoom.passcode && String(baseRoom.passcode).trim() !== '');
    const callerUserEntry = callerId ? findRegisteredUserById(callerId) : null;
    const isAuthorizedOwner =
      callerId !== undefined &&
      callerId !== '' &&
      (Number(callerId) === 52464 ||
        callerUserEntry?.role === 'owner' ||
        String(baseRoom.ownerId) === String(callerId));
    if (isAuthorizedOwner) {
      return { ...baseRoom, hasPasscode };
    }
    const { passcode: _passcode, ...rest } = baseRoom;
    return { ...rest, hasPasscode };
  }

  function sanitizeBanners(banners: any[]): any[] {
    if (!Array.isArray(banners)) return [];
    return banners.map((b: any) => {
      const safeLink = getSafeHttpUrlServer(b?.link);
      const next: any = {
        ...b,
        ...(safeLink ? { link: safeLink } : {}),
      };
      if (!safeLink && 'link' in next) delete next.link;
      if (typeof next?.image === 'string' && next.image.length > 900000) {
        next.image = 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=800&auto=format&fit=crop';
      }
      return next;
    });
  }

  function normalizeUserEntry(entry: any) {
    if (!entry) return null;
    let u = entry.user;
    if (!u) {
      if (entry.id || entry.name) {
        u = { ...entry };
      } else {
        return entry;
      }
    }
    const bal = typeof u.gifts === 'number' ? u.gifts : (typeof u.coins === 'number' ? u.coins : (typeof u.fruitCoins === 'number' ? u.fruitCoins : (typeof u.fishingCoins === 'number' ? u.fishingCoins : 0)));
    const safeBal = Math.max(0, Math.floor(bal));
    const safeDiamonds = typeof u.diamonds === 'number' && !isNaN(u.diamonds) ? Math.max(0, Math.floor(u.diamonds)) : 0;
    const safeWealthXp = typeof u.wealthXp === 'number' && !isNaN(u.wealthXp) ? Math.max(0, Math.floor(u.wealthXp)) : 0;
    const safeCharismaXp = typeof u.charismaXp === 'number' && !isNaN(u.charismaXp) ? Math.max(0, Math.floor(u.charismaXp)) : safeDiamonds;
    const safeWealthLevel = calculateLevelFromXp(safeWealthXp);
    const safeCharismaLevel = calculateLevelFromXp(safeCharismaXp);
    const safeEmail = (typeof entry.email === 'string' && entry.email.trim()) 
      ? entry.email.trim() 
      : ((typeof u.email === 'string' && u.email.trim()) ? u.email.trim() : `${u.id || Math.floor(10000 + Math.random() * 90000)}@arabvoice.com`);

    const resolvedUpdatedAt = Number(entry.updatedAt || u.updatedAt || 0) || 0;
    const numericUserId = Number(u.id) || Math.floor(10000 + Math.random() * 90000);
    const hasOwnedRoom = Array.isArray(roomsStore) && roomsStore.some((r: any) => r && Number(r.ownerId) === numericUserId);
    const hasFamily = Boolean(u.familyId && Number(u.familyId) > 0) ||
      (Array.isArray(familiesStore) && familiesStore.some((f: any) => f && (Number(f.ownerId) === numericUserId || (Array.isArray(f.members) && f.members.some((m: any) => Number(m.userId) === numericUserId)))));

    const safeActiveDateKeys = Array.isArray(u.activeDateKeys)
      ? Array.from(new Set(u.activeDateKeys.filter((k: any) => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k)))).slice(-60)
      : [];
    const safeActivityStreakDays = Math.max(0, Math.floor(Number(u.activityStreakDays) || 0));
    const safeBestStreakDays = Math.max(safeActivityStreakDays, Math.floor(Number(u.bestActivityStreakDays) || 0));
    const safeTotalActiveDays = Math.max(safeActiveDateKeys.length, Math.floor(Number(u.totalActiveDays) || 0));
    const safeLastActiveDateKey = typeof u.lastActiveDateKey === 'string' ? u.lastActiveDateKey : undefined;
    const safeGiftsSentCount = Math.max(0, Math.floor(Number(u.giftsSentCount) || 0));
    const safeVoiceMinutesTotal = Math.max(0, Math.floor(Number(u.voiceMinutesTotal) || 0));
    const safeTotalRechargedCoins = Math.max(0, Math.floor(Number(u.totalRechargedCoins) || 0));

    const safeVipExpiresAt = typeof u.vipExpiresAt === 'number' && Number.isFinite(u.vipExpiresAt) && u.vipExpiresAt > 0 ? Math.floor(u.vipExpiresAt) : null;
    const safeVipLevel = (() => {
      const rawLvl = Number(u.vipLevel || 0);
      const exp = safeVipExpiresAt || 0;
      if (!Number.isFinite(rawLvl) || rawLvl <= 0) return 0;
      if (exp > 0 && Date.now() > exp) return 0;
      return Math.min(MAX_VIP_LEVEL, Math.max(1, Math.floor(rawLvl)));
    })();
    const safeOwnedVipLevels = Array.isArray(u.ownedVipLevels)
      ? Array.from(new Set(u.ownedVipLevels.map((n: any) => Math.min(MAX_VIP_LEVEL, Number(n))).filter((n: number) => Number.isFinite(n) && n >= 1 && n <= MAX_VIP_LEVEL)))
      : [];

    const safeFollowingIds: number[] = Array.isArray(u.followingIds)
      ? Array.from(new Set(u.followingIds.map((id: any) => Number(id)).filter((id: number) => Number.isFinite(id) && id > 0 && id !== numericUserId)))
      : [];
    const safeFollowerIds: number[] = Array.isArray(u.followerIds)
      ? Array.from(new Set(u.followerIds.map((id: any) => Number(id)).filter((id: number) => Number.isFinite(id) && id > 0 && id !== numericUserId)))
      : [];
    const safeFollowersCount = Math.max(Math.max(0, Number(u.followers) || 0), safeFollowerIds.length);

    const safeRole = getUserStaffRole({ id: numericUserId, role: u.role });
    const safeAdminPermissions = normalizeAdminPermissions(safeRole, u.adminPermissions || null);
    const prevStaffFrames: string[] = Array.isArray(u.ownedStaffFrameIds)
      ? Array.from(new Set(u.ownedStaffFrameIds.filter((id: any) => typeof id === 'string' && ALL_STAFF_FRAME_IDS.has(id))))
      : [];
    const safeOwnedStaffFrameIds = safeRole === 'user' ? [] : prevStaffFrames;
    const prevStaffBadges: string[] = Array.isArray(u.ownedStaffBadgeIds)
      ? Array.from(new Set(u.ownedStaffBadgeIds.filter((id: any) => typeof id === 'string' && ALL_STAFF_BADGE_IDS.has(id))))
      : [];
    const safeOwnedStaffBadgeIds = safeRole === 'user' ? [] : prevStaffBadges;
    const rawStaffBadgeId = typeof u.staffBadgeId === 'string' && ALL_STAFF_BADGE_IDS.has(u.staffBadgeId) ? u.staffBadgeId : null;
    const safeStaffBadgeId =
      safeRole === 'user'
        ? null
        : rawStaffBadgeId && (safeOwnedStaffBadgeIds.length === 0 || safeOwnedStaffBadgeIds.includes(rawStaffBadgeId))
        ? rawStaffBadgeId
        : null;
    const rawOwnedFrames = Array.isArray(u.ownedFrameIds) ? Array.from(new Set(u.ownedFrameIds.filter(Boolean))) : [];
    const safeOwnedFrames = Array.from(
      new Set([
        ...rawOwnedFrames.filter((fid: string) => safeRole !== 'user' || !fid.startsWith('staff_')),
        ...safeOwnedStaffFrameIds,
      ])
    );
    const rawEquippedFrameId = typeof u.equippedFrameId === 'string' && u.equippedFrameId ? u.equippedFrameId : null;
    const safeEquippedFrameId =
      safeRole === 'user' && rawEquippedFrameId && rawEquippedFrameId.startsWith('staff_')
        ? null
        : rawEquippedFrameId;

    const safeIsRechargeAgent = Boolean(u.isRechargeAgent);
    const safeRechargeAgencyBalance =
      typeof u.rechargeAgencyBalance === 'number' && Number.isFinite(u.rechargeAgencyBalance)
        ? Math.max(0, Math.floor(u.rechargeAgencyBalance))
        : 0;
    const safeRechargeAgencyGrantedAt =
      typeof u.rechargeAgencyGrantedAt === 'number' && Number.isFinite(u.rechargeAgencyGrantedAt) && u.rechargeAgencyGrantedAt > 0
        ? Math.floor(u.rechargeAgencyGrantedAt)
        : undefined;
    const safeRechargeAgencyGrantedBy =
      typeof u.rechargeAgencyGrantedBy === 'number' && Number.isFinite(u.rechargeAgencyGrantedBy) && u.rechargeAgencyGrantedBy > 0
        ? Math.floor(u.rechargeAgencyGrantedBy)
        : undefined;
    const safeRechargeAgencyNote =
      typeof u.rechargeAgencyNote === 'string' && u.rechargeAgencyNote.trim()
        ? u.rechargeAgencyNote.trim().slice(0, 80)
        : undefined;
    const safeRechargeAgencyLogs = Array.isArray(u.rechargeAgencyLogs)
      ? u.rechargeAgencyLogs
          .filter((log: any) => log && typeof log === 'object' && typeof log.amount === 'number' && Number.isFinite(log.amount))
          .slice(0, 40)
          .map((log: any) => ({
            id: String(log.id || `ag_${Date.now()}`),
            type:
              log.type === 'owner_topup' || log.type === 'owner_deduct' || log.type === 'owner_set' || log.type === 'agent_transfer'
                ? log.type
                : 'agent_transfer',
            amount: Math.max(0, Math.floor(Number(log.amount) || 0)),
            balanceAfter: Math.max(0, Math.floor(Number(log.balanceAfter) || 0)),
            actorId: Number(log.actorId) || 0,
            ...(typeof log.actorName === 'string' && log.actorName.trim() ? { actorName: log.actorName.trim().slice(0, 60) } : {}),
            ...(Number(log.targetUserId) > 0 ? { targetUserId: Number(log.targetUserId) } : {}),
            ...(typeof log.targetUserName === 'string' && log.targetUserName.trim() ? { targetUserName: log.targetUserName.trim().slice(0, 60) } : {}),
            ...(typeof log.note === 'string' && log.note.trim() ? { note: log.note.trim().slice(0, 100) } : {}),
            timestamp: Number(log.timestamp) || Date.now(),
          }))
      : [];

    const normalizedUserBase = {
      ...u,
      id: numericUserId,
      name: u.name || 'عضو Lion Chat',
      avatar: u.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=150&h=150&auto=format&fit=crop',
      level: u.level || 1,
      gifts: safeBal,
      coins: safeBal,
      diamonds: safeDiamonds,
      wealthXp: safeWealthXp,
      wealthLevel: safeWealthLevel,
      charismaXp: safeCharismaXp,
      charismaLevel: safeCharismaLevel,
      fishingCoins: safeBal,
      fruitCoins: safeBal,
      followers: safeFollowersCount,
      followingIds: safeFollowingIds,
      followerIds: safeFollowerIds,
      role: safeRole,
      adminPermissions: safeAdminPermissions,
      ...(typeof u.staffGrantedBy === 'number' && u.staffGrantedBy > 0 ? { staffGrantedBy: u.staffGrantedBy } : {}),
      ...(typeof u.staffGrantedAt === 'number' && u.staffGrantedAt > 0 ? { staffGrantedAt: u.staffGrantedAt } : {}),
      staffBadgeId: safeStaffBadgeId,
      ownedStaffBadgeIds: safeOwnedStaffBadgeIds,
      ownedStaffFrameIds: safeOwnedStaffFrameIds,
      isRechargeAgent: safeIsRechargeAgent,
      rechargeAgencyBalance: safeRechargeAgencyBalance,
      ...(safeRechargeAgencyGrantedAt ? { rechargeAgencyGrantedAt: safeRechargeAgencyGrantedAt } : {}),
      ...(safeRechargeAgencyGrantedBy ? { rechargeAgencyGrantedBy: safeRechargeAgencyGrantedBy } : {}),
      ...(safeRechargeAgencyNote ? { rechargeAgencyNote: safeRechargeAgencyNote } : {}),
      rechargeAgencyLogs: safeRechargeAgencyLogs,
      hasCompletedProfile: u.hasCompletedProfile !== undefined ? u.hasCompletedProfile : true,
      country: u.country || '🇸🇦 المملكة العربية السعودية',
      gender: u.gender || 'ذكر',
      bio: typeof u.bio === 'string' ? u.bio.slice(0, 160) : '',
      album: Array.isArray(u.album)
        ? u.album.filter((img: any) => typeof img === 'string' && img.length > 0 && img.length < 350000).slice(0, 6)
        : [],
      deviceId: u.deviceId || 'device-id',
      ownedFrameIds: safeOwnedFrames,
      equippedFrameId: safeEquippedFrameId,
      ownedEntranceIds: Array.isArray(u.ownedEntranceIds) ? Array.from(new Set(u.ownedEntranceIds.filter(Boolean))) : [],
      equippedEntranceId: typeof u.equippedEntranceId === 'string' && u.equippedEntranceId ? u.equippedEntranceId : null,
      ownedBubbleIds: Array.isArray(u.ownedBubbleIds) ? Array.from(new Set(u.ownedBubbleIds.filter(Boolean))) : [],
      equippedBubbleId: typeof u.equippedBubbleId === 'string' && u.equippedBubbleId ? u.equippedBubbleId : null,
      ownedBackgroundIds: Array.isArray(u.ownedBackgroundIds) ? Array.from(new Set(u.ownedBackgroundIds.filter(Boolean))) : [],
      equippedBackgroundId: typeof u.equippedBackgroundId === 'string' && u.equippedBackgroundId ? u.equippedBackgroundId : null,
      vipExpiresAt: safeVipExpiresAt,
      vipLevel: safeVipLevel,
      ownedVipLevels: safeOwnedVipLevels,
      activityStreakDays: safeActivityStreakDays,
      bestActivityStreakDays: safeBestStreakDays,
      totalActiveDays: safeTotalActiveDays,
      ...(safeLastActiveDateKey ? { lastActiveDateKey: safeLastActiveDateKey } : {}),
      activeDateKeys: safeActiveDateKeys,
      weeklyCheckInStreak: Math.max(0, Math.min(7, Math.floor(Number(u.weeklyCheckInStreak || 0)))),
      ...(typeof u.weeklyCheckInLastDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(u.weeklyCheckInLastDateKey)
        ? { weeklyCheckInLastDateKey: u.weeklyCheckInLastDateKey }
        : {}),
      weeklyCheckInTotalDays: Math.max(0, Math.floor(Number(u.weeklyCheckInTotalDays || 0))),
      giftsSentCount: safeGiftsSentCount,
      voiceMinutesTotal: safeVoiceMinutesTotal,
      totalRechargedCoins: safeTotalRechargedCoins,
      unlockedMedalIds: Array.isArray(u.unlockedMedalIds) ? Array.from(new Set(u.unlockedMedalIds.filter(Boolean))) : [],
      medalUnlockedAt: u.medalUnlockedAt && typeof u.medalUnlockedAt === 'object' ? { ...u.medalUnlockedAt } : {},
      receivedGifts: u.receivedGifts && typeof u.receivedGifts === 'object' ? { ...u.receivedGifts } : {},
      visitorIds: Array.isArray(u.visitorIds)
        ? Array.from(new Set(u.visitorIds.map((id: any) => Number(id)).filter((id: number) => Number.isFinite(id) && id > 0 && id !== numericUserId))).slice(-100)
        : [],
      visitorsCount: Math.max(
        Math.max(0, Math.floor(Number(u.visitorsCount) || 0)),
        Array.isArray(u.visitorIds) ? u.visitorIds.length : 0
      ),
      blockedUserIds: Array.isArray(u.blockedUserIds)
        ? Array.from(new Set(u.blockedUserIds.map((id: any) => Number(id)).filter((id: number) => Number.isFinite(id) && id > 0 && id !== numericUserId)))
        : [],
      referralCode: typeof u.referralCode === 'string' && u.referralCode.trim()
        ? u.referralCode.trim().toUpperCase().slice(0, 24)
        : `LION-${numericUserId}`,
      ...(Number(u.referredByUserId) > 0 ? { referredByUserId: Number(u.referredByUserId) } : {}),
      referralCount: Math.max(0, Math.floor(Number(u.referralCount) || 0)),
      isInvisibleMode: Boolean(u.isInvisibleMode),
      ...(resolvedUpdatedAt > 0 ? { updatedAt: resolvedUpdatedAt } : {})
    };

    const evaluatedMedals = evaluateUserHonorMedals(normalizedUserBase, {
      hasOwnedRoom,
      hasFamily,
    });

    const resolvedPasswordHash =
      typeof entry.passwordHash === 'string' && entry.passwordHash.startsWith('scrypt:')
        ? entry.passwordHash
        : (typeof entry.password === 'string' && entry.password.trim()
            ? hashPasswordServer(entry.password)
            : undefined);

    const resolvedEmailVerified = Boolean(entry.emailVerified || u.emailVerified || entry.isSocialAccount);

    return {
      email: safeEmail,
      ...(resolvedEmailVerified ? { emailVerified: true } : {}),
      ...(resolvedPasswordHash ? { passwordHash: resolvedPasswordHash } : {}),
      ...(entry.isSocialAccount ? { isSocialAccount: true } : {}),
      ...(typeof entry.firebaseUid === 'string' && entry.firebaseUid.trim()
        ? { firebaseUid: entry.firebaseUid.trim() }
        : {}),
      ...(typeof entry.authProvider === 'string' && entry.authProvider.trim()
        ? { authProvider: entry.authProvider.trim() }
        : {}),
      ...(resolvedUpdatedAt > 0 ? { updatedAt: resolvedUpdatedAt } : {}),
      user: {
        ...normalizedUserBase,
        ...(resolvedEmailVerified ? { emailVerified: true } : {}),
        unlockedMedalIds: evaluatedMedals.unlockedMedalIds,
        medalUnlockedAt: evaluatedMedals.medalUnlockedAt,
      }
    };
  }

  function recordUserDailyActivityAndMedals(
    userId: string | number,
    options?: { voiceMinutesDelta?: number; broadcast?: boolean }
  ): { user: any; newlyUnlockedIds: string[] } | null {
    const uidStr = String(userId || '').trim();
    if (!uidStr || uidStr === '0') return null;
    const idx = registeredUsersStore.findIndex(
      (u: any) => u && u.user && String(u.user.id) === uidStr
    );
    if (idx === -1) return null;

    const entry = registeredUsersStore[idx];
    const u = entry.user;
    const todayKey = getServerDateKey();
    const yesterdayKey = getPrevServerDateKey();
    const prevUnlocked = new Set<string>(
      Array.isArray(u.unlockedMedalIds) ? u.unlockedMedalIds : []
    );

    let changed = false;
    const prevLastKey = typeof u.lastActiveDateKey === 'string' ? u.lastActiveDateKey : '';
    const dateKeys: string[] = Array.isArray(u.activeDateKeys) ? [...u.activeDateKeys] : [];

    if (prevLastKey !== todayKey) {
      const nextStreak = prevLastKey === yesterdayKey
        ? Math.max(1, Number(u.activityStreakDays || 0)) + 1
        : 1;
      u.activityStreakDays = nextStreak;
      u.bestActivityStreakDays = Math.max(Number(u.bestActivityStreakDays || 0), nextStreak);
      u.lastActiveDateKey = todayKey;
      if (!dateKeys.includes(todayKey)) dateKeys.push(todayKey);
      u.activeDateKeys = dateKeys.slice(-60);
      u.totalActiveDays = Math.max(Number(u.totalActiveDays || 0) + 1, u.activeDateKeys.length);
      changed = true;
    } else {
      if (!dateKeys.includes(todayKey)) {
        dateKeys.push(todayKey);
        u.activeDateKeys = dateKeys.slice(-60);
        changed = true;
      }
      if (!u.activityStreakDays || u.activityStreakDays < 1) {
        u.activityStreakDays = 1;
        changed = true;
      }
      if (!u.totalActiveDays || u.totalActiveDays < 1) {
        u.totalActiveDays = Math.max(1, u.activeDateKeys?.length || 1);
        changed = true;
      }
    }

    const voiceDelta = Math.min(5, Math.max(0, Math.floor(Number(options?.voiceMinutesDelta) || 0)));
    if (voiceDelta > 0) {
      u.voiceMinutesTotal = Math.max(0, Math.floor(Number(u.voiceMinutesTotal) || 0)) + voiceDelta;
      changed = true;
    }

    // Fast-path: on repeat WebSocket reconnects the same day without delta, skip heavy medal re-evaluation
    if (!changed && (entry as any)._medalsCheckedDate === todayKey) {
      return {
        user: entry.user,
        newlyUnlockedIds: [],
      };
    }

    const normalized = normalizeUserEntry(entry);
    (normalized as any)._medalsCheckedDate = todayKey;
    const nextMedals: string[] = Array.isArray(normalized?.user?.unlockedMedalIds)
      ? normalized.user.unlockedMedalIds
      : [];
    const newlyUnlockedIds = nextMedals.filter((id) => !prevUnlocked.has(id));

    if (changed || newlyUnlockedIds.length > 0) {
      const now = Date.now();
      normalized.updatedAt = now;
      normalized.user.updatedAt = now;
      registeredUsersStore[idx] = normalized;
      scheduleLocalBackup();
      if (options?.broadcast !== false) {
        broadcastUserWalletEvent(
          normalized.user,
          newlyUnlockedIds.length > 0 ? { newlyUnlockedMedals: newlyUnlockedIds } : undefined
        );
      }
    } else {
      registeredUsersStore[idx] = normalized;
      registeredUsersIndexCache = null;
    }

    return {
      user: registeredUsersStore[idx].user,
      newlyUnlockedIds,
    };
  }

  const OWNER_EMAIL_CONFIGURED =
    (typeof process.env.OWNER_EMAIL === 'string' && process.env.OWNER_EMAIL.trim())
      ? process.env.OWNER_EMAIL.trim().toLowerCase()
      : 'owner@arabvoice.com';
  const OWNER_ENV_PASSWORD =
    typeof process.env.OWNER_INITIAL_PASSWORD === 'string'
      ? process.env.OWNER_INITIAL_PASSWORD.trim()
      : '';

  const SEED_USERS = [
    {
      email: OWNER_EMAIL_CONFIGURED,
      user: {
        id: 52464,
        name: 'MR',
        avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=150&h=150&auto=format&fit=crop',
        level: 1,
        gifts: 1250000,
        coins: 1250000,
        fishingCoins: 1250000,
        fruitCoins: 1250000,
        followers: 0,
        hasCompletedProfile: true,
        country: '🇸🇾 سوريا',
        gender: 'ذكر',
        deviceId: 'owner-device-id'
      }
    }
  ];

  function isPurgedLegacyUserEntry(u: any): boolean {
    if (!u || !u.user) return true;
    const uid = Number(u.user.id);
    const email = String(u.email || u.user.email || '').trim().toLowerCase();
    const name = String(u.user.name || '');
    if (!uid || uid <= 0 || uid === 53502 || uid === 10000) return true;
    if (email === 'owner2@arabvoice.com' || email === 'demo@arabvoice.com') return true;
    if (name.includes('عضو تجريبي')) return true;
    if (name.includes('سمو الأمير') && uid !== 52464) return true;
    return false;
  }

  function getUserRichnessScore(entry: any): number {
    const u = entry?.user;
    if (!u) return 0;
    const diamonds = Math.max(0, Number(u.diamonds || 0));
    const wealthXp = Math.max(0, Number(u.wealthXp || 0));
    const giftsSent = Math.max(0, Number(u.giftsSentCount || 0)) * 50_000;
    const vipScore =
      (Number(u.vipLevel || 0) > 0 ? 5_000_000 : 0) +
      (Array.isArray(u.ownedVipLevels) ? u.ownedVipLevels.length * 1_000_000 : 0);
    const itemsScore =
      ((Array.isArray(u.ownedEntranceIds) ? u.ownedEntranceIds.length : 0) +
        (Array.isArray(u.ownedFrameIds) ? u.ownedFrameIds.length : 0) +
        (Array.isArray(u.ownedBubbleIds) ? u.ownedBubbleIds.length : 0)) *
      500_000;
    const hasCustomAvatar =
      typeof u.avatar === 'string' && u.avatar.startsWith('data:image/') ? 2_000_000 : 0;
    const nonDefaultIdBonus = Number(u.id) !== OWNER_USER_ID ? 100_000 : 0;
    return diamonds + wealthXp + giftsSent + vipScore + itemsScore + hasCustomAvatar + nonDefaultIdBonus;
  }

  function reassignUserIdReferencesServer(oldId: number, newId: number): string[] {
    const affectedRoomIds = new Set<string>();
    if (!oldId || !newId || oldId === newId) return [];
    const oldStr = String(oldId);
    const newStr = String(newId);

    const replaceNumericIdList = (arr: any): any[] => {
      if (!Array.isArray(arr)) return arr;
      const mapped = arr.map((v: any) => (Number(v) === oldId ? newId : v));
      return Array.from(new Set(mapped));
    };
    const replaceStringIdList = (arr: any): any[] => {
      if (!Array.isArray(arr)) return arr;
      const mapped = arr.map((v: any) => (String(v) === oldStr ? newStr : v));
      return Array.from(new Set(mapped));
    };

    if (Array.isArray(roomsStore)) {
      for (const r of roomsStore) {
        if (r && Number(r.ownerId) === oldId) {
          r.ownerId = newId;
        }
        if (r && Array.isArray(r.adminIds)) {
          r.adminIds = replaceNumericIdList(r.adminIds);
        }
      }
    }

    if (typeof roomDetailsStore === 'object' && roomDetailsStore) {
      for (const [rIdKey, detail] of Object.entries(roomDetailsStore) as Array<[string, any]>) {
        if (!detail) continue;
        let roomSeatOrPermChanged = false;
        if (Array.isArray(detail.adminIds)) {
          const next = replaceNumericIdList(detail.adminIds);
          if (JSON.stringify(next) !== JSON.stringify(detail.adminIds)) roomSeatOrPermChanged = true;
          detail.adminIds = next;
        }
        if (Array.isArray(detail.mutedUserIds)) {
          detail.mutedUserIds = replaceStringIdList(detail.mutedUserIds);
        }
        if (Array.isArray(detail.bannedUserIds)) {
          detail.bannedUserIds = replaceStringIdList(detail.bannedUserIds);
        }
        if (detail.kickedUsers && typeof detail.kickedUsers === 'object' && detail.kickedUsers[oldStr] !== undefined) {
          detail.kickedUsers[newStr] = detail.kickedUsers[oldStr];
          delete detail.kickedUsers[oldStr];
        }
        if (detail.seatOccupants && typeof detail.seatOccupants === 'object') {
          for (const occ of Object.values(detail.seatOccupants) as any[]) {
            if (occ && Number(occ.id) === oldId) {
              occ.id = newId;
              roomSeatOrPermChanged = true;
            }
          }
        }
        if (Array.isArray(detail.micRequests)) {
          for (const reqItem of detail.micRequests) {
            if (reqItem && Number(reqItem.userId) === oldId) reqItem.userId = newId;
            if (reqItem && Number(reqItem.id) === oldId) reqItem.id = newId;
          }
        }
        if (roomSeatOrPermChanged) {
          bumpRoomSeatSeq(detail);
          affectedRoomIds.add(String(rIdKey));
        }
      }
    }

    if (Array.isArray(familiesStore)) {
      for (const fam of familiesStore) {
        if (!fam) continue;
        if (Number(fam.ownerId) === oldId) fam.ownerId = newId;
        if (Number(fam.leaderId) === oldId) fam.leaderId = newId;
        if (Array.isArray(fam.members)) {
          for (const m of fam.members) {
            if (m && Number(m.userId) === oldId) m.userId = newId;
          }
        }
        if (Array.isArray(fam.joinRequests)) {
          for (const jr of fam.joinRequests) {
            if (jr && Number(jr.userId) === oldId) jr.userId = newId;
          }
        }
      }
    }

    if (Array.isArray(momentsStore)) {
      for (const m of momentsStore) {
        if (!m) continue;
        if (Number(m.authorId) === oldId) m.authorId = newId;
        if (Array.isArray(m.likes)) {
          m.likes = replaceNumericIdList(m.likes);
        }
        if (Array.isArray(m.comments)) {
          for (const c of m.comments) {
            if (c && Number(c.authorId) === oldId) c.authorId = newId;
          }
        }
      }
    }

    if (Array.isArray(relationshipsStore)) {
      for (const rel of relationshipsStore) {
        if (!rel) continue;
        if (rel.userA && Number(rel.userA.userId) === oldId) rel.userA.userId = newId;
        if (rel.userB && Number(rel.userB.userId) === oldId) rel.userB.userId = newId;
      }
    }

    if (Array.isArray(relationshipRequestsStore)) {
      for (const reqItem of relationshipRequestsStore) {
        if (!reqItem) continue;
        if (Number(reqItem.fromUserId) === oldId) reqItem.fromUserId = newId;
        if (Number(reqItem.toUserId) === oldId) reqItem.toUserId = newId;
      }
    }

    if (privateMessagesStore && typeof privateMessagesStore === 'object') {
      const chatUpdates: Array<[string, string, any]> = [];
      for (const [chatKey, chat] of Object.entries(privateMessagesStore)) {
        if (!chat) continue;
        const parts = chatKey.split('_');
        const hasOldInKey = parts.some((p) => p === oldStr);
        let nextChatKey = chatKey;
        if (hasOldInKey && parts.length === 2) {
          const pA = parts[0] === oldStr ? newStr : parts[0];
          const pB = parts[1] === oldStr ? newStr : parts[1];
          const nA = Number(pA);
          const nB = Number(pB);
          nextChatKey = Number.isFinite(nA) && Number.isFinite(nB)
            ? `${Math.min(nA, nB)}_${Math.max(nA, nB)}`
            : [pA, pB].sort().join('_');
        }
        if (Array.isArray(chat.messages)) {
          for (const msg of chat.messages) {
            if (msg && Number(msg.senderId) === oldId) msg.senderId = newId;
          }
        }
        if (chat.lastMessage && Number(chat.lastMessage.senderId) === oldId) {
          chat.lastMessage.senderId = newId;
        }
        if (nextChatKey !== chatKey) {
          chatUpdates.push([chatKey, nextChatKey, chat]);
        }
      }
      for (const [oldKey, newKey, chat] of chatUpdates) {
        delete privateMessagesStore[oldKey];
        const existingTarget = privateMessagesStore[newKey];
        if (existingTarget && Array.isArray(existingTarget.messages) && Array.isArray(chat.messages)) {
          const seenMsg = new Set(existingTarget.messages.map((m: any) => m?.id));
          const mergedMsgs = [
            ...existingTarget.messages,
            ...chat.messages.filter((m: any) => !seenMsg.has(m?.id)),
          ].sort((a: any, b: any) => Number(a?.timestamp || 0) - Number(b?.timestamp || 0));
          privateMessagesStore[newKey] = {
            ...chat,
            ...existingTarget,
            messages: mergedMsgs.slice(-100),
            updatedAt: Math.max(Number(existingTarget.updatedAt || 0), Number(chat.updatedAt || 0)),
          };
        } else {
          privateMessagesStore[newKey] = chat;
        }
      }
    }

    if (notificationsStore && typeof notificationsStore === 'object') {
      if (Array.isArray(notificationsStore[oldStr])) {
        const prevList = Array.isArray(notificationsStore[newStr]) ? notificationsStore[newStr] : [];
        notificationsStore[newStr] = [...notificationsStore[oldStr], ...prevList].slice(0, 60);
        delete notificationsStore[oldStr];
      }
      for (const list of Object.values(notificationsStore)) {
        if (!Array.isArray(list)) continue;
        for (const n of list) {
          if (n && Number(n.fromUserId) === oldId) n.fromUserId = newId;
        }
      }
    }

    if (Array.isArray(bannedUsersStore)) {
      bannedUsersStore = replaceStringIdList(bannedUsersStore);
    }

    if (Array.isArray(reportsStore)) {
      for (const rep of reportsStore) {
        if (!rep) continue;
        if (Number(rep.reporterId) === oldId) rep.reporterId = newId;
        if (Number(rep.targetUserId) === oldId) rep.targetUserId = newId;
      }
    }

    if (Array.isArray(registeredUsersStore)) {
      for (const entry of registeredUsersStore) {
        const u = entry?.user;
        if (!u) continue;
        if (Array.isArray(u.followingIds)) u.followingIds = replaceNumericIdList(u.followingIds);
        if (Array.isArray(u.followerIds)) u.followerIds = replaceNumericIdList(u.followerIds);
        if (Array.isArray(u.visitorIds)) u.visitorIds = replaceNumericIdList(u.visitorIds);
        if (Array.isArray(u.blockedUserIds)) u.blockedUserIds = replaceNumericIdList(u.blockedUserIds);
        if (Number(u.referredByUserId) === oldId) u.referredByUserId = newId;
        if (Number(u.staffGrantedBy) === oldId) u.staffGrantedBy = newId;
        if (Number(u.rechargeAgencyGrantedBy) === oldId) u.rechargeAgencyGrantedBy = newId;
      }
    }

    // Update live WebSocket peers, HTTP room presence, and audio active-speaker maps
    for (const [, peer] of activePeers.entries()) {
      if (String(peer.userId) === oldStr) {
        peer.userId = newStr;
        if (peer.verifiedUserId === oldStr) {
          peer.verifiedUserId = newStr;
        }
        if (peer.roomId) affectedRoomIds.add(String(peer.roomId));
      }
    }
    for (const [rId, roomMap] of httpRoomPresence.entries()) {
      const existing = roomMap.get(oldStr);
      if (existing) {
        roomMap.delete(oldStr);
        roomMap.set(newStr, { ...existing, id: newId });
        affectedRoomIds.add(String(rId));
      }
    }
    for (const [, spkMap] of roomActiveSpeakersMap.entries()) {
      const lastMs = spkMap.get(oldStr);
      if (lastMs !== undefined) {
        spkMap.delete(oldStr);
        spkMap.set(newStr, lastMs);
      }
    }

    return Array.from(affectedRoomIds);
  }

  function mergeDuplicateUserEntries(prev: any, entry: any): any {
    const prevId = Number(prev?.user?.id || 0);
    const curId = Number(entry?.user?.id || 0);
    const prevUpdated = Number(prev?.updatedAt || prev?.user?.updatedAt || 0);
    const curUpdated = Number(entry?.updatedAt || entry?.user?.updatedAt || 0);

    let primary = entry;
    let secondary = prev;

    if (prevId !== curId) {
      const prevScore = getUserRichnessScore(prev);
      const curScore = getUserRichnessScore(entry);
      if (prevScore > curScore) {
        primary = prev;
        secondary = entry;
      } else if (curScore > prevScore) {
        primary = entry;
        secondary = prev;
      } else if (prevUpdated > curUpdated) {
        primary = prev;
        secondary = entry;
      }
    } else if (prevUpdated > curUpdated) {
      primary = prev;
      secondary = entry;
    }

    const primaryId = Number(primary.user.id);
    const secondaryId = Number(secondary.user.id);
    if (secondaryId && primaryId && secondaryId !== primaryId) {
      reassignUserIdReferencesServer(secondaryId, primaryId);
    }

    const primaryBal = typeof primary.user?.gifts === 'number' ? primary.user.gifts : 0;
    const secondaryBal = typeof secondary.user?.gifts === 'number' ? secondary.user.gifts : 0;
    const primaryScore = getUserRichnessScore(primary);
    const secondaryScore = getUserRichnessScore(secondary);

    // When collapsing two different IDs with the same email, keep the primary account's real balance
    // unless both are equally empty/default and secondary is strictly newer.
    const resolvedBal =
      prevId !== curId
        ? primaryScore > secondaryScore + 100_000
          ? primaryBal
          : Number(secondary.updatedAt || secondary.user?.updatedAt || 0) >
              Number(primary.updatedAt || primary.user?.updatedAt || 0)
            ? secondaryBal
            : primaryBal
        : primaryBal;

    const primaryDiamonds = typeof primary.user?.diamonds === 'number' ? primary.user.diamonds : 0;
    const secondaryDiamonds = typeof secondary.user?.diamonds === 'number' ? secondary.user.diamonds : 0;
    const resolvedDiamonds = prevId !== curId ? Math.max(primaryDiamonds, secondaryDiamonds) : primaryDiamonds;

    const mergedUpdated = Math.max(prevUpdated, curUpdated);
    const unionArr = (a: any, b: any) =>
      Array.from(new Set([...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]));

    const resolvedFollowing = Array.isArray(primary.user?.followingIds)
      ? primary.user.followingIds
      : (Array.isArray(secondary.user?.followingIds) ? secondary.user.followingIds : []);
    const resolvedFollowerIds = unionArr(primary.user?.followerIds, secondary.user?.followerIds);
    const mergedActiveDateKeys = unionArr(primary.user?.activeDateKeys, secondary.user?.activeDateKeys).slice(-60);
    const mergedUnlockedMedals = unionArr(primary.user?.unlockedMedalIds, secondary.user?.unlockedMedalIds);

    const bestAvatar =
      typeof primary.user?.avatar === 'string' && primary.user.avatar.trim()
        ? primary.user.avatar
        : (secondary.user?.avatar || '');

    return {
      ...secondary,
      ...primary,
      ...(primary.passwordHash
        ? { passwordHash: primary.passwordHash }
        : secondary.passwordHash
          ? { passwordHash: secondary.passwordHash }
          : {}),
      ...(mergedUpdated > 0 ? { updatedAt: mergedUpdated } : {}),
      user: {
        ...secondary.user,
        ...primary.user,
        id: primaryId,
        avatar: bestAvatar,
        gifts: resolvedBal,
        coins: resolvedBal,
        diamonds: resolvedDiamonds,
        fishingCoins: resolvedBal,
        fruitCoins: resolvedBal,
        ownedFrameIds: unionArr(primary.user?.ownedFrameIds, secondary.user?.ownedFrameIds),
        ownedEntranceIds: unionArr(primary.user?.ownedEntranceIds, secondary.user?.ownedEntranceIds),
        ownedBubbleIds: unionArr(primary.user?.ownedBubbleIds, secondary.user?.ownedBubbleIds),
        ownedBackgroundIds: unionArr(primary.user?.ownedBackgroundIds, secondary.user?.ownedBackgroundIds),
        ownedVipLevels: unionArr(primary.user?.ownedVipLevels, secondary.user?.ownedVipLevels),
        unlockedMedalIds: mergedUnlockedMedals,
        medalUnlockedAt: {
          ...(secondary.user?.medalUnlockedAt || {}),
          ...(primary.user?.medalUnlockedAt || {}),
        },
        activeDateKeys: mergedActiveDateKeys,
        totalActiveDays: Math.max(
          Number(primary.user?.totalActiveDays || 0),
          Number(secondary.user?.totalActiveDays || 0),
          mergedActiveDateKeys.length
        ),
        weeklyCheckInStreak: Math.max(
          Number(primary.user?.weeklyCheckInStreak || 0),
          Number(secondary.user?.weeklyCheckInStreak || 0)
        ),
        ...(primary.user?.weeklyCheckInLastDateKey || secondary.user?.weeklyCheckInLastDateKey
          ? {
              weeklyCheckInLastDateKey: [
                String(primary.user?.weeklyCheckInLastDateKey || ''),
                String(secondary.user?.weeklyCheckInLastDateKey || ''),
              ].sort().pop() || undefined,
            }
          : {}),
        weeklyCheckInTotalDays: Math.max(
          Number(primary.user?.weeklyCheckInTotalDays || 0),
          Number(secondary.user?.weeklyCheckInTotalDays || 0)
        ),
        followingIds: resolvedFollowing,
        followerIds: resolvedFollowerIds,
        followers: Math.max(Number(primary.user?.followers) || 0, resolvedFollowerIds.length),
        ...(mergedUpdated > 0 ? { updatedAt: mergedUpdated } : {}),
      },
    };
  }

  function ensureSeedUsers() {
    // Permanently remove legacy/deleted accounts and merge any duplicate-ID / duplicate-email accounts first
    registeredUsersStore = getDeduplicatedUsers(
      registeredUsersStore.filter((u: any) => !isPurgedLegacyUserEntry(u))
    );

    for (const seed of SEED_USERS) {
      const seedEmailLower = seed.email.trim().toLowerCase();
      let existingIdx = registeredUsersStore.findIndex((u: any) => {
        if (!u || !u.user) return false;
        const uEmail = String(u.email || u.user.email || '').trim().toLowerCase();
        if (uEmail === seedEmailLower) return true;
        if (Number(u.user.id) === seed.user.id) return true;
        if (seedEmailLower === 'owner@arabvoice.com' && u.user.role === 'owner') return true;
        if ((seed.user as any).role === 'owner' && u.user.role === 'owner') return true;
        return false;
      });

      const envOwnerPasswordHash =
        OWNER_ENV_PASSWORD.length >= 8 ? hashPasswordServer(OWNER_ENV_PASSWORD) : undefined;

      if (existingIdx === -1) {
        registeredUsersStore.unshift(
          normalizeUserEntry({
            ...seed,
            ...(envOwnerPasswordHash ? { passwordHash: envOwnerPasswordHash } : {}),
          })
        );
      } else {
        const existingEntry = registeredUsersStore[existingIdx];
        const existingUser = existingEntry.user || {};
        const preservedId = Number(existingUser.id) > 0 ? Number(existingUser.id) : seed.user.id;
        const currentBal = typeof existingUser.gifts === 'number' ? existingUser.gifts : seed.user.gifts;
        const existingName = existingUser.name;
        const safeSeedName =
          (!existingName || existingName === 'مستخدم جديد' || String(existingName).includes('سمو الأمير'))
            ? seed.user.name
            : existingName;
        const preservedAvatar =
          typeof existingUser.avatar === 'string' && existingUser.avatar.trim()
            ? existingUser.avatar
            : seed.user.avatar;
        const existingHash = existingEntry?.passwordHash;
        const nextHash =
          envOwnerPasswordHash && (!existingHash || !verifyPasswordHashServer(OWNER_ENV_PASSWORD, existingHash))
            ? envOwnerPasswordHash
            : existingHash;
        const configuredOwnerEmail =
          typeof process.env.OWNER_EMAIL === 'string' && process.env.OWNER_EMAIL.trim()
            ? process.env.OWNER_EMAIL.trim().toLowerCase()
            : '';
        registeredUsersStore[existingIdx] = normalizeUserEntry({
          ...seed,
          ...existingEntry,
          ...(configuredOwnerEmail ? { email: configuredOwnerEmail } : {}),
          ...(nextHash ? { passwordHash: nextHash } : {}),
          user: {
            ...seed.user,
            ...existingUser,
            id: preservedId,
            name: safeSeedName,
            avatar: preservedAvatar,
            role: 'owner',
            ...(configuredOwnerEmail ? { email: configuredOwnerEmail } : {}),
            gifts: currentBal,
            coins: currentBal,
            fishingCoins: currentBal,
            fruitCoins: currentBal,
          },
        });
      }
    }
    registeredUsersStore = getDeduplicatedUsers(registeredUsersStore);
  }

  function getDeduplicatedUsers(users: any[]): any[] {
    if (!Array.isArray(users)) return [];
    const userMap = new Map<number, any>();
    const emailToIdMap = new Map<string, number>();

    for (const raw of users) {
      const entry = normalizeUserEntry(raw);
      if (!entry || !entry.user) continue;
      const uId = Number(entry.user.id);
      const emailKey = String(entry.email || entry.user.email || '').trim().toLowerCase();
      const matchedIdByEmail =
        emailKey && emailKey.includes('@') && !emailKey.endsWith('@arabvoice.com')
          ? emailToIdMap.get(emailKey)
          : emailKey === 'owner@arabvoice.com'
            ? emailToIdMap.get(emailKey)
            : undefined;

      if (matchedIdByEmail !== undefined && matchedIdByEmail !== uId && userMap.has(matchedIdByEmail)) {
        const merged = mergeDuplicateUserEntries(userMap.get(matchedIdByEmail), entry);
        const winningId = Number(merged.user.id);
        if (winningId !== matchedIdByEmail) {
          userMap.delete(matchedIdByEmail);
        }
        userMap.set(winningId, merged);
        if (emailKey) emailToIdMap.set(emailKey, winningId);
        continue;
      }

      if (!userMap.has(uId)) {
        userMap.set(uId, entry);
        if (emailKey && (emailKey === 'owner@arabvoice.com' || !emailKey.endsWith('@arabvoice.com'))) {
          emailToIdMap.set(emailKey, uId);
        }
      } else {
        const merged = mergeDuplicateUserEntries(userMap.get(uId), entry);
        userMap.set(uId, merged);
        if (emailKey && (emailKey === 'owner@arabvoice.com' || !emailKey.endsWith('@arabvoice.com'))) {
          emailToIdMap.set(emailKey, Number(merged.user.id));
        }
      }
    }
    return Array.from(userMap.values());
  }

  // --- Local Disk Backup & Hybrid Persistence Fallback Solution ---
  const LOCAL_DB_PATH = path.join(process.cwd(), "local-db-fallback.json");

  function buildLocalBackupPayloadJson(): string {
    const data = {
      roomsStore,
      globalThemeStore,
      customButtonsStore,
      customEmojisStore,
      customEntrancesStore,
      roomDetailsStore: sanitizeRoomDetailsForPersistence(roomDetailsStore),
      bannedUsersStore,
      bannedDevicesStore,
      lockedRoomIdsStore,
      bannersStore,
      registeredUsersStore: getCachedDeduplicatedUsers().list,
      privateMessagesStore,
      fruitGridDailyStatsStore,
      gameDailyStatsStore,
      familiesStore,
      relationshipsStore,
      relationshipRequestsStore,
      appRevenueStore,
      slotsJackpotPoolStore,
      reportsStore,
      momentsStore,
      notificationsStore,
      roomGroupGamesStore,
      migratedUserIdsStore,
      deletedUserIdsStore,
      userRoomSessionsStore,
      cloudflareSfuUsageStore: cloudflareSfu.getUsageSnapshot(),
    };
    return JSON.stringify(data);
  }

  function saveLocalBackupSync() {
    try {
      const tmpPath = `${LOCAL_DB_PATH}.tmp`;
      fs.writeFileSync(tmpPath, buildLocalBackupPayloadJson(), "utf8");
      fs.renameSync(tmpPath, LOCAL_DB_PATH);
    } catch (err) {
      console.error("[Database] Failed to save state locally:", err);
    }
  }

  let isWritingLocalBackup = false;
  let hasPendingLocalBackup = false;

  async function flushLocalBackupAsync() {
    if (isWritingLocalBackup) {
      hasPendingLocalBackup = true;
      return;
    }
    isWritingLocalBackup = true;
    try {
      do {
        hasPendingLocalBackup = false;
        const json = buildLocalBackupPayloadJson();
        const tmpPath = `${LOCAL_DB_PATH}.tmp`;
        await fs.promises.writeFile(tmpPath, json, "utf8");
        await fs.promises.rename(tmpPath, LOCAL_DB_PATH);
      } while (hasPendingLocalBackup);
    } catch (err) {
      console.error("[Database] Failed to save state asynchronously:", err);
    } finally {
      isWritingLocalBackup = false;
    }
  }

  let isCloudSqlSyncing = false;
  let hasPendingCloudSqlSync = false;
  let scheduledCloudSqlTimer: ReturnType<typeof setTimeout> | null = null;
  let cloudSqlHydrateAttempted = false;
  let cloudSqlHydratePromise: Promise<void> | null = null;

  function buildCloudSqlSyncPayload() {
    const dedupedUsers = getDeduplicatedUsers(registeredUsersStore);
    const wallets: Array<{ userId: number; coins: number; diamonds: number; version: number }> = [];
    for (const entry of dedupedUsers) {
      const uid = Math.floor(Number(entry?.user?.id || 0));
      if (!Number.isFinite(uid) || uid <= 0) continue;
      const w = typeof economyDb !== 'undefined' ? economyDb.getWallet(uid) : null;
      if (w) {
        wallets.push({
          userId: uid,
          coins: Number(w.coins || 0),
          diamonds: Number(w.diamonds || 0),
          version: Number(w.version || 1),
        });
      } else {
        wallets.push({
          userId: uid,
          coins: getUserSeedCoins(entry.user),
          diamonds: getUserSeedDiamonds(entry.user),
          version: Math.max(1, Number(entry.user?.walletVersion || 1)),
        });
      }
    }

    return {
      registeredUsers: dedupedUsers,
      wallets,
      rooms: Array.isArray(roomsStore) ? roomsStore : [],
      families: Array.isArray(familiesStore) ? familiesStore : [],
      relationships: Array.isArray(relationshipsStore) ? relationshipsStore : [],
      banners: Array.isArray(bannersStore) ? bannersStore : [],
      moments: Array.isArray(momentsStore) ? momentsStore : [],
      snapshots: {
        globalThemeStore,
        customButtonsStore,
        customEmojisStore,
        customEntrancesStore,
        roomDetailsStore: sanitizeRoomDetailsForPersistence(roomDetailsStore),
        bannedUsersStore,
        bannedDevicesStore,
        lockedRoomIdsStore,
        bannersStore,
        privateMessagesStore,
        fruitGridDailyStatsStore,
        gameDailyStatsStore,
        relationshipRequestsStore,
        appRevenueStore,
        slotsJackpotPoolStore,
        reportsStore,
        momentsStore,
        notificationsStore,
        roomGroupGamesStore,
        migratedUserIdsStore,
        deletedUserIdsStore,
        cloudflareSfuUsageStore: cloudflareSfu.getUsageSnapshot(),
        activeRoomIds: (Array.isArray(roomsStore) ? roomsStore : []).map((r: any) => Number(r?.id)).filter((id: number) => id > 0),
      },
    };
  }

  async function flushCloudSqlSyncAsync() {
    if (!isCloudSqlConfigured()) return;
    if (isCloudSqlSyncing) {
      hasPendingCloudSqlSync = true;
      return;
    }
    isCloudSqlSyncing = true;
    try {
      do {
        hasPendingCloudSqlSync = false;
        await syncAppDataToCloudSql(buildCloudSqlSyncPayload());
      } while (hasPendingCloudSqlSync);
    } catch (err) {
      console.error("[Cloud SQL] Sync error (will retry on next change):", err);
    } finally {
      isCloudSqlSyncing = false;
    }
  }

  function scheduleCloudSqlSync(delayMs: number = 2500) {
    if (!isCloudSqlConfigured()) return;
    if (scheduledCloudSqlTimer) clearTimeout(scheduledCloudSqlTimer);
    scheduledCloudSqlTimer = setTimeout(() => {
      scheduledCloudSqlTimer = null;
      void flushCloudSqlSyncAsync();
    }, delayMs);
    scheduledCloudSqlTimer.unref?.();
  }

  async function ensureCloudSqlHydratedOnce(): Promise<void> {
    if (!isCloudSqlConfigured() || cloudSqlHydrateAttempted) return;
    if (cloudSqlHydratePromise) return cloudSqlHydratePromise;

    cloudSqlHydratePromise = (async () => {
      try {
        // Keep HMAC session signing secret stable across container restarts/redeploys
        // when process.env.AUTH_TOKEN_SECRET is not explicitly configured.
        if (!hasEnvAuthSecret) {
          const persistedSecret = await getServerSecretFromCloudSql(AUTH_SECRET_CLOUD_KEY);
          if (persistedSecret && persistedSecret.length >= 32) {
            AUTH_TOKEN_SECRET = persistedSecret;
            try {
              const secretFile = path.join(process.cwd(), "data", ".session-secret");
              fs.mkdirSync(path.dirname(secretFile), { recursive: true });
              fs.writeFileSync(secretFile, persistedSecret, { encoding: "utf8", mode: 0o600 });
            } catch {}
          } else {
            await saveServerSecretToCloudSql(AUTH_SECRET_CLOUD_KEY, AUTH_TOKEN_SECRET);
          }
        }

        const remote = await loadAppDataFromCloudSql();
        if (!remote) {
          // Brand-new Cloud SQL DB: push existing in-memory/local data into PostgreSQL
          if (registeredUsersStore.length > 0 || roomsStore.length > 0 || familiesStore.length > 0) {
            scheduleCloudSqlSync(1200);
          }
          cloudSqlHydrateAttempted = true;
          return;
        }

        const localHadBackupFile = fs.existsSync(LOCAL_DB_PATH);
        const LEGACY_MOCK_ROOM_IDS = new Set([52464, 54101, 55203, 101, 102, 103]);

        // Merge users safely (restore missing users or hydrate cleanly on fresh container)
        if (remote.registeredUsers.length > 0) {
          if (!localHadBackupFile || registeredUsersStore.length <= 1) {
            registeredUsersStore = getDeduplicatedUsers(remote.registeredUsers);
          } else {
            const byId = new Map<number, any>();
            for (const u of registeredUsersStore) {
              const id = Number(u?.user?.id || 0);
              if (id > 0) byId.set(id, u);
            }
            for (const ru of remote.registeredUsers) {
              const id = Number(ru?.user?.id || 0);
              if (id <= 0) continue;
              const existing = byId.get(id);
              if (!existing || Number(ru?.updatedAt || 0) > Number(existing?.updatedAt || 0)) {
                byId.set(id, ru);
              }
            }
            registeredUsersStore = getDeduplicatedUsers(Array.from(byId.values()));
          }
        }

        // Seed SQLite wallets from Cloud SQL when missing or older
        for (const rw of remote.wallets || []) {
          const uid = Number(rw?.userId || 0);
          if (uid <= 0) continue;
          const existingW = economyDb.getWallet(uid);
          if (!existingW) {
            const seeded = economyDb.ensureWallet(uid, Number(rw.coins || 0), Number(rw.diamonds || 0));
            const entry = registeredUsersStore.find((u: any) => Number(u?.user?.id) === uid);
            if (entry) syncWalletToUserEntry(entry, seeded);
          }
        }

        // Restore rooms/families/relationships/banners/moments & snapshots when fresh container has no local backup
        // or whenever a specific collection is empty locally while Cloud SQL has saved data.
        const remoteBanners =
          Array.isArray(remote.banners) && remote.banners.length > 0
            ? remote.banners
            : Array.isArray(remote.snapshots?.bannersStore)
              ? remote.snapshots.bannersStore
              : [];
        const remoteMoments =
          Array.isArray(remote.moments) && remote.moments.length > 0
            ? remote.moments
            : Array.isArray(remote.snapshots?.momentsStore)
              ? remote.snapshots.momentsStore
              : [];

        if (!localHadBackupFile || roomsStore.length === 0) {
          if (remote.rooms.length > 0) {
            const allowedIds = Array.isArray(remote.snapshots?.activeRoomIds)
              ? new Set<number>(remote.snapshots.activeRoomIds.map(Number))
              : null;
            roomsStore = remote.rooms.filter((r: any) => {
              const rid = Number(r?.id || 0);
              if (!rid || LEGACY_MOCK_ROOM_IDS.has(rid)) return false;
              if (allowedIds && !allowedIds.has(rid)) return false;
              return true;
            });
          }
        }
        if ((!localHadBackupFile || familiesStore.length === 0) && remote.families.length > 0) {
          familiesStore = remote.families;
        }
        if ((!localHadBackupFile || relationshipsStore.length === 0) && remote.relationships.length > 0) {
          relationshipsStore = remote.relationships;
        }
        if ((!localHadBackupFile || bannersStore.length === 0) && remoteBanners.length > 0) {
          bannersStore = sanitizeBanners(remoteBanners);
        }
        if ((!localHadBackupFile || momentsStore.length === 0) && remoteMoments.length > 0) {
          momentsStore = remoteMoments.filter((m: any) => m && m.id).slice(0, 200);
        }

        if (!localHadBackupFile) {
          const s = remote.snapshots || {};
          if (s.globalThemeStore && typeof s.globalThemeStore === 'object') globalThemeStore = s.globalThemeStore;
          if (Array.isArray(s.customButtonsStore)) customButtonsStore = s.customButtonsStore;
          if (Array.isArray(s.customEmojisStore)) customEmojisStore = s.customEmojisStore;
          if (Array.isArray(s.customEntrancesStore)) customEntrancesStore = s.customEntrancesStore;
          if (s.roomDetailsStore && typeof s.roomDetailsStore === 'object') {
            roomDetailsStore = sanitizeRoomDetailsForPersistence(s.roomDetailsStore);
          }
          if (Array.isArray(s.bannedUsersStore)) bannedUsersStore = s.bannedUsersStore;
          if (Array.isArray(s.bannedDevicesStore)) bannedDevicesStore = s.bannedDevicesStore;
          if (Array.isArray(s.lockedRoomIdsStore)) lockedRoomIdsStore = s.lockedRoomIdsStore;
          if (s.privateMessagesStore && typeof s.privateMessagesStore === 'object') privateMessagesStore = s.privateMessagesStore;
          if (s.fruitGridDailyStatsStore && typeof s.fruitGridDailyStatsStore === 'object') fruitGridDailyStatsStore = s.fruitGridDailyStatsStore;
          if (s.gameDailyStatsStore && typeof s.gameDailyStatsStore === 'object') gameDailyStatsStore = s.gameDailyStatsStore;
          if (Array.isArray(s.relationshipRequestsStore)) relationshipRequestsStore = s.relationshipRequestsStore;
          if (s.appRevenueStore && typeof s.appRevenueStore === 'object') appRevenueStore = s.appRevenueStore;
          if (typeof s.slotsJackpotPoolStore === 'number') slotsJackpotPoolStore = s.slotsJackpotPoolStore;
          if (Array.isArray(s.reportsStore)) reportsStore = s.reportsStore;
          if (s.notificationsStore && typeof s.notificationsStore === 'object') notificationsStore = s.notificationsStore;
          if (s.roomGroupGamesStore && typeof s.roomGroupGamesStore === 'object') roomGroupGamesStore = s.roomGroupGamesStore;
          if (s.migratedUserIdsStore && typeof s.migratedUserIdsStore === 'object') migratedUserIdsStore = s.migratedUserIdsStore;
          if (Array.isArray(s.deletedUserIdsStore)) deletedUserIdsStore = s.deletedUserIdsStore.map(Number).filter((n: number) => Number.isFinite(n) && n > 0);
        }
        const remoteSfuUsage = remote.snapshots?.cloudflareSfuUsageStore;
        if (remoteSfuUsage && typeof remoteSfuUsage === 'object') {
          cloudflareSfu.hydrateUsage(remoteSfuUsage);
          cloudflareSfuUsageStore = cloudflareSfu.getUsageSnapshot();
        }

        ensureSeedUsers();
        console.log("[Cloud SQL] Lazy hydration complete.");
        cloudSqlHydrateAttempted = true;
      } catch (err) {
        console.error("[Cloud SQL] Lazy hydration failed (continuing with local backup):", err);
        cloudSqlHydrateAttempted = true;
      } finally {
        cloudSqlHydratePromise = null;
      }
    })();

    return cloudSqlHydratePromise;
  }

  function saveLocalBackup() {
    invalidateHotScalabilityCaches();
    void flushLocalBackupAsync();
    scheduleCloudSqlSync(2500);
  }

  let scheduledBackupTimer: ReturnType<typeof setTimeout> | null = null;
  function scheduleLocalBackup(delayMs: number = 900) {
    invalidateHotScalabilityCaches();
    if (scheduledBackupTimer) clearTimeout(scheduledBackupTimer);
    scheduledBackupTimer = setTimeout(() => {
      scheduledBackupTimer = null;
      void flushLocalBackupAsync();
      scheduleCloudSqlSync(2500);
    }, delayMs);
  }

  function loadLocalBackup() {
    try {
      if (fs.existsSync(LOCAL_DB_PATH)) {
        const fileContent = fs.readFileSync(LOCAL_DB_PATH, "utf8").trim();
        if (fileContent) {
          const parsed = JSON.parse(fileContent);
          const LEGACY_MOCK_ROOM_IDS = new Set([52464, 54101, 55203, 101, 102, 103]);
          if (parsed.roomsStore && Array.isArray(parsed.roomsStore)) {
            roomsStore = parsed.roomsStore.filter((r: any) => r && !LEGACY_MOCK_ROOM_IDS.has(Number(r.id)));
          }
          if (parsed.globalThemeStore !== undefined) globalThemeStore = parsed.globalThemeStore;
          if (parsed.cloudflareSfuUsageStore) {
            cloudflareSfu.hydrateUsage(parsed.cloudflareSfuUsageStore);
            cloudflareSfuUsageStore = cloudflareSfu.getUsageSnapshot();
          }
          if (parsed.customButtonsStore && Array.isArray(parsed.customButtonsStore)) {
            const filtered = parsed.customButtonsStore
              .filter((b: any) => b && b.id && !REMOVED_EXTERNAL_GAME_IDS.has(b.id))
              .map((b: any) => {
                const rawImg = typeof b.image === "string" ? b.image : "";
                if (
                  b.id === "fruit_grid" &&
                  (!rawImg ||
                    rawImg.startsWith("/games/covers/") ||
                    rawImg === "/assets/aistudio/image_eff9e186.png")
                ) {
                  return { ...b, image: "/assets/games/fruit_cover.webp" };
                }
                if (
                  b.id === "bear_feast" &&
                  (!rawImg ||
                    rawImg.startsWith("/games/covers/") ||
                    rawImg === "/assets/aistudio/image_c3b38ad4.png" ||
                    rawImg.includes("unsplash.com/photo-1589656966895"))
                ) {
                  return { ...b, image: "/assets/games/bear_feast_cover.webp" };
                }
                return rawImg.startsWith("/games/covers/") ? { ...b, image: "" } : b;
              });
            const hasSlotsSpin = filtered.some((b: any) => b && b.id === "slots_spin");
            if (!hasSlotsSpin && filtered.length > 0) {
              filtered.unshift({
                id: "slots_spin",
                name: "سبين SLOTS 🎰",
                image: "/assets/games/slots_spin_cover.jpg",
              });
            }
            const rsgDefaults = [
              { id: "rsg_crash", name: "كراش 🚀", image: "/rsg-games/crash_icon.png" },
              { id: "rsg_coinflip", name: "العملة 🪙", image: "/rsg-games/coinflip_icon.png" },
              { id: "rsg_keno", name: "كينو 🎱", image: "/rsg-games/keno_icon.png" },
            ];
            for (const g of rsgDefaults) {
              if (!filtered.some((b: any) => b && b.id === g.id)) {
                filtered.push(g);
              }
            }
            customButtonsStore = filtered.length > 0 ? filtered : [...DEFAULT_ORIGINAL_BUTTONS];
          }
          if (typeof parsed.slotsJackpotPoolStore === "number" && parsed.slotsJackpotPoolStore > 0) {
            slotsJackpotPoolStore = Math.floor(parsed.slotsJackpotPoolStore);
          }
          if (parsed.customEmojisStore && Array.isArray(parsed.customEmojisStore)) {
            const defaultById = new Map(DEFAULT_UNIFIED_FLUENT_EMOJIS.map((em) => [em.id, em]));
            const withoutLegacyPacks = parsed.customEmojisStore
              .filter((em: any) => !isLegacyDefaultEmojiId(em?.id, em?.category))
              .map((em: any) => {
                const def = defaultById.get(String(em?.id || ''));
                return def
                  ? { ...em, name: def.name, svg: def.svg, staticSvg: def.staticSvg, duration: def.duration, category: def.category }
                  : em;
              });
            const existingIds = new Set(withoutLegacyPacks.map((em: any) => String(em?.id || '')));
            const toAdd = DEFAULT_UNIFIED_FLUENT_EMOJIS.filter((em) => !existingIds.has(em.id));
            customEmojisStore = [...toAdd, ...withoutLegacyPacks];
          }
          if (parsed.customEntrancesStore && Array.isArray(parsed.customEntrancesStore)) customEntrancesStore = parsed.customEntrancesStore;
          if (parsed.roomDetailsStore) {
            // Clear any leftover ghost seat occupants from previous server runtime
            const cleanedDetails: typeof roomDetailsStore = {};
            for (const [rKey, detail] of Object.entries(parsed.roomDetailsStore as Record<string, any>)) {
              if (detail) {
                cleanedDetails[Number(rKey)] = {
                  ...detail,
                  seatOccupants: {},
                  musicState: null,
                  musicPlaylist: [],
                };
              }
            }
            roomDetailsStore = cleanedDetails;
          }
          if (parsed.bannedUsersStore && Array.isArray(parsed.bannedUsersStore)) bannedUsersStore = parsed.bannedUsersStore;
          if (parsed.bannedDevicesStore && Array.isArray(parsed.bannedDevicesStore)) bannedDevicesStore = parsed.bannedDevicesStore;
          if (parsed.lockedRoomIdsStore && Array.isArray(parsed.lockedRoomIdsStore)) lockedRoomIdsStore = parsed.lockedRoomIdsStore;
          globalBroadcastStore = "";
          if (parsed.bannersStore && Array.isArray(parsed.bannersStore)) bannersStore = sanitizeBanners(parsed.bannersStore);
          if (parsed.registeredUsersStore && Array.isArray(parsed.registeredUsersStore)) registeredUsersStore = parsed.registeredUsersStore.map(normalizeUserEntry);
          if (parsed.privateMessagesStore && typeof parsed.privateMessagesStore === 'object') privateMessagesStore = parsed.privateMessagesStore;
          if (parsed.fruitGridDailyStatsStore && typeof parsed.fruitGridDailyStatsStore === 'object') fruitGridDailyStatsStore = parsed.fruitGridDailyStatsStore;
          if (parsed.gameDailyStatsStore && typeof parsed.gameDailyStatsStore === 'object') gameDailyStatsStore = parsed.gameDailyStatsStore;
          if (parsed.familiesStore && Array.isArray(parsed.familiesStore)) {
            familiesStore = parsed.familiesStore.map(normalizeFamilyRecord).filter(Boolean);
          }
          if (parsed.relationshipsStore && Array.isArray(parsed.relationshipsStore)) {
            relationshipsStore = parsed.relationshipsStore.map(normalizeRelationshipRecord).filter(Boolean);
          }
          if (parsed.relationshipRequestsStore && Array.isArray(parsed.relationshipRequestsStore)) {
            relationshipRequestsStore = parsed.relationshipRequestsStore.map(normalizeRelationshipRequestRecord).filter(Boolean);
          }
          if (parsed.appRevenueStore && typeof parsed.appRevenueStore === 'object') {
            appRevenueStore = {
              privateLuckyBagFeesCoins: Math.max(0, Math.floor(Number(parsed.appRevenueStore.privateLuckyBagFeesCoins) || 0)),
              privateLuckyBagCount: Math.max(0, Math.floor(Number(parsed.appRevenueStore.privateLuckyBagCount) || 0)),
            };
          }
          if (parsed.reportsStore && Array.isArray(parsed.reportsStore)) {
            reportsStore = parsed.reportsStore.filter((r: any) => r && r.id).slice(0, 250);
          }
          if (parsed.momentsStore && Array.isArray(parsed.momentsStore)) {
            momentsStore = parsed.momentsStore.filter((m: any) => m && m.id).slice(0, 200);
          }
          if (parsed.notificationsStore && typeof parsed.notificationsStore === 'object') {
            notificationsStore = parsed.notificationsStore;
          }
          if (parsed.roomGroupGamesStore && typeof parsed.roomGroupGamesStore === 'object') {
            roomGroupGamesStore = parsed.roomGroupGamesStore;
          }
          if (parsed.migratedUserIdsStore && typeof parsed.migratedUserIdsStore === 'object') {
            migratedUserIdsStore = parsed.migratedUserIdsStore;
          }
          if (Array.isArray(parsed.deletedUserIdsStore)) {
            deletedUserIdsStore = parsed.deletedUserIdsStore.map(Number).filter((n: number) => Number.isFinite(n) && n > 0);
          }
          if (parsed.userRoomSessionsStore && typeof parsed.userRoomSessionsStore === 'object') {
            userRoomSessionsStore = parsed.userRoomSessionsStore;
            pruneSessionsForDeletedRooms();
          }
          ensureSeedUsers();
          console.log("[Fallback Cache] loaded previous state from local-db-fallback.json successfully!");
        }
      }
      ensureSeedUsers();
    } catch (err) {
      console.error("[Fallback Cache] Error parsing local-db-fallback.json:", err);
    }
  }

  // Self-load previous data on server startup (pure self-hosted store, no quota limits)
  loadLocalBackup();

  // Lazy Cloud SQL hydration runs once on the first non-health /api request (no startup probe)
  app.use('/api', async (req, _res, next) => {
    if (req.path === '/health' || !isCloudSqlConfigured() || cloudSqlHydrateAttempted) {
      next();
      return;
    }
    try {
      await ensureCloudSqlHydratedOnce();
    } catch {}
    next();
  });

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() });
  });

  app.get("/api/owner/cloudsql/status", async (req, res) => {
    if (!verifyOwnerCaller(req)) {
      return res.status(403).json({ error: "هذا القسم مخصص لمالك التطبيق فقط" });
    }
    try {
      const counts = await getCloudSqlCounts();
      res.json({ status: "ok", ...counts });
    } catch {
      res.status(500).json({ error: "تعذر قراءة حالة قاعدة البيانات الدائمة حالياً" });
    }
  });

  app.post("/api/owner/cloudsql/sync", async (req, res) => {
    if (!verifyOwnerCaller(req)) {
      return res.status(403).json({ error: "هذا الإجراء مخصص لمالك التطبيق فقط" });
    }
    if (!isCloudSqlConfigured()) {
      return res.status(400).json({ error: "قاعدة البيانات الدائمة غير مهيأة" });
    }
    try {
      const result = await syncAppDataToCloudSql(buildCloudSqlSyncPayload());
      res.json({ status: "ok", ...result });
    } catch {
      res.status(500).json({ error: "تعذر مزامنة البيانات حالياً، حاول مرة أخرى" });
    }
  });

  app.get("/api/rooms/:roomId/participants", (req, res) => {
    const roomId = req.params.roomId;
    res.json({ roomId, participants: getRoomParticipants(roomId) });
  });

  // Economy helpers backed by SQLite ACID transactions + append-only ledger
  const economyDb = getEconomyDb();

  function getUserSeedCoins(u: any): number {
    if (!u) return 0;
    const raw = typeof u.gifts === 'number' ? u.gifts : (typeof u.coins === 'number' ? u.coins : 0);
    return Math.max(0, Math.floor(Number(raw) || 0));
  }

  function getUserSeedDiamonds(u: any): number {
    if (!u) return 0;
    return Math.max(0, Math.floor(Number(u.diamonds) || 0));
  }

  function syncWalletToUserEntry(entry: any, wallet: WalletRecord): void {
    if (!entry || !entry.user) return;
    entry.user.gifts = wallet.coins;
    entry.user.coins = wallet.coins;
    entry.user.fishingCoins = wallet.coins;
    entry.user.fruitCoins = wallet.coins;
    entry.user.diamonds = wallet.diamonds;
    entry.user.walletVersion = wallet.version;
    entry.user.updatedAt = wallet.updatedAt;
    entry.updatedAt = wallet.updatedAt;
  }

  function getRequestIdemKey(req: express.Request): string | null {
    const hdr = req.headers['x-idempotency-key'];
    const raw = (Array.isArray(hdr) ? hdr[0] : hdr) || (typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey : '');
    const clean = String(raw || '').trim();
    if (!clean) return null;
    return clean.slice(0, 128);
  }

  function sendEconomyTxError(res: express.Response, err: any, fallbackMessage: string) {
    const e = err as EconomyTxError;
    if (e && typeof e.status === 'number' && e.status >= 400 && e.status < 500) {
      return res.status(e.status).json({
        error: e.message || fallbackMessage,
        code: e.code,
        ...(e.balance !== undefined ? { balance: e.balance } : {}),
        ...(e.version !== undefined ? { walletVersion: e.version } : {}),
      });
    }
    console.error("[Economy Error]:", err);
    return res.status(500).json({ error: fallbackMessage });
  }

  // Ensure every loaded account has an authoritative wallet row in SQLite
  if (Array.isArray(registeredUsersStore)) {
    for (const entry of registeredUsersStore) {
      if (entry?.user && Number(entry.user.id) > 0) {
        const w = economyDb.ensureWallet(Number(entry.user.id), getUserSeedCoins(entry.user), getUserSeedDiamonds(entry.user));
        syncWalletToUserEntry(entry, w);
      }
    }
  }

  function isSafeRasterImageDataUrl(val: unknown, maxLen: number): string | null {
    if (typeof val !== 'string') return null;
    const trimmed = val.trim();
    if (trimmed.length < 32 || trimmed.length > maxLen) return null;
    const match = trimmed.match(/^data:image\/(webp|jpeg|jpg|png);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) return null;
    return trimmed;
  }

  function runSmartRetentionCleanup(reason: string = 'periodic') {
    const now = Date.now();
    const ROOM_CHAT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;      // 7 days for room text chat
    const ROOM_IMAGE_MAX_AGE_MS = 48 * 60 * 60 * 1000;         // 48 hours for room chat images
    const ROOM_MAX_ACTIVE_IMAGES = 5;                           // keep at most 5 newest images per room
    const PRIVATE_MSG_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;   // 30 days for private text chat
    const PRIVATE_MEDIA_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000; // 14 days for private images/audio
    const NOTIF_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;         // 14 days for notifications
    const NOTIF_MAX_PER_USER = 40;
    const BET_FEED_MAX_AGE_MS = 30 * 60 * 1000;                // 30 minutes for transient game bet feeds
    const PRESENCE_STALE_MS = HTTP_PRESENCE_TTL_MS * 4;

    let roomMessagesRemoved = 0;
    let roomImagesStripped = 0;
    let privateMsgsRemoved = 0;
    let privateMediaStripped = 0;
    let privateThreadsRemoved = 0;
    let notificationsRemoved = 0;
    let betEpochsRemoved = 0;
    let idempotencyRemoved = 0;
    let persistedDirty = false;

    // 1. Room chat messages & embedded images (NEVER touches room settings/metadata/owners)
    try {
      for (const [, detail] of Object.entries(roomDetailsStore || {})) {
        if (!detail || !Array.isArray(detail.messages)) continue;
        const originalLen = detail.messages.length;
        const kept = detail.messages
          .filter((m: any) => {
            if (!m) return false;
            const ts = Number(m.timestamp || 0);
            if (ts > 0 && now - ts > ROOM_CHAT_MAX_AGE_MS) return false;
            return true;
          })
          .slice(0, 50);

        if (kept.length !== originalLen) {
          roomMessagesRemoved += (originalLen - kept.length);
          detail.messages = kept;
          persistedDirty = true;
        }

        // Messages are newest-first in roomDetailsStore[id].messages
        let activeImageCount = 0;
        for (const m of detail.messages) {
          if (m && typeof m.imageUrl === 'string' && m.imageUrl.length > 0) {
            const ts = Number(m.timestamp || 0);
            const tooOld = ts > 0 && now - ts > ROOM_IMAGE_MAX_AGE_MS;
            if (tooOld || activeImageCount >= ROOM_MAX_ACTIVE_IMAGES) {
              delete m.imageUrl;
              m.imageExpired = true;
              roomImagesStripped++;
              persistedDirty = true;
            } else {
              activeImageCount++;
            }
          }
        }
      }
    } catch {}

    // 2. Private chat messages & embedded media (keeps active conversations, clears old media/history)
    try {
      for (const [chatId, chat] of Object.entries(privateMessagesStore || {})) {
        if (!chat || typeof chat !== 'object') continue;
        if (Array.isArray(chat.messages)) {
          const origLen = chat.messages.length;
          const nextMsgs = chat.messages
            .filter((m: any) => {
              if (!m) return false;
              const ts = Number(m.timestamp || 0);
              if (ts > 0 && now - ts > PRIVATE_MSG_MAX_AGE_MS) return false;
              return true;
            })
            .slice(-100);

          if (nextMsgs.length !== origLen) {
            privateMsgsRemoved += (origLen - nextMsgs.length);
            chat.messages = nextMsgs;
            persistedDirty = true;
          }

          for (const m of chat.messages) {
            const ts = Number(m?.timestamp || 0);
            if (ts > 0 && now - ts > PRIVATE_MEDIA_MAX_AGE_MS) {
              if (m.imageUrl) {
                delete m.imageUrl;
                m.imageExpired = true;
                privateMediaStripped++;
                persistedDirty = true;
              }
              if (m.audioUrl) {
                delete m.audioUrl;
                m.audioExpired = true;
                privateMediaStripped++;
                persistedDirty = true;
              }
            }
          }
        }
        const threadUpdatedAt = Number(chat.updatedAt || chat.lastMessage?.timestamp || 0);
        const isEmpty = !Array.isArray(chat.messages) || chat.messages.length === 0;
        if (isEmpty && threadUpdatedAt > 0 && now - threadUpdatedAt > PRIVATE_MSG_MAX_AGE_MS) {
          delete privateMessagesStore[chatId];
          privateThreadsRemoved++;
          persistedDirty = true;
        }
      }
    } catch {}

    // 3. Notifications (keeps latest 40 within 14 days)
    try {
      for (const [uidKey, list] of Object.entries(notificationsStore || {})) {
        if (!Array.isArray(list)) {
          delete notificationsStore[uidKey];
          persistedDirty = true;
          continue;
        }
        const origLen = list.length;
        const kept = list
          .filter((n: any) => {
            if (!n) return false;
            const ts = Number(n.createdAt || 0);
            if (ts > 0 && now - ts > NOTIF_MAX_AGE_MS) return false;
            return true;
          })
          .slice(0, NOTIF_MAX_PER_USER);

        if (kept.length !== origLen) {
          notificationsRemoved += (origLen - kept.length);
          if (kept.length === 0) {
            delete notificationsStore[uidKey];
          } else {
            notificationsStore[uidKey] = kept;
          }
          persistedDirty = true;
        }
      }
    } catch {}

    // 4. Transient game round bet feeds (in-memory only)
    try {
      for (const feedKey of ['fruit-bet', 'bear-bet', 'fruit-grid-bet'] as const) {
        const feedMap = gameRoundBetsStore[feedKey];
        if (!feedMap) continue;
        for (const [epoch, records] of feedMap.entries()) {
          if (!Array.isArray(records) || records.length === 0) {
            feedMap.delete(epoch);
            betEpochsRemoved++;
            continue;
          }
          const newestTs = records.reduce((acc, r) => Math.max(acc, Number(r?.ts || 0)), 0);
          if (newestTs > 0 && now - newestTs > BET_FEED_MAX_AGE_MS) {
            feedMap.delete(epoch);
            betEpochsRemoved++;
          }
        }
      }
    } catch {}

    // 5. Stale HTTP room presence cache (in-memory only)
    try {
      for (const [roomKey, usersMap] of httpRoomPresence.entries()) {
        for (const [uid, entry] of usersMap.entries()) {
          if (!entry || now - Number(entry.lastSeen || 0) > PRESENCE_STALE_MS) {
            usersMap.delete(uid);
          }
        }
        if (usersMap.size === 0) {
          httpRoomPresence.delete(roomKey);
        }
      }
    } catch {}

    // 6. Expired SQLite idempotency keys (NEVER touches wallets, ledger, or recharge records)
    try {
      idempotencyRemoved = economyDb.pruneOldIdempotencyKeys();
    } catch {}

    if (persistedDirty) {
      scheduleLocalBackup(5000);
    }

    const totalCleaned =
      roomMessagesRemoved +
      roomImagesStripped +
      privateMsgsRemoved +
      privateMediaStripped +
      privateThreadsRemoved +
      notificationsRemoved +
      betEpochsRemoved +
      idempotencyRemoved;

    if (totalCleaned > 0) {
      console.log(
        `[Retention Cleanup:${reason}] roomMsgs=${roomMessagesRemoved}, roomImgs=${roomImagesStripped}, privMsgs=${privateMsgsRemoved}, privMedia=${privateMediaStripped}, privThreads=${privateThreadsRemoved}, notifs=${notificationsRemoved}, betEpochs=${betEpochsRemoved}, idem=${idempotencyRemoved}`
      );
    }
  }

  setTimeout(() => runSmartRetentionCleanup('startup'), 30_000).unref();
  setInterval(() => runSmartRetentionCleanup('hourly'), 60 * 60 * 1000).unref();

  app.get("/api/wallet/me", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    const w = economyDb.ensureWallet(Number(caller.id), getUserSeedCoins(caller), getUserSeedDiamonds(caller));
    res.json({ status: "ok", wallet: w, balance: w.coins, diamonds: w.diamonds, walletVersion: w.version });
  });

  app.get("/api/owner/ledger", (req, res) => {
    if (!verifyOwnerCaller(req) && !verifyCallerPermission(req, 'canRechargeCoins')) {
      return res.status(403).json({ error: "هذا السجل مخصص لمالك التطبيق فقط" });
    }
    const userIdQ = req.query.userId ? Number(req.query.userId) : null;
    const reasonQ = typeof req.query.reason === 'string' ? req.query.reason : null;
    const limitQ = req.query.limit ? Number(req.query.limit) : 80;
    const offsetQ = req.query.offset ? Number(req.query.offset) : 0;
    const result = economyDb.getLedgerEntries({
      userId: userIdQ && Number.isFinite(userIdQ) && userIdQ > 0 ? userIdQ : null,
      reason: reasonQ,
      limit: limitQ,
      offset: offsetQ,
    });
    const summary = economyDb.getLedgerSummary();
    res.json({ status: "ok", summary, total: result.total, entries: result.entries });
  });

  // Helper to record ONLY server-verified game stats into the daily leaderboards
  function recordVerifiedGameLeaderboardStat(
    gameKey: 'fruit-grid' | 'bear-feast' | 'fruit77' | 'slots-spin' | 'rsg-crash' | 'rsg-coinflip' | 'rsg-keno',
    userId: number,
    betAmount: number,
    winAmount: number
  ) {
    const uid = String(Math.floor(Number(userId)));
    const safeBet = Math.max(0, Math.floor(Number(betAmount) || 0));
    const safeWin = Math.max(0, Math.floor(Number(winAmount) || 0));
    if (!uid || uid === '0' || (safeBet <= 0 && safeWin <= 0)) return null;

    const dateKey = getServerDateKey();
    const regEntry = registeredUsersStore.find((u: any) => u && u.user && String(u.user.id) === uid);
    const resolvedName = String(regEntry?.user?.name || 'لاعب').trim() || 'لاعب';
    const resolvedAvatar = String(regEntry?.user?.avatar || '').trim() || undefined;

    const targetStore = gameKey === 'fruit-grid'
      ? fruitGridDailyStatsStore
      : (gameDailyStatsStore[gameKey] = gameDailyStatsStore[gameKey] || {});
    if (!targetStore[dateKey]) targetStore[dateKey] = {};

    const prev = targetStore[dateKey][uid] || {
      userId: uid,
      userName: resolvedName,
      userAvatar: resolvedAvatar,
      totalWin: 0,
      totalBet: 0,
      roundsPlayed: 0,
      updatedAt: Date.now(),
    };

    targetStore[dateKey][uid] = {
      userId: uid,
      userName: resolvedName,
      userAvatar: resolvedAvatar || prev.userAvatar,
      totalWin: prev.totalWin + safeWin,
      totalBet: prev.totalBet + safeBet,
      roundsPlayed: prev.roundsPlayed + (safeBet > 0 ? 1 : 0),
      updatedAt: Date.now(),
    };

    const keys = Object.keys(targetStore).sort();
    while (keys.length > 7) {
      const oldest = keys.shift();
      if (oldest) delete targetStore[oldest];
    }

    const updatedLeaderboard = getGameLeaderboard(gameKey, dateKey);
    const lbPayload = JSON.stringify({
      type: gameKey === 'fruit-grid' ? "fruit-grid-leaderboard-updated" : "game-leaderboard-updated",
      game: gameKey,
      date: dateKey,
      leaderboard: updatedLeaderboard,
    });
    for (const [peerWs] of activePeers.entries()) {
      if (peerWs.readyState === WebSocket.OPEN) {
        peerWs.send(lbPayload);
      }
    }
    return updatedLeaderboard;
  }

  function mapGameKeyToBetFeedType(gameKey: 'bear-feast' | 'fruit77' | 'fruit-grid'): 'bear-bet' | 'fruit-bet' | 'fruit-grid-bet' {
    if (gameKey === 'bear-feast') return 'bear-bet';
    if (gameKey === 'fruit77') return 'fruit-bet';
    return 'fruit-grid-bet';
  }

  function enforceGameRateLimit(res: express.Response, userId: number, gameKey: string): boolean {
    const rl = checkGameRateLimit(userId, gameKey);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(Math.ceil(rl.retryAfterMs / 1000)));
      res.status(429).json({ error: "طلبات سريعة جداً — يرجى الانتظار لحظة" });
      return false;
    }
    return true;
  }

  // Server-authoritative game bet lock (CSPRNG + atomic debit + single payout)
  app.post("/api/games/:gameKey/bet", (req, res, next) => {
    const gameKey = String(req.params.gameKey || '').trim();
    if (gameKey.startsWith('rsg-')) return next();
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    if (gameKey !== 'bear-feast' && gameKey !== 'fruit77' && gameKey !== 'fruit-grid') {
      return res.status(400).json({ error: "اللعبة غير صالحة" });
    }
    if (!enforceGameRateLimit(res, Number(caller.id), gameKey)) return;
    const epochCheck = validateRoundEpochWindow(gameKey, req.body?.epoch, 'bet');
    if (!epochCheck.valid) {
      return res.status(400).json({ error: epochCheck.error || "رقم الجولة غير صالح", currentEpoch: epochCheck.currentEpoch });
    }
    const epoch = epochCheck.epoch;
    const choiceKey = String(req.body?.choiceKey || '').trim();
    const policy = getRegisteredGamePolicy(gameKey)!;
    const betCheck = isValidGameBetAmount(policy, req.body?.amount);
    if (!choiceKey || !betCheck.valid) {
      return res.status(400).json({ error: "بيانات الرهان غير صالحة" });
    }
    const amount = betCheck.amount;
    const rawBetId = String(req.body?.betId || getRequestIdemKey(req) || `${caller.id}-${gameKey}-${epoch}-${choiceKey}-${crypto.randomBytes(4).toString('hex')}`).slice(0, 128);
    try {
      const idx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === Number(caller.id));
      const userEntry = idx !== -1 ? registeredUsersStore[idx] : null;
      const locked = economyDb.lockGameBet({
        betId: rawBetId,
        gameKey,
        epoch,
        userId: Number(caller.id),
        choiceKey,
        amount,
        seedCoins: getUserSeedCoins(userEntry?.user || caller),
        seedDiamonds: getUserSeedDiamonds(userEntry?.user || caller),
      });
      if (idx !== -1) {
        syncWalletToUserEntry(registeredUsersStore[idx], locked.wallet);
        registeredUsersStore[idx] = normalizeUserEntry(registeredUsersStore[idx]);
        scheduleLocalBackup(1200);
        broadcastUserWalletEvent(registeredUsersStore[idx].user);
      }
      if (!locked.alreadyPlaced) {
        const feedType = mapGameKeyToBetFeedType(gameKey);
        const feedPayload: any = {
          type: feedType,
          betId: rawBetId,
          userId: String(caller.id),
          userName: userEntry?.user?.name || caller.name || 'لاعب',
          userAvatar: userEntry?.user?.avatar || caller.avatar || undefined,
          amount,
          epoch,
        };
        if (feedType === 'fruit-bet') feedPayload.betType = choiceKey;
        else feedPayload.slotId = choiceKey;
        const recorded = recordGameRoundBet(feedPayload);
        if (recorded) {
          const msg = JSON.stringify(recorded);
          for (const [peerWs] of activePeers.entries()) {
            if (peerWs.readyState === WebSocket.OPEN) peerWs.send(msg);
          }
        }
      }
      res.json({
        status: "ok",
        bet: locked.bet,
        balance: locked.wallet.coins,
        walletVersion: locked.wallet.version,
        alreadyPlaced: locked.alreadyPlaced,
      });
    } catch (err) {
      return sendEconomyTxError(res, err, "تعذر تسجيل الرهان");
    }
  });

  // Server-authoritative clear/refund bets BEFORE round settles
  app.post("/api/games/:gameKey/clear-bets", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    const gameKey = String(req.params.gameKey || '').trim();
    if (gameKey !== 'bear-feast' && gameKey !== 'fruit77' && gameKey !== 'fruit-grid') {
      return res.status(400).json({ error: "اللعبة غير صالحة" });
    }
    if (!enforceGameRateLimit(res, Number(caller.id), gameKey)) return;
    const epochCheck = validateRoundEpochWindow(gameKey, req.body?.epoch, 'clear');
    if (!epochCheck.valid) {
      return res.status(400).json({ error: epochCheck.error || "رقم الجولة غير صالح", currentEpoch: epochCheck.currentEpoch });
    }
    const epoch = epochCheck.epoch;
    try {
      const idx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === Number(caller.id));
      const userEntry = idx !== -1 ? registeredUsersStore[idx] : null;
      const refunded = economyDb.refundGameBets({
        gameKey,
        epoch,
        userId: Number(caller.id),
        seedCoins: getUserSeedCoins(userEntry?.user || caller),
        seedDiamonds: getUserSeedDiamonds(userEntry?.user || caller),
      });
      if (idx !== -1 && refunded.refundedAmount > 0) {
        syncWalletToUserEntry(registeredUsersStore[idx], refunded.wallet);
        registeredUsersStore[idx] = normalizeUserEntry(registeredUsersStore[idx]);
        scheduleLocalBackup(1200);
        broadcastUserWalletEvent(registeredUsersStore[idx].user);
        const feedType = mapGameKeyToBetFeedType(gameKey);
        const existingFeed = gameRoundBetsStore[feedType].get(epoch);
        if (existingFeed) {
          gameRoundBetsStore[feedType].set(
            epoch,
            existingFeed.filter((b) => String(b.userId) !== String(caller.id))
          );
        }
        const clearMsg = JSON.stringify({
          type: "game-bet-cleared",
          game: feedType,
          epoch,
          userId: String(caller.id),
        });
        for (const [peerWs] of activePeers.entries()) {
          if (peerWs.readyState === WebSocket.OPEN) peerWs.send(clearMsg);
        }
      }
      res.json({
        status: "ok",
        refundedAmount: refunded.refundedAmount,
        refundedCount: refunded.refundedCount,
        balance: refunded.wallet.coins,
        walletVersion: refunded.wallet.version,
      });
    } catch (err) {
      return sendEconomyTxError(res, err, "تعذر إلغاء الرهان");
    }
  });

  app.get("/api/games/:gameKey/round", (req, res) => {
    const gameKey = String(req.params.gameKey || '').trim();
    if (gameKey !== 'bear-feast' && gameKey !== 'fruit77' && gameKey !== 'fruit-grid') {
      return res.status(400).json({ error: "اللعبة غير صالحة" });
    }
    const epoch = Math.floor(Number(req.query.epoch));
    if (!Number.isFinite(epoch) || epoch <= 0) {
      return res.status(400).json({ error: "رقم الجولة غير صالح" });
    }
    const info = economyDb.getGameRound(gameKey, epoch);
    res.json({ status: "ok", epoch, roundStatus: info.status, result: info.result, settledAt: info.settledAt });
  });

  app.get("/api/games/:gameKey/history", (req, res, next) => {
    const gameKey = String(req.params.gameKey || '').trim();
    if (gameKey.startsWith('rsg-')) return next();
    if (gameKey !== 'bear-feast' && gameKey !== 'fruit77' && gameKey !== 'fruit-grid') {
      return res.status(400).json({ error: "اللعبة غير صالحة" });
    }
    const limit = Math.max(1, Math.min(30, Math.floor(Number(req.query.limit) || 20)));
    res.json({ status: "ok", gameKey, history: economyDb.getRecentGameRounds(gameKey, limit) });
  });

  app.post("/api/games/:gameKey/settle", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    const gameKey = String(req.params.gameKey || '').trim();
    if (gameKey !== 'bear-feast' && gameKey !== 'fruit77' && gameKey !== 'fruit-grid') {
      return res.status(400).json({ error: "اللعبة غير صالحة" });
    }
    if (!enforceGameRateLimit(res, Number(caller.id), gameKey)) return;
    const epochCheck = validateRoundEpochWindow(gameKey, req.body?.epoch, 'settle');
    if (!epochCheck.valid) {
      return res.status(400).json({ error: epochCheck.error || "رقم الجولة غير صالح", currentEpoch: epochCheck.currentEpoch });
    }
    const epoch = epochCheck.epoch;
    try {
      const settled = economyDb.settleGameRound(gameKey, epoch);
      for (const p of settled.payouts) {
        const idx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === Number(p.userId));
        if (idx !== -1) {
          syncWalletToUserEntry(registeredUsersStore[idx], p.wallet);
          registeredUsersStore[idx] = normalizeUserEntry(registeredUsersStore[idx]);
          broadcastUserWalletEvent(registeredUsersStore[idx].user);
        }
        if (settled.newlySettled && (p.totalBet > 0 || p.totalPayout > 0)) {
          recordVerifiedGameLeaderboardStat(gameKey, p.userId, p.totalBet, p.totalPayout);
        }
      }
      if (settled.newlySettled) {
        scheduleLocalBackup(1200);
        const settledMsg = JSON.stringify({
          type: "game-round-settled",
          game: gameKey,
          epoch,
          result: settled.result,
        });
        for (const [peerWs] of activePeers.entries()) {
          if (peerWs.readyState === WebSocket.OPEN) peerWs.send(settledMsg);
        }
      }
      const myWallet = economyDb.ensureWallet(
        Number(caller.id),
        getUserSeedCoins(caller),
        getUserSeedDiamonds(caller)
      );
      const myParticipant = settled.participants.find((p) => Number(p.userId) === Number(caller.id));
      const enrichedWinners = settled.participants
        .filter((p) => p.totalPayout > 0)
        .sort((a, b) => (b.totalPayout !== a.totalPayout ? b.totalPayout - a.totalPayout : b.totalBet - a.totalBet))
        .slice(0, 3)
        .map((p, idx) => {
          const reg = registeredUsersStore.find((u: any) => u?.user && Number(u.user.id) === Number(p.userId));
          const nm = String(reg?.user?.name || 'لاعب').trim() || 'لاعب';
          return {
            rank: (idx + 1) as 1 | 2 | 3,
            userId: String(p.userId),
            name: nm,
            initials: nm.slice(0, 2) || 'لا',
            avatar: reg?.user?.avatar || undefined,
            totalBet: p.totalBet,
            winAmount: p.totalPayout,
            isSelf: Number(p.userId) === Number(caller.id),
          };
        });

      res.json({
        status: "ok",
        roundKey: settled.roundKey,
        result: settled.result,
        specialEvent: settled.result.specialEvent ?? null,
        winningKeys: settled.result.winningKeys ?? [settled.result.key],
        newlySettled: settled.newlySettled,
        myTotalBet: myParticipant?.totalBet ?? 0,
        myPayout: myParticipant?.totalPayout ?? 0,
        winners: enrichedWinners,
        balance: myWallet.coins,
        walletVersion: myWallet.version,
      });
    } catch (err) {
      return sendEconomyTxError(res, err, "تعذر تسوية الجولة");
    }
  });

  // ========================================================================
  // SERVER-AUTHORITATIVE SLOTS SPIN (CSPRNG + Atomic SQLite + Idempotency)
  // ========================================================================
  app.post("/api/games/slots-spin/spin", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    if (!enforceGameRateLimit(res, Number(caller.id), 'slots-spin')) return;
    const slotsPolicy = getRegisteredGamePolicy('slots-spin')!;
    const betCheck = isValidGameBetAmount(slotsPolicy, req.body?.betAmount);
    if (!betCheck.valid) {
      return res.status(400).json({ error: "قيمة الرهان غير صالحة" });
    }
    const betAmount = betCheck.amount;
    const idemKey = getRequestIdemKey(req) || `slots:${caller.id}:${Date.now()}:${crypto.randomBytes(4).toString('hex')}`;
    const endpoint = "/api/games/slots-spin/spin";
    try {
      const cached = economyDb.getCachedIdempotency(idemKey, Number(caller.id), endpoint);
      if (cached !== null) return res.json(cached);

      const idx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === Number(caller.id));
      const userEntry = idx !== -1 ? registeredUsersStore[idx] : null;
      const outcome = spinSlotsCSPRNG(betAmount);
      const tx = economyDb.executeAtomicGameOps({
        userId: Number(caller.id),
        debitAmount: betAmount,
        creditAmount: outcome.totalWin,
        gameKey: 'slots-spin',
        debitReason: 'game_bet:slots-spin',
        creditReason: 'game_win:slots-spin',
        refId: idemKey,
        idempotencyKey: idemKey,
        endpoint,
        seedCoins: getUserSeedCoins(userEntry?.user || caller),
        seedDiamonds: getUserSeedDiamonds(userEntry?.user || caller),
        meta: { betAmount, multiplier: outcome.evaluation.multiplier, jackpotHit: outcome.isJackpotHit },
      });
      if (tx.replayed && tx.cachedResponse) return res.json(tx.cachedResponse);

      const contrib = Math.max(15, Math.floor(betAmount * 0.025));
      slotsJackpotPoolStore = Math.max(
        1500000000,
        slotsJackpotPoolStore + contrib - (outcome.isJackpotHit ? outcome.jackpotBonus : 0)
      );

      if (idx !== -1) {
        syncWalletToUserEntry(registeredUsersStore[idx], tx.wallet);
        registeredUsersStore[idx] = normalizeUserEntry(registeredUsersStore[idx]);
        scheduleLocalBackup(1200);
        broadcastUserWalletEvent(registeredUsersStore[idx].user);
      }

      const leaderboard = recordVerifiedGameLeaderboardStat('slots-spin', Number(caller.id), betAmount, outcome.totalWin);
      const responsePayload = {
        status: "ok",
        reels: outcome.reels,
        evaluation: outcome.evaluation,
        baseWin: outcome.baseWin,
        jackpotBonus: outcome.jackpotBonus,
        winAmount: outcome.totalWin,
        isJackpotHit: outcome.isJackpotHit,
        jackpotPool: slotsJackpotPoolStore,
        leaderboard: leaderboard || getGameLeaderboard('slots-spin', getServerDateKey()),
        balance: tx.wallet.coins,
        walletVersion: tx.wallet.version,
      };
      economyDb.saveIdempotency(idemKey, Number(caller.id), endpoint, responsePayload);
      res.json(responsePayload);
    } catch (err) {
      return sendEconomyTxError(res, err, "تعذر تنفيذ السحب");
    }
  });

  // ========================================================================
  // SERVER-AUTHORITATIVE SKY THRONE (6x5 Cascade + Persistent Free Spins)
  // ========================================================================
  app.get("/api/games/sky-throne/session", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    const session = economyDb.getSkyThroneSession(Number(caller.id));
    const wallet = economyDb.ensureWallet(Number(caller.id), getUserSeedCoins(caller), getUserSeedDiamonds(caller));
    res.json({ status: "ok", session, balance: wallet.coins, walletVersion: wallet.version });
  });

  app.post("/api/games/sky-throne/spin", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    if (!enforceGameRateLimit(res, Number(caller.id), 'sky-throne')) return;
    const buyBonus = Boolean(req.body?.buyBonus);
    const requestedBaseBet = Math.floor(Number(req.body?.baseBet));
    const requestedAnte = Boolean(req.body?.anteBet);
    const idemKey = getRequestIdemKey(req) || `st:${caller.id}:${Date.now()}:${crypto.randomBytes(4).toString('hex')}`;
    const endpoint = "/api/games/sky-throne/spin";

    try {
      const uid = Number(caller.id);
      const idx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === uid);
      const userEntry = idx !== -1 ? registeredUsersStore[idx] : null;
      const seedCoins = getUserSeedCoins(userEntry?.user || caller);
      const seedDiamonds = getUserSeedDiamonds(userEntry?.user || caller);

      const atomic = economyDb.executeSkyThroneSpinAtomic({
        userId: uid,
        idempotencyKey: idemKey,
        endpoint,
        seedCoins,
        seedDiamonds,
        resolveSpin: (session) => {
          const inFS = session.active && session.remaining > 0;
          const baseBet = inFS ? session.baseBet : requestedBaseBet;
          const anteBet = inFS ? session.anteBet : requestedAnte;

          if (!ST_BET_STEPS.includes(baseBet)) {
            throw Object.assign(new Error("قيمة الرهان غير صالحة"), { status: 400, code: "INVALID_AMOUNT" });
          }
          if (inFS && buyBonus) {
            throw Object.assign(new Error("لا يمكن شراء ميزة أثناء الجولات المجانية"), { status: 400, code: "INVALID_STATE" });
          }

          const spinCost = inFS
            ? 0
            : buyBonus
            ? Math.floor(baseBet * ST_BUY_FREE_SPINS_MULT)
            : anteBet
            ? Math.floor(baseBet * ST_ANTE_BET_FACTOR)
            : baseBet;

          const replay = simulateSkyThroneSpinCSPRNG({
            baseBet,
            isFreeSpins: inFS,
            anteBet,
            isBuyFeature: !inFS && buyBonus,
            currentGlobalMultiplier: inFS ? session.globalMultiplier : 0,
          });

          let creditNow = 0;
          let fsFinished = false;
          let fsTotalPaid = 0;
          let nextSession = { ...session };

          if (inFS) {
            const nextPending = session.pendingPayout + replay.roundWin;
            const nextRemaining = session.remaining - 1 + replay.freeSpinsRetriggered;
            if (nextRemaining <= 0) {
              fsFinished = true;
              fsTotalPaid = nextPending;
              creditNow = nextPending;
              nextSession = {
                userId: uid,
                active: false,
                remaining: 0,
                baseBet,
                anteBet,
                globalMultiplier: 0,
                pendingPayout: 0,
                totalSpins: session.totalSpins + 1,
                updatedAt: Date.now(),
              };
            } else {
              nextSession = {
                userId: uid,
                active: true,
                remaining: nextRemaining,
                baseBet,
                anteBet,
                globalMultiplier: replay.newGlobalMultiplier,
                pendingPayout: nextPending,
                totalSpins: session.totalSpins + 1,
                updatedAt: Date.now(),
              };
            }
          } else {
            creditNow = replay.roundWin;
            if (replay.freeSpinsTriggered > 0) {
              nextSession = {
                userId: uid,
                active: true,
                remaining: replay.freeSpinsTriggered,
                baseBet,
                anteBet,
                globalMultiplier: 0,
                pendingPayout: 0,
                totalSpins: session.totalSpins + 1,
                updatedAt: Date.now(),
              };
            } else {
              nextSession.totalSpins = session.totalSpins + 1;
            }
          }

          return {
            debitAmount: spinCost,
            creditAmount: creditNow,
            debitReason: buyBonus ? 'game_bet:sky-throne:buy_fs' : 'game_bet:sky-throne',
            creditReason: fsFinished ? 'game_win:sky-throne:free_spins' : 'game_win:sky-throne',
            meta: { baseBet, anteBet, inFS, buyBonus, roundWin: replay.roundWin, fsTotalPaid },
            nextSession,
            payloadWithoutWallet: {
              status: "ok",
              replay,
              inFreeSpins: inFS,
              spinCost,
              baseBet,
              anteBet,
              fsFinished,
              fsTotalPaid,
              session: nextSession,
            },
          };
        },
      });

      if (atomic.replayed && atomic.cachedResponse) return res.json(atomic.cachedResponse);

      if (idx !== -1) {
        syncWalletToUserEntry(registeredUsersStore[idx], atomic.wallet);
        registeredUsersStore[idx] = normalizeUserEntry(registeredUsersStore[idx]);
        scheduleLocalBackup(1200);
        broadcastUserWalletEvent(registeredUsersStore[idx].user);
      }

      const responsePayload = {
        ...atomic.payloadWithoutWallet!,
        balance: atomic.wallet.coins,
        walletVersion: atomic.wallet.version,
      };
      economyDb.saveIdempotency(idemKey, uid, endpoint, responsePayload);
      res.json(responsePayload);
    } catch (err) {
      return sendEconomyTxError(res, err, "تعذر تنفيذ الجولة");
    }
  });

  // ========================================================================
  // SERVER-AUTHORITATIVE FISHING GAME (Atomic Step + Verified Boosts + Barrel)
  // ========================================================================
  app.get("/api/games/fishing/session", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    const uid = Number(caller.id);
    const idx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === uid);
    const userEntry = idx !== -1 ? registeredUsersStore[idx] : null;
    const sess = economyDb.getFishingSession(uid);
    const wallet = economyDb.ensureWallet(uid, getUserSeedCoins(userEntry?.user || caller), getUserSeedDiamonds(userEntry?.user || caller));
    res.json({
      status: "ok",
      balance: wallet.coins,
      walletVersion: wallet.version,
      barrelProgressPct: computeFishingBarrelPct(sess.barrelSpentProgress, sess.barrelMaxPower),
      barrelCooldownMs: Math.max(0, FISHING_BARREL_COOLDOWN_MS - (Date.now() - sess.lastBarrelAt)),
    });
  });

  app.post("/api/games/fishing/step", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    const uid = Number(caller.id);
    if (!enforceGameRateLimit(res, uid, 'fishing')) return;

    const stepIdRaw = getRequestIdemKey(req) || (typeof req.body?.stepId === 'string' ? req.body.stepId.trim().slice(0, 120) : '');
    const idempotencyKey = stepIdRaw ? `fstep:${uid}:${stepIdRaw}` : null;

    const rawFires = Array.isArray(req.body?.fireBatches) ? req.body.fireBatches.slice(0, 8) : [];
    const rawHits = Array.isArray(req.body?.hits) ? req.body.hits.slice(0, 24) : [];
    const isBarrelBonus = Boolean(req.body?.isBarrelBonus);

    const fireDebits: Array<{ mode: 'bullet' | 'hook' | 'laser'; power: number; count: number; totalCost: number }> = [];
    for (const f of rawFires) {
      const mode: 'bullet' | 'hook' | 'laser' = f?.mode === 'hook' ? 'hook' : f?.mode === 'laser' ? 'laser' : 'bullet';
      const power = Number(f?.power);
      const count = Math.floor(Number(f?.count) || 1);
      if (!Number.isInteger(power) || !FISHING_CANNON_COSTS.has(power) || !Number.isFinite(count) || count < 1 || count > 20) {
        return res.status(400).json({ error: "بيانات الإطلاق غير صالحة" });
      }
      const safeCount = mode === 'hook' ? 1 : count;
      const totalCost = mode === 'hook' ? power * 5 : power * safeCount;
      fireDebits.push({ mode, power, count: safeCount, totalCost });
    }

    if (fireDebits.length === 0 && rawHits.length === 0) {
      return res.status(400).json({ error: "لا توجد إجراءات لتنفيذها" });
    }

    try {
      const idx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === uid);
      const userEntry = idx !== -1 ? registeredUsersStore[idx] : null;
      const seedCoins = getUserSeedCoins(userEntry?.user || caller);
      const seedDiamonds = getUserSeedDiamonds(userEntry?.user || caller);

      const stepTx = economyDb.applyFishingAtomicStep<{
        results: Array<{
          clientId?: string;
          fishId?: string;
          fishType: string;
          captured: boolean;
          alreadyCaught?: boolean;
          awardedMult: number;
          payout: number;
          chainPayout: number;
          chainResults: Array<{ fishId?: string; fishType: string; payout: number; awardedMult: number }>;
        }>;
        totalPayout: number;
        allowBarrelBonus: boolean;
        lastPower: number;
      }>({
        userId: uid,
        fireDebits,
        idempotencyKey,
        endpoint: '/api/games/fishing/step',
        seedCoins,
        seedDiamonds,
        buildCachedResponse: ({ wallet, session, charged, result }) => ({
          status: "ok",
          charged,
          results: result.results,
          totalPayout: result.totalPayout,
          barrelTriggered: result.allowBarrelBonus,
          barrelProgressPct: computeFishingBarrelPct(session.barrelSpentProgress, session.barrelMaxPower),
          balance: wallet.coins,
          walletVersion: wallet.version,
        }),
        resolveWithSession: (sess, fishGuard) => {
          const nowMs = Date.now();
          let allowBarrelBonus = false;
          let barrelCapPower = 10_000;
          if (isBarrelBonus) {
            const threshold = getFishingBarrelThreshold(sess.barrelMaxPower);
            if (sess.barrelSpentProgress >= threshold && nowMs - sess.lastBarrelAt >= FISHING_BARREL_COOLDOWN_MS) {
              allowBarrelBonus = true;
              barrelCapPower = FISHING_CANNON_COSTS.has(sess.barrelMaxPower) ? sess.barrelMaxPower : 10_000;
            }
          }

          let availBudget = Math.max(0, sess.firedBudget);
          let runningSpent = Math.max(0, sess.spent);
          let runningEarned = Math.max(0, sess.earned);
          let availHooks = Math.max(0, sess.pendingHookCount);
          let availHookPower = Math.max(0, sess.pendingHookPower);
          let availHookCost = Math.max(0, sess.pendingHookCost);
          let availLasers = Math.max(0, sess.pendingLaserCount);
          let availLaserPower = Math.max(0, sess.pendingLaserPower);

          let consumeBudget = 0;
          let totalPayout = 0;
          let consumeHookCount = 0;
          let consumeHookCost = 0;
          let consumeLaserCount = 0;
          let bossHitsInBarrel = 0;
          let lastPower = 0;
          let topMult = 0;
          let leadFishType = allowBarrelBonus ? 'barrel_bonus' : 'batch';
          const stepClaimedFishIds = new Set<string>();

          const effectiveHits = allowBarrelBonus ? rawHits.slice(0, FISHING_BARREL_MAX_TARGETS) : rawHits;
          const results: Array<{
            clientId?: string;
            fishId?: string;
            fishType: string;
            captured: boolean;
            alreadyCaught?: boolean;
            awardedMult: number;
            payout: number;
            chainPayout: number;
            chainResults: Array<{ fishId?: string; fishType: string; payout: number; awardedMult: number }>;
          }> = [];

          const resolveChainKills = (
            hitObj: any,
            mainFishId: string,
            powerUsed: number
          ): Array<{ fishId?: string; fishType: string; payout: number; awardedMult: number }> => {
            const rawChainTargets: Array<{ fishId?: string; fishType?: string }> = Array.isArray(hitObj?.chainTargets)
              ? hitObj.chainTargets.slice(0, 4)
              : [];
            if (rawChainTargets.length > 0) {
              const eligibleTargets: Array<{ fishId: string; fishType: string }> = [];
              for (const ct of rawChainTargets) {
                const cId = typeof ct?.fishId === 'string' ? ct.fishId.trim().slice(0, 80) : '';
                if (!cId || cId === mainFishId || stepClaimedFishIds.has(cId) || fishGuard.isCaught(cId)) continue;
                if (eligibleTargets.some((e) => e.fishId === cId)) continue;
                eligibleTargets.push({ fishId: cId, fishType: String(ct?.fishType || 'ZEBRA_FISH') });
              }
              if (eligibleTargets.length === 0) return [];
              const rolled = rollBombCrabChainCSPRNG(powerUsed, eligibleTargets.length);
              const out: Array<{ fishId?: string; fishType: string; payout: number; awardedMult: number }> = [];
              for (let k = 0; k < rolled.length && k < eligibleTargets.length; k++) {
                const targetId = eligibleTargets[k].fishId;
                const cr = rolled[k];
                if (!fishGuard.claim(targetId, cr.fishType, cr.payout)) continue;
                stepClaimedFishIds.add(targetId);
                out.push({ fishId: targetId, fishType: cr.fishType, payout: cr.payout, awardedMult: cr.awardedMult });
              }
              return out;
            }
            const fallbackCount = Math.max(
              0,
              Math.min(4, Number(hitObj?.chainCount) || (Array.isArray(hitObj?.chainFishTypes) ? hitObj.chainFishTypes.length : 0))
            );
            return fallbackCount > 0 ? rollBombCrabChainCSPRNG(powerUsed, fallbackCount) : [];
          };

          for (const hit of effectiveHits) {
            const clientId = typeof hit?.clientId === 'string' ? hit.clientId.slice(0, 80) : undefined;
            const fishId = typeof hit?.fishId === 'string' ? hit.fishId.trim().slice(0, 80) : '';
            const fishType = String(hit?.fishType || '').trim();
            const rawPower = Number(hit?.power);
            const spec = FISHING_SPECIES_MAP[fishType];
            if (!spec || !Number.isInteger(rawPower) || !FISHING_CANNON_COSTS.has(rawPower)) {
              results.push({ clientId, fishId: fishId || undefined, fishType, captured: false, awardedMult: 0, payout: 0, chainPayout: 0, chainResults: [] });
              continue;
            }

            if (fishId && (stepClaimedFishIds.has(fishId) || fishGuard.isCaught(fishId))) {
              results.push({
                clientId,
                fishId,
                fishType,
                captured: false,
                alreadyCaught: true,
                awardedMult: 0,
                payout: 0,
                chainPayout: 0,
                chainResults: [],
              });
              continue;
            }

            if (allowBarrelBonus) {
              if (spec.isBoss) {
                if (bossHitsInBarrel >= 1) {
                  results.push({ clientId, fishId: fishId || undefined, fishType, captured: false, awardedMult: 0, payout: 0, chainPayout: 0, chainResults: [] });
                  continue;
                }
                bossHitsInBarrel += 1;
              }
              const rollPower = Math.min(rawPower, barrelCapPower);
              lastPower = Math.max(lastPower, rollPower);
              const roll = rollFishingCaptureCSPRNG({
                fishType,
                bulletPower: rollPower,
                luckBoost: spec.isBoss ? 1.8 : 2.2,
                sessionSpent: runningSpent,
                sessionEarned: runningEarned,
              });
              let captured = roll.captured;
              let awardedMult = roll.awardedMult;
              let payout = roll.payout;
              if (captured && fishId) {
                if (!fishGuard.claim(fishId, fishType, payout)) {
                  captured = false;
                  awardedMult = 0;
                  payout = 0;
                } else {
                  stepClaimedFishIds.add(fishId);
                }
              }
              const chainResults = captured && fishType === 'BOMB_CRAB' ? resolveChainKills(hit, fishId, rollPower) : [];
              const chainPayout = chainResults.reduce((s, c) => s + c.payout, 0);
              const hitTotal = payout + chainPayout;
              totalPayout += hitTotal;
              runningEarned += hitTotal;
              if (awardedMult >= topMult) {
                topMult = awardedMult;
                leadFishType = fishType;
              }
              results.push({ clientId, fishId: fishId || undefined, fishType, captured, awardedMult, payout, chainPayout, chainResults });
              continue;
            }

            // Server-verified shot mode & boost (NEVER trusts client luckBoost)
            let isVerifiedHook = false;
            let isVerifiedLaser = false;
            let effectivePower = rawPower;

            if (hit?.isHookHit && availHooks > 0 && availHookCost > 0) {
              isVerifiedHook = true;
              effectivePower = availHookPower > 0 && FISHING_CANNON_COSTS.has(availHookPower)
                ? Math.min(rawPower, availHookPower)
                : rawPower;
              const hookCostUsed = Math.min(availHookCost, effectivePower * 5);
              if (availBudget < hookCostUsed) {
                results.push({ clientId, fishId: fishId || undefined, fishType, captured: false, awardedMult: 0, payout: 0, chainPayout: 0, chainResults: [] });
                continue;
              }
              availHooks -= 1;
              availHookCost -= hookCostUsed;
              consumeHookCount += 1;
              consumeHookCost += hookCostUsed;
              availBudget -= hookCostUsed;
              consumeBudget += hookCostUsed;
            } else if (hit?.isLaserHit && availLasers > 0 && rawPower <= availLaserPower && availBudget >= rawPower) {
              isVerifiedLaser = true;
              availLasers -= 1;
              consumeLaserCount += 1;
              availBudget -= rawPower;
              consumeBudget += rawPower;
            } else {
              if (availBudget < rawPower) {
                results.push({ clientId, fishId: fishId || undefined, fishType, captured: false, awardedMult: 0, payout: 0, chainPayout: 0, chainResults: [] });
                continue;
              }
              availBudget -= rawPower;
              consumeBudget += rawPower;
            }

            const serverLuckBoost = isVerifiedHook ? 5.0 : isVerifiedLaser ? 1.45 : 1.0;
            lastPower = Math.max(lastPower, effectivePower);
            const roll = rollFishingCaptureCSPRNG({
              fishType,
              bulletPower: effectivePower,
              luckBoost: serverLuckBoost,
              sessionSpent: runningSpent,
              sessionEarned: runningEarned,
              isHookHit: isVerifiedHook,
            });

            let captured = roll.captured;
            let awardedMult = roll.awardedMult;
            let payout = roll.payout;
            if (captured && fishId) {
              if (!fishGuard.claim(fishId, fishType, payout)) {
                captured = false;
                awardedMult = 0;
                payout = 0;
              } else {
                stepClaimedFishIds.add(fishId);
              }
            }

            const chainResults = captured && fishType === 'BOMB_CRAB' ? resolveChainKills(hit, fishId, effectivePower) : [];
            const chainPayout = chainResults.reduce((s, c) => s + c.payout, 0);
            const hitTotal = payout + chainPayout;
            totalPayout += hitTotal;
            runningEarned += hitTotal;
            if (awardedMult >= topMult) {
              topMult = awardedMult;
              leadFishType = fishType;
            }
            results.push({
              clientId,
              fishId: fishId || undefined,
              fishType,
              captured,
              awardedMult,
              payout,
              chainPayout,
              chainResults,
            });
          }

          return {
            consumeBudget,
            payout: totalPayout,
            leadFishType,
            topMult,
            consumeHookCount,
            consumeHookCost,
            consumeLaserCount,
            resetBarrel: allowBarrelBonus,
            result: { results, totalPayout, allowBarrelBonus, lastPower },
          };
        },
      });

      if (stepTx.replayed && stepTx.cachedResponse) {
        return res.json(stepTx.cachedResponse);
      }

      if (idx !== -1 && (stepTx.charged > 0 || stepTx.result.totalPayout > 0)) {
        syncWalletToUserEntry(registeredUsersStore[idx], stepTx.wallet);
        registeredUsersStore[idx] = normalizeUserEntry(registeredUsersStore[idx]);
        scheduleLocalBackup(2200);
        if (stepTx.result.lastPower > 0 && stepTx.result.totalPayout >= stepTx.result.lastPower * 15) {
          broadcastUserWalletEvent(registeredUsersStore[idx].user);
        }
      }

      res.json({
        status: "ok",
        charged: stepTx.charged,
        results: stepTx.result.results,
        totalPayout: stepTx.result.totalPayout,
        barrelTriggered: stepTx.result.allowBarrelBonus,
        barrelProgressPct: computeFishingBarrelPct(stepTx.session.barrelSpentProgress, stepTx.session.barrelMaxPower),
        balance: stepTx.wallet.coins,
        walletVersion: stepTx.wallet.version,
      });
    } catch (err) {
      return sendEconomyTxError(res, err, "تعذر تنفيذ خطوة الصيد");
    }
  });

  app.post("/api/games/fishing/fire", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    const uid = Number(caller.id);
    if (!enforceGameRateLimit(res, uid, 'fishing')) return;
    const mode = req.body?.mode === 'hook' ? 'hook' : req.body?.mode === 'laser' ? 'laser' : 'bullet';
    const power = Number(req.body?.power);
    const count = mode === 'hook' ? 1 : Math.max(1, Math.min(20, Math.floor(Number(req.body?.count) || 1)));
    if (!Number.isInteger(power) || !FISHING_CANNON_COSTS.has(power)) {
      return res.status(400).json({ error: "قوة المدفع غير صالحة" });
    }
    const totalCost = mode === 'hook' ? power * 5 : power * count;
    try {
      const idx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === uid);
      const userEntry = idx !== -1 ? registeredUsersStore[idx] : null;
      const fired = economyDb.applyFishingFire({
        userId: uid,
        amount: totalCost,
        mode,
        shotCount: count,
        power,
        seedCoins: getUserSeedCoins(userEntry?.user || caller),
        seedDiamonds: getUserSeedDiamonds(userEntry?.user || caller),
      });
      if (idx !== -1) {
        syncWalletToUserEntry(registeredUsersStore[idx], fired.wallet);
        registeredUsersStore[idx] = normalizeUserEntry(registeredUsersStore[idx]);
        scheduleLocalBackup(2500);
      }
      res.json({
        status: "ok",
        charged: totalCost,
        barrelProgressPct: computeFishingBarrelPct(fired.session.barrelSpentProgress, fired.session.barrelMaxPower),
        balance: fired.wallet.coins,
        walletVersion: fired.wallet.version,
      });
    } catch (err) {
      return sendEconomyTxError(res, err, "رصيدك غير كافٍ لإطلاق النار");
    }
  });

  app.post("/api/games/fishing/hook-refund", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    const uid = Number(caller.id);
    if (!enforceGameRateLimit(res, uid, 'fishing')) return;
    const power = Number(req.body?.power);
    const hookCost = Number.isInteger(power) && FISHING_CANNON_COSTS.has(power) ? power * 5 : 0;
    try {
      const idx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === uid);
      const userEntry = idx !== -1 ? registeredUsersStore[idx] : null;
      const ref = economyDb.applyFishingHookRefund({
        userId: uid,
        hookCost,
        seedCoins: getUserSeedCoins(userEntry?.user || caller),
        seedDiamonds: getUserSeedDiamonds(userEntry?.user || caller),
      });
      if (idx !== -1 && ref.refunded > 0) {
        syncWalletToUserEntry(registeredUsersStore[idx], ref.wallet);
        registeredUsersStore[idx] = normalizeUserEntry(registeredUsersStore[idx]);
        scheduleLocalBackup(2000);
      }
      res.json({
        status: "ok",
        refunded: ref.refunded,
        barrelProgressPct: computeFishingBarrelPct(ref.session.barrelSpentProgress, ref.session.barrelMaxPower),
        balance: ref.wallet.coins,
        walletVersion: ref.wallet.version,
      });
    } catch (err) {
      return sendEconomyTxError(res, err, "تعذر استرداد الصنارة");
    }
  });

  app.post("/api/games/fishing/catch", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    const uid = Number(caller.id);
    if (!enforceGameRateLimit(res, uid, 'fishing')) return;
    const rawIdem = getRequestIdemKey(req);
    const idempotencyKey = rawIdem ? `fcatch:${uid}:${rawIdem}` : null;
    const fishId = typeof req.body?.fishId === 'string' ? req.body.fishId.trim().slice(0, 80) : '';
    const fishType = String(req.body?.fishType || '').trim();
    const rawPower = Number(req.body?.power);
    const isHookHitReq = Boolean(req.body?.isHookHit);
    const isLaserHitReq = Boolean(req.body?.isLaserHit);
    const chainReqRaw = Array.isArray(req.body?.chainFishTypes) ? req.body.chainFishTypes.length : Number(req.body?.chainCount) || 0;
    const spec = FISHING_SPECIES_MAP[fishType];
    if (!spec || !Number.isInteger(rawPower) || !FISHING_CANNON_COSTS.has(rawPower)) {
      return res.status(400).json({ error: "بيانات الهدف غير صالحة" });
    }
    try {
      const idx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === uid);
      const userEntry = idx !== -1 ? registeredUsersStore[idx] : null;
      const seedCoins = getUserSeedCoins(userEntry?.user || caller);
      const seedDiamonds = getUserSeedDiamonds(userEntry?.user || caller);

      const catchTx = economyDb.applyFishingAtomicStep<{
        captured: boolean;
        alreadyCaught: boolean;
        awardedMult: number;
        payout: number;
        chainPayout: number;
        chainResults: Array<{ fishId?: string; fishType: string; payout: number; awardedMult: number }>;
        effectivePower: number;
      }>({
        userId: uid,
        fireDebits: [],
        idempotencyKey,
        endpoint: '/api/games/fishing/catch',
        seedCoins,
        seedDiamonds,
        buildCachedResponse: ({ wallet, session, result }) => ({
          status: "ok",
          captured: result.captured,
          alreadyCaught: result.alreadyCaught,
          awardedMult: result.awardedMult,
          payout: result.payout,
          chainPayout: result.chainPayout,
          chainResults: result.chainResults,
          barrelProgressPct: computeFishingBarrelPct(session.barrelSpentProgress, session.barrelMaxPower),
          balance: wallet.coins,
          walletVersion: wallet.version,
        }),
        resolveWithSession: (sess, fishGuard) => {
          if (fishId && fishGuard.isCaught(fishId)) {
            return {
              consumeBudget: 0,
              payout: 0,
              leadFishType: fishType,
              topMult: 0,
              consumeHookCount: 0,
              consumeHookCost: 0,
              consumeLaserCount: 0,
              resetBarrel: false,
              result: {
                captured: false,
                alreadyCaught: true,
                awardedMult: 0,
                payout: 0,
                chainPayout: 0,
                chainResults: [],
                effectivePower: rawPower,
              },
            };
          }

          const isVerifiedHook = isHookHitReq && sess.pendingHookCount > 0 && sess.pendingHookCost > 0;
          const effectivePower = isVerifiedHook && sess.pendingHookPower > 0 && FISHING_CANNON_COSTS.has(sess.pendingHookPower)
            ? Math.min(rawPower, sess.pendingHookPower)
            : rawPower;
          const isVerifiedLaser = !isVerifiedHook && isLaserHitReq && sess.pendingLaserCount > 0 && effectivePower <= sess.pendingLaserPower;
          const requiredBudget = isVerifiedHook ? Math.min(sess.pendingHookCost, effectivePower * 5) : effectivePower;

          if (sess.firedBudget < requiredBudget) {
            return {
              consumeBudget: 0,
              payout: 0,
              leadFishType: fishType,
              topMult: 0,
              consumeHookCount: 0,
              consumeHookCost: 0,
              consumeLaserCount: 0,
              resetBarrel: false,
              result: {
                captured: false,
                alreadyCaught: false,
                awardedMult: 0,
                payout: 0,
                chainPayout: 0,
                chainResults: [],
                effectivePower,
              },
            };
          }

          const serverLuckBoost = isVerifiedHook ? 5.0 : isVerifiedLaser ? 1.45 : 1.0;
          const roll = rollFishingCaptureCSPRNG({
            fishType,
            bulletPower: effectivePower,
            luckBoost: serverLuckBoost,
            sessionSpent: sess.spent,
            sessionEarned: sess.earned,
            isHookHit: isVerifiedHook,
          });

          let captured = roll.captured;
          let awardedMult = roll.awardedMult;
          let payout = roll.payout;
          if (captured && fishId && !fishGuard.claim(fishId, fishType, payout)) {
            captured = false;
            awardedMult = 0;
            payout = 0;
          }

          const chainResults = captured && fishType === 'BOMB_CRAB' && chainReqRaw > 0
            ? rollBombCrabChainCSPRNG(effectivePower, chainReqRaw)
            : [];
          const chainPayout = chainResults.reduce((s, c) => s + c.payout, 0);
          const totalPayout = payout + chainPayout;

          return {
            consumeBudget: Math.min(sess.firedBudget, requiredBudget),
            payout: totalPayout,
            leadFishType: fishType,
            topMult: awardedMult,
            consumeHookCount: isVerifiedHook ? 1 : 0,
            consumeHookCost: isVerifiedHook ? requiredBudget : 0,
            consumeLaserCount: isVerifiedLaser ? 1 : 0,
            resetBarrel: false,
            result: {
              captured,
              alreadyCaught: false,
              awardedMult,
              payout,
              chainPayout,
              chainResults,
              effectivePower,
            },
          };
        },
      });

      if (catchTx.replayed && catchTx.cachedResponse) {
        return res.json(catchTx.cachedResponse);
      }

      const totalPayout = catchTx.result.payout + catchTx.result.chainPayout;
      if (idx !== -1 && totalPayout > 0) {
        syncWalletToUserEntry(registeredUsersStore[idx], catchTx.wallet);
        registeredUsersStore[idx] = normalizeUserEntry(registeredUsersStore[idx]);
        scheduleLocalBackup(2000);
        if (totalPayout >= catchTx.result.effectivePower * 15) {
          broadcastUserWalletEvent(registeredUsersStore[idx].user);
        }
      }

      res.json({
        status: "ok",
        captured: catchTx.result.captured,
        alreadyCaught: catchTx.result.alreadyCaught,
        awardedMult: catchTx.result.awardedMult,
        payout: catchTx.result.payout,
        chainPayout: catchTx.result.chainPayout,
        chainResults: catchTx.result.chainResults,
        barrelProgressPct: computeFishingBarrelPct(catchTx.session.barrelSpentProgress, catchTx.session.barrelMaxPower),
        balance: catchTx.wallet.coins,
        walletVersion: catchTx.wallet.version,
      });
    } catch (err) {
      return sendEconomyTxError(res, err, "تعذر تسجيل نتيجة الصيد");
    }
  });

  app.post("/api/games/fishing/catch-batch", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    const uid = Number(caller.id);
    if (!enforceGameRateLimit(res, uid, 'fishing')) return;
    const rawIdem = getRequestIdemKey(req);
    const idempotencyKey = rawIdem ? `fcatchb:${uid}:${rawIdem}` : null;
    const rawHits = Array.isArray(req.body?.hits) ? req.body.hits.slice(0, 24) : [];
    const isBarrelBonus = Boolean(req.body?.isBarrelBonus);
    if (rawHits.length === 0) {
      return res.status(400).json({ error: "قائمة الأهداف فارغة" });
    }
    try {
      const idx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === uid);
      const userEntry = idx !== -1 ? registeredUsersStore[idx] : null;
      const seedCoins = getUserSeedCoins(userEntry?.user || caller);
      const seedDiamonds = getUserSeedDiamonds(userEntry?.user || caller);

      const batchTx = economyDb.applyFishingAtomicStep<{
        results: Array<{
          fishId?: string;
          fishType: string;
          captured: boolean;
          alreadyCaught?: boolean;
          awardedMult: number;
          payout: number;
          chainPayout: number;
          chainResults: Array<{ fishId?: string; fishType: string; payout: number; awardedMult: number }>;
        }>;
        totalPayout: number;
        allowBarrelBonus: boolean;
        lastPower: number;
      }>({
        userId: uid,
        fireDebits: [],
        idempotencyKey,
        endpoint: '/api/games/fishing/catch-batch',
        seedCoins,
        seedDiamonds,
        buildCachedResponse: ({ wallet, session, result }) => ({
          status: "ok",
          results: result.results,
          totalPayout: result.totalPayout,
          barrelTriggered: result.allowBarrelBonus,
          barrelProgressPct: computeFishingBarrelPct(session.barrelSpentProgress, session.barrelMaxPower),
          balance: wallet.coins,
          walletVersion: wallet.version,
        }),
        resolveWithSession: (sess, fishGuard) => {
          let allowBarrelBonus = false;
          let barrelCapPower = 10_000;
          if (isBarrelBonus) {
            const threshold = getFishingBarrelThreshold(sess.barrelMaxPower);
            if (sess.barrelSpentProgress >= threshold && Date.now() - sess.lastBarrelAt >= FISHING_BARREL_COOLDOWN_MS) {
              allowBarrelBonus = true;
              barrelCapPower = FISHING_CANNON_COSTS.has(sess.barrelMaxPower) ? sess.barrelMaxPower : 10_000;
            }
          }

          let availBudget = Math.max(0, sess.firedBudget);
          let runningSpent = Math.max(0, sess.spent);
          let runningEarned = Math.max(0, sess.earned);
          let availLasers = Math.max(0, sess.pendingLaserCount);
          let availLaserPower = Math.max(0, sess.pendingLaserPower);
          let totalConsume = 0;
          let consumeLaserCount = 0;
          let totalPayout = 0;
          let bossHitsInBarrel = 0;
          let lastPower = 0;
          let leadFishType = allowBarrelBonus ? "barrel_bonus" : "batch";
          let topMult = 0;
          const batchClaimedFishIds = new Set<string>();

          const effectiveHits = allowBarrelBonus ? rawHits.slice(0, FISHING_BARREL_MAX_TARGETS) : rawHits;
          const results: Array<{
            fishId?: string;
            fishType: string;
            captured: boolean;
            alreadyCaught?: boolean;
            awardedMult: number;
            payout: number;
            chainPayout: number;
            chainResults: Array<{ fishType: string; payout: number; awardedMult: number }>;
          }> = [];

          for (const hit of effectiveHits) {
            const fishId = typeof hit?.fishId === 'string' ? hit.fishId.trim().slice(0, 80) : '';
            const fishType = String(hit?.fishType || "").trim();
            const rawPower = Number(hit?.power);
            const chainReqRaw = Array.isArray(hit?.chainFishTypes) ? hit.chainFishTypes.length : Number(hit?.chainCount) || 0;
            const spec = FISHING_SPECIES_MAP[fishType];
            if (!spec || !Number.isInteger(rawPower) || !FISHING_CANNON_COSTS.has(rawPower)) {
              results.push({ fishId: fishId || undefined, fishType, captured: false, awardedMult: 0, payout: 0, chainPayout: 0, chainResults: [] });
              continue;
            }

            if (fishId && (batchClaimedFishIds.has(fishId) || fishGuard.isCaught(fishId))) {
              results.push({ fishId, fishType, captured: false, alreadyCaught: true, awardedMult: 0, payout: 0, chainPayout: 0, chainResults: [] });
              continue;
            }

            if (allowBarrelBonus) {
              if (spec.isBoss) {
                if (bossHitsInBarrel >= 1) {
                  results.push({ fishId: fishId || undefined, fishType, captured: false, awardedMult: 0, payout: 0, chainPayout: 0, chainResults: [] });
                  continue;
                }
                bossHitsInBarrel += 1;
              }
              const rollPower = Math.min(rawPower, barrelCapPower);
              lastPower = Math.max(lastPower, rollPower);
              const roll = rollFishingCaptureCSPRNG({
                fishType,
                bulletPower: rollPower,
                luckBoost: spec.isBoss ? 1.8 : 2.2,
                sessionSpent: runningSpent,
                sessionEarned: runningEarned,
              });
              let captured = roll.captured;
              let awardedMult = roll.awardedMult;
              let payout = roll.payout;
              if (captured && fishId) {
                if (!fishGuard.claim(fishId, fishType, payout)) {
                  captured = false;
                  awardedMult = 0;
                  payout = 0;
                } else {
                  batchClaimedFishIds.add(fishId);
                }
              }
              const chainResults = captured && fishType === "BOMB_CRAB" && chainReqRaw > 0
                ? rollBombCrabChainCSPRNG(rollPower, chainReqRaw)
                : [];
              const chainPayout = chainResults.reduce((s, c) => s + c.payout, 0);
              const hitTotal = payout + chainPayout;
              totalPayout += hitTotal;
              runningEarned += hitTotal;
              if (awardedMult >= topMult) {
                topMult = awardedMult;
                leadFishType = fishType;
              }
              results.push({ fishId: fishId || undefined, fishType, captured, awardedMult, payout, chainPayout, chainResults });
              continue;
            }

            if (availBudget < rawPower) {
              results.push({ fishId: fishId || undefined, fishType, captured: false, awardedMult: 0, payout: 0, chainPayout: 0, chainResults: [] });
              continue;
            }
            availBudget -= rawPower;
            totalConsume += rawPower;
            lastPower = Math.max(lastPower, rawPower);

            const isVerifiedLaser = Boolean(hit?.isLaserHit) && availLasers > 0 && rawPower <= availLaserPower;
            if (isVerifiedLaser) {
              availLasers -= 1;
              consumeLaserCount += 1;
            }
            const serverLuckBoost = isVerifiedLaser ? 1.45 : 1.0;

            const roll = rollFishingCaptureCSPRNG({
              fishType,
              bulletPower: rawPower,
              luckBoost: serverLuckBoost,
              sessionSpent: runningSpent,
              sessionEarned: runningEarned,
            });

            let captured = roll.captured;
            let awardedMult = roll.awardedMult;
            let payout = roll.payout;
            if (captured && fishId) {
              if (!fishGuard.claim(fishId, fishType, payout)) {
                captured = false;
                awardedMult = 0;
                payout = 0;
              } else {
                batchClaimedFishIds.add(fishId);
              }
            }

            const chainResults = captured && fishType === "BOMB_CRAB" && chainReqRaw > 0
              ? rollBombCrabChainCSPRNG(rawPower, chainReqRaw)
              : [];
            const chainPayout = chainResults.reduce((s, c) => s + c.payout, 0);

            const hitTotal = payout + chainPayout;
            totalPayout += hitTotal;
            runningEarned += hitTotal;
            if (awardedMult >= topMult) {
              topMult = awardedMult;
              leadFishType = fishType;
            }
            results.push({
              fishId: fishId || undefined,
              fishType,
              captured,
              awardedMult,
              payout,
              chainPayout,
              chainResults,
            });
          }

          return {
            consumeBudget: totalConsume,
            payout: totalPayout,
            leadFishType,
            topMult,
            consumeHookCount: 0,
            consumeHookCost: 0,
            consumeLaserCount,
            resetBarrel: allowBarrelBonus,
            result: { results, totalPayout, allowBarrelBonus, lastPower },
          };
        },
      });

      if (batchTx.replayed && batchTx.cachedResponse) {
        return res.json(batchTx.cachedResponse);
      }

      if (idx !== -1 && batchTx.result.totalPayout > 0) {
        syncWalletToUserEntry(registeredUsersStore[idx], batchTx.wallet);
        registeredUsersStore[idx] = normalizeUserEntry(registeredUsersStore[idx]);
        scheduleLocalBackup(2000);
        if (batchTx.result.lastPower > 0 && batchTx.result.totalPayout >= batchTx.result.lastPower * 15) {
          broadcastUserWalletEvent(registeredUsersStore[idx].user);
        }
      }

      res.json({
        status: "ok",
        results: batchTx.result.results,
        totalPayout: batchTx.result.totalPayout,
        barrelTriggered: batchTx.result.allowBarrelBonus,
        barrelProgressPct: computeFishingBarrelPct(batchTx.session.barrelSpentProgress, batchTx.session.barrelMaxPower),
        balance: batchTx.wallet.coins,
        walletVersion: batchTx.wallet.version,
      });
    } catch (err) {
      return sendEconomyTxError(res, err, "تعذر تسجيل نتائج الصيد الجماعية");
    }
  });

  // ========================================================================
  // SERVER-AUTHORITATIVE RSG MINI GAMES (CRASH / COINFLIP / KENO) — 94% RTP
  // ========================================================================
  const CRASH_WAIT_MS = 15000;
  const CRASH_LOCKED_MS = 1300;
  const CRASH_AFTER_MS = 3200;
  const CRASH_HISTORY_LIMIT = 20;

  interface RsgCoinflipRound {
    roundId: string;
    userId: number;
    betAmount: number;
    streak: number;
    hist: Array<'heads' | 'tails'>;
    active: boolean;
    createdAt: number;
  }

  const syncRsgUserWallet = (uid: number, wallet: { coins: number; version: number }) => {
    const idx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === uid);
    if (idx !== -1) {
      syncWalletToUserEntry(registeredUsersStore[idx], wallet as any);
      registeredUsersStore[idx] = normalizeUserEntry(registeredUsersStore[idx]);
      scheduleLocalBackup(1200);
      broadcastUserWalletEvent(registeredUsersStore[idx].user, { walletVersion: wallet.version });
    }
  };

  const rsgCoinflipRounds = new Map<number, RsgCoinflipRound>();
  try {
    const activeDbRounds = economyDb.getAllActiveCoinflipRounds();
    for (const r of activeDbRounds) {
      rsgCoinflipRounds.set(r.userId, r);
    }
  } catch (err) {
    console.error("[Coinflip] Failed to hydrate rounds from DB:", err);
  }

  const pruneRsgSessions = () => {
    const cutoff = Date.now() - 25 * 60 * 1000;
    for (const [uid, r] of rsgCoinflipRounds.entries()) {
      if (r.createdAt < cutoff && !r.active) {
        rsgCoinflipRounds.delete(uid);
        try { economyDb.deleteCoinflipRound(uid); } catch {}
      }
    }
  };

  const crashPolicy = getRegisteredGamePolicy('rsg-crash')!;
  const crashEngine = new CrashGameEngine({
    db: economyDb,
    waitMs: CRASH_WAIT_MS,
    lockedMs: CRASH_LOCKED_MS,
    afterMs: CRASH_AFTER_MS,
    historyLimit: CRASH_HISTORY_LIMIT,
    tickBroadcastMs: 150,
    minBet: crashPolicy.minBet,
    maxBet: crashPolicy.maxBet,
    getUserProfile: (uid) => {
      const idx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === uid);
      if (idx === -1 || !registeredUsersStore[idx]?.user) return null;
      const u = registeredUsersStore[idx].user;
      return {
        userName: String(u.name || 'لاعب').slice(0, 32),
        userAvatar: String(u.avatar || '').slice(0, 500),
        seedCoins: getUserSeedCoins(u),
        seedDiamonds: getUserSeedDiamonds(u),
      };
    },
    onWalletSync: (uid, wallet) => {
      syncRsgUserWallet(uid, wallet);
    },
    onLeaderboardStat: (uid, wager, winAmount) => {
      recordVerifiedGameLeaderboardStat('rsg-crash', uid, wager, winAmount);
    },
    onBroadcast: (event, state) => {
      broadcastGlobalWs({
        type: 'rsg-crash-event',
        event,
        state,
      });
    },
  });
  crashEngine.startLoop(150);

  // --- CRASH (CENTRALIZED SINGLE-SOURCE-OF-TRUTH ENGINE + SQLITE) ---
  app.get("/api/games/rsg-crash/state", (req, res) => {
    const caller = getVerifiedCaller(req);
    const uid = caller ? Number(caller.id) : undefined;
    const state = crashEngine.getPublicState(uid);
    if (caller && uid) {
      const wallet = economyDb.ensureWallet(uid, getUserSeedCoins(caller), getUserSeedDiamonds(caller));
      return res.json({ status: "ok", ...state, userId: uid, balance: wallet.coins, walletVersion: wallet.version });
    }
    return res.json({ status: "ok", ...state });
  });

  app.get("/api/games/rsg-crash/session", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    const uid = Number(caller.id);
    const wallet = economyDb.ensureWallet(uid, getUserSeedCoins(caller), getUserSeedDiamonds(caller));
    return res.json({
      status: "ok",
      userId: uid,
      balance: wallet.coins,
      walletVersion: wallet.version,
      state: crashEngine.getPublicState(uid),
    });
  });

  app.get("/api/games/rsg-crash/history", (req, res) => {
    const caller = getVerifiedCaller(req);
    const uid = caller ? Number(caller.id) : 0;
    const hist = crashEngine.getHistory(uid, 30);
    return res.json({
      status: "ok",
      rounds: hist.rounds,
      myBets: hist.myBets,
    });
  });

  app.post("/api/games/rsg-crash/bet", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    const uid = Number(caller.id);
    if (!enforceGameRateLimit(res, uid, 'rsg-crash')) return;
    try {
      pruneRsgSessions();
      const check = isValidGameBetAmount(crashPolicy, req.body?.betAmount);
      if (!check.valid) return res.status(400).json({ error: "قيمة الرهان غير صالحة" });

      const panelId = Number(req.body?.panelId) === 2 ? 2 : 1;
      const clientIdem =
        (typeof req.body?.clientRequestId === 'string' && req.body.clientRequestId.trim()) ||
        getRequestIdemKey(req);
      const result = crashEngine.placeBet({
        userId: uid,
        userName: String(caller?.name || 'لاعب'),
        userAvatar: String(caller?.avatar || ''),
        betAmount: check.amount,
        panelId,
        autoTargetMult: req.body?.autoTargetMult ?? null,
        clientRequestId: clientIdem || undefined,
        idempotencyKey: clientIdem || undefined,
        seedCoins: getUserSeedCoins(caller),
        seedDiamonds: getUserSeedDiamonds(caller),
      });
      return res.json(result);
    } catch (err) {
      return sendEconomyTxError(res, err, "تعذر تسجيل رهان كراش");
    }
  });

  // Strict rule: Once confirmed and locked, a Crash bet CANNOT be cancelled (HTTP 403).
  app.post("/api/games/rsg-crash/cancel", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    return res.status(403).json({
      error: "لا يمكن إلغاء الرهان بعد تثبيته",
      state: crashEngine.getPublicState(Number(caller.id)),
    });
  });

  app.post("/api/games/rsg-crash/launch", (req, res) => {
    const caller = getVerifiedCaller(req);
    const uid = caller ? Number(caller.id) : undefined;
    return res.json({ status: "ok", state: crashEngine.getPublicState(uid) });
  });

  app.post("/api/games/rsg-crash/check", (req, res) => {
    const caller = getVerifiedCaller(req);
    const uid = caller ? Number(caller.id) : undefined;
    const state = crashEngine.getPublicState(uid);
    const snap = crashEngine.getSnapshotSummary();
    const response: any = {
      status: "ok",
      crashed: snap.engineState === 'CRASHED' || snap.engineState === 'SETTLED',
      crashAt: snap.crashAt,
      state,
    };
    if (caller && uid) {
      const wallet = economyDb.ensureWallet(uid, getUserSeedCoins(caller), getUserSeedDiamonds(caller));
      response.balance = wallet.coins;
      response.walletVersion = wallet.version;
    }
    return res.json(response);
  });

  app.get("/api/games/rsg-crash/verify", (req, res) => {
    try {
      const rawRoundId = Number(req.query?.roundId);
      const result = crashEngine.verifyRound(rawRoundId);
      return res.json(result);
    } catch (err) {
      return sendEconomyTxError(res, err, "تعذر التحقق من الجولة");
    }
  });

  app.post("/api/games/rsg-crash/cashout", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    const uid = Number(caller.id);
    if (!enforceGameRateLimit(res, uid, 'rsg-crash')) return;
    try {
      const betId = req.body?.betId ? String(req.body.betId) : undefined;
      const result = crashEngine.cashout({
        userId: uid,
        betId,
        seedCoins: getUserSeedCoins(caller),
        seedDiamonds: getUserSeedDiamonds(caller),
      });
      return res.json(result);
    } catch (err) {
      return sendEconomyTxError(res, err, "تعذر سحب الأرباح");
    }
  });

  // --- COINFLIP ---
  app.get("/api/games/rsg-coinflip/session", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    const uid = Number(caller.id);
    const wallet = economyDb.ensureWallet(uid, getUserSeedCoins(caller), getUserSeedDiamonds(caller));
    let round = rsgCoinflipRounds.get(uid);
    if (!round) {
      const dbRound = economyDb.getCoinflipRound(uid);
      if (dbRound && dbRound.active) {
        rsgCoinflipRounds.set(uid, dbRound);
        round = dbRound;
      }
    }
    return res.json({
      status: "ok",
      balance: wallet.coins,
      walletVersion: wallet.version,
      activeRound: round && round.active ? { roundId: round.roundId, betAmount: round.betAmount, streak: round.streak, hist: round.hist } : null,
    });
  });

  app.post("/api/games/rsg-coinflip/start", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    const uid = Number(caller.id);
    if (!enforceGameRateLimit(res, uid, 'rsg-coinflip')) return;
    pruneRsgSessions();
    const existing = rsgCoinflipRounds.get(uid);
    if (existing && existing.active) {
      return res.status(409).json({ error: "أنهِ الجولة الحالية أولاً" });
    }
    const policy = getRegisteredGamePolicy('rsg-coinflip')!;
    const check = isValidGameBetAmount(policy, req.body?.betAmount);
    if (!check.valid) return res.status(400).json({ error: "قيمة الرهان غير صالحة" });
    const idemKey = getRequestIdemKey(req);
    if (idemKey) {
      const cached = economyDb.getCachedIdempotency(idemKey, uid, '/api/games/rsg-coinflip/start');
      if (cached) return res.json(cached);
    }
    const roundId = `cf_${uid}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const idx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === uid);
    try {
      const tx = economyDb.executeAtomicGameOps({
        userId: uid,
        debitAmount: check.amount,
        creditAmount: 0,
        gameKey: 'rsg-coinflip',
        debitReason: 'game_bet:rsg-coinflip',
        creditReason: 'game_win:rsg-coinflip',
        refId: roundId,
        idempotencyKey: idemKey || roundId,
        endpoint: '/api/games/rsg-coinflip/start',
        seedCoins: getUserSeedCoins(idx !== -1 ? registeredUsersStore[idx].user : caller),
        seedDiamonds: getUserSeedDiamonds(idx !== -1 ? registeredUsersStore[idx].user : caller),
      });
      const newRound = { roundId, userId: uid, betAmount: check.amount, streak: 0, hist: [], active: true, createdAt: Date.now() };
      rsgCoinflipRounds.set(uid, newRound);
      try { economyDb.saveCoinflipRound(newRound); } catch (e) { console.error("[Coinflip] DB save error:", e); }
      syncRsgUserWallet(uid, tx.wallet);
      const resp = { status: "ok", roundId, betAmount: check.amount, balance: tx.wallet.coins, walletVersion: tx.wallet.version };
      if (idemKey) {
        economyDb.saveIdempotency(idemKey, uid, '/api/games/rsg-coinflip/start', resp);
      }
      return res.json(resp);
    } catch (err) {
      return sendEconomyTxError(res, err, "تعذر بدء جولة العملة");
    }
  });

  app.post("/api/games/rsg-coinflip/flip", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    const uid = Number(caller.id);
    if (!enforceGameRateLimit(res, uid, 'rsg-coinflip')) return;
    let round = rsgCoinflipRounds.get(uid);
    if (!round) {
      const dbRound = economyDb.getCoinflipRound(uid);
      if (dbRound && dbRound.active) {
        rsgCoinflipRounds.set(uid, dbRound);
        round = dbRound;
      }
    }
    if (!round || !round.active || (req.body?.roundId && req.body.roundId !== round.roundId)) {
      return res.status(404).json({ error: "لا توجد جولة نشطة" });
    }
    const side: 'heads' | 'tails' = req.body?.side === 'tails' ? 'tails' : 'heads';
    const result = rollCoinflipSideCSPRNG();
    round.hist.push(result);
    if (result === side) {
      round.streak += 1;
      const mult = getCoinflipMultiplier(round.streak);
      const potentialWin = Math.floor(round.betAmount * mult);
      if (round.streak >= RSG_COINFLIP_MAX_FLIPS) {
        round.active = false;
        try { economyDb.deleteCoinflipRound(uid); } catch {}
        const idx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === uid);
        try {
          const tx = economyDb.executeAtomicGameOps({
            userId: uid,
            debitAmount: 0,
            creditAmount: potentialWin,
            gameKey: 'rsg-coinflip',
            debitReason: 'game_bet:rsg-coinflip',
            creditReason: 'game_win:rsg-coinflip',
            refId: `${round.roundId}:auto_cash`,
            idempotencyKey: `${round.roundId}:auto_cash`,
            endpoint: '/api/games/rsg-coinflip/flip',
            seedCoins: getUserSeedCoins(idx !== -1 ? registeredUsersStore[idx].user : caller),
            seedDiamonds: getUserSeedDiamonds(idx !== -1 ? registeredUsersStore[idx].user : caller),
            meta: { streak: round.streak, multiplier: mult },
          });
          syncRsgUserWallet(uid, tx.wallet);
          recordVerifiedGameLeaderboardStat('rsg-coinflip', uid, round.betAmount, potentialWin);
          return res.json({ status: "ok", won: true, result, streak: round.streak, multiplier: mult, autoCashout: true, winAmount: potentialWin, balance: tx.wallet.coins, walletVersion: tx.wallet.version });
        } catch (err) {
          return sendEconomyTxError(res, err, "تعذر صرف الجائزة");
        }
      }
      try { economyDb.saveCoinflipRound(round); } catch {}
      const wallet = economyDb.ensureWallet(uid, getUserSeedCoins(caller), getUserSeedDiamonds(caller));
      return res.json({ status: "ok", won: true, result, streak: round.streak, multiplier: mult, potentialWin, autoCashout: false, balance: wallet.coins, walletVersion: wallet.version });
    }
    round.active = false;
    try { economyDb.deleteCoinflipRound(uid); } catch {}
    recordVerifiedGameLeaderboardStat('rsg-coinflip', uid, round.betAmount, 0);
    const wallet = economyDb.ensureWallet(uid, getUserSeedCoins(caller), getUserSeedDiamonds(caller));
    return res.json({ status: "ok", won: false, result, streak: 0, lossAmount: round.betAmount, balance: wallet.coins, walletVersion: wallet.version });
  });

  app.post("/api/games/rsg-coinflip/cashout", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    const uid = Number(caller.id);
    let round = rsgCoinflipRounds.get(uid);
    if (!round) {
      const dbRound = economyDb.getCoinflipRound(uid);
      if (dbRound && dbRound.active) {
        rsgCoinflipRounds.set(uid, dbRound);
        round = dbRound;
      }
    }
    if (!round || !round.active || round.streak <= 0) {
      return res.status(400).json({ error: "لا توجد أرباح قابلة للسحب" });
    }
    round.active = false;
    try { economyDb.deleteCoinflipRound(uid); } catch {}
    const mult = getCoinflipMultiplier(round.streak);
    const winAmount = Math.floor(round.betAmount * mult);
    const idx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === uid);
    try {
      const tx = economyDb.executeAtomicGameOps({
        userId: uid,
        debitAmount: 0,
        creditAmount: winAmount,
        gameKey: 'rsg-coinflip',
        debitReason: 'game_bet:rsg-coinflip',
        creditReason: 'game_win:rsg-coinflip',
        refId: `${round.roundId}:cashout`,
        idempotencyKey: `${round.roundId}:cashout`,
        endpoint: '/api/games/rsg-coinflip/cashout',
        seedCoins: getUserSeedCoins(idx !== -1 ? registeredUsersStore[idx].user : caller),
        seedDiamonds: getUserSeedDiamonds(idx !== -1 ? registeredUsersStore[idx].user : caller),
        meta: { streak: round.streak, multiplier: mult },
      });
      syncRsgUserWallet(uid, tx.wallet);
      recordVerifiedGameLeaderboardStat('rsg-coinflip', uid, round.betAmount, winAmount);
      return res.json({ status: "ok", winAmount, multiplier: mult, balance: tx.wallet.coins, walletVersion: tx.wallet.version });
    } catch (err) {
      return sendEconomyTxError(res, err, "تعذر سحب الأرباح");
    }
  });

  app.post("/api/games/rsg-coinflip/auto-round", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    const uid = Number(caller.id);
    if (!enforceGameRateLimit(res, uid, 'rsg-coinflip')) return;
    const policy = getRegisteredGamePolicy('rsg-coinflip')!;
    const check = isValidGameBetAmount(policy, req.body?.betAmount);
    if (!check.valid) return res.status(400).json({ error: "قيمة الرهان غير صالحة" });
    const rawPicks = Array.isArray(req.body?.picks) ? req.body.picks.slice(0, RSG_COINFLIP_MAX_FLIPS) : [];
    if (rawPicks.length < 1) return res.status(400).json({ error: "اختر عملة واحدة على الأقل" });
    const idemKey = getRequestIdemKey(req);
    if (idemKey) {
      const cached = economyDb.getCachedIdempotency(idemKey, uid, '/api/games/rsg-coinflip/auto-round');
      if (cached) return res.json(cached);
    }
    const picks: Array<'heads' | 'tails'> = rawPicks.map((p: any) => (p === 'tails' ? 'tails' : 'heads'));
    const results: Array<'heads' | 'tails'> = picks.map(() => rollCoinflipSideCSPRNG());
    const won = results.every((r, i) => r === picks[i]);
    const mult = getCoinflipMultiplier(picks.length);
    const winAmount = won ? Math.floor(check.amount * mult) : 0;
    const refId = idemKey || `cfa_${uid}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const idx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === uid);
    try {
      const tx = economyDb.executeAtomicGameOps({
        userId: uid,
        debitAmount: check.amount,
        creditAmount: winAmount,
        gameKey: 'rsg-coinflip',
        debitReason: 'game_bet:rsg-coinflip',
        creditReason: 'game_win:rsg-coinflip',
        refId,
        idempotencyKey: refId,
        endpoint: '/api/games/rsg-coinflip/auto-round',
        seedCoins: getUserSeedCoins(idx !== -1 ? registeredUsersStore[idx].user : caller),
        seedDiamonds: getUserSeedDiamonds(idx !== -1 ? registeredUsersStore[idx].user : caller),
        meta: { flips: picks.length, won, multiplier: won ? mult : 0 },
      });
      syncRsgUserWallet(uid, tx.wallet);
      recordVerifiedGameLeaderboardStat('rsg-coinflip', uid, check.amount, winAmount);
      const resp = { status: "ok", results, won, multiplier: mult, winAmount, balance: tx.wallet.coins, walletVersion: tx.wallet.version };
      if (idemKey) {
        economyDb.saveIdempotency(idemKey, uid, '/api/games/rsg-coinflip/auto-round', resp);
      }
      return res.json(resp);
    } catch (err) {
      return sendEconomyTxError(res, err, "تعذر تنفيذ جولة العملة التلقائية");
    }
  });

  // --- KENO ---
  app.get("/api/games/rsg-keno/session", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    const wallet = economyDb.ensureWallet(Number(caller.id), getUserSeedCoins(caller), getUserSeedDiamonds(caller));
    return res.json({ status: "ok", balance: wallet.coins, walletVersion: wallet.version });
  });

  app.get("/api/games/rsg-keno/paytable", (req, res) => {
    const picksCount = Math.max(1, Math.min(10, Math.floor(Number(req.query.picks) || 10)));
    const level = Math.max(0, Math.min(3, Math.floor(Number(req.query.level) || 1)));
    return res.json({ status: "ok", paytable: getKenoPaytableRow(picksCount, level) });
  });

  app.post("/api/games/rsg-keno/play", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    const uid = Number(caller.id);
    if (!enforceGameRateLimit(res, uid, 'rsg-keno')) return;
    const policy = getRegisteredGamePolicy('rsg-keno')!;
    const check = isValidGameBetAmount(policy, req.body?.betAmount);
    if (!check.valid) return res.status(400).json({ error: "قيمة الرهان غير صالحة" });
    const rawPicks = Array.isArray(req.body?.picks) ? req.body.picks : [];
    const picks = Array.from(
      new Set(rawPicks.map((n: any) => Math.floor(Number(n))).filter((n: number) => n >= 1 && n <= 40))
    ).slice(0, 10) as number[];
    if (picks.length < 1) return res.status(400).json({ error: "اختر من رقم واحد إلى 10 أرقام أولاً" });
    const level = Math.max(0, Math.min(3, Math.floor(Number(req.body?.level) || 0)));
    const idemKey = getRequestIdemKey(req) || `kn_${uid}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const cached = economyDb.getCachedIdempotency(idemKey, uid, '/api/games/rsg-keno/play');
    if (cached) return res.json(cached);

    const outcome = drawKenoCSPRNG(picks, level);
    const winAmount = Math.floor(check.amount * outcome.multiplier);
    const idx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === uid);
    try {
      const tx = economyDb.executeAtomicGameOps({
        userId: uid,
        debitAmount: check.amount,
        creditAmount: winAmount,
        gameKey: 'rsg-keno',
        debitReason: 'game_bet:rsg-keno',
        creditReason: 'game_win:rsg-keno',
        refId: idemKey,
        idempotencyKey: idemKey,
        endpoint: '/api/games/rsg-keno/play',
        seedCoins: getUserSeedCoins(idx !== -1 ? registeredUsersStore[idx].user : caller),
        seedDiamonds: getUserSeedDiamonds(idx !== -1 ? registeredUsersStore[idx].user : caller),
        meta: { picksCount: picks.length, level, hits: outcome.hits, multiplier: outcome.multiplier },
      });
      syncRsgUserWallet(uid, tx.wallet);
      recordVerifiedGameLeaderboardStat('rsg-keno', uid, check.amount, winAmount);
      const responsePayload = {
        status: "ok",
        pool: outcome.pool,
        hits: outcome.hits,
        multiplier: outcome.multiplier,
        paytable: outcome.paytable,
        winAmount,
        balance: tx.wallet.coins,
        walletVersion: tx.wallet.version,
      };
      economyDb.saveIdempotency(idemKey, uid, '/api/games/rsg-keno/play', responsePayload);
      return res.json(responsePayload);
    } catch (err) {
      return sendEconomyTxError(res, err, "تعذر تنفيذ سحب كينو");
    }
  });

  app.get("/api/games/round-bets", (req, res) => {
    const game =
      req.query.game === 'fruit-bet'
        ? 'fruit-bet'
        : req.query.game === 'bear-bet'
        ? 'bear-bet'
        : req.query.game === 'fruit-grid-bet'
        ? 'fruit-grid-bet'
        : null;
    const epoch = Number(req.query.epoch);
    if (!game || !Number.isFinite(epoch)) {
      return res.status(400).json({ error: "Invalid game or epoch" });
    }
    const rawBets = gameRoundBetsStore[game].get(epoch) || [];
    const enrichedBets = rawBets.map((b) => {
      if (b.userAvatar) return b;
      const regEntry = registeredUsersStore.find(
        (u: any) => u && u.user && String(u.user.id) === String(b.userId)
      );
      return {
        ...b,
        userName: b.userName || regEntry?.user?.name || 'لاعب',
        userAvatar: regEntry?.user?.avatar || undefined,
      };
    });
    res.json({ game, epoch, bets: enrichedBets });
  });

  app.post("/api/games/round-bets", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    return res.status(410).json({ error: "استخدم مسار الرهان الرسمي /api/games/:gameKey/bet" });
  });

  app.get("/api/games/fruit-grid/leaderboard", (req, res) => {
    const dateKey = String(req.query.date || getServerDateKey()).trim() || getServerDateKey();
    res.json({
      date: dateKey,
      leaderboard: getFruitGridLeaderboard(dateKey),
    });
  });

  app.post("/api/games/fruit-grid/record", (req, res) => {
    const dateKey = String(req.body?.date || getServerDateKey()).trim() || getServerDateKey();
    res.json({
      ok: true,
      date: dateKey,
      leaderboard: getFruitGridLeaderboard(dateKey),
    });
  });

  app.get("/api/games/slots-spin/jackpot", (req, res) => {
    res.json({ jackpot: slotsJackpotPoolStore });
  });

  app.get("/api/games/:gameKey/leaderboard", (req, res) => {
    const gameKey = String(req.params.gameKey || '').trim();
    if (!['fruit-grid', 'bear-feast', 'fruit77', 'slots-spin'].includes(gameKey)) {
      return res.status(400).json({ error: "Invalid game key" });
    }
    const dateKey = String(req.query.date || getServerDateKey()).trim() || getServerDateKey();
    res.json({
      game: gameKey,
      date: dateKey,
      leaderboard: getGameLeaderboard(gameKey, dateKey),
      jackpot: gameKey === 'slots-spin' ? slotsJackpotPoolStore : undefined,
    });
  });

  app.post("/api/games/:gameKey/record", (req, res) => {
    const gameKey = String(req.params.gameKey || '').trim();
    if (!['fruit-grid', 'bear-feast', 'fruit77', 'slots-spin'].includes(gameKey)) {
      return res.status(400).json({ error: "Invalid game key" });
    }
    const dateKey = String(req.body?.date || getServerDateKey()).trim() || getServerDateKey();
    res.json({
      ok: true,
      game: gameKey,
      date: dateKey,
      leaderboard: getGameLeaderboard(gameKey, dateKey),
      jackpot: gameKey === 'slots-spin' ? slotsJackpotPoolStore : undefined,
    });
  });

  // Authoritative recoverable room session lookup (used on app reopen / WebView reload / reboot)
  app.get("/api/rooms/session/current", (req, res) => {
    const verifiedCaller = getVerifiedCaller(req);
    const rawQueryUid = req.query.userId ? String(req.query.userId).trim() : '';
    const resolvedUidNum = verifiedCaller?.id
      ? Number(verifiedCaller.id)
      : rawQueryUid && !isNaN(Number(rawQueryUid))
        ? resolveMigratedUserId(Number(rawQueryUid))
        : 0;
    const callerIdStr = verifiedCaller?.id ? String(verifiedCaller.id) : '';
    // Require authenticated caller token OR disallow probing arbitrary users if callerId mismatches
    if (!verifiedCaller) {
      return res.status(401).json({ status: "ok", canRecover: false, reason: "unauthorized" });
    }
    if (rawQueryUid && callerIdStr && rawQueryUid !== callerIdStr && String(resolvedUidNum) !== callerIdStr) {
      return res.status(403).json({ status: "ok", canRecover: false, reason: "forbidden" });
    }
    const result = getRecoverableUserRoomSession(callerIdStr);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      status: "ok",
      serverNow: Date.now(),
      roomCounts: getOnlineRoomCounts(),
      ...result,
    });
  });

  // Soft disconnect endpoint (used on pagehide / beforeunload / Android onTaskRemoved).
  // Preserves room membership for 6h recovery and mic seat for 3m grace without wiping the room session.
  app.post("/api/rooms/:roomId/disconnect", (req, res) => {
    const roomIdStr = String(req.params.roomId || '').trim();
    const roomIdNum = Number(roomIdStr);
    const { userId, sessionId, isMinimized } = req.body || {};
    if (!roomIdStr || isNaN(roomIdNum)) {
      return res.status(400).json({ error: "Invalid roomId" });
    }
    const verifiedCaller = getVerifiedCaller(req);
    const rawUidNum = verifiedCaller?.id ? Number(verifiedCaller.id) : Number(userId || 0);
    const resolvedUidNum = Number.isFinite(rawUidNum) && rawUidNum > 0 ? resolveMigratedUserId(rawUidNum) : 0;
    const targetUid = resolvedUidNum > 0 ? String(resolvedUidNum) : String(userId || '').trim();
    if (!targetUid || targetUid === '0') {
      return res.status(400).json({ error: "Invalid userId" });
    }

    const existingSess = userRoomSessionsStore[targetUid];
    const hasMatchingSessionSecret = Boolean(sessionId && existingSess?.sessionId && sessionId === existingSess.sessionId);
    // Allow either authenticated caller matching targetUid OR matching server-issued sessionId (for sendBeacon)
    if (!verifiedCaller && !hasMatchingSessionSecret) {
      return res.status(403).json({ error: "Unauthorized disconnect" });
    }
    if (verifiedCaller && String(verifiedCaller.id) !== targetUid && !verifyOwnerCaller(req)) {
      return res.status(403).json({ error: "Forbidden disconnect" });
    }
    // If a newer session superseded this beacon's sessionId, ignore it cleanly!
    if (sessionId && existingSess?.sessionId && sessionId !== existingSess.sessionId) {
      return res.json({ status: "ok", ignoredStaleSession: true });
    }

    markUserRoomSessionDisconnected(targetUid, roomIdNum, {
      sessionId: typeof sessionId === 'string' ? sessionId : undefined,
      isMinimized: typeof isMinimized === 'boolean' ? isMinimized : undefined,
    });
    markUserSeatConnectionState(roomIdStr, targetUid, 'offline_reserved');

    const roomSockets = getRoomPeerSockets(roomIdStr);
    if (roomSockets) {
      for (const peerWs of Array.from(roomSockets)) {
        const peer = activePeers.get(peerWs);
        if (peer && String(peer.userId) === targetUid) {
          peer.roomId = "";
          peer.isMicOn = false;
          peer.isSpeaking = false;
          removePeerFromRoomIndex(peerWs);
          try { peerWs.close(4002, 'client_disconnect'); } catch {}
        }
      }
    }
    void cloudflareSfu.closeUserSessionsInRoom(roomIdStr, targetUid);
    broadcastRoomAudioCodecMode(roomIdStr);
    return res.json({ status: "ok", recoverable: true });
  });

  // Authoritative HTTP Room Join, Heartbeat & Leave (ensures instant shared state even before WebSocket settles or during gameplay)
  app.post("/api/rooms/:roomId/join", (req, res) => {
    const roomIdStr = String(req.params.roomId || '').trim();
    const roomIdNum = Number(roomIdStr);
    const { user, roomMeta, triggerEntrance, passcode, isReconnect, sessionId, isMinimized } = req.body || {};
    if (!roomIdStr || isNaN(roomIdNum)) {
      return res.status(400).json({ error: "Invalid roomId" });
    }

    const existingStoredRoom = roomsStore.find((r: any) => Number(r.id) === roomIdNum);
    if (isReconnect === true && !existingStoredRoom) {
      if (user?.id) clearUserRoomSession(user.id, roomIdNum);
      return res.status(404).json({
        error: "الغرفة السابقة لم تعد موجودة أو تم حذفها",
        roomNotFound: true,
      });
    }
    const storedRoomMeta = existingStoredRoom || roomMeta;
    const detail = ensureRoomDetail(roomIdNum, storedRoomMeta);

    let activeSession: UserRoomSession | null = null;
    if (user && user.id && Number(user.id) > 0) {
      const uIdStr = String(user.id);
      const isMod = isRoomModerator(storedRoomMeta, uIdStr);

      // Enforce permanent room blacklist
      if (Array.isArray(detail.bannedUserIds) && detail.bannedUserIds.some((id: any) => String(id) === uIdStr) && !isMod) {
        return res.status(403).json({
          error: "تم حظرك نهائياً من دخول هذه الغرفة بقرار إدارة الغرفة",
          isRoomBanned: true
        });
      }

      // Enforce temporary kick ban
      const kickedUntil = detail.kickedUsers?.[uIdStr];
      if (kickedUntil && Date.now() < kickedUntil && !isMod) {
        return res.status(403).json({
          error: "تم طردك مؤقتاً من هذه الغرفة بقرار إداري",
          kickedUntil
        });
      }

      // Enforce room passcode if configured
      if (storedRoomMeta?.passcode && String(storedRoomMeta.passcode).trim() !== '' && !isMod) {
        if (String(passcode || '').trim() !== String(storedRoomMeta.passcode).trim()) {
          return res.status(403).json({
            error: "الغرفة محمية برمز سري",
            requiresPasscode: true
          });
        }
      }

      const wasAbsent = touchHttpRoomPresence(roomIdStr, user);
      recordUserDailyActivityAndMedals(uIdStr, { broadcast: true });
      const regEntry = registeredUsersStore.find((u: any) => u && u.user && String(u.user.id) === uIdStr);
      const regUser = regEntry?.user;
      const isVipGhostActive =
        Boolean(regUser?.isInvisibleMode || user?.isInvisibleMode) &&
        getEffectiveVipLevelServer(regUser || user) >= 5;
      const resolvedEntranceId =
        user.equippedEntranceId !== undefined
          ? (user.equippedEntranceId || null)
          : (regUser?.equippedEntranceId ?? null);
      const resolvedFrameId =
        user.equippedFrameId !== undefined
          ? user.equippedFrameId
          : (regUser?.equippedFrameId ?? null);

      const entKey = `${roomIdStr}:${uIdStr}`;
      const lastBroadcastAt = recentRoomEntranceBroadcastAt.get(entKey) || 0;
      const shouldBroadcastEntrance =
        !isVipGhostActive &&
        isReconnect !== true &&
        (triggerEntrance === true || (triggerEntrance !== false && wasAbsent));
      activeSession = upsertUserRoomSession(uIdStr, roomIdNum, {
        isReconnect: isReconnect === true,
        sessionId: typeof sessionId === 'string' ? sessionId : undefined,
        roomMeta: storedRoomMeta,
        isMinimized: typeof isMinimized === 'boolean' ? isMinimized : undefined,
      });

      const resolvedUserName = regUser?.name || user.name || `عضو #${uIdStr}`;
      const resolvedUserAvatar = regUser?.avatar || user.avatar || '';
      const resolvedUserLevel = regUser?.level || user.level || 1;
      const lastJoinBannerAt = recentRoomJoinBannerAt.get(entKey) || 0;

      if (shouldBroadcastEntrance && Date.now() - lastJoinBannerAt > 1200) {
        recentRoomJoinBannerAt.set(entKey, Date.now());
        broadcastRoomEvent(roomIdStr, {
          type: "room-user-joined",
          id: `join-${roomIdStr}-${uIdStr}-${Date.now()}`,
          roomId: roomIdStr,
          userId: user.id,
          userName: resolvedUserName,
          userAvatar: resolvedUserAvatar,
          userLevel: resolvedUserLevel
        });
      }

      if (
        shouldBroadcastEntrance &&
        Date.now() - lastBroadcastAt > 1200 &&
        resolvedEntranceId &&
        getStoreEntranceById(resolvedEntranceId, customEntrancesStore)
      ) {
        recentRoomEntranceBroadcastAt.set(entKey, Date.now());
        broadcastRoomEvent(roomIdStr, {
          type: "room-entrance",
          id: `ent-${roomIdStr}-${uIdStr}-${Date.now()}`,
          roomId: roomIdStr,
          entranceId: resolvedEntranceId,
          userId: user.id,
          userName: resolvedUserName,
          userAvatar: resolvedUserAvatar,
          equippedFrameId: resolvedFrameId,
          userLevel: resolvedUserLevel
        });
      }

      broadcastRoomParticipants(roomIdStr);
      broadcastRoomCountsToAll();
    }

    res.json({
      status: "ok",
      roomId: roomIdNum,
      serverNow: Date.now(),
      sessionId: activeSession?.sessionId || null,
      session: activeSession || null,
      room: existingStoredRoom ? sanitizeRoomForPublic(existingStoredRoom, user?.id ? String(user.id) : undefined) : undefined,
      detail: roomDetailsStore[roomIdNum],
      participants: getRoomParticipants(roomIdStr),
      roomCounts: getOnlineRoomCounts()
    });
  });

  // --- Cloudflare Realtime SFU (WebRTC) Proxy Routes (server-only secrets, strict auth & room isolation) ---
  function checkSfuRoomAccess(roomIdStr: string, userIdStr: string): { ok: boolean; status: number; error?: string; detail?: any } {
    const rIdNum = Number(roomIdStr);
    if (!roomIdStr || isNaN(rIdNum) || rIdNum <= 0) {
      return { ok: false, status: 400, error: "معرّف الغرفة غير صالح" };
    }
    const roomMeta = Array.isArray(roomsStore) ? roomsStore.find((r: any) => Number(r.id) === rIdNum) : undefined;
    const detail = typeof roomDetailsStore !== "undefined" ? roomDetailsStore[rIdNum] : undefined;
    const isMod = isRoomModerator(roomMeta, userIdStr);
    if (Array.isArray(detail?.bannedUserIds) && detail.bannedUserIds.some((id: any) => String(id) === userIdStr) && !isMod) {
      return { ok: false, status: 403, error: "تم حظرك من هذه الغرفة" };
    }
    const kickUntil = detail?.kickedUsers?.[userIdStr];
    if (kickUntil && Date.now() < kickUntil && !isMod) {
      return { ok: false, status: 403, error: "تم إبعادك مؤقتاً من هذه الغرفة" };
    }
    return { ok: true, status: 200, detail };
  }

  function checkSfuPublishAllowed(roomIdStr: string, userIdStr: string): { ok: boolean; status: number; error?: string } {
    const access = checkSfuRoomAccess(roomIdStr, userIdStr);
    if (!access.ok) return access;
    const detail = access.detail;
    if (!detail || !detail.seatOccupants) {
      return { ok: false, status: 403, error: "يجب الجلوس على مقعد قبل فتح المايك" };
    }
    const isSeated = Object.values(detail.seatOccupants).some(
      (occ: any) => occ && String(occ.id) === userIdStr
    );
    if (!isSeated) {
      return { ok: false, status: 403, error: "يجب الجلوس على مقعد قبل فتح المايك" };
    }
    if (Array.isArray(detail.mutedUserIds) && detail.mutedUserIds.some((id: any) => String(id) === userIdStr)) {
      return { ok: false, status: 403, error: "المايك مكتوم من إدارة الغرفة" };
    }
    return { ok: true, status: 200 };
  }

  function isValidSdpObject(sd: any): sd is { type: "offer" | "answer"; sdp: string } {
    return (
      sd &&
      (sd.type === "offer" || sd.type === "answer") &&
      typeof sd.sdp === "string" &&
      sd.sdp.length > 0 &&
      sd.sdp.length <= 65_536
    );
  }

  app.get("/api/sfu/status", (req, res) => {
    const roomId = typeof req.query?.roomId === "string" ? req.query.roomId.trim() : undefined;
    res.json(cloudflareSfu.getPublicStatus(roomId || undefined));
  });

  app.post("/api/sfu/session", async (req, res) => {
    const caller = getCallerUser(req);
    if (!caller?.id) {
      return res.status(401).json({ error: "تسجيل الدخول مطلوب" });
    }
    const roomIdStr = String(req.body?.roomId || "").trim();
    const userIdStr = String(caller.id);
    const access = checkSfuRoomAccess(roomIdStr, userIdStr);
    if (!access.ok) {
      return res.status(access.status).json({ error: access.error });
    }
    const roomState = cloudflareSfu.getRoomModeState(roomIdStr);
    if (roomState.mode !== "cloudflare") {
      return res.status(503).json({
        mode: "websocket",
        modeVersion: roomState.version,
        reason: roomState.reason,
        fallback: true,
        error: cloudflareSfu.isQuotaExceeded() ? "quota_exceeded" : roomState.reason || "sfu_unavailable",
      });
    }
    try {
      const { session, sessionDescription } = await cloudflareSfu.createSession(userIdStr, roomIdStr);
      res.json({
        mode: "cloudflare",
        modeVersion: roomState.version,
        sessionId: session.sessionId,
        sessionDescription,
        publishers: cloudflareSfu.getRoomPublishers(roomIdStr),
      });
    } catch (err: any) {
      console.warn("[Cloudflare SFU] Session creation failed:", err?.message || "unknown");
      const nextState = cloudflareSfu.recordRoomSfuError(roomIdStr, err);
      res.status(503).json({
        mode: "websocket",
        modeVersion: nextState.version,
        reason: nextState.reason,
        fallback: true,
        error: "sfu_session_failed",
      });
    }
  });

  app.post("/api/sfu/publish", async (req, res) => {
    const caller = getCallerUser(req);
    if (!caller?.id) {
      return res.status(401).json({ error: "تسجيل الدخول مطلوب" });
    }
    const roomIdStr = String(req.body?.roomId || "").trim();
    const sessionId = String(req.body?.sessionId || "").trim();
    const mid = String(req.body?.mid || "").trim();
    const sd = req.body?.sessionDescription;
    const userIdStr = String(caller.id);

    const session = cloudflareSfu.getSession(sessionId);
    if (!session || session.userId !== userIdStr || session.roomId !== roomIdStr) {
      return res.status(403).json({ error: "جلسة الصوت غير صالحة لهذه الغرفة" });
    }
    const canPub = checkSfuPublishAllowed(roomIdStr, userIdStr);
    if (!canPub.ok) {
      return res.status(canPub.status).json({ error: canPub.error });
    }
    if (!mid || mid.length > 64 || !isValidSdpObject(sd)) {
      return res.status(400).json({ error: "بيانات مسار الصوت غير صالحة" });
    }
    const roomState = cloudflareSfu.getRoomModeState(roomIdStr);
    if (roomState.mode !== "cloudflare") {
      return res.status(503).json({
        mode: "websocket",
        modeVersion: roomState.version,
        reason: roomState.reason,
        fallback: true,
        error: "sfu_unavailable",
      });
    }
    try {
      const result = await cloudflareSfu.publishTrack(session, mid, sd);
      broadcastRoomEvent(roomIdStr, {
        type: "sfu-track-published",
        roomId: roomIdStr,
        publisher: {
          sessionId: result.track.sessionId,
          userId: result.track.userId,
          roomId: result.track.roomId,
          trackName: result.track.trackName,
          mid: result.track.mid,
        },
      });
      res.json({
        track: result.track,
        sessionDescription: result.sessionDescription,
        requiresImmediateRenegotiation: result.requiresImmediateRenegotiation,
        tracks: result.rawTracks,
      });
    } catch (err: any) {
      console.warn("[Cloudflare SFU] Publish failed:", err?.message || "unknown");
      const nextState = cloudflareSfu.recordRoomSfuError(roomIdStr, err);
      res.status(503).json({
        mode: "websocket",
        modeVersion: nextState.version,
        reason: nextState.reason,
        fallback: true,
        error: "sfu_publish_failed",
      });
    }
  });

  app.post("/api/sfu/subscribe", async (req, res) => {
    const caller = getCallerUser(req);
    if (!caller?.id) {
      return res.status(401).json({ error: "تسجيل الدخول مطلوب" });
    }
    const roomIdStr = String(req.body?.roomId || "").trim();
    const sessionId = String(req.body?.sessionId || "").trim();
    const requested = Array.isArray(req.body?.publishers) ? req.body.publishers : [];
    const userIdStr = String(caller.id);

    const session = cloudflareSfu.getSession(sessionId);
    if (!session || session.userId !== userIdStr || session.roomId !== roomIdStr) {
      return res.status(403).json({ error: "جلسة الصوت غير صالحة لهذه الغرفة" });
    }
    const access = checkSfuRoomAccess(roomIdStr, userIdStr);
    if (!access.ok) {
      return res.status(access.status).json({ error: access.error });
    }
    const roomState = cloudflareSfu.getRoomModeState(roomIdStr);
    if (roomState.mode !== "cloudflare") {
      return res.status(503).json({
        mode: "websocket",
        modeVersion: roomState.version,
        reason: roomState.reason,
        fallback: true,
        error: "sfu_unavailable",
      });
    }

    // Strictly authorize every requested track against the active room registry & seat/mute/ban status
    const authorizedTargets: ReturnType<typeof cloudflareSfu.getRoomPublishers> = [];
    for (const item of requested.slice(0, 24)) {
      const pubUid = String(item?.userId || "").trim();
      const pubSid = String(item?.sessionId || "").trim();
      const pubTrack = String(item?.trackName || "").trim();
      if (!pubUid || pubUid === userIdStr) continue;
      const official = cloudflareSfu.getPublisherTrack(roomIdStr, pubUid);
      if (!official) continue;
      if (pubSid && official.sessionId !== pubSid) continue;
      if (pubTrack && official.trackName !== pubTrack) continue;
      if (!checkSfuPublishAllowed(roomIdStr, pubUid).ok) continue;
      authorizedTargets.push(official);
    }

    try {
      const sd = isValidSdpObject(req.body?.sessionDescription) ? req.body.sessionDescription : undefined;
      const result = await cloudflareSfu.subscribeTracks(session, authorizedTargets, sd);
      res.json(result);
    } catch (err: any) {
      console.warn("[Cloudflare SFU] Subscribe failed:", err?.message || "unknown");
      const nextState = cloudflareSfu.recordRoomSfuError(roomIdStr, err);
      res.status(503).json({
        mode: "websocket",
        modeVersion: nextState.version,
        reason: nextState.reason,
        fallback: true,
        error: "sfu_subscribe_failed",
      });
    }
  });

  app.post("/api/sfu/renegotiate", async (req, res) => {
    const caller = getCallerUser(req);
    if (!caller?.id) {
      return res.status(401).json({ error: "تسجيل الدخول مطلوب" });
    }
    const roomIdStr = String(req.body?.roomId || "").trim();
    const sessionId = String(req.body?.sessionId || "").trim();
    const sd = req.body?.sessionDescription;
    const session = cloudflareSfu.getSession(sessionId);
    if (!session || session.userId !== String(caller.id) || session.roomId !== roomIdStr) {
      return res.status(403).json({ error: "جلسة الصوت غير صالحة" });
    }
    if (!isValidSdpObject(sd)) {
      return res.status(400).json({ error: "وصف الجلسة غير صالح" });
    }
    try {
      const result = await cloudflareSfu.renegotiate(session, sd);
      res.json(result);
    } catch (err: any) {
      console.warn("[Cloudflare SFU] Renegotiate failed:", err?.message || "unknown");
      const nextState = cloudflareSfu.recordRoomSfuError(roomIdStr, err);
      res.status(502).json({
        error: "sfu_renegotiate_failed",
        mode: nextState.mode,
        modeVersion: nextState.version,
        fallback: true,
      });
    }
  });

  app.post("/api/sfu/close-tracks", async (req, res) => {
    const caller = getCallerUser(req);
    if (!caller?.id) {
      return res.status(401).json({ error: "تسجيل الدخول مطلوب" });
    }
    const roomIdStr = String(req.body?.roomId || "").trim();
    const sessionId = String(req.body?.sessionId || "").trim();
    const mids = Array.isArray(req.body?.mids) ? req.body.mids.map((m: any) => String(m || "").trim()).filter(Boolean).slice(0, 32) : [];
    const session = cloudflareSfu.getSession(sessionId);
    if (!session || session.userId !== String(caller.id) || session.roomId !== roomIdStr) {
      return res.status(403).json({ error: "جلسة الصوت غير صالحة" });
    }
    try {
      const sd = isValidSdpObject(req.body?.sessionDescription) ? req.body.sessionDescription : undefined;
      const result = await cloudflareSfu.closeTracks(session, mids, { sessionDescription: sd, force: true });
      res.json(result);
    } catch {
      res.json({ requiresImmediateRenegotiation: false });
    }
  });

  app.post("/api/sfu/close-session", async (req, res) => {
    const caller = getCallerUser(req);
    if (!caller?.id) {
      return res.status(401).json({ error: "تسجيل الدخول مطلوب" });
    }
    const roomIdStr = String(req.body?.roomId || "").trim();
    const sessionId = String(req.body?.sessionId || "").trim();
    const session = cloudflareSfu.getSession(sessionId);
    if (session && (session.userId !== String(caller.id) || session.roomId !== roomIdStr)) {
      return res.status(403).json({ error: "جلسة الصوت غير صالحة" });
    }
    if (session) {
      await cloudflareSfu.closeSession(sessionId).catch(() => {});
    }
    res.json({ ok: true });
  });

  // Allows authenticated room participants to trigger room-wide failover consensus
  // when Cloudflare WebRTC ICE/media fails before monthly quota exhaustion.
  app.post("/api/sfu/report-fallback", (req, res) => {
    const caller = getCallerUser(req);
    if (!caller?.id) {
      return res.status(401).json({ error: "تسجيل الدخول مطلوب" });
    }
    const roomIdStr = String(req.body?.roomId || "").trim();
    const sessionId = String(req.body?.sessionId || "").trim();
    const reason = String(req.body?.reason || "client_webrtc_failure").slice(0, 64);
    const userIdStr = String(caller.id);

    const access = checkSfuRoomAccess(roomIdStr, userIdStr);
    if (!access.ok) {
      return res.status(access.status).json({ error: access.error });
    }
    if (sessionId) {
      const session = cloudflareSfu.getSession(sessionId);
      if (session && (session.userId !== userIdStr || session.roomId !== roomIdStr)) {
        return res.status(403).json({ error: "جلسة الصوت غير صالحة لهذه الغرفة" });
      }
    }
    const nextState = cloudflareSfu.failoverRoom(roomIdStr, reason, { graceCloseMs: 3_500 });
    res.json({
      ok: true,
      mode: nextState.mode,
      modeVersion: nextState.version,
      reason: nextState.reason,
    });
  });

  app.post("/api/sfu/heartbeat", (req, res) => {
    const caller = getCallerUser(req);
    if (!caller?.id) {
      return res.status(401).json({ error: "تسجيل الدخول مطلوب" });
    }
    const roomIdStr = String(req.body?.roomId || "").trim();
    const sessionId = String(req.body?.sessionId || "").trim();
    const session = cloudflareSfu.getSession(sessionId);
    if (!session || session.userId !== String(caller.id) || session.roomId !== roomIdStr) {
      const roomState = cloudflareSfu.getRoomModeState(roomIdStr);
      return res.status(404).json({ ok: false, mode: roomState.mode, modeVersion: roomState.version, reason: roomState.reason });
    }
    session.lastSeenAt = Date.now();
    const roomState = cloudflareSfu.getRoomModeState(roomIdStr);
    res.json({ ok: true, mode: roomState.mode, modeVersion: roomState.version, reason: roomState.reason });
  });

  app.post("/api/rooms/:roomId/heartbeat", (req, res) => {
    const roomIdStr = String(req.params.roomId || '').trim();
    const roomIdNum = Number(roomIdStr);
    const { user, isMinimized } = req.body || {};
    if (!roomIdStr || isNaN(roomIdNum)) {
      return res.status(400).json({ error: "Invalid roomId" });
    }

    if (user && user.id && Number(user.id) > 0) {
      const wasAbsent = touchHttpRoomPresence(roomIdStr, user);
      upsertUserRoomSession(user.id, roomIdNum, {
        isHeartbeat: true,
        isMinimized: typeof isMinimized === 'boolean' ? isMinimized : undefined,
      });
      if (wasAbsent) {
        broadcastRoomParticipants(roomIdStr);
        broadcastRoomCountsToAll();
      }
    }

    res.json({
      status: "ok",
      roomId: roomIdNum,
      serverNow: Date.now(),
      detail: roomDetailsStore[roomIdNum],
      participants: getRoomParticipants(roomIdStr),
      roomCounts: getOnlineRoomCounts()
    });
  });

  app.post("/api/rooms/:roomId/leave", (req, res) => {
    const roomIdStr = String(req.params.roomId || '').trim();
    const roomIdNum = Number(roomIdStr);
    const { userId, reason, sessionId } = req.body || {};
    if (roomIdStr && userId) {
      const targetUid = String(userId);
      const isTemporaryLeave = reason === 'unload' || reason === 'temporary' || reason === 'task_removed';
      const existingSess = userRoomSessionsStore[targetUid];
      // Prevent a stale leave/unload beacon from wiping a newly reconnected session
      if (sessionId && existingSess?.sessionId && sessionId !== existingSess.sessionId) {
        return res.json({ status: "ok", ignoredStaleSession: true, roomCounts: getOnlineRoomCounts() });
      }
      if (isTemporaryLeave) {
        markUserRoomSessionDisconnected(targetUid, Number.isFinite(roomIdNum) ? roomIdNum : undefined, {
          sessionId: typeof sessionId === 'string' ? sessionId : undefined,
        });
        markUserSeatConnectionState(roomIdStr, targetUid, 'offline_reserved');
        void cloudflareSfu.closeUserSessionsInRoom(roomIdStr, targetUid);
        return res.json({ status: "ok", recoverable: true, roomCounts: getOnlineRoomCounts() });
      }
      clearPendingDisconnectTimer(roomIdStr, targetUid);
      clearUserRoomSession(targetUid, Number.isFinite(roomIdNum) ? roomIdNum : undefined, typeof sessionId === 'string' ? sessionId : undefined);
      removeHttpRoomPresence(roomIdStr, targetUid);
      const roomSockets = getRoomPeerSockets(roomIdStr);
      if (roomSockets) {
        for (const peerWs of Array.from(roomSockets)) {
          const peer = activePeers.get(peerWs);
          if (peer && String(peer.userId) === targetUid) {
            peer.roomId = "";
            peer.isMicOn = false;
            peer.isSpeaking = false;
            removePeerFromRoomIndex(peerWs);
          }
        }
      }
      void cloudflareSfu.closeUserSessionsInRoom(roomIdStr, targetUid);
      const vacated = vacateUserSeatsInRoom(roomIdStr, targetUid);
      if (vacated && roomDetailsStore[Number(roomIdStr)]) {
        const leaveDetail = roomDetailsStore[Number(roomIdStr)];
        broadcastSeatStateUpdated(roomIdStr, leaveDetail, { action: 'leave', userId: targetUid });
        broadcastRoomEvent(roomIdStr, {
          type: "room-details-updated",
          roomId: roomIdStr,
          seq: Number(leaveDetail.seatSeq) || 0,
          serverNow: Date.now(),
          detail: buildLightRoomDetailForBroadcast(leaveDetail)
        });
      }
      broadcastRoomEvent(roomIdStr, { type: "peer-left", userId: targetUid });
      broadcastRoomParticipants(roomIdStr);
      cleanupRoomMusicOnUserExit(roomIdStr, targetUid);
      broadcastRoomCountsToAll();
    }
    res.json({ status: "ok", roomCounts: getOnlineRoomCounts() });
  });

  // Retrieves global state (polling entry point + optional active room presence heartbeat)
  app.get("/api/state", (req, res) => {
    const activeRoomIdQ = req.query.activeRoomId ? String(req.query.activeRoomId).trim() : '';
    const rawUserIdQ = req.query.userId ? String(req.query.userId).trim() : '';
    const resolvedQNum = rawUserIdQ && !isNaN(Number(rawUserIdQ)) ? resolveMigratedUserId(Number(rawUserIdQ)) : 0;
    const userIdQ = resolvedQNum > 0 ? String(resolvedQNum) : rawUserIdQ;
    const verifiedCaller = getVerifiedCaller(req);
    const callerIdStr = verifiedCaller?.id ? String(verifiedCaller.id) : '';
    if (activeRoomIdQ && userIdQ && userIdQ !== '0') {
      const regUser = findRegisteredUserById(userIdQ);
      const wasAbsent = touchHttpRoomPresence(activeRoomIdQ, {
        id: isNaN(Number(userIdQ)) ? userIdQ : Number(userIdQ),
        name: req.query.userName ? String(req.query.userName) : (regUser?.name || `عضو #${userIdQ}`),
        avatar: regUser?.avatar || '',
        level: regUser?.level || 1,
        country: regUser?.country || 'الوطن العربي 🌍'
      });
      if (wasAbsent) {
        broadcastRoomParticipants(activeRoomIdQ);
        broadcastRoomCountsToAll();
      }
    }

    const liveCounts = getOnlineRoomCounts();
    const activeRoomParticipants = activeRoomIdQ ? getRoomParticipants(activeRoomIdQ) : undefined;
    const needsCloudHydrate = !cloudHydratedOnce && roomsStore.length === 0 && momentsStore.length === 0;
    const nowMs = Date.now();

    // Build shared public snapshot ONCE per state version/window instead of 300x per user
    const deduped = getCachedDeduplicatedUsers();
    if (
      !sharedPublicStateCache ||
      sharedPublicStateCache.version !== sharedStateVersion ||
      sharedPublicStateCache.needsCloudHydrate !== needsCloudHydrate ||
      nowMs - sharedPublicStateCache.builtAt >= 1000
    ) {
      const ownerIdsWithPasscode = new Set<string>();
      const publicRooms = roomsStore.map((r: any) => {
        if (r && r.ownerId && r.passcode && String(r.passcode).trim() !== '') {
          ownerIdsWithPasscode.add(String(r.ownerId));
        }
        return sanitizeRoomForPublic(r);
      });
      const tailPayload = {
        roomDetails: roomDetailsStore,
        customButtons: customButtonsStore,
        customEmojis: sanitizeCustomEmojisServer(customEmojisStore),
        customEntrances: customEntrancesStore,
        theme: globalThemeStore,
        bannedUsers: bannedUsersStore,
        bannedDevices: bannedDevicesStore,
        lockedRoomIds: lockedRoomIdsStore,
        broadcastMessage: "",
        banners: bannersStore,
        migratedUserIds: migratedUserIdsStore,
        families: familiesStore,
        relationships: relationshipsStore,
        relationshipRequests: relationshipRequestsStore,
        needsCloudHydrate,
        isQuotaExceeded: false
      };
      const publicRoomsJson = JSON.stringify(publicRooms);
      const publicUsersJson = JSON.stringify(deduped.publicList);
      const tailJsonFragment = JSON.stringify(tailPayload).slice(1);
      const publicStateJson = `{"rooms":${publicRoomsJson},"registeredUsers":${publicUsersJson},${tailJsonFragment}`;
      const publicStateHash = computeStateHash(`public:${publicStateJson}`);
      sharedPublicStateCache = {
        version: sharedStateVersion,
        needsCloudHydrate,
        builtAt: nowMs,
        publicRoomsJson,
        publicUsersJson,
        tailJsonFragment,
        publicStateJson,
        publicStateHash,
        ownerIdsWithPasscode,
      };
    }

    const callerInfo = callerIdStr ? deduped.byIdMap.get(callerIdStr) : undefined;
    const callerRawUser = callerInfo?.raw?.user || verifiedCaller;
    const isAppOwner = Boolean(
      callerIdStr &&
      (Number(callerIdStr) === OWNER_USER_ID || callerRawUser?.role === 'owner')
    );
    const ownsPasscodeRoom = Boolean(
      callerIdStr && sharedPublicStateCache.ownerIdsWithPasscode.has(callerIdStr)
    );
    const hasPrivateUserFields = Boolean(
      callerInfo?.raw?.user &&
      (
        (Array.isArray(callerInfo.raw.user.blockedUserIds) && callerInfo.raw.user.blockedUserIds.length > 0) ||
        Boolean(callerInfo.raw.user.isInvisibleMode) ||
        (Array.isArray(callerInfo.raw.user.rechargeAgencyLogs) && callerInfo.raw.user.rechargeAgencyLogs.length > 0)
      )
    );

    let cachedState: { json: string; hash: string; builtAt: number };
    if (!isAppOwner && !ownsPasscodeRoom && !hasPrivateUserFields) {
      cachedState = {
        json: sharedPublicStateCache.publicStateJson,
        hash: sharedPublicStateCache.publicStateHash,
        builtAt: sharedPublicStateCache.builtAt,
      };
    } else {
      const stateCacheKey = `${callerIdStr}:${sharedStateVersion}:${needsCloudHydrate ? '1' : '0'}`;
      let perUserCached = apiStateResponseCache.get(stateCacheKey);
      if (!perUserCached || nowMs - perUserCached.builtAt >= 1000) {
        const roomsJson = (isAppOwner || ownsPasscodeRoom)
          ? JSON.stringify(roomsStore.map((r: any) => sanitizeRoomForPublic(r, callerIdStr)))
          : sharedPublicStateCache.publicRoomsJson;
        let usersJson = sharedPublicStateCache.publicUsersJson;
        if (isAppOwner) {
          usersJson = JSON.stringify(deduped.list.map((e) => sanitizePublicUserEntry(e, callerIdStr)));
        } else if (hasPrivateUserFields && callerInfo) {
          const patched = deduped.publicList.slice();
          patched[callerInfo.idx] = sanitizePublicUserEntry(callerInfo.raw, callerIdStr);
          usersJson = JSON.stringify(patched);
        }
        const customJson = `{"rooms":${roomsJson},"registeredUsers":${usersJson},${sharedPublicStateCache.tailJsonFragment}`;
        const customHash = computeStateHash(`${callerIdStr}:${customJson}`);
        perUserCached = { json: customJson, hash: customHash, builtAt: nowMs };
        if (apiStateResponseCache.size > 400) {
          apiStateResponseCache.clear();
        }
        apiStateResponseCache.set(stateCacheKey, perUserCached);
      }
      cachedState = perUserCached;
    }

    const stateHash = cachedState.hash;
    const sinceHashQ = req.query.sinceHash ? String(req.query.sinceHash).trim() : '';
    const ifNoneMatch = typeof req.headers['if-none-match'] === 'string' ? req.headers['if-none-match'].replace(/"/g, '').trim() : '';

    res.setHeader('ETag', `"${stateHash}"`);
    if (sinceHashQ && sinceHashQ === stateHash) {
      return res.json({
        unchanged: true,
        stateHash,
        roomCounts: liveCounts,
        ...(activeRoomParticipants ? { activeRoomParticipants } : {}),
        needsCloudHydrate,
        isQuotaExceeded: false,
      });
    }
    if (ifNoneMatch && ifNoneMatch === stateHash && !activeRoomIdQ) {
      return res.status(304).end();
    }

    // Splice dynamic delta fields onto the cached serialized object without re-serializing the full state
    const tail = `,"stateHash":${JSON.stringify(stateHash)},"roomCounts":${JSON.stringify(liveCounts)}${activeRoomParticipants ? `,"activeRoomParticipants":${JSON.stringify(activeRoomParticipants)}` : ''}}`;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.send(cachedState.json.slice(0, -1) + tail);
  });

  // Verify active Bearer or HttpOnly cookie session & mint refreshed in-memory token
  app.get("/api/auth/me", (req, res) => {
    const authInfo = getVerifiedAuth(req);
    if (!authInfo) {
      return res.status(401).json({ error: "الجلسة منتهية أو غير صالحة" });
    }
    const refreshedToken = issueAuthToken(authInfo.uid, authInfo.role || "user");
    setAuthCookie(req, res, refreshedToken);
    res.json({ status: "ok", token: refreshedToken, user: authInfo.user });
  });

  app.post("/api/auth/logout", (req, res) => {
    clearAuthCookie(req, res);
    res.json({ status: "ok" });
  });

  // Server-authoritative gate for opening the Owner / Staff dashboard
  app.get("/api/staff/panel-access", (req, res) => {
    const authInfo = getVerifiedAuth(req);
    if (!authInfo?.user) {
      return res.status(401).json({ allowed: false, role: "user", permissions: {} });
    }
    const role = getUserStaffRole(authInfo.user);
    const allowed = role === "owner" || role === "super_admin" || role === "admin";
    if (!allowed) {
      return res.status(403).json({ allowed: false, role: "user", permissions: {} });
    }
    const permissions = normalizeAdminPermissions(role, authInfo.user.adminPermissions || null);
    return res.json({
      allowed: true,
      userId: Number(authInfo.user.id),
      role,
      permissions,
    });
  });

  // One-time Owner password claim status (used only when OWNER_INITIAL_PASSWORD env var is unset and no hash exists)
  app.get("/api/auth/owner/claim-status", (_req, res) => {
    ensureSeedUsers();
    const ownerEntry = registeredUsersStore.find(
      (u: any) => u && (Number(u?.user?.id) === OWNER_USER_ID || u?.user?.role === 'owner')
    );
    const canClaim = !OWNER_ENV_PASSWORD && Boolean(ownerEntry) && !ownerEntry.passwordHash;
    res.json({ canClaim, email: OWNER_EMAIL_CONFIGURED });
  });

  app.post("/api/auth/owner/claim", ownerClaimRateLimiter, (req, res) => {
    ensureSeedUsers();
    if (OWNER_ENV_PASSWORD) {
      return res.status(403).json({ error: "تم ضبط كلمة مرور المالك عبر متغيرات البيئة" });
    }
    const ownerIdx = registeredUsersStore.findIndex(
      (u: any) => u && (Number(u?.user?.id) === OWNER_USER_ID || u?.user?.role === 'owner')
    );
    if (ownerIdx === -1) {
      return res.status(404).json({ error: "حساب المالك غير موجود" });
    }
    if (registeredUsersStore[ownerIdx].passwordHash) {
      return res.status(403).json({ error: "تم تعيين كلمة مرور المالك مسبقاً" });
    }
    const newPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    if (newPassword.length < 8) {
      return res.status(400).json({ error: "يجب أن تكون كلمة مرور المالك 8 أحرف على الأقل" });
    }
    registeredUsersStore[ownerIdx].passwordHash = hashPasswordServer(newPassword);
    registeredUsersStore[ownerIdx].updatedAt = Date.now();
    scheduleLocalBackup(500);
    const ownerUser = registeredUsersStore[ownerIdx].user;
    const token = issueAuthToken(ownerUser.id, ownerUser.role || 'owner');
    setAuthCookie(req, res, token);
    res.json({
      status: "ok",
      token,
      user: ownerUser,
      registeredUsers: getPublicRegisteredUsersList(registeredUsersStore, String(ownerUser.id)),
    });
  });

  // Server-backed Email/Phone Authentication + Social Login (no plaintext passwords exposed)
  app.post("/api/auth/login", loginIpRateLimiter, loginRateLimiter, (req, res) => {
    try {
      ensureSeedUsers();
      const rawId = String(req.body?.rawIdentifier || req.body?.identifier || req.body?.email || '').trim().toLowerCase();
      const normId = String(req.body?.identifier || req.body?.email || '').trim().toLowerCase();
      const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
      const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId.trim() : '';

      if ((!rawId && !normId) || !rawPassword) {
        return res.status(400).json({ error: "يرجى ملء جميع الحقول المطلوبة" });
      }

      const foundIdx = registeredUsersStore.findIndex((u: any) => {
        if (!u || !u.email) return false;
        const em = String(u.email).trim().toLowerCase();
        return em === normId || em === rawId;
      });

      if (foundIdx === -1) {
        return res.status(401).json({ error: "بيانات الدخول أو كلمة المرور غير صحيحة" });
      }

      const entry = registeredUsersStore[foundIdx];
      if (!verifyPasswordHashServer(rawPassword, entry.passwordHash)) {
        return res.status(401).json({ error: "بيانات الدخول أو كلمة المرور غير صحيحة" });
      }

      if (deviceId && (!entry.user?.deviceId || entry.user.deviceId === 'device-id')) {
        entry.user.deviceId = deviceId;
        entry.updatedAt = Date.now();
        registeredUsersStore[foundIdx] = normalizeUserEntry(entry);
        scheduleLocalBackup();
      }

      const authedUser = registeredUsersStore[foundIdx].user;
      const token = issueAuthToken(authedUser.id, authedUser.role || 'user');
      setAuthCookie(req, res, token);
      res.json({
        status: "ok",
        token,
        user: authedUser,
        registeredUsers: getPublicRegisteredUsersList(registeredUsersStore, String(authedUser.id)),
      });
    } catch (err) {
      console.error("[Auth Login Error]:", err);
      res.status(500).json({ error: "تعذر إتمام تسجيل الدخول" });
    }
  });

  let cachedEmailVerifyCheck: {
    configured: boolean;
    ok: boolean;
    mode: string;
    port?: number;
    errorCode?: string;
    checkedAt: number;
  } | null = null;

  app.get("/api/auth/email/status", async (_req, res) => {
    const cfg = getEmailDeliveryConfig();
    if (!cachedEmailVerifyCheck || Date.now() - cachedEmailVerifyCheck.checkedAt > 5 * 60 * 1000) {
      const check = await verifyEmailDeliveryConnection();
      cachedEmailVerifyCheck = { ...check, checkedAt: Date.now() };
    }
    res.json({
      configured: isEmailDeliveryConfigured(),
      provider: cfg.mode,
      smtpVerified: cachedEmailVerifyCheck.ok,
      ...(cachedEmailVerifyCheck.port ? { port: cachedEmailVerifyCheck.port } : {}),
      ...(cachedEmailVerifyCheck.errorCode && !cachedEmailVerifyCheck.ok
        ? { errorCode: cachedEmailVerifyCheck.errorCode }
        : {}),
    });
  });

  app.post("/api/auth/email/send-code", otpSendRateLimiter, async (req, res) => {
    try {
      ensureSeedUsers();
      const email = normalizeEmailAddress(req.body?.email || req.body?.identifier);
      const rawPurpose = String(req.body?.purpose || "signup").trim().toLowerCase();
      if (rawPurpose !== "signup" && rawPurpose !== "login") {
        return res.status(400).json({ error: "نوع التحقق غير صالح" });
      }
      const purpose: EmailOtpPurpose = rawPurpose;

      const syntaxCheck = isSyntacticallyValidRealEmail(email);
      if (!syntaxCheck.valid) {
        return res.status(400).json({ error: syntaxCheck.reason || "يرجى إدخال بريد إلكتروني حقيقي وصالح" });
      }

      if (email === "owner@arabvoice.com") {
        return res.status(400).json({
          error: "حساب المالك يستخدم تسجيل الدخول بكلمة المرور فقط",
        });
      }

      const existingEntry = registeredUsersStore.find(
        (u: any) => u && u.email && String(u.email).trim().toLowerCase() === email
      );

      if (purpose === "signup" && existingEntry) {
        return res.status(409).json({
          error: "هذا البريد الإلكتروني مسجل بالفعل، يمكنك تسجيل الدخول مباشرة",
        });
      }

      if (purpose === "login" && !existingEntry) {
        return res.status(404).json({
          error: "هذا البريد الإلكتروني غير مسجل لدينا، يرجى اختيار حساب جديد أولاً",
        });
      }

      const result = await issueAndSendEmailOtp({
        email,
        purpose,
        clientIp: req.ip || "",
      });

      if ("error" in result) {
        return res.status(result.status).json({
          error: result.error,
          ...(result.code ? { code: result.code } : {}),
          ...(result.retryAfterSeconds ? { retryAfterSeconds: result.retryAfterSeconds } : {}),
        });
      }

      res.json({
        status: "ok",
        cooldownSeconds: result.cooldownSeconds,
        expiresInSeconds: result.expiresInSeconds,
      });
    } catch (err) {
      console.error("[Auth Email Send Code Error]:", err);
      res.status(500).json({ error: "تعذر إرسال رمز التحقق الآن" });
    }
  });

  app.post("/api/auth/email/verify-login", otpVerifyRateLimiter, (req, res) => {
    try {
      ensureSeedUsers();
      const email = normalizeEmailAddress(req.body?.email || req.body?.identifier);
      const code = typeof req.body?.code === "string" ? req.body.code : "";
      const deviceId = typeof req.body?.deviceId === "string" ? req.body.deviceId.trim() : "";

      const syntaxCheck = isSyntacticallyValidRealEmail(email);
      if (!syntaxCheck.valid) {
        return res.status(400).json({ error: syntaxCheck.reason || "يرجى إدخال بريد إلكتروني حقيقي وصالح" });
      }
      if (email === "owner@arabvoice.com") {
        return res.status(403).json({ error: "حساب المالك يستخدم تسجيل الدخول بكلمة المرور فقط" });
      }

      const foundIdx = registeredUsersStore.findIndex(
        (u: any) => u && u.email && String(u.email).trim().toLowerCase() === email
      );
      if (foundIdx === -1) {
        return res.status(404).json({ error: "هذا البريد الإلكتروني غير مسجل لدينا" });
      }

      const verifyResult = verifyAndConsumeEmailOtp({
        email,
        purpose: "login",
        code,
      });
      if ("error" in verifyResult) {
        return res.status(verifyResult.status).json({ error: verifyResult.error });
      }

      const entry = registeredUsersStore[foundIdx];
      const now = Date.now();
      entry.emailVerified = true;
      if (entry.user) {
        entry.user.emailVerified = true;
        if (deviceId && (!entry.user.deviceId || entry.user.deviceId === "device-id")) {
          entry.user.deviceId = deviceId;
        }
        entry.user.updatedAt = now;
      }
      entry.updatedAt = now;
      registeredUsersStore[foundIdx] = normalizeUserEntry(entry);
      saveLocalBackup();

      const authedUser = registeredUsersStore[foundIdx].user;
      const token = issueAuthToken(authedUser.id, authedUser.role || 'user');
      setAuthCookie(req, res, token);
      res.json({
        status: "ok",
        token,
        user: authedUser,
        registeredUsers: getPublicRegisteredUsersList(registeredUsersStore, String(authedUser.id)),
      });
    } catch (err) {
      console.error("[Auth Email Verify Login Error]:", err);
      res.status(500).json({ error: "تعذر إتمام تسجيل الدخول بالرمز" });
    }
  });

  app.post("/api/auth/signup", signupRateLimiter, (req, res) => {
    try {
      ensureSeedUsers();
      const email = normalizeEmailAddress(req.body?.email || req.body?.identifier);
      const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
      const verificationCode = typeof req.body?.code === 'string' ? req.body.code : '';
      const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId.trim() : 'device-id';

      const syntaxCheck = isSyntacticallyValidRealEmail(email);
      if (!syntaxCheck.valid) {
        return res.status(400).json({ error: syntaxCheck.reason || "يرجى إدخال بريد إلكتروني حقيقي وصالح" });
      }
      if (!rawPassword || rawPassword.length < 6) {
        return res.status(400).json({ error: "يجب أن تكون كلمة المرور ٦ أحرف على الأقل" });
      }

      const exists = registeredUsersStore.some(
        (u: any) => u && u.email && String(u.email).trim().toLowerCase() === email
      );
      if (exists) {
        return res.status(409).json({
          error: "هذا البريد الإلكتروني مسجل بالفعل",
        });
      }

      const verifyResult = verifyAndConsumeEmailOtp({
        email,
        purpose: "signup",
        code: verificationCode,
      });
      if ("error" in verifyResult) {
        return res.status(verifyResult.status).json({ error: verifyResult.error });
      }

      let newUserId = Math.floor(10000 + Math.random() * 90000);
      let idAttempts = 0;
      while (
        (registeredUsersStore.some((u: any) => u?.user && Number(u.user.id) === newUserId) ||
          analyzeSpecialId(newUserId).isSpecial) &&
        idAttempts < 400
      ) {
        newUserId = Math.floor(10000 + Math.random() * 90000);
        idAttempts++;
      }

      const now = Date.now();
      const newEntry = normalizeUserEntry({
        email,
        emailVerified: true,
        passwordHash: hashPasswordServer(rawPassword),
        updatedAt: now,
        user: {
          id: newUserId,
          name: 'مستخدم جديد',
          avatar: '',
          level: 1,
          gifts: 0,
          followers: 0,
          email,
          emailVerified: true,
          hasCompletedProfile: false,
          deviceId,
          updatedAt: now,
        },
      });

      if (!newEntry) {
        return res.status(500).json({ error: "تعذر إنشاء الحساب" });
      }

      registeredUsersStore.push(newEntry);
      saveLocalBackup();

      const token = issueAuthToken(newEntry.user.id, newEntry.user.role || 'user');
      setAuthCookie(req, res, token);
      res.json({
        status: "ok",
        token,
        user: newEntry.user,
        registeredUsers: getPublicRegisteredUsersList(registeredUsersStore, String(newEntry.user.id)),
      });
    } catch (err) {
      console.error("[Auth Signup Error]:", err);
      res.status(500).json({ error: "تعذر إنشاء الحساب" });
    }
  });

  interface VerifiedGoogleAccountOutcome {
    ok: boolean;
    status: number;
    error?: string;
    user?: any;
    registeredUsers?: any[];
    decoded?: any;
  }

  async function resolveOrCreateVerifiedGoogleUser(
    idToken: string,
    deviceId: string
  ): Promise<VerifiedGoogleAccountOutcome> {
    ensureSeedUsers();
    if (!idToken) {
      return { ok: false, status: 401, error: "رمز التحقق من Google مفقود، يرجى تسجيل الدخول عبر Google" };
    }
    if (!firebaseProjectId) {
      return { ok: false, status: 503, error: "خدمة التحقق من حساب Google غير مهيأة حالياً" };
    }

    let decoded: any;
    try {
      decoded = await verifyFirebaseIdTokenServer(idToken);
    } catch {
      return { ok: false, status: 401, error: "انتهت صلاحية جلسة Google أو أن الرمز غير صالح" };
    }

    const uid = typeof decoded?.uid === 'string' ? decoded.uid.trim() : '';
    const email = typeof decoded?.email === 'string' ? decoded.email.trim().toLowerCase() : '';
    const emailVerified = decoded?.email_verified === true;
    const verifiedName =
      (typeof decoded?.name === 'string' && decoded.name.trim())
        ? decoded.name.trim().slice(0, 48)
        : (email ? email.split('@')[0].slice(0, 48) : 'مستخدم جديد');
    const verifiedPicture = getSafeHttpUrlServer(decoded?.picture) || '';

    if (!uid || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false, status: 401, error: "تعذر قراءة بيانات البريد الإلكتروني من حساب Google" };
    }
    if (!emailVerified) {
      return { ok: false, status: 403, error: "يجب أن يكون بريد Google موثقاً للمتابعة" };
    }
    if (email === 'owner@arabvoice.com') {
      return { ok: false, status: 403, error: "حساب المالك محمي بكلمة مرور ولا يدعم الدخول عبر Google" };
    }

    const existingIdx = registeredUsersStore.findIndex((u: any) => {
      if (!u) return false;
      const matchUid = typeof u.firebaseUid === 'string' && u.firebaseUid === uid;
      const matchEmail = u.email && String(u.email).trim().toLowerCase() === email;
      return matchUid || matchEmail;
    });

    if (existingIdx !== -1) {
      const existing = registeredUsersStore[existingIdx];
      if (
        Number(existing?.user?.id) === 52464 ||
        existing?.user?.role === 'owner'
      ) {
        return {
          ok: false,
          status: 403,
          error: "هذا الحساب محمي بكلمة مرور، يرجى تسجيل الدخول بالبريد وكلمة المرور",
        };
      }

      const now = Date.now();
      existing.firebaseUid = uid;
      existing.authProvider = 'google';
      existing.isSocialAccount = true;
      existing.updatedAt = now;
      if (deviceId && (!existing.user?.deviceId || existing.user.deviceId === 'device-id')) {
        existing.user.deviceId = deviceId;
      }
      if ((!existing.user?.avatar || existing.user.avatar === '') && verifiedPicture) {
        existing.user.avatar = verifiedPicture;
      }
      if ((!existing.user?.name || existing.user.name === 'مستخدم جديد') && verifiedName) {
        existing.user.name = verifiedName;
      }
      registeredUsersStore[existingIdx] = normalizeUserEntry(existing);
      saveLocalBackup();

      return {
        ok: true,
        status: 200,
        user: registeredUsersStore[existingIdx].user,
        registeredUsers: getPublicRegisteredUsersList(registeredUsersStore),
        decoded,
      };
    }

    let newUserId = Math.floor(10000 + Math.random() * 90000);
    let googleIdAttempts = 0;
    while (
      (registeredUsersStore.some((u: any) => u?.user && Number(u.user.id) === newUserId) ||
        analyzeSpecialId(newUserId).isSpecial) &&
      googleIdAttempts < 400
    ) {
      newUserId = Math.floor(10000 + Math.random() * 90000);
      googleIdAttempts++;
    }

    const now = Date.now();
    const newEntry = normalizeUserEntry({
      email,
      passwordHash: hashPasswordServer(crypto.randomBytes(24).toString('hex')),
      isSocialAccount: true,
      firebaseUid: uid,
      authProvider: 'google',
      updatedAt: now,
      user: {
        id: newUserId,
        name: verifiedName,
        avatar: verifiedPicture,
        level: 1,
        gifts: 0,
        followers: 0,
        email,
        hasCompletedProfile: false,
        deviceId,
        updatedAt: now,
      },
    });

    if (!newEntry) {
      return { ok: false, status: 500, error: "تعذر إنشاء حساب Google" };
    }

    registeredUsersStore.push(newEntry);
    saveLocalBackup();

    return {
      ok: true,
      status: 200,
      user: newEntry.user,
      registeredUsers: getPublicRegisteredUsersList(registeredUsersStore),
      decoded,
    };
  }

  async function handleVerifiedGoogleAuth(req: express.Request, res: express.Response) {
    try {
      const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
      const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId.trim() : 'device-id';
      const outcome = await resolveOrCreateVerifiedGoogleUser(idToken, deviceId);
      if (!outcome.ok) {
        return res.status(outcome.status).json({ error: outcome.error });
      }
      const token = issueAuthToken(outcome.user.id, outcome.user.role || 'user');
      setAuthCookie(req, res, token);
      return res.json({
        status: "ok",
        token,
        user: outcome.user,
        registeredUsers: outcome.registeredUsers,
      });
    } catch (err) {
      console.error("[Auth Google Error]:", err);
      res.status(500).json({ error: "تعذر إتمام تسجيل الدخول عبر Google" });
    }
  }

  app.post("/api/auth/google", handleVerifiedGoogleAuth);
  app.post("/api/auth/social", handleVerifiedGoogleAuth);

  // Mobile Capacitor APK -> System Browser / Chrome Google Sign-In Handoff
  // Uses single-use CSPRNG state + separate pollToken + SHA-256 timingSafeEqual code verification.
  type MobileGoogleSession = {
    state: string;
    pollTokenHash: Buffer;
    deviceId: string;
    status: 'pending' | 'ready';
    expiresAt: number;
    codeHash?: Buffer;
    firebaseIdToken?: string;
    googleIdToken?: string;
  };
  const MOBILE_GOOGLE_MAX_SESSIONS = 400;
  const MOBILE_GOOGLE_TTL_MS = 5 * 60 * 1000;
  const mobileGoogleSessions = new Map<string, MobileGoogleSession>();

  const sha256Buf = (value: string) => crypto.createHash('sha256').update(value, 'utf8').digest();
  const safeBufEqual = (a?: Buffer, b?: Buffer) =>
    Boolean(a && b && a.length === b.length && crypto.timingSafeEqual(a, b));
  const pruneMobileGoogleSessions = () => {
    const now = Date.now();
    for (const [key, entry] of mobileGoogleSessions.entries()) {
      if (entry.expiresAt <= now) {
        mobileGoogleSessions.delete(key);
      }
    }
    while (mobileGoogleSessions.size > MOBILE_GOOGLE_MAX_SESSIONS) {
      const oldestKey = mobileGoogleSessions.keys().next().value;
      if (!oldestKey) break;
      mobileGoogleSessions.delete(oldestKey);
    }
  };

  app.post("/api/auth/mobile-google/init", (req, res) => {
    pruneMobileGoogleSessions();
    const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId.trim().slice(0, 128) : 'device-id';
    const state = crypto.randomBytes(24).toString('base64url');
    const pollToken = crypto.randomBytes(24).toString('base64url');
    mobileGoogleSessions.set(state, {
      state,
      pollTokenHash: sha256Buf(pollToken),
      deviceId,
      status: 'pending',
      expiresAt: Date.now() + MOBILE_GOOGLE_TTL_MS,
    });
    res.json({
      status: "ok",
      state,
      pollToken,
      path: `/?mobileGoogleAuth=1&state=${encodeURIComponent(state)}`,
    });
  });

  app.post("/api/auth/mobile-google/complete", async (req, res) => {
    try {
      pruneMobileGoogleSessions();
      const state = typeof req.body?.state === 'string' ? req.body.state.trim() : '';
      const firebaseIdToken = typeof req.body?.firebaseIdToken === 'string' ? req.body.firebaseIdToken.trim() : '';
      const googleIdToken = typeof req.body?.googleIdToken === 'string' ? req.body.googleIdToken.trim() : '';
      if (!state || !firebaseIdToken) {
        return res.status(400).json({ error: "بيانات تسجيل الدخول غير مكتملة" });
      }
      if (firebaseIdToken.length > 16000 || googleIdToken.length > 16000) {
        return res.status(400).json({ error: "حجم رمز التحقق غير صالح" });
      }
      const session = mobileGoogleSessions.get(state);
      if (!session || session.expiresAt <= Date.now()) {
        return res.status(410).json({ error: "انتهت صلاحية جلسة تسجيل الدخول، أعد المحاولة من التطبيق" });
      }
      if (session.status !== 'pending') {
        return res.status(409).json({ error: "تم استخدام جلسة تسجيل الدخول مسبقاً" });
      }
      if (!firebaseProjectId) {
        return res.status(503).json({ error: "خدمة التحقق من حساب Google غير مهيأة حالياً" });
      }
      try {
        const decoded = await verifyFirebaseIdTokenServer(firebaseIdToken);
        if (!decoded?.uid || !decoded?.email || decoded?.email_verified !== true) {
          return res.status(401).json({ error: "يجب استخدام حساب Google ببريد إلكتروني موثق" });
        }
        if (String(decoded.email).trim().toLowerCase() === 'owner@arabvoice.com') {
          return res.status(403).json({ error: "حساب المالك محمي بكلمة مرور ولا يدعم الدخول عبر Google" });
        }
      } catch {
        return res.status(401).json({ error: "انتهت صلاحية رمز Google، يرجى المحاولة مجدداً" });
      }

      const code = crypto.randomBytes(24).toString('base64url');
      session.status = 'ready';
      session.codeHash = sha256Buf(code);
      session.firebaseIdToken = firebaseIdToken;
      session.googleIdToken = googleIdToken || undefined;
      session.expiresAt = Date.now() + 2 * 60 * 1000;

      const deepLink = `lionchat://auth?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`;
      return res.json({ status: "ok", code, deepLink });
    } catch (err) {
      console.error("[Mobile Google Complete Error]:", err);
      return res.status(500).json({ error: "تعذر إتمام الربط مع التطبيق" });
    }
  });

  app.get("/api/auth/mobile-google/status", (req, res) => {
    pruneMobileGoogleSessions();
    const state = typeof req.query?.state === 'string' ? req.query.state.trim() : '';
    const pollToken = typeof req.query?.pollToken === 'string' ? req.query.pollToken.trim() : '';
    if (!state || !pollToken) {
      return res.status(400).json({ status: 'expired' });
    }
    const session = mobileGoogleSessions.get(state);
    if (!session || session.expiresAt <= Date.now()) {
      return res.json({ status: 'expired' });
    }
    if (!safeBufEqual(session.pollTokenHash, sha256Buf(pollToken))) {
      return res.status(403).json({ status: 'expired' });
    }
    return res.json({ status: session.status });
  });

  app.post("/api/auth/mobile-google/exchange", async (req, res) => {
    try {
      pruneMobileGoogleSessions();
      const state = typeof req.body?.state === 'string' ? req.body.state.trim() : '';
      const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
      const pollToken = typeof req.body?.pollToken === 'string' ? req.body.pollToken.trim() : '';
      const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId.trim() : 'device-id';

      const session = state ? mobileGoogleSessions.get(state) : undefined;
      if (!session || session.expiresAt <= Date.now() || session.status !== 'ready' || !session.firebaseIdToken) {
        return res.status(410).json({ error: "انتهت صلاحية جلسة تسجيل الدخول عبر Google، يرجى المحاولة مرة أخرى" });
      }

      const codeValid = Boolean(code && safeBufEqual(session.codeHash, sha256Buf(code)));
      const pollValid = Boolean(pollToken && safeBufEqual(session.pollTokenHash, sha256Buf(pollToken)));
      if (!codeValid && !pollValid) {
        return res.status(403).json({ error: "تعذر التحقق من جلسة تسجيل الدخول" });
      }

      // Single-use: consume immediately before token verification
      mobileGoogleSessions.delete(state);

      const outcome = await resolveOrCreateVerifiedGoogleUser(
        session.firebaseIdToken,
        deviceId || session.deviceId || 'device-id'
      );
      if (!outcome.ok) {
        return res.status(outcome.status).json({ error: outcome.error });
      }

      const token = issueAuthToken(outcome.user.id, outcome.user.role || 'user');
      setAuthCookie(req, res, token);
      return res.json({
        status: "ok",
        token,
        user: outcome.user,
        registeredUsers: outcome.registeredUsers,
        googleIdToken: session.googleIdToken || '',
      });
    } catch (err) {
      console.error("[Mobile Google Exchange Error]:", err);
      return res.status(500).json({ error: "تعذر إتمام تسجيل الدخول عبر Google" });
    }
  });

  // Update global theme on database (Owner or Staff with canManageMedia)
  app.post("/api/theme", async (req, res) => {
    if (!verifyCallerPermission(req, 'canManageMedia')) {
      return res.status(403).json({ error: "صلاحية المالك أو المشرف المخوّل مطلوبة لتغيير المظهر العام" });
    }
    const { theme } = req.body;
    if (typeof theme === 'string') {
      globalThemeStore = theme;
      serverConfigMutated = true;
      saveLocalBackup();
    }
    res.json({ status: "ok", theme: globalThemeStore });
  });

  // Update custom buttons on database (Owner or Staff with canManageMedia)
  app.post("/api/buttons", async (req, res) => {
    if (!verifyCallerPermission(req, 'canManageMedia')) {
      return res.status(403).json({ error: "صلاحية المالك أو المشرف المخوّل مطلوبة لتعديل الأزرار" });
    }
    const { buttons } = req.body;
    if (Array.isArray(buttons)) {
      customButtonsStore = buttons.map((b: any) => {
        const safeActionUrl = getSafeHttpUrlServer(b?.actionUrl);
        const safeImg =
          typeof b?.image === 'string' && b.image.length > 900000
            ? 'https://images.unsplash.com/photo-1611195974226-a6a9be9dd763?q=80&w=150&h=150&auto=format&fit=crop'
            : b?.image;
        return {
          ...b,
          image: safeImg,
          ...(safeActionUrl ? { actionUrl: safeActionUrl } : { actionUrl: undefined }),
        };
      });
      serverConfigMutated = true;
      saveLocalBackup();
    }
    res.json({ status: "ok", customButtons: customButtonsStore });
  });

  // Update custom emojis list on database (Owner or Staff with canManageMedia)
  app.post("/api/emojis", async (req, res) => {
    if (!verifyCallerPermission(req, 'canManageMedia')) {
      return res.status(403).json({ error: "صلاحية المالك أو المشرف المخوّل مطلوبة لتعديل الايموجيات" });
    }
    const { emojis } = req.body;
    if (Array.isArray(emojis)) {
      customEmojisStore = sanitizeCustomEmojisServer(emojis);
      serverConfigMutated = true;
      saveLocalBackup();
    }
    res.json({ status: "ok", customEmojis: customEmojisStore });
  });

  // Update banners array on database (Owner or Staff with canManageMedia)
  app.post("/api/banners", async (req, res) => {
    if (!verifyCallerPermission(req, 'canManageMedia')) {
      return res.status(403).json({ error: "صلاحية المالك أو المشرف المخوّل مطلوبة لتعديل البنرات" });
    }
    const { banners } = req.body;
    if (Array.isArray(banners)) {
      bannersStore = sanitizeBanners(banners);
      serverConfigMutated = true;
      saveLocalBackup();
      void syncBannersToCloudSql(bannersStore);
    }
    res.json({ status: "ok", banners: bannersStore });
  });

  // Hydrate freshly-started server memory from Firestore cloud snapshot (authorized Owner/Staff only)
  app.post("/api/cloud-hydrate", async (req, res) => {
    try {
      const isTrustedCaller = verifyCallerPermission(req, 'canManageMedia');
      if (!isTrustedCaller) {
        return res.status(403).json({ error: "صلاحية المالك أو المشرف المخوّل مطلوبة" });
      }
      cloudHydratedOnce = true;
      const body = req.body || {};
      let changed = false;

      if (
        typeof body.theme === 'string' &&
        body.theme.trim() &&
        (!serverConfigMutated || isTrustedCaller) &&
        globalThemeStore === 'standard'
      ) {
        globalThemeStore = body.theme.trim().slice(0, 40);
        changed = true;
      }

      if (Array.isArray(body.banners) && body.banners.length > 0 && (bannersStore.length === 0 || isTrustedCaller)) {
        const sanitized = sanitizeBanners(body.banners);
        if (sanitized.length > 0) {
          bannersStore = sanitized;
          changed = true;
        }
      }

      if (Array.isArray(body.customButtons) && body.customButtons.length > 0 && (!serverConfigMutated || isTrustedCaller)) {
        const existingIds = new Set(customButtonsStore.map((b: any) => String(b?.id || '')));
        const toMerge = body.customButtons.filter((b: any) => b && b.id && !existingIds.has(String(b.id)));
        if (toMerge.length > 0) {
          customButtonsStore = [...toMerge, ...customButtonsStore];
          changed = true;
        }
      }

      if (Array.isArray(body.customEmojis) && body.customEmojis.length > 0) {
        const existingIds = new Set(customEmojisStore.map((e: any) => String(e?.id || '')));
        const toMerge = sanitizeCustomEmojisServer(
          body.customEmojis.filter((e: any) => e && e.id && !existingIds.has(String(e.id)) && !isLegacyDefaultEmojiId(e.id, e.category))
        );
        if (toMerge.length > 0) {
          customEmojisStore = [...toMerge, ...customEmojisStore];
          changed = true;
        }
      }

      if (Array.isArray(body.customEntrances) && body.customEntrances.length > 0 && (customEntrancesStore.length === 0 || isTrustedCaller)) {
        const existingIds = new Set(customEntrancesStore.map((e: any) => String(e?.id || '')));
        const toMerge = body.customEntrances.filter((e: any) => e && e.id && e.name && e.videoUrl && !existingIds.has(String(e.id)));
        if (toMerge.length > 0) {
          customEntrancesStore = [...toMerge, ...customEntrancesStore];
          changed = true;
        }
      }

      if (Array.isArray(body.rooms) && body.rooms.length > 0) {
        const existingRoomIds = new Set(roomsStore.map((r: any) => String(r?.id)));
        for (const r of body.rooms) {
          if (!r || !r.id || !r.name || !r.image) continue;
          const rid = Number(r.id);
          if (!Number.isFinite(rid) || rid <= 0 || existingRoomIds.has(String(rid))) continue;
          const normalizedRoom = {
            id: rid,
            name: String(r.name).trim().slice(0, 80),
            description: String(r.description || 'أهلاً بكم').trim().slice(0, 300),
            mode: String(r.mode || 'دردشة الأصدقاء').trim().slice(0, 40),
            image: String(r.image),
            background: String(r.background || '/assets/aistudio/image_d579b94b.webp'),
            ownerId: Number(r.ownerId || 1),
            ...(r.maxSeats ? { maxSeats: Number(r.maxSeats) } : {}),
            ...(r.country ? { country: String(r.country) } : {}),
            ...(r.levelBadge ? { levelBadge: Number(r.levelBadge) } : {}),
            ...(Array.isArray(r.adminIds) ? { adminIds: Array.from(new Set(r.adminIds.map(Number).filter((n: number) => Number.isFinite(n) && n > 0))) } : {}),
            ...(typeof r.isLocked === 'boolean' ? { isLocked: r.isLocked } : {}),
            ...(r.lockReason ? { lockReason: String(r.lockReason) } : {}),
            ...(typeof r.freeMicMode === 'boolean' ? { freeMicMode: r.freeMicMode } : {}),
            updatedAt: Number(r.updatedAt || Date.now()),
          };
          roomsStore.push(normalizedRoom);
          existingRoomIds.add(String(rid));
          ensureRoomDetail(rid, normalizedRoom);
          changed = true;
        }
      }

      if (Array.isArray(body.moments) && body.moments.length > 0) {
        const existingMomentIds = new Set(momentsStore.map((m: any) => String(m?.id || '')));
        let momentAdded = false;
        for (const m of body.moments) {
          if (!m || !m.id || existingMomentIds.has(String(m.id))) continue;
          momentsStore.push(m);
          existingMomentIds.add(String(m.id));
          momentAdded = true;
        }
        if (momentAdded) {
          momentsStore.sort((a: any, b: any) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
          if (momentsStore.length > 200) momentsStore = momentsStore.slice(0, 200);
          changed = true;
        }
      }

      if (changed) {
        saveLocalBackup();
      }
      res.json({
        status: "ok",
        hydrated: changed,
        roomsCount: roomsStore.length,
        bannersCount: bannersStore.length,
        momentsCount: momentsStore.length,
      });
    } catch (err) {
      console.error("[Cloud Hydrate Error]:", err);
      res.status(500).json({ error: "تعذر مزامنة البيانات السحابية" });
    }
  });

  // Broadcast live ephemeral Royal announcement (Owner or Staff with canBroadcast)
  app.post("/api/broadcast", async (req, res) => {
    if (!verifyCallerPermission(req, 'canBroadcast')) {
      return res.status(403).json({ error: "صلاحية المالك أو المشرف المخوّل مطلوبة لإرسال البث العام" });
    }
    const rawMsg = typeof req.body?.broadcastMessage === 'string' ? req.body.broadcastMessage.trim() : '';
    globalBroadcastStore = "";
    const broadcastId = rawMsg ? `bc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` : '';
    const wsPayload = JSON.stringify({
      type: "global-broadcast",
      broadcastId,
      broadcastMessage: rawMsg,
      sentAt: Date.now()
    });
    wss.clients.forEach((client: any) => {
      if (client.readyState === 1) {
        client.send(wsPayload);
      }
    });
    res.json({ status: "ok", broadcastId, broadcastMessage: rawMsg });
  });

  function broadcastBansUpdated() {
    const payload = JSON.stringify({
      type: "bans-updated",
      bannedUsers: bannedUsersStore,
      bannedDevices: bannedDevicesStore,
    });
    wss.clients.forEach((client: any) => {
      if (client.readyState === 1) {
        client.send(payload);
      }
    });
  }

  // Synchronize banned accounts on database (Owner or Staff with canBanUsers)
  app.post("/api/banned-users", async (req, res) => {
    if (!verifyCallerPermission(req, 'canBanUsers')) {
      return res.status(403).json({ error: "صلاحية المالك أو المشرف المخوّل مطلوبة لإدارة الحظر" });
    }
    const callerUser = getCallerUser(req);
    const { bannedUsers } = req.body;
    if (Array.isArray(bannedUsers)) {
      const cleaned = Array.from(
        new Set(
          bannedUsers
            .map((v: any) => String(v ?? '').trim())
            .filter((val) => {
              if (!val) return false;
              if (val === String(OWNER_USER_ID) || val.toLowerCase() === 'owner@arabvoice.com') return false;
              const matchedEntry = registeredUsersStore.find(
                (u: any) =>
                  u &&
                  u.user &&
                  (String(u.user.id) === val || (u.email && u.email.toLowerCase() === val.toLowerCase()))
              );
              if (matchedEntry && callerUser && !canCallerActOnTarget(callerUser, matchedEntry.user)) {
                return false;
              }
              return true;
            })
        )
      );
      bannedUsersStore = cleaned;
      saveLocalBackup();
      broadcastBansUpdated();
    }
    res.json({ status: "ok", bannedUsers: bannedUsersStore });
  });

  // Synchronize banned devices on database (Owner or Staff with canBanDevices)
  app.post("/api/banned-devices", async (req, res) => {
    if (!verifyCallerPermission(req, 'canBanDevices')) {
      return res.status(403).json({ error: "صلاحية المالك أو المشرف المخوّل مطلوبة لإدارة حظر الأجهزة" });
    }
    const callerUser = getCallerUser(req);
    const { bannedDevices } = req.body;
    if (Array.isArray(bannedDevices)) {
      const cleaned = Array.from(
        new Set(
          bannedDevices
            .map((v: any) => String(v ?? '').trim())
            .filter((devId) => {
              if (!devId || devId === 'owner-device-id') return false;
              const matchedEntry = registeredUsersStore.find(
                (u: any) => u && u.user && u.user.deviceId === devId
              );
              if (matchedEntry && callerUser && !canCallerActOnTarget(callerUser, matchedEntry.user)) {
                return false;
              }
              return true;
            })
        )
      );
      bannedDevicesStore = cleaned;
      saveLocalBackup();
      broadcastBansUpdated();
    }
    res.json({ status: "ok", bannedDevices: bannedDevicesStore });
  });

  // Synchronize locked room IDs on database (Owner or Staff with canManageRooms)
  app.post("/api/locked-room-ids", async (req, res) => {
    if (!verifyCallerPermission(req, 'canManageRooms')) {
      return res.status(403).json({ error: "صلاحية المالك أو المشرف المخوّل مطلوبة لقفل الغرف إدارياً" });
    }
    const { lockedRoomIds } = req.body;
    if (Array.isArray(lockedRoomIds)) {
      lockedRoomIdsStore = lockedRoomIds;
      saveLocalBackup();
    }
    res.json({ status: "ok", lockedRoomIds: lockedRoomIdsStore });
  });

  // Synchronize registered profiles on database (authenticated self or Owner only; balances, roles & store ownership stay server-authoritative)
  app.post("/api/registered-users", async (req, res) => {
    const { registeredUsers } = req.body;
    const verifiedCaller = getVerifiedCaller(req);
    if (!verifiedCaller) {
      return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    }
    const callerActorId = String(verifiedCaller.id).trim();
    const isOwnerCaller = verifyOwnerCaller(req);

    if (Array.isArray(registeredUsers)) {
      for (const raw of registeredUsers) {
        if (!raw || !raw.user || !Number(raw.user.id) || Number(raw.user.id) <= 0) continue;
        if (isPurgedLegacyUserEntry(raw)) continue;
        if (String(raw.user.name || '').includes('سمو الأمير')) continue;
        const entry = normalizeUserEntry(raw);
        if (!entry || !entry.user || !Number(entry.user.id) || Number(entry.user.id) <= 0) continue;

        const targetIdNum = Number(entry.user.id);
        const targetId = String(targetIdNum);
        // Only the user themselves or the verified Owner can sync a profile entry
        if (!isOwnerCaller && callerActorId !== targetId) {
          continue;
        }
        const migratedTarget = resolveMigratedUserId(targetIdNum);
        if (migratedTarget !== targetIdNum || deletedUserIdsStore.includes(targetIdNum)) {
          continue;
        }
        const entryFbUid = typeof entry?.firebaseUid === 'string' && entry.firebaseUid.trim() ? entry.firebaseUid.trim() : '';
        const idx = registeredUsersStore.findIndex(
          (u: any) =>
            u &&
            u.user &&
            (String(u.user.id) === targetId ||
              (entryFbUid && u.firebaseUid && String(u.firebaseUid).trim() === entryFbUid) ||
              (u.email && entry.email && u.email.toLowerCase() === entry.email.toLowerCase() && (u.email.toLowerCase() === 'owner@arabvoice.com' || !u.email.toLowerCase().endsWith('@arabvoice.com'))))
        );

        if (idx === -1) {
          // Never allow creating an Owner account or privileged role via profile sync
          if (targetIdNum === OWNER_USER_ID || entry.user.role === 'owner') {
            continue;
          }
          entry.user.role = 'user';
          entry.user.adminPermissions = {};
          entry.user.staffBadgeId = null;
          entry.user.ownedStaffBadgeIds = [];
          entry.user.ownedStaffFrameIds = [];
          entry.user.ownedFrameIds = [];
          entry.user.ownedEntranceIds = [];
          entry.user.ownedBubbleIds = [];
          entry.user.ownedBackgroundIds = [];
          entry.user.equippedFrameId = null;
          entry.user.equippedEntranceId = null;
          entry.user.equippedBubbleId = null;
          entry.user.equippedBackgroundId = null;
          entry.user.ownedVipLevels = [];
          entry.user.vipLevel = 0;
          entry.user.vipExpiresAt = null;
          entry.user.gifts = 0;
          entry.user.coins = 0;
          entry.user.diamonds = 0;
          entry.user.fishingCoins = 0;
          entry.user.fruitCoins = 0;
          entry.user.isRechargeAgent = false;
          entry.user.rechargeAgencyBalance = 0;
          delete entry.user.rechargeAgencyGrantedAt;
          delete entry.user.rechargeAgencyGrantedBy;
          delete entry.user.rechargeAgencyNote;
          entry.user.rechargeAgencyLogs = [];
          const incomingAvatar = String(entry.user.avatar || '');
          const isIncomingAnimated =
            /^data:image\/(gif|apng);/i.test(incomingAvatar) ||
            /\.gif(\?|$|#)/i.test(incomingAvatar) ||
            /\.apng(\?|$|#)/i.test(incomingAvatar) ||
            (incomingAvatar.startsWith('data:image/webp;base64,') && (() => {
              try {
                const raw = Buffer.from(incomingAvatar.split(',')[1].slice(0, 64), 'base64').toString('ascii');
                return raw.includes('ANIM') || raw.includes('VP8X');
              } catch { return false; }
            })());
          if (isIncomingAnimated) {
            entry.user.avatar = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150';
          }
          registeredUsersStore.push(normalizeUserEntry(entry));
        } else {
          const existingEntry = registeredUsersStore[idx];
          const isMatchedByDifferentId = String(existingEntry?.user?.id) !== targetId;
          if ((Number(existingEntry?.user?.id) === OWNER_USER_ID || existingEntry?.user?.role === 'owner') && !isOwnerCaller && callerActorId !== targetId) {
            continue;
          }
          if (isMatchedByDifferentId) {
            continue;
          }
          // Server SQLite wallets & store records are the single source of truth
          const authWallet = economyDb.ensureWallet(
            Number(existingEntry.user.id),
            getUserSeedCoins(existingEntry.user),
            getUserSeedDiamonds(existingEntry.user)
          );
          const safeBal = authWallet.coins;
          const safeDiamonds = authWallet.diamonds;
          const existingUpdated = existingEntry?.updatedAt || existingEntry?.user?.updatedAt || 0;
          const incomingUpdated = (raw as any)?.updatedAt || raw?.user?.updatedAt || 0;
          const mergedUpdatedAt = Math.max(existingUpdated, incomingUpdated, authWallet.updatedAt);

          const serverOwnedFrames = Array.isArray(existingEntry?.user?.ownedFrameIds) ? existingEntry.user.ownedFrameIds : [];
          const serverOwnedEntrances = Array.isArray(existingEntry?.user?.ownedEntranceIds) ? existingEntry.user.ownedEntranceIds : [];
          const serverOwnedBubbles = Array.isArray(existingEntry?.user?.ownedBubbleIds) ? existingEntry.user.ownedBubbleIds : [];
          const serverOwnedBackgrounds = Array.isArray(existingEntry?.user?.ownedBackgroundIds) ? existingEntry.user.ownedBackgroundIds : [];
          const serverOwnedVipLevels = Array.isArray(existingEntry?.user?.ownedVipLevels) ? existingEntry.user.ownedVipLevels : [];
          const serverVipLevel = Number(existingEntry?.user?.vipLevel || 0);
          const serverVipExpiresAt = Number(existingEntry?.user?.vipExpiresAt || 0) || null;
          const serverUnlockedMedals = Array.isArray(existingEntry?.user?.unlockedMedalIds) ? existingEntry.user.unlockedMedalIds : [];
          const serverMedalUnlockedAt = existingEntry?.user?.medalUnlockedAt || {};

          const mergedActiveDateKeys = Array.from(new Set([
            ...(Array.isArray(existingEntry?.user?.activeDateKeys) ? existingEntry.user.activeDateKeys : []),
            ...(Array.isArray(entry?.user?.activeDateKeys) ? entry.user.activeDateKeys : []),
          ])).slice(-60);

          const entryToPersist = normalizeUserEntry({
            ...existingEntry,
            ...entry,
            ...(existingEntry?.passwordHash ? { passwordHash: existingEntry.passwordHash } : {}),
            ...(existingEntry?.isSocialAccount ? { isSocialAccount: true } : {}),
            updatedAt: mergedUpdatedAt,
            user: {
              ...existingEntry.user,
              ...entry.user,
              gifts: safeBal,
              coins: safeBal,
              diamonds: safeDiamonds,
              fishingCoins: safeBal,
              fruitCoins: safeBal,
              ownedFrameIds: serverOwnedFrames,
              equippedFrameId: existingEntry?.user?.equippedFrameId ?? null,
              ownedEntranceIds: serverOwnedEntrances,
              equippedEntranceId: existingEntry?.user?.equippedEntranceId ?? null,
              ownedBubbleIds: serverOwnedBubbles,
              equippedBubbleId: existingEntry?.user?.equippedBubbleId ?? null,
              ownedBackgroundIds: serverOwnedBackgrounds,
              equippedBackgroundId: existingEntry?.user?.equippedBackgroundId ?? null,
              ownedVipLevels: serverOwnedVipLevels,
              vipLevel: serverVipExpiresAt && Date.now() > serverVipExpiresAt ? 0 : serverVipLevel,
              vipExpiresAt: serverVipExpiresAt,
              role: existingEntry?.user?.role || 'user',
              adminPermissions: existingEntry?.user?.adminPermissions || {},
              staffBadgeId: existingEntry?.user?.staffBadgeId ?? null,
              ownedStaffBadgeIds: Array.isArray(existingEntry?.user?.ownedStaffBadgeIds) ? existingEntry.user.ownedStaffBadgeIds : [],
              ownedStaffFrameIds: Array.isArray(existingEntry?.user?.ownedStaffFrameIds) ? existingEntry.user.ownedStaffFrameIds : [],
              ...(existingEntry?.user?.staffGrantedBy ? { staffGrantedBy: existingEntry.user.staffGrantedBy } : {}),
              ...(existingEntry?.user?.staffGrantedAt ? { staffGrantedAt: existingEntry.user.staffGrantedAt } : {}),
              isRechargeAgent: Boolean(existingEntry?.user?.isRechargeAgent),
              rechargeAgencyBalance: Math.max(0, Math.floor(Number(existingEntry?.user?.rechargeAgencyBalance) || 0)),
              ...(existingEntry?.user?.rechargeAgencyGrantedAt ? { rechargeAgencyGrantedAt: existingEntry.user.rechargeAgencyGrantedAt } : {}),
              ...(existingEntry?.user?.rechargeAgencyGrantedBy ? { rechargeAgencyGrantedBy: existingEntry.user.rechargeAgencyGrantedBy } : {}),
              ...(existingEntry?.user?.rechargeAgencyNote ? { rechargeAgencyNote: existingEntry.user.rechargeAgencyNote } : {}),
              rechargeAgencyLogs: Array.isArray(existingEntry?.user?.rechargeAgencyLogs) ? existingEntry.user.rechargeAgencyLogs : [],
              avatar: (() => {
                const effVipLvl = serverVipExpiresAt && Date.now() > serverVipExpiresAt ? 0 : serverVipLevel;
                const canUseAnimated = effVipLvl >= 6 && effVipLvl <= 8;
                const cand = String(entry.user.avatar || '');
                const isAnim =
                  /^data:image\/(gif|apng);/i.test(cand) ||
                  /\.gif(\?|$|#)/i.test(cand) ||
                  /\.apng(\?|$|#)/i.test(cand) ||
                  (cand.startsWith('data:image/webp;base64,') && (() => {
                    try {
                      const raw = Buffer.from(cand.split(',')[1].slice(0, 64), 'base64').toString('ascii');
                      return raw.includes('ANIM') || raw.includes('VP8X');
                    } catch { return false; }
                  })());
                if (isAnim && !canUseAnimated) {
                  return existingEntry?.user?.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150';
                }
                return entry.user.avatar || existingEntry?.user?.avatar;
              })(),
              activityStreakDays: Number(existingEntry?.user?.activityStreakDays || 0),
              bestActivityStreakDays: Number(existingEntry?.user?.bestActivityStreakDays || 0),
              totalActiveDays: Math.max(Number(existingEntry?.user?.totalActiveDays || 0), mergedActiveDateKeys.length),
              lastActiveDateKey: existingEntry?.user?.lastActiveDateKey || entry?.user?.lastActiveDateKey,
              activeDateKeys: mergedActiveDateKeys,
              giftsSentCount: Number(existingEntry?.user?.giftsSentCount || 0),
              voiceMinutesTotal: Number(existingEntry?.user?.voiceMinutesTotal || 0),
              totalRechargedCoins: Number(existingEntry?.user?.totalRechargedCoins || 0),
              unlockedMedalIds: serverUnlockedMedals,
              medalUnlockedAt: serverMedalUnlockedAt,
              updatedAt: mergedUpdatedAt
            }
          });
          registeredUsersStore[idx] = entryToPersist;

          continue;
        }
      }

      ensureSeedUsers();
      saveLocalBackup();
    }
    res.json({ status: "ok", registeredUsers: getPublicRegisteredUsersList(registeredUsersStore, callerActorId) });
  });

  // Authoritative Daily Activity, Streak & Voice Minutes Endpoint (auto-unlocks Honor Medals)
  app.post("/api/users/activity-ping", (req, res) => {
    try {
      const { userId, voiceMinutesDelta } = req.body || {};
      const uidStr = String(userId || '').trim();
      if (!uidStr || uidStr === '0' || isNaN(Number(uidStr))) {
        return res.status(400).json({ error: "معرف المستخدم غير صالح" });
      }
      const result = recordUserDailyActivityAndMedals(uidStr, {
        voiceMinutesDelta: Number(voiceMinutesDelta) || 0,
        broadcast: true,
      });
      if (!result) {
        return res.status(404).json({ error: "المستخدم غير موجود" });
      }
      res.json({
        status: "ok",
        user: result.user,
        newlyUnlockedMedals: result.newlyUnlockedIds,
      });
    } catch (err) {
      console.error("[Activity Ping Error]:", err);
      res.status(500).json({ error: "تعذر تحديث سجل النشاط" });
    }
  });

  // Atomic Coins Deduction Endpoint (Gifts & Purchases)
  app.post("/api/users/spend", async (req, res) => {
    try {
      const verifiedCaller = getVerifiedCaller(req);
      if (!verifiedCaller) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
      }
      const targetIdStr = String(verifiedCaller.id);
      const targetIdNum = Number(targetIdStr);
      const spendAmount = Math.max(0, Math.floor(Number(req.body?.amount) || 0));
      const idemKey = getRequestIdemKey(req);

      if (spendAmount <= 0 || spendAmount > 500_000_000) {
        return res.status(400).json({ error: "قيمة الخصم غير صالحة" });
      }

      const userIndex = registeredUsersStore.findIndex(
        (u: any) => u && u.user && String(u.user.id) === targetIdStr
      );
      if (userIndex === -1) {
        return res.status(404).json({ error: "لم يتم العثور على الحساب" });
      }

      const targetEntry = registeredUsersStore[userIndex];
      const tx = economyDb.applyAtomicBatch(
        [
          {
            userId: targetIdNum,
            currency: 'coins',
            delta: -spendAmount,
            reason: 'user_spend',
            refType: 'api_spend',
            refId: typeof req.body?.reason === 'string' ? req.body.reason.slice(0, 60) : 'spend',
            actorUserId: targetIdNum,
            idempotencyKey: idemKey,
            seedCoins: getUserSeedCoins(targetEntry.user),
            seedDiamonds: getUserSeedDiamonds(targetEntry.user),
          },
        ],
        idemKey ? { key: `spend:${targetIdNum}:${idemKey}`, userId: targetIdNum, endpoint: '/api/users/spend' } : undefined
      );

      if (tx.replayed && tx.cachedResponse) {
        return res.json(tx.cachedResponse);
      }

      const w = tx.wallets.get(targetIdNum)!;
      syncWalletToUserEntry(targetEntry, w);
      registeredUsersStore[userIndex] = { ...normalizeUserEntry(targetEntry), updatedAt: w.updatedAt };
      scheduleLocalBackup(800);

      const responsePayload = { status: "ok", balance: w.coins, walletVersion: w.version, user: registeredUsersStore[userIndex].user };
      if (idemKey) {
        economyDb.saveIdempotency(`spend:${targetIdNum}:${idemKey}`, targetIdNum, '/api/users/spend', responsePayload);
      }

      const balanceMsg = JSON.stringify({
        type: "user-recharged",
        userId: targetIdNum,
        balance: w.coins,
        updatedAt: w.updatedAt,
        user: registeredUsersStore[userIndex].user
      });
      for (const [peerWs] of activePeers.entries()) {
        if (peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(balanceMsg);
        }
      }

      res.json(responsePayload);
    } catch (err) {
      return sendEconomyTxError(res, err, "حدث خطأ أثناء خصم الرصيد");
    }
  });

  const LUCKY_GIFT_IDS = LUCKY_GIFT_ID_SET;

  // Atomic Gift Transfer Endpoint: Server-verified price, Bearer auth, CSPRNG lucky roll, ACID SQLite ledger
  app.post("/api/users/send-gift", async (req, res) => {
    try {
      const verifiedCaller = getVerifiedCaller(req);
      if (!verifiedCaller) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
      }
      const { recipientIds, quantity, giftId, giftName, roomId } = req.body || {};
      const senderIdStr = String(verifiedCaller.id);
      const senderIdNum = Number(senderIdStr);
      const qtyAmt = Math.max(1, Math.min(5000, Math.floor(Number(quantity) || 1)));
      const cleanGiftId = typeof giftId === 'string' ? giftId.trim() : '';
      const serverUnitPrice = resolveAuthoritativeGiftPrice(cleanGiftId);
      if (serverUnitPrice === null) {
        return res.status(400).json({ error: "الهدية غير موجودة في المتجر الرسمي" });
      }
      const uniqueRecipients: string[] = Array.isArray(recipientIds)
        ? Array.from(new Set(recipientIds.map((id: any) => String(id || '').trim()).filter((id: string) => id && !isNaN(Number(id)) && Number(id) > 0)))
        : [];
      const recipientMultiplier = Math.max(1, uniqueRecipients.length);
      const costAmount = serverUnitPrice * qtyAmt * recipientMultiplier;
      const isLuckyGift = LUCKY_GIFT_IDS.has(cleanGiftId);
      const idemKey = getRequestIdemKey(req);

      const senderIdx = registeredUsersStore.findIndex(
        (u: any) => u && u.user && String(u.user.id) === senderIdStr
      );
      if (senderIdx === -1) {
        return res.status(404).json({ error: "لم يتم العثور على حساب المرسل" });
      }

      if (idemKey) {
        const cached = economyDb.getCachedIdempotency(`gift:${senderIdNum}:${idemKey}`, senderIdNum, '/api/users/send-gift');
        if (cached !== null) return res.json(cached);
      }

      const senderEntry = registeredUsersStore[senderIdx];

      // Server-Authoritative CSPRNG Lucky Gift Multiplier Rolls (never uses Math.random)
      let luckyWinCoins = 0;
      let maxLuckyMultiplier = 0;
      if (isLuckyGift && costAmount > 0) {
        const totalRolls = qtyAmt * recipientMultiplier;
        for (let r = 0; r < totalRolls; r++) {
          const mult = rollLuckyGiftMultiplierCSPRNG();
          if (mult > 0) {
            luckyWinCoins += Math.floor(serverUnitPrice * mult);
            if (mult > maxLuckyMultiplier) maxLuckyMultiplier = mult;
          }
        }
      }

      // Lucky Gifts count at 5% toward support metrics
      const effectiveSupportAmount =
        isLuckyGift && costAmount > 0
          ? Math.max(1, Math.floor(costAmount * 0.05))
          : costAmount;

      const diamondPerRecipient = uniqueRecipients.length > 0 && effectiveSupportAmount >= uniqueRecipients.length
        ? Math.floor(effectiveSupportAmount / uniqueRecipients.length)
        : 0;

      // Ensure recipient accounts exist cleanly (random passwordHash, never hardcoded password)
      const now = Date.now();
      for (const recIdStr of uniqueRecipients) {
        let recIdx = registeredUsersStore.findIndex((u: any) => u && u.user && String(u.user.id) === recIdStr);
        if (recIdx === -1) {
          const recIdNum = Number(recIdStr);
          const created = normalizeUserEntry({
            email: `${recIdNum}@arabvoice.com`,
            passwordHash: hashPasswordServer(crypto.randomBytes(16).toString('hex')),
            updatedAt: now,
            user: {
              id: recIdNum,
              name: `عضو #${recIdNum}`,
              gifts: 0,
              coins: 0,
              diamonds: 0,
              wealthXp: 0,
              wealthLevel: 1,
              charismaXp: 0,
              charismaLevel: 1,
              fishingCoins: 0,
              fruitCoins: 0,
              level: 1,
              followers: 0,
              updatedAt: now
            }
          });
          if (created) {
            registeredUsersStore.push(created);
          }
        }
      }

      // Build ONE atomic SQLite batch: debit sender, credit lucky win, credit diamonds to recipients
      const txOps: Array<Parameters<typeof economyDb.applyAtomicBatch>[0][number]> = [];
      if (costAmount > 0) {
        txOps.push({
          userId: senderIdNum,
          currency: 'coins',
          delta: -costAmount,
          reason: isLuckyGift ? 'lucky_gift_send' : 'gift_send',
          refType: 'gift',
          refId: cleanGiftId,
          actorUserId: senderIdNum,
          idempotencyKey: idemKey,
          seedCoins: getUserSeedCoins(senderEntry.user),
          seedDiamonds: getUserSeedDiamonds(senderEntry.user),
          meta: { qty: qtyAmt, unitPrice: serverUnitPrice, recipients: uniqueRecipients.length, roomId: roomId ?? null },
        });
      }
      if (luckyWinCoins > 0) {
        txOps.push({
          userId: senderIdNum,
          currency: 'coins',
          delta: luckyWinCoins,
          reason: 'lucky_gift_win',
          refType: 'gift',
          refId: cleanGiftId,
          actorUserId: senderIdNum,
          idempotencyKey: idemKey ? `${idemKey}:win` : null,
          seedCoins: getUserSeedCoins(senderEntry.user),
          seedDiamonds: getUserSeedDiamonds(senderEntry.user),
          meta: { maxMultiplier: maxLuckyMultiplier, totalStake: costAmount },
        });
      }
      for (const recIdStr of uniqueRecipients) {
        if (diamondPerRecipient <= 0) continue;
        const recEntry = registeredUsersStore.find((u: any) => u && u.user && String(u.user.id) === recIdStr);
        txOps.push({
          userId: Number(recIdStr),
          currency: 'diamonds',
          delta: diamondPerRecipient,
          reason: 'gift_receive_diamonds',
          refType: 'gift',
          refId: cleanGiftId,
          actorUserId: senderIdNum,
          idempotencyKey: idemKey ? `${idemKey}:rec:${recIdStr}` : null,
          seedCoins: getUserSeedCoins(recEntry?.user),
          seedDiamonds: getUserSeedDiamonds(recEntry?.user),
        });
      }

      const tx = economyDb.applyAtomicBatch(txOps);
      const senderWallet = tx.wallets.get(senderIdNum) || economyDb.ensureWallet(senderIdNum, getUserSeedCoins(senderEntry.user), getUserSeedDiamonds(senderEntry.user));
      const nextSenderBal = senderWallet.coins;

      const prevWealthXp = typeof senderEntry.user.wealthXp === 'number' && !isNaN(senderEntry.user.wealthXp)
        ? Math.max(0, Math.floor(senderEntry.user.wealthXp))
        : 0;
      const nextWealthXp = prevWealthXp + effectiveSupportAmount;
      const nextWealthLevel = calculateLevelFromXp(nextWealthXp);

      syncWalletToUserEntry(senderEntry, senderWallet);
      senderEntry.user.wealthXp = nextWealthXp;
      senderEntry.user.wealthLevel = nextWealthLevel;
      addEntityPeriodPoints(senderEntry.user, 'wealthPeriods', effectiveSupportAmount);
      senderEntry.user.giftsSentCount = Math.max(0, Math.floor(Number(senderEntry.user.giftsSentCount) || 0)) + 1;
      registeredUsersStore[senderIdx] = { ...normalizeUserEntry(senderEntry), updatedAt: senderWallet.updatedAt };

      const updatedRecipients: any[] = [];
      for (const recIdStr of uniqueRecipients) {
        const recIdx = registeredUsersStore.findIndex(
          (u: any) => u && u.user && String(u.user.id) === recIdStr
        );
        if (recIdx !== -1 && diamondPerRecipient > 0) {
          const recEntry = registeredUsersStore[recIdx];
          const recWallet = tx.wallets.get(Number(recIdStr));
          const prevDiamonds = typeof recEntry.user.diamonds === 'number' ? recEntry.user.diamonds : 0;
          if (recWallet) syncWalletToUserEntry(recEntry, recWallet);
          const nextDiamonds = recWallet ? recWallet.diamonds : prevDiamonds + diamondPerRecipient;
          const prevCharismaXp = typeof recEntry.user.charismaXp === 'number' && !isNaN(recEntry.user.charismaXp)
            ? Math.max(0, Math.floor(recEntry.user.charismaXp))
            : prevDiamonds;
          const nextCharismaXp = prevCharismaXp + diamondPerRecipient;
          const nextCharismaLevel = calculateLevelFromXp(nextCharismaXp);

          recEntry.updatedAt = now;
          recEntry.user.diamonds = nextDiamonds;
          recEntry.user.charismaXp = nextCharismaXp;
          recEntry.user.charismaLevel = nextCharismaLevel;
          addEntityPeriodPoints(recEntry.user, 'charismaPeriods', diamondPerRecipient);
          if (typeof giftId === 'string' && giftId.trim()) {
            const safeGiftKey = giftId.trim();
            const prevRecGifts = recEntry.user.receivedGifts && typeof recEntry.user.receivedGifts === 'object'
              ? { ...recEntry.user.receivedGifts }
              : {};
            prevRecGifts[safeGiftKey] = (Number(prevRecGifts[safeGiftKey]) || 0) + qtyAmt;
            recEntry.user.receivedGifts = prevRecGifts;
          }
          recEntry.user.updatedAt = now;
          registeredUsersStore[recIdx] = { ...normalizeUserEntry(recEntry), updatedAt: now };
          updatedRecipients.push(registeredUsersStore[recIdx]);
        }
      }

      // Update live room seat charms, room heat, persistent support trophy ledger, and active PK battle score
      const giftRoomIdNum = roomId ? Number(roomId) : NaN;
      if (!isNaN(giftRoomIdNum) && giftRoomIdNum > 0 && effectiveSupportAmount > 0) {
        const giftRoomMeta = roomsStore.find((r: any) => Number(r.id) === giftRoomIdNum);
        const rDetail = ensureRoomDetail(giftRoomIdNum, giftRoomMeta);
        rDetail.roomHeat = (rDetail.roomHeat || 0) + Math.max(1, Math.floor(effectiveSupportAmount / 10));
        rDetail.totalSupportCoins = (rDetail.totalSupportCoins || 0) + effectiveSupportAmount;

        const { hourKey, dayKey, weekKey, monthKey } = getRoomSupportKeys(now);
        const senderProfile = registeredUsersStore[senderIdx].user;
        const upsertSupporter = (bucketMap: Record<string, Record<string, any>>, periodKey: string) => {
          if (!bucketMap[periodKey]) bucketMap[periodKey] = {};
          const prevEntry = bucketMap[periodKey][senderIdStr];
          bucketMap[periodKey][senderIdStr] = {
            userId: senderIdNum,
            name: senderProfile.name || `عضو #${senderIdStr}`,
            avatar: senderProfile.avatar || '',
            level: senderProfile.wealthLevel || senderProfile.level || 1,
            vipLevel: senderProfile.vipLevel || 0,
            country: senderProfile.country || '',
            equippedFrameId: senderProfile.equippedFrameId || '',
            totalCoins: (prevEntry?.totalCoins || 0) + effectiveSupportAmount,
            lastGiftAt: now
          };
        };
        if (rDetail.supportBuckets) {
          if (!rDetail.supportBuckets.hourly) rDetail.supportBuckets.hourly = {};
          upsertSupporter(rDetail.supportBuckets.hourly, hourKey);
          upsertSupporter(rDetail.supportBuckets.daily, dayKey);
          upsertSupporter(rDetail.supportBuckets.weekly, weekKey);
          upsertSupporter(rDetail.supportBuckets.monthly, monthKey);
          pruneBucketMap(rDetail.supportBuckets.hourly, 24);
          pruneBucketMap(rDetail.supportBuckets.daily, 4);
          pruneBucketMap(rDetail.supportBuckets.weekly, 6);
          pruneBucketMap(rDetail.supportBuckets.monthly, 3);
        }

        const maxSeats = Number(giftRoomMeta?.maxSeats || 10);
        const halfSeats = Math.ceil(maxSeats / 2);
        const isPkActive = Boolean(rDetail.pkBattle?.active && Date.now() <= rDetail.pkBattle.endsAt);

        for (const recIdStr of uniqueRecipients) {
          if (diamondPerRecipient <= 0) continue;
          const occSeatEntry = Object.entries(rDetail.seatOccupants || {}).find(
            ([, occ]: [string, any]) => occ && String(occ.id) === recIdStr
          );
          if (occSeatEntry) {
            const seatN = Number(occSeatEntry[0]);
            if (!rDetail.seatCharms) rDetail.seatCharms = {};
            rDetail.seatCharms[seatN] = (rDetail.seatCharms[seatN] || 0) + diamondPerRecipient;
            if (isPkActive && rDetail.pkBattle) {
              if (seatN <= halfSeats) {
                rDetail.pkBattle.redScore += diamondPerRecipient;
              } else {
                rDetail.pkBattle.blueScore += diamondPerRecipient;
              }
            }
          }
        }
        pruneOrphanSeatCharms(rDetail, maxSeats);
        (rDetail as any).updatedAt = now;

        // Room Rocket Progression & Countdown Scheduling (broadcasts global banner before explosion)
        const rocketState = ensureRocketState(rDetail, now);
        rocketState.currentCoins = Math.max(0, (rocketState.currentCoins || 0) + effectiveSupportAmount);
        const prevContrib = rocketState.cycleContributors[senderIdStr];
        rocketState.cycleContributors[senderIdStr] = {
          userId: senderIdNum,
          name: senderProfile.name || `عضو #${senderIdStr}`,
          avatar: senderProfile.avatar || "",
          coins: (prevContrib?.coins || 0) + effectiveSupportAmount,
          lastAt: now
        };
        rocketState.updatedAt = now;

        const rocketDidBroadcastDetail =
          rocketState.currentCoins >= rocketState.targetCoins
            ? startRoomRocketCountdown(giftRoomIdNum, senderProfile.name || "عضو")
            : false;
        if (!rocketDidBroadcastDetail) {
          broadcastRoomEvent(giftRoomIdNum, {
            type: "room-details-updated",
            roomId: String(giftRoomIdNum),
            serverNow: now,
            detail: rDetail
          });
        }
      }

      // Count room gifts sent by any member (or founder) to anyone inside the family creator's room
      if (effectiveSupportAmount > 0 && !isNaN(giftRoomIdNum) && giftRoomIdNum > 0) {
        const giftRoomMeta = roomsStore.find((r: any) => Number(r.id) === giftRoomIdNum);
        const roomOwnerIdNum = Number(giftRoomMeta?.ownerId || 0);
        const senderUser = registeredUsersStore[senderIdx]?.user;
        if (roomOwnerIdNum > 0 && senderUser) {
          const senderActiveFamId = Number(senderUser.familyId || 0);
          const ownerEntry = registeredUsersStore.find(
            (u: any) => u && u.user && Number(u.user.id) === roomOwnerIdNum
          );
          const ownerActiveFamId = Number(ownerEntry?.user?.familyId || 0);

          const ownerFamilies = familiesStore.filter(
            (f: any) => Number(f.ownerId) === roomOwnerIdNum
          );
          const eligibleOwnerFamilies = ownerFamilies.filter((f: any) =>
            Number(f.ownerId) === senderIdNum ||
            (senderActiveFamId > 0 && Number(f.id) === senderActiveFamId) ||
            (Array.isArray(f.members) && f.members.some((m: any) => Number(m.userId) === senderIdNum))
          );
          const targetFamily =
            eligibleOwnerFamilies.find((f: any) => Number(f.id) === senderActiveFamId) ||
            eligibleOwnerFamilies.find((f: any) => Number(f.id) === ownerActiveFamId) ||
            eligibleOwnerFamilies[0];

          if (targetFamily) {
            recordFamilySupportContribution(
              targetFamily,
              senderUser,
              effectiveSupportAmount,
              'room_gift',
              giftName ? `هدية ${giftName} في غرفة المؤسس` : 'دعم هدايا في غرفة المؤسس'
            );
            broadcastFamiliesUpdated();
          }
        }
      }

      // Boost affinity points for active relationships between sender and any recipient
      if (effectiveSupportAmount > 0 && updatedRecipients.length > 0) {
        let affinityChanged = false;
        const perRecipientGiftCoins = Math.max(1, Math.floor(effectiveSupportAmount / updatedRecipients.length));
        for (const recEntry of updatedRecipients) {
          const recIdNum = Number(recEntry?.user?.id || 0);
          if (!recIdNum) continue;
          for (const rel of relationshipsStore) {
            const aId = Number(rel?.userA?.userId || 0);
            const bId = Number(rel?.userB?.userId || 0);
            if ((aId === senderIdNum && bId === recIdNum) || (aId === recIdNum && bId === senderIdNum)) {
              rel.affinityPoints = Math.max(0, Math.floor(Number(rel.affinityPoints) || 0)) + perRecipientGiftCoins;
              addRelationshipPeriodPoints(rel, perRecipientGiftCoins);
              rel.updatedAt = now;
              affinityChanged = true;
            }
          }
        }
        if (affinityChanged) {
          broadcastRelationshipsUpdated();
        }
      }

      scheduleLocalBackup();

      // Broadcast live wallet & Wealth/Charisma level update for sender & all recipients
      const eventsToBroadcast = [
        {
          type: "user-recharged",
          userId: senderIdNum,
          balance: nextSenderBal,
          diamonds: registeredUsersStore[senderIdx].user.diamonds || 0,
          wealthXp: registeredUsersStore[senderIdx].user.wealthXp || 0,
          wealthLevel: registeredUsersStore[senderIdx].user.wealthLevel || 1,
          charismaXp: registeredUsersStore[senderIdx].user.charismaXp || 0,
          charismaLevel: registeredUsersStore[senderIdx].user.charismaLevel || 1,
          updatedAt: now,
          user: registeredUsersStore[senderIdx].user
        },
        ...updatedRecipients.map(rec => ({
          type: "user-recharged",
          userId: rec.user.id,
          balance: rec.user.gifts,
          diamonds: rec.user.diamonds || 0,
          wealthXp: rec.user.wealthXp || 0,
          wealthLevel: rec.user.wealthLevel || 1,
          charismaXp: rec.user.charismaXp || 0,
          charismaLevel: rec.user.charismaLevel || 1,
          diamondGiftBonus: diamondPerRecipient,
          updatedAt: now,
          user: rec.user
        }))
      ];

      for (const payloadObj of eventsToBroadcast) {
        const msgStr = JSON.stringify(payloadObj);
        for (const [peerWs] of activePeers.entries()) {
          if (peerWs.readyState === WebSocket.OPEN) {
            peerWs.send(msgStr);
          }
        }
      }

      // Broadcast Lucky Jackpot celebration for big multipliers (5x+ in room, 50x+ globally)
      if (isLuckyGift && maxLuckyMultiplier >= 5 && luckyWinCoins > 0) {
        const jackpotEvent = {
          type: "lucky-jackpot",
          id: `jackpot-${now}-${Math.random().toString(36).slice(2, 7)}`,
          roomId: roomId ? String(roomId) : "",
          senderId: senderIdNum,
          senderName: registeredUsersStore[senderIdx].user.name || "عضو",
          senderAvatar: registeredUsersStore[senderIdx].user.avatar || "",
          giftId: giftId || "lucky_chest",
          giftName: giftName || "هدية الحظ",
          multiplier: maxLuckyMultiplier,
          winCoins: luckyWinCoins,
          isGlobal: maxLuckyMultiplier >= 50,
          timestamp: now
        };
        if (jackpotEvent.isGlobal || !roomId) {
          broadcastGlobalWs(jackpotEvent);
        } else {
          broadcastRoomEvent(roomId, jackpotEvent);
        }
      }

      const giftRoomDetail = !isNaN(giftRoomIdNum) && giftRoomIdNum > 0 ? roomDetailsStore[giftRoomIdNum] : null;

      if (uniqueRecipients.length > 0 && registeredUsersStore[senderIdx]?.user) {
        const senderU = registeredUsersStore[senderIdx].user;
        for (const rIdRaw of uniqueRecipients.slice(0, 6)) {
          const rIdN = Number(rIdRaw);
          if (rIdN > 0 && rIdN !== senderIdNum) {
            pushNotification(rIdN, {
              kind: 'gift',
              title: 'هدية ملكية جديدة 🎁',
              body: `أرسل لك ${senderU.name} هدية ${giftName || 'مميزة'} (×${Math.max(1, Number(qtyAmt) || 1)})`,
              actorId: senderIdNum,
              actorName: senderU.name,
              actorAvatar: senderU.avatar,
              roomId: !isNaN(giftRoomIdNum) && giftRoomIdNum > 0 ? giftRoomIdNum : undefined,
            });
          }
        }
      }

      const giftResponsePayload = {
        status: "ok",
        balance: nextSenderBal,
        chargedAmount: costAmount,
        recipientCount: recipientMultiplier,
        luckyWinCoins,
        luckyMultiplier: maxLuckyMultiplier,
        effectiveSupportAmount,
        senderDiamonds: registeredUsersStore[senderIdx].user.diamonds || 0,
        senderWealthXp: registeredUsersStore[senderIdx].user.wealthXp || 0,
        senderWealthLevel: registeredUsersStore[senderIdx].user.wealthLevel || 1,
        senderCharismaXp: registeredUsersStore[senderIdx].user.charismaXp || 0,
        senderCharismaLevel: registeredUsersStore[senderIdx].user.charismaLevel || 1,
        diamondPerRecipient,
        serverNow: now,
        seatCharms: giftRoomDetail?.seatCharms ? { ...giftRoomDetail.seatCharms } : null,
        seatCharmsUpdatedAt: (giftRoomDetail as any)?.updatedAt || now,
        rocketState: giftRoomDetail?.rocketState || null,
        rocketExplosions: [],
        user: registeredUsersStore[senderIdx].user
      };
      if (idemKey) {
        economyDb.saveIdempotency(`gift:${senderIdNum}:${idemKey}`, senderIdNum, '/api/users/send-gift', giftResponsePayload);
      }
      res.json(giftResponsePayload);
    } catch (err) {
      return sendEconomyTxError(res, err, "حدث خطأ أثناء معالجة إرسال الهدية");
    }
  });

  // Atomic Diamond-to-Coins Conversion Endpoint (فك الألماس وتحويله لكوينز)
  app.post("/api/users/exchange-diamonds", async (req, res) => {
    try {
      const verifiedCaller = getVerifiedCaller(req);
      if (!verifiedCaller) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
      }
      const targetIdStr = String(verifiedCaller.id);
      const targetIdNum = Number(targetIdStr);
      const spendDiamonds = Math.max(0, Math.floor(Number(req.body?.diamondsToSpend) || 0));
      // SECURITY (Phase 3): Always compute coinsToAdd server-side using authoritative 33% rate
      const gainCoins = calculateAuthoritativeExchangeCoins(spendDiamonds);
      if (!gainCoins || gainCoins <= 0) {
        return res.status(400).json({ error: "كمية الألماس غير صالحة للتحويل" });
      }

      const userIndex = registeredUsersStore.findIndex(
        (u: any) => u && u.user && String(u.user.id) === targetIdStr
      );
      if (userIndex === -1) {
        return res.status(404).json({ error: "لم يتم العثور على الحساب" });
      }

      const targetEntry = registeredUsersStore[userIndex];
      const idemKey = getRequestIdemKey(req);
      const tx = economyDb.applyAtomicBatch(
        [
          {
            userId: targetIdNum,
            currency: 'diamonds',
            delta: -spendDiamonds,
            reason: 'diamond_exchange_spend',
            refType: 'exchange',
            refId: `${spendDiamonds}->${gainCoins}`,
            actorUserId: targetIdNum,
            idempotencyKey: idemKey,
            seedCoins: getUserSeedCoins(targetEntry.user),
            seedDiamonds: getUserSeedDiamonds(targetEntry.user),
          },
          {
            userId: targetIdNum,
            currency: 'coins',
            delta: gainCoins,
            reason: 'diamond_exchange_credit',
            refType: 'exchange',
            refId: `${spendDiamonds}->${gainCoins}`,
            actorUserId: targetIdNum,
            idempotencyKey: idemKey ? `${idemKey}:coins` : null,
            seedCoins: getUserSeedCoins(targetEntry.user),
            seedDiamonds: getUserSeedDiamonds(targetEntry.user),
          },
        ],
        idemKey ? { key: `exchange:${targetIdNum}:${idemKey}`, userId: targetIdNum, endpoint: '/api/users/exchange-diamonds' } : undefined
      );

      if (tx.replayed && tx.cachedResponse) return res.json(tx.cachedResponse);
      const w = tx.wallets.get(targetIdNum)!;
      syncWalletToUserEntry(targetEntry, w);
      registeredUsersStore[userIndex] = { ...normalizeUserEntry(targetEntry), updatedAt: w.updatedAt };
      scheduleLocalBackup(600);

      const responsePayload = {
        status: "ok",
        balance: w.coins,
        diamonds: w.diamonds,
        walletVersion: w.version,
        coinsAdded: gainCoins,
        user: registeredUsersStore[userIndex].user
      };
      if (idemKey) {
        economyDb.saveIdempotency(`exchange:${targetIdNum}:${idemKey}`, targetIdNum, '/api/users/exchange-diamonds', responsePayload);
      }

      const walletMsg = JSON.stringify({
        type: "user-recharged",
        userId: targetIdNum,
        balance: w.coins,
        diamonds: w.diamonds,
        updatedAt: w.updatedAt,
        user: registeredUsersStore[userIndex].user
      });
      for (const [peerWs] of activePeers.entries()) {
        if (peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(walletMsg);
        }
      }

      res.json(responsePayload);
    } catch (err) {
      return sendEconomyTxError(res, err, "حدث خطأ أثناء تحويل الألماس");
    }
  });

  // Atomic Coins Recharge Endpoint (Direct, Instant, and Never Freezes)
  app.post("/api/users/recharge", async (req, res) => {
    try {
      const { userId, amount, targetBalance } = req.body;
      const targetIdStr = String(userId || '').trim();
      const targetIdNum = Number(targetIdStr);
      const amountNum = Number(amount);

      if (!targetIdStr || isNaN(targetIdNum) || targetIdNum <= 0) {
        return res.status(400).json({ error: "الآيدي غير صالح" });
      }

      const isOwnerCaller = verifyOwnerCaller(req);
      const isAuthorizedStaffRecharge = verifyCallerPermission(req, 'canRechargeCoins');
      const actorUserId = String(getVerifiedCaller(req)?.id || '').trim();
      if (!isOwnerCaller) {
        if (!isAuthorizedStaffRecharge) {
          return res.status(403).json({ error: "غير متوفر حالياً" });
        }
        if (actorUserId === targetIdStr) {
          return res.status(403).json({ error: "غير متوفر حالياً" });
        }
        if (typeof targetBalance === 'number' || !Number.isFinite(amountNum) || amountNum <= 0 || amountNum > 5_000_000) {
          return res.status(400).json({ error: "قيمة الشحن غير صالحة" });
        }
      }

      let userIndex = registeredUsersStore.findIndex(
        (u: any) => u && u.user && String(u.user.id) === targetIdStr
      );

      // If user not in registeredUsersStore, check if they exist in room occupants or fallback
      if (userIndex === -1) {
        let occupantInfo: any = null;
        for (const detail of Object.values(roomDetailsStore)) {
          if (detail && detail.seatOccupants) {
            for (const occ of Object.values(detail.seatOccupants)) {
              if (occ && String(occ.id) === targetIdStr) {
                occupantInfo = occ;
                break;
              }
            }
          }
          if (occupantInfo) break;
        }

        const newUserObj = {
          id: targetIdNum,
          name: occupantInfo?.name || `عضو #${targetIdNum}`,
          avatar: occupantInfo?.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
          level: occupantInfo?.level || 1,
          gifts: 0,
          coins: 0,
          fishingCoins: 0,
          fruitCoins: 0,
          followers: 0,
          hasCompletedProfile: true,
          country: occupantInfo?.country || 'الوطن العربي 🌍'
        };

        const newEntry = normalizeUserEntry({
          email: `${targetIdNum}@arabvoice.com`,
          passwordHash: hashPasswordServer(crypto.randomBytes(16).toString('hex')),
          user: newUserObj
        });

        if (newEntry) {
          registeredUsersStore.push(newEntry);
          userIndex = registeredUsersStore.length - 1;
        }
      }

      if (userIndex === -1) {
        return res.status(404).json({ error: "تعذر العثور على العضو المطلوب للشحن" });
      }

      const targetEntry = registeredUsersStore[userIndex];
      const canSetAbsolute = isOwnerCaller || isAuthorizedStaffRecharge;
      const actorNum = Number(actorUserId || 0) || null;
      const idemKey = getRequestIdemKey(req);

      let finalWallet: WalletRecord;
      let addedRecharge = 0;
      if (canSetAbsolute && typeof targetBalance === 'number') {
        const resSet = economyDb.setOwnerAbsoluteCoins({
          userId: targetIdNum,
          targetCoins: Math.max(0, Math.floor(targetBalance)),
          actorUserId: actorNum || OWNER_USER_ID,
          reason: 'owner_balance_set',
          seedCoins: getUserSeedCoins(targetEntry.user),
          seedDiamonds: getUserSeedDiamonds(targetEntry.user),
          idempotencyKey: idemKey,
        });
        finalWallet = resSet.wallet;
        addedRecharge = Math.max(0, resSet.delta);
      } else {
        const deltaAmt = isNaN(amountNum) ? 0 : Math.floor(amountNum);
        const tx = economyDb.applyAtomicBatch(
          [
            {
              userId: targetIdNum,
              currency: 'coins',
              delta: deltaAmt,
              reason: isOwnerCaller ? 'owner_recharge' : 'staff_recharge',
              refType: 'recharge',
              refId: String(actorNum || 'owner'),
              actorUserId: actorNum,
              idempotencyKey: idemKey,
              seedCoins: getUserSeedCoins(targetEntry.user),
              seedDiamonds: getUserSeedDiamonds(targetEntry.user),
            },
          ],
          idemKey ? { key: `recharge:${targetIdNum}:${idemKey}`, userId: targetIdNum, endpoint: '/api/users/recharge' } : undefined
        );
        if (tx.replayed && tx.cachedResponse) return res.json(tx.cachedResponse);
        finalWallet = tx.wallets.get(targetIdNum)!;
        addedRecharge = Math.max(0, deltaAmt);
      }

      const finalBal = finalWallet.coins;
      const now = finalWallet.updatedAt;
      syncWalletToUserEntry(targetEntry, finalWallet);
      targetEntry.user.totalRechargedCoins = Math.max(0, Math.floor(Number(targetEntry.user.totalRechargedCoins) || 0)) + addedRecharge;
      registeredUsersStore[userIndex] = { ...normalizeUserEntry(targetEntry), updatedAt: now };

      saveLocalBackup();

      const responsePayload = {
        status: "ok",
        user: registeredUsersStore[userIndex].user,
        balance: finalBal,
        walletVersion: finalWallet.version,
        registeredUsers: getPublicRegisteredUsersList(registeredUsersStore)
      };
      if (idemKey && !(canSetAbsolute && typeof targetBalance === 'number')) {
        economyDb.saveIdempotency(`recharge:${targetIdNum}:${idemKey}`, targetIdNum, '/api/users/recharge', responsePayload);
      }

      // Broadcast recharge event via WebSocket to all users
      const rechargeMsg = JSON.stringify({
        type: "user-recharged",
        userId: targetIdNum,
        balance: finalBal,
        updatedAt: now,
        user: registeredUsersStore[userIndex].user
      });
      for (const [peerWs] of activePeers.entries()) {
        if (peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(rechargeMsg);
        }
      }

      res.json(responsePayload);
    } catch (err: any) {
      return sendEconomyTxError(res, err, "فشل في عملية الشحن");
    }
  });

  // Store Endpoints: Purchase & Equip Avatar Frames and Room Entrances
  function syncStoreEquipToActiveRooms(
    userIdStr: string,
    equippedFrameId: string | null,
    equippedEntranceId: string | null,
    staffExtra?: { role?: string; staffBadgeId?: string | null; ownedStaffBadgeIds?: string[] }
  ) {
    for (const [, peer] of activePeers.entries()) {
      if (String(peer.userId) === userIdStr) {
        peer.equippedFrameId = equippedFrameId;
        peer.equippedEntranceId = equippedEntranceId;
        if (staffExtra) {
          if (staffExtra.role !== undefined) (peer as any).role = staffExtra.role;
          if (staffExtra.staffBadgeId !== undefined) (peer as any).staffBadgeId = staffExtra.staffBadgeId;
          if (staffExtra.ownedStaffBadgeIds !== undefined) (peer as any).ownedStaffBadgeIds = staffExtra.ownedStaffBadgeIds;
        }
      }
    }
    for (const [rId, roomMap] of httpRoomPresence.entries()) {
      const entry = roomMap.get(userIdStr);
      if (entry) {
        entry.equippedFrameId = equippedFrameId;
        entry.equippedEntranceId = equippedEntranceId;
        if (staffExtra) {
          if (staffExtra.role !== undefined) entry.role = staffExtra.role;
          if (staffExtra.staffBadgeId !== undefined) entry.staffBadgeId = staffExtra.staffBadgeId;
        }
        broadcastRoomParticipants(rId);
      }
    }
    for (const [rIdKey, detail] of Object.entries(roomDetailsStore)) {
      if (!detail || !detail.seatOccupants) continue;
      let seatChanged = false;
      for (const occ of Object.values(detail.seatOccupants)) {
        if (occ && String(occ.id) === userIdStr) {
          occ.equippedFrameId = equippedFrameId;
          occ.equippedEntranceId = equippedEntranceId;
          if (staffExtra) {
            if (staffExtra.role !== undefined) occ.role = staffExtra.role;
            if (staffExtra.staffBadgeId !== undefined) occ.staffBadgeId = staffExtra.staffBadgeId;
            if (staffExtra.ownedStaffBadgeIds !== undefined) (occ as any).ownedStaffBadgeIds = staffExtra.ownedStaffBadgeIds;
          }
          seatChanged = true;
        }
      }
      if (seatChanged) {
        (detail as any).updatedAt = Date.now();
        broadcastRoomEvent(rIdKey, { type: "room-details-updated", roomId: rIdKey, detail });
        broadcastRoomParticipants(rIdKey);
      }
    }
  }

  function syncUserOwnedRoomBackground(userIdStr: string, bgId: string | null) {
    const bgMeta = bgId ? getStoreBackgroundById(bgId) : undefined;
    const bgUrl = bgMeta ? bgMeta.imageUrl : '';
    const now = Date.now();
    for (const r of roomsStore) {
      if (r && String(r.ownerId) === userIdStr) {
        r.background = bgUrl;
        r.updatedAt = now;
        const rNum = Number(r.id);
        if (!roomDetailsStore[rNum]) {
          roomDetailsStore[rNum] = { id: rNum, messages: [], lockedSeats: [], seatOccupants: {}, background: bgUrl };
        } else {
          roomDetailsStore[rNum].background = bgUrl;
        }
        (roomDetailsStore[rNum] as any).updatedAt = now;
        const safeRoom = sanitizeRoomForPublic(r);
        broadcastRoomEvent(r.id, { type: "room-updated", room: safeRoom });
        broadcastRoomEvent(r.id, { type: "room-details-updated", detail: roomDetailsStore[rNum], room: safeRoom });
      }
    }
  }

  function resolveStoreItem(itemType: string, itemId: string) {
    if (itemType === 'frame') return getPurchasableStoreFrameById(itemId);
    if (itemType === 'entrance') return getStoreEntranceById(itemId, customEntrancesStore);
    if (itemType === 'bubble') return getStoreBubbleById(itemId);
    if (itemType === 'background') return getStoreBackgroundById(itemId);
    return undefined;
  }

  function getCallerUser(req: express.Request): any | null {
    return getVerifiedCaller(req);
  }

  function verifyOwnerCaller(req: express.Request): boolean {
    const caller = getVerifiedCaller(req);
    if (!caller) return false;
    return Number(caller.id) === OWNER_USER_ID || caller.role === 'owner';
  }

  function verifyCallerPermission(req: express.Request, permission: StaffPermissionKey): boolean {
    if (verifyOwnerCaller(req)) return true;
    const caller = getCallerUser(req);
    if (!caller) return false;
    return hasStaffPermission(caller, permission);
  }

  function isPrivateOrLoopbackHost(hostname: string): boolean {
    const h = hostname.toLowerCase();
    if (h === 'localhost' || h === '::1' || h === '[::1]' || h.endsWith('.local')) return true;
    const ipParts = h.split('.').map(Number);
    if (ipParts.length === 4 && ipParts.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)) {
      if (ipParts[0] === 127 || ipParts[0] === 10 || ipParts[0] === 0) return true;
      if (ipParts[0] === 169 && ipParts[1] === 254) return true;
      if (ipParts[0] === 172 && ipParts[1] >= 16 && ipParts[1] <= 31) return true;
      if (ipParts[0] === 192 && ipParts[1] === 168) return true;
    }
    return false;
  }

  function isSafeEntranceVideoUrl(rawUrl: string): boolean {
    const clean = rawUrl.trim();
    if (!clean) return false;
    if (/^\/uploads\/entrances\/[a-zA-Z0-9._-]+$/.test(clean)) return true;
    try {
      const parsed = new URL(clean);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
      if (isPrivateOrLoopbackHost(parsed.hostname)) return false;
      return true;
    } catch {
      return false;
    }
  }

  function isSafePreviewImageUrl(rawUrl: string): boolean {
    const clean = rawUrl.trim();
    if (!clean) return true;
    if (/^\/(uploads|store|entrances)\/[a-zA-Z0-9._/-]+$/.test(clean) && !clean.includes('..')) return true;
    if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(clean) && clean.length <= 1800000) return true;
    try {
      const parsed = new URL(clean);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
      if (isPrivateOrLoopbackHost(parsed.hostname)) return false;
      return true;
    } catch {
      return false;
    }
  }

  function broadcastCustomEntrances() {
    const msg = JSON.stringify({
      type: "custom-entrances-updated",
      customEntrances: customEntrancesStore,
    });
    for (const [peerWs] of activePeers.entries()) {
      if (peerWs.readyState === WebSocket.OPEN) {
        peerWs.send(msg);
      }
    }
  }

  app.get("/api/store/entrances", (_req, res) => {
    res.json({ customEntrances: customEntrancesStore });
  });

  app.post(
    "/api/owner/entrances/upload-video",
    express.raw({ type: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v', 'application/octet-stream'], limit: '45mb' }),
    (req, res) => {
      try {
        if (!verifyCallerPermission(req, 'canManageMedia')) {
          return res.status(403).json({ error: "صلاحية المالك أو المشرف المخوّل مطلوبة لرفع الدخوليات" });
        }
        const rawBuf = Buffer.isBuffer(req.body) ? req.body : null;
        if (!rawBuf || rawBuf.length < 256) {
          return res.status(400).json({ error: "ملف الفيديو فارغ أو غير صالح" });
        }
        const contentType = String(req.headers['content-type'] || '').toLowerCase();
        const rawExtHeader = String(req.headers['x-file-ext'] || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const allowedExts = new Set(['mp4', 'webm', 'mov', 'm4v']);
        let ext = allowedExts.has(rawExtHeader) ? rawExtHeader : 'mp4';
        if (contentType.includes('webm')) ext = 'webm';
        else if (contentType.includes('quicktime')) ext = 'mov';
        else if (contentType.includes('mp4')) ext = 'mp4';

        const fileName = `ent_${Date.now()}_${crypto.randomBytes(5).toString('hex')}.${ext}`;
        const resolvedTarget = path.resolve(CUSTOM_ENTRANCES_DIR, fileName);
        if (!resolvedTarget.startsWith(CUSTOM_ENTRANCES_DIR + path.sep)) {
          return res.status(400).json({ error: "مسار الملف غير صالح" });
        }

        fs.writeFileSync(resolvedTarget, rawBuf);
        res.json({ success: true, status: "ok", videoUrl: `/uploads/entrances/${fileName}`, size: rawBuf.length });
      } catch (err) {
        console.error("[Owner Entrance Video Upload Error]:", err);
        res.status(500).json({ error: "تعذر رفع ملف الفيديو على الخادم" });
      }
    }
  );

  app.post("/api/owner/entrances", (req, res) => {
    try {
      if (!verifyCallerPermission(req, 'canManageMedia')) {
        return res.status(403).json({ error: "صلاحية المالك أو المشرف المخوّل مطلوبة لتعديل دخوليات المتجر" });
      }
      const body = req.body || {};
      const name = String(body.name || '').trim().slice(0, 48);
      const videoUrl = String(body.videoUrl || '').trim();
      const previewImage = String(body.previewImage || '').trim();
      const price = Math.max(0, Math.min(99999999, Math.floor(Number(body.price) || 0)));
      const durationDays = Math.max(1, Math.min(365, Math.floor(Number(body.durationDays) || 7)));
      const durationMs = Math.max(3200, Math.min(10000, Math.floor(Number(body.durationMs) || 5500)));
      const tier = body.tier === 'royal' || body.tier === 'legendary' || body.tier === 'epic' ? body.tier : 'legendary';
      const bannerPhrase = String(body.bannerPhrase || `وصل ${name || 'الملك'} بدخولية حصرية فاخرة!`).trim().slice(0, 96);

      if (!name) return res.status(400).json({ error: "يرجى إدخال اسم الدخولية" });
      if (!isSafeEntranceVideoUrl(videoUrl)) return res.status(400).json({ error: "رابط أو ملف الفيديو غير صالح" });
      if (!isSafePreviewImageUrl(previewImage)) return res.status(400).json({ error: "صورة المعاينة غير صالحة" });

      const eff = body.videoEffect || {};
      const allowedModes = new Set(['auto', 'black', 'green', 'white', 'blue', 'none']);
      const bgKeyMode = allowedModes.has(String(eff.bgKeyMode)) ? eff.bgKeyMode : 'auto';
      const cleanEffect = {
        removeBg: eff.removeBg !== false,
        bgKeyMode,
        keyThreshold: Math.max(0.05, Math.min(0.65, Number(eff.keyThreshold) || 0.24)),
        keySmoothness: Math.max(0.04, Math.min(0.45, Number(eff.keySmoothness) || 0.16)),
        edgeFeather: Math.max(0, Math.min(100, Math.floor(Number(eff.edgeFeather ?? 28)))),
        scale: Math.max(0.6, Math.min(1.4, Number(eff.scale) || 1)),
        muteAudio: Boolean(eff.muteAudio),
      };

      const requestedId = typeof body.id === 'string' && /^custom_ent_[a-zA-Z0-9_-]{4,48}$/.test(body.id)
        ? body.id
        : `custom_ent_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

      let persistedPreviewImage = previewImage;
      const dataUriMatch = previewImage.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (dataUriMatch) {
        try {
          const imgExt = dataUriMatch[1] === 'jpeg' ? 'jpg' : dataUriMatch[1];
          const thumbName = `thumb_${requestedId}.${imgExt}`;
          const resolvedThumbPath = path.resolve(CUSTOM_ENTRANCES_DIR, thumbName);
          if (resolvedThumbPath.startsWith(CUSTOM_ENTRANCES_DIR + path.sep)) {
            fs.writeFileSync(resolvedThumbPath, Buffer.from(dataUriMatch[2], 'base64'));
            persistedPreviewImage = `/uploads/entrances/${thumbName}`;
          }
        } catch (thumbErr) {
          console.error("[Owner Entrance Thumb Save Error]:", thumbErr);
        }
      }

      const item: StoreEntranceItem = {
        id: requestedId,
        name,
        subtitle: String(body.subtitle || 'دخولية فيديو حصرية مدمجة بإزالة خلفية وتمويه ناعم').trim().slice(0, 120),
        tier,
        price,
        durationDays,
        isAnimated: true,
        isCustomVideo: true,
        videoUrl,
        videoEffect: cleanEffect,
        durationMs,
        previewImage: persistedPreviewImage,
        soundScene: 'kingset_svga',
        bannerPhrase,
        accentGradient: tier === 'royal'
          ? 'from-amber-300 via-yellow-200 to-amber-400'
          : tier === 'epic'
          ? 'from-cyan-300 via-sky-200 to-amber-200'
          : 'from-amber-400 via-rose-300 to-yellow-200',
        createdAt: Date.now(),
      };

      const existingIdx = customEntrancesStore.findIndex((e) => e.id === item.id);
      if (existingIdx >= 0) {
        customEntrancesStore[existingIdx] = item;
      } else {
        customEntrancesStore.unshift(item);
      }

      saveLocalBackup();
      broadcastCustomEntrances();
      res.json({ success: true, status: "ok", entrance: item, customEntrances: customEntrancesStore });
    } catch (err) {
      console.error("[Owner Entrance Save Error]:", err);
      res.status(500).json({ error: "تعذر حفظ الدخولية" });
    }
  });

  app.delete("/api/owner/entrances/:id", (req, res) => {
    try {
      if (!verifyCallerPermission(req, 'canManageMedia')) {
        return res.status(403).json({ error: "صلاحية المالك أو المشرف المخوّل مطلوبة لحذف الدخوليات" });
      }
      const targetId = String(req.params.id || '').trim();
      const target = customEntrancesStore.find((e) => e.id === targetId);
      if (!target) {
        return res.status(404).json({ error: "الدخولية غير موجودة" });
      }
      customEntrancesStore = customEntrancesStore.filter((e) => e.id !== targetId);

      if (target.videoUrl && target.videoUrl.startsWith('/uploads/entrances/')) {
        const stillReferenced = customEntrancesStore.some((e) => e.videoUrl === target.videoUrl);
        if (!stillReferenced) {
          const baseName = path.basename(target.videoUrl);
          const resolvedFile = path.resolve(CUSTOM_ENTRANCES_DIR, baseName);
          if (resolvedFile.startsWith(CUSTOM_ENTRANCES_DIR + path.sep) && fs.existsSync(resolvedFile)) {
            try { fs.unlinkSync(resolvedFile); } catch {}
          }
        }
      }
      if (target.previewImage && target.previewImage.startsWith('/uploads/entrances/')) {
        const thumbStillRef = customEntrancesStore.some((e) => e.previewImage === target.previewImage);
        if (!thumbStillRef) {
          const thumbBase = path.basename(target.previewImage);
          const resolvedThumb = path.resolve(CUSTOM_ENTRANCES_DIR, thumbBase);
          if (resolvedThumb.startsWith(CUSTOM_ENTRANCES_DIR + path.sep) && fs.existsSync(resolvedThumb)) {
            try { fs.unlinkSync(resolvedThumb); } catch {}
          }
        }
      }

      saveLocalBackup();
      broadcastCustomEntrances();
      res.json({ success: true, status: "ok", customEntrances: customEntrancesStore });
    } catch (err) {
      console.error("[Owner Entrance Delete Error]:", err);
      res.status(500).json({ error: "تعذر حذف الدخولية" });
    }
  });

  app.post("/api/store/purchase", async (req, res) => {
    try {
      const verifiedCaller = getVerifiedCaller(req);
      if (!verifiedCaller) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
      }
      const { itemType, itemId } = req.body || {};
      const targetIdStr = String(verifiedCaller.id);
      const targetIdNum = Number(targetIdStr);

      if (itemType !== 'frame' && itemType !== 'entrance' && itemType !== 'bubble' && itemType !== 'background') {
        return res.status(400).json({ error: "نوع العنصر غير صالح" });
      }

      const itemMeta = resolveStoreItem(itemType, String(itemId || ''));
      if (!itemMeta) {
        return res.status(404).json({ error: "العنصر غير موجود في المتجر" });
      }

      const userIndex = registeredUsersStore.findIndex(
        (u: any) => u && u.user && String(u.user.id) === targetIdStr
      );
      if (userIndex === -1) {
        return res.status(404).json({ error: "لم يتم العثور على الحساب" });
      }

      const targetEntry = registeredUsersStore[userIndex];
      const u = targetEntry.user;
      const ownedFrames: string[] = Array.isArray(u.ownedFrameIds) ? [...u.ownedFrameIds] : [];
      const ownedEntrances: string[] = Array.isArray(u.ownedEntranceIds) ? [...u.ownedEntranceIds] : [];
      const ownedBubbles: string[] = Array.isArray(u.ownedBubbleIds) ? [...u.ownedBubbleIds] : [];
      const ownedBackgrounds: string[] = Array.isArray(u.ownedBackgroundIds) ? [...u.ownedBackgroundIds] : [];

      const alreadyOwned =
        itemType === 'frame'
          ? ownedFrames.some((id: string) => getStoreFrameById(id)?.id === itemMeta.id)
          : itemType === 'entrance'
          ? ownedEntrances.some((id: string) => getStoreEntranceById(id, customEntrancesStore)?.id === itemMeta.id)
          : itemType === 'bubble'
          ? ownedBubbles.includes(itemMeta.id)
          : ownedBackgrounds.includes(itemMeta.id);

      const idemKey = getRequestIdemKey(req);
      let wallet = economyDb.ensureWallet(targetIdNum, getUserSeedCoins(u), getUserSeedDiamonds(u));
      if (!alreadyOwned && itemMeta.price > 0) {
        const tx = economyDb.applyAtomicBatch(
          [{
            userId: targetIdNum,
            currency: 'coins',
            delta: -itemMeta.price,
            reason: `store_purchase:${itemType}`,
            refType: 'store_item',
            refId: itemMeta.id,
            actorUserId: targetIdNum,
            idempotencyKey: idemKey,
            seedCoins: getUserSeedCoins(u),
            seedDiamonds: getUserSeedDiamonds(u),
          }],
          idemKey ? { key: `store:${targetIdNum}:${idemKey}`, userId: targetIdNum, endpoint: '/api/store/purchase' } : undefined
        );
        if (tx.replayed && tx.cachedResponse) return res.json(tx.cachedResponse);
        wallet = tx.wallets.get(targetIdNum)!;
      }

      const nextBal = wallet.coins;
      const now = wallet.updatedAt;

      if (itemType === 'frame') {
        if (!ownedFrames.includes(itemMeta.id)) ownedFrames.push(itemMeta.id);
        u.ownedFrameIds = ownedFrames;
        u.equippedFrameId = itemMeta.id;
      } else if (itemType === 'entrance') {
        if (!ownedEntrances.includes(itemMeta.id)) ownedEntrances.push(itemMeta.id);
        u.ownedEntranceIds = ownedEntrances;
        u.equippedEntranceId = itemMeta.id;
      } else if (itemType === 'bubble') {
        if (!ownedBubbles.includes(itemMeta.id)) ownedBubbles.push(itemMeta.id);
        u.ownedBubbleIds = ownedBubbles;
        u.equippedBubbleId = itemMeta.id;
      } else {
        if (!ownedBackgrounds.includes(itemMeta.id)) ownedBackgrounds.push(itemMeta.id);
        u.ownedBackgroundIds = ownedBackgrounds;
        u.equippedBackgroundId = itemMeta.id;
        syncUserOwnedRoomBackground(targetIdStr, itemMeta.id);
      }

      u.gifts = nextBal;
      u.coins = nextBal;
      u.fishingCoins = nextBal;
      u.fruitCoins = nextBal;
      u.updatedAt = now;
      targetEntry.updatedAt = now;
      registeredUsersStore[userIndex] = { ...normalizeUserEntry(targetEntry), updatedAt: now };

      const savedUser = registeredUsersStore[userIndex].user;
      syncStoreEquipToActiveRooms(targetIdStr, savedUser.equippedFrameId ?? null, savedUser.equippedEntranceId ?? null);
      saveLocalBackup();

      const walletMsg = JSON.stringify({
        type: "user-recharged",
        userId: targetIdNum,
        balance: nextBal,
        updatedAt: now,
        user: savedUser
      });
      for (const [peerWs] of activePeers.entries()) {
        if (peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(walletMsg);
        }
      }

      const storeRespPayload = { status: "ok", balance: nextBal, user: savedUser };
      if (!alreadyOwned && idemKey) {
        economyDb.saveIdempotency(`store:${targetIdNum}:${idemKey}`, targetIdNum, '/api/store/purchase', storeRespPayload);
      }
      res.json(storeRespPayload);
    } catch (err) {
      return sendEconomyTxError(res, err, "حدث خطأ أثناء الشراء");
    }
  });

  const WEEKLY_CHECKIN_REWARDS = [
    { day: 1, coins: 30000 },
    { day: 2, coins: 40000 },
    {
      day: 3,
      coins: 0,
      frameId: 'svga_silver_halo',
      itemLabel: 'أجنحة الكريستال',
    },
    { day: 4, coins: 45000 },
    {
      day: 5,
      coins: 50000,
      entranceId: 'ent_crimson_ferrari',
      itemLabel: 'فيراري القرمزية',
    },
    {
      day: 6,
      coins: 60000,
      backgroundId: 'bg_starry_night',
      itemLabel: 'ليلة النجوم',
    },
    {
      day: 7,
      coins: 70000,
      frameId: 'svga_celestial_ribbon',
      entranceId: 'ent_billionaire_heli',
      itemLabel: 'إطار وهليكوبتر',
    },
  ] as const;

  function computeWeeklyCheckInState(u: any) {
    const todayKey = getServerDateKey();
    const yesterdayKey = getPrevServerDateKey();
    const lastDateKey = typeof u?.weeklyCheckInLastDateKey === 'string' ? u.weeklyCheckInLastDateKey : '';
    const storedStreak = Math.max(0, Math.min(7, Math.floor(Number(u?.weeklyCheckInStreak || 0))));
    const claimedToday = Boolean(lastDateKey && lastDateKey === todayKey);

    let effectiveStreak = 0;
    let nextClaimDay = 1;
    if (claimedToday) {
      effectiveStreak = Math.max(1, storedStreak || 1);
      nextClaimDay = effectiveStreak;
    } else if (lastDateKey === yesterdayKey && storedStreak >= 1 && storedStreak < 7) {
      effectiveStreak = storedStreak;
      nextClaimDay = storedStreak + 1;
    } else {
      effectiveStreak = 0;
      nextClaimDay = 1;
    }

    return {
      todayKey,
      lastDateKey,
      claimedToday,
      streakDays: effectiveStreak,
      nextClaimDay,
      totalDays: Math.max(0, Math.floor(Number(u?.weeklyCheckInTotalDays || 0))),
    };
  }

  app.get("/api/users/:userId/weekly-checkin", (req, res) => {
    try {
      const targetIdStr = String(req.params.userId || '').trim();
      const entry = registeredUsersStore.find(
        (u: any) => u && u.user && String(u.user.id) === targetIdStr
      );
      if (!entry?.user) {
        return res.status(404).json({ error: "لم يتم العثور على الحساب" });
      }
      const state = computeWeeklyCheckInState(entry.user);
      return res.json({ status: "ok", ...state });
    } catch (err) {
      console.error("[Weekly Check-In Status Error]:", err);
      return res.status(500).json({ error: "تعذر جلب حالة التسجيل الأسبوعي" });
    }
  });

  app.post("/api/users/:userId/weekly-checkin/claim", (req, res) => {
    try {
      const verifiedCaller = getVerifiedCaller(req);
      if (!verifiedCaller) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
      }
      const targetIdStr = String(req.params.userId || '').trim();
      const targetIdNum = Number(targetIdStr);
      if (!targetIdStr || isNaN(targetIdNum) || targetIdNum <= 0) {
        return res.status(400).json({ error: "الآيدي غير صالح" });
      }
      if (String(verifiedCaller.id) !== targetIdStr && !verifyOwnerCaller(req)) {
        return res.status(403).json({ error: "غير مصرح باستلام مكافأة هذا الحساب" });
      }

      const userIndex = registeredUsersStore.findIndex(
        (u: any) => u && u.user && String(u.user.id) === targetIdStr
      );
      if (userIndex === -1) {
        return res.status(404).json({ error: "لم يتم العثور على الحساب" });
      }

      const targetEntry = registeredUsersStore[userIndex];
      const u = targetEntry.user;
      const before = computeWeeklyCheckInState(u);

      if (before.claimedToday) {
        return res.json({
          status: "already_claimed",
          alreadyClaimed: true,
          ...before,
          user: u,
        });
      }

      const dayNum = before.nextClaimDay;
      const reward = WEEKLY_CHECKIN_REWARDS.find((r) => r.day === dayNum) || WEEKLY_CHECKIN_REWARDS[0];
      const checkinIdem = `weekly_checkin:${targetIdNum}:${before.todayKey}`;
      const tx = economyDb.applyAtomicBatch(
        [{
          userId: targetIdNum,
          currency: 'coins',
          delta: Math.max(0, Math.floor(Number(reward.coins) || 0)),
          reason: 'weekly_checkin_reward',
          refType: 'checkin',
          refId: `${before.todayKey}:d${dayNum}`,
          actorUserId: targetIdNum,
          idempotencyKey: checkinIdem,
          seedCoins: getUserSeedCoins(u),
          seedDiamonds: getUserSeedDiamonds(u),
        }],
        { key: checkinIdem, userId: targetIdNum, endpoint: '/api/users/:userId/weekly-checkin/claim' }
      );
      if (tx.replayed && tx.cachedResponse) return res.json(tx.cachedResponse);
      const w = tx.wallets.get(targetIdNum)!;
      const now = w.updatedAt;
      const nextBal = w.coins;

      u.gifts = nextBal;
      u.coins = nextBal;
      u.fishingCoins = nextBal;
      u.fruitCoins = nextBal;

      const ownedFrames: string[] = Array.isArray(u.ownedFrameIds) ? [...u.ownedFrameIds] : [];
      const ownedEntrances: string[] = Array.isArray(u.ownedEntranceIds) ? [...u.ownedEntranceIds] : [];
      const ownedBackgrounds: string[] = Array.isArray(u.ownedBackgroundIds) ? [...u.ownedBackgroundIds] : [];

      if ('frameId' in reward && reward.frameId && !ownedFrames.includes(reward.frameId)) {
        ownedFrames.push(reward.frameId);
      }
      if ('entranceId' in reward && reward.entranceId && !ownedEntrances.includes(reward.entranceId)) {
        ownedEntrances.push(reward.entranceId);
      }
      if ('backgroundId' in reward && reward.backgroundId) {
        if (!ownedBackgrounds.includes(reward.backgroundId)) {
          ownedBackgrounds.push(reward.backgroundId);
        }
        syncUserOwnedRoomBackground(targetIdStr, reward.backgroundId);
      }

      u.ownedFrameIds = ownedFrames;
      u.ownedEntranceIds = ownedEntrances;
      u.ownedBackgroundIds = ownedBackgrounds;
      u.weeklyCheckInStreak = dayNum;
      u.weeklyCheckInLastDateKey = before.todayKey;
      u.weeklyCheckInTotalDays = before.totalDays + 1;
      u.updatedAt = now;
      targetEntry.updatedAt = now;

      registeredUsersStore[userIndex] = { ...normalizeUserEntry(targetEntry), updatedAt: now };
      const savedUser = registeredUsersStore[userIndex].user;
      saveLocalBackup();

      const walletMsg = JSON.stringify({
        type: "user-recharged",
        userId: targetIdNum,
        balance: nextBal,
        updatedAt: now,
        user: savedUser,
      });
      for (const [peerWs] of activePeers.entries()) {
        if (peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(walletMsg);
        }
      }

      const after = computeWeeklyCheckInState(savedUser);
      const checkinRespPayload = {
        status: "ok",
        claimedDay: dayNum,
        reward,
        balance: nextBal,
        ...after,
        user: savedUser,
      };
      economyDb.saveIdempotency(checkinIdem, targetIdNum, '/api/users/:userId/weekly-checkin/claim', checkinRespPayload);
      return res.json(checkinRespPayload);
    } catch (err) {
      return sendEconomyTxError(res, err, "حدث خطأ أثناء استلام مكافأة التسجيل اليومي");
    }
  });

  app.post("/api/store/equip", async (req, res) => {
    try {
      const verifiedCaller = getVerifiedCaller(req);
      if (!verifiedCaller) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
      }
      const { itemType, itemId } = req.body || {};
      const targetIdStr = String(verifiedCaller.id).trim();
      const targetIdNum = Number(targetIdStr);

      if (!targetIdStr || isNaN(targetIdNum) || targetIdNum <= 0) {
        return res.status(400).json({ error: "الآيدي غير صالح" });
      }
      if (itemType !== 'frame' && itemType !== 'entrance' && itemType !== 'bubble' && itemType !== 'background') {
        return res.status(400).json({ error: "نوع العنصر غير صالح" });
      }

      const userIndex = registeredUsersStore.findIndex(
        (u: any) => u && u.user && String(u.user.id) === targetIdStr
      );
      if (userIndex === -1) {
        return res.status(404).json({ error: "لم يتم العثور على الحساب" });
      }

      const targetEntry = registeredUsersStore[userIndex];
      const u = targetEntry.user;
      const cleanId = typeof itemId === 'string' && itemId.trim() ? itemId.trim() : null;

      if (cleanId) {
        if (itemType === 'frame') {
          const frameMeta = getStoreFrameById(cleanId);
          if (!frameMeta) return res.status(404).json({ error: "الإطار غير موجود" });
          const hasFrame = Array.isArray(u.ownedFrameIds) && u.ownedFrameIds.some((id: string) => getStoreFrameById(id)?.id === frameMeta.id);
          if (!hasFrame) {
            return res.status(403).json({ error: "يجب شراء الإطار أولاً" });
          }
          u.equippedFrameId = frameMeta.id;
        } else if (itemType === 'entrance') {
          const entMeta = getStoreEntranceById(cleanId, customEntrancesStore);
          if (!entMeta) return res.status(404).json({ error: "الدخولية غير موجودة" });
          const hasEntrance = Array.isArray(u.ownedEntranceIds) && u.ownedEntranceIds.some((id: string) => getStoreEntranceById(id, customEntrancesStore)?.id === entMeta.id);
          if (!hasEntrance) {
            return res.status(403).json({ error: "يجب شراء الدخولية أولاً" });
          }
          u.equippedEntranceId = entMeta.id;
        } else if (itemType === 'bubble') {
          if (!getStoreBubbleById(cleanId)) return res.status(404).json({ error: "الفقاعة غير موجودة" });
          if (!Array.isArray(u.ownedBubbleIds) || !u.ownedBubbleIds.includes(cleanId)) {
            return res.status(403).json({ error: "يجب شراء الفقاعة أولاً" });
          }
          u.equippedBubbleId = cleanId;
        } else {
          if (!getStoreBackgroundById(cleanId)) return res.status(404).json({ error: "الخلفية غير موجودة" });
          if (!Array.isArray(u.ownedBackgroundIds) || !u.ownedBackgroundIds.includes(cleanId)) {
            return res.status(403).json({ error: "يجب شراء الخلفية أولاً" });
          }
          u.equippedBackgroundId = cleanId;
          syncUserOwnedRoomBackground(targetIdStr, cleanId);
        }
      } else {
        if (itemType === 'frame') u.equippedFrameId = null;
        else if (itemType === 'entrance') u.equippedEntranceId = null;
        else if (itemType === 'bubble') u.equippedBubbleId = null;
        else {
          u.equippedBackgroundId = null;
          syncUserOwnedRoomBackground(targetIdStr, null);
        }
      }

      const now = Date.now();
      u.updatedAt = now;
      targetEntry.updatedAt = now;
      registeredUsersStore[userIndex] = { ...normalizeUserEntry(targetEntry), updatedAt: now };

      const savedUser = registeredUsersStore[userIndex].user;
      syncStoreEquipToActiveRooms(targetIdStr, savedUser.equippedFrameId ?? null, savedUser.equippedEntranceId ?? null);
      saveLocalBackup();

      const walletMsg = JSON.stringify({
        type: "user-recharged",
        userId: targetIdNum,
        balance: savedUser.gifts,
        updatedAt: now,
        user: savedUser
      });
      for (const [peerWs] of activePeers.entries()) {
        if (peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(walletMsg);
        }
      }

      res.json({ status: "ok", user: savedUser });
    } catch (err) {
      console.error("[Store Equip Error]:", err);
      res.status(500).json({ error: "حدث خطأ أثناء تحديث التجهيز" });
    }
  });

  app.post("/api/vip/purchase", async (req, res) => {
    try {
      const verifiedCaller = getVerifiedCaller(req);
      if (!verifiedCaller) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
      }
      const { vipLevel } = req.body || {};
      const targetIdStr = String(verifiedCaller.id);
      const targetIdNum = Number(targetIdStr);
      const levelNum = Number(vipLevel);

      const tier = getVipTierByLevel(levelNum);
      if (!tier) {
        return res.status(404).json({ error: "رتبة VIP المطلوبة غير موجودة" });
      }

      const userIndex = registeredUsersStore.findIndex(
        (u: any) => u && u.user && String(u.user.id) === targetIdStr
      );
      if (userIndex === -1) {
        return res.status(404).json({ error: "لم يتم العثور على الحساب" });
      }

      const targetEntry = registeredUsersStore[userIndex];
      const u = targetEntry.user;
      const now = Date.now();
      const ownedVipLevels: number[] = Array.isArray(u.ownedVipLevels) ? [...u.ownedVipLevels] : [];
      const currentExp = typeof u.vipExpiresAt === 'number' ? u.vipExpiresAt : 0;
      const isAlreadyOwnedAndActive = ownedVipLevels.includes(tier.level) && currentExp > now;

      const idemKey = getRequestIdemKey(req);
      let wallet = economyDb.ensureWallet(targetIdNum, getUserSeedCoins(u), getUserSeedDiamonds(u));
      if (!isAlreadyOwnedAndActive && tier.price > 0) {
        const tx = economyDb.applyAtomicBatch(
          [{
            userId: targetIdNum,
            currency: 'coins',
            delta: -tier.price,
            reason: `vip_purchase:lv${tier.level}`,
            refType: 'vip',
            refId: String(tier.level),
            actorUserId: targetIdNum,
            idempotencyKey: idemKey,
            seedCoins: getUserSeedCoins(u),
            seedDiamonds: getUserSeedDiamonds(u),
          }],
          idemKey ? { key: `vip:${targetIdNum}:${idemKey}`, userId: targetIdNum, endpoint: '/api/vip/purchase' } : undefined
        );
        if (tx.replayed && tx.cachedResponse) return res.json(tx.cachedResponse);
        wallet = tx.wallets.get(targetIdNum)!;
      }

      const nextBal = wallet.coins;
      if (!ownedVipLevels.includes(tier.level)) ownedVipLevels.push(tier.level);

      const ownedFrames: string[] = Array.isArray(u.ownedFrameIds) ? [...u.ownedFrameIds] : [];
      const ownedEntrances: string[] = Array.isArray(u.ownedEntranceIds) ? [...u.ownedEntranceIds] : [];
      const ownedBubbles: string[] = Array.isArray(u.ownedBubbleIds) ? [...u.ownedBubbleIds] : [];

      if (!ownedFrames.includes(tier.frame.id)) ownedFrames.push(tier.frame.id);
      if (!ownedEntrances.includes(tier.entrance.id)) ownedEntrances.push(tier.entrance.id);
      if (!ownedBubbles.includes(tier.bubble.id)) ownedBubbles.push(tier.bubble.id);

      const durationMs = tier.durationDays * 24 * 60 * 60 * 1000;
      const nextExpiresAt = Math.max(currentExp, now) > now && u.vipLevel === tier.level
        ? currentExp
        : now + durationMs;

      u.ownedVipLevels = ownedVipLevels;
      u.vipLevel = tier.level;
      u.vipExpiresAt = Math.max(currentExp, nextExpiresAt);
      u.ownedFrameIds = ownedFrames;
      u.ownedEntranceIds = ownedEntrances;
      u.ownedBubbleIds = ownedBubbles;
      u.equippedFrameId = tier.frame.id;
      u.equippedEntranceId = tier.entrance.id;
      u.equippedBubbleId = tier.bubble.id;
      u.gifts = nextBal;
      u.coins = nextBal;
      u.fishingCoins = nextBal;
      u.fruitCoins = nextBal;
      u.updatedAt = now;
      targetEntry.updatedAt = now;

      registeredUsersStore[userIndex] = { ...normalizeUserEntry(targetEntry), updatedAt: now };
      const savedUser = registeredUsersStore[userIndex].user;

      syncStoreEquipToActiveRooms(targetIdStr, savedUser.equippedFrameId ?? null, savedUser.equippedEntranceId ?? null);
      saveLocalBackup();

      const walletMsg = JSON.stringify({
        type: "user-recharged",
        userId: targetIdNum,
        balance: nextBal,
        updatedAt: now,
        user: savedUser
      });
      for (const [peerWs] of activePeers.entries()) {
        if (peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(walletMsg);
        }
      }

      const vipRespPayload = { status: "ok", balance: nextBal, user: savedUser };
      if (!isAlreadyOwnedAndActive && idemKey) {
        economyDb.saveIdempotency(`vip:${targetIdNum}:${idemKey}`, targetIdNum, '/api/vip/purchase', vipRespPayload);
      }
      res.json(vipRespPayload);
    } catch (err) {
      return sendEconomyTxError(res, err, "حدث خطأ أثناء تفعيل اشتراك VIP");
    }
  });

  app.post("/api/vip/activate", async (req, res) => {
    try {
      const verifiedCaller = getVerifiedCaller(req);
      if (!verifiedCaller) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
      }
      const { vipLevel } = req.body || {};
      const targetIdStr = String(verifiedCaller.id).trim();
      const targetIdNum = Number(targetIdStr);
      const levelNum = Number(vipLevel);

      if (!targetIdStr || isNaN(targetIdNum) || targetIdNum <= 0) {
        return res.status(400).json({ error: "الآيدي غير صالح" });
      }
      const tier = getVipTierByLevel(levelNum);
      if (!tier) {
        return res.status(404).json({ error: "رتبة VIP المطلوبة غير موجودة" });
      }

      const userIndex = registeredUsersStore.findIndex(
        (u: any) => u && u.user && String(u.user.id) === targetIdStr
      );
      if (userIndex === -1) {
        return res.status(404).json({ error: "لم يتم العثور على الحساب" });
      }

      const targetEntry = registeredUsersStore[userIndex];
      const u = targetEntry.user;
      const now = Date.now();
      const ownedVipLevels: number[] = Array.isArray(u.ownedVipLevels) ? [...u.ownedVipLevels] : [];
      const currentExp = typeof u.vipExpiresAt === 'number' ? u.vipExpiresAt : 0;

      if (!ownedVipLevels.includes(tier.level) || (currentExp > 0 && currentExp <= now)) {
        return res.status(403).json({ error: "يجب الاشتراك في هذه الرتبة أولاً" });
      }

      const ownedFrames: string[] = Array.isArray(u.ownedFrameIds) ? [...u.ownedFrameIds] : [];
      const ownedEntrances: string[] = Array.isArray(u.ownedEntranceIds) ? [...u.ownedEntranceIds] : [];
      const ownedBubbles: string[] = Array.isArray(u.ownedBubbleIds) ? [...u.ownedBubbleIds] : [];

      if (!ownedFrames.includes(tier.frame.id)) ownedFrames.push(tier.frame.id);
      if (!ownedEntrances.includes(tier.entrance.id)) ownedEntrances.push(tier.entrance.id);
      if (!ownedBubbles.includes(tier.bubble.id)) ownedBubbles.push(tier.bubble.id);

      u.vipLevel = tier.level;
      u.ownedFrameIds = ownedFrames;
      u.ownedEntranceIds = ownedEntrances;
      u.ownedBubbleIds = ownedBubbles;
      u.equippedFrameId = tier.frame.id;
      u.equippedEntranceId = tier.entrance.id;
      u.equippedBubbleId = tier.bubble.id;
      u.updatedAt = now;
      targetEntry.updatedAt = now;

      registeredUsersStore[userIndex] = { ...normalizeUserEntry(targetEntry), updatedAt: now };
      const savedUser = registeredUsersStore[userIndex].user;

      syncStoreEquipToActiveRooms(targetIdStr, savedUser.equippedFrameId ?? null, savedUser.equippedEntranceId ?? null);
      saveLocalBackup();

      const walletMsg = JSON.stringify({
        type: "user-recharged",
        userId: targetIdNum,
        balance: savedUser.gifts,
        updatedAt: now,
        user: savedUser
      });
      for (const [peerWs] of activePeers.entries()) {
        if (peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(walletMsg);
        }
      }

      res.json({ status: "ok", user: savedUser });
    } catch (err) {
      console.error("[VIP Activate Error]:", err);
      res.status(500).json({ error: "حدث خطأ أثناء تبديل رتبة VIP" });
    }
  });

  app.post("/api/store/gift", async (req, res) => {
    try {
      const verifiedCaller = getVerifiedCaller(req);
      if (!verifiedCaller) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
      }
      const { recipientId, itemType, itemId } = req.body || {};
      const senderIdStr = String(verifiedCaller.id);
      const recipientIdStr = String(recipientId || '').trim();
      const senderIdNum = Number(senderIdStr);
      const recipientIdNum = Number(recipientIdStr);

      if (!recipientIdStr || isNaN(recipientIdNum) || recipientIdNum <= 0) {
        return res.status(400).json({ error: "آيدي المستلم غير صالح" });
      }
      if (senderIdStr === recipientIdStr) {
        return res.status(400).json({ error: "لا يمكنك إرسال هدية إلى حسابك، اختر شراءً بدلاً من ذلك" });
      }
      if (itemType !== 'frame' && itemType !== 'entrance' && itemType !== 'bubble' && itemType !== 'background') {
        return res.status(400).json({ error: "نوع العنصر غير صالح" });
      }

      const itemMeta = resolveStoreItem(itemType, String(itemId || ''));
      if (!itemMeta) {
        return res.status(404).json({ error: "العنصر غير موجود في المتجر" });
      }

      const senderIdx = registeredUsersStore.findIndex(
        (u: any) => u && u.user && String(u.user.id) === senderIdStr
      );
      if (senderIdx === -1) {
        return res.status(404).json({ error: "لم يتم العثور على حسابك" });
      }

      const recipientIdx = registeredUsersStore.findIndex(
        (u: any) => u && u.user && String(u.user.id) === recipientIdStr
      );
      if (recipientIdx === -1) {
        return res.status(404).json({ error: "لم يتم العثور على حساب المستلم" });
      }

      const senderEntry = registeredUsersStore[senderIdx];
      const recipientEntry = registeredUsersStore[recipientIdx];
      const sUser = senderEntry.user;
      const rUser = recipientEntry.user;

      const idemKey = getRequestIdemKey(req);
      const tx = economyDb.applyAtomicBatch(
        [{
          userId: senderIdNum,
          currency: 'coins',
          delta: -itemMeta.price,
          reason: `store_gift:${itemType}`,
          refType: 'store_item',
          refId: itemMeta.id,
          actorUserId: senderIdNum,
          idempotencyKey: idemKey,
          seedCoins: getUserSeedCoins(sUser),
          seedDiamonds: getUserSeedDiamonds(sUser),
          meta: { recipientId: recipientIdNum },
        }],
        idemKey ? { key: `storegift:${senderIdNum}:${idemKey}`, userId: senderIdNum, endpoint: '/api/store/gift' } : undefined
      );
      if (tx.replayed && tx.cachedResponse) return res.json(tx.cachedResponse);
      const sw = tx.wallets.get(senderIdNum)!;
      const now = sw.updatedAt;
      const nextSenderBal = sw.coins;
      sUser.gifts = nextSenderBal;
      sUser.coins = nextSenderBal;
      sUser.fishingCoins = nextSenderBal;
      sUser.fruitCoins = nextSenderBal;
      sUser.updatedAt = now;
      senderEntry.updatedAt = now;

      if (itemType === 'frame') {
        const list: string[] = Array.isArray(rUser.ownedFrameIds) ? [...rUser.ownedFrameIds] : [];
        if (!list.includes(itemMeta.id)) list.push(itemMeta.id);
        rUser.ownedFrameIds = list;
        if (!rUser.equippedFrameId) rUser.equippedFrameId = itemMeta.id;
      } else if (itemType === 'entrance') {
        const list: string[] = Array.isArray(rUser.ownedEntranceIds) ? [...rUser.ownedEntranceIds] : [];
        if (!list.includes(itemMeta.id)) list.push(itemMeta.id);
        rUser.ownedEntranceIds = list;
        if (!rUser.equippedEntranceId) rUser.equippedEntranceId = itemMeta.id;
      } else if (itemType === 'bubble') {
        const list: string[] = Array.isArray(rUser.ownedBubbleIds) ? [...rUser.ownedBubbleIds] : [];
        if (!list.includes(itemMeta.id)) list.push(itemMeta.id);
        rUser.ownedBubbleIds = list;
        if (!rUser.equippedBubbleId) rUser.equippedBubbleId = itemMeta.id;
      } else {
        const list: string[] = Array.isArray(rUser.ownedBackgroundIds) ? [...rUser.ownedBackgroundIds] : [];
        if (!list.includes(itemMeta.id)) list.push(itemMeta.id);
        rUser.ownedBackgroundIds = list;
      }

      rUser.updatedAt = now;
      recipientEntry.updatedAt = now;

      registeredUsersStore[senderIdx] = { ...normalizeUserEntry(senderEntry), updatedAt: now };
      registeredUsersStore[recipientIdx] = { ...normalizeUserEntry(recipientEntry), updatedAt: now };

      const savedSender = registeredUsersStore[senderIdx].user;
      const savedRecipient = registeredUsersStore[recipientIdx].user;
      syncStoreEquipToActiveRooms(
        recipientIdStr,
        savedRecipient.equippedFrameId ?? null,
        savedRecipient.equippedEntranceId ?? null
      );
      saveLocalBackup();

      const senderMsg = JSON.stringify({
        type: "user-recharged",
        userId: senderIdNum,
        balance: nextSenderBal,
        updatedAt: now,
        user: savedSender
      });
      const recipientMsg = JSON.stringify({
        type: "user-recharged",
        userId: recipientIdNum,
        balance: savedRecipient.gifts,
        updatedAt: now,
        user: savedRecipient
      });
      for (const [peerWs] of activePeers.entries()) {
        if (peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(senderMsg);
          peerWs.send(recipientMsg);
        }
      }

      const storeGiftRespPayload = {
        status: "ok",
        balance: nextSenderBal,
        sender: savedSender,
        recipientName: savedRecipient.name || `ID ${recipientIdStr}`,
      };
      if (idemKey) {
        economyDb.saveIdempotency(`storegift:${senderIdNum}:${idemKey}`, senderIdNum, '/api/store/gift', storeGiftRespPayload);
      }
      res.json(storeGiftRespPayload);
    } catch (err) {
      return sendEconomyTxError(res, err, "حدث خطأ أثناء إرسال الهدية");
    }
  });

  // Assign / Update Staff Role, Permissions, Exclusive Frames & Badges (Owner or Super Admin with canManageAdmins)
  app.post("/api/staff/manage", async (req, res) => {
    try {
      const isOwnerCaller = verifyOwnerCaller(req);
      const caller = getCallerUser(req);
      const canManageAdmins = isOwnerCaller || hasStaffPermission(caller, 'canManageAdmins');

      if (!canManageAdmins || !caller) {
        return res.status(403).json({ error: "صلاحية المالك أو السوبر أدمن المخوّل مطلوبة لإدارة طاقم الإشراف" });
      }

      const {
        targetUserId,
        role: requestedRole,
        adminPermissions: requestedPermissions,
        ownedStaffFrameIds: requestedStaffFrames,
        equipFrameId,
        ownedStaffBadgeIds: requestedStaffBadges,
        staffBadgeId: requestedActiveBadgeId,
      } = req.body || {};

      const targetIdStr = String(targetUserId || '').trim();
      const targetIdNum = Number(targetIdStr);
      if (!targetIdStr || isNaN(targetIdNum) || targetIdNum <= 0) {
        return res.status(400).json({ error: "آيدي الحساب المطلوب غير صالح" });
      }
      if (targetIdNum === OWNER_USER_ID && !isOwnerCaller) {
        return res.status(403).json({ error: "لا يمكن تعديل حساب المالك الأعلى" });
      }

      const userIndex = registeredUsersStore.findIndex(
        (u: any) => u && u.user && Number(u.user.id) === targetIdNum
      );
      if (userIndex === -1) {
        return res.status(404).json({ error: "لم يتم العثور على الحساب المطلوب" });
      }

      const targetEntry = registeredUsersStore[userIndex];
      if (!isOwnerCaller && !canCallerActOnTarget(caller, targetEntry.user)) {
        return res.status(403).json({ error: "لا تملك صلاحية تعديل حساب من نفس الرتبة أو أعلى" });
      }

      const nextRoleRaw = targetIdNum === OWNER_USER_ID
        ? 'owner'
        : requestedRole === 'super_admin' || requestedRole === 'admin' || requestedRole === 'user'
        ? requestedRole
        : getUserStaffRole(targetEntry.user);

      if (!isOwnerCaller && nextRoleRaw === 'super_admin') {
        return res.status(403).json({ error: "تعيين رتبة سوبر أدمن متاح للمالك فقط" });
      }
      const nextRole = targetIdNum === OWNER_USER_ID
        ? 'owner'
        : nextRoleRaw === 'owner'
        ? getUserStaffRole(targetEntry.user)
        : nextRoleRaw;

      const prevStaffFrames: string[] = Array.isArray(targetEntry.user.ownedStaffFrameIds)
        ? [...targetEntry.user.ownedStaffFrameIds]
        : [];

      const now = Date.now();
      targetEntry.updatedAt = now;
      targetEntry.user.role = nextRole;
      targetEntry.user.staffGrantedBy = Number(caller.id);
      targetEntry.user.staffGrantedAt = now;

      if (nextRole === 'user' && targetIdNum !== OWNER_USER_ID) {
        targetEntry.user.adminPermissions = {};
        targetEntry.user.staffBadgeId = null;
        targetEntry.user.ownedStaffBadgeIds = [];
        targetEntry.user.ownedStaffFrameIds = [];
        const prevSet = new Set(prevStaffFrames);
        const filteredFrames = (Array.isArray(targetEntry.user.ownedFrameIds) ? targetEntry.user.ownedFrameIds : []).filter(
          (fid: string) => !prevSet.has(fid) && !fid.startsWith('staff_')
        );
        targetEntry.user.ownedFrameIds = filteredFrames;
        if (
          targetEntry.user.equippedFrameId &&
          (prevSet.has(targetEntry.user.equippedFrameId) || String(targetEntry.user.equippedFrameId).startsWith('staff_'))
        ) {
          targetEntry.user.equippedFrameId = null;
        }
      } else {
        const sanitizedPerms = normalizeAdminPermissions(
          nextRole,
          requestedPermissions !== undefined ? requestedPermissions : targetEntry.user.adminPermissions
        );
        if (!isOwnerCaller) {
          sanitizedPerms.canManageAdmins = false;
          sanitizedPerms.canRechargeCoins = false;
        }
        targetEntry.user.adminPermissions = sanitizedPerms;

        // Staff Frames Update
        const nextStaffFrames: string[] = Array.isArray(requestedStaffFrames)
          ? Array.from(new Set(requestedStaffFrames.filter((id: any) => typeof id === 'string' && ALL_STAFF_FRAME_IDS.has(id))))
          : prevStaffFrames;
        targetEntry.user.ownedStaffFrameIds = nextStaffFrames;

        const nextStaffFrameSet = new Set(nextStaffFrames);
        const removedStaffFrames = new Set(prevStaffFrames.filter((id) => !nextStaffFrameSet.has(id)));
        const existingOwnedFrames: string[] = Array.isArray(targetEntry.user.ownedFrameIds)
          ? [...targetEntry.user.ownedFrameIds]
          : [];
        targetEntry.user.ownedFrameIds = Array.from(
          new Set([
            ...existingOwnedFrames.filter((fid) => !removedStaffFrames.has(fid)),
            ...nextStaffFrames,
          ])
        );

        if (equipFrameId !== undefined) {
          if (typeof equipFrameId === 'string' && equipFrameId.trim()) {
            const cleanEquip = equipFrameId.trim();
            if (ALL_STAFF_FRAME_IDS.has(cleanEquip)) {
              if (!targetEntry.user.ownedStaffFrameIds.includes(cleanEquip)) {
                targetEntry.user.ownedStaffFrameIds.push(cleanEquip);
              }
              if (!targetEntry.user.ownedFrameIds.includes(cleanEquip)) {
                targetEntry.user.ownedFrameIds.push(cleanEquip);
              }
            }
            targetEntry.user.equippedFrameId = cleanEquip;
          } else {
            targetEntry.user.equippedFrameId = null;
          }
        } else if (
          targetEntry.user.equippedFrameId &&
          removedStaffFrames.has(targetEntry.user.equippedFrameId)
        ) {
          targetEntry.user.equippedFrameId = nextStaffFrames[0] || null;
        }

        // Staff Badges Update
        const prevStaffBadges: string[] = Array.isArray(targetEntry.user.ownedStaffBadgeIds)
          ? [...targetEntry.user.ownedStaffBadgeIds]
          : [];
        const nextStaffBadges: string[] = Array.isArray(requestedStaffBadges)
          ? Array.from(new Set(requestedStaffBadges.filter((id: any) => typeof id === 'string' && ALL_STAFF_BADGE_IDS.has(id))))
          : prevStaffBadges;

        if (requestedActiveBadgeId !== undefined) {
          const cleanBadge = typeof requestedActiveBadgeId === 'string' && ALL_STAFF_BADGE_IDS.has(requestedActiveBadgeId.trim())
            ? requestedActiveBadgeId.trim()
            : null;
          if (cleanBadge && !nextStaffBadges.includes(cleanBadge)) {
            nextStaffBadges.push(cleanBadge);
          }
          targetEntry.user.staffBadgeId = cleanBadge;
        } else if (targetEntry.user.staffBadgeId && !nextStaffBadges.includes(targetEntry.user.staffBadgeId)) {
          targetEntry.user.staffBadgeId = nextStaffBadges[0] || null;
        }
        targetEntry.user.ownedStaffBadgeIds = nextStaffBadges;
      }

      targetEntry.user.updatedAt = now;
      registeredUsersStore[userIndex] = { ...normalizeUserEntry(targetEntry), updatedAt: now };
      const savedUser = registeredUsersStore[userIndex].user;

      syncStoreEquipToActiveRooms(
        targetIdStr,
        savedUser.equippedFrameId ?? null,
        savedUser.equippedEntranceId ?? null,
        {
          role: savedUser.role,
          staffBadgeId: savedUser.staffBadgeId ?? null,
          ownedStaffBadgeIds: Array.isArray(savedUser.ownedStaffBadgeIds) ? savedUser.ownedStaffBadgeIds : [],
        }
      );
      saveLocalBackup();

      const walletAndStaffMsg = JSON.stringify({
        type: "user-recharged",
        userId: targetIdNum,
        balance: savedUser.gifts,
        updatedAt: now,
        user: savedUser,
      });
      const staffEventMsg = JSON.stringify({
        type: "staff-updated",
        userId: targetIdNum,
        user: savedUser,
        updatedAt: now,
      });
      for (const [peerWs] of activePeers.entries()) {
        if (peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(walletAndStaffMsg);
          peerWs.send(staffEventMsg);
        }
      }

      res.json({
        status: "ok",
        user: savedUser,
        registeredUsers: getPublicRegisteredUsersList(registeredUsersStore),
      });
    } catch (err: any) {
      console.error("[Staff Manage Error]:", err);
      res.status(500).json({ error: "تعذر تحديث صلاحيات أو مظهر المشرف", details: err?.message || String(err) });
    }
  });

  // =========================================================================
  // RECHARGE AGENCY SYSTEM (Owner Activation, Stock Top-up & Agent Transfers)
  // =========================================================================

  // Public directory of active authorized recharge agents (shown in Wallet Modal)
  app.get("/api/agency/agents", (_req, res) => {
    try {
      const agents = getDeduplicatedUsers(registeredUsersStore)
        .filter((entry: any) => {
          const u = entry?.user;
          if (!u || !u.isRechargeAgent) return false;
          if (u.isBanned || bannedUsersStore.includes(String(u.id))) return false;
          return true;
        })
        .sort((a: any, b: any) => {
          const aTime = Number(a?.user?.rechargeAgencyGrantedAt || 0);
          const bTime = Number(b?.user?.rechargeAgencyGrantedAt || 0);
          return bTime - aTime;
        })
        .map((entry: any) => {
          const u = entry.user;
          return {
            id: Number(u.id),
            name: String(u.name || `وكيل #${u.id}`),
            avatar: String(u.avatar || ''),
            level: Number(u.level || 1),
            country: String(u.country || ''),
            vipLevel: Number(u.vipLevel || 0),
            equippedFrameId: u.equippedFrameId ?? null,
            isRechargeAgent: true,
            rechargeAgencyNote: typeof u.rechargeAgencyNote === 'string' ? u.rechargeAgencyNote : '',
          };
        });
      res.json({ status: "ok", agents });
    } catch (err: any) {
      res.status(500).json({ error: "تعذر جلب قائمة وكلاء الشحن", details: err?.message || String(err) });
    }
  });

  // Owner-only: Full list of recharge agents (including agency stock & recent logs)
  app.get("/api/owner/recharge-agency/agents", (req, res) => {
    if (!verifyOwnerCaller(req)) {
      return res.status(403).json({ error: "صلاحية المالك مطلوبة لعرض تفاصيل وكالات الشحن" });
    }
    const agents = getDeduplicatedUsers(registeredUsersStore)
      .filter((entry: any) => Boolean(entry?.user?.isRechargeAgent || Number(entry?.user?.rechargeAgencyBalance || 0) > 0 || (Array.isArray(entry?.user?.rechargeAgencyLogs) && entry.user.rechargeAgencyLogs.length > 0)))
      .map((entry: any) => sanitizePublicUserEntry(entry, String(OWNER_USER_ID)));
    res.json({ status: "ok", agents });
  });

  // Owner-only: Activate or Deactivate a Recharge Agency for a User ID
  app.post("/api/owner/recharge-agency/manage", async (req, res) => {
    try {
      if (!verifyOwnerCaller(req)) {
        return res.status(403).json({ error: "صلاحية المالك فقط مطلوبة لتفعيل أو إيقاف وكالة الشحن" });
      }
      const caller = getCallerUser(req);
      const { targetUserId, active, note } = req.body || {};
      const targetIdStr = String(targetUserId || '').trim();
      const targetIdNum = Number(targetIdStr);
      if (!targetIdStr || !Number.isInteger(targetIdNum) || targetIdNum <= 0) {
        return res.status(400).json({ error: "آيدي العضو غير صالح" });
      }

      const userIndex = registeredUsersStore.findIndex(
        (u: any) => u && u.user && Number(u.user.id) === targetIdNum
      );
      if (userIndex === -1) {
        return res.status(404).json({ error: "لم يتم العثور على هذا الحساب في التطبيق" });
      }

      const targetEntry = registeredUsersStore[userIndex];
      const now = Date.now();
      const shouldActivate = Boolean(active);
      targetEntry.updatedAt = now;
      targetEntry.user.isRechargeAgent = shouldActivate;
      if (shouldActivate) {
        targetEntry.user.rechargeAgencyGrantedAt = targetEntry.user.rechargeAgencyGrantedAt || now;
        targetEntry.user.rechargeAgencyGrantedBy = Number(caller?.id || OWNER_USER_ID);
      }
      if (typeof note === 'string') {
        const cleanNote = note.trim().slice(0, 80);
        if (cleanNote) {
          targetEntry.user.rechargeAgencyNote = cleanNote;
        } else {
          delete targetEntry.user.rechargeAgencyNote;
        }
      }
      targetEntry.user.updatedAt = now;
      registeredUsersStore[userIndex] = { ...normalizeUserEntry(targetEntry), updatedAt: now };
      const savedUser = registeredUsersStore[userIndex].user;
      saveLocalBackup();

      const walletMsg = JSON.stringify({
        type: "user-recharged",
        userId: targetIdNum,
        balance: savedUser.gifts,
        updatedAt: now,
        user: savedUser,
      });
      const agencyMsg = JSON.stringify({
        type: "agency-updated",
        userId: targetIdNum,
        user: sanitizePublicUserEntry(registeredUsersStore[userIndex], String(targetIdNum)).user,
        updatedAt: now,
      });
      for (const [peerWs] of activePeers.entries()) {
        if (peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(walletMsg);
          peerWs.send(agencyMsg);
        }
      }

      console.log(`[Agency] Owner ${caller?.id || OWNER_USER_ID} set isRechargeAgent=${shouldActivate} for user ${targetIdNum}`);

      res.json({
        status: "ok",
        user: savedUser,
        registeredUsers: getPublicRegisteredUsersList(registeredUsersStore, String(caller?.id || OWNER_USER_ID)),
      });
    } catch (err: any) {
      console.error("[Owner Agency Manage Error]:", err);
      res.status(500).json({ error: "تعذر تحديث حالة وكالة الشحن", details: err?.message || String(err) });
    }
  });

  // Owner-only: Top-up / Deduct / Set an Agent's Recharge Agency Coin Stock
  app.post("/api/owner/recharge-agency/topup", async (req, res) => {
    try {
      if (!verifyOwnerCaller(req)) {
        return res.status(403).json({ error: "صلاحية المالك فقط مطلوبة لإدارة رصيد وكالة الشحن" });
      }
      const caller = getCallerUser(req);
      const { targetUserId, amount, mode = 'add', note } = req.body || {};
      const targetIdStr = String(targetUserId || '').trim();
      const targetIdNum = Number(targetIdStr);
      const rawAmount = Number(amount);

      if (!targetIdStr || !Number.isInteger(targetIdNum) || targetIdNum <= 0) {
        return res.status(400).json({ error: "آيدي الوكيل غير صالح" });
      }
      if (!Number.isFinite(rawAmount) || Math.floor(rawAmount) !== rawAmount || rawAmount > 2_000_000_000) {
        return res.status(400).json({ error: "المبلغ المدخل غير صالح" });
      }
      if (mode === 'set' ? rawAmount < 0 : rawAmount <= 0) {
        return res.status(400).json({ error: "يرجى إدخال مبلغ صحيح أكبر من صفر" });
      }

      const userIndex = registeredUsersStore.findIndex(
        (u: any) => u && u.user && Number(u.user.id) === targetIdNum
      );
      if (userIndex === -1) {
        return res.status(404).json({ error: "لم يتم العثور على حساب الوكيل المطلوب" });
      }

      const targetEntry = registeredUsersStore[userIndex];
      if (!targetEntry.user.isRechargeAgent) {
        return res.status(400).json({ error: "يرجى تفعيل وكالة الشحن لهذا العضو أولاً قبل إنزال الرصيد" });
      }

      const prevStock = Math.max(0, Math.floor(Number(targetEntry.user.rechargeAgencyBalance) || 0));
      let nextStock = prevStock;
      let logType: 'owner_topup' | 'owner_deduct' | 'owner_set' = 'owner_topup';

      if (mode === 'deduct') {
        if (prevStock < rawAmount) {
          return res.status(400).json({ error: "رصيد وكالة الشحن الحالي أقل من المبلغ المطلوب خصمه" });
        }
        nextStock = prevStock - rawAmount;
        logType = 'owner_deduct';
      } else if (mode === 'set') {
        nextStock = rawAmount;
        logType = 'owner_set';
      } else {
        nextStock = prevStock + rawAmount;
        logType = 'owner_topup';
      }

      const now = Date.now();
      const logEntry = {
        id: `ag_top_${now}_${Math.random().toString(36).slice(2, 7)}`,
        type: logType,
        amount: rawAmount,
        balanceAfter: nextStock,
        actorId: Number(caller?.id || OWNER_USER_ID),
        actorName: String(caller?.name || 'المالك'),
        targetUserId: targetIdNum,
        targetUserName: String(targetEntry.user.name || `عضو #${targetIdNum}`),
        note: typeof note === 'string' && note.trim() ? note.trim().slice(0, 100) : undefined,
        timestamp: now,
      };

      const existingLogs = Array.isArray(targetEntry.user.rechargeAgencyLogs) ? targetEntry.user.rechargeAgencyLogs : [];
      targetEntry.updatedAt = now;
      targetEntry.user.rechargeAgencyBalance = nextStock;
      targetEntry.user.rechargeAgencyLogs = [logEntry, ...existingLogs].slice(0, 40);
      targetEntry.user.updatedAt = now;

      registeredUsersStore[userIndex] = { ...normalizeUserEntry(targetEntry), updatedAt: now };
      const savedUser = registeredUsersStore[userIndex].user;
      saveLocalBackup();

      const walletMsg = JSON.stringify({
        type: "user-recharged",
        userId: targetIdNum,
        balance: savedUser.gifts,
        updatedAt: now,
        user: savedUser,
      });
      const agencyMsg = JSON.stringify({
        type: "agency-updated",
        userId: targetIdNum,
        user: savedUser,
        updatedAt: now,
      });
      for (const [peerWs] of activePeers.entries()) {
        if (peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(walletMsg);
          peerWs.send(agencyMsg);
        }
      }

      console.log(`[Agency Topup] Owner ${caller?.id || OWNER_USER_ID} (${logType}) ${rawAmount} for agent ${targetIdNum} -> Agency Stock: ${nextStock}`);

      res.json({
        status: "ok",
        user: savedUser,
        agencyBalance: nextStock,
        registeredUsers: getPublicRegisteredUsersList(registeredUsersStore, String(caller?.id || OWNER_USER_ID)),
      });
    } catch (err: any) {
      console.error("[Owner Agency Topup Error]:", err);
      res.status(500).json({ error: "تعذر تحديث رصيد وكالة الشحن", details: err?.message || String(err) });
    }
  });

  // Agent: Fetch fresh own agency balance & logs
  app.get("/api/agency/me", (req, res) => {
    const verifiedCaller = getVerifiedCaller(req);
    if (!verifiedCaller) {
      return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    }
    const requestedIdStr = String(req.query.userId || verifiedCaller.id || '').trim();
    const isOwner = verifyOwnerCaller(req);
    if (!isOwner && requestedIdStr !== String(verifiedCaller.id)) {
      return res.status(403).json({ error: "غير مصرح بالوصول إلى بيانات هذه الوكالة" });
    }
    const found = findRegisteredUserById(requestedIdStr);
    if (!found) {
      return res.status(404).json({ error: "المستخدم غير موجود" });
    }
    res.json({
      status: "ok",
      isRechargeAgent: Boolean(found.isRechargeAgent),
      rechargeAgencyBalance: Math.max(0, Math.floor(Number(found.rechargeAgencyBalance) || 0)),
      rechargeAgencyNote: found.rechargeAgencyNote || '',
      rechargeAgencyLogs: Array.isArray(found.rechargeAgencyLogs) ? found.rechargeAgencyLogs : [],
    });
  });

  // Agent: Lookup target user by ID before confirming coin transfer
  app.get("/api/agency/lookup", (req, res) => {
    const caller = getCallerUser(req);
    const isOwner = verifyOwnerCaller(req);
    if (!caller || (!caller.isRechargeAgent && !isOwner)) {
      return res.status(403).json({ error: "هذه الميزة مخصصة لوكلاء الشحن المعتمدين فقط" });
    }
    const targetIdStr = String(req.query.userId || '').trim();
    const targetIdNum = Number(targetIdStr);
    if (!targetIdStr || !Number.isInteger(targetIdNum) || targetIdNum <= 0) {
      return res.status(400).json({ error: "الآيدي غير صالح" });
    }
    const target = findRegisteredUserById(targetIdNum);
    if (!target) {
      return res.status(404).json({ error: "لم يتم العثور على عضو بهذا الآيدي" });
    }
    res.json({
      status: "ok",
      user: {
        id: Number(target.id),
        name: String(target.name || `عضو #${target.id}`),
        avatar: String(target.avatar || ''),
        level: Number(target.level || 1),
        country: String(target.country || ''),
        vipLevel: Number(target.vipLevel || 0),
        equippedFrameId: target.equippedFrameId ?? null,
      },
    });
  });

  // Agent: Recharge coins from agent's agency balance to any user by User ID
  app.post("/api/agency/recharge", async (req, res) => {
    try {
      const verifiedCaller = getVerifiedCaller(req);
      const actorIdStr = String(verifiedCaller?.id || '').trim();
      const actorIdNum = Number(actorIdStr);
      if (!verifiedCaller || !actorIdStr || !Number.isInteger(actorIdNum) || actorIdNum <= 0) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول بحساب الوكيل أولاً" });
      }

      const agentIndex = registeredUsersStore.findIndex(
        (u: any) => u && u.user && Number(u.user.id) === actorIdNum
      );
      if (agentIndex === -1) {
        return res.status(404).json({ error: "حساب الوكيل غير موجود" });
      }

      const agentEntry = registeredUsersStore[agentIndex];
      if (!agentEntry.user.isRechargeAgent) {
        return res.status(403).json({ error: "حسابك لا يملك وكالة شحن مفعّلة حالياً" });
      }
      if (agentEntry.user.isBanned || bannedUsersStore.includes(String(agentEntry.user.id))) {
        return res.status(403).json({ error: "الحساب محظور ولا يمكنه تنفيذ عمليات الشحن" });
      }

      const { targetUserId, amount, note } = req.body || {};
      const targetIdStr = String(targetUserId || '').trim();
      const targetIdNum = Number(targetIdStr);
      const amountNum = Number(amount);

      if (!targetIdStr || !Number.isInteger(targetIdNum) || targetIdNum <= 0) {
        return res.status(400).json({ error: "يرجى إدخال آيدي عضو صحيح" });
      }
      if (!Number.isSafeInteger(amountNum) || amountNum <= 0 || amountNum > 500_000_000) {
        return res.status(400).json({ error: "يرجى إدخال كمية كوينز صالحة (بين 1 و 500,000,000)" });
      }

      const currentAgencyBal = Math.max(0, Math.floor(Number(agentEntry.user.rechargeAgencyBalance) || 0));
      if (currentAgencyBal < amountNum) {
        return res.status(400).json({ error: "رصيد وكالة الشحن غير كافٍ لإتمام عملية الشحن" });
      }

      const targetIndex = registeredUsersStore.findIndex(
        (u: any) => u && u.user && Number(u.user.id) === targetIdNum
      );
      if (targetIndex === -1) {
        return res.status(404).json({ error: "لم يتم العثور على هذا الآيدي في التطبيق" });
      }

      const targetEntry = registeredUsersStore[targetIndex];
      const now = Date.now();
      const nextAgencyBal = currentAgencyBal - amountNum;

      // 1. Deduct from agent's dedicated agency balance (personal coins untouched)
      const transferLog = {
        id: `ag_tx_${now}_${Math.random().toString(36).slice(2, 7)}`,
        type: 'agent_transfer' as const,
        amount: amountNum,
        balanceAfter: nextAgencyBal,
        actorId: actorIdNum,
        actorName: String(agentEntry.user.name || `وكيل #${actorIdNum}`),
        targetUserId: targetIdNum,
        targetUserName: String(targetEntry.user.name || `عضو #${targetIdNum}`),
        note: typeof note === 'string' && note.trim() ? note.trim().slice(0, 100) : undefined,
        timestamp: now,
      };
      const existingLogs = Array.isArray(agentEntry.user.rechargeAgencyLogs) ? agentEntry.user.rechargeAgencyLogs : [];
      agentEntry.updatedAt = now;
      agentEntry.user.rechargeAgencyBalance = nextAgencyBal;
      agentEntry.user.rechargeAgencyLogs = [transferLog, ...existingLogs].slice(0, 40);
      agentEntry.user.updatedAt = now;
      registeredUsersStore[agentIndex] = { ...normalizeUserEntry(agentEntry), updatedAt: now };

      // 2. Credit recipient's unified coin balance atomically in SQLite + ledger
      const agencyIdem = getRequestIdemKey(req);
      const effectiveTargetEntry = registeredUsersStore[targetIndex];
      const agencyTx = economyDb.applyAtomicBatch(
        [{
          userId: targetIdNum,
          currency: 'coins',
          delta: amountNum,
          reason: 'agency_recharge',
          refType: 'agency',
          refId: transferLog.id,
          actorUserId: actorIdNum,
          idempotencyKey: agencyIdem,
          seedCoins: getUserSeedCoins(effectiveTargetEntry.user),
          seedDiamonds: getUserSeedDiamonds(effectiveTargetEntry.user),
          meta: { agentName: transferLog.actorName, note: transferLog.note ?? null },
        }],
        agencyIdem ? { key: `agency:${actorIdNum}:${agencyIdem}`, userId: actorIdNum, endpoint: '/api/agency/recharge' } : undefined
      );
      if (agencyTx.replayed && agencyTx.cachedResponse) {
        return res.json(agencyTx.cachedResponse);
      }
      const targetWallet = agencyTx.wallets.get(targetIdNum)!;
      const nextTargetBal = targetWallet.coins;
      syncWalletToUserEntry(effectiveTargetEntry, targetWallet);
      effectiveTargetEntry.user.totalRechargedCoins =
        Math.max(0, Math.floor(Number(effectiveTargetEntry.user.totalRechargedCoins) || 0)) + amountNum;
      registeredUsersStore[targetIndex] = { ...normalizeUserEntry(effectiveTargetEntry), updatedAt: targetWallet.updatedAt };

      const savedAgent = registeredUsersStore[agentIndex].user;
      const savedTarget = registeredUsersStore[targetIndex].user;
      saveLocalBackup();

      // Broadcast real-time updates via WebSocket for both agent & recipient
      const agentBroadcast = JSON.stringify({
        type: "user-recharged",
        userId: actorIdNum,
        balance: savedAgent.gifts,
        updatedAt: now,
        user: savedAgent,
      });
      const targetBroadcast = JSON.stringify({
        type: "user-recharged",
        userId: targetIdNum,
        balance: savedTarget.gifts,
        updatedAt: now,
        user: savedTarget,
      });
      const agencyBroadcast = JSON.stringify({
        type: "agency-updated",
        userId: actorIdNum,
        user: savedAgent,
        updatedAt: now,
      });

      for (const [peerWs] of activePeers.entries()) {
        if (peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(agentBroadcast);
          if (targetIdNum !== actorIdNum) {
            peerWs.send(targetBroadcast);
          }
          peerWs.send(agencyBroadcast);
        }
      }

      console.log(`[Agency Recharge] Agent ${actorIdNum} sent ${amountNum} coins to user ${targetIdNum}. Agent Stock: ${nextAgencyBal}, Target Bal: ${nextTargetBal}`);

      const agencyPayload = {
        status: "ok",
        agentUser: savedAgent,
        targetUser: {
          id: Number(savedTarget.id),
          name: String(savedTarget.name || ''),
          avatar: String(savedTarget.avatar || ''),
          level: Number(savedTarget.level || 1),
          newBalance: nextTargetBal,
        },
        agencyBalance: nextAgencyBal,
        registeredUsers: getPublicRegisteredUsersList(registeredUsersStore, actorIdStr),
      };
      if (agencyIdem) {
        economyDb.saveIdempotency(`agency:${actorIdNum}:${agencyIdem}`, actorIdNum, '/api/agency/recharge', agencyPayload);
      }
      res.json(agencyPayload);
    } catch (err: any) {
      console.error("[Agency Recharge Error]:", err);
      res.status(500).json({ error: "تعذر إتمام عملية الشحن من الوكالة", details: err?.message || String(err) });
    }
  });

  // Update User Details (ID, Name, Level, Gifts, Followers - Owner or Staff with canEditUsers)
  app.post("/api/users/update", async (req, res) => {
    try {
      const isOwnerCaller = verifyOwnerCaller(req);
      const caller = getCallerUser(req);
      if (!isOwnerCaller && !verifyCallerPermission(req, 'canEditUsers')) {
        return res.status(403).json({ error: "صلاحية المالك أو المشرف المخوّل مطلوبة لتعديل بيانات الأعضاء" });
      }
      const { originalId, newId, name, level, wealthLevel, charismaLevel, gifts, followers } = req.body;
      const origIdNum = Math.floor(Number(originalId));
      const newIdNum = Math.floor(Number(newId || originalId));

      if (!Number.isFinite(origIdNum) || origIdNum <= 0 || !Number.isFinite(newIdNum) || newIdNum <= 0) {
        return res.status(400).json({ error: "معرّف المستخدم غير صالح" });
      }

      const userIndex = registeredUsersStore.findIndex(
        (u: any) => u && u.user && Number(u.user.id) === origIdNum
      );

      if (userIndex === -1) {
        return res.status(404).json({ error: "User not found" });
      }

      const targetEntry = registeredUsersStore[userIndex];
      if (!isOwnerCaller && !canCallerActOnTarget(caller, targetEntry.user)) {
        return res.status(403).json({ error: "لا تملك صلاحية تعديل هذا الحساب" });
      }

      if (newIdNum !== origIdNum) {
        const idConflict = registeredUsersStore.some(
          (u: any, i: number) => i !== userIndex && u?.user && Number(u.user.id) === newIdNum
        );
        if (idConflict) {
          return res.status(409).json({ error: "هذا الآيدي مستخدم بالفعل لحساب آخر" });
        }
      }

      const now = Date.now();
      targetEntry.updatedAt = now;
      if (targetEntry.user) {
        targetEntry.user.updatedAt = now;
      }
      targetEntry.user.id = newIdNum;

      // Update synthetic @arabvoice.com email if migrating ID (preserve real emails like Google/Owner)
      if (newIdNum !== origIdNum) {
        const oldSyntheticEmail = `${origIdNum}@arabvoice.com`;
        const entryEmailLower = String(targetEntry.email || targetEntry.user?.email || '').trim().toLowerCase();
        if (entryEmailLower === oldSyntheticEmail) {
          targetEntry.email = `${newIdNum}@arabvoice.com`;
          if (targetEntry.user.email) {
            targetEntry.user.email = `${newIdNum}@arabvoice.com`;
          }
        }
      }

      let affectedRooms: string[] = [];
      if (newIdNum !== origIdNum) {
        if (!targetEntry.user.referralCode || targetEntry.user.referralCode === `LION-${origIdNum}`) {
          targetEntry.user.referralCode = `LION-${newIdNum}`;
        }
        economyDb.migrateUserId(origIdNum, newIdNum);
        recordMigratedUserId(origIdNum, newIdNum);
        affectedRooms = reassignUserIdReferencesServer(origIdNum, newIdNum);
      } else {
        deletedUserIdsStore = deletedUserIdsStore.filter((id) => id !== newIdNum);
        delete migratedUserIdsStore[String(newIdNum)];
      }

      if (name) targetEntry.user.name = String(name).trim();
      const rawWealthInput = typeof wealthLevel === 'number' ? wealthLevel : (typeof level === 'number' ? level : null);
      if (rawWealthInput !== null && Number.isFinite(rawWealthInput)) {
        const safeWealthLvl = Math.max(1, Math.min(MAX_LEVEL, Math.floor(rawWealthInput)));
        targetEntry.user.level = safeWealthLvl;
        targetEntry.user.wealthLevel = safeWealthLvl;
        targetEntry.user.wealthXp = LEVEL_THRESHOLDS[safeWealthLvl - 1] ?? 0;
      }
      if (typeof charismaLevel === 'number' && Number.isFinite(charismaLevel)) {
        const safeCharismaLvl = Math.max(1, Math.min(MAX_LEVEL, Math.floor(charismaLevel)));
        targetEntry.user.charismaLevel = safeCharismaLvl;
        targetEntry.user.charismaXp = LEVEL_THRESHOLDS[safeCharismaLvl - 1] ?? 0;
      }
      if (typeof gifts === 'number' && (isOwnerCaller || hasStaffPermission(caller, 'canRechargeCoins'))) {
        const safeGifts = Math.max(0, Math.floor(gifts));
        const ownerRes = economyDb.setOwnerAbsoluteCoins({
          userId: newIdNum,
          targetCoins: safeGifts,
          actorUserId: Number(caller?.id || OWNER_USER_ID),
          reason: 'owner_users_update_set',
          seedCoins: getUserSeedCoins(targetEntry.user),
          seedDiamonds: getUserSeedDiamonds(targetEntry.user),
        });
        syncWalletToUserEntry(targetEntry, ownerRes.wallet);
      }
      if (typeof followers === 'number') targetEntry.user.followers = Math.max(0, Math.floor(followers));

      const normalizedUpdatedEntry = normalizeUserEntry(targetEntry);
      // Replace by object reference (never post-filter array index!) & remove any duplicate old/new IDs
      registeredUsersStore = getDeduplicatedUsers(
        registeredUsersStore
          .filter((u: any) => u === targetEntry || (u?.user && Number(u.user.id) !== origIdNum && Number(u.user.id) !== newIdNum))
          .map((u: any) => (u === targetEntry ? normalizedUpdatedEntry : u))
      );

      const finalEntry = registeredUsersStore.find((u: any) => u?.user && Number(u.user.id) === newIdNum) || normalizedUpdatedEntry;
      const savedUser = finalEntry.user;

      if (newIdNum !== origIdNum) {
        await migrateUserIdInCloudSql(origIdNum, newIdNum).catch((err) => {
          console.error("[Cloud SQL] Immediate ID migration warning:", err);
        });
      }
      saveLocalBackup();

      // Re-broadcast live room seat & participant states for rooms where the migrated user was seated/present
      for (const rIdStr of affectedRooms) {
        const detail = roomDetailsStore[Number(rIdStr)];
        if (detail) {
          broadcastSeatStateUpdated(rIdStr, detail, { action: 'sync', userId: newIdNum });
          broadcastRoomEvent(rIdStr, {
            type: "room-details-updated",
            roomId: rIdStr,
            seq: Number(detail.seatSeq) || 0,
            serverNow: now,
            detail,
          });
        }
        broadcastRoomParticipants(rIdStr);
      }

      const freshTargetToken = newIdNum !== origIdNum ? issueAuthToken(newIdNum, savedUser.role || 'user') : undefined;
      const updateMsg = JSON.stringify({
        type: "user-recharged",
        userId: savedUser.id,
        previousUserId: origIdNum,
        balance: savedUser.gifts,
        diamonds: savedUser.diamonds,
        wealthXp: savedUser.wealthXp,
        charismaXp: savedUser.charismaXp,
        updatedAt: now,
        user: savedUser,
      });
      const sessionMigratedMsg = freshTargetToken
        ? JSON.stringify({
            type: "session-id-migrated",
            previousUserId: origIdNum,
            newUserId: newIdNum,
            user: savedUser,
            authToken: freshTargetToken,
            updatedAt: now,
          })
        : null;

      for (const [peerWs, peer] of activePeers.entries()) {
        if (peerWs.readyState !== WebSocket.OPEN) continue;
        peerWs.send(updateMsg);
        if (sessionMigratedMsg && (String(peer.userId) === String(newIdNum) || String(peer.userId) === String(origIdNum))) {
          peerWs.send(sessionMigratedMsg);
        }
      }

      const callerId = Number(caller?.id || 0);
      const callerWasTarget = callerId === origIdNum || callerId === newIdNum;

      res.json({
        status: "ok",
        user: savedUser,
        previousUserId: origIdNum,
        ...(callerWasTarget && freshTargetToken ? { authToken: freshTargetToken } : {}),
        registeredUsers: getPublicRegisteredUsersList(registeredUsersStore, String(caller?.id || OWNER_USER_ID)),
      });
    } catch (err: any) {
      console.error("[User Update Error]", err);
      res.status(500).json({ error: "Failed to update user", details: err?.message || String(err) });
    }
  });

  // Follow / Unfollow User (Mutual Server Persistence + Real-Time Broadcast)
  app.post("/api/users/follow", async (req, res) => {
    try {
      const followerIdNum = Number(req.body?.followerId);
      const targetIdNum = Number(req.body?.targetUserId);
      const action = req.body?.action as 'toggle' | 'follow' | 'unfollow' | undefined;

      if (!followerIdNum || !targetIdNum || followerIdNum === targetIdNum) {
        return res.status(400).json({ error: "بيانات المتابعة غير صالحة" });
      }

      const followerIdx = registeredUsersStore.findIndex(
        (u: any) => u && u.user && Number(u.user.id) === followerIdNum
      );
      const targetIdx = registeredUsersStore.findIndex(
        (u: any) => u && u.user && Number(u.user.id) === targetIdNum
      );

      if (followerIdx === -1 && targetIdx === -1) {
        return res.status(404).json({ error: "المستخدم غير موجود" });
      }

      const now = Date.now();
      let currentlyFollowing = false;

      if (followerIdx !== -1) {
        const fFollowing: number[] = Array.isArray(registeredUsersStore[followerIdx].user?.followingIds)
          ? registeredUsersStore[followerIdx].user.followingIds.map((id: any) => Number(id))
          : [];
        currentlyFollowing = fFollowing.includes(targetIdNum);
      } else if (targetIdx !== -1) {
        const tFollowers: number[] = Array.isArray(registeredUsersStore[targetIdx].user?.followerIds)
          ? registeredUsersStore[targetIdx].user.followerIds.map((id: any) => Number(id))
          : [];
        currentlyFollowing = tFollowers.includes(followerIdNum);
      }

      const nextIsFollowing =
        action === 'follow' ? true : action === 'unfollow' ? false : !currentlyFollowing;

      let updatedFollowerUser: any = null;
      let updatedTargetUser: any = null;

      if (followerIdx !== -1) {
        const entry = registeredUsersStore[followerIdx];
        const prevFollowing: number[] = Array.isArray(entry.user?.followingIds)
          ? entry.user.followingIds.map((id: any) => Number(id)).filter((id: number) => id > 0 && id !== followerIdNum)
          : [];
        const nextFollowing = nextIsFollowing
          ? Array.from(new Set([...prevFollowing, targetIdNum]))
          : prevFollowing.filter((id) => id !== targetIdNum);

        entry.updatedAt = now;
        entry.user = {
          ...entry.user,
          followingIds: nextFollowing,
          updatedAt: now
        };
        registeredUsersStore[followerIdx] = normalizeUserEntry(entry);
        updatedFollowerUser = registeredUsersStore[followerIdx].user;
      }

      if (targetIdx !== -1) {
        const entry = registeredUsersStore[targetIdx];
        const prevFollowerIds: number[] = Array.isArray(entry.user?.followerIds)
          ? entry.user.followerIds.map((id: any) => Number(id)).filter((id: number) => id > 0 && id !== targetIdNum)
          : [];
        const wasListed = prevFollowerIds.includes(followerIdNum);
        const nextFollowerIds = nextIsFollowing
          ? Array.from(new Set([...prevFollowerIds, followerIdNum]))
          : prevFollowerIds.filter((id) => id !== followerIdNum);

        const prevFollowersCount = Math.max(0, Number(entry.user?.followers) || 0);
        let nextFollowersCount = prevFollowersCount;
        if (nextIsFollowing && !wasListed) {
          nextFollowersCount = prevFollowersCount + 1;
        } else if (!nextIsFollowing && wasListed) {
          nextFollowersCount = Math.max(0, prevFollowersCount - 1);
        }
        nextFollowersCount = Math.max(nextFollowersCount, nextFollowerIds.length);

        entry.updatedAt = now;
        entry.user = {
          ...entry.user,
          followerIds: nextFollowerIds,
          followers: nextFollowersCount,
          updatedAt: now
        };
        registeredUsersStore[targetIdx] = normalizeUserEntry(entry);
        updatedTargetUser = registeredUsersStore[targetIdx].user;

        // Also reflect updated followerIds/followers on any active room seat occupant
        Object.values(roomDetailsStore).forEach((detail: any) => {
          if (!detail || !detail.seatOccupants) return;
          Object.keys(detail.seatOccupants).forEach((seatKey) => {
            const occ = detail.seatOccupants[seatKey];
            if (occ && Number(occ.id) === targetIdNum) {
              detail.seatOccupants[seatKey] = {
                ...occ,
                followers: updatedTargetUser.followers,
                followerIds: updatedTargetUser.followerIds
              };
            }
          });
        });
      }

      if (nextIsFollowing && updatedTargetUser) {
        const followerU = updatedFollowerUser || findRegisteredUserById(followerIdNum);
        pushNotification(targetIdNum, {
          kind: 'follow',
          title: 'متابع جديد 💫',
          body: `بدأ ${followerU?.name || `عضو #${followerIdNum}`} بمتابعتك الآن`,
          actorId: followerIdNum,
          actorName: followerU?.name,
          actorAvatar: followerU?.avatar,
        });
      }

      saveLocalBackup();

      const wsPayload = JSON.stringify({
        type: "user-follow-updated",
        followerId: followerIdNum,
        targetUserId: targetIdNum,
        isFollowing: nextIsFollowing,
        followerUser: updatedFollowerUser,
        targetUser: updatedTargetUser,
        updatedAt: now
      });

      for (const [peerWs] of activePeers.entries()) {
        if (peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(wsPayload);
        }
      }

      res.json({
        status: "ok",
        isFollowing: nextIsFollowing,
        followerId: followerIdNum,
        targetUserId: targetIdNum,
        followerUser: updatedFollowerUser,
        targetUser: updatedTargetUser,
        updatedAt: now
      });
    } catch (err: any) {
      console.error("[User Follow Error]", err);
      res.status(500).json({ error: "فشل تحديث المتابعة", details: err?.message || String(err) });
    }
  });

  // Force-refresh all users & real balances live from server store
  const handleRefreshRegisteredUsers = async (_req: any, res: any) => {
    try {
      ensureSeedUsers();
      res.json({
        status: "ok",
        registeredUsers: getPublicRegisteredUsersList(registeredUsersStore),
        syncedAt: Date.now()
      });
    } catch (err: any) {
      console.error("[Users Refresh Error]:", err);
      res.json({
        status: "ok",
        registeredUsers: getPublicRegisteredUsersList(registeredUsersStore),
        syncedAt: Date.now()
      });
    }
  };

  // Record Profile Visit (Persists unique visitor & visit count; skips if VIP 5+ Invisible Mode active)
  app.post("/api/users/visit", (req, res) => {
    try {
      const { visitorId, targetUserId } = req.body || {};
      const vId = Number(visitorId);
      const tId = Number(targetUserId);
      if (!Number.isFinite(vId) || !Number.isFinite(tId) || vId <= 0 || tId <= 0 || vId === tId) {
        return res.json({ status: "ignored" });
      }
      const visitorUser = findRegisteredUserById(vId);
      if (visitorUser && Boolean(visitorUser.isInvisibleMode) && getEffectiveVipLevelServer(visitorUser) >= 5) {
        return res.json({ status: "invisible" });
      }
      const targetIdx = registeredUsersStore.findIndex(
        (u: any) => u && u.user && Number(u.user.id) === tId
      );
      if (targetIdx === -1) {
        return res.json({ status: "not_found" });
      }
      const entry = registeredUsersStore[targetIdx];
      const prevIds: number[] = Array.isArray(entry.user.visitorIds) ? entry.user.visitorIds : [];
      const nextIds = Array.from(new Set([...prevIds, vId])).slice(-100);
      const prevCount = Math.max(0, Math.floor(Number(entry.user.visitorsCount) || 0));
      const nextCount = prevIds.includes(vId) ? Math.max(prevCount, nextIds.length) : Math.max(prevCount + 1, nextIds.length);
      const now = Date.now();
      entry.user.visitorIds = nextIds;
      entry.user.visitorsCount = nextCount;
      entry.user.updatedAt = now;
      entry.updatedAt = now;
      registeredUsersStore[targetIdx] = normalizeUserEntry(entry);
      if (!prevIds.includes(vId) && visitorUser) {
        pushNotification(tId, {
          kind: 'visit',
          title: 'زائر لملفك الشخصي 👀',
          body: `قام ${visitorUser.name || `عضو #${vId}`} بزيارة ملفك الشخصي`,
          actorId: vId,
          actorName: visitorUser.name,
          actorAvatar: visitorUser.avatar,
        });
      }
      saveLocalBackup();
      res.json({ status: "ok", visitorsCount: registeredUsersStore[targetIdx].user.visitorsCount });
    } catch {
      res.status(500).json({ error: "Failed to record visit" });
    }
  });

  app.get("/api/users/refresh", handleRefreshRegisteredUsers);
  app.post("/api/users/refresh", handleRefreshRegisteredUsers);

  // Explicitly delete user account (Owner action only)
  app.post("/api/users/delete", async (req, res) => {
    try {
      if (!verifyOwnerCaller(req)) {
        return res.status(403).json({ error: "صلاحية المالك مطلوبة لحذف الحسابات" });
      }
      const caller = getCallerUser(req);
      const { userId } = req.body;
      const idNum = Math.floor(Number(userId));
      const targetUser = findRegisteredUserById(idNum);
      if (!idNum || idNum === OWNER_USER_ID || targetUser?.role === 'owner') {
        return res.status(400).json({ error: "Cannot delete owner account" });
      }

      registeredUsersStore = registeredUsersStore.filter(
        (u: any) => u && u.user && Number(u.user.id) !== idNum
      );
      if (!deletedUserIdsStore.includes(idNum)) {
        deletedUserIdsStore.push(idNum);
        if (deletedUserIdsStore.length > 500) deletedUserIdsStore = deletedUserIdsStore.slice(-500);
      }
      await deleteUserFromCloudSql(idNum).catch(() => {});
      saveLocalBackup();

      const deletedMsg = JSON.stringify({ type: "user-deleted", userId: idNum, updatedAt: Date.now() });
      for (const [peerWs, peer] of activePeers.entries()) {
        if (peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(deletedMsg);
        }
        if (String(peer.userId) === String(idNum)) {
          if (peer.roomId) void cloudflareSfu.closeUserSessionsInRoom(peer.roomId, idNum);
          activePeers.delete(peerWs);
          removePeerFromRoomIndex(peerWs);
          try { peerWs.close(1000, 'account_deleted'); } catch {}
        }
      }

      res.json({
        status: "ok",
        deletedUserId: idNum,
        registeredUsers: getPublicRegisteredUsersList(registeredUsersStore, String(caller?.id || OWNER_USER_ID)),
      });
    } catch (err: any) {
      console.error("[User Delete Error]", err);
      res.status(500).json({ error: "Failed to delete user", details: err?.message || String(err) });
    }
  });

  // Self-service account deletion (Google Play compliance — requires verified Bearer token)
  app.post("/api/auth/delete-account", loginRateLimiter, async (req, res) => {
    try {
      const authInfo = getVerifiedAuth(req);
      const idNum = Number(authInfo?.user?.id || 0);
      if (!idNum) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
      }
      if (idNum === OWNER_USER_ID || authInfo?.user?.role === 'owner') {
        return res.status(400).json({ error: "لا يمكن حذف حساب مالك التطبيق من هذه الصفحة" });
      }
      const confirmText = String(req.body?.confirmText || '').trim();
      if (confirmText !== 'حذف') {
        return res.status(400).json({ error: "يرجى كتابة كلمة حذف بالضبط للتأكيد" });
      }

      // 1. Remove from registered users store
      registeredUsersStore = registeredUsersStore.filter(
        (u: any) => u && u.user && Number(u.user.id) !== idNum
      );

      // 2. Remove from any room seats & broadcast updates
      const idStr = String(idNum);
      if (typeof roomDetailsStore !== 'undefined' && roomDetailsStore) {
        for (const [rIdKey, detail] of Object.entries(roomDetailsStore)) {
          if (!detail || !detail.seatOccupants) continue;
          let changed = false;
          for (const [seatKey, occ] of Object.entries(detail.seatOccupants)) {
            if (occ && String(occ.id) === idStr) {
              delete detail.seatOccupants[seatKey];
              if (detail.seatCharms) delete detail.seatCharms[seatKey];
              changed = true;
            }
          }
          if (changed) {
            detail.seatSeq = (Number(detail.seatSeq) || 0) + 1;
            broadcastRoomEvent(Number(rIdKey), { type: "room-details-updated", detail });
          }
        }
      }

      // 3. Zero virtual wallet balance cleanly with immutable ledger entry
      try {
        const w = economyDb.getWallet(idNum);
        if (w && (w.coins > 0 || w.diamonds > 0)) {
          const ops: any[] = [];
          if (w.coins > 0) {
            ops.push({
              userId: idNum,
              currency: 'coins',
              delta: -w.coins,
              reason: 'account_deleted',
              refType: 'account_delete',
              refId: idStr,
              actorUserId: idNum,
            });
          }
          if (w.diamonds > 0) {
            ops.push({
              userId: idNum,
              currency: 'diamonds',
              delta: -w.diamonds,
              reason: 'account_deleted',
              refType: 'account_delete',
              refId: idStr,
              actorUserId: idNum,
            });
          }
          if (ops.length > 0) {
            economyDb.applyAtomicBatch(ops);
          }
        }
      } catch (e) {
        console.warn("[Delete Account Wallet Zero Warning]", e);
      }

      if (!deletedUserIdsStore.includes(idNum)) {
        deletedUserIdsStore.push(idNum);
        if (deletedUserIdsStore.length > 500) deletedUserIdsStore = deletedUserIdsStore.slice(-500);
      }
      await deleteUserFromCloudSql(idNum).catch(() => {});

      const deletedMsg = JSON.stringify({ type: "user-deleted", userId: idNum, updatedAt: Date.now() });
      for (const [peerWs, peer] of activePeers.entries()) {
        if (String(peer.userId) === idStr) {
          if (peer.roomId) void cloudflareSfu.closeUserSessionsInRoom(peer.roomId, idStr);
          activePeers.delete(peerWs);
          removePeerFromRoomIndex(peerWs);
          try { peerWs.close(1000, 'account_deleted'); } catch {}
        } else if (peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(deletedMsg);
        }
      }

      saveLocalBackup();
      res.json({ status: "ok", deletedUserId: idNum });
    } catch (err: any) {
      console.error("[Self Account Delete Error]", err);
      res.status(500).json({ error: "تعذر حذف الحساب حالياً" });
    }
  });

  // Synchronize general modifications to rooms list (Owner, Staff with canManageRooms, or Room Owner edits)
  app.post("/api/rooms/sync", async (req, res) => {
    const { rooms } = req.body;
    const isOwner = verifyOwnerCaller(req);
    const isStaffRoomMgr = verifyCallerPermission(req, 'canManageRooms');
    const callerId = String(getVerifiedCaller(req)?.id || '').trim();
    if (!isOwner && !isStaffRoomMgr && !callerId) {
      return res.status(403).json({ error: "صلاحية المالك أو المشرف المخوّل أو صاحب الغرفة مطلوبة" });
    }

    if (Array.isArray(rooms)) {
      const now = Date.now();
      const incomingById = new Map<string, any>();
      for (const r of rooms) {
        if (r && r.id !== undefined && String(r.id).trim() !== '') {
          incomingById.set(String(r.id), r);
        }
      }
      const touchedIds = new Set<string>();
      let updatedRooms: any[];
      if (isOwner || isStaffRoomMgr) {
        const allowDelete = Boolean(req.body?.allowDelete === true);
        if (allowDelete) {
          const incomingRoomIds = new Set(rooms.map((r: any) => String(r.id)));
          const deletedRooms = roomsStore.filter((r: any) => !incomingRoomIds.has(String(r.id)));
          for (const dr of deletedRooms) {
            const drId = Number(dr.id);
            delete roomDetailsStore[drId];
            lockedRoomIdsStore = lockedRoomIdsStore.filter(id => Number(id) !== drId);
            httpRoomPresence.delete(String(drId));
            void deleteRoomFromCloudSql(drId).catch(() => {});
            broadcastRoomEvent(drId, { type: "room-deleted", roomId: String(drId) });
          }
          updatedRooms = rooms.map((r: any) => ({ ...r, updatedAt: now }));
        } else {
          // Safe merge: never let a stale/partial client rooms list wipe other users' created rooms
          updatedRooms = roomsStore.map((existing: any) => {
            const key = String(existing.id);
            const inc = incomingById.get(key);
            if (inc) {
              touchedIds.add(key);
              const normalizedAdmins = Array.isArray(inc.adminIds)
                ? Array.from(new Set(inc.adminIds.map(Number).filter((n: number) => Number.isFinite(n) && n > 0 && n !== Number(existing.ownerId))))
                : existing.adminIds;
              return { ...existing, ...inc, ...(normalizedAdmins !== undefined ? { adminIds: normalizedAdmins } : {}), updatedAt: now };
            }
            return existing;
          });
          for (const [key, inc] of incomingById.entries()) {
            if (!touchedIds.has(key) && inc && inc.name && inc.image) {
              updatedRooms.push({ ...inc, updatedAt: now });
            }
          }
        }
      } else {
        updatedRooms = roomsStore.map((existing: any) => {
          const inc = incomingById.get(String(existing.id));
          if (inc && String(existing.ownerId) === callerId) {
            const normalizedAdmins = Array.isArray(inc.adminIds)
              ? Array.from(new Set(inc.adminIds.map(Number).filter((n: number) => Number.isFinite(n) && n > 0 && n !== Number(existing.ownerId))))
              : existing.adminIds;
            return { ...existing, ...inc, ownerId: existing.ownerId, ...(normalizedAdmins !== undefined ? { adminIds: normalizedAdmins } : {}), updatedAt: now };
          }
          return existing;
        });
      }
      roomsStore = updatedRooms;
      pruneSessionsForDeletedRooms();
      saveLocalBackup();
      void syncAppDataToCloudSql(buildCloudSqlSyncPayload()).catch((err) => {
        console.error("[Cloud SQL] Immediate room sync flush warning:", err);
      });

      // Instantly broadcast room & background changes to all connected clients in real-time
      const roomsToBroadcast = (isOwner || isStaffRoomMgr)
        ? updatedRooms.filter((r: any) => incomingById.has(String(r.id)))
        : updatedRooms.filter((r: any) => incomingById.has(String(r.id)) && String(r.ownerId) === callerId);
      for (const r of roomsToBroadcast) {
        const roomId = Number(r.id);
        const detail = ensureRoomDetail(roomId, r);
        detail.background = r.background;
        const maxSeats = Number(r.maxSeats || 0);
        if (maxSeats > 0 && detail.seatOccupants) {
          for (const seatKey of Object.keys(detail.seatOccupants)) {
            const sNum = Number(seatKey);
            if (isNaN(sNum) || sNum < 1 || sNum > maxSeats) {
              delete detail.seatOccupants[sNum];
              if (detail.seatCharms) delete detail.seatCharms[sNum];
            }
          }
        }
        pruneOrphanSeatCharms(detail, maxSeats > 0 ? maxSeats : undefined);
        stopMusicIfPlayerNotSeated(roomId, detail);
        const safeRoom = sanitizeRoomForPublic(r);
        broadcastRoomEvent(r.id, { type: "room-updated", room: safeRoom });
        broadcastRoomEvent(r.id, { type: "room-details-updated", detail, room: safeRoom });
      }
    }
    res.json({
      status: "ok",
      rooms: roomsStore.map((r: any) => sanitizeRoomForPublic(r, callerId))
    });
  });

  // Trigger seat reaction (instant non-blocking broadcast for silky 60fps reactions)
  app.post("/api/rooms/:roomId/seats/:seatNum/reaction", (req, res) => {
    const roomId = Number(req.params.roomId);
    const seatNum = Number(req.params.seatNum);
    const { reaction } = req.body;

    if (!roomDetailsStore[roomId]) {
      roomDetailsStore[roomId] = { id: roomId, messages: [], lockedSeats: [], seatOccupants: {} };
    }

    const occupant = roomDetailsStore[roomId].seatOccupants[seatNum];
    if (occupant) {
      occupant.reaction = reaction;
    }

    broadcastRoomEvent(roomId, {
      type: "seat-reaction",
      roomId: String(roomId),
      seatNum,
      reaction
    });

    res.json({ status: "ok", seatNum, reaction });
  });

  // Create new Room in Database (authenticated caller owns the created room)
  app.post("/api/rooms", async (req, res) => {
    const verifiedCaller = getVerifiedCaller(req);
    if (!verifiedCaller) {
      return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    }
    const { id, name, description, mode, image, background, maxSeats, country, levelBadge } = req.body;
    const ownerId = Number(verifiedCaller.id);
    const cleanName = typeof name === 'string' ? name.trim().slice(0, 80) : '';
    const cleanDesc = typeof description === 'string' ? description.trim().slice(0, 300) : '';
    const cleanImage = typeof image === 'string' ? image.trim() : '';
    const cleanBackground =
      typeof background === 'string' && background.trim()
        ? background.trim()
        : '/assets/aistudio/image_d579b94b.webp';

    if (!cleanName) {
      return res.status(400).json({ error: "يرجى إدخال اسم الغرفة" });
    }
    if (!cleanDesc) {
      return res.status(400).json({ error: "يرجى إدخال وصف الغرفة" });
    }
    if (!cleanImage) {
      return res.status(400).json({ error: "يرجى إرفاق صورة للغرفة" });
    }

    const newRoomId = Number(id) || Math.floor(100000 + Math.random() * 900000);
    const existingIdx = roomsStore.findIndex((r: any) => String(r.id) === String(newRoomId));
    if (existingIdx !== -1) {
      const existingRoom = roomsStore[existingIdx];
      if (!isRoomModerator(existingRoom, ownerId) && !verifyOwnerCaller(req)) {
        return res.status(403).json({ error: "لا تملك صلاحية تعديل هذه الغرفة" });
      }
    }
    let resolvedCountry = typeof country === 'string' ? country.trim() : '';
    if (!resolvedCountry && ownerId && Array.isArray(registeredUsersStore)) {
      const ownerUser = registeredUsersStore.find((u: any) => u?.user && String(u.user.id) === String(ownerId))?.user;
      if (ownerUser && typeof ownerUser.country === 'string' && ownerUser.country.trim()) {
        resolvedCountry = ownerUser.country.trim();
      }
    }
    const newRoom = {
      id: newRoomId,
      name: cleanName,
      description: cleanDesc,
      mode: mode || 'دردشة الأصدقاء',
      image: cleanImage,
      background: cleanBackground,
      ownerId: existingIdx !== -1 ? roomsStore[existingIdx].ownerId : ownerId,
      ...(maxSeats ? { maxSeats } : {}),
      ...(resolvedCountry ? { country: resolvedCountry } : {}),
      ...(levelBadge ? { levelBadge } : {}),
      updatedAt: Date.now()
    };

    if (existingIdx === -1) {
      roomsStore.push(newRoom);
    } else {
      roomsStore[existingIdx] = { ...roomsStore[existingIdx], ...newRoom };
    }
    
    if (!roomDetailsStore[newRoomId]) {
      roomDetailsStore[newRoomId] = {
        id: newRoomId,
        messages: [],
        lockedSeats: [],
        seatOccupants: {},
        background: cleanBackground
      };
    }

    if (ownerId) {
      recordUserDailyActivityAndMedals(ownerId, { broadcast: true });
    }

    saveLocalBackup();
    void syncAppDataToCloudSql(buildCloudSqlSyncPayload()).catch((err) => {
      console.error("[Cloud SQL] Immediate room create flush warning:", err);
    });

    const callerId = String(getVerifiedCaller(req)?.id || '');
    res.json({
      status: "ok",
      room: sanitizeRoomForPublic(newRoom, callerId),
      rooms: roomsStore.map((r: any) => sanitizeRoomForPublic(r, callerId)),
      roomDetails: roomDetailsStore
    });
  });

  // Permanently delete a room (Owner, Staff with canManageRooms, or verified room owner)
  app.delete("/api/rooms/:roomId", async (req, res) => {
    const roomId = Number(req.params.roomId);
    if (!Number.isFinite(roomId) || roomId <= 0) {
      return res.status(400).json({ error: "معرّف الغرفة غير صالح" });
    }
    const isOwner = verifyOwnerCaller(req);
    const isStaffRoomMgr = verifyCallerPermission(req, 'canManageRooms');
    const verifiedCaller = getVerifiedCaller(req);
    const callerId = String(verifiedCaller?.id || '').trim();

    const targetRoom = roomsStore.find((r: any) => Number(r.id) === roomId);
    if (!targetRoom) {
      // Clean any ghost remnants even if already removed from store
      delete roomDetailsStore[roomId];
      lockedRoomIdsStore = lockedRoomIdsStore.filter(id => Number(id) !== roomId);
      httpRoomPresence.delete(String(roomId));
      pruneSessionsForDeletedRooms();
      void deleteRoomFromCloudSql(roomId).catch(() => {});
      saveLocalBackup();
      return res.json({ status: "ok", deletedRoomId: roomId });
    }

    const isRoomOwner = callerId && String(targetRoom.ownerId) === callerId;
    if (!isOwner && !isStaffRoomMgr && !isRoomOwner) {
      return res.status(403).json({ error: "صلاحية المالك أو المشرف المخوّل أو صاحب الغرفة مطلوبة لحذف هذه الغرفة" });
    }

    // 1. Remove from roomsStore
    roomsStore = roomsStore.filter((r: any) => Number(r.id) !== roomId);

    // 2. Remove room details, locks, and presences
    delete roomDetailsStore[roomId];
    lockedRoomIdsStore = lockedRoomIdsStore.filter(id => Number(id) !== roomId);
    httpRoomPresence.delete(String(roomId));
    pruneSessionsForDeletedRooms();

    // 3. Close SFU sessions for all peers in that room
    try {
      for (const [_, peer] of activePeers.entries()) {
        if (peer.roomId && String(peer.roomId) === String(roomId)) {
          void cloudflareSfu.closeUserSessionsInRoom(String(roomId), peer.userId);
        }
      }
    } catch {}

    // 4. Broadcast room-deleted to all connected clients & active peers
    const deletedEvent = { type: "room-deleted", roomId: String(roomId) };
    broadcastRoomEvent(roomId, deletedEvent);
    const deletedWsMsg = JSON.stringify(deletedEvent);
    for (const [peerWs] of activePeers.entries()) {
      if (peerWs.readyState === WebSocket.OPEN) {
        peerWs.send(deletedWsMsg);
      }
    }

    // 5. Delete from Cloud SQL
    void deleteRoomFromCloudSql(roomId).catch((err) => {
      console.error("[Cloud SQL] Room delete error:", err);
    });

    // 6. Save local backup & flush sync
    saveLocalBackup();
    void syncAppDataToCloudSql(buildCloudSqlSyncPayload()).catch(() => {});

    res.json({ status: "ok", deletedRoomId: roomId });
  });

  // Send message inside a room
  app.post("/api/rooms/:roomId/messages", messageRateLimiter, async (req, res) => {
    const roomId = Number(req.params.roomId);
    const {
      id,
      senderId,
      senderName,
      text,
      imageUrl,
      senderAvatar,
      senderBubbleId,
      senderVipLevel,
      senderWealthLevel,
      senderCharismaLevel,
      senderMedalIds,
      senderFamily,
    } = req.body || {};

    const cleanText = typeof text === 'string' ? text.slice(0, 600) : '';
    const hasImagePayload = typeof imageUrl === 'string' && imageUrl.trim().length > 0;
    let validatedImageUrl: string | undefined;

    if (!cleanText.trim() && !hasImagePayload) {
      return res.status(400).json({ error: "Missing message text" });
    }

    const verifiedCaller = getVerifiedCaller(req);
    if (hasImagePayload) {
      if (!verifiedCaller) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً لإرسال الصور في الغرفة" });
      }
      const callerUserObj = findRegisteredUserById(verifiedCaller.id) || verifiedCaller;
      const authoritativeWealthXp = Math.max(0, Math.floor(Number(callerUserObj?.wealthXp || 0)));
      const authoritativeWealthLevel = calculateLevelFromXp(authoritativeWealthXp);
      if (authoritativeWealthLevel < 5) {
        return res.status(403).json({
          error: "إرسال الصور داخل الغرفة متاح بدايةً من مستوى الثراء 5",
          minWealthLevel: 5,
        });
      }
      const safeImg = isSafeRasterImageDataUrl(imageUrl, 180_000);
      if (!safeImg) {
        return res.status(400).json({
          error: "صيغة الصورة غير مدعومة أو حجمها كبير جداً (المدعوم: WebP / JPEG / PNG)",
        });
      }
      validatedImageUrl = safeImg;
    }

    const roomMetaForMsg = roomsStore.find((r: any) => Number(r.id) === roomId);
    const detailForMsg = ensureRoomDetail(roomId, roomMetaForMsg);

    const numericSenderId = verifiedCaller ? Number(verifiedCaller.id) : Number(senderId);
    const hasSenderId = Number.isFinite(numericSenderId) && numericSenderId > 0;
    if (
      hasSenderId &&
      Array.isArray(detailForMsg.chatMutedUserIds) &&
      detailForMsg.chatMutedUserIds.some((id: any) => Number(id) === numericSenderId) &&
      !isRoomModerator(roomMetaForMsg, numericSenderId)
    ) {
      return res.status(403).json({ error: "تم كتم الدردشة عنك داخل هذه الغرفة بقرار الإدارة", chatMuted: true });
    }
    const regSender = hasSenderId ? (findRegisteredUserById(numericSenderId) || null) : null;

    const validBubble = typeof senderBubbleId === 'string' && getStoreBubbleById(senderBubbleId)
      ? senderBubbleId
      : (regSender?.equippedBubbleId && getStoreBubbleById(regSender.equippedBubbleId) ? regSender.equippedBubbleId : null);

    const rawVipLvl = Number(senderVipLevel || regSender?.vipLevel || 0);
    const validVipLevel = Number.isFinite(rawVipLvl) && rawVipLvl >= 1 && rawVipLvl <= 8
      ? Math.floor(rawVipLvl)
      : 0;

    const rawWealthLvl = Number(regSender ? calculateLevelFromXp(Math.max(0, Math.floor(Number(regSender.wealthXp || 0)))) : (senderWealthLevel || 0));
    const validWealthLevel = Number.isFinite(rawWealthLvl) && rawWealthLvl >= 1
      ? Math.min(300, Math.floor(rawWealthLvl))
      : undefined;

    const rawCharismaLvl = Number(senderCharismaLevel || regSender?.charismaLevel || 0);
    const validCharismaLevel = Number.isFinite(rawCharismaLvl) && rawCharismaLvl >= 1
      ? Math.min(300, Math.floor(rawCharismaLvl))
      : undefined;

    const rawMedals = Array.isArray(senderMedalIds)
      ? senderMedalIds
      : (Array.isArray(regSender?.unlockedMedalIds) ? regSender.unlockedMedalIds : []);
    const validMedalIds = Array.from(
      new Set(rawMedals.filter((m: any) => typeof m === 'string' && m.trim().length > 0))
    ).slice(0, 12) as string[];

    let resolvedFamily: { id: number; name: string; badge: string; image: string } | null = null;
    const lookupFamId = Number(senderFamily?.id || regSender?.familyId || 0);
    const matchedFam = lookupFamId > 0 && Array.isArray(familiesStore)
      ? familiesStore.find((f: any) => f && Number(f.id) === lookupFamId)
      : null;
    if (matchedFam) {
      resolvedFamily = {
        id: Number(matchedFam.id),
        name: String(matchedFam.name || ''),
        badge: String(matchedFam.badge || ''),
        image: String(matchedFam.image || ''),
      };
    } else if (senderFamily && typeof senderFamily === 'object' && Number(senderFamily.id) > 0) {
      resolvedFamily = {
        id: Number(senderFamily.id),
        name: String(senderFamily.name || ''),
        badge: String(senderFamily.badge || ''),
        image: String(senderFamily.image || ''),
      };
    }

    const newMsg = {
      id: (typeof id === 'string' && id) ? id : ("msg-" + Date.now() + "-" + Math.floor(Math.random() * 10000)),
      ...(hasSenderId ? { senderId: Math.floor(numericSenderId) } : {}),
      senderName: senderName || regSender?.name || "عضو مجهول",
      senderAvatar: senderAvatar || regSender?.avatar || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=100&auto=format&fit=crop",
      text: cleanText,
      ...(validatedImageUrl ? { imageUrl: validatedImageUrl } : {}),
      senderBubbleId: validBubble,
      senderVipLevel: validVipLevel,
      ...(validWealthLevel ? { senderWealthLevel: validWealthLevel } : {}),
      ...(validCharismaLevel ? { senderCharismaLevel: validCharismaLevel } : {}),
      ...(validMedalIds.length > 0 ? { senderMedalIds: validMedalIds } : {}),
      ...(resolvedFamily ? { senderFamily: resolvedFamily } : {}),
      timestamp: Date.now()
    };

    if (!roomDetailsStore[roomId].messages.some((m: any) => m.id === newMsg.id)) {
      roomDetailsStore[roomId].messages.unshift(newMsg);
      if (roomDetailsStore[roomId].messages.length > 50) {
        roomDetailsStore[roomId].messages = roomDetailsStore[roomId].messages.slice(0, 50);
      }
      // Keep at most 5 active images per room immediately on send to avoid bloat
      if (validatedImageUrl) {
        let imgCount = 0;
        for (const msg of roomDetailsStore[roomId].messages) {
          if (msg && typeof msg.imageUrl === 'string' && msg.imageUrl.length > 0) {
            imgCount++;
            if (imgCount > 5) {
              delete msg.imageUrl;
              msg.imageExpired = true;
            }
          }
        }
      }
    }
    (roomDetailsStore[roomId] as any).updatedAt = Date.now();

    scheduleLocalBackup(1000);

    broadcastRoomEvent(roomId, { type: "chat-message", roomId: String(roomId), message: newMsg });

    res.json({ status: "ok", detail: roomDetailsStore[roomId] });
  });

  // Clear messages inside a room (Room Owner / App Owner / Moderator)
  app.post("/api/rooms/:roomId/messages/clear", async (req, res) => {
    const roomId = Number(req.params.roomId);
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
    const actorUserId = String(getVerifiedCaller(req)?.id || '').trim();
    if (!actorUserId || !isRoomModerator(roomMeta, actorUserId)) {
      return res.status(403).json({ error: "صلاحيات المالك أو المشرف مطلوبة" });
    }
    const actorName = findRegisteredUserById(actorUserId)?.name || "";
    const clearSysMsg = {
      id: `sys-clear-${Date.now()}`,
      senderName: "إدارة الغرفة 🛡️",
      text: actorName
        ? `تم مسح الدردشة بواسطة [${actorName}].`
        : "تم مسح الدردشة بواسطة الإدارة.",
      timestamp: Date.now()
    };
    if (!roomDetailsStore[roomId]) {
      roomDetailsStore[roomId] = { id: roomId, messages: [clearSysMsg], lockedSeats: [], seatOccupants: {} };
    } else {
      roomDetailsStore[roomId].messages = [clearSysMsg];
    }
    (roomDetailsStore[roomId] as any).updatedAt = Date.now();

    saveLocalBackup();

    broadcastRoomEvent(roomId, { type: "room-details-updated", roomId: String(roomId), detail: roomDetailsStore[roomId] });

    res.json({ status: "ok", detail: roomDetailsStore[roomId] });
  });

  // --- Private Direct Messages API (Real-time 1-on-1 Chats) ---
  app.get("/api/messages/private", (req, res) => {
    const userIdNum = Number(req.query.userId);
    if (!userIdNum) {
      return res.json({ chats: {} });
    }
    const userChats: Record<string, any> = {};
    for (const [chatId, chat] of Object.entries(privateMessagesStore)) {
      if (chat && Array.isArray(chat.participants) && chat.participants.includes(userIdNum)) {
        userChats[chatId] = chat;
      }
    }
    res.json({ chats: userChats });
  });

  app.post("/api/messages/private", messageRateLimiter, async (req, res) => {
    const { fromUserId, toUserId, message, senderUser, otherUser } = req.body;
    const fromId = Number(fromUserId);
    const toId = Number(toUserId);
    if (!fromId || !toId || !message || (!message.text && !message.imageUrl && !message.audioUrl && !message.roomShare)) {
      return res.status(400).json({ error: "بيانات الرسالة غير مكتملة" });
    }

    if (areUsersBlocked(fromId, toId)) {
      return res.status(403).json({ error: "تعذر إرسال الرسالة لوجود حظر بين الطرفين", blocked: true });
    }

    const cleanMessage = {
      id: String(message.id || `pm-${Date.now()}-${Math.floor(Math.random() * 1000)}`),
      senderId: fromId,
      senderName: String(message.senderName || senderUser?.name || "عضو"),
      text: String(message.text || "").slice(0, 2000),
      timestamp: Number(message.timestamp) || Date.now(),
      isRead: false,
      ...(isSafeRasterImageDataUrl(message.imageUrl, 900_000)
        ? { imageUrl: isSafeRasterImageDataUrl(message.imageUrl, 900_000) }
        : {}),
      ...(typeof message.audioUrl === "string" && message.audioUrl.startsWith("data:audio/") && message.audioUrl.length <= 1_800_000
        ? { audioUrl: message.audioUrl, audioDurationSec: Math.min(120, Math.max(1, Number(message.audioDurationSec) || 1)) }
        : {}),
      ...(message.roomShare ? { roomShare: message.roomShare } : {}),
    };

    const chatId = Math.min(fromId, toId) + "_" + Math.max(fromId, toId);
    if (!privateMessagesStore[chatId]) {
      privateMessagesStore[chatId] = {
        chatId,
        participants: [fromId, toId],
        users: {
          [String(fromId)]: senderUser,
          [String(toId)]: otherUser
        },
        messages: []
      };
    } else {
      if (!privateMessagesStore[chatId].users) privateMessagesStore[chatId].users = {};
      if (senderUser) privateMessagesStore[chatId].users[String(fromId)] = senderUser;
      if (otherUser) privateMessagesStore[chatId].users[String(toId)] = otherUser;
    }

    if (!privateMessagesStore[chatId].messages.some((m: any) => m.id === cleanMessage.id)) {
      privateMessagesStore[chatId].messages.push(cleanMessage);
      if (privateMessagesStore[chatId].messages.length > 100) {
        privateMessagesStore[chatId].messages = privateMessagesStore[chatId].messages.slice(-100);
      }
    }
    const previewLabel = cleanMessage.imageUrl
      ? (cleanMessage.text ? `📷 ${cleanMessage.text}` : "📷 صورة")
      : cleanMessage.audioUrl
      ? "🎤 رسالة صوتية"
      : cleanMessage.text;
    privateMessagesStore[chatId].lastMessage = {
      text: previewLabel,
      senderId: fromId,
      timestamp: cleanMessage.timestamp
    };
    privateMessagesStore[chatId].updatedAt = Date.now();

    scheduleLocalBackup(1000);

    // Broadcast to recipient via O(1) user index
    const payload = JSON.stringify({
      type: "private-message-received",
      chatId,
      fromUserId: fromId,
      toUserId: toId,
      message: cleanMessage,
      senderUser
    });
    sendToUserPeers(toId, payload);

    res.json({ status: "ok", chat: privateMessagesStore[chatId], message: cleanMessage });
  });

  app.post("/api/messages/private/read", (req, res) => {
    const readerId = Number(req.body?.readerId);
    const otherId = Number(req.body?.otherUserId);
    if (!readerId || !otherId) return res.status(400).json({ error: "Invalid params" });
    const chatId = Math.min(readerId, otherId) + "_" + Math.max(readerId, otherId);
    const chat = privateMessagesStore[chatId];
    if (chat && Array.isArray(chat.messages)) {
      let changed = false;
      for (const m of chat.messages) {
        if (Number(m.senderId) === otherId && !m.isRead) {
          m.isRead = true;
          changed = true;
        }
      }
      if (changed) scheduleLocalBackup(800);
    }
    const payload = JSON.stringify({ type: "dm-read", readerId, otherUserId: otherId });
    for (const [peerWs, peer] of activePeers.entries()) {
      if (String(peer.userId) === String(otherId) && peerWs.readyState === WebSocket.OPEN) {
        peerWs.send(payload);
      }
    }
    res.json({ ok: true });
  });

  // --- Private Chat Lucky Envelope API (ظرف حظ بالخاص مع خصم 30% للتطبيق) ---
  app.post("/api/messages/private/lucky-bag/send", (req, res) => {
    try {
      const verifiedCaller = getVerifiedCaller(req);
      if (!verifiedCaller) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
      }
      const { toUserId, amount, note } = req.body || {};
      const fromIdNum = Number(verifiedCaller.id);
      const toIdNum = Number(toUserId);
      const grossCoins = Math.floor(Number(amount));

      if (!Number.isFinite(toIdNum) || toIdNum <= 0 || fromIdNum === toIdNum) {
        return res.status(400).json({ error: "بيانات المرسل أو المستلم غير صالحة" });
      }
      if (toIdNum === 10001) {
        return res.status(400).json({ error: "لا يمكن إرسال ظرف حظ لحساب النظام" });
      }
      if (!Number.isFinite(grossCoins) || grossCoins < 100 || grossCoins > 500_000_000) {
        return res.status(400).json({ error: "يجب أن يكون المبلغ بين 100 و 500,000,000 عملة" });
      }

      const senderIdx = registeredUsersStore.findIndex(
        (u: any) => u && u.user && Number(u.user.id) === fromIdNum
      );
      if (senderIdx === -1) {
        return res.status(404).json({ error: "تعذر العثور على حساب المرسل" });
      }
      const receiverIdx = registeredUsersStore.findIndex(
        (u: any) => u && u.user && Number(u.user.id) === toIdNum
      );
      if (receiverIdx === -1) {
        return res.status(404).json({ error: "تعذر العثور على حساب المستلم" });
      }

      const senderEntry = registeredUsersStore[senderIdx];
      const receiverEntry = registeredUsersStore[receiverIdx];
      const appFeeCoins = Math.floor(grossCoins * 0.30);
      const netCoins = grossCoins - appFeeCoins;
      if (netCoins <= 0) {
        return res.status(400).json({ error: "صافي المبلغ بعد الرسوم يجب أن يكون أكبر من صفر" });
      }

      const cleanNote = typeof note === "string" ? note.trim().slice(0, 80) : "";
      const idemKey = getRequestIdemKey(req);
      const tx = economyDb.applyAtomicBatch(
        [{
          userId: fromIdNum,
          currency: 'coins',
          delta: -grossCoins,
          reason: 'private_lucky_bag_send',
          refType: 'private_lucky_bag',
          refId: String(toIdNum),
          actorUserId: fromIdNum,
          idempotencyKey: idemKey,
          seedCoins: getUserSeedCoins(senderEntry.user),
          seedDiamonds: getUserSeedDiamonds(senderEntry.user),
          meta: { fee: appFeeCoins, netCoins },
        }],
        idemKey ? { key: `pmlbag_send:${fromIdNum}:${idemKey}`, userId: fromIdNum, endpoint: '/api/messages/private/lucky-bag/send' } : undefined
      );
      if (tx.replayed && tx.cachedResponse) return res.json(tx.cachedResponse);
      const sw = tx.wallets.get(fromIdNum)!;
      const now = sw.updatedAt;
      const nextSenderBal = sw.coins;
      syncWalletToUserEntry(senderEntry, sw);
      registeredUsersStore[senderIdx] = { ...normalizeUserEntry(senderEntry), updatedAt: now };

      appRevenueStore.privateLuckyBagFeesCoins =
        Math.max(0, Math.floor(Number(appRevenueStore.privateLuckyBagFeesCoins) || 0)) + appFeeCoins;
      appRevenueStore.privateLuckyBagCount =
        Math.max(0, Math.floor(Number(appRevenueStore.privateLuckyBagCount) || 0)) + 1;

      const senderSummary = buildDmUserSummaryServer(senderEntry.user, fromIdNum);
      const receiverSummary = buildDmUserSummaryServer(receiverEntry.user, toIdNum);
      const chatId = Math.min(fromIdNum, toIdNum) + "_" + Math.max(fromIdNum, toIdNum);

      if (!privateMessagesStore[chatId]) {
        privateMessagesStore[chatId] = {
          chatId,
          participants: [fromIdNum, toIdNum],
          users: {
            [String(fromIdNum)]: senderSummary,
            [String(toIdNum)]: receiverSummary,
          },
          messages: [],
        };
      } else {
        if (!privateMessagesStore[chatId].users) privateMessagesStore[chatId].users = {};
        privateMessagesStore[chatId].users[String(fromIdNum)] = senderSummary;
        privateMessagesStore[chatId].users[String(toIdNum)] = receiverSummary;
        if (!Array.isArray(privateMessagesStore[chatId].messages)) {
          privateMessagesStore[chatId].messages = [];
        }
      }

      const bagId = `pmlbag-${now}-${crypto.randomBytes(4).toString("hex")}`;
      const luckyBagPayload = {
        bagId,
        senderId: fromIdNum,
        senderName: senderSummary.name,
        senderAvatar: senderSummary.avatar,
        recipientId: toIdNum,
        recipientName: receiverSummary.name,
        recipientAvatar: receiverSummary.avatar,
        grossCoins,
        appFeeCoins,
        netCoins,
        note: cleanNote,
        status: "pending" as const,
        createdAt: now,
      };

      const luckyMessage = {
        id: `pm-lbag-${now}-${crypto.randomBytes(3).toString("hex")}`,
        senderId: fromIdNum,
        senderName: senderSummary.name,
        text: `🧧 ظرف حظ خاص بقيمة ${netCoins.toLocaleString("en-US")} عملة${cleanNote ? ` · ${cleanNote}` : ""}`,
        timestamp: now,
        privateLuckyBag: luckyBagPayload,
      };

      privateMessagesStore[chatId].messages.push(luckyMessage);
      if (privateMessagesStore[chatId].messages.length > 100) {
        privateMessagesStore[chatId].messages = privateMessagesStore[chatId].messages.slice(-100);
      }
      privateMessagesStore[chatId].lastMessage = {
        text: luckyMessage.text,
        senderId: fromIdNum,
        timestamp: now,
      };
      privateMessagesStore[chatId].updatedAt = now;

      saveLocalBackup();
      broadcastUserWalletEvent(registeredUsersStore[senderIdx].user);

      const pmPayload = JSON.stringify({
        type: "private-message-received",
        chatId,
        fromUserId: fromIdNum,
        toUserId: toIdNum,
        message: luckyMessage,
        senderUser: senderSummary,
        otherUser: receiverSummary,
      });
      for (const [peerWs, peer] of activePeers.entries()) {
        const pid = String(peer.userId);
        if ((pid === String(toIdNum) || pid === String(fromIdNum)) && peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(pmPayload);
        }
      }

      const pmSendRespPayload = {
        status: "ok",
        message: luckyMessage,
        bag: luckyBagPayload,
        chatId,
        newBalance: nextSenderBal,
        user: registeredUsersStore[senderIdx].user,
        serverNow: now,
      };
      if (idemKey) {
        economyDb.saveIdempotency(`pmlbag_send:${fromIdNum}:${idemKey}`, fromIdNum, '/api/messages/private/lucky-bag/send', pmSendRespPayload);
      }
      res.json(pmSendRespPayload);
    } catch (err: any) {
      return sendEconomyTxError(res, err, "فشل في إرسال ظرف الحظ");
    }
  });

  app.post("/api/messages/private/lucky-bag/claim", (req, res) => {
    try {
      const verifiedCaller = getVerifiedCaller(req);
      if (!verifiedCaller) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
      }
      const { bagId } = req.body || {};
      const cleanBagId = typeof bagId === "string" ? bagId.trim() : "";
      const claimerIdNum = Number(verifiedCaller.id);

      if (!cleanBagId || !Number.isFinite(claimerIdNum) || claimerIdNum <= 0) {
        return res.status(400).json({ error: "بيانات الظرف غير مكتملة" });
      }

      const claimerIdx = registeredUsersStore.findIndex(
        (u: any) => u && u.user && Number(u.user.id) === claimerIdNum
      );
      if (claimerIdx === -1) {
        return res.status(404).json({ error: "تعذر العثور على حساب المستلم" });
      }

      let targetChatId: string | null = null;
      let targetMsg: any = null;
      for (const [cId, chat] of Object.entries(privateMessagesStore)) {
        if (!chat || !Array.isArray(chat.messages)) continue;
        const found = chat.messages.find(
          (m: any) => m && m.privateLuckyBag && String(m.privateLuckyBag.bagId) === cleanBagId
        );
        if (found) {
          targetChatId = cId;
          targetMsg = found;
          break;
        }
      }

      if (!targetChatId || !targetMsg || !targetMsg.privateLuckyBag) {
        return res.status(404).json({ error: "لم يتم العثور على ظرف الحظ" });
      }

      const bag = targetMsg.privateLuckyBag;
      if (Number(bag.recipientId) !== claimerIdNum) {
        return res.status(403).json({ error: "هذا الظرف مخصص للمستلم فقط" });
      }

      const claimerEntry = registeredUsersStore[claimerIdx];
      const currentBal = getUserSeedCoins(claimerEntry.user);

      if (bag.status === "claimed") {
        return res.json({
          status: "ok",
          alreadyClaimed: true,
          bag,
          message: targetMsg,
          chatId: targetChatId,
          claimedAmount: bag.netCoins,
          newBalance: currentBal,
          user: claimerEntry.user,
          serverNow: Date.now(),
        });
      }

      const creditAmount = Math.max(0, Math.floor(Number(bag.netCoins) || 0));
      const claimIdem = `pmlbag_claim:${cleanBagId}:${claimerIdNum}`;
      const tx = economyDb.applyAtomicBatch(
        [{
          userId: claimerIdNum,
          currency: 'coins',
          delta: creditAmount,
          reason: 'private_lucky_bag_claim',
          refType: 'private_lucky_bag',
          refId: cleanBagId,
          actorUserId: claimerIdNum,
          idempotencyKey: claimIdem,
          seedCoins: currentBal,
          seedDiamonds: getUserSeedDiamonds(claimerEntry.user),
        }],
        { key: claimIdem, userId: claimerIdNum, endpoint: '/api/messages/private/lucky-bag/claim' }
      );
      if (tx.replayed && tx.cachedResponse) return res.json(tx.cachedResponse);
      bag.status = "claimed";
      const cw = tx.wallets.get(claimerIdNum)!;
      const now = cw.updatedAt;
      const nextBal = cw.coins;
      bag.claimedAt = now;
      if (privateMessagesStore[targetChatId]) {
        privateMessagesStore[targetChatId].updatedAt = now;
      }

      syncWalletToUserEntry(claimerEntry, cw);
      registeredUsersStore[claimerIdx] = { ...normalizeUserEntry(claimerEntry), updatedAt: now };

      saveLocalBackup();
      broadcastUserWalletEvent(registeredUsersStore[claimerIdx].user);

      const updatePayload = JSON.stringify({
        type: "private-lucky-bag-updated",
        chatId: targetChatId,
        bagId: cleanBagId,
        senderId: Number(bag.senderId),
        recipientId: Number(bag.recipientId),
        status: "claimed",
        claimedAt: now,
        bag,
      });
      for (const [peerWs, peer] of activePeers.entries()) {
        const pid = String(peer.userId);
        if ((pid === String(bag.senderId) || pid === String(bag.recipientId)) && peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(updatePayload);
        }
      }

      const pmClaimRespPayload = {
        status: "ok",
        alreadyClaimed: false,
        bag,
        message: targetMsg,
        chatId: targetChatId,
        claimedAmount: creditAmount,
        newBalance: nextBal,
        user: registeredUsersStore[claimerIdx].user,
        serverNow: now,
      };
      economyDb.saveIdempotency(claimIdem, claimerIdNum, '/api/messages/private/lucky-bag/claim', pmClaimRespPayload);
      res.json(pmClaimRespPayload);
    } catch (err: any) {
      return sendEconomyTxError(res, err, "تعذر فتح واستلام ظرف الحظ");
    }
  });

  // Occupy/Free voice seats inside active room (delegates to shared atomic mutation helper)
  app.post("/api/rooms/:roomId/seats/occupy", async (req, res) => {
    const roomId = Number(req.params.roomId);
    const { seatNum, user, vacateUserId, actorUserId } = req.body || {};
    const result = applySeatMutation({
      roomId,
      seatNum: seatNum !== null && seatNum !== undefined ? Number(seatNum) : null,
      user: user || null,
      vacateUserId: vacateUserId ?? null,
      actorUserId: actorUserId ?? null
    });
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error, ...(result.detail ? { detail: result.detail } : {}) });
    }
    res.json({ status: "ok", seq: result.seq, detail: result.detail });
  });

  // Lock/Unlock microphone seats inside active room (Room Moderator only)
  app.post("/api/rooms/:roomId/seats/lock", async (req, res) => {
    const roomId = Number(req.params.roomId);
    const { seatNum, isLocked, actorUserId } = req.body || {};
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
    const callerId = String(getVerifiedCaller(req)?.id || '').trim();
    if (!isRoomModerator(roomMeta, callerId)) {
      return res.status(403).json({ error: "صلاحيات المالك أو المشرف مطلوبة" });
    }
    const detail = ensureRoomDetail(roomId, roomMeta);

    let locked = detail.lockedSeats || [];
    let kickedUid: string | null = null;
    if (isLocked) {
      if (!locked.includes(seatNum)) {
         locked.push(seatNum);
      }
      if (detail.seatOccupants[seatNum]) {
         kickedUid = detail.seatOccupants[seatNum]?.id ? String(detail.seatOccupants[seatNum].id) : null;
         delete detail.seatOccupants[seatNum];
      }
      if (detail.seatCharms) {
        delete detail.seatCharms[seatNum];
      }
    } else {
      locked = locked.filter(n => n !== seatNum);
    }
    pruneOrphanSeatCharms(detail, Number(roomMeta?.maxSeats || 0) || undefined);
    stopMusicIfPlayerNotSeated(roomId, detail);

    detail.lockedSeats = locked;
    const seq = bumpRoomSeatSeq(detail);
    (detail as any).updatedAt = Date.now();

    if (kickedUid) {
      broadcastRoomEvent(roomId, {
        type: "seat-kicked",
        roomId: String(roomId),
        userId: kickedUid,
        seatNum
      });
    }
    broadcastSeatStateUpdated(roomId, detail, { action: isLocked ? 'lock' : 'unlock', seatNum });
    broadcastRoomEvent(roomId, { type: "room-details-updated", roomId: String(roomId), seq, serverNow: Date.now(), detail: buildLightRoomDetailForBroadcast(detail) });
    broadcastRoomParticipants(roomId);
    invalidateRoomAudioAcl(roomId);
    scheduleLocalBackup(1200);

    res.json({ status: "ok", seq, detail });
  });

  // Lock/Unlock all empty seats inside active room
  app.post("/api/rooms/:roomId/seats/lock-all", async (req, res) => {
    const roomId = Number(req.params.roomId);
    const { lockAll } = req.body || {};
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
    const actorUserId = String(getVerifiedCaller(req)?.id || '').trim();
    if (!actorUserId || !isRoomModerator(roomMeta, actorUserId)) {
      return res.status(403).json({ error: "صلاحيات المالك أو المشرف مطلوبة" });
    }
    const detail = ensureRoomDetail(roomId, roomMeta);
    const maxSeats = Number(roomMeta?.maxSeats || 10);
    if (lockAll) {
      const nextLocked = new Set<number>(detail.lockedSeats || []);
      for (let s = 1; s <= maxSeats; s++) {
        if (!detail.seatOccupants?.[s]) {
          nextLocked.add(s);
        }
      }
      detail.lockedSeats = Array.from(nextLocked);
    } else {
      detail.lockedSeats = [];
    }
    const sysMsg = {
      id: `sys-lockall-${Date.now()}`,
      senderName: "إدارة الغرفة 🛡️",
      text: lockAll ? "تم قفل جميع المقاعد الفارغة." : "تم فتح جميع المقاعد الفارغة.",
      timestamp: Date.now()
    };
    detail.messages.unshift(sysMsg);
    detail.messages = detail.messages.slice(0, 50);
    const seq = bumpRoomSeatSeq(detail);
    (detail as any).updatedAt = Date.now();
    broadcastSeatStateUpdated(roomId, detail, { action: lockAll ? 'lock-all' : 'unlock-all' });
    broadcastRoomEvent(roomId, { type: "chat-message", roomId: String(roomId), message: sysMsg });
    broadcastRoomEvent(roomId, { type: "room-details-updated", roomId: String(roomId), seq, serverNow: Date.now(), detail });
    scheduleLocalBackup(1200);
    res.json({ status: "ok", seq, detail });
  });

  // Force Mute / Unmute a seated speaker (Owner/Moderators)
  app.post("/api/rooms/:roomId/mic-mute", async (req, res) => {
    const roomId = Number(req.params.roomId);
    const { targetUserId, muted } = req.body || {};
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
    const actorUserId = String(getVerifiedCaller(req)?.id || '').trim();
    if (!actorUserId || !isRoomModerator(roomMeta, actorUserId)) {
      return res.status(403).json({ error: "صلاحيات المالك أو المشرف مطلوبة" });
    }
    const detail = ensureRoomDetail(roomId, roomMeta);
    const tIdStr = String(targetUserId || '').trim();
    if (!tIdStr) return res.status(400).json({ error: "Invalid targetUserId" });

    const actorUser = findRegisteredUserById(actorUserId);
    const targetUser = findRegisteredUserById(tIdStr);
    if (
      muted &&
      String(actorUserId) !== tIdStr &&
      Number(actorUserId) !== OWNER_USER_ID &&
      (Number(tIdStr) === OWNER_USER_ID ||
        (targetUser &&
          actorUser &&
          getStaffRoleRank(getUserStaffRole(targetUser)) > getStaffRoleRank(getUserStaffRole(actorUser))))
    ) {
      return res.status(403).json({ error: "لا يمكن كتم مايك رتبة إدارية أعلى" });
    }

    if (muted) {
      if (!detail.mutedUserIds!.includes(tIdStr)) {
        detail.mutedUserIds!.push(tIdStr);
      }
      const muteSockets = getRoomPeerSockets(roomId);
      if (muteSockets) {
        for (const peerWs of muteSockets) {
          const peer = activePeers.get(peerWs);
          if (peer && String(peer.userId) === tIdStr) {
            peer.isMicOn = false;
            peer.isSpeaking = false;
          }
        }
      }
      void cloudflareSfu.revokeUserPublishInRoom(roomId, tIdStr);
    } else {
      detail.mutedUserIds = detail.mutedUserIds!.filter((id: string) => id !== tIdStr);
    }

    const targetLabel = targetUser?.name || `عضو #${tIdStr}`;
    const sysMsg = {
      id: `sys-mmute-${Date.now()}`,
      senderName: "إدارة الغرفة 🛡️",
      text: muted
        ? `تم كتم مايك [${targetLabel}] من إدارة الغرفة.`
        : `تم فتح مايك [${targetLabel}] من إدارة الغرفة.`,
      timestamp: Date.now()
    };
    detail.messages.unshift(sysMsg);
    detail.messages = detail.messages.slice(0, 50);
    (detail as any).updatedAt = Date.now();
    invalidateRoomAudioAcl(roomId);
    scheduleLocalBackup(800);

    broadcastRoomEvent(roomId, {
      type: "force-mic-mute",
      roomId: String(roomId),
      targetUserId: tIdStr,
      muted: Boolean(muted)
    });
    if (muted) {
      broadcastRoomEvent(roomId, {
        type: "voice-status",
        userId: tIdStr,
        isMicOn: false,
        isSpeaking: false
      });
    }
    broadcastRoomEvent(roomId, { type: "chat-message", roomId: String(roomId), message: sysMsg });
    broadcastRoomEvent(roomId, { type: "room-details-updated", roomId: String(roomId), detail: buildLightRoomDetailForBroadcast(detail) });
    res.json({ status: "ok", detail });
  });

  // Kick user from room (Owner/Moderators, 10 min cooldown)
  app.post("/api/rooms/:roomId/kick", async (req, res) => {
    const roomId = Number(req.params.roomId);
    const { targetUserId, targetName, durationMinutes = 10 } = req.body || {};
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
    const actorUserId = String(getVerifiedCaller(req)?.id || '').trim();
    if (!actorUserId || !isRoomModerator(roomMeta, actorUserId)) {
      return res.status(403).json({ error: "صلاحيات المالك أو المشرف مطلوبة" });
    }
    const tIdStr = String(targetUserId || '').trim();
    const actorUser = findRegisteredUserById(actorUserId);
    const targetUser = findRegisteredUserById(tIdStr);
    if (
      !tIdStr ||
      Number(tIdStr) === OWNER_USER_ID ||
      (roomMeta && String(roomMeta.ownerId) === tIdStr && Number(actorUserId) !== OWNER_USER_ID) ||
      (Number(actorUserId) !== OWNER_USER_ID &&
        targetUser &&
        actorUser &&
        getStaffRoleRank(getUserStaffRole(targetUser)) > getStaffRoleRank(getUserStaffRole(actorUser)))
    ) {
      return res.status(403).json({ error: "لا يمكن طرد مالك الغرفة أو رتبة إدارية أعلى" });
    }

    const detail = ensureRoomDetail(roomId, roomMeta);
    const until = Date.now() + Math.max(1, Number(durationMinutes)) * 60 * 1000;
    detail.kickedUsers![tIdStr] = until;

    clearPendingDisconnectTimer(String(roomId), tIdStr);
    clearUserRoomSession(tIdStr, roomId);
    removeHttpRoomPresence(String(roomId), tIdStr);
    vacateUserSeatsInRoom(roomId, tIdStr);

    const kickSockets = getRoomPeerSockets(roomId);
    if (kickSockets) {
      for (const peerWs of Array.from(kickSockets)) {
        const peer = activePeers.get(peerWs);
        if (peer && String(peer.userId) === tIdStr) {
          if (peerWs.readyState === WebSocket.OPEN) {
            peerWs.send(JSON.stringify({
              type: "kicked-from-room",
              roomId: String(roomId),
              targetUserId: tIdStr,
              until,
              reason: `تم طردك من الغرفة لمدة ${durationMinutes} دقائق بقرار الإدارة`
            }));
          }
          peer.roomId = "";
          peer.isMicOn = false;
          peer.isSpeaking = false;
          removePeerFromRoomIndex(peerWs);
        }
      }
    }
    void cloudflareSfu.closeUserSessionsInRoom(roomId, tIdStr);

    const sysMsg = {
      id: `sys-kick-${Date.now()}`,
      senderName: "إدارة الغرفة 🛡️",
      text: `تم إبعاد [${targetName || `عضو #${tIdStr}`}] من الغرفة بقرار الإدارة.`,
      timestamp: Date.now()
    };
    detail.messages.unshift(sysMsg);
    detail.messages = detail.messages.slice(0, 50);
    const seq = Number(detail.seatSeq) || bumpRoomSeatSeq(detail);
    (detail as any).updatedAt = Date.now();

    invalidateRoomAudioAcl(roomId);
    broadcastSeatStateUpdated(roomId, detail, { action: 'kick', userId: tIdStr });
    broadcastRoomEvent(roomId, { type: "peer-left", userId: tIdStr });
    broadcastRoomEvent(roomId, { type: "chat-message", roomId: String(roomId), message: sysMsg });
    broadcastRoomEvent(roomId, { type: "room-details-updated", roomId: String(roomId), seq, serverNow: Date.now(), detail: buildLightRoomDetailForBroadcast(detail) });
    broadcastRoomParticipants(roomId);
    broadcastRoomCountsToAll();
    scheduleLocalBackup(1200);
    res.json({ status: "ok", seq, detail });
  });

  // Mic Request Queue (Raise Hand / Accept / Reject)
  app.post("/api/rooms/:roomId/mic-requests", async (req, res) => {
    const roomId = Number(req.params.roomId);
    const { action, user, seatNum } = req.body || {};
    const verifiedCaller = getVerifiedCaller(req);
    const actorUserId = String(verifiedCaller?.id || '').trim();
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
    const detail = ensureRoomDetail(roomId, roomMeta);
    const targetIdStr = String(user?.id || '').trim();
    if (!targetIdStr) return res.status(400).json({ error: "Missing user" });

    if (action === 'request') {
      if (!verifiedCaller || String(verifiedCaller.id) !== targetIdStr) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
      }
      const alreadySeated = Object.values(detail.seatOccupants || {}).some((o: any) => o && String(o.id) === targetIdStr);
      if (alreadySeated) return res.json({ status: "ok", detail });
      if (!detail.micRequests!.some((r: any) => String(r.userId) === targetIdStr)) {
        detail.micRequests!.push({
          userId: verifiedCaller.id,
          name: verifiedCaller.name || `عضو #${targetIdStr}`,
          avatar: verifiedCaller.avatar || '',
          level: verifiedCaller.level || 1,
          requestedAt: Date.now()
        });
      }
    } else if (action === 'cancel') {
      if (!verifiedCaller || (String(verifiedCaller.id) !== targetIdStr && !isRoomModerator(roomMeta, actorUserId))) {
        return res.status(403).json({ error: "غير مصرح" });
      }
      detail.micRequests = detail.micRequests!.filter((r: any) => String(r.userId) !== targetIdStr);
    } else if (action === 'reject') {
      if (!actorUserId || !isRoomModerator(roomMeta, actorUserId)) {
        return res.status(403).json({ error: "صلاحيات المالك أو المشرف مطلوبة" });
      }
      detail.micRequests = detail.micRequests!.filter((r: any) => String(r.userId) !== targetIdStr);
    } else if (action === 'accept') {
      if (!actorUserId || !isRoomModerator(roomMeta, actorUserId)) {
        return res.status(403).json({ error: "صلاحيات المالك أو المشرف مطلوبة" });
      }
      const reqEntry = detail.micRequests!.find((r: any) => String(r.userId) === targetIdStr);
      detail.micRequests = detail.micRequests!.filter((r: any) => String(r.userId) !== targetIdStr);

      const maxSeats = Number(roomMeta?.maxSeats || 10);
      const lockedSet = new Set(detail.lockedSeats || []);
      let assignedSeat: number | null = seatNum && !detail.seatOccupants?.[Number(seatNum)] ? Number(seatNum) : null;
      if (!assignedSeat) {
        for (let s = 1; s <= maxSeats; s++) {
          if (!detail.seatOccupants?.[s] && !lockedSet.has(s)) {
            assignedSeat = s;
            break;
          }
        }
      }
      if (!assignedSeat) {
        for (let s = 1; s <= maxSeats; s++) {
          if (!detail.seatOccupants?.[s]) {
            assignedSeat = s;
            break;
          }
        }
      }
      if (!assignedSeat) {
        return res.status(409).json({ error: "لا توجد مقاعد فارغة حالياً", detail });
      }

      // Seat the requested user cleanly
      const regUser = registeredUsersStore.find((u: any) => u?.user && String(u.user.id) === targetIdStr)?.user;
      const occObj = {
        ...(regUser || reqEntry || user),
        id: user.id,
        name: regUser?.name || reqEntry?.name || user.name,
        avatar: regUser?.avatar || reqEntry?.avatar || user.avatar,
        level: regUser?.level || reqEntry?.level || user.level || 1,
        seatedAt: Date.now()
      };
      if (!detail.seatCharms || typeof detail.seatCharms !== 'object') detail.seatCharms = {};
      const wasSameSeat = String(detail.seatOccupants[assignedSeat]?.id || '') === targetIdStr;
      Object.keys(detail.seatOccupants).forEach(k => {
        const oldNum = Number(k);
        if (String(detail.seatOccupants[oldNum]?.id) === targetIdStr) {
          delete detail.seatOccupants[oldNum];
          if (oldNum !== assignedSeat) {
            delete detail.seatCharms![oldNum];
          }
        }
      });
      if (!wasSameSeat) {
        delete detail.seatCharms[assignedSeat];
      }
      detail.seatOccupants[assignedSeat] = occObj;
      detail.lockedSeats = (detail.lockedSeats || []).filter(n => n !== assignedSeat);
      pruneOrphanSeatCharms(detail, maxSeats);
    }

    (detail as any).updatedAt = Date.now();
    saveLocalBackup();
    broadcastRoomEvent(roomId, { type: "room-details-updated", roomId: String(roomId), detail });
    broadcastRoomParticipants(roomId);
    res.json({ status: "ok", detail });
  });

  // Reset Seat Charms & Room Heat
  app.post("/api/rooms/:roomId/charm/reset", async (req, res) => {
    const roomId = Number(req.params.roomId);
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
    const actorUserId = String(getVerifiedCaller(req)?.id || '').trim();
    if (!actorUserId || !isRoomModerator(roomMeta, actorUserId)) {
      return res.status(403).json({ error: "صلاحيات المالك أو المشرف مطلوبة" });
    }
    const detail = ensureRoomDetail(roomId, roomMeta);
    detail.seatCharms = {};
    detail.roomHeat = 0;
    const sysMsg = {
      id: `sys-charm-${Date.now()}`,
      senderName: "إدارة الغرفة 💎",
      text: "تم تصفير عداد الكاريزما وحماس الغرفة لبدء جولة جديدة!",
      timestamp: Date.now()
    };
    detail.messages.unshift(sysMsg);
    detail.messages = detail.messages.slice(0, 50);
    (detail as any).updatedAt = Date.now();
    saveLocalBackup();
    broadcastRoomEvent(roomId, { type: "chat-message", roomId: String(roomId), message: sysMsg });
    broadcastRoomEvent(roomId, { type: "room-details-updated", roomId: String(roomId), detail });
    res.json({ status: "ok", detail });
  });

  // Start / Stop Synchronized Room PK Battle
  app.post("/api/rooms/:roomId/pk", async (req, res) => {
    const roomId = Number(req.params.roomId);
    const { action, actorName, durationSec = 180 } = req.body || {};
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
    const actorUserId = String(getVerifiedCaller(req)?.id || '').trim();
    if (!actorUserId || !isRoomModerator(roomMeta, actorUserId)) {
      return res.status(403).json({ error: "صلاحيات المالك أو المشرف مطلوبة" });
    }
    const detail = ensureRoomDetail(roomId, roomMeta);
    const maxSeats = Number(roomMeta?.maxSeats || 10);
    const halfSeats = Math.ceil(maxSeats / 2);

    if (action === 'start') {
      const dur = Math.max(60, Math.min(600, Number(durationSec) || 180));
      detail.pkBattle = {
        active: true,
        redScore: 0,
        blueScore: 0,
        endsAt: Date.now() + dur * 1000,
        startedBy: String(actorName || "الإدارة"),
        durationSec: dur
      };
      if (roomMeta) roomMeta.isPk = true;
      const minsLabel = Math.round(dur / 60);
      const sysMsg = {
        id: `sys-pk-start-${Date.now()}`,
        senderName: "تحدي PK الغرفة ⚔️",
        text: `بدأت معركة الـ PK لمدة ${minsLabel} دقائق! الفريق الأحمر (مقاعد 1-${halfSeats}) ⚔️ الفريق الأزرق (مقاعد ${halfSeats + 1}-${maxSeats}). ادعموا فريقكم بالهدايا!`,
        timestamp: Date.now()
      };
      detail.messages.unshift(sysMsg);
      detail.messages = detail.messages.slice(0, 50);
      broadcastRoomEvent(roomId, { type: "chat-message", roomId: String(roomId), message: sysMsg });
    } else {
      const prev = detail.pkBattle;
      let resultText = "انتهى تحدي PK الغرفة!";
      if (prev) {
        if (prev.redScore > prev.blueScore) {
          resultText = `🏆 فاز الفريق الأحمر في تحدي الـ PK بنتيجة ${prev.redScore.toLocaleString()} مقابل ${prev.blueScore.toLocaleString()}!`;
        } else if (prev.blueScore > prev.redScore) {
          resultText = `🏆 فاز الفريق الأزرق في تحدي الـ PK بنتيجة ${prev.blueScore.toLocaleString()} مقابل ${prev.redScore.toLocaleString()}!`;
        } else {
          resultText = `🤝 انتهى تحدي الـ PK بالتعادل (${prev.redScore.toLocaleString()} نقطة لكل فريق)!`;
        }
      }
      detail.pkBattle = null;
      if (roomMeta) roomMeta.isPk = false;
      const sysMsg = {
        id: `sys-pk-end-${Date.now()}`,
        senderName: "تحدي PK الغرفة ⚔️",
        text: resultText,
        timestamp: Date.now()
      };
      detail.messages.unshift(sysMsg);
      detail.messages = detail.messages.slice(0, 50);
      broadcastRoomEvent(roomId, { type: "chat-message", roomId: String(roomId), message: sysMsg });
    }

    (detail as any).updatedAt = Date.now();
    saveLocalBackup();
    const safeRoom = roomMeta ? sanitizeRoomForPublic(roomMeta) : undefined;
    if (safeRoom) broadcastRoomEvent(roomId, { type: "room-updated", room: safeRoom });
    broadcastRoomEvent(roomId, { type: "room-details-updated", roomId: String(roomId), detail, ...(safeRoom ? { room: safeRoom } : {}) });
    res.json({ status: "ok", detail });
  });

  // In-Room Server-Authoritative Interactive Activities (Dice, Seat Wheel, Topic)
  app.post("/api/rooms/:roomId/activity", async (req, res) => {
    const roomId = Number(req.params.roomId);
    const { type, user } = req.body || {};
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
    const detail = ensureRoomDetail(roomId, roomMeta);
    const actorName = String(user?.name || "عضو");

    let msgText = "";
    let senderName = "أدوات الغرفة 🎲";

    if (type === 'dice') {
      const roll = Math.floor(Math.random() * 6) + 1;
      const diceIcons = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣'];
      msgText = `🎲 رمى [${actorName}] النرد وحصل على الرقم ${diceIcons[roll - 1]} (${roll})!`;
    } else if (type === 'wheel') {
      const seated = Object.entries(detail.seatOccupants || {})
        .filter(([, occ]: [string, any]) => occ && occ.name)
        .map(([seat, occ]: [string, any]) => ({ seat: Number(seat), name: occ.name }));
      if (seated.length > 0) {
        const picked = seated[Math.floor(Math.random() * seated.length)];
        msgText = `🎡 قرعة الجالسين (بواسطة ${actorName}): تم اختيار [${picked.name}] على المقعد #${picked.seat}!`;
      } else {
        const parts = getRoomParticipants(roomId);
        if (parts.length > 0) {
          const picked = parts[Math.floor(Math.random() * parts.length)];
          msgText = `🎡 قرعة الغرفة (بواسطة ${actorName}): تم اختيار [${picked.name}]!`;
        } else {
          msgText = `🎡 لا يوجد متسابقون كافون للقرعة حالياً.`;
        }
      }
    } else {
      senderName = "المنسق الملكي";
      const icebreakers = [
        "🎙️ سؤال النقاش: ما هو الموقف أو الخبر الجميل الذي أسعدك هذا الأسبوع؟",
        "🎙️ تحدي الصراحة: لو عاد بك الزمن سنة، ما القرار الذي ستتخذه بثقة؟",
        "🎙️ فقرة المواهب: من يمتلك أجمل صوت إنشاد، شعر، أو غناء على المايك اليوم؟",
        "🎙️ موضوع السهرة: ما هي أفضل مدينة عربية زرتها وتتمنى العودة إليها؟"
      ];
      msgText = icebreakers[Math.floor(Math.random() * icebreakers.length)];
    }

    const msg = {
      id: `act-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
      senderName,
      text: msgText,
      timestamp: Date.now()
    };
    detail.messages.unshift(msg);
    detail.messages = detail.messages.slice(0, 50);
    (detail as any).updatedAt = Date.now();
    saveLocalBackup();
    broadcastRoomEvent(roomId, { type: "chat-message", roomId: String(roomId), message: msg });
    res.json({ status: "ok", message: msg, detail });
  });

  function detectRelayMimeType(contentTypeHeader: string, extHeader: string): string {
    const contentType = String(contentTypeHeader || "audio/mpeg").toLowerCase();
    const rawExtHeader = String(extHeader || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (contentType.includes("wav") || rawExtHeader === "wav") return "audio/wav";
    if (contentType.includes("ogg") || rawExtHeader === "ogg") return "audio/ogg";
    if (contentType.includes("aac") || rawExtHeader === "aac") return "audio/aac";
    if (contentType.includes("webm") || rawExtHeader === "webm") return "audio/webm";
    if (contentType.includes("flac") || rawExtHeader === "flac") return "audio/flac";
    if (contentType.includes("opus") || rawExtHeader === "opus") return "audio/ogg";
    if (contentType.includes("mp4") || contentType.includes("m4a") || rawExtHeader === "m4a" || rawExtHeader === "mp4") return "audio/mp4";
    return "audio/mpeg";
  }

  function canStreamProgressiveFromChunk0(mimeType: string, firstChunk: Buffer): boolean {
    if (!mimeType.includes("mp4")) return true;
    // MP4/M4A can only stream live from byte 0 if the moov atom is near the beginning (faststart)
    return firstChunk.includes(Buffer.from("moov"));
  }

  function waitForRelayProgress(entry: RoomMusicRelayEntry, req: any, timeoutMs = 20000): Promise<void> {
    return new Promise((resolve) => {
      if (entry.aborted || entry.isComplete || req.destroyed) {
        resolve();
        return;
      }
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        entry.waiters.delete(done);
        req.removeListener("close", done);
        resolve();
      };
      const timer = setTimeout(done, timeoutMs);
      entry.waiters.add(done);
      req.once("close", done);
    });
  }

  function readEntrySlice(entry: RoomMusicRelayEntry, fromOffset: number, maxBytes = 256 * 1024): Buffer | null {
    if (entry.buffer) {
      if (fromOffset >= entry.buffer.length) return null;
      const end = Math.min(entry.buffer.length, fromOffset + maxBytes);
      return entry.buffer.subarray(fromOffset, end);
    }
    if (fromOffset >= entry.receivedBytes) return null;
    let cursor = 0;
    const parts: Buffer[] = [];
    let collected = 0;
    for (const chunk of entry.chunks) {
      const chunkStart = cursor;
      const chunkEnd = cursor + chunk.length;
      cursor = chunkEnd;
      if (chunkEnd <= fromOffset) continue;
      const localStart = Math.max(0, fromOffset - chunkStart);
      const remainBudget = maxBytes - collected;
      if (remainBudget <= 0) break;
      const localEnd = Math.min(chunk.length, localStart + remainBudget);
      parts.push(chunk.subarray(localStart, localEnd));
      collected += localEnd - localStart;
      if (collected >= maxBytes) break;
    }
    if (parts.length === 0) return null;
    return parts.length === 1 ? parts[0] : Buffer.concat(parts, collected);
  }

  function appendRelayChunkToEntry(entry: RoomMusicRelayEntry, rawBuf: Buffer, isFinal: boolean): boolean {
    if (entry.aborted || entry.isComplete) return false;
    const maxAllowed = 35 * 1024 * 1024;
    if (entry.receivedBytes + rawBuf.length > maxAllowed) {
      return false;
    }
    if (rawBuf.length > 0) {
      entry.chunks.push(rawBuf);
      entry.receivedBytes += rawBuf.length;
    }
    entry.updatedAt = Date.now();
    if (isFinal || (entry.totalSize > 0 && entry.receivedBytes >= entry.totalSize)) {
      entry.buffer = entry.chunks.length === 1
        ? entry.chunks[0]
        : Buffer.concat(entry.chunks, entry.receivedBytes);
      entry.chunks = [];
      entry.isComplete = true;
    }
    wakeRelayWaiters(entry);
    return true;
  }

  // Ephemeral In-Memory Room Music Relay Stream (Progressive Live + HTTP Range 206, Zero Disk/DB Storage)
  app.get("/api/rooms/:roomId/music/stream/:streamToken", async (req, res) => {
    const roomIdStr = String(req.params.roomId || "").trim();
    const streamToken = String(req.params.streamToken || "").trim();
    const entry = roomMusicRelayBuffers.get(roomIdStr);
    if (!entry || entry.aborted || entry.streamToken !== streamToken) {
      return res.status(404).end();
    }

    // Wait briefly if this format needs its footer/moov before streaming can begin
    while (!entry.aborted && !entry.isComplete && !entry.canStreamLiveBeforeComplete && !req.destroyed) {
      await waitForRelayProgress(entry, req, 20000);
      if (roomMusicRelayBuffers.get(roomIdStr) !== entry) break;
    }

    if (entry.aborted || roomMusicRelayBuffers.get(roomIdStr) !== entry) {
      return res.status(404).end();
    }

    const rangeHeader = typeof req.headers.range === "string" ? req.headers.range : "";
    res.setHeader("Content-Type", entry.mimeType || "audio/mpeg");
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");

    // Once upload is complete, serve standard full-buffer 206 Partial Content / 200 OK
    if (entry.isComplete && Buffer.isBuffer(entry.buffer) && entry.buffer.length > 0) {
      const buf = entry.buffer;
      const total = buf.length;
      res.setHeader("Accept-Ranges", "bytes");

      if (rangeHeader && rangeHeader.startsWith("bytes=")) {
        const parts = rangeHeader.replace(/^bytes=/, "").split("-");
        const start = Math.max(0, parseInt(parts[0], 10) || 0);
        const requestedEnd = parts[1] ? parseInt(parts[1], 10) : total - 1;
        const end = Math.min(total - 1, Number.isFinite(requestedEnd) ? requestedEnd : total - 1);
        if (start >= total || start > end) {
          res.status(416);
          res.setHeader("Content-Range", `bytes */${total}`);
          return res.end();
        }
        const chunkLen = end - start + 1;
        res.status(206);
        res.setHeader("Content-Range", `bytes ${start}-${end}/${total}`);
        res.setHeader("Content-Length", String(chunkLen));
        return res.end(buf.subarray(start, end + 1));
      }

      res.status(200);
      res.setHeader("Content-Length", String(total));
      return res.end(buf);
    }

    // Progressive Live Stream while remaining chunks are still uploading
    let startOffset = 0;
    if (rangeHeader && rangeHeader.startsWith("bytes=")) {
      const parts = rangeHeader.replace(/^bytes=/, "").split("-");
      startOffset = Math.max(0, parseInt(parts[0], 10) || 0);
    }

    // If caller requested an offset far beyond what arrived yet, wait for that range or stream from 0
    while (!entry.aborted && !entry.isComplete && startOffset >= entry.receivedBytes && !req.destroyed) {
      await waitForRelayProgress(entry, req, 15000);
      if (roomMusicRelayBuffers.get(roomIdStr) !== entry) break;
    }

    if (entry.aborted || roomMusicRelayBuffers.get(roomIdStr) !== entry || req.destroyed) {
      return res.status(404).end();
    }

    if (entry.isComplete && Buffer.isBuffer(entry.buffer) && entry.buffer.length > 0) {
      const buf = entry.buffer;
      const total = buf.length;
      if (startOffset >= total) startOffset = 0;
      res.setHeader("Accept-Ranges", "bytes");
      if (rangeHeader && rangeHeader.startsWith("bytes=")) {
        res.status(206);
        res.setHeader("Content-Range", `bytes ${startOffset}-${total - 1}/${total}`);
        res.setHeader("Content-Length", String(total - startOffset));
        return res.end(buf.subarray(startOffset));
      }
      res.status(200);
      res.setHeader("Content-Length", String(total));
      return res.end(buf);
    }

    // Live progressive stream: Accept-Ranges: none so audio player starts immediately from byte 0
    res.setHeader("Accept-Ranges", "none");
    res.status(200);
    if (typeof (res as any).flushHeaders === "function") {
      try { (res as any).flushHeaders(); } catch {}
    }

    let cursor = startOffset;
    let clientClosed = false;
    req.on("close", () => {
      clientClosed = true;
    });

    while (!clientClosed && !entry.aborted && roomMusicRelayBuffers.get(roomIdStr) === entry) {
      const slice = readEntrySlice(entry, cursor);
      if (slice && slice.length > 0) {
        cursor += slice.length;
        const ok = res.write(slice);
        if (!ok && !clientClosed) {
          await new Promise<void>((resolve) => {
            const onDone = () => {
              res.removeListener("drain", onDone);
              req.removeListener("close", onDone);
              resolve();
            };
            res.once("drain", onDone);
            req.once("close", onDone);
          });
        }
        continue;
      }

      if (entry.isComplete) {
        break;
      }

      await waitForRelayProgress(entry, req, 15000);
    }

    if (!res.writableEnded) {
      try { res.end(); } catch {}
    }
  });

  // Register lightweight relay track references in the room queue without uploading audio files
  app.post("/api/rooms/:roomId/music/relay-queue", (req, res) => {
    const roomId = Number(req.params.roomId);
    if (isNaN(roomId)) {
      return res.status(400).json({ error: "معرف الغرفة غير صالح" });
    }
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
    const verifiedCaller = getVerifiedCaller(req);
    const actorUserId = String(verifiedCaller?.id || "").trim();
    if (!actorUserId) {
      return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    }
    const actorName = String(verifiedCaller?.name || req.body?.actorName || "المتحدث").trim().slice(0, 40);
    const detail = ensureRoomDetail(roomId, roomMeta);
    const isMod = isRoomModerator(roomMeta, actorUserId);
    const isSeated = isUserSeatedInRoom(detail, actorUserId);
    if (!isMod && !isSeated) {
      return res.status(403).json({ error: "تشغيل الموسيقى متاح لصاحب الغرفة والمشرفين والمتحدثين على المايك" });
    }

    const incoming = Array.isArray(req.body?.tracks) ? req.body.tracks : [];
    if (incoming.length === 0) {
      return res.status(400).json({ error: "لم يتم تحديد مقاطع موسيقية" });
    }

    const now = Date.now();
    const prevPlaylist = Array.isArray(detail.musicPlaylist) ? detail.musicPlaylist : [];
    const existingIds = new Set(prevPlaylist.map((t: any) => String(t?.trackId || "")));
    const addedItems: Array<{
      trackId: string;
      title: string;
      url: string;
      addedById: number | string;
      addedByName: string;
      addedAt: number;
      isRelay: boolean;
      mimeType?: string;
      size?: number;
      durationSec?: number;
    }> = [];

    for (const raw of incoming.slice(0, 30)) {
      if (!raw || typeof raw !== "object") continue;
      const trackId = String(raw.trackId || "").trim().slice(0, 120);
      if (!trackId || existingIds.has(trackId)) continue;
      existingIds.add(trackId);
      const title = String(raw.title || "مقطع موسيقي").replace(/\.[a-z0-9]{2,5}$/i, "").trim().slice(0, 80) || "مقطع موسيقي";
      addedItems.push({
        trackId,
        title,
        url: "",
        addedById: actorUserId,
        addedByName: actorName,
        addedAt: now,
        isRelay: true,
        mimeType: typeof raw.mimeType === "string" ? raw.mimeType : "audio/mpeg",
        size: typeof raw.size === "number" && Number.isFinite(raw.size) ? raw.size : undefined,
        durationSec: typeof raw.durationSec === "number" && Number.isFinite(raw.durationSec) ? raw.durationSec : undefined,
      });
    }

    detail.musicPlaylist = [...addedItems, ...prevPlaylist].slice(0, 30);
    (detail as any).updatedAt = now;
    broadcastRoomEvent(roomId, {
      type: "room-music-updated",
      roomId: String(roomId),
      musicState: detail.musicState || null,
      musicPlaylist: detail.musicPlaylist,
      serverNow: now,
    });
    res.json({
      status: "ok",
      serverNow: now,
      musicState: detail.musicState || null,
      musicPlaylist: detail.musicPlaylist,
    });
  });

  // Progressive Chunked Relay Start (opens room stream immediately on first ~256KB chunk)
  app.post(
    "/api/rooms/:roomId/music/relay/start",
    express.raw({
      type: ["audio/*", "application/octet-stream", "video/mp4", "video/webm"],
      limit: "4mb",
    }),
    (req: any, res: any) => {
      try {
        const roomId = Number(req.params.roomId);
        if (isNaN(roomId)) {
          return res.status(400).json({ error: "معرف الغرفة غير صالح" });
        }
        const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
        const actorUserId = String(getVerifiedCaller(req)?.id || "").trim();
        if (!actorUserId) {
          return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
        }
        let actorName = "المتحدث";
        try {
          const rawName = String(req.headers["x-actor-name"] || "").trim();
          if (rawName) actorName = decodeURIComponent(rawName).slice(0, 40);
        } catch {}

        const detail = ensureRoomDetail(roomId, roomMeta);
        const isMod = isRoomModerator(roomMeta, actorUserId);
        const isSeated = isUserSeatedInRoom(detail, actorUserId);
        if (!isMod && !isSeated) {
          return res.status(403).json({ error: "تشغيل الموسيقى متاح لصاحب الغرفة والمشرفين والمتحدثين على المايك" });
        }

        const rawBuf = Buffer.isBuffer(req.body) ? req.body : null;
        if (!rawBuf || rawBuf.length < 128) {
          return res.status(400).json({ error: "ملف الصوت فارغ أو غير صالح" });
        }

        const declaredTotal = Math.max(rawBuf.length, Number(req.headers["x-total-size"]) || rawBuf.length);
        if (declaredTotal > 35 * 1024 * 1024) {
          return res.status(400).json({ error: "حجم الملف الصوتي يتجاوز الحد المسموح" });
        }
        const isFinal = String(req.headers["x-is-final"] || "") === "1" || rawBuf.length >= declaredTotal;
        const parsedDuration = Number(req.headers["x-duration-sec"]);
        const durationSec = Number.isFinite(parsedDuration) && parsedDuration > 0 ? parsedDuration : undefined;

        let trackTitle = "مقطع موسيقي";
        try {
          const rawTitle = String(req.headers["x-track-title"] || "").trim();
          if (rawTitle) {
            trackTitle = decodeURIComponent(rawTitle).replace(/\.[a-z0-9]{2,5}$/i, "").trim().slice(0, 80) || "مقطع موسيقي";
          }
        } catch {}

        const mimeType = detectRelayMimeType(
          String(req.headers["content-type"] || "audio/mpeg"),
          String(req.headers["x-file-ext"] || "")
        );

        const now = Date.now();
        let headerTrackId = "";
        try {
          const rawTrackId = String(req.headers["x-track-id"] || "").trim();
          headerTrackId = (rawTrackId ? decodeURIComponent(rawTrackId) : "").trim().slice(0, 120);
        } catch {
          headerTrackId = String(req.headers["x-track-id"] || "").trim().slice(0, 120);
        }
        const trackId = headerTrackId || `relay-${now}-${crypto.randomBytes(3).toString("hex")}`;
        const streamToken = crypto.randomBytes(10).toString("hex");
        const audioUrl = `/api/rooms/${roomId}/music/stream/${streamToken}`;

        clearRoomMusicRelayBuffer(roomId);

        const entry: RoomMusicRelayEntry = {
          streamToken,
          trackId,
          roomId: String(roomId),
          ownerId: actorUserId,
          mimeType,
          totalSize: declaredTotal,
          receivedBytes: rawBuf.length,
          chunks: isFinal ? [] : [rawBuf],
          buffer: isFinal ? rawBuf : null,
          isComplete: isFinal,
          aborted: false,
          canStreamLiveBeforeComplete: canStreamProgressiveFromChunk0(mimeType, rawBuf),
          waiters: new Set(),
          updatedAt: now,
        };
        roomMusicRelayBuffers.set(String(roomId), entry);

        const prevPlaylist = Array.isArray(detail.musicPlaylist) ? detail.musicPlaylist : [];
        const existingIdx = prevPlaylist.findIndex((t: any) => String(t?.trackId || "") === trackId);
        let nextPlaylist = prevPlaylist;
        if (existingIdx >= 0) {
          nextPlaylist = prevPlaylist.map((t: any, idx: number) =>
            idx === existingIdx
              ? {
                  ...t,
                  url: audioUrl,
                  isRelay: true,
                  mimeType,
                  size: declaredTotal,
                  ...(durationSec ? { durationSec } : {}),
                }
              : t
          );
        } else {
          nextPlaylist = [
            {
              trackId,
              title: trackTitle,
              url: audioUrl,
              addedById: actorUserId,
              addedByName: actorName,
              addedAt: now,
              isRelay: true,
              mimeType,
              size: declaredTotal,
              ...(durationSec ? { durationSec } : {}),
            },
            ...prevPlaylist,
          ].slice(0, 30);
        }

        const prevVol = typeof detail.musicState?.volume === "number" ? detail.musicState.volume : 0.5;
        const effectiveDur = durationSec ?? (existingIdx >= 0 ? prevPlaylist[existingIdx]?.durationSec : undefined);
        detail.musicPlaylist = nextPlaylist;
        detail.musicState = {
          trackId,
          title: existingIdx >= 0 ? (prevPlaylist[existingIdx]?.title || trackTitle) : trackTitle,
          url: audioUrl,
          isPlaying: true,
          startedAt: now,
          pausedAtSec: 0,
          ...(effectiveDur ? { durationSec: effectiveDur } : {}),
          volume: prevVol,
          addedById: existingIdx >= 0 ? (prevPlaylist[existingIdx]?.addedById || actorUserId) : actorUserId,
          addedByName: existingIdx >= 0 ? (prevPlaylist[existingIdx]?.addedByName || actorName) : actorName,
          updatedAt: now,
          isRelay: true,
        };
        (detail as any).updatedAt = now;

        broadcastRoomEvent(roomId, {
          type: "room-music-updated",
          roomId: String(roomId),
          musicState: detail.musicState,
          musicPlaylist: detail.musicPlaylist,
          serverNow: now,
        });
        broadcastRoomEvent(roomId, { type: "room-details-updated", roomId: String(roomId), detail });

        return res.json({
          status: "ok",
          streamToken,
          serverNow: now,
          musicState: detail.musicState,
          musicPlaylist: detail.musicPlaylist,
          detail,
        });
      } catch (err) {
        console.error("[Room Music Relay Start Error]:", err);
        return res.status(500).json({ error: "تعذر بدء بث المقطع الموسيقي" });
      }
    }
  );

  // Progressive Chunked Relay Continuation
  app.post(
    "/api/rooms/:roomId/music/relay/chunk",
    express.raw({
      type: ["audio/*", "application/octet-stream", "video/mp4", "video/webm"],
      limit: "4mb",
    }),
    (req: any, res: any) => {
      try {
        const roomId = Number(req.params.roomId);
        if (isNaN(roomId)) {
          return res.status(400).json({ error: "معرف الغرفة غير صالح" });
        }
        const verifiedCaller = getVerifiedCaller(req);
        const actorUserId = String(verifiedCaller?.id || "").trim();
        if (!actorUserId) {
          return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
        }
        const streamToken = String(req.headers["x-stream-token"] || "").trim();
        const entry = roomMusicRelayBuffers.get(String(roomId));
        if (!entry || entry.aborted || entry.streamToken !== streamToken) {
          return res.status(409).json({ error: "انتهى البث الحالي أو تم تغييره" });
        }
        const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
        if (String(entry.ownerId) !== actorUserId && !isRoomModerator(roomMeta, actorUserId)) {
          return res.status(403).json({ error: "غير مصرح بإكمال هذا البث" });
        }
        const rawBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
        const chunkOffset = Math.max(0, Number(req.headers["x-chunk-offset"]) || 0);
        const isFinal = String(req.headers["x-is-final"] || "") === "1";

        if (chunkOffset < entry.receivedBytes) {
          return res.json({ status: "ok", receivedBytes: entry.receivedBytes, isComplete: entry.isComplete });
        }
        if (chunkOffset > entry.receivedBytes) {
          return res.status(409).json({ error: "ترتيب الأجزاء غير متطابق", expectedOffset: entry.receivedBytes });
        }
        const appended = appendRelayChunkToEntry(entry, rawBuf, isFinal);
        if (!appended) {
          return res.status(400).json({ error: "تعذر إضافة جزء الصوت" });
        }
        return res.json({
          status: "ok",
          receivedBytes: entry.receivedBytes,
          isComplete: entry.isComplete,
        });
      } catch (err) {
        console.error("[Room Music Relay Chunk Error]:", err);
        return res.status(500).json({ error: "تعذر إرسال جزء الصوت" });
      }
    }
  );

  // Live Audio Relay Endpoint (Volatile RAM only — single-shot fallback, never writes audio files to disk or database)
  const handleRoomMusicRelayStream = (req: any, res: any) => {
    try {
      const roomId = Number(req.params.roomId);
      if (isNaN(roomId)) {
        return res.status(400).json({ error: "معرف الغرفة غير صالح" });
      }
      const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
      const actorUserId = String(getVerifiedCaller(req)?.id || "").trim();
      if (!actorUserId) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
      }
      let actorName = "المتحدث";
      try {
        const rawName = String(req.headers["x-actor-name"] || "").trim();
        if (rawName) actorName = decodeURIComponent(rawName).slice(0, 40);
      } catch {}

      const detail = ensureRoomDetail(roomId, roomMeta);
      const isMod = isRoomModerator(roomMeta, actorUserId);
      const isSeated = isUserSeatedInRoom(detail, actorUserId);
      if (!isMod && !isSeated) {
        return res.status(403).json({ error: "تشغيل الموسيقى متاح لصاحب الغرفة والمشرفين والمتحدثين على المايك" });
      }

      const rawBuf = Buffer.isBuffer(req.body) ? req.body : null;
      if (!rawBuf || rawBuf.length < 128) {
        return res.status(400).json({ error: "ملف الصوت فارغ أو غير صالح" });
      }

      const parsedDuration = Number(req.headers["x-duration-sec"]);
      const durationSec = Number.isFinite(parsedDuration) && parsedDuration > 0 ? parsedDuration : undefined;

      let trackTitle = "مقطع موسيقي";
      try {
        const rawTitle = String(req.headers["x-track-title"] || "").trim();
        if (rawTitle) {
          trackTitle = decodeURIComponent(rawTitle).replace(/\.[a-z0-9]{2,5}$/i, "").trim().slice(0, 80) || "مقطع موسيقي";
        }
      } catch {}

      const mimeType = detectRelayMimeType(
        String(req.headers["content-type"] || "audio/mpeg"),
        String(req.headers["x-file-ext"] || "")
      );

      const now = Date.now();
      let headerTrackId = "";
      try {
        const rawTrackId = String(req.headers["x-track-id"] || "").trim();
        headerTrackId = (rawTrackId ? decodeURIComponent(rawTrackId) : "").trim().slice(0, 120);
      } catch {
        headerTrackId = String(req.headers["x-track-id"] || "").trim().slice(0, 120);
      }
      const trackId = headerTrackId || `relay-${now}-${crypto.randomBytes(3).toString("hex")}`;
      const streamToken = crypto.randomBytes(10).toString("hex");
      const audioUrl = `/api/rooms/${roomId}/music/stream/${streamToken}`;

      clearRoomMusicRelayBuffer(roomId);
      roomMusicRelayBuffers.set(String(roomId), {
        streamToken,
        trackId,
        roomId: String(roomId),
        ownerId: actorUserId,
        mimeType,
        totalSize: rawBuf.length,
        receivedBytes: rawBuf.length,
        chunks: [],
        buffer: rawBuf,
        isComplete: true,
        aborted: false,
        canStreamLiveBeforeComplete: true,
        waiters: new Set(),
        updatedAt: now,
      });

      const prevPlaylist = Array.isArray(detail.musicPlaylist) ? detail.musicPlaylist : [];
      const existingIdx = prevPlaylist.findIndex((t: any) => String(t?.trackId || "") === trackId);
      let nextPlaylist = prevPlaylist;
      if (existingIdx >= 0) {
        nextPlaylist = prevPlaylist.map((t: any, idx: number) =>
          idx === existingIdx
            ? { ...t, url: audioUrl, isRelay: true, mimeType, size: rawBuf.length, ...(durationSec ? { durationSec } : {}) }
            : t
        );
      } else {
        const trackItem = {
          trackId,
          title: trackTitle,
          url: audioUrl,
          addedById: actorUserId,
          addedByName: actorName,
          addedAt: now,
          isRelay: true,
          mimeType,
          size: rawBuf.length,
          ...(durationSec ? { durationSec } : {}),
        };
        nextPlaylist = [trackItem, ...prevPlaylist].slice(0, 30);
      }

      const prevVol = typeof detail.musicState?.volume === "number" ? detail.musicState.volume : 0.5;
      const effectiveDur = durationSec ?? (existingIdx >= 0 ? prevPlaylist[existingIdx]?.durationSec : undefined);
      detail.musicPlaylist = nextPlaylist;
      detail.musicState = {
        trackId,
        title: existingIdx >= 0 ? (prevPlaylist[existingIdx]?.title || trackTitle) : trackTitle,
        url: audioUrl,
        isPlaying: true,
        startedAt: now,
        pausedAtSec: 0,
        ...(effectiveDur ? { durationSec: effectiveDur } : {}),
        volume: prevVol,
        addedById: existingIdx >= 0 ? (prevPlaylist[existingIdx]?.addedById || actorUserId) : actorUserId,
        addedByName: existingIdx >= 0 ? (prevPlaylist[existingIdx]?.addedByName || actorName) : actorName,
        updatedAt: now,
        isRelay: true,
      };
      (detail as any).updatedAt = now;

      broadcastRoomEvent(roomId, {
        type: "room-music-updated",
        roomId: String(roomId),
        musicState: detail.musicState,
        musicPlaylist: detail.musicPlaylist,
        serverNow: now,
      });
      broadcastRoomEvent(roomId, { type: "room-details-updated", roomId: String(roomId), detail });

      res.json({
        status: "ok",
        serverNow: now,
        musicState: detail.musicState,
        musicPlaylist: detail.musicPlaylist,
        detail,
      });
    } catch (err) {
      console.error("[Room Music Relay Error]:", err);
      res.status(500).json({ error: "تعذر بث ملف الموسيقى كوسيط" });
    }
  };

  app.post(
    "/api/rooms/:roomId/music/relay",
    express.raw({
      type: ["audio/*", "application/octet-stream", "video/mp4", "video/webm"],
      limit: "35mb",
    }),
    handleRoomMusicRelayStream
  );

  app.post(
    "/api/rooms/:roomId/music/upload",
    express.raw({
      type: ["audio/*", "application/octet-stream", "video/mp4", "video/webm"],
      limit: "35mb",
    }),
    handleRoomMusicRelayStream
  );

  // Room Music Playback Controls (Relay-aware, Seated Users & Moderators)
  app.post("/api/rooms/:roomId/music", (req, res) => {
    const roomId = Number(req.params.roomId);
    const { action, actorName, trackId, positionSec, volume } = req.body || {};
    const verifiedCaller = getVerifiedCaller(req);
    const actorUserId = String(verifiedCaller?.id || '').trim();
    if (!actorUserId) {
      return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    }
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
    const detail = ensureRoomDetail(roomId, roomMeta);
    const isMod = isRoomModerator(roomMeta, actorUserId);
    const isSeated = isUserSeatedInRoom(detail, actorUserId);

    if (!isMod && !isSeated) {
      return res.status(403).json({ error: "تشغيل الموسيقى والتحكم بها متاح لصاحب الغرفة والمشرفين والمتحدثين على المايك" });
    }
    const now = Date.now();
    const cur = detail.musicState;
    const playlist = Array.isArray(detail.musicPlaylist) ? detail.musicPlaylist : [];
    const activeRelay = roomMusicRelayBuffers.get(String(roomId));

    const getCurrentPositionSec = () => {
      if (!cur) return 0;
      if (!cur.isPlaying) return Math.max(0, Number(cur.pausedAtSec) || 0);
      return Math.max(0, (Number(cur.pausedAtSec) || 0) + (now - Number(cur.startedAt || now)) / 1000);
    };

    const requestRelayIfNotBuffered = (picked: any) => {
      if (!picked) return null;
      if (activeRelay && !activeRelay.aborted && activeRelay.trackId === picked.trackId && activeRelay.streamToken) {
        return null;
      }
      const ownerIdStr = String(picked.addedById || "").trim();
      if (ownerIdStr) {
        for (const [peerWs, peer] of activePeers.entries()) {
          if (
            String(peer.roomId) === String(roomId) &&
            String(peer.userId) === ownerIdStr &&
            peerWs.readyState === WebSocket.OPEN
          ) {
            try {
              peerWs.send(JSON.stringify({
                type: "room-music-relay-needed",
                roomId: String(roomId),
                trackId: picked.trackId,
                targetUserId: ownerIdStr,
                requestedBy: actorUserId,
              }));
            } catch {}
          }
        }
      }
      return res.json({
        status: "relay_needed",
        serverNow: now,
        track: picked,
        needsRelayFromUserId: ownerIdStr,
        musicState: detail.musicState || null,
        musicPlaylist: detail.musicPlaylist || [],
      });
    };

    if (action === "select" && trackId) {
      const picked = playlist.find((t: any) => t.trackId === trackId);
      if (!picked) {
        return res.status(404).json({ error: "المقطع غير موجود في قائمة الغرفة" });
      }
      if (!activeRelay || activeRelay.aborted || activeRelay.trackId !== picked.trackId) {
        return requestRelayIfNotBuffered(picked);
      }
      detail.musicState = {
        trackId: picked.trackId,
        title: picked.title,
        url: `/api/rooms/${roomId}/music/stream/${activeRelay.streamToken}`,
        isPlaying: true,
        startedAt: now,
        pausedAtSec: 0,
        ...(picked.durationSec ? { durationSec: picked.durationSec } : {}),
        volume: typeof cur?.volume === "number" ? cur.volume : 0.5,
        addedById: picked.addedById || actorUserId,
        addedByName: String(picked.addedByName || actorName || "المتحدث"),
        updatedAt: now,
        isRelay: true,
      };
    } else if (action === "play") {
      if (cur && activeRelay && !activeRelay.aborted && activeRelay.trackId === cur.trackId) {
        const resumeAt = typeof positionSec === "number"
          ? Math.max(0, positionSec)
          : (cur.isPlaying ? getCurrentPositionSec() : (Number(cur.pausedAtSec) || 0));
        detail.musicState = {
          ...cur,
          url: `/api/rooms/${roomId}/music/stream/${activeRelay.streamToken}`,
          isPlaying: true,
          startedAt: now,
          pausedAtSec: resumeAt,
          updatedAt: now,
          isRelay: true,
        };
      } else if (cur && cur.trackId) {
        const curTrack = playlist.find((t: any) => t.trackId === cur.trackId) || cur;
        return requestRelayIfNotBuffered(curTrack);
      } else if (playlist.length > 0) {
        const first = playlist[0];
        if (!activeRelay || activeRelay.aborted || activeRelay.trackId !== first.trackId) {
          return requestRelayIfNotBuffered(first);
        }
        detail.musicState = {
          trackId: first.trackId,
          title: first.title,
          url: `/api/rooms/${roomId}/music/stream/${activeRelay.streamToken}`,
          isPlaying: true,
          startedAt: now,
          pausedAtSec: 0,
          ...(first.durationSec ? { durationSec: first.durationSec } : {}),
          volume: 0.5,
          addedById: first.addedById || actorUserId,
          addedByName: String(first.addedByName || actorName || "المتحدث"),
          updatedAt: now,
          isRelay: true,
        };
      }
    } else if (action === "pause") {
      if (cur) {
        const pausedAt = typeof positionSec === "number" ? Math.max(0, positionSec) : getCurrentPositionSec();
        detail.musicState = {
          ...cur,
          isPlaying: false,
          pausedAtSec: pausedAt,
          startedAt: now,
          updatedAt: now,
        };
      }
    } else if (action === "seek") {
      if (cur) {
        const seekSec = Math.max(0, Number(positionSec) || 0);
        detail.musicState = {
          ...cur,
          pausedAtSec: seekSec,
          startedAt: now,
          updatedAt: now,
        };
      }
    } else if (action === "volume") {
      if (cur) {
        const parsedVol = Number(volume);
        const clampedVol = Math.max(0, Math.min(1, Number.isFinite(parsedVol) ? parsedVol : 0.5));
        detail.musicState = {
          ...cur,
          volume: clampedVol,
          updatedAt: now,
        };
      }
    } else if ((action === "next" || action === "prev") && playlist.length > 0) {
      const curIdx = cur?.trackId ? playlist.findIndex((t: any) => t.trackId === cur.trackId) : -1;
      const step = action === "next" ? 1 : -1;
      const nextIdx =
        curIdx === -1
          ? 0
          : (curIdx + step + playlist.length) % playlist.length;
      const picked = playlist[nextIdx];
      if (picked) {
        if (!activeRelay || activeRelay.aborted || activeRelay.trackId !== picked.trackId) {
          return requestRelayIfNotBuffered(picked);
        }
        detail.musicState = {
          trackId: picked.trackId,
          title: picked.title,
          url: `/api/rooms/${roomId}/music/stream/${activeRelay.streamToken}`,
          isPlaying: true,
          startedAt: now,
          pausedAtSec: 0,
          ...(picked.durationSec ? { durationSec: picked.durationSec } : {}),
          volume: typeof cur?.volume === "number" ? cur.volume : 0.5,
          addedById: picked.addedById || actorUserId,
          addedByName: String(picked.addedByName || actorName || "المتحدث"),
          updatedAt: now,
          isRelay: true,
        };
      }
    } else if (action === "stop") {
      detail.musicState = null;
      clearRoomMusicRelayBuffer(roomId);
    } else if (action === "remove" && trackId) {
      const target = playlist.find((t: any) => t.trackId === trackId);
      if (target && !isMod && String(target.addedById || "") !== String(actorUserId || "")) {
        return res.status(403).json({ error: "لا يمكنك حذف أغنية أضافها عضو آخر" });
      }
      detail.musicPlaylist = playlist.filter((t: any) => t.trackId !== trackId);
      if (cur?.trackId === trackId) {
        detail.musicState = null;
        clearRoomMusicRelayBuffer(roomId);
      } else if (activeRelay && activeRelay.trackId === trackId) {
        clearRoomMusicRelayBuffer(roomId);
      }
    }

    (detail as any).updatedAt = now;
    broadcastRoomEvent(roomId, {
      type: "room-music-updated",
      roomId: String(roomId),
      musicState: detail.musicState || null,
      musicPlaylist: detail.musicPlaylist || [],
      serverNow: now,
    });
    broadcastRoomEvent(roomId, { type: "room-details-updated", roomId: String(roomId), detail });
    res.json({
      status: "ok",
      serverNow: now,
      musicState: detail.musicState || null,
      musicPlaylist: detail.musicPlaylist || [],
      detail,
    });
  });

  // Room Trophy & Persistent Support Leaderboard (Daily, Weekly, Monthly + Owner Weekly 5% Reward)
  app.get("/api/rooms/:roomId/trophy", (req, res) => {
    const roomId = Number(req.params.roomId);
    if (isNaN(roomId)) {
      return res.status(400).json({ error: "معرف الغرفة غير صالح" });
    }
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
    const detail = ensureRoomDetail(roomId, roomMeta);
    const now = Date.now();
    const { hourKey, dayKey, weekKey, monthKey } = getRoomSupportKeys(now);

    const sortBucket = (bucketRecord?: Record<string, any>) => {
      if (!bucketRecord || typeof bucketRecord !== 'object') return [];
      return Object.values(bucketRecord).sort((a: any, b: any) => (b.totalCoins || 0) - (a.totalCoins || 0));
    };

    const hourlySupporters = sortBucket(detail.supportBuckets?.hourly?.[hourKey]);
    const dailySupporters = sortBucket(detail.supportBuckets?.daily?.[dayKey]);
    const weeklySupporters = sortBucket(detail.supportBuckets?.weekly?.[weekKey]);
    const monthlySupporters = sortBucket(detail.supportBuckets?.monthly?.[monthKey]);

    const sumCoins = (arr: any[]) => arr.reduce((acc, item) => acc + (Number(item?.totalCoins) || 0), 0);
    const hourlyTotalCoins = sumCoins(hourlySupporters);
    const dailyTotalCoins = sumCoins(dailySupporters);
    const weeklyTotalCoins = sumCoins(weeklySupporters);
    const monthlyTotalCoins = sumCoins(monthlySupporters);

    const OWNER_WEEKLY_REWARD_PERCENT = 5; // 5% small weekly reward for the room owner
    const weeklyClaim = detail.weeklyClaims?.[weekKey] || null;
    const weeklyRewardPool = Math.floor((weeklyTotalCoins * OWNER_WEEKLY_REWARD_PERCENT) / 100);
    const claimedWeeklyCoins = Number(weeklyClaim?.claimedCoins ?? weeklyClaim?.rewardCoins ?? 0);
    const claimableWeeklyCoins = Math.max(0, weeklyRewardPool - claimedWeeklyCoins);

    res.json({
      status: "ok",
      roomId,
      totalSupportCoins: detail.totalSupportCoins || 0,
      hourKey,
      dayKey,
      weekKey,
      monthKey,
      hourlyTotalCoins,
      dailyTotalCoins,
      weeklyTotalCoins,
      monthlyTotalCoins,
      hourlySupporters,
      dailySupporters,
      weeklySupporters,
      monthlySupporters,
      rewardPercent: OWNER_WEEKLY_REWARD_PERCENT,
      weeklyRewardPool,
      claimedWeeklyCoins,
      weeklyClaim,
      claimableWeeklyCoins
    });
  });

  // Authoritative Real Period Rankings Snapshot (Daily, Weekly, Monthly)
  app.get("/api/rankings/periods", (_req, res) => {
    const now = Date.now();
    const dayKey = getServerDateKey();
    const weekKey = getServerWeekKey();
    const monthKey = getServerMonthKey();
    const roomKeys = getRoomSupportKeys(now);

    const readPeriod = (pp: any) => {
      if (!pp || typeof pp !== 'object') return { day: 0, week: 0, month: 0 };
      return {
        day: pp.dayKey === dayKey ? Math.max(0, Math.floor(Number(pp.dayPoints) || 0)) : 0,
        week: pp.weekKey === weekKey ? Math.max(0, Math.floor(Number(pp.weekPoints) || 0)) : 0,
        month: pp.monthKey === monthKey ? Math.max(0, Math.floor(Number(pp.monthPoints) || 0)) : 0,
      };
    };

    const getKeysForTs = (ts: number) => {
      const dt = new Date(ts);
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const d = String(dt.getDate()).padStart(2, '0');
      const dk = `${y}-${m}-${d}`;
      const mk = `${y}-${m}`;
      const tmp = new Date(Date.UTC(y, dt.getMonth(), dt.getDate()));
      const dn = tmp.getUTCDay() || 7;
      tmp.setUTCDate(tmp.getUTCDate() + 4 - dn);
      const ys = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
      const wn = Math.ceil((((tmp.getTime() - ys.getTime()) / 86400000) + 1) / 7);
      const wk = `${tmp.getUTCFullYear()}-W${String(wn).padStart(2, '0')}`;
      return { dk, wk, mk };
    };

    const rooms: Record<string, { day: number; week: number; month: number }> = {};
    const wealthFromRooms: Record<string, { day: number; week: number; month: number }> = {};

    const sumBucket = (bucketRecord: Record<string, any> | undefined, field: 'day' | 'week' | 'month') => {
      if (!bucketRecord || typeof bucketRecord !== 'object') return 0;
      let total = 0;
      for (const [uid, entry] of Object.entries(bucketRecord)) {
        const coins = Math.max(0, Math.floor(Number((entry as any)?.totalCoins) || 0));
        if (coins <= 0) continue;
        total += coins;
        if (!wealthFromRooms[uid]) wealthFromRooms[uid] = { day: 0, week: 0, month: 0 };
        wealthFromRooms[uid][field] += coins;
      }
      return total;
    };

    for (const [rId, detail] of Object.entries(roomDetailsStore)) {
      if (!detail || typeof detail !== 'object') continue;
      const day = sumBucket(detail.supportBuckets?.daily?.[roomKeys.dayKey], 'day');
      const week = sumBucket(detail.supportBuckets?.weekly?.[roomKeys.weekKey], 'week');
      const month = sumBucket(detail.supportBuckets?.monthly?.[roomKeys.monthKey], 'month');
      if (day > 0 || week > 0 || month > 0) {
        rooms[String(rId)] = { day, week, month };
      }
    }

    const wealth: Record<string, { day: number; week: number; month: number }> = {};
    const charm: Record<string, { day: number; week: number; month: number }> = {};

    for (const entry of registeredUsersStore) {
      const u = entry?.user;
      if (!u || !u.id) continue;
      const uid = String(u.id);
      const wp = readPeriod(u.wealthPeriods);
      const wr = wealthFromRooms[uid] || { day: 0, week: 0, month: 0 };
      const wDay = Math.max(wp.day, wr.day);
      const wWeek = Math.max(wp.week, wr.week);
      const wMonth = Math.max(wp.month, wr.month);
      if (wDay > 0 || wWeek > 0 || wMonth > 0) {
        wealth[uid] = { day: wDay, week: wWeek, month: wMonth };
      }
      const cp = readPeriod(u.charismaPeriods);
      if (cp.day > 0 || cp.week > 0 || cp.month > 0) {
        charm[uid] = cp;
      }
    }

    for (const [uid, wr] of Object.entries(wealthFromRooms)) {
      if (!wealth[uid] && (wr.day > 0 || wr.week > 0 || wr.month > 0)) {
        wealth[uid] = wr;
      }
    }

    const couples: Record<string, { day: number; week: number; month: number }> = {};
    for (const rel of relationshipsStore) {
      if (!rel || !rel.id) continue;
      const rp = readPeriod(rel.periodPoints);
      if (rp.day > 0 || rp.week > 0 || rp.month > 0) {
        couples[String(rel.id)] = rp;
      }
    }

    const families: Record<string, { day: number; week: number; month: number }> = {};
    for (const fam of familiesStore) {
      if (!fam || !fam.id) continue;
      const fp = readPeriod(fam.periodPoints);
      let lDay = 0;
      let lWeek = 0;
      let lMonth = 0;
      if (!fam.periodPoints && Array.isArray(fam.supportLogs)) {
        for (const log of fam.supportLogs) {
          const amt = Math.max(0, Math.floor(Number(log?.amount) || 0));
          const ts = Number(log?.ts || 0);
          if (amt <= 0 || ts <= 0) continue;
          const { dk, wk, mk } = getKeysForTs(ts);
          if (dk === dayKey) lDay += amt;
          if (wk === weekKey) lWeek += amt;
          if (mk === monthKey) lMonth += amt;
        }
      }
      const fDay = Math.max(fp.day, lDay);
      const fWeek = Math.max(fp.week, lWeek);
      const fMonth = Math.max(fp.month, lMonth);
      if (fDay > 0 || fWeek > 0 || fMonth > 0) {
        families[String(fam.id)] = { day: fDay, week: fWeek, month: fMonth };
      }
    }

    res.json({
      status: "ok",
      serverNow: now,
      dayKey,
      weekKey,
      monthKey,
      rooms,
      wealth,
      charm,
      couples,
      families,
    });
  });

  app.get("/api/rooms/:roomId/rocket", (req, res) => {
    const roomId = Number(req.params.roomId);
    if (isNaN(roomId)) {
      return res.status(400).json({ error: "معرف الغرفة غير صالح" });
    }
    const now = Date.now();
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
    const detail = ensureRoomDetail(roomId, roomMeta);
    const rocketState = ensureRocketState(detail, now);
    res.json({
      status: "ok",
      roomId,
      serverNow: now,
      rocketState
    });
  });

  // Owner Weekly Support Reward Withdrawal (5% pool per week, supports partial amounts & transfers to any user ID)
  app.post("/api/rooms/:roomId/trophy/claim-weekly", (req, res) => {
    const verifiedCaller = getVerifiedCaller(req);
    if (!verifiedCaller) {
      return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    }
    const roomId = Number(req.params.roomId);
    const { amount, targetUserId } = req.body || {};
    const actorUserId = String(verifiedCaller.id);
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
    if (!roomMeta) {
      return res.status(404).json({ error: "الغرفة غير موجودة" });
    }
    if (String(roomMeta.ownerId) !== actorUserId && !verifyOwnerCaller(req)) {
      return res.status(403).json({ error: "سحب مكافأة الدعم الأسبوعية متاح لصاحب الغرفة فقط" });
    }

    const detail = ensureRoomDetail(roomId, roomMeta);
    const now = Date.now();
    const { weekKey } = getRoomSupportKeys(now);
    if (!detail.weeklyClaims) detail.weeklyClaims = {};

    const existingClaim = detail.weeklyClaims[weekKey] || null;
    const alreadyClaimed = Number(existingClaim?.claimedCoins ?? existingClaim?.rewardCoins ?? 0);

    const weeklySupporters = Object.values(detail.supportBuckets?.weekly?.[weekKey] || {});
    const weeklyTotalCoins = weeklySupporters.reduce((acc: number, item: any) => acc + (Number(item?.totalCoins) || 0), 0);
    const OWNER_WEEKLY_REWARD_PERCENT = 5;
    const weeklyRewardPool = Math.floor((weeklyTotalCoins * OWNER_WEEKLY_REWARD_PERCENT) / 100);
    const claimableWeeklyCoins = Math.max(0, weeklyRewardPool - alreadyClaimed);

    if (weeklyTotalCoins <= 0 || weeklyRewardPool <= 0) {
      return res.status(400).json({ error: "لا يوجد دعم كافٍ في هذا الأسبوع للسحب (الحد الأدنى 20 كوينز)" });
    }
    if (claimableWeeklyCoins <= 0) {
      return res.status(400).json({ error: "تم سحب كامل مكافأة هذا الأسبوع بالفعل" });
    }

    const hasExplicitAmount = amount !== undefined && amount !== null && String(amount).trim() !== '';
    const requestedCoins = hasExplicitAmount ? Math.floor(Number(amount)) : claimableWeeklyCoins;
    if (isNaN(requestedCoins) || requestedCoins <= 0) {
      return res.status(400).json({ error: "يرجى تحديد كمية كوينز صالحة للسحب" });
    }
    if (requestedCoins > claimableWeeklyCoins) {
      return res.status(400).json({ error: `الكمية المطلوبة تتجاوز المتاح للسحب (${claimableWeeklyCoins.toLocaleString('en-US')} كوينز)` });
    }

    const recipientIdStr =
      targetUserId !== undefined && targetUserId !== null && String(targetUserId).trim() !== ''
        ? String(targetUserId).trim()
        : actorUserId;

    const recipientIdx = registeredUsersStore.findIndex((u: any) => u && u.user && String(u.user.id) === recipientIdStr);
    if (recipientIdx === -1) {
      return res.status(404).json({ error: "المستلم غير موجود، تأكد من رقم الآيدي" });
    }

    const recipientEntry = registeredUsersStore[recipientIdx];
    const trophyTx = economyDb.applyAtomicBatch([{
      userId: Number(recipientEntry.user.id),
      currency: 'coins',
      delta: requestedCoins,
      reason: 'room_trophy_weekly_claim',
      refType: 'room_trophy',
      refId: `${roomId}:${weekKey}`,
      actorUserId: Number(actorUserId),
      idempotencyKey: getRequestIdemKey(req),
      seedCoins: getUserSeedCoins(recipientEntry.user),
      seedDiamonds: getUserSeedDiamonds(recipientEntry.user),
    }]);
    const rw = trophyTx.wallets.get(Number(recipientEntry.user.id))!;
    const nextBal = rw.coins;
    syncWalletToUserEntry(recipientEntry, rw);
    registeredUsersStore[recipientIdx] = { ...normalizeUserEntry(recipientEntry), updatedAt: rw.updatedAt };

    const nextClaimedTotal = alreadyClaimed + requestedCoins;
    const prevHistory = Array.isArray(existingClaim?.history) ? existingClaim.history : [];
    const claimRecord = {
      weekKey,
      claimedAt: existingClaim?.claimedAt || now,
      lastClaimedAt: now,
      weeklySupportCoins: weeklyTotalCoins,
      rewardCoins: nextClaimedTotal,
      claimedCoins: nextClaimedTotal,
      history: [
        {
          claimedAt: now,
          amount: requestedCoins,
          recipientId: recipientEntry.user.id,
          recipientName: recipientEntry.user.name || `ID ${recipientIdStr}`,
        },
        ...prevHistory,
      ].slice(0, 25),
    };
    detail.weeklyClaims[weekKey] = claimRecord;
    (detail as any).updatedAt = now;
    saveLocalBackup();

    const walletBroadcastStr = JSON.stringify({
      type: "user-recharged",
      userId: Number(recipientIdStr),
      balance: nextBal,
      diamonds: registeredUsersStore[recipientIdx].user.diamonds || 0,
      wealthXp: registeredUsersStore[recipientIdx].user.wealthXp || 0,
      wealthLevel: registeredUsersStore[recipientIdx].user.wealthLevel || 1,
      charismaXp: registeredUsersStore[recipientIdx].user.charismaXp || 0,
      charismaLevel: registeredUsersStore[recipientIdx].user.charismaLevel || 1,
      updatedAt: now,
      user: registeredUsersStore[recipientIdx].user
    });
    for (const [peerWs] of activePeers.entries()) {
      if (peerWs.readyState === WebSocket.OPEN) {
        peerWs.send(walletBroadcastStr);
      }
    }
    broadcastRoomEvent(roomId, {
      type: "room-details-updated",
      roomId: String(roomId),
      detail
    });

    res.json({
      status: "ok",
      rewardCoins: requestedCoins,
      recipientId: recipientEntry.user.id,
      recipientName: recipientEntry.user.name,
      isSelfClaim: recipientIdStr === String(actorUserId),
      newBalance: nextBal,
      weeklyRewardPool,
      claimedWeeklyCoins: nextClaimedTotal,
      claimableWeeklyCoins: Math.max(0, weeklyRewardPool - nextClaimedTotal),
      weeklyClaim: claimRecord,
      detail
    });
  });

  // ===================== ROOM LUCKY BAG SYSTEM (حقيبة الحظ) =====================
  app.get("/api/rooms/:roomId/lucky-bag", (req, res) => {
    const roomId = Number(req.params.roomId);
    if (!Number.isFinite(roomId) || roomId <= 0) {
      return res.status(400).json({ error: "معرف الغرفة غير صالح" });
    }
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
    const detail = ensureRoomDetail(roomId, roomMeta);
    const now = Date.now();
    finalizeExpiredLuckyBags(detail, now, true);
    res.json({
      status: "ok",
      roomId,
      serverNow: now,
      luckyBags: detail.luckyBags || [],
      luckyBagHistory: detail.luckyBagHistory || [],
    });
  });

  app.post("/api/rooms/:roomId/lucky-bag/send", (req, res) => {
    try {
      const verifiedCaller = getVerifiedCaller(req);
      if (!verifiedCaller) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
      }
      const roomId = Number(req.params.roomId);
      const { userName, userAvatar, totalCoins, totalSlots } = req.body || {};
      if (!Number.isFinite(roomId) || roomId <= 0) {
        return res.status(400).json({ error: "الغرفة غير صالحة" });
      }
      const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
      if (!roomMeta) {
        return res.status(404).json({ error: "الغرفة غير موجودة" });
      }

      const coinsNum = Math.floor(Number(totalCoins));
      const slotsNum = Math.floor(Number(totalSlots));
      if (!LUCKY_BAG_ALLOWED_COINS.includes(coinsNum)) {
        return res.status(400).json({ error: "قيمة العملات المختارة غير صالحة" });
      }
      if (!LUCKY_BAG_ALLOWED_SLOTS.includes(slotsNum)) {
        return res.status(400).json({ error: "عدد المستخدمين المختار غير صالح" });
      }

      const senderIdStr = String(verifiedCaller.id);
      const senderIdNum = Number(senderIdStr);
      const senderIdx = registeredUsersStore.findIndex(
        (u: any) => u && u.user && String(u.user.id) === senderIdStr
      );
      if (senderIdx === -1) {
        return res.status(404).json({ error: "تعذر العثور على حساب المرسل" });
      }

      const senderEntry = registeredUsersStore[senderIdx];
      const idemKey = getRequestIdemKey(req);
      const tx = economyDb.applyAtomicBatch(
        [{
          userId: senderIdNum,
          currency: 'coins',
          delta: -coinsNum,
          reason: 'room_lucky_bag_send',
          refType: 'room_lucky_bag',
          refId: String(roomId),
          actorUserId: senderIdNum,
          idempotencyKey: idemKey,
          seedCoins: getUserSeedCoins(senderEntry.user),
          seedDiamonds: getUserSeedDiamonds(senderEntry.user),
          meta: { slots: slotsNum },
        }],
        idemKey ? { key: `rlbag_send:${senderIdNum}:${idemKey}`, userId: senderIdNum, endpoint: '/api/rooms/:roomId/lucky-bag/send' } : undefined
      );
      if (tx.replayed && tx.cachedResponse) return res.json(tx.cachedResponse);
      const sw = tx.wallets.get(senderIdNum)!;
      const now = sw.updatedAt;
      const nextBal = sw.coins;
      syncWalletToUserEntry(senderEntry, sw);
      registeredUsersStore[senderIdx] = { ...normalizeUserEntry(senderEntry), updatedAt: now };

      const detail = ensureRoomDetail(roomId, roomMeta);
      finalizeExpiredLuckyBags(detail, now, false);

      const newBag = {
        id: `lbag-${roomId}-${now}-${crypto.randomBytes(3).toString("hex")}`,
        roomId: String(roomId),
        senderId: senderEntry.user.id,
        senderName: (typeof userName === "string" && userName.trim()) || senderEntry.user.name || `عضو #${senderIdStr}`,
        senderAvatar: (typeof userAvatar === "string" && userAvatar.trim()) || senderEntry.user.avatar || "",
        totalCoins: coinsNum,
        remainingCoins: coinsNum,
        totalSlots: slotsNum,
        createdAt: now,
        unlockAt: now + LUCKY_BAG_COUNTDOWN_MS,
        expiresAt: now + LUCKY_BAG_COUNTDOWN_MS + LUCKY_BAG_CLAIM_WINDOW_MS,
        claims: [],
        luckiestUserId: null,
        refundedCoins: 0,
        status: "countdown",
      };

      if (!Array.isArray(detail.luckyBags)) detail.luckyBags = [];
      detail.luckyBags.push(newBag);
      syncLuckyBagToHistory(detail, newBag);
      (detail as any).updatedAt = now;

      scheduleLuckyBagLifecycle(roomId, newBag);
      saveLocalBackup();

      broadcastGlobalWs({
        type: "user-recharged",
        userId: senderEntry.user.id,
        balance: nextBal,
        diamonds: senderEntry.user.diamonds || 0,
        wealthXp: senderEntry.user.wealthXp || 0,
        wealthLevel: senderEntry.user.wealthLevel || 1,
        charismaXp: senderEntry.user.charismaXp || 0,
        charismaLevel: senderEntry.user.charismaLevel || 1,
        updatedAt: now,
        user: registeredUsersStore[senderIdx].user,
      });

      const bannerPayload = buildActiveLuckyBagBannerForRoom(roomId, now);
      if (bannerPayload) {
        broadcastGlobalWs({
          type: "room-lucky-bag-banner",
          banner: bannerPayload,
        });
      }

      broadcastRoomEvent(roomId, {
        type: "room-lucky-bag-started",
        roomId: String(roomId),
        bag: newBag,
        luckyBags: detail.luckyBags,
        luckyBagHistory: detail.luckyBagHistory,
        serverNow: now,
      });

      broadcastRoomEvent(roomId, {
        type: "room-details-updated",
        roomId: String(roomId),
        serverNow: now,
        detail,
      });

      const roomBagRespPayload = {
        status: "ok",
        bag: newBag,
        luckyBags: detail.luckyBags,
        luckyBagHistory: detail.luckyBagHistory,
        newBalance: nextBal,
        user: registeredUsersStore[senderIdx].user,
        serverNow: now,
      };
      if (idemKey) {
        economyDb.saveIdempotency(`rlbag_send:${senderIdNum}:${idemKey}`, senderIdNum, '/api/rooms/:roomId/lucky-bag/send', roomBagRespPayload);
      }
      res.json(roomBagRespPayload);
    } catch (err: any) {
      return sendEconomyTxError(res, err, "فشل في إرسال حقيبة الحظ");
    }
  });

  app.post("/api/rooms/:roomId/lucky-bag/claim", (req, res) => {
    try {
      const verifiedCaller = getVerifiedCaller(req);
      if (!verifiedCaller) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
      }
      const roomId = Number(req.params.roomId);
      const { bagId, userName, userAvatar, senderBubbleId, senderVipLevel } = req.body || {};
      if (!Number.isFinite(roomId) || roomId <= 0 || !bagId) {
        return res.status(400).json({ error: "بيانات غير مكتملة" });
      }
      const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
      if (!roomMeta) {
        return res.status(404).json({ error: "الغرفة غير موجودة" });
      }

      const claimerIdStr = String(verifiedCaller.id);
      const claimerIdx = registeredUsersStore.findIndex(
        (u: any) => u && u.user && String(u.user.id) === claimerIdStr
      );
      if (claimerIdx === -1) {
        return res.status(404).json({ error: "تعذر العثور على حسابك" });
      }

      const detail = ensureRoomDetail(roomId, roomMeta);
      const now = Date.now();
      finalizeExpiredLuckyBags(detail, now, true);

      const bag =
        (detail.luckyBags || []).find((b: any) => b && b.id === bagId) ||
        (detail.luckyBagHistory || []).find((b: any) => b && b.id === bagId);

      if (!bag) {
        return res.status(404).json({ error: "حقيبة الحظ غير موجودة" });
      }

      const existingClaim = (bag.claims || []).find(
        (c: any) => String(c.userId) === claimerIdStr
      );
      if (existingClaim) {
        return res.json({
          status: "ok",
          alreadyClaimed: true,
          claim: existingClaim,
          bag,
          luckyBags: detail.luckyBags || [],
          luckyBagHistory: detail.luckyBagHistory || [],
          newBalance: registeredUsersStore[claimerIdx].user.gifts,
          serverNow: now,
        });
      }

      if (now < bag.unlockAt) {
        const secsLeft = Math.max(1, Math.ceil((bag.unlockAt - now) / 1000));
        return res.status(400).json({ error: `ستكون الحقيبة متاحة بعد ${secsLeft} ثانية` });
      }

      if (now >= bag.expiresAt || bag.status === "expired") {
        return res.status(400).json({ error: "انتهت صلاحية حقيبة الحظ" });
      }

      const remainingSlots = bag.totalSlots - (bag.claims?.length || 0);
      if (remainingSlots <= 0 || bag.remainingCoins <= 0 || bag.status === "finished") {
        return res.status(400).json({ error: "تم استلام جميع الحقائب بالكامل" });
      }

      let wonAmount = 1;
      if (remainingSlots === 1) {
        wonAmount = bag.remainingCoins;
      } else {
        const maxSafe = Math.max(1, bag.remainingCoins - (remainingSlots - 1));
        const doubleMean = Math.max(1, Math.floor((bag.remainingCoins / remainingSlots) * 2));
        const upperBound = Math.min(maxSafe, doubleMean);
        // CSPRNG split (never Math.random)
        wonAmount = Math.max(1, secureRandomInt(upperBound) + 1);
      }

      bag.remainingCoins = Math.max(0, bag.remainingCoins - wonAmount);
      const claimerEntry = registeredUsersStore[claimerIdx];
      const resolvedName =
        (typeof userName === "string" && userName.trim()) ||
        claimerEntry.user.name ||
        `عضو #${claimerIdStr}`;
      const resolvedAvatar =
        (typeof userAvatar === "string" && userAvatar.trim()) ||
        claimerEntry.user.avatar ||
        "";

      const newClaim = {
        userId: claimerEntry.user.id,
        userName: resolvedName,
        userAvatar: resolvedAvatar,
        amount: wonAmount,
        claimedAt: now,
      };
      if (!Array.isArray(bag.claims)) bag.claims = [];
      bag.claims.push(newClaim);
      bag.luckiestUserId = computeLuckyBagLuckiestUserId(bag.claims);

      const isNowFinished = bag.claims.length >= bag.totalSlots || bag.remainingCoins <= 0;
      bag.status = isNowFinished ? "finished" : "open";
      syncLuckyBagToHistory(detail, bag);

      if (isNowFinished) {
        detail.luckyBags = (detail.luckyBags || []).filter((b: any) => b.id !== bag.id);
        const uT = luckyBagUnlockTimers.get(bag.id);
        if (uT) {
          clearTimeout(uT);
          luckyBagUnlockTimers.delete(bag.id);
        }
        const eT = luckyBagExpiryTimers.get(bag.id);
        if (eT) {
          clearTimeout(eT);
          luckyBagExpiryTimers.delete(bag.id);
        }
      }

      // Credit claimer balance atomically in SQLite + ledger
      const claimTx = economyDb.applyAtomicBatch([{
        userId: Number(claimerEntry.user.id),
        currency: 'coins',
        delta: wonAmount,
        reason: 'room_lucky_bag_claim',
        refType: 'room_lucky_bag',
        refId: String(bag.id),
        actorUserId: Number(claimerEntry.user.id),
        idempotencyKey: `rlbag_claim:${bag.id}:${claimerIdStr}`,
        seedCoins: getUserSeedCoins(claimerEntry.user),
        seedDiamonds: getUserSeedDiamonds(claimerEntry.user),
      }]);
      const cw = claimTx.wallets.get(Number(claimerEntry.user.id))!;
      const nextBal = cw.coins;
      syncWalletToUserEntry(claimerEntry, cw);
      registeredUsersStore[claimerIdx] = { ...normalizeUserEntry(claimerEntry), updatedAt: cw.updatedAt };

      // Auto thank-you chat message matching reference screenshot
      const validBubble =
        typeof senderBubbleId === "string" && getStoreBubbleById(senderBubbleId)
          ? senderBubbleId
          : (claimerEntry.user.equippedBubbleId ?? null);
      const rawVip = Number(senderVipLevel || claimerEntry.user.vipLevel || 0);
      const validVipLevel = Number.isFinite(rawVip) && rawVip >= 1 && rawVip <= 8 ? Math.floor(rawVip) : 0;

      const thankYouMsg = {
        id: `lbag-thanks-${bag.id}-${claimerIdStr}-${now}`,
        senderName: resolvedName,
        senderAvatar: resolvedAvatar,
        text: `@${bag.senderName} شكرا لك يا رئيس على الحقيبة المحظوظة! حصلت على ${wonAmount} من العملات`,
        senderBubbleId: validBubble,
        senderVipLevel: validVipLevel,
        timestamp: now,
      };
      detail.messages.unshift(thankYouMsg);
      if (detail.messages.length > 50) {
        detail.messages = detail.messages.slice(0, 50);
      }
      (detail as any).updatedAt = now;

      saveLocalBackup();

      broadcastGlobalWs({
        type: "user-recharged",
        userId: claimerEntry.user.id,
        balance: nextBal,
        diamonds: claimerEntry.user.diamonds || 0,
        wealthXp: claimerEntry.user.wealthXp || 0,
        wealthLevel: claimerEntry.user.wealthLevel || 1,
        charismaXp: claimerEntry.user.charismaXp || 0,
        charismaLevel: claimerEntry.user.charismaLevel || 1,
        updatedAt: now,
        user: registeredUsersStore[claimerIdx].user,
      });

      broadcastRoomEvent(roomId, {
        type: "chat-message",
        roomId: String(roomId),
        message: thankYouMsg,
      });

      broadcastRoomEvent(roomId, {
        type: "room-lucky-bag-updated",
        roomId: String(roomId),
        bag,
        luckyBags: detail.luckyBags || [],
        luckyBagHistory: detail.luckyBagHistory || [],
        serverNow: now,
      });

      broadcastRoomEvent(roomId, {
        type: "room-details-updated",
        roomId: String(roomId),
        serverNow: now,
        detail,
      });

      if ((detail.luckyBags || []).length === 0) {
        broadcastGlobalWs({
          type: "room-lucky-bag-banner-ended",
          roomId: String(roomId),
        });
      }

      res.json({
        status: "ok",
        claim: newClaim,
        bag,
        luckyBags: detail.luckyBags || [],
        luckyBagHistory: detail.luckyBagHistory || [],
        newBalance: nextBal,
        user: registeredUsersStore[claimerIdx].user,
        serverNow: now,
      });
    } catch (err: any) {
      console.error("[Lucky Bag Claim Error]", err);
      res.status(500).json({ error: "تعذر فتح حقيبة الحظ" });
    }
  });

  // ===================== FAMILY & PALACE REAL SYSTEM =====================
  app.get("/api/families", (_req, res) => {
    const sorted = [...familiesStore].sort((a: any, b: any) => {
      if ((b.supportCoins || 0) !== (a.supportCoins || 0)) {
        return (b.supportCoins || 0) - (a.supportCoins || 0);
      }
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
    res.json({ families: sorted });
  });

  app.post("/api/families", (req, res) => {
    try {
      const { userId, name, badge, motto, imageData, joinMode } = req.body || {};
      const uidStr = String(userId || '').trim();
      const uidNum = Number(uidStr);
      const cleanName = String(name || '').trim().slice(0, 32);
      const cleanBadge = String(badge || 'PALACE').trim().slice(0, 12) || 'PALACE';
      const cleanMotto = String(motto || '').trim().slice(0, 160);

      if (!uidStr || isNaN(uidNum) || uidNum <= 0) {
        return res.status(400).json({ error: "معرف المستخدم غير صالح" });
      }
      if (cleanName.length < 2) {
        return res.status(400).json({ error: "يرجى إدخال اسم العائلة (حرفان على الأقل)" });
      }

      const userIdx = registeredUsersStore.findIndex(
        (u: any) => u && u.user && String(u.user.id) === uidStr
      );
      if (userIdx === -1) {
        return res.status(404).json({ error: "لم يتم العثور على حساب المستخدم" });
      }

      const entry = registeredUsersStore[userIdx];
      const newFamilyId = generateUniqueFamilyId();
      const famIdem = getRequestIdemKey(req);
      const famTx = economyDb.applyAtomicBatch(
        [{
          userId: uidNum,
          currency: 'coins',
          delta: -FAMILY_CREATE_COST,
          reason: 'family_create',
          refType: 'family',
          refId: String(newFamilyId),
          actorUserId: uidNum,
          idempotencyKey: famIdem,
          seedCoins: getUserSeedCoins(entry.user),
          seedDiamonds: getUserSeedDiamonds(entry.user),
        }],
        famIdem ? { key: `fam_create:${uidNum}:${famIdem}`, userId: uidNum, endpoint: '/api/families/create' } : undefined
      );
      if (famTx.replayed && famTx.cachedResponse) return res.json(famTx.cachedResponse);
      const fw = famTx.wallets.get(uidNum)!;
      const now = fw.updatedAt;
      const nextBal = fw.coins;
      const savedAvatar = saveFamilyAvatarImage(imageData, newFamilyId);
      const prevWealthXp = Math.max(0, Math.floor(Number(entry.user.wealthXp) || 0));
      const nextWealthXp = prevWealthXp + FAMILY_CREATE_COST;

      syncWalletToUserEntry(entry, fw);
      entry.user.wealthXp = nextWealthXp;
      entry.user.wealthLevel = calculateLevelFromXp(nextWealthXp);
      entry.user.familyId = newFamilyId;
      entry.user.updatedAt = now;
      entry.updatedAt = now;
      registeredUsersStore[userIdx] = { ...normalizeUserEntry(entry), updatedAt: now };
      const savedUser = registeredUsersStore[userIdx].user;

      const newFamily = normalizeFamilyRecord({
        id: newFamilyId,
        name: cleanName,
        badge: cleanBadge,
        motto: cleanMotto,
        image: savedAvatar,
        ownerId: uidNum,
        ownerName: savedUser.name,
        ownerAvatar: savedUser.avatar,
        joinMode: joinMode === 'approval' ? 'approval' : 'open',
        supportCoins: 0,
        weeklySupportCoins: 0,
        treasuryBonusCoins: 0,
        claimedTreasuryCoins: 0,
        members: [
          {
            userId: uidNum,
            name: savedUser.name,
            avatar: savedUser.avatar,
            level: savedUser.wealthLevel || savedUser.level || 1,
            role: 'owner',
            supportCoins: 0,
            joinedAt: now,
          },
        ],
        joinRequests: [],
        supportLogs: [],
        moments: [
          {
            id: `moment_birth_${now}`,
            authorId: uidNum,
            authorName: savedUser.name,
            authorAvatar: savedUser.avatar,
            text: 'لقد ولدت!',
            ts: now,
            likes: [],
            comments: [],
          },
        ],
        claimedMilestonesByUser: {},
        claimedMissionsByUser: {},
        createdAt: now,
        updatedAt: now,
      });

      familiesStore.unshift(newFamily);
      saveLocalBackup();
      broadcastUserWalletEvent(savedUser, { familyId: newFamilyId });
      broadcastFamiliesUpdated();

      const famCreatePayload = {
        status: "ok",
        family: newFamily,
        families: familiesStore,
        balance: nextBal,
        user: savedUser,
      };
      if (famIdem) {
        economyDb.saveIdempotency(`fam_create:${uidNum}:${famIdem}`, uidNum, '/api/families/create', famCreatePayload);
      }
      res.json(famCreatePayload);
    } catch (err) {
      return sendEconomyTxError(res, err, "تعذر تأسيس العائلة الآن، حاول مجدداً");
    }
  });

  app.post("/api/families/:familyId/join", (req, res) => {
    const famId = Number(req.params.familyId);
    const { userId } = req.body || {};
    const uidStr = String(userId || '').trim();
    const uidNum = Number(uidStr);
    const fam = familiesStore.find((f: any) => Number(f.id) === famId);
    if (!fam) return res.status(404).json({ error: "العائلة غير موجودة" });

    const userIdx = registeredUsersStore.findIndex(
      (u: any) => u && u.user && String(u.user.id) === uidStr
    );
    if (userIdx === -1) return res.status(404).json({ error: "المستخدم غير موجود" });

    const u = registeredUsersStore[userIdx].user;
    if (Array.isArray(fam.members) && fam.members.some((m: any) => Number(m.userId) === uidNum)) {
      u.familyId = famId;
      registeredUsersStore[userIdx] = { ...normalizeUserEntry(registeredUsersStore[userIdx]), updatedAt: Date.now() };
      saveLocalBackup();
      broadcastUserWalletEvent(registeredUsersStore[userIdx].user);
      return res.json({ status: "ok", mode: "already_member", family: fam, families: familiesStore, user: registeredUsersStore[userIdx].user });
    }

    const tier = getFamilyPalaceTier(fam.supportCoins || 0);
    if ((fam.members?.length || 0) >= tier.maxMembers) {
      return res.status(400).json({ error: `اكتملت سعة القصر (${tier.maxMembers} عضو). يجب ترقية القصر لزيادة السعة.` });
    }

    const now = Date.now();
    if (fam.joinMode === 'approval' && Number(fam.ownerId) !== uidNum) {
      if (!Array.isArray(fam.joinRequests)) fam.joinRequests = [];
      if (!fam.joinRequests.some((r: any) => Number(r.userId) === uidNum)) {
        fam.joinRequests.unshift({
          userId: uidNum,
          name: u.name,
          avatar: u.avatar,
          level: u.wealthLevel || u.level || 1,
          requestedAt: now,
        });
        fam.updatedAt = now;
        saveLocalBackup();
        broadcastFamiliesUpdated();
      }
      return res.json({ status: "ok", mode: "requested", family: fam, families: familiesStore, user: u });
    }

    if (!Array.isArray(fam.members)) fam.members = [];
    fam.members.push({
      userId: uidNum,
      name: u.name,
      avatar: u.avatar,
      level: u.wealthLevel || u.level || 1,
      role: Number(fam.ownerId) === uidNum ? 'owner' : 'member',
      supportCoins: 0,
      joinedAt: now,
    });
    fam.joinRequests = (fam.joinRequests || []).filter((r: any) => Number(r.userId) !== uidNum);
    fam.updatedAt = now;

    u.familyId = famId;
    u.updatedAt = now;
    registeredUsersStore[userIdx].updatedAt = now;
    registeredUsersStore[userIdx] = { ...normalizeUserEntry(registeredUsersStore[userIdx]), updatedAt: now };

    saveLocalBackup();
    broadcastUserWalletEvent(registeredUsersStore[userIdx].user);
    broadcastFamiliesUpdated();

    res.json({ status: "ok", mode: "joined", family: fam, families: familiesStore, user: registeredUsersStore[userIdx].user });
  });

  app.post("/api/families/:familyId/leave", (req, res) => {
    const famId = Number(req.params.familyId);
    const { userId } = req.body || {};
    const uidStr = String(userId || '').trim();
    const uidNum = Number(uidStr);
    const fam = familiesStore.find((f: any) => Number(f.id) === famId);
    if (!fam) return res.status(404).json({ error: "العائلة غير موجودة" });

    if (Number(fam.ownerId) === uidNum) {
      return res.status(400).json({ error: "مؤسس العائلة لا يمكنه مغادرتها" });
    }

    const now = Date.now();
    fam.members = (fam.members || []).filter((m: any) => Number(m.userId) !== uidNum);
    fam.updatedAt = now;

    const userIdx = registeredUsersStore.findIndex(
      (u: any) => u && u.user && String(u.user.id) === uidStr
    );
    if (userIdx !== -1) {
      if (Number(registeredUsersStore[userIdx].user.familyId) === famId) {
        registeredUsersStore[userIdx].user.familyId = undefined;
      }
      registeredUsersStore[userIdx].user.updatedAt = now;
      registeredUsersStore[userIdx] = { ...normalizeUserEntry(registeredUsersStore[userIdx]), updatedAt: now };
      broadcastUserWalletEvent(registeredUsersStore[userIdx].user);
    }

    saveLocalBackup();
    broadcastFamiliesUpdated();

    res.json({
      status: "ok",
      family: fam,
      families: familiesStore,
      user: userIdx !== -1 ? registeredUsersStore[userIdx].user : null,
    });
  });

  app.post("/api/families/:familyId/activate", (req, res) => {
    const famId = Number(req.params.familyId);
    const { userId } = req.body || {};
    const uidStr = String(userId || '').trim();
    const uidNum = Number(uidStr);
    const fam = familiesStore.find((f: any) => Number(f.id) === famId);
    if (!fam) return res.status(404).json({ error: "العائلة غير موجودة" });

    const isMemberOrOwner =
      Number(fam.ownerId) === uidNum ||
      (Array.isArray(fam.members) && fam.members.some((m: any) => Number(m.userId) === uidNum));
    if (!isMemberOrOwner) {
      return res.status(403).json({ error: "يجب أن تكون عضواً أو مؤسساً لتعيين العائلة" });
    }

    const userIdx = registeredUsersStore.findIndex(
      (u: any) => u && u.user && String(u.user.id) === uidStr
    );
    if (userIdx === -1) return res.status(404).json({ error: "المستخدم غير موجود" });

    const now = Date.now();
    registeredUsersStore[userIdx].user.familyId = famId;
    registeredUsersStore[userIdx].user.updatedAt = now;
    registeredUsersStore[userIdx] = { ...normalizeUserEntry(registeredUsersStore[userIdx]), updatedAt: now };
    saveLocalBackup();
    broadcastUserWalletEvent(registeredUsersStore[userIdx].user);

    res.json({ status: "ok", user: registeredUsersStore[userIdx].user, family: fam });
  });

  app.post("/api/families/:familyId/requests/respond", (req, res) => {
    const famId = Number(req.params.familyId);
    const { actorUserId, targetUserId, action } = req.body || {};
    const fam = familiesStore.find((f: any) => Number(f.id) === famId);
    if (!fam) return res.status(404).json({ error: "العائلة غير موجودة" });
    if (String(fam.ownerId) !== String(actorUserId)) {
      return res.status(403).json({ error: "فقط مؤسس القصر يمكنه إدارة طلبات الانضمام" });
    }

    const targetIdNum = Number(targetUserId);
    const targetReq = (fam.joinRequests || []).find((r: any) => Number(r.userId) === targetIdNum);
    fam.joinRequests = (fam.joinRequests || []).filter((r: any) => Number(r.userId) !== targetIdNum);
    const now = Date.now();

    if (action === 'approve' && targetReq) {
      const tier = getFamilyPalaceTier(fam.supportCoins || 0);
      if ((fam.members?.length || 0) >= tier.maxMembers) {
        return res.status(400).json({ error: `اكتملت سعة القصر (${tier.maxMembers} عضو)` });
      }
      if (!fam.members.some((m: any) => Number(m.userId) === targetIdNum)) {
        fam.members.push({
          userId: targetIdNum,
          name: targetReq.name,
          avatar: targetReq.avatar,
          level: targetReq.level || 1,
          role: 'member',
          supportCoins: 0,
          joinedAt: now,
        });
      }
      const targetUserIdx = registeredUsersStore.findIndex(
        (u: any) => u && u.user && Number(u.user.id) === targetIdNum
      );
      if (targetUserIdx !== -1) {
        registeredUsersStore[targetUserIdx].user.familyId = famId;
        registeredUsersStore[targetUserIdx].user.updatedAt = now;
        registeredUsersStore[targetUserIdx] = { ...normalizeUserEntry(registeredUsersStore[targetUserIdx]), updatedAt: now };
        broadcastUserWalletEvent(registeredUsersStore[targetUserIdx].user);
      }
    }

    fam.updatedAt = now;
    saveLocalBackup();
    broadcastFamiliesUpdated();
    res.json({ status: "ok", family: fam, families: familiesStore });
  });

  app.post("/api/families/:familyId/members/remove", (req, res) => {
    const famId = Number(req.params.familyId);
    const { actorUserId, targetUserId } = req.body || {};
    const fam = familiesStore.find((f: any) => Number(f.id) === famId);
    if (!fam) return res.status(404).json({ error: "العائلة غير موجودة" });
    if (String(fam.ownerId) !== String(actorUserId)) {
      return res.status(403).json({ error: "فقط مؤسس القصر يمكنه إدارة الأعضاء" });
    }
    const targetIdNum = Number(targetUserId);
    if (targetIdNum === Number(fam.ownerId)) {
      return res.status(400).json({ error: "لا يمكن إزالة مؤسس العائلة" });
    }
    const now = Date.now();
    fam.members = (fam.members || []).filter((m: any) => Number(m.userId) !== targetIdNum);
    fam.updatedAt = now;

    const targetUserIdx = registeredUsersStore.findIndex(
      (u: any) => u && u.user && Number(u.user.id) === targetIdNum
    );
    if (targetUserIdx !== -1 && Number(registeredUsersStore[targetUserIdx].user.familyId) === famId) {
      registeredUsersStore[targetUserIdx].user.familyId = undefined;
      registeredUsersStore[targetUserIdx].user.updatedAt = now;
      registeredUsersStore[targetUserIdx] = { ...normalizeUserEntry(registeredUsersStore[targetUserIdx]), updatedAt: now };
      broadcastUserWalletEvent(registeredUsersStore[targetUserIdx].user);
    }

    saveLocalBackup();
    broadcastFamiliesUpdated();
    res.json({ status: "ok", family: fam, families: familiesStore });
  });

  app.post("/api/families/:familyId/update", (req, res) => {
    const famId = Number(req.params.familyId);
    const { actorUserId, name, badge, motto, announcement, imageData, joinMode } = req.body || {};
    const fam = familiesStore.find((f: any) => Number(f.id) === famId);
    if (!fam) return res.status(404).json({ error: "العائلة غير موجودة" });
    if (String(fam.ownerId) !== String(actorUserId)) {
      return res.status(403).json({ error: "فقط مؤسس القصر يمكنه تعديل البيانات" });
    }
    if (typeof name === 'string' && name.trim().length >= 2) {
      fam.name = name.trim().slice(0, 32);
    }
    if (typeof badge === 'string' && badge.trim()) {
      fam.badge = badge.trim().slice(0, 12);
    }
    if (typeof motto === 'string') {
      fam.motto = motto.trim().slice(0, 160);
    }
    if (typeof announcement === 'string') {
      fam.announcement = announcement.trim().slice(0, 260);
    }
    if (joinMode === 'open' || joinMode === 'approval') {
      fam.joinMode = joinMode;
    }
    if (typeof imageData === 'string' && imageData.trim()) {
      fam.image = saveFamilyAvatarImage(imageData, famId);
    }
    fam.updatedAt = Date.now();
    saveLocalBackup();
    broadcastFamiliesUpdated();
    res.json({ status: "ok", family: fam, families: familiesStore });
  });

  app.post("/api/families/:familyId/moments", (req, res) => {
    const famId = Number(req.params.familyId);
    const { userId, text } = req.body || {};
    const uidNum = Number(userId);
    const cleanText = String(text || '').trim().slice(0, 320);
    const fam = familiesStore.find((f: any) => Number(f.id) === famId);
    if (!fam) return res.status(404).json({ error: "العائلة غير موجودة" });
    const isMember = Number(fam.ownerId) === uidNum || (fam.members || []).some((m: any) => Number(m.userId) === uidNum);
    if (!isMember) return res.status(403).json({ error: "فقط أعضاء العائلة يمكنهم نشر الحالات" });
    if (!cleanText) return res.status(400).json({ error: "اكتب نص الحالة أولاً" });
    const userEntry = registeredUsersStore.find((u: any) => u?.user && Number(u.user.id) === uidNum)?.user;
    const now = Date.now();
    if (!Array.isArray(fam.moments)) fam.moments = [];
    const post = {
      id: `moment_${now}_${crypto.randomBytes(2).toString('hex')}`,
      authorId: uidNum,
      authorName: userEntry?.name || `عضو #${uidNum}`,
      authorAvatar: userEntry?.avatar || fam.image,
      text: cleanText,
      ts: now,
      likes: [],
      comments: [],
    };
    fam.moments.unshift(post);
    fam.moments = fam.moments.slice(0, 60);
    fam.updatedAt = now;
    saveLocalBackup();
    broadcastFamiliesUpdated();
    res.json({ status: "ok", moment: post, family: fam, families: familiesStore });
  });

  app.post("/api/families/:familyId/moments/:momentId/like", (req, res) => {
    const famId = Number(req.params.familyId);
    const { userId } = req.body || {};
    const uidNum = Number(userId);
    const fam = familiesStore.find((f: any) => Number(f.id) === famId);
    if (!fam) return res.status(404).json({ error: "العائلة غير موجودة" });
    const post = (fam.moments || []).find((p: any) => p.id === req.params.momentId);
    if (!post) return res.status(404).json({ error: "الحالة غير موجودة" });
    if (!Array.isArray(post.likes)) post.likes = [];
    const exists = post.likes.includes(uidNum);
    post.likes = exists ? post.likes.filter((id: number) => id !== uidNum) : [...post.likes, uidNum];
    fam.updatedAt = Date.now();
    saveLocalBackup();
    broadcastFamiliesUpdated();
    res.json({ status: "ok", family: fam, families: familiesStore });
  });

  app.post("/api/families/:familyId/moments/:momentId/comment", (req, res) => {
    const famId = Number(req.params.familyId);
    const { userId, text } = req.body || {};
    const uidNum = Number(userId);
    const cleanText = String(text || '').trim().slice(0, 180);
    if (!cleanText) return res.status(400).json({ error: "اكتب تعليقاً أولاً" });
    const fam = familiesStore.find((f: any) => Number(f.id) === famId);
    if (!fam) return res.status(404).json({ error: "العائلة غير موجودة" });
    const post = (fam.moments || []).find((p: any) => p.id === req.params.momentId);
    if (!post) return res.status(404).json({ error: "الحالة غير موجودة" });
    const userEntry = registeredUsersStore.find((u: any) => u?.user && Number(u.user.id) === uidNum)?.user;
    if (!Array.isArray(post.comments)) post.comments = [];
    post.comments.push({
      id: `cmt_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      userId: uidNum,
      userName: userEntry?.name || `عضو #${uidNum}`,
      userAvatar: userEntry?.avatar || '',
      text: cleanText,
      ts: Date.now(),
    });
    fam.updatedAt = Date.now();
    saveLocalBackup();
    broadcastFamiliesUpdated();
    res.json({ status: "ok", family: fam, families: familiesStore });
  });

  app.post("/api/families/:familyId/moments/:momentId/delete", (req, res) => {
    const famId = Number(req.params.familyId);
    const { userId } = req.body || {};
    const uidNum = Number(userId);
    const fam = familiesStore.find((f: any) => Number(f.id) === famId);
    if (!fam) return res.status(404).json({ error: "العائلة غير موجودة" });
    const post = (fam.moments || []).find((p: any) => p.id === req.params.momentId);
    if (!post) return res.status(404).json({ error: "الحالة غير موجودة" });
    if (Number(post.authorId) !== uidNum && Number(fam.ownerId) !== uidNum) {
      return res.status(403).json({ error: "غير مسموح بحذف هذه الحالة" });
    }
    fam.moments = (fam.moments || []).filter((p: any) => p.id !== req.params.momentId);
    fam.updatedAt = Date.now();
    saveLocalBackup();
    broadcastFamiliesUpdated();
    res.json({ status: "ok", family: fam, families: familiesStore });
  });

  app.post("/api/families/:familyId/claim-mission", (req, res) => {
    try {
      const verifiedCaller = getVerifiedCaller(req);
      if (!verifiedCaller) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
      }
      const famId = Number(req.params.familyId);
      const cleanMissionKey = String(req.body?.missionKey || 'checkin').trim();
      if (!FAMILY_ALLOWED_DAILY_MISSIONS.has(cleanMissionKey)) {
        return res.status(400).json({ error: "المهمة المطلوبة غير صالحة" });
      }
      const uidStr = String(verifiedCaller.id);
      const uidNum = Number(uidStr);
      const fam = familiesStore.find((f: any) => Number(f.id) === famId);
      if (!fam) return res.status(404).json({ error: "العائلة غير موجودة" });
      const isMember = Number(fam.ownerId) === uidNum || (fam.members || []).some((m: any) => Number(m.userId) === uidNum);
      if (!isMember) return res.status(403).json({ error: "انضم للعائلة أولاً لاستلام مكافآت المهام" });
      const userIdx = registeredUsersStore.findIndex((u: any) => u?.user && String(u.user.id) === uidStr);
      if (userIdx === -1) return res.status(404).json({ error: "المستخدم غير موجود" });

      const todayKey = new Date().toISOString().slice(0, 10);
      const fullKey = `${todayKey}:${cleanMissionKey}`;
      if (!fam.claimedMissionsByUser || typeof fam.claimedMissionsByUser !== 'object') {
        fam.claimedMissionsByUser = {};
      }
      const userList: string[] = Array.isArray(fam.claimedMissionsByUser[uidStr]) ? fam.claimedMissionsByUser[uidStr] : [];
      if (userList.includes(fullKey)) {
        return res.status(400).json({ error: "تم استلام مكافأة هذه المهمة اليوم بالفعل" });
      }
      const rewardCoins = FAMILY_DAILY_MISSION_REWARD_COINS;
      const entry = registeredUsersStore[userIdx];
      const missionIdem = `fam_mission:${famId}:${uidNum}:${fullKey}`;
      const tx = economyDb.applyAtomicBatch(
        [{
          userId: uidNum,
          currency: 'coins',
          delta: rewardCoins,
          reason: 'family_mission_reward',
          refType: 'family_mission',
          refId: fullKey,
          actorUserId: uidNum,
          idempotencyKey: missionIdem,
          seedCoins: getUserSeedCoins(entry.user),
          seedDiamonds: getUserSeedDiamonds(entry.user),
        }],
        { key: missionIdem, userId: uidNum, endpoint: '/api/families/:familyId/claim-mission' }
      );
      if (tx.replayed && tx.cachedResponse) return res.json(tx.cachedResponse);
      const w = tx.wallets.get(uidNum)!;
      const now = w.updatedAt;
      syncWalletToUserEntry(entry, w);
      registeredUsersStore[userIdx] = { ...normalizeUserEntry(entry), updatedAt: now };

      fam.claimedMissionsByUser[uidStr] = [...userList, fullKey].slice(-60);
      fam.updatedAt = now;
      saveLocalBackup();
      const savedUser = registeredUsersStore[userIdx].user;
      broadcastUserWalletEvent(savedUser);
      broadcastFamiliesUpdated();
      const missionRespPayload = { status: "ok", rewardCoins, balance: w.coins, family: fam, families: familiesStore, user: savedUser };
      economyDb.saveIdempotency(missionIdem, uidNum, '/api/families/:familyId/claim-mission', missionRespPayload);
      res.json(missionRespPayload);
    } catch (err) {
      return sendEconomyTxError(res, err, "تعذر تنفيذ المهمة الآن");
    }
  });

  app.post("/api/families/:familyId/claim-milestone", (req, res) => {
    try {
      const verifiedCaller = getVerifiedCaller(req);
      if (!verifiedCaller) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
      }
      const famId = Number(req.params.familyId);
      const { milestoneId } = req.body || {};
      const uidStr = String(verifiedCaller.id);
      const uidNum = Number(uidStr);
      const fam = familiesStore.find((f: any) => Number(f.id) === famId);
      if (!fam) return res.status(404).json({ error: "العائلة غير موجودة" });

      const milestone = FAMILY_SUPPORT_MILESTONES.find((m) => m.id === String(milestoneId || ''));
      if (!milestone) return res.status(404).json({ error: "الهدية غير موجودة" });

      const userIdx = registeredUsersStore.findIndex(
        (u: any) => u && u.user && String(u.user.id) === uidStr
      );
      if (userIdx === -1) return res.status(404).json({ error: "الحساب غير موجود" });

      const memberRecord = (fam.members || []).find((m: any) => Number(m.userId) === uidNum);
      const trackedSupport = Math.max(
        Number(memberRecord?.supportCoins || 0),
        Number(fam.supportersByUserId?.[uidStr] || 0)
      );
      if (trackedSupport < milestone.requiredSupportCoins) {
        return res.status(400).json({
          error: `تحتاج إلى دعم بقيمة ${milestone.requiredSupportCoins.toLocaleString('en-US')} كوينز لفتح هذه الهدية`,
        });
      }

      if (!fam.claimedMilestonesByUser || typeof fam.claimedMilestonesByUser !== 'object') {
        fam.claimedMilestonesByUser = {};
      }
      const userClaimed: string[] = Array.isArray(fam.claimedMilestonesByUser[uidStr])
        ? fam.claimedMilestonesByUser[uidStr]
        : [];
      if (userClaimed.includes(milestone.id)) {
        return res.status(400).json({ error: "لقد استلمت هذه الهدية مسبقاً" });
      }

      const entry = registeredUsersStore[userIdx];
      const msIdem = `fam_ms:${famId}:${uidNum}:${milestone.id}`;
      const tx = economyDb.applyAtomicBatch(
        [{
          userId: uidNum,
          currency: 'coins',
          delta: milestone.rewardCoins,
          reason: 'family_milestone_reward',
          refType: 'family_milestone',
          refId: milestone.id,
          actorUserId: uidNum,
          idempotencyKey: msIdem,
          seedCoins: getUserSeedCoins(entry.user),
          seedDiamonds: getUserSeedDiamonds(entry.user),
        }],
        { key: msIdem, userId: uidNum, endpoint: '/api/families/:familyId/claim-milestone' }
      );
      if (tx.replayed && tx.cachedResponse) return res.json(tx.cachedResponse);
      const w = tx.wallets.get(uidNum)!;
      const now = w.updatedAt;
      const nextBal = w.coins;
      syncWalletToUserEntry(entry, w);
      if (milestone.frameId) {
        const frames = Array.isArray(entry.user.ownedFrameIds) ? [...entry.user.ownedFrameIds] : [];
        if (!frames.includes(milestone.frameId)) frames.push(milestone.frameId);
        entry.user.ownedFrameIds = frames;
      }
      if (milestone.entranceId) {
        const entrances = Array.isArray(entry.user.ownedEntranceIds) ? [...entry.user.ownedEntranceIds] : [];
        if (!entrances.includes(milestone.entranceId)) entrances.push(milestone.entranceId);
        entry.user.ownedEntranceIds = entrances;
      }
      registeredUsersStore[userIdx] = { ...normalizeUserEntry(entry), updatedAt: now };

      fam.claimedMilestonesByUser[uidStr] = [...userClaimed, milestone.id];
      fam.updatedAt = now;

      saveLocalBackup();
      const savedUser = registeredUsersStore[userIdx].user;
      broadcastUserWalletEvent(savedUser);
      broadcastFamiliesUpdated();

      const milestoneRespPayload = {
        status: "ok",
        milestone,
        family: fam,
        families: familiesStore,
        balance: nextBal,
        user: savedUser,
      };
      economyDb.saveIdempotency(msIdem, uidNum, '/api/families/:familyId/claim-milestone', milestoneRespPayload);
      res.json(milestoneRespPayload);
    } catch (err) {
      return sendEconomyTxError(res, err, "تعذر استلام الهدية الآن");
    }
  });

  app.post("/api/families/:familyId/claim-treasury", (req, res) => {
    try {
      const verifiedCaller = getVerifiedCaller(req);
      if (!verifiedCaller) {
        return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
      }
      const famId = Number(req.params.familyId);
      const { amount, targetUserId } = req.body || {};
      const actorUserId = String(verifiedCaller.id);
      const fam = familiesStore.find((f: any) => Number(f.id) === famId);
      if (!fam) return res.status(404).json({ error: "العائلة غير موجودة" });

      if (String(fam.ownerId) !== actorUserId) {
        return res.status(403).json({ error: "السحب من خزينة القصر متاح لمؤسس العائلة فقط" });
      }

      const available = Math.max(0, (fam.treasuryBonusCoins || 0) - (fam.claimedTreasuryCoins || 0));
      const requested = Math.max(0, Math.floor(Number(amount) || 0));
      if (requested <= 0 || requested > available) {
        return res.status(400).json({
          error: `الكمية غير متاحة (المتاح بالخزينة: ${available.toLocaleString('en-US')} كوينز)`,
        });
      }

      const recipientIdStr = String(targetUserId || actorUserId).trim();
      const recIdx = registeredUsersStore.findIndex(
        (u: any) => u && u.user && String(u.user.id) === recipientIdStr
      );
      if (recIdx === -1) {
        return res.status(404).json({ error: "لم يتم العثور على المستخدم المستلم" });
      }

      const recEntry = registeredUsersStore[recIdx];
      const treasuryIdem = getRequestIdemKey(req);
      const tx = economyDb.applyAtomicBatch(
        [{
          userId: Number(recEntry.user.id),
          currency: 'coins',
          delta: requested,
          reason: 'family_treasury_claim',
          refType: 'family_treasury',
          refId: String(famId),
          actorUserId: Number(actorUserId),
          idempotencyKey: treasuryIdem,
          seedCoins: getUserSeedCoins(recEntry.user),
          seedDiamonds: getUserSeedDiamonds(recEntry.user),
        }],
        treasuryIdem ? { key: `fam_treasury:${famId}:${actorUserId}:${treasuryIdem}`, userId: Number(actorUserId), endpoint: '/api/families/:familyId/claim-treasury' } : undefined
      );
      if (tx.replayed && tx.cachedResponse) return res.json(tx.cachedResponse);
      const rw = tx.wallets.get(Number(recEntry.user.id))!;
      const now = rw.updatedAt;
      const nextBal = rw.coins;
      syncWalletToUserEntry(recEntry, rw);
      registeredUsersStore[recIdx] = { ...normalizeUserEntry(recEntry), updatedAt: now };

      fam.claimedTreasuryCoins = (fam.claimedTreasuryCoins || 0) + requested;
      fam.updatedAt = now;

      saveLocalBackup();
      const savedRecipient = registeredUsersStore[recIdx].user;
      broadcastUserWalletEvent(savedRecipient);
      broadcastFamiliesUpdated();

      const treasuryRespPayload = {
        status: "ok",
        claimedAmount: requested,
        recipientId: savedRecipient.id,
        recipientName: savedRecipient.name,
        newBalance: nextBal,
        family: fam,
        families: familiesStore,
        user: String(savedRecipient.id) === actorUserId ? savedRecipient : null,
      };
      if (treasuryIdem) {
        economyDb.saveIdempotency(`fam_treasury:${famId}:${actorUserId}:${treasuryIdem}`, Number(actorUserId), '/api/families/:familyId/claim-treasury', treasuryRespPayload);
      }
      res.json(treasuryRespPayload);
    } catch (err) {
      return sendEconomyTxError(res, err, "تعذر السحب من خزينة القصر الآن");
    }
  });

  // ===================== RELATIONSHIPS (العلاقة / CP) SYSTEM =====================
  app.get("/api/relationships", (req, res) => {
    const userIdQ = Number(req.query.userId || 0);
    if (!userIdQ) {
      return res.json({
        relationships: relationshipsStore,
        relationshipRequests: relationshipRequestsStore.filter((r: any) => r.status === 'pending'),
      });
    }
    const userRels = relationshipsStore.filter(
      (r: any) => Number(r.userA?.userId) === userIdQ || Number(r.userB?.userId) === userIdQ
    );
    const userReqs = relationshipRequestsStore.filter(
      (r: any) =>
        r.status === 'pending' &&
        (Number(r.fromUser?.userId) === userIdQ || Number(r.toUser?.userId) === userIdQ)
    );
    res.json({
      relationships: userRels,
      relationshipRequests: userReqs,
    });
  });

  function getRelationshipRingMetaServer(relType: string, customRingName?: unknown, customRingSvgaUrl?: unknown) {
    const rawCustomUrl =
      typeof customRingSvgaUrl === 'string' && /^\/svga\/relationships\/[a-zA-Z0-9_.-]+\.svga$/.test(customRingSvgaUrl.trim())
        ? customRingSvgaUrl.trim()
        : '';
    const safeCustomUrl =
      rawCustomUrl === '/svga/relationships/friendship_ring.svga'
        ? '/svga/relationships/bestie_badge_crest.svga'
        : rawCustomUrl === '/svga/relationships/power_ring_royal.svga'
        ? '/svga/relationships/brotherhood_badge_crest.svga'
        : rawCustomUrl;
    const safeCustomName =
      typeof customRingName === 'string' && customRingName.trim().length > 0
        ? customRingName.trim().slice(0, 40)
        : '';

    if (relType === 'bestie') {
      return {
        ringName: safeCustomName || 'شارة الصداقة',
        ringSvgaUrl: safeCustomUrl || '/svga/relationships/bestie_badge_crest.svga',
        envelopeSvgaUrl: '/svga/relationships/invite_envelope.svga',
      };
    }
    if (relType === 'sisterhood') {
      return {
        ringName: safeCustomName || 'شارة الأخوة',
        ringSvgaUrl: safeCustomUrl || '/svga/relationships/brotherhood_badge_crest.svga',
        envelopeSvgaUrl: '/svga/relationships/invite_envelope.svga',
      };
    }
    return {
      ringName: safeCustomName || 'خاتم السي بي',
      ringSvgaUrl: safeCustomUrl || '/svga/relationships/cp_ring_diamond.svga',
      envelopeSvgaUrl: '/svga/relationships/invite_envelope.svga',
    };
  }

  function buildDmUserSummaryServer(u: any, fallbackId: number) {
    return {
      id: Number(u?.id || fallbackId),
      name: String(u?.name || `مستخدم ${fallbackId}`),
      avatar: String(
        u?.avatar ||
          'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=150&h=150&auto=format&fit=crop'
      ),
      level: Math.max(1, Number(u?.wealthLevel || u?.level || 1)),
      country: String(u?.country || 'الوطن العربي 🌍'),
    };
  }

  function syncPrivateEnvelopeStatusServer(
    fromIdNum: number,
    toIdNum: number,
    requestId: string,
    status: 'accepted' | 'rejected' | 'cancelled'
  ) {
    const chatId = Math.min(fromIdNum, toIdNum) + '_' + Math.max(fromIdNum, toIdNum);
    const chat = privateMessagesStore[chatId];
    if (chat && Array.isArray(chat.messages)) {
      chat.messages.forEach((m: any) => {
        if (m && m.relationshipInvite && String(m.relationshipInvite.requestId) === String(requestId)) {
          m.relationshipInvite.status = status;
        }
      });
      chat.updatedAt = Date.now();
    }
    const payload = JSON.stringify({
      type: 'relationship-invite-updated',
      chatId,
      fromUserId: fromIdNum,
      toUserId: toIdNum,
      requestId: String(requestId),
      status,
    });
    for (const [peerWs, peer] of activePeers.entries()) {
      const pid = String(peer.userId);
      if ((pid === String(fromIdNum) || pid === String(toIdNum)) && peerWs.readyState === WebSocket.OPEN) {
        peerWs.send(payload);
      }
    }
  }

  app.post("/api/relationships/request", (req, res) => {
    try {
      const { fromUserId, toUserId, type, note, ringName, ringSvgaUrl } = req.body || {};
      const fromIdNum = Number(fromUserId);
      const toIdNum = Number(toUserId);
      const validTypes = new Set(['cp', 'bestie', 'sisterhood']);
      if (type && !validTypes.has(type)) {
        return res.status(400).json({ error: "نوع العلاقة المحدد غير متاح" });
      }
      const relType = validTypes.has(type) ? type : 'cp';
      const cleanNote = typeof note === 'string' ? note.trim().slice(0, 100) : '';

      if (!fromIdNum || !toIdNum || fromIdNum === toIdNum) {
        return res.status(400).json({ error: "يرجى اختيار صديق صالح لإرسال الدعوة" });
      }

      const fromEntry = registeredUsersStore.find((u: any) => u && u.user && Number(u.user.id) === fromIdNum);
      const toEntry = registeredUsersStore.find((u: any) => u && u.user && Number(u.user.id) === toIdNum);
      if (!fromEntry || !toEntry) {
        return res.status(404).json({ error: "لم يتم العثور على هذا الحساب" });
      }

      // Enforce Mutual Friends only (both users must follow each other)
      const fromFollowing = Array.isArray(fromEntry.user?.followingIds)
        ? fromEntry.user.followingIds.map(Number)
        : [];
      const fromFollowers = Array.isArray(fromEntry.user?.followerIds)
        ? fromEntry.user.followerIds.map(Number)
        : [];
      const toFollowing = Array.isArray(toEntry.user?.followingIds)
        ? toEntry.user.followingIds.map(Number)
        : [];
      const toFollowers = Array.isArray(toEntry.user?.followerIds)
        ? toEntry.user.followerIds.map(Number)
        : [];

      const fromFollowsTo = fromFollowing.includes(toIdNum) || toFollowers.includes(fromIdNum);
      const toFollowsFrom = toFollowing.includes(fromIdNum) || fromFollowers.includes(toIdNum);
      if (!fromFollowsTo || !toFollowsFrom) {
        return res.status(400).json({
          error: "لا يمكن إرسال الدعوة إلا عند وجود متابعة متبادلة بينكما",
        });
      }

      const alreadyBonded = relationshipsStore.some(
        (r: any) =>
          (Number(r.userA?.userId) === fromIdNum && Number(r.userB?.userId) === toIdNum) ||
          (Number(r.userA?.userId) === toIdNum && Number(r.userB?.userId) === fromIdNum)
      );
      if (alreadyBonded) {
        return res.status(400).json({ error: "تجمعكما علاقة نشطة بالفعل" });
      }

      if (relType === 'cp') {
        const senderHasCp = relationshipsStore.some(
          (r: any) =>
            r.type === 'cp' &&
            (Number(r.userA?.userId) === fromIdNum || Number(r.userB?.userId) === fromIdNum)
        );
        if (senderHasCp) {
          return res.status(400).json({ error: "لديك علاقة CP نشطة بالفعل، قم بإنهائها أولاً قبل طلب ارتباط جديد" });
        }
        const targetHasCp = relationshipsStore.some(
          (r: any) =>
            r.type === 'cp' &&
            (Number(r.userA?.userId) === toIdNum || Number(r.userB?.userId) === toIdNum)
        );
        if (targetHasCp) {
          return res.status(400).json({ error: "هذا العضو مرتبط بعلاقة CP حالياً" });
        }
      }

      const duplicatePending = relationshipRequestsStore.some(
        (r: any) =>
          r.status === 'pending' &&
          ((Number(r.fromUser?.userId) === fromIdNum && Number(r.toUser?.userId) === toIdNum) ||
            (Number(r.fromUser?.userId) === toIdNum && Number(r.toUser?.userId) === fromIdNum))
      );
      if (duplicatePending) {
        return res.status(400).json({ error: "يوجد طلب علاقة معلق بينكما بالفعل" });
      }

      const now = Date.now();
      const newReq = normalizeRelationshipRequestRecord({
        id: `relreq_${now}_${Math.random().toString(36).slice(2, 7)}`,
        type: relType,
        fromUser: buildRelationshipUserSnapshot(fromEntry.user),
        toUser: buildRelationshipUserSnapshot(toEntry.user),
        note: cleanNote,
        status: 'pending',
        createdAt: now,
        updatedAt: now,
      });

      relationshipRequestsStore.unshift(newReq);
      if (relationshipRequestsStore.length > 300) {
        relationshipRequestsStore = relationshipRequestsStore.slice(0, 300);
      }

      // Deliver invitation as an interactive Envelope message in Private Chat (الخاص)
      const ringMeta = getRelationshipRingMetaServer(relType, ringName, ringSvgaUrl);
      const chatId = Math.min(fromIdNum, toIdNum) + '_' + Math.max(fromIdNum, toIdNum);
      const senderSummary = buildDmUserSummaryServer(fromEntry.user, fromIdNum);
      const receiverSummary = buildDmUserSummaryServer(toEntry.user, toIdNum);
      if (!privateMessagesStore[chatId]) {
        privateMessagesStore[chatId] = {
          chatId,
          participants: [fromIdNum, toIdNum],
          users: {
            [String(fromIdNum)]: senderSummary,
            [String(toIdNum)]: receiverSummary,
          },
          messages: [],
        };
      } else {
        if (!privateMessagesStore[chatId].users) privateMessagesStore[chatId].users = {};
        privateMessagesStore[chatId].users[String(fromIdNum)] = senderSummary;
        privateMessagesStore[chatId].users[String(toIdNum)] = receiverSummary;
        if (!Array.isArray(privateMessagesStore[chatId].messages)) {
          privateMessagesStore[chatId].messages = [];
        }
      }

      const inviteMessage = {
        id: `pm-rel-${now}-${Math.random().toString(36).slice(2, 7)}`,
        senderId: fromIdNum,
        senderName: senderSummary.name,
        text: `💌 ظرف دعوة ${ringMeta.ringName} من ${senderSummary.name}`,
        timestamp: now,
        relationshipInvite: {
          requestId: newReq.id,
          type: relType,
          ringName: ringMeta.ringName,
          ringSvgaUrl: ringMeta.ringSvgaUrl,
          envelopeSvgaUrl: ringMeta.envelopeSvgaUrl,
          fromUser: newReq.fromUser,
          toUser: newReq.toUser,
          note: newReq.note || '',
          status: 'pending' as const,
        },
      };

      privateMessagesStore[chatId].messages.push(inviteMessage);
      if (privateMessagesStore[chatId].messages.length > 100) {
        privateMessagesStore[chatId].messages = privateMessagesStore[chatId].messages.slice(-100);
      }
      privateMessagesStore[chatId].lastMessage = {
        text: inviteMessage.text,
        senderId: fromIdNum,
        timestamp: now,
      };
      privateMessagesStore[chatId].updatedAt = now;

      saveLocalBackup();
      broadcastRelationshipsUpdated();

      // Push real-time Private Chat envelope message to both recipient and sender sockets
      const pmPayload = JSON.stringify({
        type: 'private-message-received',
        chatId,
        fromUserId: fromIdNum,
        toUserId: toIdNum,
        message: inviteMessage,
        senderUser: senderSummary,
        otherUser: receiverSummary,
      });
      for (const [peerWs, peer] of activePeers.entries()) {
        const pid = String(peer.userId);
        if ((pid === String(toIdNum) || pid === String(fromIdNum)) && peerWs.readyState === WebSocket.OPEN) {
          peerWs.send(pmPayload);
        }
      }

      res.json({
        status: "ok",
        request: newReq,
        inviteMessage,
        chatId,
        otherUser: receiverSummary,
        relationships: relationshipsStore,
        relationshipRequests: relationshipRequestsStore.filter((r: any) => r.status === 'pending'),
      });
    } catch (err) {
      console.error("[Relationship Request Error]", err);
      res.status(500).json({ error: "تعذر إرسال طلب العلاقة الآن" });
    }
  });

  app.post("/api/relationships/respond", (req, res) => {
    try {
      const { requestId, userId, action } = req.body || {};
      const uidNum = Number(userId);
      const reqItem = relationshipRequestsStore.find((r: any) => r.id === String(requestId));
      if (!reqItem) {
        return res.status(404).json({ error: "لم يتم العثور على طلب العلاقة" });
      }
      if (reqItem.status !== 'pending') {
        return res.status(400).json({ error: "تمت معالجة هذا الطلب مسبقاً" });
      }

      const fromIdNum = Number(reqItem.fromUser?.userId || 0);
      const toIdNum = Number(reqItem.toUser?.userId || 0);
      const now = Date.now();

      if (action === 'cancel') {
        if (uidNum !== fromIdNum) {
          return res.status(403).json({ error: "غير مصرح بإلغاء هذا الطلب" });
        }
        reqItem.status = 'cancelled';
        reqItem.updatedAt = now;
        syncPrivateEnvelopeStatusServer(fromIdNum, toIdNum, reqItem.id, 'cancelled');
        saveLocalBackup();
        broadcastRelationshipsUpdated();
        return res.json({
          status: "ok",
          inviteStatusUpdate: { requestId: reqItem.id, status: 'cancelled', otherUserId: toIdNum },
          relationships: relationshipsStore,
          relationshipRequests: relationshipRequestsStore.filter((r: any) => r.status === 'pending'),
        });
      }

      if (uidNum !== toIdNum) {
        return res.status(403).json({ error: "فقط الطرف المستلم يمكنه قبول أو رفض الطلب" });
      }

      if (action === 'reject') {
        reqItem.status = 'rejected';
        reqItem.updatedAt = now;
        syncPrivateEnvelopeStatusServer(fromIdNum, toIdNum, reqItem.id, 'rejected');
        saveLocalBackup();
        broadcastRelationshipsUpdated();
        return res.json({
          status: "ok",
          inviteStatusUpdate: { requestId: reqItem.id, status: 'rejected', otherUserId: fromIdNum },
          relationships: relationshipsStore,
          relationshipRequests: relationshipRequestsStore.filter((r: any) => r.status === 'pending'),
        });
      }

      if (action === 'accept') {
        if (reqItem.type === 'cp') {
          const anyoneHasCp = relationshipsStore.some(
            (r: any) =>
              r.type === 'cp' &&
              (Number(r.userA?.userId) === fromIdNum ||
                Number(r.userB?.userId) === fromIdNum ||
                Number(r.userA?.userId) === toIdNum ||
                Number(r.userB?.userId) === toIdNum)
          );
          if (anyoneHasCp) {
            return res.status(400).json({ error: "أحد الطرفين مرتبط بعلاقة CP نشطة حالياً" });
          }
        }

        const fromEntry = registeredUsersStore.find((u: any) => u && u.user && Number(u.user.id) === fromIdNum);
        const toEntry = registeredUsersStore.find((u: any) => u && u.user && Number(u.user.id) === toIdNum);

        reqItem.status = 'accepted';
        reqItem.updatedAt = now;

        const newRel = normalizeRelationshipRecord({
          id: `rel_${now}_${Math.random().toString(36).slice(2, 7)}`,
          type: reqItem.type,
          userA: fromEntry?.user ? buildRelationshipUserSnapshot(fromEntry.user) : reqItem.fromUser,
          userB: toEntry?.user ? buildRelationshipUserSnapshot(toEntry.user) : reqItem.toUser,
          affinityPoints: 100,
          lastGreetByUserId: {},
          createdAt: now,
          updatedAt: now,
        });

        if (newRel) {
          relationshipsStore.unshift(newRel);
        }
        syncPrivateEnvelopeStatusServer(fromIdNum, toIdNum, reqItem.id, 'accepted');
        saveLocalBackup();
        broadcastRelationshipsUpdated();
        return res.json({
          status: "ok",
          relationship: newRel,
          inviteStatusUpdate: { requestId: reqItem.id, status: 'accepted', otherUserId: fromIdNum },
          relationships: relationshipsStore,
          relationshipRequests: relationshipRequestsStore.filter((r: any) => r.status === 'pending'),
        });
      }

      res.status(400).json({ error: "إجراء غير صالح" });
    } catch (err) {
      console.error("[Relationship Respond Error]", err);
      res.status(500).json({ error: "تعذر تنفيذ الإجراء" });
    }
  });

  app.post("/api/relationships/greet", (req, res) => {
    try {
      const { relationshipId, userId } = req.body || {};
      const uidStr = String(userId || '').trim();
      const uidNum = Number(uidStr);
      const rel = relationshipsStore.find((r: any) => r.id === String(relationshipId));
      if (!rel) {
        return res.status(404).json({ error: "لم يتم العثور على العلاقة" });
      }
      if (Number(rel.userA?.userId) !== uidNum && Number(rel.userB?.userId) !== uidNum) {
        return res.status(403).json({ error: "غير مصرح بتحديث هذه العلاقة" });
      }

      const todayKey = getServerDateKey();
      if (!rel.lastGreetByUserId || typeof rel.lastGreetByUserId !== 'object') {
        rel.lastGreetByUserId = {};
      }
      if (rel.lastGreetByUserId[uidStr] === todayKey) {
        return res.status(400).json({ error: "لقد سجّلت تحية المودة اليومية بالفعل اليوم" });
      }

      rel.lastGreetByUserId[uidStr] = todayKey;
      rel.affinityPoints = Math.max(0, Math.floor(Number(rel.affinityPoints) || 0)) + 100;
      addRelationshipPeriodPoints(rel, 100);
      rel.updatedAt = Date.now();
      saveLocalBackup();
      broadcastRelationshipsUpdated();

      res.json({
        status: "ok",
        relationship: rel,
        relationships: relationshipsStore,
      });
    } catch (err) {
      console.error("[Relationship Greet Error]", err);
      res.status(500).json({ error: "تعذر تسجيل تحية المودة" });
    }
  });

  app.post("/api/relationships/dissolve", (req, res) => {
    try {
      const { relationshipId, userId } = req.body || {};
      const uidNum = Number(userId);
      const idx = relationshipsStore.findIndex((r: any) => r.id === String(relationshipId));
      if (idx === -1) {
        return res.status(404).json({ error: "لم يتم العثور على العلاقة" });
      }
      const rel = relationshipsStore[idx];
      if (Number(rel.userA?.userId) !== uidNum && Number(rel.userB?.userId) !== uidNum) {
        return res.status(403).json({ error: "غير مصرح بإنهاء هذه العلاقة" });
      }

      relationshipsStore.splice(idx, 1);
      saveLocalBackup();
      broadcastRelationshipsUpdated();

      res.json({
        status: "ok",
        relationships: relationshipsStore,
        relationshipRequests: relationshipRequestsStore.filter((r: any) => r.status === 'pending'),
      });
    } catch (err) {
      console.error("[Relationship Dissolve Error]", err);
      res.status(500).json({ error: "تعذر إنهاء العلاقة الآن" });
    }
  });

  // Curated Room Welcome & Conversation Topics (Zero external API key required)
  app.post("/api/ai/room-topic", async (req, res) => {
    try {
      const { roomName } = req.body || {};
      const cleanName = String(roomName || "غرفتنا الملكية").trim() || "غرفتنا الملكية";
      const topics = [
        `أهلاً وسهلاً بالجميع في ${cleanName}! شاركونا أجمل مواقفكم اليوم ومواضيع السهرة الراقية.`,
        `نورتوا ${cleanName}! ما هو أجمل خبر سمعتموه هذا الأسبوع؟ المايك مفتوح للجميع.`,
        `حياكم الله في ${cleanName}! فقرة تعارف ومسابقات خفيفة بانتظاركم الآن.`,
        `مساء الورد في ${cleanName}! اكتبوا لنا أو شاركوا على المايك بأقرب أغنية أو بيت شعر لقلوبكم.`
      ];
      const topic = topics[Math.floor(Math.random() * topics.length)];
      res.json({ topic });
    } catch (err) {
      console.error("[Room Topic Error]", err);
      res.status(500).json({ error: "تعذر توليد موضوع الغرفة" });
    }
  });

  // --- WebRTC ICE / TURN Config Endpoint (Env-driven) ---
  app.get("/api/rtc/ice-servers", (_req, res) => {
    const iceServers: any[] = [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      { urls: "stun:stun2.l.google.com:19302" },
      { urls: "stun:stun.services.mozilla.com" }
    ];
    const turnUrlsRaw = String(process.env.TURN_URLS || "").trim();
    const turnUser = String(process.env.TURN_USERNAME || "").trim();
    const turnCred = String(process.env.TURN_CREDENTIAL || "").trim();
    let turnConfigured = false;
    if (turnUrlsRaw) {
      const urls = turnUrlsRaw.split(",").map((s) => s.trim()).filter(Boolean);
      if (urls.length > 0) {
        turnConfigured = true;
        iceServers.push({
          urls,
          ...(turnUser ? { username: turnUser } : {}),
          ...(turnCred ? { credential: turnCred } : {}),
        });
      }
    }
    res.json({
      iceServers,
      turnConfigured,
      mode: turnConfigured ? "stun+turn" : "stun-only",
    });
  });

  // --- User Block / Unblock API ---
  app.post("/api/users/block", (req, res) => {
    const verifiedCaller = getVerifiedCaller(req);
    const actorId = Number(verifiedCaller?.id || 0);
    if (!actorId) {
      return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    }
    const targetId = Number(req.body?.targetUserId);
    const action = req.body?.action as "block" | "unblock" | "toggle" | undefined;
    if (!actorId || !targetId || actorId === targetId) {
      return res.status(400).json({ error: "معرّفات غير صالحة" });
    }
    const idx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === actorId);
    if (idx === -1) return res.status(404).json({ error: "الحساب غير موجود" });
    const entry = registeredUsersStore[idx];
    const prev: number[] = Array.isArray(entry.user.blockedUserIds) ? entry.user.blockedUserIds.map(Number) : [];
    const currentlyBlocked = prev.includes(targetId);
    const shouldBlock = action === "block" ? true : action === "unblock" ? false : !currentlyBlocked;
    const next = shouldBlock
      ? Array.from(new Set([...prev, targetId]))
      : prev.filter((id) => id !== targetId);
    const now = Date.now();
    entry.user.blockedUserIds = next;
    entry.user.updatedAt = now;
    entry.updatedAt = now;
    registeredUsersStore[idx] = normalizeUserEntry(entry);
    saveLocalBackup();
    res.json({ status: "ok", blocked: shouldBlock, blockedUserIds: next, user: registeredUsersStore[idx].user });
  });

  // --- VIP 5+ Invisible Mode Toggle ---
  app.post("/api/users/invisible-mode", (req, res) => {
    const verifiedCaller = getVerifiedCaller(req);
    const actorId = Number(verifiedCaller?.id || 0);
    if (!actorId) {
      return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    }
    const enabled = Boolean(req.body?.enabled);
    const idx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === actorId);
    if (idx === -1) return res.status(404).json({ error: "الحساب غير موجود" });
    const entry = registeredUsersStore[idx];
    const vipLvl = getEffectiveVipLevelServer(entry.user);
    if (enabled && vipLvl < 5) {
      return res.status(403).json({ error: "ميزة الدخول والزيارة الخفية متاحة لرتب VIP 5 فما فوق" });
    }
    const now = Date.now();
    entry.user.isInvisibleMode = enabled;
    entry.user.updatedAt = now;
    entry.updatedAt = now;
    registeredUsersStore[idx] = normalizeUserEntry(entry);
    saveLocalBackup();
    res.json({ status: "ok", isInvisibleMode: enabled, user: registeredUsersStore[idx].user });
  });

  // --- Referral / Invite Code Claim API ---
  app.post("/api/referral/claim", (req, res) => {
    const verifiedCaller = getVerifiedCaller(req);
    const claimerId = Number(verifiedCaller?.id || 0);
    if (!claimerId) {
      return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    }
    const rawCode = String(req.body?.code || "").trim().toUpperCase();
    if (!claimerId || !rawCode) {
      return res.status(400).json({ error: "أدخل كود الدعوة بشكل صحيح" });
    }
    const claimerIdx = registeredUsersStore.findIndex((u: any) => u?.user && Number(u.user.id) === claimerId);
    if (claimerIdx === -1) return res.status(404).json({ error: "حسابك غير موجود" });
    const claimerEntry = registeredUsersStore[claimerIdx];
    if (claimerEntry.user.referredByUserId) {
      return res.status(400).json({ error: "تم استلام مكافأة كود الدعوة مسبقاً لهذا الحساب" });
    }
    const parsedNumeric = rawCode.startsWith("LION-") ? Number(rawCode.replace("LION-", "")) : Number(rawCode);
    const referrerIdx = registeredUsersStore.findIndex((u: any) => {
      if (!u?.user) return false;
      const code = String(u.user.referralCode || `LION-${u.user.id}`).toUpperCase();
      return code === rawCode || (Number.isFinite(parsedNumeric) && Number(u.user.id) === parsedNumeric);
    });
    if (referrerIdx === -1) {
      return res.status(404).json({ error: "كود الدعوة غير صحيح أو غير موجود" });
    }
    const referrerEntry = registeredUsersStore[referrerIdx];
    if (Number(referrerEntry.user.id) === claimerId) {
      return res.status(400).json({ error: "لا يمكنك استخدام كود الدعوة الخاص بك" });
    }
    const CLAIMER_BONUS = 5000;
    const REFERRER_BONUS = 10000;
    const refTx = economyDb.applyAtomicBatch([
      {
        userId: Number(claimerEntry.user.id),
        currency: 'coins',
        delta: CLAIMER_BONUS,
        reason: 'referral_claimer_bonus',
        refType: 'referral',
        refId: String(referrerEntry.user.id),
        actorUserId: claimerId,
        idempotencyKey: `ref_claimer:${claimerId}`,
        seedCoins: getUserSeedCoins(claimerEntry.user),
        seedDiamonds: getUserSeedDiamonds(claimerEntry.user),
      },
      {
        userId: Number(referrerEntry.user.id),
        currency: 'coins',
        delta: REFERRER_BONUS,
        reason: 'referral_referrer_bonus',
        refType: 'referral',
        refId: String(claimerEntry.user.id),
        actorUserId: claimerId,
        idempotencyKey: `ref_referrer:${referrerEntry.user.id}:${claimerId}`,
        seedCoins: getUserSeedCoins(referrerEntry.user),
        seedDiamonds: getUserSeedDiamonds(referrerEntry.user),
      },
    ]);
    const cw = refTx.wallets.get(Number(claimerEntry.user.id))!;
    const rw = refTx.wallets.get(Number(referrerEntry.user.id))!;
    const now = cw.updatedAt;
    syncWalletToUserEntry(claimerEntry, cw);
    claimerEntry.user.referredByUserId = Number(referrerEntry.user.id);
    registeredUsersStore[claimerIdx] = normalizeUserEntry(claimerEntry);

    syncWalletToUserEntry(referrerEntry, rw);
    referrerEntry.user.referralCount = (Number(referrerEntry.user.referralCount) || 0) + 1;
    registeredUsersStore[referrerIdx] = normalizeUserEntry(referrerEntry);

    pushNotification(referrerEntry.user.id, {
      kind: 'referral',
      title: 'مكافأة دعوة صديق 🎉',
      body: `انضم ${claimerEntry.user.name} عبر كود دعوتك وحصلت على +${REFERRER_BONUS.toLocaleString()} كوينز!`,
      actorId: claimerId,
      actorName: claimerEntry.user.name,
      actorAvatar: claimerEntry.user.avatar,
    });

    broadcastGlobalWs({
      type: "user-recharged",
      userId: referrerEntry.user.id,
      balance: rw.coins,
      updatedAt: now,
      user: registeredUsersStore[referrerIdx].user,
    });
    saveLocalBackup();
    res.json({
      status: "ok",
      bonusCoins: CLAIMER_BONUS,
      referrerName: referrerEntry.user.name,
      user: registeredUsersStore[claimerIdx].user,
    });
  });

  // --- Safety Reports API ---
  app.get("/api/reports", (req, res) => {
    const isOwner = verifyOwnerCaller(req);
    const canView = isOwner || verifyCallerPermission(req, "canBanUsers") || verifyCallerPermission(req, "canManageRooms");
    if (!canView) {
      return res.status(403).json({ error: "صلاحية الإدارة مطلوبة لعرض البلاغات" });
    }
    res.json({ reports: reportsStore });
  });

  app.post("/api/reports", (req, res) => {
    const { reporterId, reporterName, targetType, targetId, targetName, reason, details } = req.body || {};
    const repId = Number(reporterId);
    if (!repId || !targetType || !targetId || !reason) {
      return res.status(400).json({ error: "بيانات البلاغ غير مكتملة" });
    }
    const report = {
      id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      reporterId: repId,
      reporterName: String(reporterName || `عضو #${repId}`).slice(0, 60),
      targetType: targetType === "room" ? "room" : targetType === "message" ? "message" : "user",
      targetId: targetType === "room" || targetType === "user" ? Number(targetId) || String(targetId) : String(targetId),
      targetName: String(targetName || `#${targetId}`).slice(0, 80),
      reason: String(reason).slice(0, 120),
      details: typeof details === "string" ? details.trim().slice(0, 500) : "",
      status: "pending",
      createdAt: Date.now(),
    };
    reportsStore.unshift(report);
    if (reportsStore.length > 250) reportsStore = reportsStore.slice(0, 250);
    pushNotification(OWNER_USER_ID, {
      kind: 'report',
      title: 'بلاغ جديد للمراجعة 🛡️',
      body: `أبلغ ${report.reporterName} عن (${report.targetName}) بسبب: ${report.reason}`,
      actorId: repId,
      actorName: report.reporterName,
    });
    saveLocalBackup();
    res.json({ status: "ok", report });
  });

  app.post("/api/reports/:reportId/resolve", (req, res) => {
    const isOwner = verifyOwnerCaller(req);
    const canAct = isOwner || verifyCallerPermission(req, "canBanUsers") || verifyCallerPermission(req, "canManageRooms");
    if (!canAct) {
      return res.status(403).json({ error: "صلاحية الإدارة مطلوبة" });
    }
    const reportId = String(req.params.reportId || "");
    const status = req.body?.status === "dismissed" ? "dismissed" : "resolved";
    const resolutionNote = typeof req.body?.resolutionNote === "string" ? req.body.resolutionNote.slice(0, 200) : "";
    const actorId = Number(getVerifiedCaller(req)?.id || 0);
    const idx = reportsStore.findIndex((r: any) => String(r.id) === reportId);
    if (idx === -1) return res.status(404).json({ error: "البلاغ غير موجود" });
    reportsStore[idx] = {
      ...reportsStore[idx],
      status,
      resolvedAt: Date.now(),
      resolvedBy: actorId,
      resolutionNote,
    };
    saveLocalBackup();
    res.json({ status: "ok", report: reportsStore[idx], reports: reportsStore });
  });

  // --- Room Permanent Blacklist & Chat Mute APIs ---
  app.post("/api/rooms/:roomId/ban", (req, res) => {
    const roomId = Number(req.params.roomId);
    const { targetUserId, targetName, action } = req.body || {};
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
    const actorUserId = String(getVerifiedCaller(req)?.id || '').trim();
    if (!actorUserId || !isRoomModerator(roomMeta, actorUserId)) {
      return res.status(403).json({ error: "صلاحيات المالك أو المشرف مطلوبة" });
    }
    const tIdNum = Number(targetUserId);
    const tIdStr = String(tIdNum);
    if (!tIdNum || tIdNum === OWNER_USER_ID || (roomMeta && Number(roomMeta.ownerId) === tIdNum)) {
      return res.status(403).json({ error: "لا يمكن حظر المالك أو هذا الحساب" });
    }
    const detail = ensureRoomDetail(roomId, roomMeta);
    const prev: number[] = Array.isArray(detail.bannedUserIds) ? detail.bannedUserIds.map(Number) : [];
    const isCurrentlyBanned = prev.includes(tIdNum);
    const shouldBan = action === "ban" ? true : action === "unban" ? false : !isCurrentlyBanned;
    detail.bannedUserIds = shouldBan ? Array.from(new Set([...prev, tIdNum])) : prev.filter((id) => id !== tIdNum);
    if (roomMeta) roomMeta.bannedUserIds = detail.bannedUserIds;

    if (shouldBan) {
      clearPendingDisconnectTimer(String(roomId), tIdStr);
      clearUserRoomSession(tIdStr, roomId);
      removeHttpRoomPresence(String(roomId), tIdStr);
      vacateUserSeatsInRoom(roomId, tIdStr);
      const banSockets = getRoomPeerSockets(roomId);
      if (banSockets) {
        for (const peerWs of Array.from(banSockets)) {
          const peer = activePeers.get(peerWs);
          if (peer && String(peer.userId) === tIdStr) {
            if (peerWs.readyState === WebSocket.OPEN) {
              peerWs.send(JSON.stringify({
                type: "kicked-from-room",
                roomId: String(roomId),
                targetUserId: tIdStr,
                until: Date.now() + 365 * 24 * 60 * 60 * 1000,
                reason: "تم حظرك نهائياً من دخول هذه الغرفة"
              }));
            }
            peer.roomId = "";
            peer.isMicOn = false;
            peer.isSpeaking = false;
            removePeerFromRoomIndex(peerWs);
          }
        }
      }
      void cloudflareSfu.closeUserSessionsInRoom(roomId, tIdStr);
    }
    const sysMsg = {
      id: `sys-ban-${Date.now()}`,
      senderName: "إدارة الغرفة 🛡️",
      text: shouldBan
        ? `تم حظر [${targetName || `عضو #${tIdStr}`}] نهائياً من الغرفة.`
        : `تم رفع الحظر عن [${targetName || `عضو #${tIdStr}`}] في الغرفة.`,
      timestamp: Date.now()
    };
    detail.messages.unshift(sysMsg);
    detail.messages = detail.messages.slice(0, 50);
    (detail as any).updatedAt = Date.now();
    saveLocalBackup();
    if (shouldBan) broadcastRoomEvent(roomId, { type: "peer-left", userId: tIdStr });
    broadcastRoomEvent(roomId, { type: "chat-message", roomId: String(roomId), message: sysMsg });
    broadcastRoomEvent(roomId, { type: "room-details-updated", roomId: String(roomId), detail });
    res.json({ status: "ok", banned: shouldBan, detail });
  });

  app.post("/api/rooms/:roomId/chat-mute", (req, res) => {
    const roomId = Number(req.params.roomId);
    const { targetUserId, targetName, mute } = req.body || {};
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomId);
    const actorUserId = String(getVerifiedCaller(req)?.id || '').trim();
    if (!actorUserId || !isRoomModerator(roomMeta, actorUserId)) {
      return res.status(403).json({ error: "صلاحيات المالك أو المشرف مطلوبة" });
    }
    const tIdNum = Number(targetUserId);
    if (!tIdNum || tIdNum === OWNER_USER_ID || (roomMeta && Number(roomMeta.ownerId) === tIdNum)) {
      return res.status(403).json({ error: "لا يمكن كتم كتابة المالك" });
    }
    const detail = ensureRoomDetail(roomId, roomMeta);
    const prev: number[] = Array.isArray(detail.chatMutedUserIds) ? detail.chatMutedUserIds.map(Number) : [];
    const shouldMute = typeof mute === "boolean" ? mute : !prev.includes(tIdNum);
    detail.chatMutedUserIds = shouldMute ? Array.from(new Set([...prev, tIdNum])) : prev.filter((id) => id !== tIdNum);
    if (roomMeta) roomMeta.chatMutedUserIds = detail.chatMutedUserIds;
    const sysMsg = {
      id: `sys-cmute-${Date.now()}`,
      senderName: "إدارة الغرفة 🛡️",
      text: shouldMute
        ? `تم كتم دردشة [${targetName || `عضو #${tIdNum}`}] مع إمكانية الاستماع.`
        : `تم فتح الدردشة لـ [${targetName || `عضو #${tIdNum}`}].`,
      timestamp: Date.now()
    };
    detail.messages.unshift(sysMsg);
    detail.messages = detail.messages.slice(0, 50);
    (detail as any).updatedAt = Date.now();
    saveLocalBackup();
    broadcastRoomEvent(roomId, { type: "chat-message", roomId: String(roomId), message: sysMsg });
    broadcastRoomEvent(roomId, { type: "room-details-updated", roomId: String(roomId), detail });
    res.json({ status: "ok", chatMuted: shouldMute, detail });
  });

  // --- Public Social Moments Feed API ("اللحظات") ---
  app.get("/api/moments", (req, res) => {
    const viewerId = Number(req.query.viewerId || 0);
    const viewerUser = viewerId > 0 ? findRegisteredUserById(viewerId) : null;
    const blocked = new Set(Array.isArray(viewerUser?.blockedUserIds) ? viewerUser.blockedUserIds.map(Number) : []);
    const visible = momentsStore.filter((m: any) => !blocked.has(Number(m.authorId)));
    res.json({ moments: visible });
  });

  app.post("/api/moments", (req, res) => {
    const { authorId, text, imageUrl, roomId, roomName } = req.body || {};
    const aId = Number(authorId);
    const cleanText = typeof text === "string" ? text.trim().slice(0, 600) : "";
    const validImg = typeof imageUrl === "string" && imageUrl.startsWith("data:image/") && imageUrl.length <= 2_500_000
      ? imageUrl
      : undefined;
    if (!aId || (!cleanText && !validImg)) {
      return res.status(400).json({ error: "اكتب منشوراً أو أرفق صورة قبل النشر" });
    }
    const authorUser = findRegisteredUserById(aId);
    const post = {
      id: `mom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      authorId: aId,
      authorName: authorUser?.name || `عضو #${aId}`,
      authorAvatar: authorUser?.avatar || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150",
      authorVipLevel: getEffectiveVipLevelServer(authorUser),
      authorLevel: authorUser?.wealthLevel || authorUser?.level || 1,
      authorCountry: authorUser?.country || "",
      text: cleanText,
      ...(validImg ? { imageUrl: validImg } : {}),
      ...(Number(roomId) > 0 ? { roomId: Number(roomId), roomName: String(roomName || "") } : {}),
      likes: [],
      comments: [],
      createdAt: Date.now(),
    };
    momentsStore.unshift(post);
    if (momentsStore.length > 200) momentsStore = momentsStore.slice(0, 200);
    saveLocalBackup();
    void upsertMomentToCloudSql(post);
    broadcastGlobalWs({ type: "moments-updated", moment: post });
    res.json({ status: "ok", moment: post, moments: momentsStore });
  });

  app.post("/api/moments/:id/like", (req, res) => {
    const id = String(req.params.id || "");
    const userId = Number(req.body?.userId);
    if (!userId) return res.status(400).json({ error: "المستخدم غير معروف" });
    const post = momentsStore.find((m: any) => String(m.id) === id);
    if (!post) return res.status(404).json({ error: "المنشور غير موجود" });
    if (!Array.isArray(post.likes)) post.likes = [];
    const liked = post.likes.includes(userId);
    post.likes = liked ? post.likes.filter((x: number) => x !== userId) : [...post.likes, userId];
    if (!liked && Number(post.authorId) !== userId) {
      const liker = findRegisteredUserById(userId);
      pushNotification(post.authorId, {
        kind: 'moment',
        title: 'إعجاب بلحظتك ❤️',
        body: `أعجب ${liker?.name || `عضو #${userId}`} بمنشورك`,
        actorId: userId,
        actorName: liker?.name,
        actorAvatar: liker?.avatar,
      });
    }
    saveLocalBackup();
    void upsertMomentToCloudSql(post);
    broadcastGlobalWs({ type: "moments-updated", moment: post });
    res.json({ status: "ok", moment: post });
  });

  app.post("/api/moments/:id/comment", (req, res) => {
    const id = String(req.params.id || "");
    const userId = Number(req.body?.userId);
    const cleanText = typeof req.body?.text === "string" ? req.body.text.trim().slice(0, 300) : "";
    if (!userId || !cleanText) return res.status(400).json({ error: "اكتب تعليقاً أولاً" });
    const post = momentsStore.find((m: any) => String(m.id) === id);
    if (!post) return res.status(404).json({ error: "المنشور غير موجود" });
    const u = findRegisteredUserById(userId);
    const comment = {
      id: `mc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      userId,
      userName: u?.name || `عضو #${userId}`,
      userAvatar: u?.avatar || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150",
      text: cleanText,
      ts: Date.now(),
    };
    if (!Array.isArray(post.comments)) post.comments = [];
    post.comments.push(comment);
    if (post.comments.length > 60) post.comments = post.comments.slice(-60);
    if (Number(post.authorId) !== userId) {
      pushNotification(post.authorId, {
        kind: 'moment',
        title: 'تعليق جديد على لحظتك 💬',
        body: `${comment.userName}: ${cleanText}`,
        actorId: userId,
        actorName: comment.userName,
        actorAvatar: comment.userAvatar,
      });
    }
    saveLocalBackup();
    void upsertMomentToCloudSql(post);
    broadcastGlobalWs({ type: "moments-updated", moment: post });
    res.json({ status: "ok", moment: post });
  });

  app.post("/api/moments/:id/delete", (req, res) => {
    const id = String(req.params.id || "");
    const actorId = Number(getVerifiedCaller(req)?.id || 0);
    if (!actorId) {
      return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    }
    const post = momentsStore.find((m: any) => String(m.id) === id);
    if (!post) return res.status(404).json({ error: "المنشور غير موجود" });
    const isOwner = verifyOwnerCaller(req);
    if (Number(post.authorId) !== actorId && !isOwner) {
      return res.status(403).json({ error: "غير مصرح بحذف هذا المنشور" });
    }
    momentsStore = momentsStore.filter((m: any) => String(m.id) !== id);
    saveLocalBackup();
    void deleteMomentFromCloudSql(id);
    broadcastGlobalWs({ type: "moments-deleted", momentId: id });
    res.json({ status: "ok" });
  });

  // --- Notifications API ---
  app.get("/api/notifications", (req, res) => {
    const uid = Number(req.query.userId);
    if (!uid) return res.json({ notifications: [] });
    res.json({ notifications: notificationsStore[String(uid)] || [] });
  });

  app.post("/api/notifications/read", (req, res) => {
    const uid = Number(req.body?.userId);
    const notifId = req.body?.notificationId ? String(req.body.notificationId) : null;
    if (!uid) return res.status(400).json({ error: "Missing userId" });
    const list = notificationsStore[String(uid)] || [];
    for (const n of list) {
      if (!notifId || String(n.id) === notifId) n.isRead = true;
    }
    scheduleLocalBackup(900);
    res.json({ status: "ok", notifications: list });
  });

  // --- Server-Authoritative In-Room Group Games ("ألعاب الغرفة التفاعلية") ---
  const QUIZ_BANK = [
    { id: "q1", prompt: "ما هي أكبر قارة في العالم من حيث المساحة؟", options: ["أفريقيا", "آسيا", "أوروبا", "أمريكا الشمالية"], correctIndex: 1 },
    { id: "q2", prompt: "كم عدد ألوان قوس قزح؟", options: ["5 ألوان", "6 ألوان", "7 ألوان", "8 ألوان"], correctIndex: 2 },
    { id: "q3", prompt: "ما هو أسرع حيوان بري في العالم؟", options: ["الأسد", "الفهد الصياد", "الغزال", "النمر"], correctIndex: 1 },
    { id: "q4", prompt: "ما هي عاصمة المملكة العربية السعودية؟", options: ["جدة", "الرياض", "مكة", "الدمام"], correctIndex: 1 },
    { id: "q5", prompt: "كم عدد الكواكب في المجموعة الشمسية؟", options: ["7 كواكب", "8 كواكب", "9 كواكب", "10 كواكب"], correctIndex: 1 },
    { id: "q6", prompt: "أي غاز يتنفسه الإنسان للبقاء على قيد الحياة؟", options: ["النيتروجين", "الهيدروجين", "الأكسجين", "الهيليوم"], correctIndex: 2 },
    { id: "q7", prompt: "ما اسم أطول نهر في قارة أفريقيا؟", options: ["نهر النيل", "نهر دجلة", "نهر الكونغو", "نهر الفرات"], correctIndex: 0 },
  ];
  const WHEEL_CHALLENGES = [
    "غنّي بيتين من أغنيتك المفضلة على المايك 🎤",
    "احكي أجمل موقف طريف صار معك هذا الأسبوع 😂",
    "أرسل وردة أو تحية لطيفة لأقرب شخص على المايك 🌹",
    "تحدي الصراحة: ما هي أكثر صفة تحبها بأصدقائك؟ 💎",
    "اقرأ هذه الجملة بسرعة 3 مرات: خيط حرير على حيط خليل ⚡",
    "قدّم نصيحة ذهبية لكل الموجودين في الروم 👑",
  ];
  const LUDO_ALLOWED_BETS = [0, 100, 500, 1000, 5000, 10000];
  const LUDO_SEAT_COLOR_HEX: Record<string, string> = {
    yellow: "#DFB43A",
    blue: "#3E7BFA",
    red: "#E54840",
    green: "#6AB953",
  };
  const LUDO_START_RING_INDEX: Record<string, number> = {
    blue: 0,
    red: 13,
    green: 26,
    yellow: 39,
  };
  const LUDO_SAFE_RING_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
  const LUDO_BOT_PROFILES = [
    { userId: 990001, name: "LADDY •", avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=180&auto=format&fit=crop&q=70" },
    { userId: 990002, name: "نور ✨", avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=180&auto=format&fit=crop&q=70" },
    { userId: 990003, name: "فيصل 👑", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=180&auto=format&fit=crop&q=70" },
    { userId: 990004, name: "سارة 💎", avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=180&auto=format&fit=crop&q=70" },
  ];
  const ludoRoomTimers = new Map<string, ReturnType<typeof setTimeout>>();

  const clearLudoRoomTimer = (roomKey: string) => {
    const existing = ludoRoomTimers.get(roomKey);
    if (existing) {
      clearTimeout(existing);
      ludoRoomTimers.delete(roomKey);
    }
  };

  const adjustUserCoins = (userId: number, delta: number, reason: string = 'group_game_adjust'): { ok: boolean; balance: number; error?: string } => {
    const safeDelta = Math.trunc(Number(delta) || 0);
    if (!safeDelta) return { ok: true, balance: 0 };
    const idx = registeredUsersStore.findIndex(
      (u: any) => u && u.user && String(u.user.id) === String(userId)
    );
    if (idx === -1) {
      return { ok: false, balance: 0, error: "تعذر العثور على الحساب" };
    }
    const entry = registeredUsersStore[idx];
    const uidNum = Number(entry.user.id);
    try {
      const tx = economyDb.applyAtomicBatch([{
        userId: uidNum,
        currency: 'coins',
        delta: safeDelta,
        reason,
        refType: 'group_game',
        refId: String(Date.now()),
        actorUserId: uidNum,
        seedCoins: getUserSeedCoins(entry.user),
        seedDiamonds: getUserSeedDiamonds(entry.user),
      }]);
      const wallet = tx.wallets.get(uidNum)!;
      const now = wallet.updatedAt;
      const nextBal = wallet.coins;
      syncWalletToUserEntry(entry, wallet);
      entry.updatedAt = now;
      entry.user.updatedAt = now;
      registeredUsersStore[idx] = { ...normalizeUserEntry(entry), updatedAt: now };
      scheduleLocalBackup(1200);

      broadcastGlobalWs({
        type: "user-recharged",
        userId: entry.user.id,
        balance: nextBal,
        diamonds: entry.user.diamonds || 0,
        wealthXp: entry.user.wealthXp || 0,
        wealthLevel: entry.user.wealthLevel || 1,
        charismaXp: entry.user.charismaXp || 0,
        charismaLevel: entry.user.charismaLevel || 1,
        updatedAt: now,
        user: registeredUsersStore[idx].user,
      });
      return { ok: true, balance: nextBal };
    } catch (err: any) {
      if (err?.code === 'INSUFFICIENT_BALANCE') {
        return { ok: false, balance: Number(err.balance ?? 0), error: "رصيد الكوينز غير كافٍ لهذا الرهان" };
      }
      console.error("[adjustUserCoins Error]:", err);
      return { ok: false, balance: getUserSeedCoins(entry.user), error: "تعذر تحديث الرصيد الآن" };
    }
  };

  const getLudoSeatOrder = (count: number): Array<"yellow" | "blue" | "red" | "green"> => {
    if (count <= 2) return ["yellow", "red"];
    if (count === 3) return ["yellow", "blue", "red"];
    return ["yellow", "blue", "red", "green"];
  };

  const syncLudoSeatColorsAndPieces = (game: any, resetPieces = false) => {
    const pieceCount = game.ludoConfig?.pieceCount === 4 ? 4 : 2;
    const seatOrder = getLudoSeatOrder(game.players.length);
    game.players = game.players.map((p: any, idx: number) => {
      const seatColor = seatOrder[idx % seatOrder.length];
      const existingPieces = Array.isArray(p.pieces) ? p.pieces : [];
      const pieces = resetPieces
        ? Array.from({ length: pieceCount }, () => -1)
        : Array.from({ length: pieceCount }, (_, i) =>
            typeof existingPieces[i] === "number" ? existingPieces[i] : -1
          );
      return {
        ...p,
        seatColor,
        color: LUDO_SEAT_COLOR_HEX[seatColor] || "#DFB43A",
        pieces,
        magicCharges:
          typeof p.magicCharges === "number"
            ? p.magicCharges
            : game.ludoConfig?.magicEnabled
            ? 2
            : 0,
        finishedCount: pieces.filter((v: number) => v === 56).length,
      };
    });
  };

  const getLudoMovablePieces = (player: any, dice: number, _mode?: "quick" | "classic"): number[] => {
    const pieces: number[] = Array.isArray(player?.pieces) ? player.pieces : [];
    const movable: number[] = [];
    for (let i = 0; i < pieces.length; i++) {
      const pos = pieces[i];
      if (pos === -1) {
        if (dice === 6) {
          movable.push(i);
        }
      } else if (pos >= 0 && pos < 56) {
        if (pos + dice <= 56) {
          movable.push(i);
        }
      }
    }
    return movable;
  };

  const refundLudoLobbyBets = (game: any) => {
    if (!game || game.kind !== "ludo" || game.status === "finished") return;
    const bet = Number(game.ludoConfig?.betCoins || 0);
    if (bet <= 0) return;
    for (const p of game.players || []) {
      if (!p.isBot && p.userId) {
        adjustUserCoins(Number(p.userId), bet);
      }
    }
    game.potCoins = 0;
  };

  const canAllHumansAffordLudoBet = (players: any[], amount: number): { ok: boolean; error?: string } => {
    if (amount <= 0) return { ok: true };
    for (const hp of players) {
      if (hp.isBot) continue;
      const entry = registeredUsersStore.find(
        (u: any) => u && u.user && String(u.user.id) === String(hp.userId)
      );
      if (!entry) {
        return { ok: false, error: `تعذر العثور على حساب ${hp.name || "أحد اللاعبين"}` };
      }
      const bal = typeof entry.user.gifts === "number" ? entry.user.gifts : Number(entry.user.coins || 0);
      if (bal < amount) {
        return { ok: false, error: `رصيد ${hp.name || "أحد اللاعبين"} لا يكفي للرهان (${amount} 💎)` };
      }
    }
    return { ok: true };
  };

  const startLudoMatchInternal = (game: any, now: number) => {
    const cfg = game.ludoConfig || {
      mode: "quick",
      pieceCount: 2,
      magicEnabled: false,
      betCoins: 0,
      autoMatchPlayers: true,
    };
    if (game.players.length < 2) {
      const usedIds = new Set(game.players.map((p: any) => Number(p.userId)));
      const bot = LUDO_BOT_PROFILES.find((b) => !usedIds.has(b.userId)) || LUDO_BOT_PROFILES[0];
      game.players.push({
        userId: bot.userId,
        name: bot.name,
        avatar: bot.avatar,
        score: 0,
        position: 0,
        color: LUDO_SEAT_COLOR_HEX.red,
        seatColor: "red",
        pieces: Array.from({ length: cfg.pieceCount }, () => -1),
        isBot: true,
        lastRoll: null,
        magicCharges: cfg.magicEnabled ? 2 : 0,
        finishedCount: 0,
      });
    }
    const bet = Number(cfg.betCoins || 0);
    if (bet > 0) {
      // Ensure bot matches also pay out fair 2x/Nx pot when humans stake coins
      game.potCoins = bet * game.players.length;
    }
    game.status = "playing";
    game.countdownEndsAt = null;
    game.winnerId = null;
    game.winnerName = null;
    game.forfeitedByName = null;
    game.forfeitedById = null;
    game.forfeitedByAvatar = null;
    game.turnIndex = 0;
    game.lastDice = null;
    game.turnPhase = "roll";
    game.movablePieces = [];
    game.consecutiveSixes = 0;
    game.turnStartedAt = now;
    game.lastEvent = null;
    game.recentEvents = [];
    game.lastActionText = "بدأت المباراة! دور اللاعب الأول 🎲";
    game.players = game.players.map((p: any) => ({
      ...p,
      score: 0,
      position: 0,
      autoPlay: false,
      lastRoll: null,
      magicCharges: cfg.magicEnabled ? 2 : 0,
      finishedCount: 0,
      pieces: Array.from({ length: cfg.pieceCount }, () => -1),
    }));
    syncLudoSeatColorsAndPieces(game, true);
    game.updatedAt = now;
    game.serverNow = now;
  };

  const executeLudoMoveInternal = (
    game: any,
    playerIdx: number,
    pieceIdx: number,
    now: number,
    isAuto = false
  ) => {
    const player = game.players[playerIdx];
    const dice = Number(game.lastDice || 0);
    const cfg = game.ludoConfig || { mode: "quick", pieceCount: 2 };
    if (!player || !dice) return false;

    const pieces: number[] = [...(player.pieces || [])];
    const curPos = pieces[pieceIdx];
    let newPos = curPos;
    if (curPos === -1) {
      if (dice !== 6) return false;
      newPos = 0;
    } else if (curPos >= 0 && curPos + dice <= 56) {
      newPos = curPos + dice;
    } else {
      return false;
    }

    pieces[pieceIdx] = newPos;
    player.pieces = pieces;
    player.finishedCount = pieces.filter((v) => v === 56).length;
    player.score = pieces.reduce((acc, v) => acc + (v >= 0 ? v + 1 : 0), 0);
    player.position = player.finishedCount;

    const capturedTokens: Array<{
      userId: number;
      seatColor: string;
      pieceIndex: number;
      fromStep: number;
    }> = [];

    if (newPos >= 0 && newPos <= 50) {
      const startRing = LUDO_START_RING_INDEX[player.seatColor || "yellow"] ?? 0;
      const globalRing = (startRing + newPos) % 52;
      if (!LUDO_SAFE_RING_INDICES.has(globalRing)) {
        for (let oi = 0; oi < game.players.length; oi++) {
          if (oi === playerIdx) continue;
          const opp = game.players[oi];
          const oppStart = LUDO_START_RING_INDEX[opp.seatColor || "red"] ?? 0;
          const oppPieces = [...(opp.pieces || [])];
          const matchingIndices: number[] = [];
          for (let opi = 0; opi < oppPieces.length; opi++) {
            const opPos = oppPieces[opi];
            if (opPos >= 0 && opPos <= 50) {
              const oppGlobal = (oppStart + opPos) % 52;
              if (oppGlobal === globalRing) {
                matchingIndices.push(opi);
              }
            }
          }
          // Real Ludo rule: 2+ stacked opponent pieces on a square form a safe pair/shield
          if (matchingIndices.length === 1) {
            const capIdx = matchingIndices[0];
            capturedTokens.push({
              userId: Number(opp.userId),
              seatColor: String(opp.seatColor || "red"),
              pieceIndex: capIdx,
              fromStep: oppPieces[capIdx],
            });
            oppPieces[capIdx] = -1;
            opp.pieces = oppPieces;
            opp.score = oppPieces.reduce((acc, v) => acc + (v >= 0 ? v + 1 : 0), 0);
          }
        }
      }
    }

    const reachedHome = newPos === 56;
    const nextSeq = (game.lastEvent?.seq || 0) + 1;
    const moveEv = {
      seq: nextSeq,
      type: isAuto ? "auto_move" : "move",
      playerId: Number(player.userId),
      seatColor: player.seatColor || "yellow",
      dice,
      pieceIndex: pieceIdx,
      fromStep: curPos,
      toStep: newPos,
      captured: capturedTokens,
      reachedHome,
      ts: now,
    };
    game.lastEvent = moveEv;
    game.recentEvents = [...(Array.isArray(game.recentEvents) ? game.recentEvents : []), moveEv].slice(-12);

    const totalNeeded = cfg.pieceCount === 4 ? 4 : 2;
    if (player.finishedCount >= totalNeeded) {
      game.status = "finished";
      game.winnerId = player.userId;
      game.winnerName = player.name;
      game.turnPhase = "roll";
      game.movablePieces = [];
      game.turnStartedAt = now;
      game.lastActionText = `🏆 فاز ${player.name} بالمباراة!`;
      const pot = Number(game.potCoins || 0);
      if (pot > 0 && !player.isBot) {
        adjustUserCoins(Number(player.userId), pot);
      }
      game.updatedAt = now;
      return true;
    }

    const bonusTurn = dice === 6 || capturedTokens.length > 0 || reachedHome;
    if (capturedTokens.length > 0) {
      game.lastActionText = `💥 ${player.name} أكل قطعة وحصل على رمية إضافية!`;
    } else if (reachedHome) {
      game.lastActionText = `🎯 قطعة ${player.name} وصلت إلى الهدف! رمية إضافية`;
    } else if (dice === 6) {
      game.lastActionText = `🎲 ${player.name} حصل على 6 وله رمية إضافية`;
    } else {
      game.lastActionText = `تحرك ${player.name} (${dice})`;
    }

    game.turnPhase = "roll";
    game.movablePieces = [];
    game.turnStartedAt = now;
    if (!bonusTurn) {
      game.turnIndex = (game.turnIndex + 1) % game.players.length;
      game.consecutiveSixes = 0;
    }
    game.updatedAt = now;
    return true;
  };

  const executeLudoRollInternal = (game: any, playerIdx: number, now: number, forcedDice?: number) => {
    const player = game.players[playerIdx];
    const cfg = game.ludoConfig || { mode: "quick", pieceCount: 2, magicEnabled: false };
    let dice = 1 + crypto.randomInt(6);
    if (
      typeof forcedDice === "number" &&
      Number.isInteger(forcedDice) &&
      forcedDice >= 1 &&
      forcedDice <= 6 &&
      cfg.magicEnabled &&
      (player.magicCharges || 0) > 0
    ) {
      dice = forcedDice;
      player.magicCharges = Math.max(0, (player.magicCharges || 0) - 1);
    }

    game.lastDice = dice;
    player.lastRoll = dice;
    const nextSeq = (game.lastEvent?.seq || 0) + 1;

    if (dice === 6) {
      game.consecutiveSixes = (game.consecutiveSixes || 0) + 1;
      if (game.consecutiveSixes >= 3) {
        game.consecutiveSixes = 0;
        game.turnPhase = "roll";
        game.movablePieces = [];
        game.turnIndex = (game.turnIndex + 1) % game.players.length;
        game.turnStartedAt = now;
        const sixEv = {
          seq: nextSeq,
          type: "three_sixes",
          playerId: Number(player.userId),
          seatColor: player.seatColor || "yellow",
          dice,
          ts: now,
        };
        game.lastEvent = sixEv;
        game.recentEvents = [...(Array.isArray(game.recentEvents) ? game.recentEvents : []), sixEv].slice(-12);
        game.lastActionText = `ثلاث ستات متتالية! انتقل الدور من ${player.name}`;
        game.updatedAt = now;
        return;
      }
    } else {
      game.consecutiveSixes = 0;
    }

    const movable = getLudoMovablePieces(player, dice, cfg.mode === "classic" ? "classic" : "quick");
    if (movable.length === 0) {
      game.turnPhase = "roll";
      game.movablePieces = [];
      game.turnIndex = (game.turnIndex + 1) % game.players.length;
      game.turnStartedAt = now;
      const noMoveEv = {
        seq: nextSeq,
        type: "no_move",
        playerId: Number(player.userId),
        seatColor: player.seatColor || "yellow",
        dice,
        ts: now,
      };
      game.lastEvent = noMoveEv;
      game.recentEvents = [...(Array.isArray(game.recentEvents) ? game.recentEvents : []), noMoveEv].slice(-12);
      game.lastActionText = `${player.name} رمى ${dice} (لا توجد حركة متاحة)`;
      game.updatedAt = now;
      return;
    }

    // If only 1 piece is movable OR all movable pieces sit on the exact same step (e.g. both in base -1), auto-move cleanly
    const distinctSteps = new Set(movable.map((idx) => player.pieces?.[idx]));
    if (movable.length === 1 || distinctSteps.size === 1) {
      game.turnPhase = "move";
      game.movablePieces = movable;
      executeLudoMoveInternal(game, playerIdx, movable[0], now, true);
      return;
    }

    game.turnPhase = "move";
    game.movablePieces = movable;
    game.turnStartedAt = now;
    const rollEv = {
      seq: nextSeq,
      type: "roll",
      playerId: Number(player.userId),
      seatColor: player.seatColor || "yellow",
      dice,
      ts: now,
    };
    game.lastEvent = rollEv;
    game.recentEvents = [...(Array.isArray(game.recentEvents) ? game.recentEvents : []), rollEv].slice(-12);
    game.lastActionText = `اختر قطعة لتحريكها (${dice})`;
    game.updatedAt = now;
  };

  const pickBestBotPieceIndex = (game: any, botIdx: number): number => {
    const bot = game.players[botIdx];
    const movable: number[] = Array.isArray(game.movablePieces) ? game.movablePieces : [];
    if (movable.length === 0) return 0;
    const dice = Number(game.lastDice || 1);
    const botStart = LUDO_START_RING_INDEX[bot.seatColor || "red"] ?? 0;

    let bestPiece = movable[0];
    let bestScore = -999;

    for (const pIdx of movable) {
      const cur = bot.pieces[pIdx];
      let score = 0;
      const next = cur === -1 ? 0 : cur + dice;
      if (next === 56) score += 220; // reaches goal (bonus turn)
      if (cur === -1) score += 115; // deploys from base
      if (next >= 51 && cur < 51) score += 95; // enters safe home stretch

      if (cur >= 0 && cur <= 50) {
        const curRing = (botStart + cur) % 52;
        const curSameColor = (bot.pieces || []).filter((s: number) => s >= 0 && s <= 50 && (botStart + s) % 52 === curRing).length;
        // Avoid leaving a safe 2-piece pair shield on a non-safe cell unless capturing or finishing
        if (curSameColor >= 2 && !LUDO_SAFE_RING_INDICES.has(curRing)) {
          score -= 35;
        } else if (!LUDO_SAFE_RING_INDICES.has(curRing)) {
          // Rescue piece if an opponent sits 1..6 squares behind it
          for (let oi = 0; oi < game.players.length; oi++) {
            if (oi === botIdx) continue;
            const opp = game.players[oi];
            const oppStart = LUDO_START_RING_INDEX[opp.seatColor || "yellow"] ?? 0;
            const threatened = (opp.pieces || []).some((opPos: number) => {
              if (opPos < 0 || opPos > 50) return false;
              const oppRing = (oppStart + opPos) % 52;
              const dist = (curRing - oppRing + 52) % 52;
              return dist >= 1 && dist <= 6;
            });
            if (threatened) {
              score += 48;
              break;
            }
          }
        }
      }

      if (next >= 0 && next <= 50) {
        const gRing = (botStart + next) % 52;
        if (LUDO_SAFE_RING_INDICES.has(gRing)) score += 40;
        // Forming a pair shield on non-safe tile
        const mates = (bot.pieces || []).filter((s: number, i: number) => i !== pIdx && s >= 0 && s <= 50 && (botStart + s) % 52 === gRing).length;
        if (mates >= 1) score += 32;

        if (!LUDO_SAFE_RING_INDICES.has(gRing)) {
          for (let oi = 0; oi < game.players.length; oi++) {
            if (oi === botIdx) continue;
            const opp = game.players[oi];
            const oppStart = LUDO_START_RING_INDEX[opp.seatColor || "yellow"] ?? 0;
            const matches = (opp.pieces || []).filter(
              (opPos: number) => opPos >= 0 && opPos <= 50 && (oppStart + opPos) % 52 === gRing
            );
            if (matches.length === 1) {
              score += 185; // capture vulnerable singleton!
            }
          }
        }
      }
      score += Math.max(0, next);
      if (score > bestScore) {
        bestScore = score;
        bestPiece = pIdx;
      }
    }
    return bestPiece;
  };

  const estimateLudoAnimationMs = (game: any): number => {
    const ev = game?.lastEvent;
    if (!ev) return 700;
    if (ev.type === "auto_move") {
      const from = typeof ev.fromStep === "number" ? ev.fromStep : 0;
      const to = typeof ev.toStep === "number" ? ev.toStep : 0;
      const steps = from === -1 ? 1 : Math.max(1, to - from);
      const capDelay = ev.captured && ev.captured.length > 0 ? 520 : 0;
      return 1000 + steps * 150 + capDelay + 420;
    }
    if (ev.type === "move") {
      const from = typeof ev.fromStep === "number" ? ev.fromStep : 0;
      const to = typeof ev.toStep === "number" ? ev.toStep : 0;
      const steps = from === -1 ? 1 : Math.max(1, to - from);
      const capDelay = ev.captured && ev.captured.length > 0 ? 520 : 0;
      return steps * 150 + capDelay + 460;
    }
    if (ev.type === "three_sixes" || ev.type === "no_move") {
      return 1650;
    }
    return 1250;
  };

  const scheduleLudoAutomation = (roomIdNum: number) => {
    const key = String(roomIdNum);
    clearLudoRoomTimer(key);
    const game = roomGroupGamesStore[key];
    if (!game || game.kind !== "ludo") return;

    if (game.status === "lobby" && game.countdownEndsAt) {
      const delay = Math.max(250, game.countdownEndsAt - Date.now());
      const timer = setTimeout(() => {
        ludoRoomTimers.delete(key);
        const cur = roomGroupGamesStore[key];
        if (!cur || cur.id !== game.id || cur.status !== "lobby") return;
        const now = Date.now();
        if (cur.players.length < 2) {
          cur.countdownEndsAt = null;
          cur.updatedAt = now;
        } else {
          startLudoMatchInternal(cur, now);
        }
        const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomIdNum);
        const detail = ensureRoomDetail(roomIdNum, roomMeta);
        detail.groupGame = cur;
        scheduleLocalBackup(1200);
        broadcastRoomEvent(roomIdNum, { type: "room-group-game-updated", roomId: key, game: cur });
        scheduleLudoAutomation(roomIdNum);
      }, delay);
      ludoRoomTimers.set(key, timer);
      return;
    }

    if (game.status === "playing" && game.players.length > 0) {
      const turnIdx = game.turnIndex % game.players.length;
      const curPlayer = game.players[turnIdx];
      if (!curPlayer) return;

      const animWait = estimateLudoAnimationMs(game);
      const isAutoControlled = Boolean(curPlayer.isBot || curPlayer.autoPlay);
      const nowMs = Date.now();
      // Bots & AFK auto-pilot act right after previous animation; manual humans get exact 30s from turnStartedAt
      const delay = isAutoControlled
        ? Math.max(1250, game.turnPhase === "move" ? Math.max(1450, animWait) : animWait)
        : Math.max(200, (game.turnStartedAt || nowMs) + 30000 - nowMs);

      const timer = setTimeout(() => {
        ludoRoomTimers.delete(key);
        const cur = roomGroupGamesStore[key];
        if (!cur || cur.id !== game.id || cur.status !== "playing") return;
        const activeIdx = cur.turnIndex % cur.players.length;
        const activePlayer = cur.players[activeIdx];
        if (!activePlayer) return;
        const now = Date.now();

        if (!activePlayer.isBot && !activePlayer.autoPlay) {
          activePlayer.autoPlay = true;
        }

        if (cur.turnPhase === "move" && Array.isArray(cur.movablePieces) && cur.movablePieces.length > 0) {
          const pieceIdx = pickBestBotPieceIndex(cur, activeIdx);
          executeLudoMoveInternal(cur, activeIdx, pieceIdx, now, false);
        } else {
          executeLudoRollInternal(cur, activeIdx, now);
        }

        cur.serverNow = Date.now();
        const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomIdNum);
        const detail = ensureRoomDetail(roomIdNum, roomMeta);
        detail.groupGame = cur;
        scheduleLocalBackup(1200);
        broadcastRoomEvent(roomIdNum, { type: "room-group-game-updated", roomId: key, game: cur });
        scheduleLudoAutomation(roomIdNum);
      }, delay);
      ludoRoomTimers.set(key, timer);
    }
  };

  app.get("/api/rooms/:roomId/group-game", (req, res) => {
    const roomIdNum = Number(req.params.roomId);
    if (!roomIdNum) {
      return res.status(400).json({ error: "Invalid roomId" });
    }
    const key = String(roomIdNum);
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomIdNum);
    const detail = ensureRoomDetail(roomIdNum, roomMeta);
    const game = roomGroupGamesStore[key] || detail.groupGame || null;
    res.json({
      status: "ok",
      game: game ? { ...game, serverNow: Date.now() } : null,
    });
  });

  app.post("/api/rooms/:roomId/group-game", (req, res) => {
    const caller = getVerifiedCaller(req);
    if (!caller) {
      return res.status(401).json({ error: "يرجى تسجيل الدخول أولاً" });
    }
    const roomIdNum = Number(req.params.roomId);
    const {
      action,
      kind,
      answerIndex,
      ludoConfig,
      pieceIndex,
      magicDiceValue,
    } = req.body || {};
    const uIdNum = Number(caller.id);
    if (!roomIdNum || !uIdNum) {
      return res.status(400).json({ error: "بيانات اللعبة غير صالحة" });
    }
    const userName = String(caller.name || `عضو #${uIdNum}`);
    const userAvatar = String(caller.avatar || "");
    const roomMeta = roomsStore.find((r: any) => Number(r.id) === roomIdNum);
    const detail = ensureRoomDetail(roomIdNum, roomMeta);
    const key = String(roomIdNum);
    let game = roomGroupGamesStore[key] || null;
    const now = Date.now();

    if (action === "close") {
      if (
        (req.body?.finishedOnly && game && game.status !== "finished") ||
        (req.body?.expectedGameId && game && String(game.id) !== String(req.body.expectedGameId))
      ) {
        return res.json({ status: "ok", game });
      }
      if (game) {
        const isHostOrMod = Number(game.hostId) === uIdNum || isRoomModerator(roomMeta, String(uIdNum));
        const isJoined = Array.isArray(game.players) && game.players.some((p: any) => Number(p.userId) === uIdNum);
        const humanCount = Array.isArray(game.players) ? game.players.filter((p: any) => !p.isBot).length : 0;
        const canClose =
          isHostOrMod ||
          (game.status === "finished" && isJoined) ||
          (game.kind === "ludo" && isJoined && humanCount <= 1);
        if (!canClose) {
          return res.status(403).json({ error: "غير مصرح لك بإغلاق هذه اللعبة" });
        }
      }
      clearLudoRoomTimer(key);
      if (game && game.kind === "ludo" && game.status !== "finished") {
        refundLudoLobbyBets(game);
      }
      roomGroupGamesStore[key] = null;
      detail.groupGame = null;
      saveLocalBackup();
      broadcastRoomEvent(roomIdNum, { type: "room-group-game-updated", roomId: key, game: null });
      return res.json({ status: "ok", game: null });
    }

    if (action === "create") {
      const gKind = kind === "quiz" ? "quiz" : kind === "wheel" ? "wheel" : "ludo";
      if (game && game.kind === "ludo" && game.status === "playing") {
        const isHostOrMod = Number(game.hostId) === uIdNum || isRoomModerator(roomMeta, String(uIdNum));
        const humanCount = Array.isArray(game.players) ? game.players.filter((p: any) => !p.isBot).length : 0;
        if (!isHostOrMod && humanCount > 1) {
          return res.status(409).json({ error: "توجد مباراة جارية حالياً في الغرفة" });
        }
      }
      if (game && game.kind === "ludo" && game.status !== "finished") {
        refundLudoLobbyBets(game);
      }
      clearLudoRoomTimer(key);

      if (gKind === "ludo") {
        const requestedBet = Number(ludoConfig?.betCoins || 0);
        const safeBet = LUDO_ALLOWED_BETS.includes(requestedBet) ? requestedBet : 0;
        const safeMode = ludoConfig?.mode === "classic" ? "classic" : "quick";
        const safePieceCount: 2 | 4 = Number(ludoConfig?.pieceCount) === 4 ? 4 : 2;
        const safeMagic = Boolean(ludoConfig?.magicEnabled);
        const safeAutoMatch = ludoConfig?.autoMatchPlayers !== false;

        if (safeBet > 0) {
          const debit = adjustUserCoins(uIdNum, -safeBet);
          if (!debit.ok) {
            return res.status(400).json({ error: debit.error || "رصيد الألماس غير كافٍ" });
          }
        }

        game = {
          id: `gg-${roomIdNum}-${now}`,
          roomId: roomIdNum,
          kind: "ludo",
          status: "lobby",
          hostId: uIdNum,
          hostName: String(userName || `عضو #${uIdNum}`),
          players: [{
            userId: uIdNum,
            name: String(userName || `عضو #${uIdNum}`),
            avatar: String(userAvatar || ""),
            score: 0,
            position: 0,
            color: LUDO_SEAT_COLOR_HEX.yellow,
            seatColor: "yellow",
            pieces: Array.from({ length: safePieceCount }, () => -1),
            isBot: false,
            lastRoll: null,
            magicCharges: safeMagic ? 2 : 0,
            finishedCount: 0,
          }],
          turnIndex: 0,
          lastDice: null,
          winnerId: null,
          winnerName: null,
          ludoConfig: {
            mode: safeMode,
            pieceCount: safePieceCount,
            magicEnabled: safeMagic,
            betCoins: safeBet,
            autoMatchPlayers: safeAutoMatch,
          },
          potCoins: safeBet,
          countdownEndsAt: null,
          turnPhase: "roll",
          movablePieces: [],
          consecutiveSixes: 0,
          lastActionText: "في انتظار انضمام اللاعبين...",
          quizQuestion: null,
          wheelResult: null,
          updatedAt: now,
        };
      } else {
        game = {
          id: `gg-${roomIdNum}-${now}`,
          roomId: roomIdNum,
          kind: gKind,
          status: "lobby",
          hostId: uIdNum,
          hostName: String(userName || `عضو #${uIdNum}`),
          players: [{
            userId: uIdNum,
            name: String(userName || `عضو #${uIdNum}`),
            avatar: String(userAvatar || ""),
            score: 0,
            position: 0,
            color: "#7C3AED",
          }],
          turnIndex: 0,
          lastDice: null,
          winnerId: null,
          winnerName: null,
          quizQuestion: null,
          wheelResult: null,
          updatedAt: now,
        };
      }
    } else if (!game) {
      return res.status(404).json({ error: "لا توجد لعبة نشطة حالياً في الغرفة" });
    } else if (action === "update_config" && game.kind === "ludo" && game.status === "lobby") {
      if (Number(game.hostId) !== uIdNum) {
        return res.status(403).json({ error: "فقط منشئ الطاولة يمكنه تعديل الإعدادات" });
      }
      const prevBet = Number(game.ludoConfig?.betCoins || 0);
      const reqBet = Number(ludoConfig?.betCoins || 0);
      const nextBet = LUDO_ALLOWED_BETS.includes(reqBet) ? reqBet : prevBet;
      const nextMode = ludoConfig?.mode === "classic" ? "classic" : "quick";
      const nextPieceCount: 2 | 4 = Number(ludoConfig?.pieceCount) === 4 ? 4 : 2;
      const nextMagic = Boolean(ludoConfig?.magicEnabled);
      const nextAutoMatch = ludoConfig?.autoMatchPlayers !== false;

      if (nextBet !== prevBet) {
        const diff = nextBet - prevBet;
        const humanPlayers = game.players.filter((p: any) => !p.isBot);
        if (diff > 0) {
          const afford = canAllHumansAffordLudoBet(humanPlayers, diff);
          if (!afford.ok) {
            return res.status(400).json({ error: afford.error || "رصيد أحد اللاعبين لا يكفي لزيادة الرهان" });
          }
          for (const hp of humanPlayers) {
            adjustUserCoins(Number(hp.userId), -diff);
          }
        } else {
          for (const hp of humanPlayers) {
            adjustUserCoins(Number(hp.userId), Math.abs(diff));
          }
        }
        game.potCoins = nextBet * humanPlayers.length;
      }

      game.ludoConfig = {
        mode: nextMode,
        pieceCount: nextPieceCount,
        magicEnabled: nextMagic,
        betCoins: nextBet,
        autoMatchPlayers: nextAutoMatch,
      };
      game.countdownEndsAt =
        nextAutoMatch && game.players.length >= 2
          ? (game.countdownEndsAt || now + 12000)
          : null;
      syncLudoSeatColorsAndPieces(game, true);
      game.updatedAt = now;
    } else if (action === "join") {
      if (!game.players.some((p: any) => Number(p.userId) === uIdNum)) {
        const maxPlayers = game.kind === "ludo" ? 4 : 6;
        if (game.players.length >= maxPlayers) {
          return res.status(400).json({ error: "اكتمل عدد اللاعبين في الجولة" });
        }
        if (game.kind === "ludo") {
          if (game.status !== "lobby") {
            return res.status(400).json({ error: "بدأت المباراة بالفعل" });
          }
          const bet = Number(game.ludoConfig?.betCoins || 0);
          if (bet > 0) {
            const debit = adjustUserCoins(uIdNum, -bet);
            if (!debit.ok) {
              return res.status(400).json({ error: debit.error || "رصيد الألماس غير كافٍ" });
            }
            game.potCoins = Number(game.potCoins || 0) + bet;
          }
          const pieceCount = game.ludoConfig?.pieceCount === 4 ? 4 : 2;
          game.players.push({
            userId: uIdNum,
            name: String(userName || `عضو #${uIdNum}`),
            avatar: String(userAvatar || ""),
            score: 0,
            position: 0,
            color: LUDO_SEAT_COLOR_HEX.red,
            pieces: Array.from({ length: pieceCount }, () => -1),
            isBot: false,
            lastRoll: null,
            magicCharges: game.ludoConfig?.magicEnabled ? 2 : 0,
            finishedCount: 0,
          });
          syncLudoSeatColorsAndPieces(game, true);
          if (game.ludoConfig?.autoMatchPlayers && game.players.length >= 2 && !game.countdownEndsAt) {
            game.countdownEndsAt = now + 12000;
          }
        } else {
          const legacyColors = ["#7C3AED", "#F59E0B", "#10B981", "#EC4899"];
          game.players.push({
            userId: uIdNum,
            name: String(userName || `عضو #${uIdNum}`),
            avatar: String(userAvatar || ""),
            score: 0,
            position: 0,
            color: legacyColors[game.players.length % legacyColors.length],
          });
        }
      }
      game.updatedAt = now;
    } else if ((action === "leave" || action === "forfeit") && game.kind === "ludo") {
      const leavingIdx = game.players.findIndex((p: any) => Number(p.userId) === uIdNum);
      if (leavingIdx !== -1) {
        const leaving = game.players[leavingIdx];
        if (game.status === "lobby") {
          const bet = Number(game.ludoConfig?.betCoins || 0);
          if (bet > 0 && !leaving.isBot) {
            adjustUserCoins(uIdNum, bet);
            game.potCoins = Math.max(0, Number(game.potCoins || 0) - bet);
          }
          game.players.splice(leavingIdx, 1);
          if (game.players.filter((p: any) => !p.isBot).length === 0) {
            clearLudoRoomTimer(key);
            roomGroupGamesStore[key] = null;
            detail.groupGame = null;
            saveLocalBackup();
            broadcastRoomEvent(roomIdNum, { type: "room-group-game-updated", roomId: key, game: null });
            return res.json({ status: "ok", game: null });
          }
          if (Number(game.hostId) === uIdNum) {
            const nextHuman = game.players.find((p: any) => !p.isBot) || game.players[0];
            game.hostId = nextHuman.userId;
            game.hostName = nextHuman.name;
          }
          syncLudoSeatColorsAndPieces(game, true);
          if (game.players.length < 2) {
            game.countdownEndsAt = null;
          }
        } else if (game.status === "playing") {
          const activeTurnIdx = game.turnIndex % game.players.length;
          const wasActiveTurn = activeTurnIdx === leavingIdx;
          game.players.splice(leavingIdx, 1);
          const remainingHumans = game.players.filter((p: any) => !p.isBot);
          if (remainingHumans.length === 0) {
            clearLudoRoomTimer(key);
            roomGroupGamesStore[key] = null;
            detail.groupGame = null;
            saveLocalBackup();
            broadcastRoomEvent(roomIdNum, { type: "room-group-game-updated", roomId: key, game: null });
            return res.json({ status: "ok", game: null });
          }
          if (Number(game.hostId) === uIdNum) {
            const nextHuman = remainingHumans[0] || game.players[0];
            game.hostId = nextHuman.userId;
            game.hostName = nextHuman.name;
          }
          if (game.players.length === 1) {
            const survivor = game.players[0];
            game.status = "finished";
            game.winnerId = survivor.userId;
            game.winnerName = survivor.name;
            game.forfeitedByName = leaving.name;
            game.forfeitedById = leaving.userId;
            game.forfeitedByAvatar = leaving.avatar || "";
            game.turnPhase = "roll";
            game.movablePieces = [];
            game.turnStartedAt = now;
            game.lastActionText = `🏆 انسحب ${leaving.name} وفاز ${survivor.name}!`;
            const pot = Number(game.potCoins || 0);
            if (pot > 0 && !survivor.isBot) {
              adjustUserCoins(Number(survivor.userId), pot);
            }
          } else {
            if (leavingIdx < activeTurnIdx) {
              game.turnIndex = Math.max(0, activeTurnIdx - 1) % game.players.length;
            } else {
              game.turnIndex = activeTurnIdx % game.players.length;
            }
            if (wasActiveTurn) {
              game.turnPhase = "roll";
              game.movablePieces = [];
              game.consecutiveSixes = 0;
              game.turnStartedAt = now;
            }
            game.lastActionText = `انسحب ${leaving.name} من المباراة`;
          }
        }
      }
      game.updatedAt = now;
    } else if (action === "add_bot" && game.kind === "ludo" && game.status === "lobby") {
      if (Number(game.hostId) !== uIdNum && !isRoomModerator(roomMeta, String(uIdNum))) {
        return res.status(403).json({ error: "فقط منشئ الطاولة يمكنه إضافة بوت" });
      }
      if (game.players.length >= 4) {
        return res.status(400).json({ error: "الطاولة ممتلئة (4 لاعبين)" });
      }
      const usedIds = new Set(game.players.map((p: any) => Number(p.userId)));
      const bot = LUDO_BOT_PROFILES.find((b) => !usedIds.has(b.userId));
      if (bot) {
        const pieceCount = game.ludoConfig?.pieceCount === 4 ? 4 : 2;
        game.players.push({
          userId: bot.userId,
          name: bot.name,
          avatar: bot.avatar,
          score: 0,
          position: 0,
          color: LUDO_SEAT_COLOR_HEX.blue,
          pieces: Array.from({ length: pieceCount }, () => -1),
          isBot: true,
          lastRoll: null,
          magicCharges: game.ludoConfig?.magicEnabled ? 2 : 0,
          finishedCount: 0,
        });
        syncLudoSeatColorsAndPieces(game, true);
        if (game.ludoConfig?.autoMatchPlayers && game.players.length >= 2 && !game.countdownEndsAt) {
          game.countdownEndsAt = now + 12000;
        }
      }
      game.updatedAt = now;
    } else if (action === "start") {
      if (game.kind === "ludo") {
        const isHostOrMod = Number(game.hostId) === uIdNum || isRoomModerator(roomMeta, String(uIdNum));
        const isJoined = Array.isArray(game.players) && game.players.some((p: any) => Number(p.userId) === uIdNum);
        if (game.status === "lobby" && !isHostOrMod) {
          return res.status(403).json({ error: "فقط منشئ الطاولة يمكنه بدء المباراة" });
        }
        if (game.status === "finished" && !isHostOrMod && !isJoined) {
          return res.status(403).json({ error: "فقط لاعبو الطاولة يمكنهم إعادة الجولة" });
        }
        if (game.status === "playing") {
          return res.status(400).json({ error: "المباراة جارية بالفعل" });
        }
        if (game.status === "finished") {
          const bet = Number(game.ludoConfig?.betCoins || 0);
          if (bet > 0) {
            const afford = canAllHumansAffordLudoBet(game.players, bet);
            if (!afford.ok) {
              return res.status(400).json({ error: afford.error || "رصيد أحد اللاعبين لا يكفي لجولة جديدة" });
            }
            for (const p of game.players) {
              if (!p.isBot && p.userId) {
                adjustUserCoins(Number(p.userId), -bet);
              }
            }
          }
        }
        startLudoMatchInternal(game, now);
      } else {
        game.status = "playing";
        game.winnerId = null;
        game.winnerName = null;
        game.turnIndex = 0;
        game.lastDice = null;
        game.players = game.players.map((p: any) => ({ ...p, score: 0, position: 0 }));
        if (game.kind === "quiz") {
          const q = QUIZ_BANK[Math.floor(Math.random() * QUIZ_BANK.length)];
          game.quizQuestion = {
            questionId: q.id,
            prompt: q.prompt,
            options: q.options,
            correctIndex: q.correctIndex,
            round: 1,
            totalRounds: 5,
            answeredBy: {},
            revealed: false,
          };
        }
        game.updatedAt = now;
      }
    } else if (action === "resume_manual" && game.kind === "ludo" && game.status === "playing") {
      const targetPlayer = game.players.find((p: any) => Number(p.userId) === uIdNum);
      if (targetPlayer && targetPlayer.autoPlay) {
        targetPlayer.autoPlay = false;
        const turnIdx = game.turnIndex % game.players.length;
        const activePlayer = game.players[turnIdx];
        if (activePlayer && Number(activePlayer.userId) === uIdNum) {
          game.turnStartedAt = now;
        }
        game.lastActionText = `${targetPlayer.name} عاد للعب اليدوي 🎮`;
        game.updatedAt = now;
      }
    } else if ((action === "roll" || action === "magic_roll") && game.kind === "ludo" && game.status === "playing") {
      const turnIdx = game.turnIndex % game.players.length;
      const currentPlayer = game.players[turnIdx];
      if (!currentPlayer || Number(currentPlayer.userId) !== uIdNum) {
        return res.status(403).json({ error: "انتظر دورك لرمي النرد" });
      }
      if (game.turnPhase === "move") {
        return res.status(400).json({ error: "اختر القطعة التي تريد تحريكها أولاً" });
      }
      currentPlayer.autoPlay = false;
      const forced = action === "magic_roll" ? Number(magicDiceValue) : undefined;
      executeLudoRollInternal(game, turnIdx, now, forced);
    } else if (action === "move_piece" && game.kind === "ludo" && game.status === "playing") {
      const turnIdx = game.turnIndex % game.players.length;
      const currentPlayer = game.players[turnIdx];
      if (!currentPlayer || Number(currentPlayer.userId) !== uIdNum) {
        return res.status(403).json({ error: "انتظر دورك" });
      }
      if (game.turnPhase !== "move") {
        return res.status(400).json({ error: "قم برمي النرد أولاً" });
      }
      const pIdx = Number(pieceIndex);
      if (!Array.isArray(game.movablePieces) || !game.movablePieces.includes(pIdx)) {
        return res.status(400).json({ error: "هذه القطعة غير متاحة للتحريك" });
      }
      currentPlayer.autoPlay = false;
      executeLudoMoveInternal(game, turnIdx, pIdx, now);
    } else if (action === "answer" && game.kind === "quiz" && game.status === "playing" && game.quizQuestion) {
      const q = game.quizQuestion;
      if (q.revealed || q.answeredBy[String(uIdNum)] !== undefined) {
        return res.json({ status: "ok", game });
      }
      const ansIdx = Number(answerIndex);
      q.answeredBy[String(uIdNum)] = ansIdx;
      const p = game.players.find((pl: any) => Number(pl.userId) === uIdNum);
      if (p && ansIdx === q.correctIndex) {
        const orderBonus = Math.max(10, 30 - Object.keys(q.answeredBy).length * 5);
        p.score += orderBonus;
      }
      if (Object.keys(q.answeredBy).length >= game.players.length) {
        q.revealed = true;
      }
      game.updatedAt = now;
    } else if (action === "next_question" && game.kind === "quiz") {
      const nextRound = (game.quizQuestion?.round || 1) + 1;
      if (nextRound > (game.quizQuestion?.totalRounds || 5)) {
        game.status = "finished";
        const top = [...game.players].sort((a: any, b: any) => b.score - a.score)[0];
        game.winnerId = top?.userId || null;
        game.winnerName = top?.name || null;
      } else {
        const q = QUIZ_BANK[Math.floor(Math.random() * QUIZ_BANK.length)];
        game.quizQuestion = {
          questionId: q.id,
          prompt: q.prompt,
          options: q.options,
          correctIndex: q.correctIndex,
          round: nextRound,
          totalRounds: 5,
          answeredBy: {},
          revealed: false,
        };
      }
      game.updatedAt = now;
    } else if (action === "spin" && game.kind === "wheel") {
      game.status = "playing";
      const pool = game.players.length > 0 ? game.players : [{ name: String(userName || "متسابق") }];
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      const challenge = WHEEL_CHALLENGES[Math.floor(Math.random() * WHEEL_CHALLENGES.length)];
      const prevAngle = game.wheelResult?.spinAngle || 0;
      game.wheelResult = {
        targetName: chosen.name,
        challenge,
        spinAngle: prevAngle + 1080 + Math.floor(Math.random() * 360),
        spunAt: now,
      };
      game.updatedAt = now;
    }

    if (game) {
      game.serverNow = Date.now();
    }
    roomGroupGamesStore[key] = game;
    detail.groupGame = game;
    scheduleLocalBackup(1200);
    broadcastRoomEvent(roomIdNum, { type: "room-group-game-updated", roomId: key, game });
    if (game?.kind === "ludo") {
      scheduleLudoAutomation(roomIdNum);
    }
    res.json({ status: "ok", game });
  });

  // Device asset manifest for permanent local caching on user devices (light UI first, heavy media second)
  let cachedDeviceAssetManifest: string[] | null = null;
  app.get("/api/device-assets-manifest", (_req, res) => {
    try {
      if (!cachedDeviceAssetManifest) {
        const publicDir = path.join(process.cwd(), 'public');
        const distDir = path.join(process.cwd(), 'dist');
        const assetRoot = fs.existsSync(path.join(publicDir, 'svga')) ? publicDir : distDir;
        const subdirs = [
          'gifts',
          'store',
          'medals',
          'staff-cosmetics',
          'vip',
          'images',
          'emojis',
          'assets',
          'entrances',
          'audio',
          'sounds',
          'alpha',
          'vip-royal',
          'svga',
        ];
        const lightAssets: string[] = [];
        const heavyAssets: string[] = [];
        const walk = (dir: string, urlPrefix: string) => {
          if (!fs.existsSync(dir)) return;
          for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            const rel = `${urlPrefix}/${entry.name}`;
            if (entry.isDirectory()) {
              walk(full, rel);
            } else if (
              /\.(?:svga|webp|png|jpe?g|mp3|wav|ogg)$/i.test(entry.name) ||
              (urlPrefix.startsWith('/vip-royal') && /^badge\.mp4$/i.test(entry.name)) ||
              (urlPrefix.startsWith('/alpha') && /\.(?:mp4|webm)$/i.test(entry.name))
            ) {
              const isHeavy =
                /\.(?:svga|mp4|webm|mp3|wav|ogg)$/i.test(entry.name) ||
                urlPrefix.startsWith('/svga') ||
                urlPrefix.startsWith('/vip-royal') ||
                urlPrefix.startsWith('/alpha') ||
                urlPrefix.startsWith('/entrances') ||
                urlPrefix.startsWith('/sounds') ||
                urlPrefix.startsWith('/audio');
              if (isHeavy) {
                heavyAssets.push(rel);
              } else {
                lightAssets.push(rel);
              }
            }
          }
        };
        for (const sub of subdirs) {
          walk(path.join(assetRoot, sub), `/${sub}`);
        }
        cachedDeviceAssetManifest = [...lightAssets, ...heavyAssets];
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.json({ assets: cachedDeviceAssetManifest, total: cachedDeviceAssetManifest.length });
    } catch {
      res.json({ assets: [], total: 0 });
    }
  });

  // Specifically handle API 404s to avoid HTML fallback
  app.all("/api/*", (req, res) => {
    res.status(404).json({ error: `API route ${req.method} ${req.url} not found` });
  });

  // Error handler to ensure JSON on internal errors
  app.use((err: any, req: any, res: any, next: any) => {
    console.error("[Fatal Error]", err);
    if (res.headersSent) {
      return next(err);
    }
    if (err?.type === "entity.parse.failed" || (err instanceof SyntaxError && "body" in err)) {
      return res.status(400).json({ error: "Invalid JSON payload" });
    }
    const statusCode = Number(err?.status || err?.statusCode);
    const safeStatus = Number.isFinite(statusCode) && statusCode >= 400 && statusCode < 600 ? statusCode : 500;
    res.status(safeStatus).json({
      error: safeStatus >= 500 ? "Internal Server Error" : (err?.message || "Request Error"),
      details: err?.message || String(err || "Unknown error")
    });
  });

  const distPath = path.join(process.cwd(), 'dist');
  const distIndexExists = fs.existsSync(path.join(distPath, 'index.html'));

  const isLegacyUserAgent = (ua: string = '') => {
    return /Android\s([4-7]\.)|SamsungBrowser\/[1-8]\.|Chrome\/([1-5][0-9]|60)\.|SM-J/i.test(ua);
  };

  const publicPath = path.join(process.cwd(), 'public');
  if (distIndexExists) {
    app.use('/assets', express.static(path.join(distPath, 'assets'), {
      maxAge: '7d',
      etag: true,
      setHeaders: (res, filePath) => {
        if (/-[A-Za-z0-9_-]{6,}\.(?:js|css)$/i.test(filePath)) {
          res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
        }
      },
    }));
  }
  if (fs.existsSync(path.join(publicPath, 'assets'))) {
    app.use('/assets', express.static(path.join(publicPath, 'assets'), {
      maxAge: '7d',
      etag: true,
    }));
  }

  const isPwaOrWellKnownPath = (reqPath: string = '') =>
    reqPath === '/manifest.webmanifest' ||
    reqPath === '/manifest.json' ||
    reqPath === '/sw.js' ||
    reqPath === '/dev-sw.js' ||
    reqPath === '/registerSW.js' ||
    /^\/workbox-[^/]+\.js$/.test(reqPath) ||
    reqPath.startsWith('/.well-known/') ||
    reqPath.startsWith('/screenshots/') ||
    reqPath === '/apple-touch-icon.png' ||
    /^\/pwa-[^/]+\.png$/.test(reqPath);

  const isStaticAssetRequest = (reqPath: string = '') =>
    reqPath.startsWith('/assets/') ||
    reqPath.startsWith('/vip-royal/') ||
    reqPath.startsWith('/src/') ||
    reqPath.startsWith('/@') ||
    reqPath.startsWith('/node_modules/') ||
    /\.(?:js|mjs|cjs|css|map|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|eot|mp3|mp4|wav|ogg|svga|json)$/i.test(reqPath);

  // Ensure manifest.json & manifest.webmanifest get the exact W3C MIME type and sw.js stays fresh
  app.use((req, res, next) => {
    if (req.path === '/manifest.json' || req.path === '/manifest.webmanifest') {
      res.type('application/manifest+json');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    } else if (req.path === '/sw.js' || req.path === '/registerSW.js') {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Service-Worker-Allowed', '/');
    } else if (req.path === '/' || req.path === '/index.html') {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    } else if (req.path.startsWith('/rsg-games/') && (req.path.endsWith('.html') || req.path.endsWith('.js'))) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
    next();
  });

  const isCompiledProdServer =
    process.env.NODE_ENV === "production" ||
    (typeof __filename === "string" && __filename.endsWith("server.cjs"));

  const publicWellKnownDir = path.join(process.cwd(), 'public', '.well-known');
  const distWellKnownDir = path.join(distPath, '.well-known');
  const activeWellKnownDir = fs.existsSync(publicWellKnownDir)
    ? publicWellKnownDir
    : fs.existsSync(distWellKnownDir)
      ? distWellKnownDir
      : null;
  if (activeWellKnownDir) {
    app.use('/.well-known', express.static(activeWellKnownDir, {
      dotfiles: 'allow',
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.json')) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      },
    }));
  }
  const publicAudioDir = path.join(process.cwd(), 'public', 'audio');
  const distAudioDir = path.join(distPath, 'audio');
  if (fs.existsSync(publicAudioDir)) {
    app.use('/audio', express.static(publicAudioDir, { maxAge: '30d', etag: true }));
  } else if (fs.existsSync(distAudioDir)) {
    app.use('/audio', express.static(distAudioDir, { maxAge: '30d', etag: true }));
  }
  const publicVipRoyalDir = path.join(process.cwd(), 'public', 'vip-royal');
  const distVipRoyalDir = path.join(distPath, 'vip-royal');
  if (fs.existsSync(publicVipRoyalDir)) {
    app.use('/vip-royal', express.static(publicVipRoyalDir, { maxAge: '30d', etag: true }));
  } else if (fs.existsSync(distVipRoyalDir)) {
    app.use('/vip-royal', express.static(distVipRoyalDir, { maxAge: '30d', etag: true }));
  }
  const cachedMediaDirs = ['svga', 'gifts', 'entrances', 'store', 'medals', 'emojis', 'vip'];
  for (const dirName of cachedMediaDirs) {
    const publicMediaDir = path.join(process.cwd(), 'public', dirName);
    const distMediaDir = path.join(distPath, dirName);
    if (fs.existsSync(publicMediaDir)) {
      app.use(`/${dirName}`, express.static(publicMediaDir, { maxAge: '30d', etag: true }));
    } else if (fs.existsSync(distMediaDir)) {
      app.use(`/${dirName}`, express.static(distMediaDir, { maxAge: '30d', etag: true }));
    }
  }
  app.get('/assets/aistudio/image_d579b94b.png', (_req, res) => {
    const webpDist = path.join(distPath, 'assets', 'aistudio', 'image_d579b94b.webp');
    const webpPublic = path.join(process.cwd(), 'public', 'assets', 'aistudio', 'image_d579b94b.webp');
    const target = fs.existsSync(webpDist) ? webpDist : webpPublic;
    if (fs.existsSync(target)) {
      res.setHeader('Cache-Control', 'public, max-age=2592000');
      return res.sendFile(target);
    }
    return res.status(404).end();
  });

  // Public standalone legal & Google Play Data Safety pages (accessible without login)
  app.get('/privacy', (_req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(renderPrivacyPolicyHtml(OWNER_EMAIL_CONFIGURED));
  });
  app.get('/terms', (_req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(renderTermsHtml(OWNER_EMAIL_CONFIGURED));
  });
  app.get('/delete-account', (_req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.send(renderDeleteAccountHtml(OWNER_EMAIL_CONFIGURED));
  });

  if (isCompiledProdServer && distIndexExists) {
    app.get('/manifest.webmanifest', (req, res, next) => {
      const manifestCandidate = fs.existsSync(path.join(distPath, 'manifest.json'))
        ? path.join(distPath, 'manifest.json')
        : path.join(process.cwd(), 'public', 'manifest.json');
      if (fs.existsSync(manifestCandidate)) {
        res.type('application/manifest+json');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        return res.sendFile(manifestCandidate);
      }
      next();
    });
    app.use(express.static(distPath, {
      maxAge: '30d',
      etag: true,
      setHeaders: (res, filePath) => {
        if (
          filePath.endsWith('index.html') ||
          filePath.endsWith('sw.js') ||
          filePath.endsWith('registerSW.js') ||
          filePath.endsWith('manifest.json') ||
          filePath.endsWith('manifest.webmanifest')
        ) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      },
    }));
    if (fs.existsSync(publicPath)) {
      app.use(express.static(publicPath, {
        maxAge: '30d',
        etag: true,
        setHeaders: (res, filePath) => {
          if (
            filePath.endsWith('manifest.json') ||
            filePath.endsWith('manifest.webmanifest') ||
            filePath.endsWith('sw.js')
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      }));
    }
    app.get('*', (req, res) => {
      if (req.originalUrl.startsWith('/api')) {
        return res.status(404).json({ error: `API route ${req.method} ${req.originalUrl} not found` });
      }
      if (isPwaOrWellKnownPath(req.path) || isStaticAssetRequest(req.path)) {
        return res.status(404).end();
      }
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    // Serve manifest.json / manifest.webmanifest and a self-unregistering kill-switch SW in dev mode
    app.use((req, res, next) => {
      if (req.path === '/manifest.json' || req.path === '/manifest.webmanifest') {
        const publicManifest = path.join(process.cwd(), 'public', 'manifest.json');
        const distManifest = path.join(distPath, 'manifest.json');
        const candidate = fs.existsSync(publicManifest) ? publicManifest : distManifest;
        if (fs.existsSync(candidate)) {
          res.type('application/manifest+json');
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          return res.sendFile(candidate);
        }
      }
      if (req.path === '/sw.js' || req.path === '/dev-sw.js') {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Service-Worker-Allowed', '/');
        return res.status(200).send(
          `self.addEventListener('install', function() { self.skipWaiting(); });\n` +
          `self.addEventListener('activate', function(event) {\n` +
          `  event.waitUntil(\n` +
          `    caches.keys().then(function(keys) { return Promise.all(keys.map(function(k) { return caches.delete(k); })); })\n` +
          `      .then(function() { return self.registration.unregister(); })\n` +
          `      .then(function() { return self.clients.matchAll({ type: 'window' }); })\n` +
          `      .then(function(clients) { clients.forEach(function(c) { try { c.navigate(c.url); } catch (_) {} }); })\n` +
          `  );\n` +
          `});\n`
        );
      }
      next();
    });

    // Intercept legacy devices like Samsung Galaxy J7 or older Androids to serve the pre-built legacy bundle
    app.use((req, res, next) => {
      const ua = req.headers['user-agent'] || '';
      const isApi = req.originalUrl.startsWith('/api') || req.path.startsWith('/api');
      if (!isApi && !isPwaOrWellKnownPath(req.path) && !isStaticAssetRequest(req.path) && distIndexExists && (isLegacyUserAgent(ua) || req.query.legacy === '1')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        return res.sendFile(path.join(distPath, 'index.html'));
      }
      next();
    });

    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === "true" ? false : { server, path: "/__vite_hmr" },
      },
      appType: "spa",
    });

    if (process.env.DISABLE_HMR === "true") {
      app.get('/@vite/client', (req, res, next) => {
        delete req.headers['if-none-match'];
        delete req.headers['if-modified-since'];
        const chunks: Buffer[] = [];
        const origWrite = res.write.bind(res);
        const origEnd = res.end.bind(res);
        res.write = ((chunk: any) => {
          if (chunk) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
          }
          return true;
        }) as any;
        res.end = ((chunk?: any) => {
          if (chunk) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
          }
          res.write = origWrite;
          res.end = origEnd;
          if (res.statusCode === 304 || chunks.length === 0) {
            return origEnd();
          }
          const patched = Buffer.concat(chunks)
            .toString('utf-8')
            .replace(
              'transport.connect(createHMRHandler(handleMessage));',
              '/* HMR disabled (DISABLE_HMR=true) */'
            )
            .replace(
              'throw new Error("send was called before connect");',
              'return; /* HMR disabled (DISABLE_HMR=true) */'
            )
            .replace(
              'throw new Error("invoke was called before connect");',
              'return; /* HMR disabled (DISABLE_HMR=true) */'
            );
          res.removeHeader('Content-Length');
          res.removeHeader('ETag');
          res.setHeader('Content-Type', 'application/javascript');
          return origEnd(patched);
        }) as any;
        next();
      });
    }

    app.use((req, res, next) => {
      if (/^\/assets\/[^/]+\.(?:js|mjs|css|map)$/i.test(req.path)) {
        return res.status(404).end();
      }
      next();
    });
    app.use(vite.middlewares);
    app.use('*', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api') || req.path.startsWith('/api')) {
        return res.status(404).json({ error: `API route ${req.method} ${req.originalUrl} not found` });
      }
      if (isPwaOrWellKnownPath(req.path) || isStaticAssetRequest(req.path)) {
        return res.status(404).end();
      }
      const url = req.originalUrl;
      try {
        let template = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({
          'Content-Type': 'text/html',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
        }).end(template);
      } catch (e: any) {
        vite.ssrFixStacktrace(e);
        next(e);
      }
    });
  }

  let activePort = PORT;
  server.on("error", (err: any) => {
    if (err?.code === "EADDRINUSE" && activePort !== 3000) {
      console.warn(`[Server] Port ${activePort} is in use; falling back to port 3000...`);
      activePort = 3000;
      server.listen(3000, "0.0.0.0", () => {
        console.log(`Server running on http://localhost:3000`);
      });
      return;
    }
    throw err;
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
    void verifyEmailDeliveryConnection().then((check) => {
      cachedEmailVerifyCheck = { ...check, checkedAt: Date.now() };
      if (check.ok) {
        console.log(`[Email OTP] Delivery connection verified (provider: ${check.mode}${check.port ? `, port: ${check.port}` : ""})`);
      } else {
        console.warn(`[Email OTP] Delivery connection check status: ${check.errorCode || "UNVERIFIED"} (provider: ${check.mode})`);
      }
    });
  });

  let shuttingDown = false;
  const handleGracefulShutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[Server] Received ${signal}, flushing state and shutting down cleanly...`);
    if (scheduledBackupTimer) {
      clearTimeout(scheduledBackupTimer);
      scheduledBackupTimer = null;
    }
    saveLocalBackupSync();
    try {
      wss.close();
    } catch {}
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 2500).unref();
  };

  process.once("SIGTERM", () => handleGracefulShutdown("SIGTERM"));
  process.once("SIGINT", () => handleGracefulShutdown("SIGINT"));
}

startServer().catch((err) => {
  console.error("[Fatal Server Startup Error]", err);
  process.exit(1);
});
