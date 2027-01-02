import firebaseConfig from '../firebase-applet-config.json';
import type { Banner, MomentComment, MomentPost, Room, User } from './types.ts';
import type { StoreEntranceItem } from './data/storeCatalog.ts';
import { getApiServerOrigin } from './utils/capacitorOrigin.ts';
import { isLegacyDefaultEmojiId } from './data/defaultSeatEmojis.ts';

export interface FirebaseUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  photoURL: string | null;
  isAnonymous?: boolean;
  tenantId?: string | null;
  providerData?: Array<{ providerId?: string | null; email?: string | null }>;
  getIdToken: (forceRefresh?: boolean) => Promise<string>;
}

const FIREBASE_CDN_BASE = 'https://www.gstatic.com/firebasejs/13.5.1';

let _appMod: any = null;
let _authMod: any = null;
let _fsMod: any = null;
let _app: any = null;
let _realAuth: any = null;
let _db: any = null;
let _googleProvider: any = null;
let _sdkPromise: Promise<void> | null = null;

async function ensureFirebaseReady(): Promise<void> {
  if (_realAuth && _db && _appMod && _authMod && _fsMod) return;
  if (typeof window === 'undefined') {
    throw new Error('Firebase Web SDK requires a browser environment');
  }
  if (!_sdkPromise) {
    _sdkPromise = (async () => {
      const [appMod, authMod, fsMod] = await Promise.all([
        import(/* @vite-ignore */ `${FIREBASE_CDN_BASE}/firebase-app.js`),
        import(/* @vite-ignore */ `${FIREBASE_CDN_BASE}/firebase-auth.js`),
        import(/* @vite-ignore */ `${FIREBASE_CDN_BASE}/firebase-firestore.js`),
      ]);
      _appMod = appMod;
      _authMod = authMod;
      _fsMod = fsMod;
      _app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(firebaseConfig);
      _realAuth = authMod.getAuth(_app);
      if (typeof fsMod.initializeFirestore === 'function') {
        try {
          _db = fsMod.initializeFirestore(
            _app,
            { experimentalForceLongPolling: true },
            firebaseConfig.firestoreDatabaseId
          );
        } catch {
          _db = fsMod.getFirestore(_app, firebaseConfig.firestoreDatabaseId);
        }
      } else {
        _db = fsMod.getFirestore(_app, firebaseConfig.firestoreDatabaseId);
      }
      _googleProvider = new authMod.GoogleAuthProvider();
      _googleProvider.setCustomParameters({
        prompt: 'select_account',
      });
    })().catch((err) => {
      _sdkPromise = null;
      throw err;
    });
  }
  await _sdkPromise;
}

const doc = (...args: any[]) => _fsMod.doc(...args);
const getDoc = (...args: any[]) => _fsMod.getDoc(...args);
const getDocFromServer = (...args: any[]) => _fsMod.getDocFromServer(...args);
const getDocs = (...args: any[]) => _fsMod.getDocs(...args);
const setDoc = (...args: any[]) => _fsMod.setDoc(...args);
const updateDoc = (...args: any[]) => _fsMod.updateDoc(...args);
const deleteDoc = (...args: any[]) => _fsMod.deleteDoc(...args);
const collection = (...args: any[]) => _fsMod.collection(...args);
const query = (...args: any[]) => _fsMod.query(...args);
const where = (...args: any[]) => _fsMod.where(...args);
const limit = (...args: any[]) => _fsMod.limit(...args);
const serverTimestamp = () => _fsMod.serverTimestamp();

export const auth: { readonly currentUser: FirebaseUser | null } = {
  get currentUser() {
    return (_realAuth?.currentUser as FirebaseUser | null) ?? null;
  },
};
export const db: any = new Proxy({}, { get: (_t, prop) => _db?.[prop] });
export const googleProvider: any = new Proxy({}, { get: (_t, prop) => _googleProvider?.[prop] });

const ADMIN_EMAILS = new Set([
  'belalpc27@gmail.com',
]);

export function isFirebaseAdminEmail(email?: string | null): boolean {
  return ADMIN_EMAILS.has(String(email || '').trim().toLowerCase());
}

export function isCurrentFirebaseAdmin(): boolean {
  const u = auth.currentUser;
  return Boolean(u && u.emailVerified && isFirebaseAdminEmail(u.email));
}

