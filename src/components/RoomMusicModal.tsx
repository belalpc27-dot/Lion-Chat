import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Loader2,
  Minimize2,
  Music,
  Pause,
  Play,
  Plus,
  Power,
  RefreshCw,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { RoomMusicState, RoomMusicTrack } from '../types.ts';
import { useAppI18n } from '../utils/i18n.tsx';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';
import {
  autoRefreshLinkedFolders,
  DiscoveredDeviceTrack,
  extractMp3CoverDataUrl,
  formatTrackDuration,
  getSavedFolderNames,
  hasNativeAndroidMusicScanner,
  linkAndScanDirectoryWithPicker,
  loadCachedDeviceTracks,
  loadNativeAndroidTrackCover,
  readAudioDurationQuick,
  requestNativeAndroidMusicScan,
  resolveDeviceTrackToFile,
  scanFileListIntoLibrary,
  scanNativeAndroidMusicBridge,
  supportsDirectoryPicker,
  supportsWebkitDirectory,
} from '../utils/deviceMusicScanner.ts';

const TrackArtwork: React.FC<{ coverUrl?: string; seed?: string; sizeClass?: string }> = ({
  coverUrl,
  seed = 'music',
  sizeClass = 'w-12 h-12 rounded-xl',
}) => {
  const palette = useMemo(() => {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
    const grads = [
      'from-violet-600 via-purple-600 to-amber-500',
      'from-rose-500 via-fuchsia-600 to-indigo-600',
      'from-amber-500 via-orange-600 to-rose-600',
      'from-emerald-500 via-teal-600 to-cyan-600',
      'from-indigo-600 via-blue-600 to-purple-600',
    ];
    return grads[Math.abs(hash) % grads.length];
  }, [seed]);

  if (coverUrl) {
    return (
      <img
        src={coverUrl}
        alt=""
        className={`${sizeClass} object-cover shrink-0 border border-black/10 bg-[#1B1333]`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} bg-gradient-to-br ${palette} shrink-0 flex items-center justify-center shadow-inner relative overflow-hidden`}
    >
      <div className="w-[72%] h-[72%] rounded-full bg-black/35 border border-white/25 flex items-center justify-center">
        <Music size={16} className="text-white drop-shadow" strokeWidth={2.4} />
      </div>
    </div>
  );
};

interface FloatingMusicDiscProps {
  visible: boolean;
  roomMusicState: RoomMusicState | null;
  localMusicMuted: boolean;
  onOpenExpandedCard: () => void;
  onHideDisc: () => void;
}

export const FloatingMusicDisc: React.FC<FloatingMusicDiscProps> = ({
  visible,
  roomMusicState,
  localMusicMuted,
  onOpenExpandedCard,
  onHideDisc,
}) => {
  const isPlaying = Boolean(roomMusicState?.isPlaying && !localMusicMuted);
  const [pos, setPos] = useState<{ x: number; y: number }>(() => ({
    x: 12,
    y: typeof window !== 'undefined' ? Math.max(120, Math.round(window.innerHeight * 0.42)) : 280,
  }));
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const justDraggedRef = useRef(false);

  if (!visible) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement)?.closest('[data-hide-disc="true"]')) return;
    justDraggedRef.current = false;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
      d.moved = true;
      justDraggedRef.current = true;
    }
    if (!d.moved) return;
    const maxW = typeof window !== 'undefined' ? window.innerWidth - 68 : 320;
    const maxH = typeof window !== 'undefined' ? window.innerHeight - 130 : 600;
    setPos({
      x: Math.max(8, Math.min(maxW, d.origX + dx)),
      y: Math.max(78, Math.min(maxH, d.origY + dy)),
    });
  };

  const handlePointerEnd = () => {
    dragRef.current = null;
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onClick={(e) => {
        if ((e.target as HTMLElement)?.closest('[data-hide-disc="true"]')) return;
        if (justDraggedRef.current) {
          justDraggedRef.current = false;
          return;
        }
        onOpenExpandedCard();
      }}
      style={{ left: `${pos.x}px`, top: `${pos.y}px`, touchAction: 'none' }}
      className="fixed z-[65] flex flex-col items-center gap-1 select-none cursor-pointer"
      title={roomMusicState?.title || 'قرص موسيقى الغرفة'}
    >
      <div className="relative">
        <button
          type="button"
          data-hide-disc="true"
          onClick={(e) => {
            e.stopPropagation();
            onHideDisc();
          }}
          className="absolute -top-1.5 -right-1.5 z-20 w-5 h-5 rounded-full bg-[#1B1333]/95 border border-white/25 text-white/90 flex items-center justify-center shadow-md hover:bg-rose-600 transition-colors cursor-pointer"
          aria-label="إخفاء قرص الموسيقى"
        >
          <X size={10} strokeWidth={3} />
        </button>

        <div
          className={`w-[56px] h-[56px] rounded-full p-[2.5px] shadow-[0_8px_24px_rgba(0,0,0,0.45)] ${
            isPlaying
              ? 'bg-gradient-to-tr from-[#FACC15] via-[#EC4899] to-[#7C3AED]'
              : 'bg-gradient-to-tr from-white/50 via-[#8B5CF6]/70 to-[#1B1333]'
          }`}
        >
          <div
            className="w-full h-full rounded-full bg-[#111216] relative flex items-center justify-center overflow-hidden"
            style={{ animation: isPlaying ? 'spin 5s linear infinite' : 'none' }}
          >
            <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
              <circle cx="32" cy="32" r="30" fill="#14151A" />
              <circle cx="32" cy="32" r="24" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
              <circle cx="32" cy="32" r="19" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
              <circle cx="32" cy="32" r="14" fill="none" stroke="rgba(250,204,21,0.35)" strokeWidth="1" />
              <circle cx="32" cy="32" r="10.5" fill="#FACC15" />
              <circle cx="32" cy="32" r="2.6" fill="#111216" />
            </svg>
            <Music size={11} className="absolute text-[#111216]" strokeWidth={2.8} />
          </div>
        </div>
      </div>
    </div>
  );
};

interface RoomMusicModalProps {
  isOpen: boolean;
  isSheetOpen: boolean;
  onSetSheetOpen: (open: boolean) => void;
  onMinimizeToDisc: () => void;
  onCloseAll: () => void;
  canManage: boolean;
  roomMusicState: RoomMusicState | null;
  roomMusicPlaylist: RoomMusicTrack[];
  isMusicUploading: boolean;
  loadingTrackId?: string | null;
  localMusicMuted: boolean;
  elapsedSec: number;
  durationSec: number;
  onUploadRoomMusic: (file: File, opts?: { queueOnly?: boolean }) => Promise<void> | void;
  onRegisterRelayTracks?: (tracks: DiscoveredDeviceTrack[]) => Promise<void> | void;
  onControlRoomMusic: (
    action: 'play' | 'pause' | 'seek' | 'select' | 'volume' | 'stop' | 'remove' | 'next' | 'prev',
    opts?: { trackId?: string; positionSec?: number; volume?: number }
  ) => Promise<void> | void;
  onToggleLocalMusicMute: () => void;
}

export const RoomMusicModal: React.FC<RoomMusicModalProps> = ({
  isOpen,
  isSheetOpen,
  onSetSheetOpen,
  onMinimizeToDisc,
  onCloseAll,
  canManage,
  roomMusicState,
  roomMusicPlaylist,
  isMusicUploading,
  loadingTrackId,
  localMusicMuted,
  elapsedSec,
  durationSec,
  onUploadRoomMusic,
  onRegisterRelayTracks,
  onControlRoomMusic,
  onToggleLocalMusicMute,
}) => {
  const { dir } = useAppI18n();
  const [sheetTab, setSheetTab] = useState<'my_music' | 'add_music'>('my_music');
  const [deviceTracks, setDeviceTracks] = useState<DiscoveredDeviceTrack[]>([]);
  const [linkedFolders, setLinkedFolders] = useState<string[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [scanError, setScanError] = useState('');
  const [selectedTrackIds, setSelectedTrackIds] = useState<Set<string>>(new Set());
  const [addingProgress, setAddingProgress] = useState<{ current: number; total: number } | null>(null);
  const [trackMetaMap, setTrackMetaMap] = useState<
    Record<string, { durationSec?: number; coverDataUrl?: string; size?: number }>
  >({});
  const loadedNativeCoversRef = useRef<Set<string>>(new Set());

  const [draftVolume, setDraftVolume] = useState<number | null>(null);

  const folderFallbackInputRef = useRef<HTMLInputElement | null>(null);
  const multiFilesInputRef = useRef<HTMLInputElement | null>(null);
  const volumeTrackRef = useRef<HTMLDivElement | null>(null);
  const isDraggingVolRef = useRef(false);
  const volDebounceRef = useRef<number | null>(null);
  const volReleaseRef = useRef<number | null>(null);
  const lastCommittedVolRef = useRef<number | null>(null);
  const latestDraftVolRef = useRef<number | null>(null);

  const isMobileBrowser = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  }, []);

  const canUseNativeDirectoryPicker = useMemo(() => {
    if (typeof window === 'undefined') return false;
    if (!supportsDirectoryPicker() || isMobileBrowser) return false;
    try {
      return window.self === window.top;
    } catch {
      return false;
    }
  }, [isMobileBrowser]);

  const hasWebkitDirectory = useMemo(
    () => !isMobileBrowser && supportsWebkitDirectory(),
    [isMobileBrowser]
  );

  const isNativeAndroidScanner = useMemo(
    () => (isOpen || isSheetOpen ? hasNativeAndroidMusicScanner() : hasNativeAndroidMusicScanner()),
    [isOpen, isSheetOpen]
  );

  const hydrateTracksMetadata = async (tracks: DiscoveredDeviceTrack[]) => {
    const batch = tracks.slice(0, 40);
    const pendingUpdates: Record<string, { durationSec?: number; coverDataUrl?: string; size?: number }> = {};

    const flushUpdates = () => {
      const keys = Object.keys(pendingUpdates);
      if (keys.length === 0) return;
      const snapshot = { ...pendingUpdates };
      for (const k of keys) delete pendingUpdates[k];
      setTrackMetaMap((prev) => {
        const next = { ...prev };
        for (const [title, info] of Object.entries(snapshot)) {
          next[title] = {
            durationSec: info.durationSec ?? prev[title]?.durationSec,
            coverDataUrl: info.coverDataUrl ?? prev[title]?.coverDataUrl,
            size: info.size || prev[title]?.size,
          };
        }
        return next;
      });
    };

    for (let idx = 0; idx < batch.length; idx++) {
      const trk = batch[idx];
      if (trk.nativeUri && !trk.file) {
        if (loadedNativeCoversRef.current.has(trk.nativeUri)) continue;
        loadedNativeCoversRef.current.add(trk.nativeUri);
        const cover = trk.coverDataUrl || loadNativeAndroidTrackCover(trk.nativeUri);
        if (cover || trk.durationSec || trk.size) {
          pendingUpdates[trk.title] = {
            durationSec: trk.durationSec,
            coverDataUrl: cover || undefined,
            size: trk.size,
          };
        }
        continue;
      }
      const existing = trackMetaMap[trk.title];
      if (existing?.durationSec && existing?.coverDataUrl) continue;
      const [dur, cover] = await Promise.all([
        trk.durationSec ? Promise.resolve(trk.durationSec) : readAudioDurationQuick(trk.file),
        trk.coverDataUrl ? Promise.resolve(trk.coverDataUrl) : extractMp3CoverDataUrl(trk.file),
      ]);
      pendingUpdates[trk.title] = {
        durationSec: dur ?? undefined,
        coverDataUrl: cover ?? undefined,
        size: trk.size,
      };
      if ((idx + 1) % 6 === 0) flushUpdates();
    }
    flushUpdates();
  };

  // Lazily hydrate cover art & metadata for added native proxy tracks in "موسيقاي"
  useEffect(() => {
    if ((!isOpen && !isSheetOpen) || !isNativeAndroidScanner) return;
    const proxyItems = roomMusicPlaylist.filter((t) => t.isLocalProxy && t.nativeUri).slice(0, 30);
    for (const trk of proxyItems) {
      if (!trk.nativeUri || loadedNativeCoversRef.current.has(trk.nativeUri)) continue;
      loadedNativeCoversRef.current.add(trk.nativeUri);
      const cover = loadNativeAndroidTrackCover(trk.nativeUri);
      if (cover || trk.durationSec || trk.size) {
        setTrackMetaMap((prev) => ({
          ...prev,
          [trk.title]: {
            durationSec: trk.durationSec ?? prev[trk.title]?.durationSec,
            coverDataUrl: cover ?? prev[trk.title]?.coverDataUrl,
            size: trk.size ?? prev[trk.title]?.size,
          },
        }));
      }
    }
  }, [isOpen, isSheetOpen, isNativeAndroidScanner, roomMusicPlaylist]);

  // Load cached device tracks on mount / open (web fallback only; Android APK reads directly from MediaStore)
  useEffect(() => {
    if (!isOpen && !isSheetOpen) return;
    if (isNativeAndroidScanner) return;
    let cancelled = false;
    const loadCache = async () => {
      const [cached, folders] = await Promise.all([
        loadCachedDeviceTracks(),
        getSavedFolderNames(),
      ]);
      if (!cancelled) {
        setDeviceTracks(cached);
        setLinkedFolders(folders);
        if (cached.length > 0) void hydrateTracksMetadata(cached);
      }
    };
    void loadCache();
    return () => {
      cancelled = true;
    };
  }, [isOpen, isSheetOpen, isNativeAndroidScanner]);

  const triggerNativeRefresh = () => {
    setScanError('');
    setPermissionDenied(false);
    setIsScanning(true);
    const started = requestNativeAndroidMusicScan();
    if (!started) {
      void scanNativeAndroidMusicBridge()
        .then((list) => {
          setDeviceTracks(list);
          if (list.length > 0) void hydrateTracksMetadata(list);
        })
        .finally(() => setIsScanning(false));
    }
  };

  // Auto-discover via native Android MediaStore bridge (APK) or linked device folders (browser) when switching to "إضافة موسيقى"
  useEffect(() => {
    if (!isSheetOpen || sheetTab !== 'add_music') return;
    let cancelled = false;

    const pullNativeTracks = async () => {
      try {
        const nativeTracks = await scanNativeAndroidMusicBridge();
        if (!cancelled) {
          setDeviceTracks(nativeTracks);
          if (nativeTracks.length > 0) {
            setPermissionDenied(false);
            window.setTimeout(() => {
              if (!cancelled) void hydrateTracksMetadata(nativeTracks);
            }, 60);
          }
        }
      } catch {
        if (!cancelled) setScanError('تعذر قراءة موسيقى الجهاز تلقائياً');
      } finally {
        if (!cancelled) setIsScanning(false);
      }
    };

    const handleNativeReady = (ev: Event) => {
      const detail = (ev as CustomEvent<{ ok?: boolean; permissionDenied?: boolean; count?: number }>)?.detail;
      if (detail?.permissionDenied) {
        if (!cancelled) {
          setPermissionDenied(true);
          setIsScanning(false);
        }
        return;
      }
      void pullNativeTracks();
    };

    const refreshFolders = async () => {
      setScanError('');
      setPermissionDenied(false);
      setIsScanning(true);
      if (isNativeAndroidScanner) {
        // Show any already-cached MediaStore list immediately while refreshing in background
        const immediate = await scanNativeAndroidMusicBridge();
        if (!cancelled && immediate.length > 0) {
          setDeviceTracks(immediate);
          setIsScanning(false);
          window.setTimeout(() => {
            if (!cancelled) void hydrateTracksMetadata(immediate);
          }, 60);
        }
        const started = requestNativeAndroidMusicScan();
        if (!started && !cancelled) {
          await pullNativeTracks();
        }
        return;
      }
      try {
        const nativeTracks = await scanNativeAndroidMusicBridge();
        if (!cancelled && nativeTracks.length > 0) {
          setDeviceTracks(nativeTracks);
          void hydrateTracksMetadata(nativeTracks);
          return;
        }
        const folders = await getSavedFolderNames();
        if (folders.length > 0) {
          const refreshed = await autoRefreshLinkedFolders(true);
          if (!cancelled) {
            setDeviceTracks(refreshed.tracks);
            if (refreshed.scannedFolders.length > 0) {
              setLinkedFolders(refreshed.scannedFolders);
            }
            void hydrateTracksMetadata(refreshed.tracks);
          }
        }
      } catch {
        if (!cancelled) setScanError('تعذر تحديث مجلد الجهاز تلقائياً');
      } finally {
        if (!cancelled) setIsScanning(false);
      }
    };

    window.addEventListener('lion-native-music-ready', handleNativeReady);
    void refreshFolders();
    return () => {
      cancelled = true;
      window.removeEventListener('lion-native-music-ready', handleNativeReady);
    };
  }, [isSheetOpen, sheetTab, isNativeAndroidScanner]);

  useEffect(() => {
    if (!isSheetOpen) {
      setSheetTab('my_music');
      setSelectedTrackIds(new Set());
      setScanError('');
      setPermissionDenied(false);
    }
  }, [isSheetOpen]);

  const handleDesktopAutoScan = async () => {
    if (!canUseNativeDirectoryPicker) return;
    setScanError('');
    setIsScanning(true);
    try {
      const res = await linkAndScanDirectoryWithPicker();
      setDeviceTracks(res.tracks);
      const folders = await getSavedFolderNames();
      setLinkedFolders(folders.length > 0 ? folders : [res.folderName]);
      void hydrateTracksMetadata(res.tracks);
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setScanError('تعذر فتح المجلد، استخدم زر اختيار الملفات');
      }
    } finally {
      setIsScanning(false);
    }
  };

  const handleInputFilesScanned = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setIsScanning(true);
    setScanError('');
    try {
      const updated = await scanFileListIntoLibrary(fileList);
      setDeviceTracks(updated);
      if (updated.length === 0) {
        setScanError('لم يتم العثور على ملفات صوتية صالحة');
      } else {
        void hydrateTracksMetadata(updated);
      }
    } catch {
      setScanError('تعذر قراءة الملفات الصوتية من الجهاز');
    } finally {
      setIsScanning(false);
    }
  };

  const toggleSelectTrack = (id: string) => {
    setSelectedTrackIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const addedTrackKeys = useMemo(() => {
    const s = new Set<string>();
    for (const t of roomMusicPlaylist) {
      if (t.nativeUri) s.add(t.nativeUri);
      if (t.trackId) s.add(t.trackId);
      if (t.title) s.add(t.title);
    }
    return s;
  }, [roomMusicPlaylist]);

  const handleToggleSelectAll = () => {
    if (deviceTracks.length === 0) return;
    const allSelected = deviceTracks.every((t) => selectedTrackIds.has(t.id));
    if (allSelected) {
      setSelectedTrackIds(new Set());
    } else {
      setSelectedTrackIds(new Set(deviceTracks.map((t) => t.id)));
    }
  };

  const handleConfirmSelected = async () => {
    if (!canManage || addingProgress) return;
    const picked = deviceTracks.filter((t) => selectedTrackIds.has(t.id));
    if (picked.length === 0) {
      setSheetTab('my_music');
      return;
    }

    setAddingProgress({ current: picked.length, total: picked.length });
    try {
      if (onRegisterRelayTracks) {
        await onRegisterRelayTracks(picked);
      } else {
        const first = picked[0];
        const resolvedFile = first ? await resolveDeviceTrackToFile(first) : null;
        if (resolvedFile) {
          await onUploadRoomMusic(resolvedFile, { queueOnly: Boolean(roomMusicState?.isPlaying) });
        }
      }
      setSelectedTrackIds(new Set());
      setSheetTab('my_music');
    } finally {
      setAddingProgress(null);
    }
  };

  useEffect(() => {
    return () => {
      if (volDebounceRef.current) window.clearTimeout(volDebounceRef.current);
      if (volReleaseRef.current) window.clearTimeout(volReleaseRef.current);
    };
  }, []);

  const activeMeta = roomMusicState?.title ? trackMetaMap[roomMusicState.title] : undefined;
  const activeCoverUrl = activeMeta?.coverDataUrl;
  const currentVol = typeof roomMusicState?.volume === 'number' ? roomMusicState.volume : 0.5;
  const displayedVol = localMusicMuted ? 0 : (draftVolume !== null ? draftVolume : currentVol);
  const effectiveDurationText =
    formatTrackDuration(durationSec || activeMeta?.durationSec) || '00:00';
  const liveTimerText = formatTrackDuration(elapsedSec) || '00:00';
  const isPlaying = Boolean(roomMusicState?.isPlaying && !localMusicMuted);

  const computeRtlVolumeFromClientX = (clientX: number): number => {
    const el = volumeTrackRef.current;
    if (!el) return currentVol;
    const rect = el.getBoundingClientRect();
    if (!rect.width) return currentVol;
    const raw =
      dir === 'rtl'
        ? (rect.right - clientX) / rect.width
        : (clientX - rect.left) / rect.width;
    const clamped = Math.max(0, Math.min(1, raw));
    return Math.round(clamped * 100) / 100;
  };

  const commitVolumeDebounced = (nextVol: number, immediate = false) => {
    if (!canManage) return;
    if (localMusicMuted && nextVol > 0.02) {
      onToggleLocalMusicMute();
    }
    if (immediate) {
      if (volDebounceRef.current) {
        window.clearTimeout(volDebounceRef.current);
        volDebounceRef.current = null;
      }
      if (lastCommittedVolRef.current !== nextVol) {
        lastCommittedVolRef.current = nextVol;
        void onControlRoomMusic('volume', { volume: nextVol });
      }
      return;
    }
    if (volDebounceRef.current) return;
    volDebounceRef.current = window.setTimeout(() => {
      volDebounceRef.current = null;
      const latest = latestDraftVolRef.current !== null ? latestDraftVolRef.current : nextVol;
      if (lastCommittedVolRef.current !== latest) {
        lastCommittedVolRef.current = latest;
        void onControlRoomMusic('volume', { volume: latest });
      }
    }, 150);
  };

  const handleVolumePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canManage) return;
    e.preventDefault();
    e.stopPropagation();
    if (volReleaseRef.current) {
      window.clearTimeout(volReleaseRef.current);
      volReleaseRef.current = null;
    }
    isDraggingVolRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    const nextVol = computeRtlVolumeFromClientX(e.clientX);
    latestDraftVolRef.current = nextVol;
    setDraftVolume(nextVol);
    commitVolumeDebounced(nextVol, false);
  };

  const handleVolumePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingVolRef.current || !canManage) return;
    e.preventDefault();
    const nextVol = computeRtlVolumeFromClientX(e.clientX);
    latestDraftVolRef.current = nextVol;
    setDraftVolume(nextVol);
    commitVolumeDebounced(nextVol, false);
  };

  const handleVolumePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingVolRef.current) return;
    isDraggingVolRef.current = false;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}
    const finalVol = computeRtlVolumeFromClientX(e.clientX);
    latestDraftVolRef.current = finalVol;
    setDraftVolume(finalVol);
    commitVolumeDebounced(finalVol, true);
    volReleaseRef.current = window.setTimeout(() => {
      latestDraftVolRef.current = null;
      setDraftVolume(null);
      volReleaseRef.current = null;
    }, 500);
  };

  return (
    <>
      {/* Accessible Audio File Pickers (never display:none for mobile/iframe reliability) */}
      <input
        id="lion-device-music-folder-input"
        ref={folderFallbackInputRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac,.aac,.opus,.3gp"
        multiple
        {...({ webkitdirectory: '', directory: '' } as any)}
        className="sr-only"
        onChange={(e) => {
          void handleInputFilesScanned(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        id="lion-device-music-multi-input"
        ref={multiFilesInputRef}
        type="file"
        accept="audio/*"
        multiple
        className="sr-only"
        onChange={(e) => {
          void handleInputFilesScanned(e.target.files);
          e.target.value = '';
        }}
      />

      {/* SCREENSHOT 4: FLOATING WHITE VINYL PLAYER CARD IN THE ROOM */}
      <AnimatePresence>
        {isOpen && !isSheetOpen && (
          <motion.div
            initial={{ y: 24, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 24, opacity: 0, scale: 0.96 }}
            transition={{ type: 'tween', duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            dir={dir}
            style={{ bottom: 'calc(72px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
            className="fixed inset-x-3 max-w-md mx-auto z-[72] bg-white rounded-[26px] shadow-[0_14px_42px_rgba(0,0,0,0.42)] px-4 pt-3.5 pb-3 text-[#111827] select-none"
          >
            {/* Top Row: Left [Minimize, Power] | Center [Title + Subtitle] | Right [Vinyl Disc + Tonearm] */}
            <div className="flex items-start justify-between gap-3">
              {/* Right Side (RTL start): Vinyl Turntable Disc with Tonearm */}
              <div className="relative w-[84px] h-[84px] shrink-0 -mt-1 flex items-center justify-center">
                {/* Subtle silver dots accent */}
                <div className="absolute -top-0.5 end-0 grid grid-cols-3 gap-1 opacity-25 pointer-events-none">
                  <span className="w-1 h-1 rounded-full bg-slate-500" />
                  <span className="w-1 h-1 rounded-full bg-slate-500" />
                  <span className="w-1 h-1 rounded-full bg-slate-500" />
                  <span className="w-1 h-1 rounded-full bg-slate-500" />
                  <span className="w-1 h-1 rounded-full bg-slate-500" />
                </div>

                {/* Spinning Vinyl Record */}
                <div
                  className="w-[78px] h-[78px] rounded-full bg-[#15161B] shadow-[0_6px_16px_rgba(0,0,0,0.32)] flex items-center justify-center relative overflow-hidden"
                  style={{ animation: isPlaying ? 'spin 6s linear infinite' : 'none' }}
                >
                  <div className="absolute inset-[5px] rounded-full border border-white/10" />
                  <div className="absolute inset-[10px] rounded-full border border-white/10" />
                  <div className="absolute inset-[15px] rounded-full border border-white/10" />
                  {activeCoverUrl ? (
                    <img
                      src={activeCoverUrl}
                      alt=""
                      className="w-[38px] h-[38px] rounded-full object-cover border-2 border-[#27272A]"
                    />
                  ) : (
                    <div className="w-[36px] h-[36px] rounded-full bg-gradient-to-tr from-[#FACC15] via-[#F59E0B] to-[#EC4899] flex items-center justify-center border-2 border-[#27272A]">
                      <Music size={15} className="text-[#111827]" strokeWidth={2.5} />
                    </div>
                  )}
                  <span className="w-2.5 h-2.5 rounded-full bg-white border border-black/30 absolute" />
                </div>

                {/* Tonearm Needle */}
                <svg
                  viewBox="0 0 36 52"
                  className={`w-7 h-10 absolute -top-1 -left-1.5 pointer-events-none transition-transform duration-300 origin-top-left ${
                    isPlaying ? 'rotate-[16deg]' : 'rotate-0'
                  }`}
                  aria-hidden="true"
                >
                  <circle cx="9" cy="9" r="5" fill="#D1D5DB" stroke="#9CA3AF" strokeWidth="1.2" />
                  <circle cx="9" cy="9" r="2.2" fill="#4B5563" />
                  <path
                    d="M10 12 L19 31 L16 40"
                    fill="none"
                    stroke="#D1D5DB"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <rect x="13" y="38" width="5" height="7" rx="1.2" transform="rotate(20 15 41)" fill="#4B5563" />
                </svg>
              </div>

              {/* Middle: Track Title & Artist | Duration */}
              <div className="flex-1 min-w-0 pt-0.5 text-start">
                <p
                  className="text-[14px] font-black text-[#111827] truncate leading-snug"
                  data-no-translate={roomMusicState?.title ? 'true' : undefined}
                >
                  {roomMusicState?.title || (loadingTrackId ? 'جاري تجهيز الأغنية...' : 'لا توجد موسيقى مشغّلة')}
                </p>
                <p className="text-[11px] font-semibold text-[#9CA3AF] mt-1 truncate tabular-nums">
                  {roomMusicState ? (
                    <>
                      <span data-no-translate="true">{roomMusicState.addedByName || 'الغرفة'}</span>
                      <span>{` | ${effectiveDurationText}`}</span>
                    </>
                  ) : loadingTrackId ? (
                    'جاري بدء البث في الغرفة...'
                  ) : (
                    canManage ? 'اضغط على القائمة لإضافة أغنية' : 'تشغيل الموسيقى متاح فقط لصاحب الغرفة والمشرفين'
                  )}
                </p>
              </div>

              {/* Left Side (RTL end): Minimize & Power */}
              <div className="flex items-center gap-2 shrink-0 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    if (canManage && (roomMusicState || loadingTrackId)) {
                      void onControlRoomMusic('stop');
                    }
                    onCloseAll();
                  }}
                  title="إيقاف وإغلاق"
                  className="w-8 h-8 rounded-full hover:bg-rose-50 text-[#111827] hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Power size={18} strokeWidth={2.1} />
                </button>
                <button
                  type="button"
                  onClick={onMinimizeToDisc}
                  title="تصغير إلى قرص عائم"
                  className="w-8 h-8 rounded-full hover:bg-slate-100 text-[#111827] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Minimize2 size={18} strokeWidth={2.1} />
                </button>
              </div>
            </div>

            {/* Middle Controls Row: Playlist Three Lines | Play/Pause | Next | Elapsed Timer */}
            <div className="flex items-center justify-between gap-2 mt-2 px-1">
              {/* Right side in RTL -> Three Small Horizontal Lines + Play Arrow (opens "موسيقاي") */}
              <div className="flex items-center gap-5 flex-1 justify-end ps-3">
                <button
                  type="button"
                  onClick={() => {
                    setSheetTab('my_music');
                    onSetSheetOpen(true);
                  }}
                  title="قائمة موسيقاي وإضافة أغاني"
                  aria-label="قائمة موسيقاي"
                  className="w-9 h-9 rounded-xl hover:bg-slate-100 text-[#111827] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                >
                  <svg viewBox="0 0 24 24" className="w-[21px] h-[21px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                    <line x1="4" y1="6" x2="18" y2="6" />
                    <line x1="4" y1="11.5" x2="15" y2="11.5" />
                    <line x1="4" y1="17" x2="12" y2="17" />
                    <polygon points="16,13.5 21,16.5 16,19.5" fill="currentColor" stroke="none" />
                  </svg>
                </button>

                <button
                  type="button"
                  disabled={!canManage || (!roomMusicState && roomMusicPlaylist.length === 0)}
                  onClick={() =>
                    onControlRoomMusic(roomMusicState?.isPlaying ? 'pause' : 'play')
                  }
                  title={roomMusicState?.isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                  className="w-9 h-9 rounded-xl hover:bg-slate-100 disabled:opacity-40 text-[#111827] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                >
                  {loadingTrackId && !roomMusicState?.isPlaying ? (
                    <Loader2 size={20} className="animate-spin text-[#7C3AED]" />
                  ) : roomMusicState?.isPlaying ? (
                    <Pause size={21} fill="currentColor" />
                  ) : (
                    <Play size={21} fill="currentColor" />
                  )}
                </button>

                <button
                  type="button"
                  disabled={!canManage || roomMusicPlaylist.length === 0}
                  onClick={() => onControlRoomMusic('next')}
                  title="الأغنية التالية"
                  className="w-9 h-9 rounded-xl hover:bg-slate-100 disabled:opacity-40 text-[#111827] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                >
                  <svg viewBox="0 0 24 24" className="w-[20px] h-[20px]" fill="currentColor">
                    <path d="M5 5h2.2v14H5V5zm14 0v14l-10-7 10-7z" />
                  </svg>
                </button>
              </div>

              <span className="text-[11px] font-bold text-[#9CA3AF] tabular-nums shrink-0 w-11 text-end">
                {liveTimerText}
              </span>
            </div>

            {/* Bottom Row: Speaker Icon + Yellow/Gold Volume Bar */}
            <div className="flex items-center gap-3 mt-2.5 px-1">
              <button
                type="button"
                onClick={onToggleLocalMusicMute}
                className="text-[#111827] hover:text-amber-500 cursor-pointer shrink-0"
                title={localMusicMuted ? 'تشغيل الصوت عندي' : 'كتم الصوت عندي'}
              >
                {localMusicMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>

              <div
                ref={volumeTrackRef}
                role="slider"
                aria-label="مستوى الصوت"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(displayedVol * 100)}
                onPointerDown={handleVolumePointerDown}
                onPointerMove={handleVolumePointerMove}
                onPointerUp={handleVolumePointerEnd}
                onPointerCancel={handleVolumePointerEnd}
                style={{ touchAction: 'none' }}
                className={`relative flex-1 h-7 flex items-center select-none ${
                  canManage ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'
                }`}
              >
                <div className="w-full h-1.5 rounded-full bg-[#E5E7EB] relative overflow-visible">
                  <div
                    className="absolute top-0 start-0 h-full rounded-full bg-[#FACC15]"
                    style={{ width: `${Math.round(displayedVol * 100)}%` }}
                  />
                  <div
                    className="absolute top-1/2 -translate-y-1/2 rtl:translate-x-1/2 ltr:-translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#FACC15] border-2 border-white shadow-[0_1px_5px_rgba(0,0,0,0.3)] pointer-events-none"
                    style={
                      dir === 'rtl'
                        ? { right: `${Math.round(displayedVol * 100)}%` }
                        : { left: `${Math.round(displayedVol * 100)}%` }
                    }
                  />
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SCREENSHOTS 1, 2 & 3: BOTTOM SHEET ("موسيقاي" & "إضافة موسيقى") */}
      <AnimatePresence>
        {isSheetOpen && (
          <SwipeBottomSheet
            isOpen={isSheetOpen}
            onClose={() => onSetSheetOpen(false)}
            dir={dir}
            showHandle
            overlayClassName="fixed inset-0 z-[92] flex items-end justify-center font-sans"
            backdropClassName="fixed inset-0 bg-black/55"
            sheetClassName="relative z-10 w-full max-w-md bg-white rounded-t-[28px] flex flex-col h-[calc(66dvh+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] max-h-[85dvh] overflow-hidden text-[#111827]"
          >
              {/* SHEET HEADER */}
              {sheetTab === 'my_music' ? (
                <div className="px-5 pt-4 pb-3 flex items-center justify-between shrink-0">
                  <button
                    type="button"
                    onClick={() => onSetSheetOpen(false)}
                    className="w-9 h-9 rounded-full bg-[#F5F5F7] hover:bg-[#EAEAEF] text-[#111827] flex items-center justify-center cursor-pointer"
                    aria-label="إغلاق"
                  >
                    <X size={17} strokeWidth={2.3} />
                  </button>

                  <h3 className="text-[15px] font-black text-[#111827]">موسيقاي</h3>

                  <button
                    type="button"
                    disabled={!canManage}
                    onClick={() => setSheetTab('add_music')}
                    className="w-9 h-9 rounded-full bg-[#F5F5F7] hover:bg-[#EAEAEF] disabled:opacity-40 disabled:cursor-not-allowed text-[#111827] flex items-center justify-center cursor-pointer"
                    title={canManage ? 'إضافة موسيقى من الجهاز' : 'تشغيل الموسيقى متاح فقط لصاحب الغرفة والمشرفين'}
                    aria-label="إضافة موسيقى"
                  >
                    <Plus size={18} strokeWidth={2.4} />
                  </button>
                </div>
              ) : (
                <div className="px-5 pt-4 pb-3 flex items-center justify-between shrink-0">
                  <button
                    type="button"
                    onClick={() => setSheetTab('my_music')}
                    className="w-9 h-9 rounded-full bg-[#F5F5F7] hover:bg-[#EAEAEF] text-[#111827] flex items-center justify-center cursor-pointer"
                    aria-label="رجوع"
                  >
                    <X size={17} strokeWidth={2.3} />
                  </button>

                  <h3 className="text-[15px] font-black text-[#111827]">إضافة موسيقى</h3>

                  {isNativeAndroidScanner ? (
                    <button
                      type="button"
                      disabled={isScanning}
                      onClick={triggerNativeRefresh}
                      className="w-9 h-9 rounded-full bg-[#F5F5F7] hover:bg-[#EAEAEF] text-[#111827] flex items-center justify-center cursor-pointer"
                      title="تحديث أغاني الجهاز"
                      aria-label="تحديث أغاني الجهاز"
                    >
                      <RefreshCw size={16} className={isScanning ? 'animate-spin' : ''} strokeWidth={2.3} />
                    </button>
                  ) : canUseNativeDirectoryPicker ? (
                    <button
                      type="button"
                      disabled={isScanning}
                      onClick={handleDesktopAutoScan}
                      className="w-9 h-9 rounded-full bg-[#F5F5F7] hover:bg-[#EAEAEF] text-[#111827] flex items-center justify-center cursor-pointer"
                      title="اكتشاف أغاني الجهاز"
                      aria-label="تحديث أغاني الجهاز"
                    >
                      <RefreshCw size={16} className={isScanning ? 'animate-spin' : ''} strokeWidth={2.3} />
                    </button>
                  ) : (
                    <label
                      htmlFor="lion-device-music-multi-input"
                      className="w-9 h-9 rounded-full bg-[#F5F5F7] hover:bg-[#EAEAEF] text-[#111827] flex items-center justify-center cursor-pointer"
                      title="فحص واختيار أغاني من الجهاز"
                    >
                      <RefreshCw size={16} className={isScanning ? 'animate-spin' : ''} strokeWidth={2.3} />
                    </label>
                  )}
                </div>
              )}

              {/* TAB 1: "موسيقاي" (SCREENSHOTS 1 & 2) */}
              {sheetTab === 'my_music' && (
                <div
                  style={{ paddingBottom: 'calc(1.5rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                  className="flex-1 min-h-0 overflow-y-auto px-5"
                >
                  {!canManage && (
                    <div className="mb-3 rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-center text-xs font-bold text-amber-800">
                      تشغيل الموسيقى متاح فقط لصاحب الغرفة والمشرفين
                    </div>
                  )}
                  {roomMusicPlaylist.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center gap-3 text-center">
                      <p className="text-sm font-semibold text-[#8E929B]">لا توجد موسيقى للاختيار</p>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => setSheetTab('add_music')}
                          className="px-4 py-2 rounded-full bg-[#F5F5F7] hover:bg-[#EAEAEF] text-xs font-bold text-[#111827] cursor-pointer"
                        >
                          + اكتشاف أغاني من جهازك
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3.5 pt-2">
                      {roomMusicPlaylist.map((trk) => {
                        const isCurrent = roomMusicState?.trackId === trk.trackId;
                        const isTrackLoading = loadingTrackId === trk.trackId;
                        const isTrackPlaying = isCurrent && Boolean(roomMusicState?.isPlaying);
                        const meta = trackMetaMap[trk.title];
                        const dur = formatTrackDuration(meta?.durationSec || trk.durationSec);
                        const rawSize = meta?.size || trk.size;
                        const sizeMb = rawSize ? `${(rawSize / (1024 * 1024)).toFixed(1)} M` : '';
                        const subText = isTrackLoading
                          ? 'جاري بدء التشغيل...'
                          : [sizeMb, dur].filter(Boolean).join(' ');

                        return (
                          <div
                            key={trk.trackId}
                            className="flex items-center justify-between gap-3 py-1"
                          >
                            {/* Cover on Right (RTL start) */}
                            <TrackArtwork coverUrl={meta?.coverDataUrl} seed={trk.title} />

                            {/* Title + M + Duration */}
                            <div
                              onClick={() => {
                                if (!canManage) return;
                                if (isTrackLoading) return;
                                if (isCurrent) {
                                  void onControlRoomMusic(isTrackPlaying ? 'pause' : 'play');
                                } else {
                                  void onControlRoomMusic('select', { trackId: trk.trackId });
                                }
                              }}
                              className="flex-1 min-w-0 text-start cursor-pointer"
                            >
                              <p
                                className={`text-[14px] font-bold truncate ${
                                  isCurrent || isTrackLoading ? 'text-[#7C3AED]' : 'text-[#111827]'
                                }`}
                                data-no-translate="true"
                              >
                                {trk.title}
                              </p>
                              <p
                                className={`text-[11px] font-medium mt-0.5 tabular-nums ${
                                  isTrackLoading ? 'text-[#7C3AED]' : 'text-[#8E929B]'
                                }`}
                                data-no-translate={!subText ? 'true' : undefined}
                              >
                                {subText || trk.addedByName}
                              </p>
                            </div>

                            {/* Play/Skip & Delete icons on Left (RTL end) */}
                            <div className="flex items-center gap-1.5 shrink-0">
                              {canManage && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isTrackLoading}
                                    onClick={() => {
                                      if (isTrackLoading) return;
                                      if (isCurrent) {
                                        void onControlRoomMusic(isTrackPlaying ? 'pause' : 'play');
                                      } else {
                                        void onControlRoomMusic('select', { trackId: trk.trackId });
                                      }
                                    }}
                                    className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                                      isCurrent || isTrackLoading
                                        ? 'text-[#7C3AED] bg-[#F5F3FF]'
                                        : 'text-[#8E929B] hover:text-[#111827] hover:bg-slate-100'
                                    }`}
                                    title={isTrackLoading ? 'جاري التشغيل' : isTrackPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                                  >
                                    {isTrackLoading ? (
                                      <Loader2 size={16} className="animate-spin text-[#7C3AED]" />
                                    ) : isTrackPlaying ? (
                                      <Pause size={16} />
                                    ) : (
                                      <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9">
                                        <polygon points="6,5 15,12 6,19" />
                                        <line x1="18" y1="6" x2="18" y2="18" strokeLinecap="round" />
                                      </svg>
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      void onControlRoomMusic('remove', { trackId: trk.trackId })
                                    }
                                    className="w-8 h-8 rounded-full text-slate-300 hover:text-rose-500 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                                    title="حذف"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: "إضافة موسيقى" (SCREENSHOT 3) */}
              {sheetTab === 'add_music' && (
                <div className="flex-1 min-h-0 flex flex-col">
                  {scanError && (
                    <div className="mx-5 mb-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-[11px] font-semibold text-rose-700 shrink-0">
                      {scanError}
                    </div>
                  )}

                  <div className="flex-1 min-h-0 overflow-y-auto px-5 pb-3">
                    {isScanning && deviceTracks.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center gap-2.5 text-center">
                        <Loader2 size={26} className="animate-spin text-[#111827]" />
                        <p className="text-xs font-bold text-[#6B7280]">جاري اكتشاف أغاني الجهاز تلقائياً...</p>
                      </div>
                    ) : deviceTracks.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center gap-3 text-center px-4">
                        {isNativeAndroidScanner ? (
                          permissionDenied ? (
                            <>
                              <p className="text-xs font-bold text-[#6B7280] leading-relaxed">
                                يرجى السماح بصلاحية الوصول للموسيقى لتظهر أغاني جهازك هنا وتُضاف إلى قائمة التشغيل مباشرة.
                              </p>
                              <button
                                type="button"
                                onClick={triggerNativeRefresh}
                                className="px-5 py-2.5 rounded-full bg-[#0D0E12] text-white text-xs font-black flex items-center gap-2 cursor-pointer"
                              >
                                <RefreshCw size={14} />
                                <span>منح صلاحية الوصول للموسيقى</span>
                              </button>
                            </>
                          ) : (
                            <>
                              <p className="text-xs font-bold text-[#6B7280] leading-relaxed">
                                لم يتم العثور على أغاني أو ملفات صوتية محفوظة على الجهاز حالياً.
                              </p>
                              <button
                                type="button"
                                onClick={triggerNativeRefresh}
                                className="px-5 py-2.5 rounded-full bg-[#F5F5F7] text-[#111827] text-xs font-bold flex items-center gap-2 cursor-pointer"
                              >
                                <RefreshCw size={14} />
                                <span>إعادة الفحص</span>
                              </button>
                            </>
                          )
                        ) : (
                          <>
                            <p className="text-xs font-bold text-[#6B7280] leading-relaxed">
                              المتصفح يتطلب إذناً لمرة واحدة لقراءة مجلد الموسيقى أو ملفات الصوت على جهازك؛ بعدها يمكنك إضافتها وتشغيلها مباشرة في الغرفة.
                            </p>
                            {canUseNativeDirectoryPicker ? (
                              <button
                                type="button"
                                onClick={handleDesktopAutoScan}
                                className="px-5 py-2.5 rounded-full bg-[#0D0E12] text-white text-xs font-black flex items-center gap-2 cursor-pointer"
                              >
                                <RefreshCw size={14} />
                                <span>ربط وعرض مجلد الموسيقى</span>
                              </button>
                            ) : (
                              <div className="flex items-center gap-2 flex-wrap justify-center">
                                <label
                                  htmlFor="lion-device-music-multi-input"
                                  className="px-5 py-2.5 rounded-full bg-[#0D0E12] text-white text-xs font-black flex items-center gap-2 cursor-pointer"
                                >
                                  <Plus size={14} />
                                  <span>اكتشاف أغاني الجهاز</span>
                                </label>
                                {hasWebkitDirectory && (
                                  <label
                                    htmlFor="lion-device-music-folder-input"
                                    className="px-4 py-2.5 rounded-full bg-[#F5F5F7] text-[#111827] text-xs font-bold cursor-pointer"
                                  >
                                    فحص مجلد كامل
                                  </label>
                                )}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3.5 pt-1">
                        {deviceTracks.length > 1 && (
                          <div className="flex items-center justify-between pb-1 border-b border-[#F3F4F6]">
                            <span className="text-[11px] font-bold text-[#6B7280]">
                              {deviceTracks.length} أغنية على الجهاز
                            </span>
                            <button
                              type="button"
                              onClick={handleToggleSelectAll}
                              className="text-[11px] font-black text-[#7C3AED] hover:text-[#6D28D9] cursor-pointer px-2 py-1 rounded-full hover:bg-[#F5F3FF]"
                            >
                              {deviceTracks.every((t) => selectedTrackIds.has(t.id))
                                ? 'إلغاء التحديد'
                                : 'تحديد الكل'}
                            </button>
                          </div>
                        )}
                        {deviceTracks.map((trk) => {
                          const isChecked = selectedTrackIds.has(trk.id);
                          const alreadyInPlaylist = Boolean(
                            (trk.nativeUri && addedTrackKeys.has(trk.nativeUri)) ||
                            addedTrackKeys.has(trk.title)
                          );
                          const meta = trackMetaMap[trk.title];
                          const dur = formatTrackDuration(trk.durationSec || meta?.durationSec);
                          const sizeMb = `${(trk.size / (1024 * 1024)).toFixed(1)} M`;
                          const subText = [sizeMb, dur, alreadyInPlaylist ? 'في موسيقاي' : ''].filter(Boolean).join(' · ');

                          return (
                            <div
                              key={trk.id}
                              className="flex items-center justify-between gap-3 py-1"
                            >
                              {/* Right (RTL start): Cover Art */}
                              <TrackArtwork
                                coverUrl={trk.coverDataUrl || meta?.coverDataUrl}
                                seed={trk.title}
                              />

                              {/* Middle: Title + M + Duration */}
                              <div
                                onClick={() => toggleSelectTrack(trk.id)}
                                className="flex-1 min-w-0 text-start cursor-pointer"
                              >
                                <p className="text-[14px] font-bold text-[#111827] truncate" data-no-translate="true">
                                  {trk.title}
                                </p>
                                <p className="text-[11px] font-medium text-[#8E929B] mt-0.5 tabular-nums">
                                  {subText}
                                </p>
                              </div>

                              {/* Left (RTL end): "+ إضافة" Pill */}
                              <button
                                type="button"
                                onClick={() => toggleSelectTrack(trk.id)}
                                className={`h-8 px-3.5 rounded-full border text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                                  isChecked
                                    ? 'bg-[#0D0E12] text-white border-[#0D0E12]'
                                    : 'bg-white text-[#4B5563] border-[#E5E7EB] hover:border-[#9CA3AF]'
                                }`}
                              >
                                {isChecked ? (
                                  <>
                                    <Check size={13} strokeWidth={2.8} />
                                    <span>مضاف</span>
                                  </>
                                ) : (
                                  <>
                                    <Plus size={13} strokeWidth={2.5} />
                                    <span>إضافة</span>
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Sticky Bottom Solid Black "تأكيد" Pill Button (Screenshot 3) */}
                  <div
                    style={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                    className="px-5 pt-2 bg-white shrink-0"
                  >
                    {!canManage ? (
                      <div className="h-11 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center text-xs font-bold text-amber-800">
                        تشغيل الموسيقى متاح فقط لصاحب الغرفة والمشرفين
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(addingProgress)}
                        onClick={() => void handleConfirmSelected()}
                        className="w-full h-12 rounded-full bg-[#0D0E12] hover:bg-[#1E2028] disabled:opacity-60 text-white text-sm font-black flex items-center justify-center gap-2 shadow-lg cursor-pointer active:scale-[0.99] transition-transform"
                      >
                        {addingProgress ? (
                          <>
                            <Loader2 size={16} className="animate-spin" />
                            <span>
                              جاري الإضافة ({addingProgress.total})...
                            </span>
                          </>
                        ) : (
                          <span>
                            {selectedTrackIds.size > 0
                              ? `إضافة (${selectedTrackIds.size})`
                              : 'تأكيد'}
                          </span>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              )}
          </SwipeBottomSheet>
        )}
      </AnimatePresence>
    </>
  );
};
