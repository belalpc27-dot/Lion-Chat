export interface DiscoveredDeviceTrack {
  id: string;
  name: string;
  title: string;
  size: number;
  type: string;
  folder: string;
  durationSec?: number;
  coverDataUrl?: string;
  addedAt: number;
  file?: Blob;
  nativeUri?: string;
}

const DB_NAME = 'lion_device_music_v1';
const DB_VERSION = 1;
const TRACKS_STORE = 'tracks';
const HANDLES_STORE = 'dir_handles';

const AUDIO_EXTENSIONS = new Set([
  'mp3',
  'm4a',
  'aac',
  'wav',
  'ogg',
  'flac',
  'opus',
  'webm',
  '3gp',
  'amr',
]);

export function isAudioFileCandidate(file: { name: string; type?: string }): boolean {
  const mime = String(file.type || '').toLowerCase();
  if (mime.startsWith('audio/')) return true;
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  return AUDIO_EXTENSIONS.has(ext);
}

export function cleanTrackTitle(fileName: string): string {
  const stripped = fileName.replace(/\.[a-z0-9]{2,5}$/i, '').trim();
  return stripped || 'مقطع موسيقي';
}

export function formatTrackDuration(sec?: number): string {
  if (typeof sec !== 'number' || !Number.isFinite(sec) || sec <= 0) return '';
  const total = Math.round(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function supportsDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && typeof (window as any).showDirectoryPicker === 'function';
}

export function supportsWebkitDirectory(): boolean {
  if (typeof document === 'undefined') return false;
  const input = document.createElement('input');
  return 'webkitdirectory' in input;
}

function openMusicDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(TRACKS_STORE)) {
        db.createObjectStore(TRACKS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(HANDLES_STORE)) {
        db.createObjectStore(HANDLES_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open music DB'));
  });
}

function buildTrackId(name: string, size: number, folder: string): string {
  return `${folder}::${name}::${size}`;
}

const sessionDiscoveredTracksMap = new Map<string, DiscoveredDeviceTrack>();

export async function loadCachedDeviceTracks(): Promise<DiscoveredDeviceTrack[]> {
  // Purge any legacy persisted audio blobs from IndexedDB so songs are never permanently stored in the app
  try {
    const db = await openMusicDb();
    const tx = db.transaction(TRACKS_STORE, 'readwrite');
    tx.objectStore(TRACKS_STORE).clear();
  } catch {}
  const list = Array.from(sessionDiscoveredTracksMap.values());
  list.sort((a, b) => a.title.localeCompare(b.title, 'ar'));
  return list;
}

async function saveTracksToDb(tracks: DiscoveredDeviceTrack[]): Promise<void> {
  for (const trk of tracks) {
    sessionDiscoveredTracksMap.set(trk.id, trk);
  }
}

export async function removeDeviceTrack(id: string): Promise<void> {
  sessionDiscoveredTracksMap.delete(id);
}