export function isCurrentFirebaseVerifiedUser(): boolean {
  const u = auth.currentUser;
  return Boolean(u && u.emailVerified);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function isFirestoreConfigured(): boolean {
  const projectId = String(firebaseConfig.projectId || '').trim();
  const dbId = String(firebaseConfig.firestoreDatabaseId || '').trim();
  return Boolean(projectId && projectId !== 'remixed-project-id' && dbId);
}

// Validate connection to Firestore once on startup
let connectionTested = false;
async function testConnection() {
  if (connectionTested || typeof window === 'undefined' || !isFirestoreConfigured()) return;
  connectionTested = true;
  try {
    await ensureFirebaseReady();
    await getDocFromServer(doc(_db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

function toSafeFirestoreId(raw: string | number): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, 128);
  return cleaned || `item_${Date.now()}`;
}

function toSafeInt(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

async function fitImageDataUrlForFirestore(
  raw: string | undefined | null,
  maxChars: number,
  initialDim = 760
): Promise<string> {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (!trimmed.startsWith('data:image/')) {
    return trimmed.slice(0, maxChars);
  }
  if (trimmed.length <= maxChars) return trimmed;
  if (typeof document === 'undefined' || typeof Image === 'undefined') return '';

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const steps = [
        { maxDim: initialDim, q: 0.76 },
        { maxDim: Math.min(540, initialDim), q: 0.62 },
        { maxDim: 380, q: 0.48 },
        { maxDim: 260, q: 0.4 },
      ];
      for (const step of steps) {
        let w = img.width || step.maxDim;
        let h = img.height || step.maxDim;
        if (w > step.maxDim || h > step.maxDim) {
          if (w >= h) {
            h = Math.max(1, Math.round((h * step.maxDim) / w));
            w = step.maxDim;
          } else {
            w = Math.max(1, Math.round((w * step.maxDim) / h));
            h = step.maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        ctx.drawImage(img, 0, 0, w, h);
        const out = canvas.toDataURL('image/jpeg', step.q);
        if (out.length <= maxChars) {
          resolve(out);
          return;
        }
      }
      resolve('');
    };
    img.onerror = () => resolve('');
    img.src = trimmed;
  });
}

async function syncGoogleUserProfileToFirestore(firebaseUser: FirebaseUser): Promise<void> {
  if (!firebaseUser?.uid || !firebaseUser.email || !firebaseUser.emailVerified || !isFirestoreConfigured()) {
    return;
  }
  await ensureFirebaseReady();
  const userPath = `users/${firebaseUser.uid}`;
  const userRef = doc(_db, 'users', firebaseUser.uid);

  const safeDisplayName = (
    firebaseUser.displayName ||
    firebaseUser.email.split('@')[0] ||
    'Lion User'
  )
    .trim()
    .slice(0, 80);
  const safePhotoUrl =
    typeof firebaseUser.photoURL === 'string' && firebaseUser.photoURL.startsWith('https://')
      ? firebaseUser.photoURL.slice(0, 512)
      : '';

  let existsSnap = false;
  try {
    const snap = await getDoc(userRef);
    existsSnap = snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  if (!existsSnap) {
    try {
      const payload: Record<string, any> = {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        displayName: safeDisplayName,
        provider: 'google',
        emailVerified: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (safePhotoUrl) payload.photoURL = safePhotoUrl;
      await setDoc(userRef, payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, userPath);
    }
  } else {
    try {
      const patch: Record<string, any> = {
        email: firebaseUser.email,
        displayName: safeDisplayName,
        emailVerified: true,
        updatedAt: serverTimestamp(),
      };
      if (safePhotoUrl) patch.photoURL = safePhotoUrl;
      await updateDoc(userRef, patch);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, userPath);
    }
  }
}

export async function syncUserProfileToFirestore(appUser: User): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser?.uid || !fbUser.emailVerified || !isFirestoreConfigured()) return;
  await ensureFirebaseReady();
  const userPath = `users/${fbUser.uid}`;
  const userRef = doc(_db, 'users', fbUser.uid);

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await syncGoogleUserProfileToFirestore(fbUser);
    }
    const safeAvatar = await fitImageDataUrlForFirestore(appUser.avatar || '', 180000, 480);
    const appProfile: Record<string, any> = {
      name: String(appUser.name || fbUser.displayName || 'مستخدم جديد').trim().slice(0, 80),
      avatar: safeAvatar,
      country: String(appUser.country || '').trim().slice(0, 80),
      gender: String(appUser.gender || '').trim().slice(0, 20),
      bio: String(appUser.bio || '').trim().slice(0, 300),
      birthDate: String(appUser.birthDate || '').trim().slice(0, 30),
      hasCompletedProfile: Boolean(appUser.hasCompletedProfile),
      coins: toSafeInt(appUser.coins ?? appUser.gifts ?? 0, 0),
      level: toSafeInt(appUser.level ?? 1, 1),
      vipLevel: toSafeInt(appUser.vipLevel ?? 0, 0),
      wealthXp: toSafeInt(appUser.wealthXp ?? 0, 0),
      charismaXp: toSafeInt(appUser.charismaXp ?? 0, 0),
      equippedFrameId: appUser.equippedFrameId ? String(appUser.equippedFrameId).slice(0, 128) : null,
      equippedEntranceId: appUser.equippedEntranceId ? String(appUser.equippedEntranceId).slice(0, 128) : null,
      equippedBubbleId: appUser.equippedBubbleId ? String(appUser.equippedBubbleId).slice(0, 128) : null,
      equippedBackgroundId: appUser.equippedBackgroundId ? String(appUser.equippedBackgroundId).slice(0, 128) : null,
      ownedFrameIds: Array.isArray(appUser.ownedFrameIds) ? appUser.ownedFrameIds.slice(0, 100).map(String) : [],
      ownedEntranceIds: Array.isArray(appUser.ownedEntranceIds) ? appUser.ownedEntranceIds.slice(0, 100).map(String) : [],
      ownedBubbleIds: Array.isArray(appUser.ownedBubbleIds) ? appUser.ownedBubbleIds.slice(0, 100).map(String) : [],
      ownedBackgroundIds: Array.isArray(appUser.ownedBackgroundIds) ? appUser.ownedBackgroundIds.slice(0, 100).map(String) : [],
      followingIds: Array.isArray(appUser.followingIds) ? appUser.followingIds.slice(0, 500).map((n) => toSafeInt(n)).filter((n) => n > 0) : [],
      blockedUserIds: Array.isArray(appUser.blockedUserIds) ? appUser.blockedUserIds.slice(0, 500).map((n) => toSafeInt(n)).filter((n) => n > 0) : [],
    };
    const updatePayload: Record<string, any> = {
      appProfile,
      updatedAt: serverTimestamp(),
    };
    if (appUser.id && Number(appUser.id) > 0) {
      updatePayload.lionUserId = toSafeInt(appUser.id);
    }
    await updateDoc(userRef, updatePayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, userPath);
  }
}

