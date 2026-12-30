import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import SVGA from 'svgaplayerweb';
import { getAuthHeaders } from '../utils/authToken.ts';
import {
  ChevronRight,
  Backpack,
  Play,
  Check,
  X,
  Send,
  ShoppingBag,
  Sparkles,
  Plus,
  Mic,
  Gift,
  Users,
} from 'lucide-react';
import { User } from '../types';
import { CountryTextWithFlag } from './CountryFlagDisplay.tsx';
import {
  STORE_FRAMES,
  STORE_BUBBLES,
  STORE_BACKGROUNDS,
  StoreFrameItem,
  StoreEntranceItem,
  StoreBubbleItem,
  StoreBackgroundItem,
  StoreItemCategory,
  getAllStoreEntrances,
  getAllCatalogFrames,
  getAllCatalogEntrances,
  getAllCatalogBubbles,
  getStoreFrameById,
  getStoreEntranceById,
  getStoreBubbleById,
  getStoreBackgroundById,
} from '../data/storeCatalog.ts';
import { AvatarWithFrame } from './AvatarWithFrame.tsx';
import { RoomEntranceOverlay, ActiveRoomEntrance } from './RoomEntranceOverlay.tsx';
import { ChatBubbleArtwork } from './ChatBubbleArtwork.tsx';
import { CoinEmblem3D } from './CoinEmblem3D.tsx';
import { EntranceVideoCanvas, DEFAULT_VIDEO_EFFECT } from './EntranceVideoCanvas.tsx';
import { getUnifiedBalance } from '../utils/wallet.ts';
import { ensureSvgaZipGlobals } from '../utils/svgaZipPolyfill.ts';
import type { RoomParticipant } from './GiftSheet.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

ensureSvgaZipGlobals();

const thumbSvgaCache = new Map<string, any>();
const thumbSvgaPngCache = new Map<string, string>();

interface StoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User;
  onUserUpdated: (nextUser: User) => void;
  onOpenWallet?: () => void;
  quickRecipients?: Array<{ id: number | string; name: string; avatar?: string }>;
  roomParticipants?: RoomParticipant[];
  customEntrances?: StoreEntranceItem[];
  onCustomEntrancesUpdated?: (items: StoreEntranceItem[]) => void;
}

const CATEGORY_TABS: Array<{ id: 'frames' | 'entrances' | 'bubbles' | 'backgrounds'; label: string }> = [
  { id: 'frames', label: 'الإطارات' },
  { id: 'entrances', label: 'الدخوليات' },
  { id: 'bubbles', label: 'الفقاعات' },
  { id: 'backgrounds', label: 'الخلفيات' },
];

const MAX_CONCURRENT_THUMB_EXTRACTIONS = 2;
let activeThumbExtractions = 0;
const thumbQueue: Array<() => void> = [];

function scheduleThumbTask(task: (done: () => void) => () => void): () => void {
  let cancelled = false;
  let innerCleanup: (() => void) | null = null;
  let released = false;

  const release = () => {
    if (released) return;
    released = true;
    activeThumbExtractions = Math.max(0, activeThumbExtractions - 1);
    const next = thumbQueue.shift();
    if (next) next();
  };

  const run = () => {
    if (cancelled) {
      release();
      return;
    }
    try {
      innerCleanup = task(release);
    } catch {
      release();
    }
  };

  if (activeThumbExtractions < MAX_CONCURRENT_THUMB_EXTRACTIONS) {
    activeThumbExtractions++;
    run();
  } else {
    thumbQueue.push(() => {
      if (cancelled) return;
      activeThumbExtractions++;
      run();
    });
  }

  return () => {
    cancelled = true;
    innerCleanup?.();
    release();
  };
}