export async function getSavedFolderNames(): Promise<string[]> {
  try {
    const db = await openMusicDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(HANDLES_STORE, 'readonly');
      const req = tx.objectStore(HANDLES_STORE).getAll();
      req.onsuccess = () => {
        const items = Array.isArray(req.result) ? req.result : [];
        resolve(items.map((it: any) => String(it?.name || 'مجلد الجهاز')).filter(Boolean));
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

async function saveDirectoryHandle(handle: any): Promise<void> {
  try {
    const db = await openMusicDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(HANDLES_STORE, 'readwrite');
      tx.objectStore(HANDLES_STORE).put({
        id: String(handle?.name || 'music_folder'),
        name: String(handle?.name || 'مجلد الجهاز'),
        handle,
        savedAt: Date.now(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {}
}

async function walkDirectoryHandle(
  dirHandle: any,
  folderPath: string,
  out: DiscoveredDeviceTrack[],
  depth = 0,
  limit = 400
): Promise<void> {
  if (depth > 5 || out.length >= limit) return;
  try {
    for await (const entry of dirHandle.values()) {
      if (out.length >= limit) break;
      if (entry.kind === 'file') {
        if (!isAudioFileCandidate({ name: entry.name })) continue;
        try {
          const file: File = await entry.getFile();
          if (file.size < 1024 || file.size > 34 * 1024 * 1024) continue;
          const id = buildTrackId(file.name, file.size, folderPath);
          out.push({
            id,
            name: file.name,
            title: cleanTrackTitle(file.name),
            size: file.size,
            type: file.type || 'audio/mpeg',
            folder: folderPath,
            addedAt: file.lastModified || Date.now(),
            file,
          });
        } catch {}
      } else if (entry.kind === 'directory') {
        const subName = `${folderPath}/${entry.name}`;
        await walkDirectoryHandle(entry, subName, out, depth + 1, limit);
      }
    }
  } catch {}
}

export async function linkAndScanDirectoryWithPicker(): Promise<{
  folderName: string;
  tracks: DiscoveredDeviceTrack[];
}> {
  const picker = (window as any).showDirectoryPicker;
  if (typeof picker !== 'function') {
    throw new Error('UNSUPPORTED_DIR_PICKER');
  }
  const dirHandle = await picker({
    id: 'lion_music_dir',
    mode: 'read',
    startIn: 'music',
  });
  await saveDirectoryHandle(dirHandle);
  const discovered: DiscoveredDeviceTrack[] = [];
  await walkDirectoryHandle(dirHandle, dirHandle.name || 'الموسيقى', discovered);
  await saveTracksToDb(discovered);
  const all = await loadCachedDeviceTracks();
  return {
    folderName: dirHandle.name || 'مجلد الموسيقى',
    tracks: all.length > 0 ? all : discovered,
  };
}

export async function autoRefreshLinkedFolders(requestIfPrompt = false): Promise<{
  scannedFolders: string[];
  tracks: DiscoveredDeviceTrack[];
}> {
  const scannedFolders: string[] = [];
  try {
    const db = await openMusicDb();
    const entries: any[] = await new Promise((resolve) => {
      const tx = db.transaction(HANDLES_STORE, 'readonly');
      const req = tx.objectStore(HANDLES_STORE).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve([]);
    });

    const newlyDiscovered: DiscoveredDeviceTrack[] = [];
    for (const item of entries) {
      const handle = item?.handle;
      if (!handle || typeof handle.queryPermission !== 'function') continue;
      try {
        let perm = await handle.queryPermission({ mode: 'read' });
        if (perm !== 'granted' && requestIfPrompt && typeof handle.requestPermission === 'function') {
          perm = await handle.requestPermission({ mode: 'read' });
        }
        if (perm === 'granted') {
          const folderName = String(item.name || handle.name || 'الموسيقى');
          scannedFolders.push(folderName);
          await walkDirectoryHandle(handle, folderName, newlyDiscovered);
        }
      } catch {}
    }

    if (newlyDiscovered.length > 0) {
      await saveTracksToDb(newlyDiscovered);
    }
  } catch {}

  const tracks = await loadCachedDeviceTracks();
  return { scannedFolders, tracks };
}

export async function scanFileListIntoLibrary(
  fileList: FileList | File[]
): Promise<DiscoveredDeviceTrack[]> {
  const files = Array.from(fileList || []);
  const discovered: DiscoveredDeviceTrack[] = [];
  for (const file of files) {
    if (!isAudioFileCandidate(file)) continue;
    if (file.size < 1024 || file.size > 34 * 1024 * 1024) continue;
    const relPath = String((file as any).webkitRelativePath || '').trim();
    const folder = relPath.includes('/')
      ? relPath.split('/').slice(0, -1).join('/')
      : 'ملفات الجهاز';
    discovered.push({
      id: buildTrackId(file.name, file.size, folder),
      name: file.name,
      title: cleanTrackTitle(file.name),
      size: file.size,
      type: file.type || 'audio/mpeg',
      folder,
      addedAt: file.lastModified || Date.now(),
      file,
    });
  }
  await saveTracksToDb(discovered);
  const all = await loadCachedDeviceTracks();
  return all.length > 0 ? all : discovered;
}

export function readAudioDurationQuick(blob?: Blob): Promise<number | undefined> {
  return new Promise((resolve) => {
    if (!blob || typeof Audio === 'undefined' || typeof URL === 'undefined') {
      resolve(undefined);
      return;
    }
    const objUrl = URL.createObjectURL(blob);
    const audio = new Audio();
    let settled = false;
    const finish = (val?: number) => {
      if (settled) return;
      settled = true;
      audio.removeAttribute('src');
      URL.revokeObjectURL(objUrl);
      resolve(val);
    };
    const timer = window.setTimeout(() => finish(undefined), 2500);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : undefined;
      finish(dur);
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      finish(undefined);
    };
    audio.src = objUrl;
  });
}

export async function extractMp3CoverDataUrl(blob?: Blob): Promise<string | undefined> {
  if (!blob) return undefined;
  try {
    const head = await blob.slice(0, 320 * 1024).arrayBuffer();
    const bytes = new Uint8Array(head);
    if (bytes.length < 16 || bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) {
      return undefined;
    }
    const version = bytes[3];
    const tagSize =
      ((bytes[6] & 0x7f) << 21) |
      ((bytes[7] & 0x7f) << 14) |
      ((bytes[8] & 0x7f) << 7) |
      (bytes[9] & 0x7f);
    let offset = 10;
    const limit = Math.min(bytes.length - 10, 10 + tagSize);

    while (offset + 10 < limit) {
      const frameId = String.fromCharCode(
        bytes[offset],
        bytes[offset + 1],
        bytes[offset + 2],
        bytes[offset + 3]
      );
      if (!/^[A-Z0-9]{4}$/.test(frameId)) break;
      const frameSize =
        version === 4
          ? ((bytes[offset + 4] & 0x7f) << 21) |
            ((bytes[offset + 5] & 0x7f) << 14) |
            ((bytes[offset + 6] & 0x7f) << 7) |
            (bytes[offset + 7] & 0x7f)
          : (bytes[offset + 4] << 24) |
            (bytes[offset + 5] << 16) |
            (bytes[offset + 6] << 8) |
            bytes[offset + 7];
      if (frameSize <= 0 || offset + 10 + frameSize > bytes.length) break;

      if (frameId === 'APIC') {
        let p = offset + 10;
        const frameEnd = p + frameSize;
        const encoding = bytes[p++];
        let mime = '';
        while (p < frameEnd && bytes[p] !== 0) {
          mime += String.fromCharCode(bytes[p++]);
        }
        p++; // null terminator after mime
        p++; // picture type byte
        if (encoding === 1 || encoding === 2) {
          while (p + 1 < frameEnd && !(bytes[p] === 0 && bytes[p + 1] === 0)) p += 2;
          p += 2;
        } else {
          while (p < frameEnd && bytes[p] !== 0) p++;
          p++;
        }
        if (p < frameEnd) {
          const imgBytes = bytes.slice(p, frameEnd);
          const cleanMime = mime && mime.includes('/') ? mime : 'image/jpeg';
          let binary = '';
          const chunk = 0x8000;
          for (let i = 0; i < imgBytes.length; i += chunk) {
            binary += String.fromCharCode(...imgBytes.subarray(i, i + chunk));
          }
          return `data:${cleanMime};base64,${btoa(binary)}`;
        }
      }
      offset += 10 + frameSize;
    }
  } catch {}
  return undefined;
}

function base64ToBlob(b64OrDataUrl: string, fallbackMime = 'audio/mpeg'): Blob | undefined {
  try {
    let mime = fallbackMime;
    let raw = b64OrDataUrl.trim();
    if (raw.startsWith('data:')) {
      const comma = raw.indexOf(',');
      if (comma === -1) return undefined;
      const meta = raw.slice(5, comma);
      const mimePart = meta.split(';')[0];
      if (mimePart) mime = mimePart;
      raw = raw.slice(comma + 1);
    }
    const binary = atob(raw);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return undefined;
  }
}

const NATIVE_PROXY_PLAYLIST_KEY = 'lion_native_music_playlist_v1';

function getNativeMusicBridge(): any | null {
  if (typeof window === 'undefined') return null;
  const win = window as any;
  return win.LionAndroidMusic || win.AndroidMusic || win.Android || null;
}

export function hasNativeAndroidMusicScanner(): boolean {
  const bridge = getNativeMusicBridge();
  if (!bridge) return false;
  try {
    if (typeof bridge.hasNativeMusicScanner === 'function') {
      return Boolean(bridge.hasNativeMusicScanner());
    }
    return Boolean(
      typeof bridge.requestAndScanDeviceAudio === 'function' ||
      typeof bridge.getAudioList === 'function' ||
      typeof bridge.scanDeviceAudio === 'function'
    );
  } catch {
    return false;
  }
}

export function hasNativeAndroidMusicPermission(): boolean {
  const bridge = getNativeMusicBridge();
  if (!bridge || typeof bridge.hasAudioLibraryPermission !== 'function') return false;
  try {
    return Boolean(bridge.hasAudioLibraryPermission());
  } catch {
    return false;
  }
}

export function requestNativeAndroidMusicScan(): boolean {
  const bridge = getNativeMusicBridge();
  if (!bridge || typeof bridge.requestAndScanDeviceAudio !== 'function') return false;
  try {
    bridge.requestAndScanDeviceAudio();
    return true;
  } catch {
    return false;
  }
}

export function loadNativeAndroidTrackCover(nativeUri?: string): string | undefined {
  if (!nativeUri) return undefined;
  const bridge = getNativeMusicBridge();
  if (!bridge || typeof bridge.getTrackCoverBase64 !== 'function') return undefined;
  try {
    const res = bridge.getTrackCoverBase64(nativeUri);
    if (typeof res === 'string' && res.startsWith('data:image/')) {
      return res;
    }
  } catch {}
  return undefined;
}

export function playNativeAndroidMusic(
  nativeUri: string,
  positionSec = 0,
  volume = 0.85
): boolean {
  const bridge = getNativeMusicBridge();
  if (!bridge || typeof bridge.playUri !== 'function' || !nativeUri) return false;
  try {
    bridge.playUri(nativeUri, Math.max(0, positionSec), Math.max(0, Math.min(1, volume)));
    return true;
  } catch {
    return false;
  }
}

export function pauseNativeAndroidMusic(): void {
  const bridge = getNativeMusicBridge();
  if (!bridge || typeof bridge.pausePlayback !== 'function') return;
  try {
    bridge.pausePlayback();
  } catch {}
}

export function resumeNativeAndroidMusic(): void {
  const bridge = getNativeMusicBridge();
  if (!bridge || typeof bridge.resumePlayback !== 'function') return;
  try {
    bridge.resumePlayback();
  } catch {}
}

export function seekNativeAndroidMusic(positionSec: number): void {
  const bridge = getNativeMusicBridge();
  if (!bridge || typeof bridge.seekTo !== 'function') return;
  try {
    bridge.seekTo(Math.max(0, positionSec));
  } catch {}
}

export function setNativeAndroidMusicVolume(volume: number): void {
  const bridge = getNativeMusicBridge();
  if (!bridge || typeof bridge.setVolume !== 'function') return;
  try {
    bridge.setVolume(Math.max(0, Math.min(1, volume)));
  } catch {}
}

export function stopNativeAndroidMusic(): void {
  const bridge = getNativeMusicBridge();
  if (!bridge || typeof bridge.stopPlayback !== 'function') return;
  try {
    bridge.stopPlayback();
  } catch {}
}

export function loadSavedNativeProxyPlaylist<T extends { trackId: string; nativeUri?: string }>(): T[] {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(NATIVE_PROXY_PLAYLIST_KEY);
    } catch {}
  }
  return [];
}

export function saveNativeProxyPlaylist(_tracks: Array<Record<string, any>>): void {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(NATIVE_PROXY_PLAYLIST_KEY);
    } catch {}
  }
}

export async function scanNativeAndroidMusicBridge(): Promise<DiscoveredDeviceTrack[]> {
  if (typeof window === 'undefined') return [];
  const win = window as any;
  const bridge = getNativeMusicBridge();
  let rawList: any = null;

  try {
    if (Array.isArray(win.__LION_NATIVE_MUSIC_LIST__)) {
      rawList = win.__LION_NATIVE_MUSIC_LIST__;
    } else if (bridge) {
      const fn =
        bridge.getAudioList ||
        bridge.getDeviceAudioList ||
        bridge.scanDeviceAudio ||
        bridge.getMusicFiles;
      if (typeof fn === 'function') {
        const res = await Promise.resolve(fn.call(bridge));
        rawList = typeof res === 'string' ? JSON.parse(res) : res;
      }
    }
  } catch {
    rawList = null;
  }

  if (!Array.isArray(rawList) || rawList.length === 0) return [];

  const parsed: DiscoveredDeviceTrack[] = [];
  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i];
    if (!item) continue;
    const name = String(item.name || `${item.title || `track_${i + 1}`}.mp3`);
    const title = String(item.title || cleanTrackTitle(name));
    const size = Number(item.size) || 0;
    const type = String(item.type || 'audio/mpeg');
    const folder = String(item.folder || 'موسيقى الهاتف');
    const nativeUri = item.uri || item.path ? String(item.uri || item.path) : undefined;
    const inlineData = item.dataUrl || item.base64;
    const file = typeof inlineData === 'string' ? base64ToBlob(inlineData, type) : undefined;
    if (!file && !nativeUri) continue;
    parsed.push({
      id: String(item.id || buildTrackId(name, size, folder)),
      name,
      title,
      size,
      type,
      folder,
      durationSec: typeof item.durationSec === 'number' ? item.durationSec : undefined,
      coverDataUrl: typeof item.coverDataUrl === 'string' ? item.coverDataUrl : undefined,
      addedAt: Number(item.addedAt) || Date.now(),
      file,
      nativeUri,
    });
  }
  return parsed;
}