export async function loadUserProfileFromFirestore(uid: string): Promise<Partial<User> | null> {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid || !auth.currentUser.emailVerified || !isFirestoreConfigured()) return null;
  await ensureFirebaseReady();
  const userPath = `users/${uid}`;
  try {
    const snap = await getDoc(doc(_db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    const prof = data?.appProfile;
    if (!prof || typeof prof !== 'object') return null;
    return {
      ...(data?.lionUserId ? { id: Number(data.lionUserId) } : {}),
      ...(prof.name ? { name: prof.name } : {}),
      ...(prof.avatar ? { avatar: prof.avatar } : {}),
      ...(prof.country ? { country: prof.country } : {}),
      ...(prof.gender ? { gender: prof.gender } : {}),
      ...(prof.bio ? { bio: prof.bio } : {}),
      ...(prof.birthDate ? { birthDate: prof.birthDate } : {}),
      ...(typeof prof.hasCompletedProfile === 'boolean' ? { hasCompletedProfile: prof.hasCompletedProfile } : {}),
      ...(typeof prof.coins === 'number' ? { coins: prof.coins, gifts: prof.coins, fishingCoins: prof.coins, fruitCoins: prof.coins } : {}),
      ...(typeof prof.level === 'number' ? { level: prof.level } : {}),
      ...(typeof prof.vipLevel === 'number' ? { vipLevel: prof.vipLevel } : {}),
      ...(typeof prof.wealthXp === 'number' ? { wealthXp: prof.wealthXp } : {}),
      ...(typeof prof.charismaXp === 'number' ? { charismaXp: prof.charismaXp } : {}),
      equippedFrameId: prof.equippedFrameId ?? null,
      equippedEntranceId: prof.equippedEntranceId ?? null,
      equippedBubbleId: prof.equippedBubbleId ?? null,
      equippedBackgroundId: prof.equippedBackgroundId ?? null,
      ...(Array.isArray(prof.ownedFrameIds) ? { ownedFrameIds: prof.ownedFrameIds } : {}),
      ...(Array.isArray(prof.ownedEntranceIds) ? { ownedEntranceIds: prof.ownedEntranceIds } : {}),
      ...(Array.isArray(prof.ownedBubbleIds) ? { ownedBubbleIds: prof.ownedBubbleIds } : {}),
      ...(Array.isArray(prof.ownedBackgroundIds) ? { ownedBackgroundIds: prof.ownedBackgroundIds } : {}),
      ...(Array.isArray(prof.followingIds) ? { followingIds: prof.followingIds } : {}),
      ...(Array.isArray(prof.blockedUserIds) ? { blockedUserIds: prof.blockedUserIds } : {}),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }
}

export interface CloudSnapshot {
  theme?: string;
  banners: Banner[];
  customButtons: any[];
  customEmojis: any[];
  customEntrances: StoreEntranceItem[];
  rooms: Room[];
  moments: MomentPost[];
}

let cloudSnapshotPromise: Promise<CloudSnapshot | null> | null = null;
const CLOUD_SNAPSHOT_CACHE_KEY = 'lion_cloud_snapshot_cache_v1';
const CLOUD_SNAPSHOT_CACHE_TTL_MS = 30 * 60 * 1000;

export function loadCloudSnapshotOnce(): Promise<CloudSnapshot | null> {
  if (cloudSnapshotPromise) return cloudSnapshotPromise;
  if (!isFirestoreConfigured()) return Promise.resolve(null);

  try {
    const rawCached = localStorage.getItem(CLOUD_SNAPSHOT_CACHE_KEY);
    if (rawCached) {
      const parsed = JSON.parse(rawCached) as { ts?: number; data?: CloudSnapshot };
      if (parsed?.data && typeof parsed.ts === 'number' && Date.now() - parsed.ts < CLOUD_SNAPSHOT_CACHE_TTL_MS) {
        cloudSnapshotPromise = Promise.resolve(parsed.data);
        return cloudSnapshotPromise;
      }
    }
  } catch {
    // Ignore storage parse errors
  }

  cloudSnapshotPromise = (async () => {
    try {
      await ensureFirebaseReady();
      const [
        themeSnap,
        bannersSnap,
        buttonsSnap,
        emojisSnap,
        entrancesSnap,
        roomsSnap,
        momentsSnap,
      ] = await Promise.all([
        getDoc(doc(_db, 'app_config', 'theme')).catch(() => null),
        getDocs(query(collection(_db, 'banners'), where('isPublic', '==', true), limit(25))).catch(() => null),
        getDocs(query(collection(_db, 'custom_buttons'), where('isPublic', '==', true), limit(30))).catch(() => null),
        getDocs(query(collection(_db, 'custom_emojis'), where('isPublic', '==', true), limit(60))).catch(() => null),
        getDocs(query(collection(_db, 'custom_entrances'), where('isPublic', '==', true), limit(40))).catch(() => null),
        getDocs(query(collection(_db, 'rooms'), where('isPublic', '==', true), limit(60))).catch(() => null),
        getDocs(query(collection(_db, 'moments'), where('isPublic', '==', true), limit(60))).catch(() => null),
      ]);

      const theme = themeSnap && themeSnap.exists() ? String(themeSnap.data()?.theme || '').trim() || undefined : undefined;

      const banners: Banner[] = bannersSnap
        ? bannersSnap.docs
            .map((d) => {
              const v = d.data();
              return {
                id: String(v.id || d.id),
                image: String(v.image || ''),
                ...(v.title ? { title: String(v.title) } : {}),
                ...(v.link ? { link: String(v.link) } : {}),
                _sortOrder: Number(v.sortOrder ?? 0),
              };
            })
            .filter((b) => Boolean(b.image))
            .sort((a, b) => a._sortOrder - b._sortOrder)
            .map(({ _sortOrder: _so, ...rest }) => rest)
        : [];

      const customButtons: any[] = buttonsSnap
        ? buttonsSnap.docs
            .map((d) => {
              const v = d.data();
              return {
                id: String(v.id || d.id),
                name: String(v.name || ''),
                image: String(v.image || ''),
                ...(v.actionUrl ? { actionUrl: String(v.actionUrl) } : {}),
                _sortOrder: Number(v.sortOrder ?? 0),
              };
            })
            .filter((b) => Boolean(b.name && b.image))
            .sort((a, b) => a._sortOrder - b._sortOrder)
            .map(({ _sortOrder: _so, ...rest }) => rest)
        : [];

      const customEmojis: any[] = emojisSnap
        ? emojisSnap.docs
            .map((d) => {
              const v = d.data();
              return {
                id: String(v.id || d.id),
                name: String(v.name || ''),
                svg: String(v.svg || ''),
                ...(v.staticSvg ? { staticSvg: String(v.staticSvg) } : {}),
                duration: Number(v.duration ?? 3500),
                ...(v.category ? { category: String(v.category) } : {}),
              };
            })
            .filter((e) => Boolean(e.name && e.svg) && !isLegacyDefaultEmojiId(e.id, e.category))
        : [];

      const customEntrances: StoreEntranceItem[] = entrancesSnap
        ? entrancesSnap.docs
            .map((d) => {
              const v = d.data();
              return {
                id: String(v.id || d.id),
                name: String(v.name || ''),
                videoUrl: String(v.videoUrl || ''),
                ...(v.previewImage ? { previewImage: String(v.previewImage) } : {}),
                price: Number(v.price ?? 0),
                durationDays: Number(v.durationDays ?? 7),
                ...(v.videoEffect ? { videoEffect: v.videoEffect } : {}),
              } as StoreEntranceItem;
            })
            .filter((e) => Boolean(e.name && e.videoUrl))
        : [];

      const rooms: Room[] = roomsSnap
        ? roomsSnap.docs
            .map((d) => {
              const v = d.data();
              return {
                id: Number(v.id),
                name: String(v.name || ''),
                description: String(v.description || ''),
                mode: String(v.mode || 'دردشة الأصدقاء'),
                image: String(v.image || ''),
                background: String(v.background || '/assets/aistudio/image_d579b94b.webp'),
                ownerId: Number(v.ownerId || 0),
                ...(v.maxSeats ? { maxSeats: Number(v.maxSeats) } : {}),
                ...(v.country ? { country: String(v.country) } : {}),
                ...(v.levelBadge ? { levelBadge: Number(v.levelBadge) } : {}),
                ...(typeof v.isLocked === 'boolean' ? { isLocked: v.isLocked } : {}),
                ...(v.lockReason ? { lockReason: String(v.lockReason) } : {}),
                ...(typeof v.freeMicMode === 'boolean' ? { freeMicMode: v.freeMicMode } : {}),
              } as Room;
            })
            .filter((r) => Boolean(r.id > 0 && r.name && r.image))
        : [];

      const moments: MomentPost[] = momentsSnap
        ? momentsSnap.docs
            .map((d) => {
              const v = d.data();
              return {
                id: String(v.id || d.id),
                authorId: Number(v.authorId || 0),
                authorName: String(v.authorName || ''),
                authorAvatar: String(v.authorAvatar || ''),
                ...(typeof v.authorVipLevel === 'number' ? { authorVipLevel: v.authorVipLevel } : {}),
                ...(typeof v.authorLevel === 'number' ? { authorLevel: v.authorLevel } : {}),
                ...(v.authorCountry ? { authorCountry: String(v.authorCountry) } : {}),
                text: String(v.text || ''),
                ...(v.imageUrl ? { imageUrl: String(v.imageUrl) } : {}),
                ...(v.roomId ? { roomId: Number(v.roomId) } : {}),
                ...(v.roomName ? { roomName: String(v.roomName) } : {}),
                likes: Array.isArray(v.likes) ? v.likes.map(Number) : [],
                comments: Array.isArray(v.comments) ? v.comments : [],
                createdAt: Number(v.createdAtMs || Date.now()),
              } as MomentPost;
            })
            .sort((a, b) => Number(b.createdAt) - Number(a.createdAt))
        : [];

      const snapshot: CloudSnapshot = {
        theme,
        banners,
        customButtons,
        customEmojis,
        customEntrances,
        rooms,
        moments,
      };
      try {
        localStorage.setItem(CLOUD_SNAPSHOT_CACHE_KEY, JSON.stringify({ ts: Date.now(), data: snapshot }));
      } catch {
        // Ignore quota errors on localStorage
      }
      return snapshot;
    } catch (err) {
      console.warn('[Firestore Cloud Load]:', err);
      return null;
    }
  })();

  return cloudSnapshotPromise;
}

let lastSyncedTheme = '';

export async function syncThemeToFirestore(theme: string): Promise<void> {
  if (!isFirestoreConfigured() || !isCurrentFirebaseAdmin()) return;
  const safeTheme = String(theme || '').trim().replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 40);
  if (!safeTheme || safeTheme === lastSyncedTheme) return;
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  await ensureFirebaseReady();
  const path = 'app_config/theme';
  try {
    await setDoc(doc(_db, 'app_config', 'theme'), {
      key: 'theme',
      theme: safeTheme,
      isPublic: true,
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
    lastSyncedTheme = safeTheme;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncBannersToFirestore(nextBanners: Banner[], prevBanners: Banner[] = []): Promise<void> {
  if (!isFirestoreConfigured() || !isCurrentFirebaseAdmin()) return;
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  await ensureFirebaseReady();

  const prevMap = new Map(prevBanners.map((b) => [toSafeFirestoreId(b.id), b]));
  const nextIds = new Set(nextBanners.map((b) => toSafeFirestoreId(b.id)));

  for (const prev of prevBanners) {
    const pid = toSafeFirestoreId(prev.id);
    if (!nextIds.has(pid)) {
      const path = `banners/${pid}`;
      try {
        await deleteDoc(doc(_db, 'banners', pid));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }
  }

  for (let i = 0; i < nextBanners.length; i++) {
    const b = nextBanners[i];
    const bid = toSafeFirestoreId(b.id);
    const old = prevMap.get(bid);
    if (old && old.image === b.image && (old.title || '') === (b.title || '') && (old.link || '') === (b.link || '')) {
      continue;
    }
    const safeImage = await fitImageDataUrlForFirestore(b.image, 350000, 900);
    if (!safeImage) continue;
    const path = `banners/${bid}`;
    try {
      const existingSnap = await getDoc(doc(_db, 'banners', bid));
      const payload: Record<string, any> = {
        id: bid,
        image: safeImage,
        ...(b.title?.trim() ? { title: b.title.trim().slice(0, 120) } : {}),
        ...(b.link?.trim() ? { link: b.link.trim().slice(0, 512) } : {}),
        sortOrder: i,
        isPublic: true,
        updatedAt: serverTimestamp(),
      };
      if (!existingSnap.exists()) {
        payload.createdByUid = uid;
        payload.createdAt = serverTimestamp();
        await setDoc(doc(_db, 'banners', bid), payload);
      } else {
        await updateDoc(doc(_db, 'banners', bid), payload);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }
}

export async function syncCustomButtonsToFirestore(nextButtons: any[], prevButtons: any[] = []): Promise<void> {
  if (!isFirestoreConfigured() || !isCurrentFirebaseAdmin()) return;
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  await ensureFirebaseReady();

  const prevMap = new Map(prevButtons.map((b) => [toSafeFirestoreId(b.id), b]));
  const nextIds = new Set(nextButtons.map((b) => toSafeFirestoreId(b.id)));

  for (const prev of prevButtons) {
    const pid = toSafeFirestoreId(prev.id);
    if (!nextIds.has(pid)) {
      const path = `custom_buttons/${pid}`;
      try {
        await deleteDoc(doc(_db, 'custom_buttons', pid));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }
  }

  for (let i = 0; i < nextButtons.length; i++) {
    const b = nextButtons[i];
    if (!b?.name || !b?.image) continue;
    const bid = toSafeFirestoreId(b.id);
    const old = prevMap.get(bid);
    if (old && old.name === b.name && old.image === b.image && (old.actionUrl || '') === (b.actionUrl || '')) {
      continue;
    }
    const safeImage = await fitImageDataUrlForFirestore(String(b.image), 250000, 320);
    if (!safeImage) continue;
    const path = `custom_buttons/${bid}`;
    try {
      const existingSnap = await getDoc(doc(_db, 'custom_buttons', bid));
      const payload: Record<string, any> = {
        id: bid,
        name: String(b.name).trim().slice(0, 80),
        image: safeImage,
        ...(b.actionUrl ? { actionUrl: String(b.actionUrl).trim().slice(0, 512) } : {}),
        sortOrder: i,
        isPublic: true,
        updatedAt: serverTimestamp(),
      };
      if (!existingSnap.exists()) {
        payload.createdByUid = uid;
        payload.createdAt = serverTimestamp();
        await setDoc(doc(_db, 'custom_buttons', bid), payload);
      } else {
        await updateDoc(doc(_db, 'custom_buttons', bid), payload);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }
}

export async function syncCustomEmojisToFirestore(nextEmojis: any[], prevEmojis: any[] = []): Promise<void> {
  if (!isFirestoreConfigured() || !isCurrentFirebaseAdmin()) return;
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  await ensureFirebaseReady();

  const customNext = nextEmojis.filter((e) => String(e?.id || '').startsWith('emoji_'));
  const customPrev = prevEmojis.filter((e) => String(e?.id || '').startsWith('emoji_'));
  const prevMap = new Map(customPrev.map((e) => [toSafeFirestoreId(e.id), e]));
  const nextIds = new Set(customNext.map((e) => toSafeFirestoreId(e.id)));

  for (const prev of customPrev) {
    const pid = toSafeFirestoreId(prev.id);
    if (!nextIds.has(pid)) {
      const path = `custom_emojis/${pid}`;
      try {
        await deleteDoc(doc(_db, 'custom_emojis', pid));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }
  }

  for (const em of customNext) {
    if (!em?.name || !em?.svg) continue;
    const eid = toSafeFirestoreId(em.id);
    const old = prevMap.get(eid);
    if (old && old.name === em.name && old.svg === em.svg && (old.category || '') === (em.category || '')) {
      continue;
    }
    const safeSvg = String(em.svg).slice(0, 120000);
    const path = `custom_emojis/${eid}`;
    try {
      const existingSnap = await getDoc(doc(_db, 'custom_emojis', eid));
      const payload: Record<string, any> = {
        id: eid,
        name: String(em.name).trim().slice(0, 60),
        svg: safeSvg,
        ...(em.staticSvg ? { staticSvg: String(em.staticSvg).slice(0, 120000) } : {}),
        duration: toSafeInt(em.duration ?? 3500, 3500),
        ...(em.category ? { category: String(em.category).slice(0, 40) } : {}),
        isPublic: true,
        updatedAt: serverTimestamp(),
      };
      if (!existingSnap.exists()) {
        payload.createdByUid = uid;
        payload.createdAt = serverTimestamp();
        await setDoc(doc(_db, 'custom_emojis', eid), payload);
      } else {
        await updateDoc(doc(_db, 'custom_emojis', eid), payload);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }
}

export async function syncCustomEntrancesToFirestore(
  nextEntrances: StoreEntranceItem[],
  prevEntrances: StoreEntranceItem[] = []
): Promise<void> {
  if (!isFirestoreConfigured() || !isCurrentFirebaseAdmin()) return;
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  await ensureFirebaseReady();

  const prevMap = new Map(prevEntrances.map((e) => [toSafeFirestoreId(e.id), e]));
  const nextIds = new Set(nextEntrances.map((e) => toSafeFirestoreId(e.id)));

  for (const prev of prevEntrances) {
    const pid = toSafeFirestoreId(prev.id);
    if (!nextIds.has(pid)) {
      const path = `custom_entrances/${pid}`;
      try {
        await deleteDoc(doc(_db, 'custom_entrances', pid));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }
  }

  for (const item of nextEntrances) {
    if (!item?.name || !item?.videoUrl) continue;
    const eid = toSafeFirestoreId(item.id);
    const old = prevMap.get(eid);
    if (
      old &&
      old.name === item.name &&
      old.videoUrl === item.videoUrl &&
      old.price === item.price &&
      (old.previewImage || '') === (item.previewImage || '')
    ) {
      continue;
    }
    const safePreview = item.previewImage
      ? await fitImageDataUrlForFirestore(item.previewImage, 250000, 420)
      : '';
    const path = `custom_entrances/${eid}`;
    try {
      const existingSnap = await getDoc(doc(_db, 'custom_entrances', eid));
      const payload: Record<string, any> = {
        id: eid,
        name: String(item.name).trim().slice(0, 80),
        videoUrl: String(item.videoUrl).trim().slice(0, 512),
        ...(safePreview ? { previewImage: safePreview } : {}),
        price: Math.max(0, toSafeInt(item.price, 0)),
        durationDays: Math.max(1, toSafeInt(item.durationDays ?? 7, 7)),
        ...(item.videoEffect && typeof item.videoEffect === 'object' ? { videoEffect: item.videoEffect } : {}),
        isPublic: true,
        updatedAt: serverTimestamp(),
      };
      if (!existingSnap.exists()) {
        payload.createdByUid = uid;
        payload.createdAt = serverTimestamp();
        await setDoc(doc(_db, 'custom_entrances', eid), payload);
      } else {
        await updateDoc(doc(_db, 'custom_entrances', eid), payload);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }
}

export async function syncRoomCreateToFirestore(room: Room): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified || !isFirestoreConfigured()) return;
  await ensureFirebaseReady();
  const rid = toSafeFirestoreId(room.id);
  const path = `rooms/${rid}`;
  const safeImage = await fitImageDataUrlForFirestore(room.image, 300000, 480);
  const safeBg = await fitImageDataUrlForFirestore(
    room.background || '/assets/aistudio/image_d579b94b.webp',
    400000,
    720
  );
  if (!safeImage || !safeBg) return;

  try {
    await setDoc(doc(_db, 'rooms', rid), {
      id: toSafeInt(room.id),
      name: String(room.name || 'غرفة صوتية').trim().slice(0, 80),
      description: String(room.description || 'أهلاً بكم').trim().slice(0, 300),
      mode: String(room.mode || 'دردشة الأصدقاء').trim().slice(0, 40),
      image: safeImage,
      background: safeBg,
      ownerId: toSafeInt(room.ownerId, 1),
      ownerUid: uid,
      ...(room.maxSeats ? { maxSeats: Math.min(32, Math.max(2, toSafeInt(room.maxSeats, 8))) } : {}),
      ...(room.country ? { country: String(room.country).trim().slice(0, 80) } : {}),
      ...(room.levelBadge ? { levelBadge: toSafeInt(room.levelBadge, 1) } : {}),
      ...(typeof room.isLocked === 'boolean' ? { isLocked: room.isLocked } : {}),
      ...(room.lockReason ? { lockReason: String(room.lockReason).trim().slice(0, 160) } : {}),
      ...(typeof room.freeMicMode === 'boolean' ? { freeMicMode: room.freeMicMode } : {}),
      isPublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncRoomsDiffToFirestore(nextRooms: Room[], prevRooms: Room[]): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified || !isFirestoreConfigured()) return;
  await ensureFirebaseReady();

  const isAdmin = isCurrentFirebaseAdmin();
  const prevMap = new Map(prevRooms.map((r) => [toSafeFirestoreId(r.id), r]));
  const nextIds = new Set(nextRooms.map((r) => toSafeFirestoreId(r.id)));

  for (const prev of prevRooms) {
    const pid = toSafeFirestoreId(prev.id);
    if (!nextIds.has(pid)) {
      const path = `rooms/${pid}`;
      try {
        const snap = await getDoc(doc(_db, 'rooms', pid));
        if (snap.exists() && (isAdmin || snap.data()?.ownerUid === uid)) {
          await deleteDoc(doc(_db, 'rooms', pid));
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    }
  }

  for (const r of nextRooms) {
    const rid = toSafeFirestoreId(r.id);
    const old = prevMap.get(rid);
    if (
      old &&
      old.name === r.name &&
      old.description === r.description &&
      old.mode === r.mode &&
      old.image === r.image &&
      (old.background || '') === (r.background || '') &&
      old.maxSeats === r.maxSeats &&
      (old.country || '') === (r.country || '') &&
      Boolean(old.isLocked) === Boolean(r.isLocked) &&
      (old.lockReason || '') === (r.lockReason || '') &&
      Boolean(old.freeMicMode) === Boolean(r.freeMicMode)
    ) {
      continue;
    }

    const path = `rooms/${rid}`;
    try {
      const snap = await getDoc(doc(_db, 'rooms', rid));
      if (!snap.exists()) {
        await syncRoomCreateToFirestore(r);
      } else {
        const existingOwnerUid = snap.data()?.ownerUid;
        if (!isAdmin && existingOwnerUid !== uid) continue;
        const safeImage = await fitImageDataUrlForFirestore(r.image, 300000, 480);
        const safeBg = await fitImageDataUrlForFirestore(
          r.background || '/assets/aistudio/image_d579b94b.webp',
          400000,
          720
        );
        if (!safeImage || !safeBg) continue;
        await updateDoc(doc(_db, 'rooms', rid), {
          name: String(r.name || 'غرفة صوتية').trim().slice(0, 80),
          description: String(r.description || 'أهلاً بكم').trim().slice(0, 300),
          mode: String(r.mode || 'دردشة الأصدقاء').trim().slice(0, 40),
          image: safeImage,
          background: safeBg,
          ...(r.maxSeats ? { maxSeats: Math.min(32, Math.max(2, toSafeInt(r.maxSeats, 8))) } : {}),
          ...(r.country ? { country: String(r.country).trim().slice(0, 80) } : {}),
          ...(r.levelBadge ? { levelBadge: toSafeInt(r.levelBadge, 1) } : {}),
          ...(typeof r.isLocked === 'boolean' ? { isLocked: r.isLocked } : {}),
          ...(r.lockReason ? { lockReason: String(r.lockReason).trim().slice(0, 160) } : {}),
          ...(typeof r.freeMicMode === 'boolean' ? { freeMicMode: r.freeMicMode } : {}),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }
}

export async function syncMomentCreateToFirestore(moment: MomentPost): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified || !isFirestoreConfigured()) return;
  await ensureFirebaseReady();
  const mid = toSafeFirestoreId(moment.id);
  const path = `moments/${mid}`;
  const safeAvatar = await fitImageDataUrlForFirestore(moment.authorAvatar || '', 180000, 220);
  const safeImageUrl = moment.imageUrl
    ? await fitImageDataUrlForFirestore(moment.imageUrl, 450000, 800)
    : '';
  try {
    await setDoc(doc(_db, 'moments', mid), {
      id: mid,
      authorId: toSafeInt(moment.authorId, 1),
      authorUid: uid,
      authorName: String(moment.authorName || 'عضو').trim().slice(0, 80),
      ...(safeAvatar ? { authorAvatar: safeAvatar } : {}),
      ...(typeof moment.authorVipLevel === 'number' ? { authorVipLevel: toSafeInt(moment.authorVipLevel) } : {}),
      ...(typeof moment.authorLevel === 'number' ? { authorLevel: toSafeInt(moment.authorLevel) } : {}),
      ...(moment.authorCountry ? { authorCountry: String(moment.authorCountry).trim().slice(0, 80) } : {}),
      text: String(moment.text || '').trim().slice(0, 600),
      ...(safeImageUrl ? { imageUrl: safeImageUrl } : {}),
      ...(moment.roomId ? { roomId: toSafeInt(moment.roomId) } : {}),
      ...(moment.roomName ? { roomName: String(moment.roomName).trim().slice(0, 80) } : {}),
      likes: [],
      comments: [],
      isPublic: true,
      createdAtMs: toSafeInt(moment.createdAt || Date.now()),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncMomentLikesToFirestore(postId: string, likes: number[]): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified || !isFirestoreConfigured()) return;
  await ensureFirebaseReady();
  const mid = toSafeFirestoreId(postId);
  const path = `moments/${mid}`;
  try {
    const snap = await getDoc(doc(_db, 'moments', mid));
    if (!snap.exists()) return;
    await updateDoc(doc(_db, 'moments', mid), {
      likes: likes.slice(0, 200).map((x) => toSafeInt(x)).filter((x) => x > 0),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncMomentCommentsToFirestore(postId: string, comments: MomentComment[]): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified || !isFirestoreConfigured()) return;
  await ensureFirebaseReady();
  const mid = toSafeFirestoreId(postId);
  const path = `moments/${mid}`;
  try {
    const snap = await getDoc(doc(_db, 'moments', mid));
    if (!snap.exists()) return;
    const cleaned = comments.slice(-60).map((c) => ({
      id: String(c.id || `mc-${Date.now()}`).slice(0, 64),
      userId: toSafeInt(c.userId, 1),
      userName: String(c.userName || 'عضو').slice(0, 80),
      userAvatar: String(c.userAvatar || '').slice(0, 512),
      text: String(c.text || '').slice(0, 300),
      ts: toSafeInt(c.ts || Date.now()),
    }));
    await updateDoc(doc(_db, 'moments', mid), {
      comments: cleaned,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteMomentFromFirestore(postId: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !auth.currentUser?.emailVerified || !isFirestoreConfigured()) return;
  await ensureFirebaseReady();
  const mid = toSafeFirestoreId(postId);
  const path = `moments/${mid}`;
  try {
    const snap = await getDoc(doc(_db, 'moments', mid));
    if (!snap.exists()) return;
    if (!isCurrentFirebaseAdmin() && snap.data()?.authorUid !== uid) return;
    await deleteDoc(doc(_db, 'moments', mid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function backupAllStateToFirestore(params: {
  theme: string;
  banners: Banner[];
  customButtons: any[];
  customEmojis: any[];
  customEntrances: StoreEntranceItem[];
  rooms: Room[];
}): Promise<{ ok: boolean; reason?: string }> {
  if (!isFirestoreConfigured()) return { ok: false, reason: 'missing_config' };
  if (!isCurrentFirebaseVerifiedUser()) return { ok: false, reason: 'not_signed_in' };

  const isAdmin = isCurrentFirebaseAdmin();
  const tasks: Array<{ name: string; run: () => Promise<void> }> = [];
  if (isAdmin) {
    tasks.push(
      { name: 'theme', run: () => syncThemeToFirestore(params.theme) },
      { name: 'banners', run: () => syncBannersToFirestore(params.banners, []) },
      { name: 'custom_buttons', run: () => syncCustomButtonsToFirestore(params.customButtons, []) },
      { name: 'custom_emojis', run: () => syncCustomEmojisToFirestore(params.customEmojis, []) },
      { name: 'custom_entrances', run: () => syncCustomEntrancesToFirestore(params.customEntrances, []) }
    );
  }
  tasks.push({ name: 'rooms', run: () => syncRoomsDiffToFirestore(params.rooms, []) });

  const failed: string[] = [];
  for (const task of tasks) {
    try {
      await task.run();
    } catch (err) {
      failed.push(task.name);
      console.warn(`[Cloud Backup] Step "${task.name}" failed:`, err);
    }
  }

  if (failed.length === tasks.length) {
    return { ok: false, reason: `all_failed:${failed.join(',')}` };
  }
  if (failed.length > 0) {
    return { ok: true, reason: `partial:${failed.join(',')}` };
  }
  return { ok: true };
}

export interface GooglePopupAuthResult {
  idToken: string;
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
}

async function finalizeFirebaseGoogleUser(
  firebaseUser: FirebaseUser
): Promise<GooglePopupAuthResult> {
  const idToken = await firebaseUser.getIdToken(true);
  void syncGoogleUserProfileToFirestore(firebaseUser).catch((err) => {
    console.warn('[Firestore Google Profile Sync]:', err);
  });
  return {
    idToken,
    uid: firebaseUser.uid,
    email: (firebaseUser.email || '').trim().toLowerCase(),
    displayName: (firebaseUser.displayName || '').trim(),
    photoURL: (firebaseUser.photoURL || '').trim(),
  };
}

export async function signInWithGoogleIdTokenCredential(
  googleIdToken: string
): Promise<GooglePopupAuthResult> {
  await ensureFirebaseReady();
  const credential = _authMod.GoogleAuthProvider.credential(googleIdToken);
  const userCred = await _authMod.signInWithCredential(_realAuth, credential);
  return finalizeFirebaseGoogleUser(userCred.user);
}

let gsiScriptPromise: Promise<boolean> | null = null;

function ensureGoogleIdentityScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if ((window as any).google?.accounts?.id) return Promise.resolve(true);
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src^="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean((window as any).google?.accounts?.id)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(Boolean((window as any).google?.accounts?.id));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
}

function isFedCmOneTapAllowed(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const policy = (document as any).permissionsPolicy || (document as any).featurePolicy;
    if (policy && typeof policy.allowsFeature === 'function') {
      if (!policy.allowsFeature('identity-credentials-get')) {
        return false;
      }
    } else if (window.self !== window.top) {
      return false;
    }
    if (typeof navigator === 'undefined' || !navigator.credentials) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function promptGoogleOneTapInPlace(
  onSuccess: (result: GooglePopupAuthResult) => void
): Promise<() => void> {
  const clientId = String((firebaseConfig as any)?.oAuthClientId || '').trim();
  if (!clientId || !isFedCmOneTapAllowed()) return () => {};

  const loaded = await ensureGoogleIdentityScript();
  const gsiId = (window as any)?.google?.accounts?.id;
  if (!loaded || !gsiId) return () => {};

  // FedCM allows only one navigator.credentials.get at a time; skip if a prompt is live
  if ((promptGoogleOneTapInPlace as any)._active) return () => {};
  (promptGoogleOneTapInPlace as any)._active = true;

  let cancelled = false;
  const supportsFedCm = typeof (window as any).IdentityCredential !== 'undefined';
  try {
    gsiId.initialize({
      client_id: clientId,
      use_fedcm_for_prompt: supportsFedCm,
      itp_support: true,
      context: 'signin',
      callback: async (response: { credential?: string }) => {
        if (cancelled || !response?.credential) return;
        try {
          const res = await signInWithGoogleIdTokenCredential(response.credential);
          if (!cancelled) onSuccess(res);
        } catch {
          // User can still use the button popup fallback
        }
      },
    });
    gsiId.prompt();
  } catch {
    // Ignore if browser or iframe restricts One Tap
  }

  return () => {
    cancelled = true;
    (promptGoogleOneTapInPlace as any)._active = false;
    try {
      gsiId.cancel?.();
    } catch {}
  };
}

export function isNativeAndroidWebView(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  try {
    const ua = navigator.userAgent || '';
    return (
      /;\s*wv\)|Capacitor/i.test(ua) ||
      Boolean((window as any).Capacitor?.isNativePlatform?.())
    );
  } catch {
    return false;
  }
}

export async function signInWithGooglePopup(): Promise<GooglePopupAuthResult> {
  // Google blocks OAuth inside embedded Android WebViews (403 disallowed_useragent),
  // and Capacitor WebView does not display window.open() popups without custom native plumbing.
  // Fail fast with a clear typed error instead of leaving the login button spinning indefinitely.
  if (isNativeAndroidWebView()) {
    const err = new Error('Google sign-in popup is not supported inside embedded Android WebView');
    (err as any).code = 'auth/webview-not-supported';
    throw err;
  }

  const originalOpen = window.open.bind(window);
  let restored = false;
  let popupOpenedNull = false;
  const restoreWindowOpen = () => {
    if (!restored) {
      restored = true;
      window.open = originalOpen;
    }
  };

  window.open = function (
    url?: string | URL,
    target?: string,
    features?: string
  ): Window | null {
    try {
      const width = 420;
      const height = 580;
      const dualScreenLeft = window.screenLeft ?? window.screenX ?? 0;
      const dualScreenTop = window.screenTop ?? window.screenY ?? 0;
      const viewportWidth =
        window.outerWidth || document.documentElement.clientWidth || window.innerWidth || 1024;
      const viewportHeight =
        window.outerHeight || document.documentElement.clientHeight || window.innerHeight || 768;
      const left = Math.max(0, Math.round(dualScreenLeft + (viewportWidth - width) / 2));
      const top = Math.max(0, Math.round(dualScreenTop + (viewportHeight - height) / 2));
      const popupFeatures = `popup=yes,width=${width},height=${height},left=${left},top=${top},menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes`;
      const opened = originalOpen(url, target || 'lion_google_auth', popupFeatures || features);
      if (!opened) {
        popupOpenedNull = true;
      }
      return opened;
    } finally {
      restoreWindowOpen();
    }
  };

  await ensureFirebaseReady();
  const restoreTimer = window.setTimeout(restoreWindowOpen, 1500);
  try {
    const credential = await _authMod.signInWithPopup(_realAuth, _googleProvider);
    return finalizeFirebaseGoogleUser(credential.user);
  } catch (err: any) {
    if (popupOpenedNull && (!err?.code || err.code === 'auth/popup-closed-by-user')) {
      const blockedErr = new Error('Popup window was blocked or unavailable');
      (blockedErr as any).code = 'auth/popup-blocked';
      throw blockedErr;
    }
    throw err;
  } finally {
    window.clearTimeout(restoreTimer);
    restoreWindowOpen();
  }
}

export interface GoogleTokensResult extends GooglePopupAuthResult {
  googleIdToken: string;
}

export function hasNativeGoogleAuthBridge(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return typeof (window as any).LionNativeAuth?.openExternalAuth === 'function';
  } catch {
    return false;
  }
}

export function hasNativeGoogleSheetBridge(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const bridge = (window as any).LionNativeAuth;
    return typeof bridge?.signInWithGoogle === 'function';
  } catch {
    return false;
  }
}

export async function signInWithNativeGoogleSheet(): Promise<GooglePopupAuthResult> {
  const clientId = String((firebaseConfig as any)?.oAuthClientId || '').trim();
  const bridge = (window as any)?.LionNativeAuth;
  if (!clientId || typeof bridge?.signInWithGoogle !== 'function') {
    const err = new Error('Native Google account picker is unavailable');
    (err as any).code = 'auth/native-sheet-fallback';
    throw err;
  }

  const idToken = await new Promise<string>((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      window.removeEventListener('lion-native-google-auth', onEvent as EventListener);
      fn();
    };

    const onEvent = (ev: CustomEvent<{ ok?: boolean; idToken?: string; code?: string; message?: string; errorClass?: string; sha1?: string }>) => {
      const detail = ev?.detail || {};
      if (detail.ok && typeof detail.idToken === 'string' && detail.idToken.trim()) {
        finish(() => resolve(detail.idToken!.trim()));
        return;
      }
      if (detail.code === 'cancelled') {
        finish(() => {
          const err = new Error('تم إلغاء نافذة اختيار حساب جوجل');
          (err as any).code = 'auth/popup-closed-by-user';
          reject(err);
        });
        return;
      }
      if (detail.sha1 || detail.errorClass) {
        console.warn('[LionAuth] Native Google picker fallback:', {
          errorClass: detail.errorClass || '',
          message: detail.message || '',
          sha1: detail.sha1 || '',
        });
      }
      finish(() => {
        const err = new Error(detail.message || 'Native Google account picker failed');
        (err as any).code = 'auth/native-sheet-fallback';
        (err as any).sha1 = detail.sha1 || '';
        reject(err);
      });
    };

    const timer = window.setTimeout(() => {
      finish(() => {
        const err = new Error('Native Google account picker timed out');
        (err as any).code = 'auth/native-sheet-fallback';
        reject(err);
      });
    }, 60_000);

    window.addEventListener('lion-native-google-auth', onEvent as EventListener);
    try {
      bridge.signInWithGoogle(clientId);
    } catch (invokeErr: any) {
      finish(() => {
        const err = new Error(invokeErr?.message || 'Failed to invoke native Google account picker');
        (err as any).code = 'auth/native-sheet-fallback';
        reject(err);
      });
    }
  });

  return signInWithGoogleIdTokenCredential(idToken);
}

export async function signInWithGoogleAndGetTokens(): Promise<GoogleTokensResult> {
  await ensureFirebaseReady();
  const credential = await _authMod.signInWithPopup(_realAuth, _googleProvider);
  const googleCred = _authMod.GoogleAuthProvider.credentialFromResult(credential);
  const base = await finalizeFirebaseGoogleUser(credential.user);
  return {
    ...base,
    googleIdToken: (googleCred?.idToken || '').trim(),
  };
}

export interface NativeBrowserGoogleAuthOutcome {
  user: any;
  registeredUsers?: any[];
  googleIdToken?: string;
  token?: string;
}

export async function startNativeBrowserGoogleAuth(
  deviceId: string
): Promise<NativeBrowserGoogleAuthOutcome> {
  const initRes = await fetch('/api/auth/mobile-google/init', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deviceId }),
  });
  const initData = await initRes.json().catch(() => ({}));
  if (!initRes.ok || !initData?.state || !initData?.pollToken || !initData?.path) {
    const err = new Error(initData?.error || 'Failed to start Google sign-in');
    (err as any).code = 'auth/network-request-failed';
    throw err;
  }

  const state = String(initData.state);
  const pollToken = String(initData.pollToken);
  const authUrl = `${getApiServerOrigin()}${String(initData.path)}`;

  return await new Promise<NativeBrowserGoogleAuthOutcome>((resolve, reject) => {
    let settled = false;
    let exchanging = false;
    let pollTimer: number | null = null;
    let timeoutTimer: number | null = null;
    let dismissGraceTimer: number | null = null;

    const cleanup = () => {
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
      if (timeoutTimer !== null) {
        window.clearTimeout(timeoutTimer);
        timeoutTimer = null;
      }
      if (dismissGraceTimer !== null) {
        window.clearTimeout(dismissGraceTimer);
        dismissGraceTimer = null;
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if ((window as any).__lionHandleMobileAuthCallback === onDeepLinkCallback) {
        try {
          delete (window as any).__lionHandleMobileAuthCallback;
        } catch {
          (window as any).__lionHandleMobileAuthCallback = undefined;
        }
      }
    };

    const finishExchange = async (code?: string) => {
      if (settled || exchanging) return;
      exchanging = true;
      try {
        const exRes = await fetch('/api/auth/mobile-google/exchange', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ state, code: code || '', pollToken, deviceId }),
        });
        const exData = await exRes.json().catch(() => ({}));
        if (!exRes.ok || !exData?.user) {
          throw new Error(exData?.error || 'تعذر إتمام تسجيل الدخول عبر Google');
        }
        settled = true;
        cleanup();
        if (exData.googleIdToken && typeof exData.googleIdToken === 'string') {
          try {
            await signInWithGoogleIdTokenCredential(exData.googleIdToken);
          } catch {
            // Non-fatal: app session is already verified server-side
          }
        }
        resolve({
          user: exData.user,
          registeredUsers: Array.isArray(exData.registeredUsers) ? exData.registeredUsers : undefined,
          googleIdToken: exData.googleIdToken || '',
          ...(typeof exData.token === 'string' && exData.token.trim() ? { token: exData.token.trim() } : {}),
        });
      } catch (err) {
        if (!settled) {
          settled = true;
          cleanup();
          reject(err);
        }
      }
    };

    const checkStatus = async () => {
      if (settled || exchanging) return;
      try {
        const stRes = await fetch(
          `/api/auth/mobile-google/status?state=${encodeURIComponent(state)}&pollToken=${encodeURIComponent(pollToken)}`,
          { cache: 'no-store' }
        );
        const stData = await stRes.json().catch(() => ({}));
        if (stData?.status === 'ready') {
          await finishExchange();
        } else if (stData?.status === 'expired') {
          if (!settled) {
            settled = true;
            cleanup();
            const expErr = new Error('انتهت صلاحية جلسة تسجيل الدخول عبر Google، يرجى المحاولة مرة أخرى');
            (expErr as any).code = 'auth/popup-closed-by-user';
            reject(expErr);
          }
        }
      } catch {
        // Transient offline moment while app is backgrounded — ignore and retry
      }
    };

    const onDeepLinkCallback = (code: string, returnedState: string) => {
      if (settled) return;
      if (returnedState && returnedState !== state) return;
      void finishExchange(String(code || ''));
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        if (dismissGraceTimer !== null) {
          window.clearTimeout(dismissGraceTimer);
          dismissGraceTimer = null;
        }
        return;
      }
      if (document.visibilityState === 'visible' && !settled && !exchanging) {
        void checkStatus();
        if (dismissGraceTimer !== null) {
          window.clearTimeout(dismissGraceTimer);
        }
        dismissGraceTimer = window.setTimeout(async () => {
          if (settled || exchanging || document.visibilityState !== 'visible') return;
          await checkStatus();
          if (!settled && !exchanging) {
            settled = true;
            cleanup();
            const cancelErr = new Error('تم إلغاء نافذة تسجيل الدخول عبر Google');
            (cancelErr as any).code = 'auth/popup-closed-by-user';
            reject(cancelErr);
          }
        }, 2800);
      }
    };

    (window as any).__lionHandleMobileAuthCallback = onDeepLinkCallback;
    document.addEventListener('visibilitychange', onVisibilityChange);
    pollTimer = window.setInterval(() => {
      void checkStatus();
    }, 1500);
    timeoutTimer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        const timeoutErr = new Error('انتهى وقت انتظار تسجيل الدخول عبر Google');
        (timeoutErr as any).code = 'auth/popup-closed-by-user';
        reject(timeoutErr);
      }
    }, 180_000);

    try {
      (window as any).LionNativeAuth.openExternalAuth(authUrl);
    } catch {
      settled = true;
      cleanup();
      const openErr = new Error('تعذر فتح المتصفح لتسجيل الدخول عبر Google');
      (openErr as any).code = 'auth/popup-blocked';
      reject(openErr);
    }
  });
}

export async function linkFirebaseCloudGoogle(): Promise<GooglePopupAuthResult> {
  return signInWithGooglePopup();
}

export async function signOutFirebaseGoogle(): Promise<void> {
  try {
    if (!_realAuth || !_authMod) return;
    await _authMod.signOut(_realAuth);
  } catch {
    // Non-fatal if already signed out
  }
}

export function subscribeFirebaseAuth(
  onChange: (user: FirebaseUser | null) => void
): () => void {
  let active = true;
  let realUnsub: (() => void) | null = null;
  if (_realAuth && _authMod) {
    return _authMod.onAuthStateChanged(_realAuth, onChange);
  }
  onChange(null);
  void ensureFirebaseReady()
    .then(() => {
      if (!active || !_realAuth || !_authMod) return;
      realUnsub = _authMod.onAuthStateChanged(_realAuth, onChange);
    })
    .catch(() => {});
  return () => {
    active = false;
    try {
      realUnsub?.();
    } catch {}
  };
}