const SvgaMiniPreview: React.FC<{
  svgaUrl: string;
  heroPct?: number;
  fallbackImage?: string;
  alt: string;
  sizeClassName?: string;
}> = ({ svgaUrl, heroPct = 0.45, fallbackImage, alt, sizeClassName = 'w-24 h-24' }) => {
  const cacheKey = `${svgaUrl}::${heroPct}`;
  const [croppedDataUrl, setCroppedDataUrl] = useState<string | null>(
    () => thumbSvgaPngCache.get(cacheKey) || null
  );
  const [fallbackFailed, setFallbackFailed] = useState(false);

  useEffect(() => {
    setFallbackFailed(false);
    const cachedPng = thumbSvgaPngCache.get(cacheKey);
    if (cachedPng) {
      setCroppedDataUrl(cachedPng);
      return;
    }

    ensureSvgaZipGlobals();
    const svgaLib = (SVGA as any)?.Parser ? (SVGA as any) : (window as any).SVGA;
    if (!svgaLib) return;

    let cancelled = false;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;
    let player: any = null;
    let offHost: HTMLDivElement | null = null;

    const cancelQueued = scheduleThumbTask((done) => {
      if (cancelled) {
        done();
        return () => {};
      }

      // Render SVGA into an offscreen LTR container at native resolution, then crop visible non-transparent artwork cleanly
      offHost = document.createElement('div');
      offHost.setAttribute('dir', 'ltr');
      offHost.style.position = 'fixed';
      offHost.style.left = '-9999px';
      offHost.style.top = '-9999px';
      offHost.style.width = '300px';
      offHost.style.height = '300px';
      offHost.style.pointerEvents = 'none';
      offHost.style.opacity = '0';
      offHost.style.direction = 'ltr';
      document.body.appendChild(offHost);

    try {
      player = new svgaLib.Player(offHost);
      player.loops = 1;
      player.clearsAfterStop = false;
      player.setContentMode('AspectFit');
    } catch {
      offHost.remove();
      return;
    }

    const extractCroppedArtwork = (canvas: HTMLCanvasElement): string | null => {
      const w = canvas.width;
      const h = canvas.height;
      if (!w || !h) return null;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return null;
      let imgData: ImageData;
      try {
        imgData = ctx.getImageData(0, 0, w, h);
      } catch {
        return null;
      }
      const d = imgData.data;
      const step = w > 500 || h > 500 ? 3 : 2;
      let minX = w;
      let minY = h;
      let maxX = -1;
      let maxY = -1;
      let nonEmptyCount = 0;

      for (let y = 0; y < h; y += step) {
        const rowOff = y * w * 4;
        for (let x = 0; x < w; x += step) {
          const alpha = d[rowOff + x * 4 + 3];
          if (alpha > 18) {
            nonEmptyCount++;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (nonEmptyCount < 25 || maxX <= minX || maxY <= minY) return null;

      const padX = Math.max(8, Math.round((maxX - minX) * 0.08));
      const padY = Math.max(8, Math.round((maxY - minY) * 0.08));
      const sx = Math.max(0, minX - padX);
      const sy = Math.max(0, minY - padY);
      const sw = Math.min(w - sx, maxX - minX + padX * 2 + step);
      const sh = Math.min(h - sy, maxY - minY + padY * 2 + step);
      if (sw < 10 || sh < 10) return null;

      const outSize = 192;
      const outCanvas = document.createElement('canvas');
      outCanvas.width = outSize;
      outCanvas.height = outSize;
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) return null;

      const scale = Math.min((outSize * 0.9) / sw, (outSize * 0.9) / sh);
      const dw = Math.max(1, Math.round(sw * scale));
      const dh = Math.max(1, Math.round(sh * scale));
      const dx = Math.round((outSize - dw) / 2);
      const dy = Math.round((outSize - dh) / 2);
      outCtx.drawImage(canvas, sx, sy, sw, sh, dx, dy, dw, dh);
      return outCanvas.toDataURL('image/png');
    };

    const candidatePcts = Array.from(new Set([heroPct, 0.5, 0.35, 0.65, 0.25]));

      const cleanupHost = () => {
        if (pollTimer) {
          clearTimeout(pollTimer);
          pollTimer = null;
        }
        try {
          player?.stopAnimation(true);
          player?.clear();
        } catch (_) {}
        offHost?.remove();
        offHost = null;
        done();
      };

      const renderAndCapture = (videoItem: any) => {
        if (cancelled || !offHost) return;
        try {
          player.setVideoItem(videoItem);
          player.stepToPercentage(candidatePcts[0], false);
        } catch {
          cleanupHost();
          return;
        }

        const startAt = performance.now();
        let candidateIdx = 0;

        const pollCanvas = () => {
          if (cancelled || !offHost) return;
          const innerCanvas = offHost.querySelector('canvas');
          if (innerCanvas) {
            const dataUrl = extractCroppedArtwork(innerCanvas);
            if (dataUrl) {
              thumbSvgaPngCache.set(cacheKey, dataUrl);
              setCroppedDataUrl(dataUrl);
              cleanupHost();
              return;
            }
          }

          const elapsed = performance.now() - startAt;
          if (elapsed > 450 && candidateIdx + 1 < candidatePcts.length && elapsed > (candidateIdx + 1) * 320) {
            candidateIdx++;
            try {
              player.stepToPercentage(candidatePcts[candidateIdx], false);
            } catch (_) {}
          }

          if (elapsed < 3500) {
            pollTimer = setTimeout(pollCanvas, 120);
          } else {
            cleanupHost();
          }
        };

        pollTimer = setTimeout(pollCanvas, 90);
      };

      const cached = thumbSvgaCache.get(svgaUrl);
      if (cached) {
        renderAndCapture(cached);
      } else {
        const parser = new svgaLib.Parser();
        parser.load(
          svgaUrl,
          (videoItem: any) => {
            thumbSvgaCache.set(svgaUrl, videoItem);
            renderAndCapture(videoItem);
          },
          () => {
            cleanupHost();
          }
        );
      }

      return () => {
        if (pollTimer) clearTimeout(pollTimer);
        try {
          player?.stopAnimation(true);
          player?.clear();
        } catch (_) {}
        offHost?.remove();
        offHost = null;
      };
    });

    return () => {
      cancelled = true;
      cancelQueued();
    };
  }, [cacheKey, svgaUrl, heroPct]);

  return (
    <div className={`relative ${sizeClassName} overflow-hidden flex items-center justify-center`}>
      {croppedDataUrl ? (
        <img
          src={croppedDataUrl}
          alt={alt}
          className="w-full h-full object-contain pointer-events-none select-none"
        />
      ) : fallbackImage && !fallbackFailed ? (
        <img
          src={fallbackImage}
          alt={alt}
          onError={() => setFallbackFailed(true)}
          className="w-[88%] h-[88%] object-contain rounded-xl opacity-85"
        />
      ) : (
        <Sparkles size={24} className="text-[#7C3AED]" />
      )}
    </div>
  );
};

const SmileUnderline: React.FC = () => (
  <svg viewBox="0 0 34 10" className="w-7 h-2.5 mt-0.5" fill="none">
    <defs>
      <linearGradient id="storeTabSmileGold" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#7C3AED" />
        <stop offset="50%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#7C3AED" />
      </linearGradient>
    </defs>
    <path
      d="M4 2.5 C11 8.5, 23 8.5, 30 2.5"
      stroke="url(#storeTabSmileGold)"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
  </svg>
);

export const StoreModal: React.FC<StoreModalProps> = ({
  isOpen,
  onClose,
  user,
  onUserUpdated,
  onOpenWallet,
  quickRecipients = [],
  roomParticipants = [],
  customEntrances = [],
  onCustomEntrancesUpdated,
}) => {
  const allStoreEntrances = getAllStoreEntrances(customEntrances);
  const [activeTab, setActiveTab] = useState<'frames' | 'entrances' | 'bubbles' | 'backgrounds'>('frames');
  const [frameFilter, setFrameFilter] = useState<'all' | 'flags' | 'classic'>('all');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [failedEntrancePreviews, setFailedEntrancePreviews] = useState<Record<string, boolean>>({});

  // Interactive preview modals
  const [previewFrame, setPreviewFrame] = useState<StoreFrameItem | null>(null);
  const [previewEntrance, setPreviewEntrance] = useState<ActiveRoomEntrance | null>(null);
  const [previewBackground, setPreviewBackground] = useState<StoreBackgroundItem | null>(null);
  const [previewBubble, setPreviewBubble] = useState<StoreBubbleItem | null>(null);

  // Bag ("الحقيبة") full-page toggle
  const [isBagPage, setIsBagPage] = useState(false);

  // Gift ("إرسال") modal
  const [giftTargetItem, setGiftTargetItem] = useState<{
    itemType: StoreItemCategory;
    itemId: string;
    name: string;
    price: number;
  } | null>(null);
  const [giftRecipientIdInput, setGiftRecipientIdInput] = useState('');

  const entranceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (entranceTimerRef.current) clearTimeout(entranceTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setIsBagPage(false);
      setFrameFilter('all');
      return;
    }
    setFailedEntrancePreviews({});
    let cancelled = false;
    fetch('/api/store/entrances', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data || !Array.isArray(data.customEntrances)) return;
        onCustomEntrancesUpdated?.(data.customEntrances);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen, activeTab, onCustomEntrancesUpdated]);

  if (!isOpen) return null;

  const balance = getUnifiedBalance(user);
  const rawOwnedFrames = Array.isArray(user.ownedFrameIds) ? user.ownedFrameIds : [];
  const ownedFrames = Array.from(
    new Set(rawOwnedFrames.map((fid) => getStoreFrameById(fid)?.id).filter((id): id is string => Boolean(id)))
  );
  const resolvedEquippedFrameId = getStoreFrameById(user.equippedFrameId)?.id || null;

  const rawOwnedEntrances = Array.isArray(user.ownedEntranceIds) ? user.ownedEntranceIds : [];
  const ownedEntrances = Array.from(
    new Set(
      rawOwnedEntrances
        .map((eid) => getStoreEntranceById(eid, customEntrances)?.id)
        .filter((id): id is string => Boolean(id))
    )
  );
  const resolvedEquippedEntranceId = getStoreEntranceById(user.equippedEntranceId, customEntrances)?.id || null;

  const rawOwnedBubbles = Array.isArray(user.ownedBubbleIds) ? user.ownedBubbleIds : [];
  const ownedBubbles = Array.from(
    new Set(rawOwnedBubbles.map((bid) => getStoreBubbleById(bid)?.id).filter((id): id is string => Boolean(id)))
  );
  const resolvedEquippedBubbleId = getStoreBubbleById(user.equippedBubbleId)?.id || null;

  const rawOwnedBackgrounds = Array.isArray(user.ownedBackgroundIds) ? user.ownedBackgroundIds : [];
  const ownedBackgrounds = Array.from(
    new Set(
      rawOwnedBackgrounds
        .map((bgId) => getStoreBackgroundById(bgId)?.id)
        .filter((id): id is string => Boolean(id))
    )
  );
  const resolvedEquippedBackgroundId = getStoreBackgroundById(user.equippedBackgroundId)?.id || null;

  const allCatalogFrames = getAllCatalogFrames();
  const allCatalogEntrances = getAllCatalogEntrances(customEntrances);
  const allCatalogBubbles = getAllCatalogBubbles();

  const baseVisibleFrames = isBagPage ? allCatalogFrames.filter((f) => ownedFrames.includes(f.id)) : STORE_FRAMES;
  const visibleFrames =
    isBagPage || frameFilter === 'all'
      ? baseVisibleFrames
      : baseVisibleFrames.filter((f) =>
          frameFilter === 'flags' ? f.category === 'flags' : f.category !== 'flags'
        );
  const visibleEntrances = isBagPage
    ? allCatalogEntrances.filter((e) => ownedEntrances.includes(e.id))
    : allStoreEntrances;
  const visibleBubbles = isBagPage ? allCatalogBubbles.filter((b) => ownedBubbles.includes(b.id)) : STORE_BUBBLES;
  const visibleBackgrounds = isBagPage
    ? STORE_BACKGROUNDS.filter((bg) => ownedBackgrounds.includes(bg.id))
    : STORE_BACKGROUNDS;

  const bagCountByTab: Record<'frames' | 'entrances' | 'bubbles' | 'backgrounds', number> = {
    frames: allCatalogFrames.filter((f) => ownedFrames.includes(f.id)).length,
    entrances: allCatalogEntrances.filter((e) => ownedEntrances.includes(e.id)).length,
    bubbles: allCatalogBubbles.filter((b) => ownedBubbles.includes(b.id)).length,
    backgrounds: STORE_BACKGROUNDS.filter((bg) => ownedBackgrounds.includes(bg.id)).length,
  };
  const activeTabOwnedCount = bagCountByTab[activeTab];

  // Deduplicated quick recipients list excluding current user
  const mergedRecipients = (() => {
    const map = new Map<string, { id: number | string; name: string; avatar?: string }>();
    for (const p of roomParticipants) {
      if (p && String(p.id) !== String(user.id)) {
        map.set(String(p.id), { id: p.id, name: p.name, avatar: p.avatar });
      }
    }
    for (const q of quickRecipients) {
      if (q && String(q.id) !== String(user.id) && !map.has(String(q.id))) {
        map.set(String(q.id), q);
      }
    }
    return Array.from(map.values()).slice(0, 12);
  })();

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  };

  const handlePurchase = async (itemType: StoreItemCategory, itemId: string) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/store/purchase', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ userId: user.id, itemType, itemId }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice('err', data.error || 'تعذر إتمام عملية الشراء');
        return;
      }
      if (data.user) onUserUpdated(data.user);
      const labelMap: Record<StoreItemCategory, string> = {
        frame: 'تم شراء الإطار وتجهيزه على صورتك بنجاح',
        entrance: 'تم شراء الدخولية وتفعيلها عند دخول الغرف بنجاح',
        bubble: 'تم شراء الفقاعة وتفعيلها في الدردشة بنجاح',
        background: 'تم شراء الخلفية وتفعيلها لغرفتك بنجاح',
      };
      showNotice('ok', labelMap[itemType]);
    } catch {
      showNotice('err', 'تعذر الاتصال بالخادم، حاول مجدداً');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEquip = async (itemType: StoreItemCategory, itemId: string | null) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/store/equip', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ userId: user.id, itemType, itemId }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice('err', data.error || 'تعذر تحديث التجهيز');
        return;
      }
      if (data.user) onUserUpdated(data.user);
      showNotice('ok', itemId ? 'تم التفعيل في الحقيبة بنجاح' : 'تم إلغاء التفعيل');
    } catch {
      showNotice('err', 'تعذر الاتصال بالخادم');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendGift = async () => {
    if (!giftTargetItem || isSubmitting) return;
    const cleanTarget = giftRecipientIdInput.trim();
    if (!cleanTarget) {
      showNotice('err', 'يرجى إدخال آيدي الصديق أو اختياره من القائمة');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/store/gift', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          senderId: user.id,
          recipientId: cleanTarget,
          itemType: giftTargetItem.itemType,
          itemId: giftTargetItem.itemId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice('err', data.error || 'تعذر إرسال الهدية');
        return;
      }
      if (data.sender) onUserUpdated(data.sender);
      showNotice(
        'ok',
        `تم إهداء "${giftTargetItem.name}" إلى ${data.recipientName || `المستخدم ${cleanTarget}`} بنجاح`
      );
      setGiftTargetItem(null);
      setGiftRecipientIdInput('');
    } catch {
      showNotice('err', 'تعذر الاتصال بالخادم');
    } finally {
      setIsSubmitting(false);
    }
  };

  const triggerEntrancePreview = (item: StoreEntranceItem) => {
    if (entranceTimerRef.current) clearTimeout(entranceTimerRef.current);
    const previewId = `store-preview-${Date.now()}-${item.id}`;
    setPreviewEntrance({
      id: previewId,
      entranceId: item.id,
      userId: user.id,
      userName: user.name,
      userAvatar: user.avatar,
      equippedFrameId: user.equippedFrameId,
      userLevel: user.level,
    });
    const previewDuration = item.durationMs ? Math.max(2500, item.durationMs + 150) : 4850;
    entranceTimerRef.current = setTimeout(() => {
      setPreviewEntrance((prev) => (prev?.id === previewId ? null : prev));
    }, previewDuration);
  };

  const renderSplitFooter = (
    itemType: StoreItemCategory,
    itemId: string,
    itemName: string,
    price: number,
    isOwned: boolean,
    isEquipped: boolean
  ) => {
    return (
      <div className="grid grid-cols-2 border-t border-[#E5E0F3] h-[42px] shrink-0">
        {isEquipped ? (
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleEquip(itemType, null)}
            className="bg-[#F5F3FF] hover:bg-[#EDE9FE] text-[#6D28D9] text-[13px] font-black flex items-center justify-center gap-1 cursor-pointer active:opacity-85 transition-colors"
          >
            <Check size={14} strokeWidth={3} />
            <span>مُجهّز</span>
          </button>
        ) : isOwned ? (
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleEquip(itemType, itemId)}
            className="bg-[#EDE9FE] hover:bg-[#DDD6FE] text-[#5B21B6] text-[13px] font-black flex items-center justify-center cursor-pointer active:opacity-85 transition-colors"
          >
            <span>تفعيل</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handlePurchase(itemType, itemId)}
            className="bg-gradient-to-l from-[#D97706] to-[#F59E0B] text-white text-[13px] font-black flex items-center justify-center cursor-pointer active:opacity-90 transition-opacity"
          >
            <span>شراء</span>
          </button>
        )}

        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => {
            setGiftRecipientIdInput('');
            setGiftTargetItem({ itemType, itemId, name: itemName, price });
          }}
          className="bg-white hover:bg-[#F7F6FB] text-[#6D28D9] text-[13px] font-black flex items-center justify-center border-s border-[#E5E0F3] cursor-pointer active:bg-[#F5F3FF] transition-colors"
        >
          <span>إرسال</span>
        </button>
      </div>
    );
  };

  const { dir } = useAppI18n();

  return (
    <div
      className="fixed inset-0 z-[120] bg-[#F7F6FB] text-[#1B1333] flex flex-col font-sans select-none overflow-hidden"
      dir={dir}
    >
      {/* Top Bar in Unified Alabaster-Lavender + Royal Purple */}
      <header
        style={{ paddingTop: 'calc(0.55rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
        className="px-4 pb-2.5 bg-white border-b border-[#E5E0F3] flex items-center justify-between gap-2 shrink-0"
      >
        <button
          type="button"
          onClick={() => (isBagPage ? setIsBagPage(false) : onClose())}
          className="w-10 h-10 rounded-full hover:bg-[#F5F3FF] flex items-center justify-center text-[#1B1333] cursor-pointer active:scale-90 transition-transform"
          aria-label="رجوع"
        >
          <ChevronRight size={24} strokeWidth={2.4} className="rtl-flip" />
        </button>

        <h1 className="text-[18px] font-black text-[#1B1333] tracking-tight">
          {isBagPage ? 'الحقيبة' : 'المتجر'}
        </h1>

        {isBagPage ? (
          <button
            type="button"
            onClick={() => setIsBagPage(false)}
            className="h-9 px-3.5 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] text-xs font-black flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
          >
            <ShoppingBag size={14} strokeWidth={2.4} />
            <span>المتجر</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIsBagPage(true)}
            className="h-9 px-3.5 rounded-full bg-gradient-to-l from-[#7C3AED] to-[#6D28D9] text-white text-xs font-black flex items-center gap-1.5 shadow-[0_2px_10px_rgba(124,58,237,0.28)] cursor-pointer active:scale-95 transition-transform"
          >
            <Backpack size={15} strokeWidth={2.4} />
            <span>الحقيبة</span>
          </button>
        )}
      </header>

      {/* Slim Coin Balance Strip */}
      <div className="px-4 py-2 bg-[#F7F6FB] border-b border-[#E5E0F3]/80 flex items-center justify-between shrink-0">
        {isBagPage ? (
          <>
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#5B507A]">
              <Backpack size={14} className="text-[#7C3AED]" />
              <span>مقتنياتك:</span>
              <span className="text-sm font-black text-[#6D28D9] tabular-nums">
                {(
                  bagCountByTab.frames +
                  bagCountByTab.entrances +
                  bagCountByTab.bubbles +
                  bagCountByTab.backgrounds
                ).toLocaleString('en-US')}
              </span>
              <span className="text-[11px] text-[#5B507A]">عنصر</span>
            </div>
            <div className="flex items-center gap-1 text-xs font-bold text-[#B45309]">
              <span className="tabular-nums">{balance.toLocaleString('en-US')}</span>
              <CoinEmblem3D className="w-4 h-4 shrink-0" />
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#5B507A]">
              <span>الرصيد:</span>
              <span className="text-sm font-black text-[#B45309] tabular-nums">
                {balance.toLocaleString('en-US')}
              </span>
              <CoinEmblem3D className="w-4 h-4 shrink-0" />
            </div>
            {onOpenWallet && (
              <button
                type="button"
                onClick={onOpenWallet}
                className="h-7 px-3 rounded-full bg-gradient-to-l from-[#D97706] to-[#F59E0B] text-white text-[11px] font-black flex items-center gap-1 shadow-xs cursor-pointer active:scale-95 transition-transform"
              >
                <Plus size={12} strokeWidth={3} />
                <span>شحن</span>
              </button>
            )}
          </>
        )}
      </div>

      {/* 4 Category Tabs with Vertical Dividers & Royal Purple-Gold Smile Underline */}
      <nav className="bg-white border-b border-[#E5E0F3] px-2 pt-2.5 pb-2 shrink-0">
        <div className="grid grid-cols-4 items-start max-w-xl mx-auto">
          {CATEGORY_TABS.map((tab, idx) => {
            const isActive = activeTab === tab.id;
            const tabBagCount = bagCountByTab[tab.id];
            return (
              <div key={tab.id} className="relative flex flex-col items-center">
                {idx > 0 && (
                  <span className="absolute right-0 top-1.5 h-4 w-px bg-[#E5E0F3]" />
                )}
                <button
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex flex-col items-center cursor-pointer transition-colors ${
                    isActive ? 'text-[#6D28D9] font-black' : 'text-[#5B507A] font-bold hover:text-[#1B1333]'
                  }`}
                >
                  <span className="text-[13.5px] leading-tight flex items-center gap-1">
                    <span>{tab.label}</span>
                    {isBagPage && (
                      <span className="text-[11px] font-black text-[#7C3AED] tabular-nums">
                        ({tabBagCount})
                      </span>
                    )}
                  </span>
                  <div className="h-3 flex items-center justify-center">
                    {isActive && <SmileUnderline />}
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </nav>

      {/* Feedback Toast */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="px-4 pt-2 shrink-0 max-w-xl w-full mx-auto z-20"
          >
            <div
              className={`rounded-xl px-3.5 py-2 text-xs font-black text-center border shadow-sm ${
                feedback.type === 'ok'
                  ? 'bg-[#F5F3FF] border-[#DDD6FE] text-[#5B21B6]'
                  : 'bg-[#FDECEC] border-[#F6BABA] text-[#9F1D1D]'
              }`}
            >
              {feedback.text}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main 2-Column Catalog Grid */}
      <main className="flex-1 overflow-y-auto px-3 pt-3 pb-8 max-w-2xl w-full mx-auto scrollbar-none">
        {isBagPage && activeTabOwnedCount === 0 && (
          <div className="mt-10 bg-white rounded-3xl border border-[#E5E0F3] p-7 text-center space-y-3 shadow-[0_4px_18px_rgba(27,19,51,0.05)]">
            <div className="w-14 h-14 rounded-2xl bg-[#F5F3FF] border border-[#DDD6FE] mx-auto flex items-center justify-center">
              <Backpack size={26} className="text-[#7C3AED]" />
            </div>
            <h3 className="text-base font-black text-[#1B1333]">لا توجد عناصر مملوكة في هذا القسم</h3>
            <p className="text-xs text-[#5B507A] leading-relaxed">
              تصفح المتجر واختر ما يناسبك من هذا القسم لتظهر مقتنياتك هنا ويمكنك تفعيلها في أي وقت.
            </p>
            <button
              type="button"
              onClick={() => setIsBagPage(false)}
              className="mt-1 h-10 px-6 rounded-2xl bg-gradient-to-l from-[#7C3AED] to-[#6D28D9] text-white text-xs font-black inline-flex items-center gap-1.5 shadow-sm cursor-pointer active:scale-95 transition-transform"
            >
              <ShoppingBag size={14} strokeWidth={2.5} />
              <span>تصفح المتجر</span>
            </button>
          </div>
        )}

        {activeTab === 'frames' && !isBagPage && (
          <div className="flex items-center gap-2 mb-3 overflow-x-auto scrollbar-none pb-0.5">
            {[
              { id: 'all' as const, label: 'الكل', count: STORE_FRAMES.length },
              {
                id: 'flags' as const,
                label: 'أعلام الدول',
                count: STORE_FRAMES.filter((f) => f.category === 'flags').length,
              },
              {
                id: 'classic' as const,
                label: 'إطارات مميزة',
                count: STORE_FRAMES.filter((f) => f.category !== 'flags').length,
              },
            ].map((pill) => {
              const active = frameFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setFrameFilter(pill.id)}
                  className={`shrink-0 h-8 px-3.5 rounded-xl border text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#6D28D9] border-[#6D28D9] text-white shadow-[0_2px_8px_rgba(109,40,217,0.22)]'
                      : 'bg-white border-[#E5E0F3] text-[#5B507A] hover:border-[#C4B5FD]'
                  }`}
                >
                  <span>{pill.label}</span>
                  <span
                    className={`text-[10px] font-black tabular-nums ${
                      active ? 'text-white/85' : 'text-[#7C3AED]'
                    }`}
                  >
                    ({pill.count})
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {activeTab === 'frames' && visibleFrames.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            {visibleFrames.map((frame) => {
              const isOwned = ownedFrames.includes(frame.id);
              const isEquipped = resolvedEquippedFrameId === frame.id;
              return (
                <div
                  key={frame.id}
                  className="bg-white rounded-2xl border border-[#E5E0F3] shadow-[0_2px_10px_rgba(27,19,51,0.04)] overflow-hidden flex flex-col justify-between"
                >
                  <div
                    onClick={() => setPreviewFrame(frame)}
                    className="relative h-28 flex items-center justify-center px-2 overflow-visible cursor-pointer group"
                    title="اضغط للمعاينة المتحركة"
                  >
                    <AvatarWithFrame
                      src={user.avatar}
                      name={user.name}
                      frameId={frame.id}
                      size={48}
                      animated={false}
                      avatarClassName="border border-[#E5E0F3] bg-[#F5F3FF]"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewFrame(frame);
                      }}
                      className="absolute bottom-1.5 left-2 h-6 px-2 rounded-full bg-[#F5F3FF] hover:bg-[#EDE9FE] border border-[#DDD6FE] text-[#6D28D9] text-[10px] font-black inline-flex items-center gap-1 cursor-pointer active:scale-90 transition-transform shadow-2xs"
                      title="معاينة الإطار متحركاً على صورتك"
                    >
                      <Play size={9} className="fill-current" />
                      <span>معاينة</span>
                    </button>
                  </div>

                  <div className="px-2 pb-2 text-center space-y-1">
                    <h3 className="text-[14px] font-black text-[#1B1333] truncate">
                      <CountryTextWithFlag text={frame.name} className="justify-center" />
                    </h3>
                    <div className="inline-flex items-center justify-center gap-1 text-[13px] font-bold text-[#5B507A] tabular-nums">
                      <span>{frame.durationDays || 7}/{frame.price.toLocaleString('en-US')} أيام</span>
                      <CoinEmblem3D className="w-4 h-4 shrink-0" />
                    </div>
                  </div>

                  {renderSplitFooter('frame', frame.id, frame.name, frame.price, isOwned, isEquipped)}
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'entrances' && visibleEntrances.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            {visibleEntrances.map((entry) => {
              const isOwned = ownedEntrances.includes(entry.id);
              const isEquipped = resolvedEquippedEntranceId === entry.id;
              return (
                <div
                  key={entry.id}
                  className="bg-white rounded-2xl border border-[#E5E0F3] shadow-[0_2px_10px_rgba(27,19,51,0.04)] overflow-hidden flex flex-col justify-between"
                >
                  <div
                    onClick={() => triggerEntrancePreview(entry)}
                    className="relative h-28 flex items-center justify-center pt-2 px-2 bg-white cursor-pointer"
                    title="اضغط لتشغيل معاينة الدخولية"
                  >
                    {entry.previewImage && !failedEntrancePreviews[entry.id] ? (
                      <img
                        src={entry.previewImage}
                        alt={entry.name}
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          setFailedEntrancePreviews((prev) => ({ ...prev, [entry.id]: true }))
                        }
                        className="max-h-24 max-w-[90%] rounded-xl object-contain"
                      />
                    ) : entry.svgaUrl && (!entry.spriteOverrides || Object.keys(entry.spriteOverrides).length === 0) ? (
                      <SvgaMiniPreview
                        svgaUrl={entry.svgaUrl}
                        heroPct={entry.svgaHeroPct ?? 0.45}
                        fallbackImage={entry.previewImage}
                        alt={entry.name}
                      />
                    ) : entry.videoUrl ? (
                      <EntranceVideoCanvas
                        videoUrl={entry.videoUrl}
                        effect={entry.videoEffect || DEFAULT_VIDEO_EFFECT}
                        animated={false}
                        muted
                        className="w-24 h-24"
                      />
                    ) : (
                      <Sparkles size={26} className="text-[#7C3AED]" />
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerEntrancePreview(entry);
                      }}
                      className="absolute bottom-1.5 left-2 h-6 px-2 rounded-full bg-[#F5F3FF] hover:bg-[#EDE9FE] border border-[#DDD6FE] text-[#6D28D9] text-[10px] font-black inline-flex items-center gap-1 cursor-pointer active:scale-90 transition-transform z-10 shadow-2xs"
                      title="تشغيل معاينة الدخولية داخل الغرفة"
                    >
                      <Play size={9} className="fill-current" />
                      <span>معاينة</span>
                    </button>
                  </div>

                  <div className="px-2 pb-2 text-center space-y-1">
                    <h3 className="text-[14px] font-black text-[#1B1333] truncate">{entry.name}</h3>
                    <div className="inline-flex items-center justify-center gap-1 text-[13px] font-bold text-[#5B507A] tabular-nums">
                      <span>{entry.durationDays || 7}/{entry.price.toLocaleString('en-US')} أيام</span>
                      <CoinEmblem3D className="w-4 h-4 shrink-0" />
                    </div>
                  </div>

                  {renderSplitFooter('entrance', entry.id, entry.name, entry.price, isOwned, isEquipped)}
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'bubbles' && visibleBubbles.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            {visibleBubbles.map((bubble) => {
              const isOwned = ownedBubbles.includes(bubble.id);
              const isEquipped = resolvedEquippedBubbleId === bubble.id;
              return (
                <div
                  key={bubble.id}
                  className="bg-white rounded-2xl border border-[#E5E0F3] shadow-[0_2px_10px_rgba(27,19,51,0.04)] overflow-hidden flex flex-col justify-between"
                >
                  <div
                    onClick={() => setPreviewBubble(bubble)}
                    className="relative h-28 flex items-center justify-center px-3 pt-2 cursor-pointer"
                    title="اضغط لمعاينة فقاعة الدردشة"
                  >
                    <ChatBubbleArtwork bubbleId={bubble.id} compact animated={false}>
                      <span className="block text-center text-[11px] font-bold truncate">
                        أهلاً بكم ✨
                      </span>
                    </ChatBubbleArtwork>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewBubble(bubble);
                      }}
                      className="absolute bottom-1.5 left-2 h-6 px-2 rounded-full bg-[#F5F3FF] hover:bg-[#EDE9FE] border border-[#DDD6FE] text-[#6D28D9] text-[10px] font-black inline-flex items-center gap-1 cursor-pointer active:scale-90 transition-transform z-10 shadow-2xs"
                      title="معاينة فقاعة الدردشة"
                    >
                      <Play size={9} className="fill-current" />
                      <span>معاينة</span>
                    </button>
                  </div>

                  <div className="px-2 pb-2 text-center space-y-1">
                    <h3 className="text-[14px] font-black text-[#1B1333] truncate">{bubble.name}</h3>
                    <div className="inline-flex items-center justify-center gap-1 text-[13px] font-bold text-[#5B507A] tabular-nums">
                      <span>{bubble.durationDays || 7}/{bubble.price.toLocaleString('en-US')} أيام</span>
                      <CoinEmblem3D className="w-4 h-4 shrink-0" />
                    </div>
                  </div>

                  {renderSplitFooter('bubble', bubble.id, bubble.name, bubble.price, isOwned, isEquipped)}
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'backgrounds' && visibleBackgrounds.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            {visibleBackgrounds.map((bg) => {
              const isOwned = ownedBackgrounds.includes(bg.id);
              const isEquipped = resolvedEquippedBackgroundId === bg.id;
              return (
                <div
                  key={bg.id}
                  className="bg-white rounded-2xl border border-[#E5E0F3] shadow-[0_2px_10px_rgba(27,19,51,0.04)] overflow-hidden flex flex-col justify-between"
                >
                  <div
                    onClick={() => setPreviewBackground(bg)}
                    className="relative pt-3 pb-2 flex items-center justify-center cursor-pointer"
                    title="اضغط لمعاينة الخلفية داخل الغرفة"
                  >
                    <img
                      src={bg.imageUrl}
                      alt={bg.name}
                      className="w-[70px] h-[122px] rounded-lg object-cover border border-[#E5E0F3] shadow-sm"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewBackground(bg);
                      }}
                      className="absolute bottom-2 left-2 h-6 px-2 rounded-full bg-[#F5F3FF] hover:bg-[#EDE9FE] border border-[#DDD6FE] text-[#6D28D9] text-[10px] font-black inline-flex items-center gap-1 cursor-pointer active:scale-90 transition-transform shadow-2xs"
                      title="معاينة الخلفية داخل الغرفة"
                    >
                      <Play size={9} className="fill-current" />
                      <span>معاينة</span>
                    </button>
                  </div>

                  <div className="px-2 pb-2 text-center space-y-1">
                    <h3 className="text-[14px] font-black text-[#1B1333] truncate">{bg.name}</h3>
                    <div className="inline-flex items-center justify-center gap-1 text-[13px] font-bold text-[#5B507A] tabular-nums">
                      <span>{bg.durationDays || 7}/{bg.price.toLocaleString('en-US')} أيام</span>
                      <CoinEmblem3D className="w-4 h-4 shrink-0" />
                    </div>
                  </div>

                  {renderSplitFooter('background', bg.id, bg.name, bg.price, isOwned, isEquipped)}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Interactive Entrance Preview Backdrop (Simulated Room behind Transparent Entrance!) */}
      <AnimatePresence>
        {previewEntrance && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewEntrance(null)}
            className="fixed inset-0 z-[140] bg-gradient-to-b from-[#0D0A18]/95 via-[#140F26]/95 to-[#0D0A18]/95 flex flex-col justify-between p-4"
          >
            <div className="flex items-center justify-between pt-4 px-2">
              <span className="text-xs font-black text-[#FDE68A]">معاينة حية داخل الغرفة</span>
              <button
                type="button"
                onClick={() => setPreviewEntrance(null)}
                className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center"
              >
                <X size={16} />
              </button>
            </div>
            {/* Mock room mic grid so user verifies transparent integration directly over the room */}
            <div className="grid grid-cols-5 gap-3 px-2 my-auto opacity-45 pointer-events-none">
              {Array.from({ length: 10 }, (_, idx) => (
                <div key={idx} className="flex flex-col items-center gap-1.5">
                  <div className="w-11 h-11 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-white/60">
                    <Mic size={16} />
                  </div>
                  <div className="w-9 h-1.5 rounded-full bg-white/15" />
                </div>
              ))}
            </div>
            <div className="text-center pb-6 text-[11px] font-bold text-white/65">
              اضغط في أي مكان لإغلاق المعاينة
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <RoomEntranceOverlay entrance={previewEntrance} customEntrances={customEntrances} zIndexClass="z-[150]" />

      {/* Interactive Frame Preview Modal */}
      <AnimatePresence>
        {previewFrame && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewFrame(null)}
            className="fixed inset-0 z-[145] bg-black/72 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.92 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.92 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs rounded-3xl bg-white border border-[#E5E0F3] p-5 text-center space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-[#6D28D9]">معاينة الإطار</span>
                <button
                  type="button"
                  onClick={() => setPreviewFrame(null)}
                  className="w-7 h-7 rounded-full bg-[#F5F3FF] text-[#1B1333] flex items-center justify-center cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
              <div className="h-36 rounded-2xl bg-gradient-to-b from-[#0D0A18] to-[#1E1338] flex items-center justify-center">
                <AvatarWithFrame
                  src={user.avatar}
                  name={user.name}
                  frameId={previewFrame.id}
                  size={74}
                  animated={previewFrame.isAnimated}
                  avatarClassName="border-2 border-[#8B5CF6]"
                />
              </div>
              <div>
                <h3 className="text-base font-black text-[#1B1333]">
                  <CountryTextWithFlag text={previewFrame.name} className="justify-center" />
                </h3>
                <p className="text-xs text-[#5B507A] mt-1">{previewFrame.subtitle}</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Chat Bubble Preview Modal */}
      <AnimatePresence>
        {previewBubble && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewBubble(null)}
            className="fixed inset-0 z-[145] bg-black/72 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.92 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.92 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs rounded-3xl bg-white border border-[#E5E0F3] p-5 text-center space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-[#6D28D9]">معاينة فقاعة الدردشة</span>
                <button
                  type="button"
                  onClick={() => setPreviewBubble(null)}
                  className="w-7 h-7 rounded-full bg-[#F5F3FF] text-[#1B1333] flex items-center justify-center cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
              <div className="rounded-2xl bg-[#140F26] p-4 flex items-start gap-2.5 text-start" dir={dir}>
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="w-8 h-8 rounded-full border border-[#8B5CF6] object-cover shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <span data-no-translate="true" className="text-[11px] font-black text-[#DDD6FE] block">{user.name}</span>
                  <ChatBubbleArtwork bubbleId={previewBubble.id}>
                    <span className="text-xs font-bold leading-relaxed block">
                      مساء الخير يا أصدقاء الغرفة ✨🌹
                    </span>
                  </ChatBubbleArtwork>
                </div>
              </div>
              <div>
                <h3 className="text-base font-black text-[#1B1333]">{previewBubble.name}</h3>
                <p className="text-xs text-[#5B507A] mt-1">{previewBubble.subtitle}</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-Screen Room Wallpaper Preview Modal */}
      <AnimatePresence>
        {previewBackground && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewBackground(null)}
            className="fixed inset-0 z-[145] bg-black flex flex-col justify-between p-4"
          >
            <img
              src={previewBackground.imageUrl}
              alt={previewBackground.name}
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="relative z-10 flex items-center justify-between pt-4">
              <span className="px-3 py-1 rounded-full bg-black/60 border border-white/20 text-xs font-black text-white">
                {previewBackground.name}
              </span>
              <button
                type="button"
                onClick={() => setPreviewBackground(null)}
                className="w-9 h-9 rounded-full bg-black/60 border border-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="relative z-10 grid grid-cols-5 gap-3 px-2 my-auto opacity-85 pointer-events-none">
              {Array.from({ length: 10 }, (_, idx) => (
                <div key={idx} className="flex flex-col items-center gap-1.5">
                  <div className="w-11 h-11 rounded-full bg-black/45 border border-white/30 flex items-center justify-center text-white">
                    <Mic size={16} />
                  </div>
                  <span className="text-[10px] font-bold text-white drop-shadow">مقعد {idx + 1}</span>
                </div>
              ))}
            </div>
            <div className="relative z-10 text-center pb-4">
              <span className="px-4 py-1.5 rounded-full bg-black/60 text-xs font-bold text-white/90">
                اضغط لإغلاق المعاينة
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Gift ("إرسال") Recipient Modal */}
      <AnimatePresence>
        {giftTargetItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setGiftTargetItem(null)}
            className="fixed inset-0 z-[150] bg-black/72 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-white border border-[#E5E0F3] p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Gift size={18} className="text-[#7C3AED]" />
                  <h3 className="text-base font-black text-[#1B1333]">إهداء إلى صديق</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setGiftTargetItem(null)}
                  className="w-8 h-8 rounded-full bg-[#F5F3FF] text-[#1B1333] flex items-center justify-center cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="rounded-2xl bg-[#F7F6FB] border border-[#E5E0F3] p-3 flex items-center justify-between">
                <span className="text-sm font-black text-[#1B1333]">
                  <CountryTextWithFlag text={giftTargetItem.name} />
                </span>
                <div className="flex items-center gap-1 text-sm font-black text-[#B45309] tabular-nums">
                  <span>{giftTargetItem.price.toLocaleString('en-US')}</span>
                  <CoinEmblem3D className="w-4 h-4" />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black text-[#5B507A] block">آيدي المستلم (UID)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={giftRecipientIdInput}
                  onChange={(e) => setGiftRecipientIdInput(e.target.value)}
                  placeholder="أدخل آيدي الصديق..."
                  className="w-full h-11 px-3.5 rounded-xl bg-[#F7F6FB] border border-[#E5E0F3] focus:border-[#7C3AED] outline-none text-sm font-bold text-[#1B1333]"
                />
              </div>

              {mergedRecipients.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1 text-[11px] font-black text-[#5B507A]">
                    <Users size={12} />
                    <span>اختر سريعاً:</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                    {mergedRecipients.map((r) => {
                      const active = giftRecipientIdInput.trim() === String(r.id);
                      return (
                        <button
                          key={String(r.id)}
                          type="button"
                          onClick={() => setGiftRecipientIdInput(String(r.id))}
                          className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#F5F3FF] border-[#7C3AED] text-[#5B21B6]'
                              : 'bg-[#F7F6FB] border-[#E5E0F3] text-[#5B507A]'
                          }`}
                        >
                          {r.avatar && (
                            <img src={r.avatar} alt="" className="w-4 h-4 rounded-full object-cover" />
                          )}
                          <span className="truncate max-w-[110px]">{r.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={isSubmitting || !giftRecipientIdInput.trim()}
                onClick={handleSendGift}
                className="w-full h-11 rounded-2xl bg-gradient-to-l from-[#D97706] to-[#F59E0B] text-white font-black text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer active:scale-98 transition-transform"
              >
                <Send size={15} className="rotate-180" />
                <span>تأكيد الإرسال</span>
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