function decodeBase64ToUint8(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function resolveDeviceTrackToFile(trk: DiscoveredDeviceTrack): Promise<File | null> {
  if (trk.file instanceof File) return trk.file;
  if (trk.file instanceof Blob) {
    return new File([trk.file], trk.name, { type: trk.type || 'audio/mpeg' });
  }
  if (trk.nativeUri && typeof window !== 'undefined') {
    const bridge = getNativeMusicBridge();
    if (bridge) {
      if (typeof bridge.readAudioChunkBase64 === 'function' && typeof bridge.getAudioFileSize === 'function') {
        try {
          const totalSize = Number(bridge.getAudioFileSize(trk.nativeUri)) || 0;
          if (totalSize > 0 && totalSize <= 35 * 1024 * 1024) {
            const chunkSize = 512 * 1024;
            const chunks: BlobPart[] = [];
            for (let offset = 0; offset < totalSize; offset += chunkSize) {
              const toRead = Math.min(chunkSize, totalSize - offset);
              const chunkB64 = await Promise.resolve(bridge.readAudioChunkBase64(trk.nativeUri, offset, toRead));
              if (!chunkB64 || typeof chunkB64 !== 'string') break;
              chunks.push(decodeBase64ToUint8(chunkB64) as unknown as BlobPart);
              if (offset > 0 && (offset / chunkSize) % 3 === 0) {
                await new Promise((r) => setTimeout(r, 0));
              }
            }
            if (chunks.length > 0) {
              const blob = new Blob(chunks, { type: trk.type || 'audio/mpeg' });
              if (blob.size > 0) {
                const f = new File([blob], trk.name, { type: trk.type || 'audio/mpeg' });
                trk.file = f;
                return f;
              }
            }
          }
        } catch {}
      }

      const reader = bridge.readAudioFileBase64 || bridge.getAudioBase64;
      if (typeof reader === 'function') {
        try {
          const res = await Promise.resolve(reader.call(bridge, trk.nativeUri));
          if (typeof res === 'string' && res.length > 0) {
            const blob = base64ToBlob(res, trk.type || 'audio/mpeg');
            if (blob && blob.size > 0) {
              const f = new File([blob], trk.name, { type: trk.type || 'audio/mpeg' });
              trk.file = f;
              return f;
            }
          }
        } catch {}
      }
    }
  }
  return null;
}

export interface ProgressiveTrackChunk {
  bytes: Uint8Array;
  offset: number;
  totalSize: number;
  isFinal: boolean;
}

/**
 * Streams a device track incrementally: first chunk (~256KB) yields almost immediately
 * so room playback starts within ~0.5-1s without waiting for multi-MB upload/decode completion.
 */
export async function streamDeviceTrackChunks(
  trk: DiscoveredDeviceTrack,
  onChunk: (chunk: ProgressiveTrackChunk) => Promise<void>,
  signal?: AbortSignal,
  firstChunkSize = 256 * 1024,
  nextChunkSize = 512 * 1024
): Promise<{ totalSize: number; assembledBlob?: Blob }> {
  const throwIfAborted = () => {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
  };

  // Case 1: In-memory File/Blob (Web / IndexedDB-free session File handle)
  if (trk.file instanceof Blob) {
    const blob = trk.file;
    const totalSize = blob.size;
    let offset = 0;
    let idx = 0;
    while (offset < totalSize) {
      throwIfAborted();
      const size = idx === 0 ? firstChunkSize : nextChunkSize;
      const end = Math.min(totalSize, offset + size);
      const ab = await blob.slice(offset, end).arrayBuffer();
      throwIfAborted();
      const bytes = new Uint8Array(ab);
      const isFinal = end >= totalSize;
      await onChunk({ bytes, offset, totalSize, isFinal });
      offset = end;
      idx += 1;
    }
    return { totalSize, assembledBlob: blob };
  }

  // Case 2: Native Android MediaStore content:// URI — read incremental Base64 chunks cleanly
  if (trk.nativeUri && typeof window !== 'undefined') {
    const bridge = getNativeMusicBridge();
    if (bridge && typeof bridge.readAudioChunkBase64 === 'function' && typeof bridge.getAudioFileSize === 'function') {
      const totalSize = Number(bridge.getAudioFileSize(trk.nativeUri)) || Number(trk.size) || 0;
      if (totalSize > 0 && totalSize <= 35 * 1024 * 1024) {
        const parts: BlobPart[] = [];
        let offset = 0;
        let idx = 0;
        while (offset < totalSize) {
          throwIfAborted();
          const want = Math.min(idx === 0 ? firstChunkSize : nextChunkSize, totalSize - offset);
          const b64 = await Promise.resolve(bridge.readAudioChunkBase64(trk.nativeUri, offset, want));
          throwIfAborted();
          if (!b64 || typeof b64 !== 'string') break;
          const bytes = decodeBase64ToUint8(b64);
          if (bytes.length === 0) break;
          parts.push(bytes as unknown as BlobPart);
          const actualOffset = offset;
          offset += bytes.length;
          const isFinal = offset >= totalSize || bytes.length < want;
          await onChunk({
            bytes,
            offset: actualOffset,
            totalSize: isFinal ? offset : totalSize,
            isFinal,
          });
          idx += 1;
        }
        if (parts.length > 0) {
          const assembled = new Blob(parts, { type: trk.type || 'audio/mpeg' });
          if (assembled.size > 0) {
            trk.file = new File([assembled], trk.name, { type: trk.type || 'audio/mpeg' });
            return { totalSize: assembled.size, assembledBlob: trk.file };
          }
        }
      }
    }
  }

  // Fallback: single-shot resolution
  const file = await resolveDeviceTrackToFile(trk);
  if (!file) {
    throw new Error('UNREADABLE_TRACK');
  }
  const totalSize = file.size;
  let offset = 0;
  let idx = 0;
  while (offset < totalSize) {
    throwIfAborted();
    const size = idx === 0 ? firstChunkSize : nextChunkSize;
    const end = Math.min(totalSize, offset + size);
    const ab = await file.slice(offset, end).arrayBuffer();
    throwIfAborted();
    const bytes = new Uint8Array(ab);
    await onChunk({ bytes, offset, totalSize, isFinal: end >= totalSize });
    offset = end;
    idx += 1;
  }
  return { totalSize, assembledBlob: file };
}

