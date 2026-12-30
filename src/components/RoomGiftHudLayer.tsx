import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  LuckyComboOverlay,
  ActiveLuckyComboState,
  LuckyWinPopup,
  LuckyJackpotNotice,
} from './LuckyComboOverlay.tsx';
import { GiftSvgArt, GiftEffectType, GiftImpactEffectSvg } from './GiftSvgArt.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

export interface ActiveGiftBannerState {
  bannerKey?: string;
  senderId?: number | string;
  senderName: string;
  senderAvatar: string;
  giftId: string;
  giftName: string;
  effectType?: GiftEffectType;
  quantity: number;
  comboCount?: number;
  isLucky?: boolean;
  luckyTotalWon?: number;
  recipientName: string;
  expiresAt?: number;
}

export interface FlyingGiftItem {
  id: string;
  giftId: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  fanOffsetX?: number;
  isBurst?: boolean;
  effectType: GiftEffectType;
  isLite?: boolean;
  expiresAt: number;
}

interface RoomGiftHudSnapshot {
  activeGiftBanners: ActiveGiftBannerState[];
  activeLuckyCombo: ActiveLuckyComboState | null;
  luckyPopups: LuckyWinPopup[];
  luckyJackpotNotice: LuckyJackpotNotice | null;
  flyingGifts: FlyingGiftItem[];
}

const MAX_ACTIVE_GIFT_BANNERS = 4;

const hudState: RoomGiftHudSnapshot = {
  activeGiftBanners: [],
  activeLuckyCombo: null,
  luckyPopups: [],
  luckyJackpotNotice: null,
  flyingGifts: [],
};

const listeners = new Set<() => void>();
let giftBannerTimer: ReturnType<typeof setTimeout> | null = null;
let luckyComboTimer: ReturnType<typeof setTimeout> | null = null;
let luckyJackpotTimer: ReturnType<typeof setTimeout> | null = null;
let luckyPopupsCleanupTimer: ReturnType<typeof setTimeout> | null = null;
let flyingGiftsCleanupTimer: ReturnType<typeof setTimeout> | null = null;

let notifyScheduled = false;

function notifyHudListeners() {
  if (notifyScheduled) return;
  notifyScheduled = true;
  const flush = () => {
    notifyScheduled = false;
    listeners.forEach((fn) => {
      try {
        fn();
      } catch {}
    });
  };
  if (typeof queueMicrotask === 'function') {
    queueMicrotask(flush);
  } else {
    Promise.resolve().then(flush);
  }
}

function buildGiftBannerKey(
  senderId: number | string | undefined,
  senderName: string,
  giftId: string,
  recipientName: string
): string {
  const senderKey =
    senderId !== undefined && senderId !== null && String(senderId).trim() !== ''
      ? String(senderId).trim()
      : (senderName || 'member').trim();
  return `${senderKey}::${giftId}::${recipientName || 'host'}`;
}

function scheduleGiftBannerSweep() {
  if (giftBannerTimer) {
    clearTimeout(giftBannerTimer);
    giftBannerTimer = null;
  }
  if (hudState.activeGiftBanners.length === 0) return;

  const now = Date.now();
  const nextExpiry = Math.min(...hudState.activeGiftBanners.map((b) => b.expiresAt || now + 3600));
  const waitMs = Math.max(80, nextExpiry - now + 20);
  giftBannerTimer = setTimeout(() => {
    const t = Date.now();
    hudState.activeGiftBanners = hudState.activeGiftBanners.filter((b) => (b.expiresAt || 0) > t);
    giftBannerTimer = null;
    notifyHudListeners();
    if (hudState.activeGiftBanners.length > 0) {
      scheduleGiftBannerSweep();
    }
  }, waitMs);
}

export function getRoomLuckyComboHud(): ActiveLuckyComboState | null {
  return hudState.activeLuckyCombo;
}

export function setRoomLuckyComboHud(
  nextOrUpdater:
    | ActiveLuckyComboState
    | null
    | ((prev: ActiveLuckyComboState | null) => ActiveLuckyComboState | null),
  autoDismissMs?: number
) {
  const nextVal =
    typeof nextOrUpdater === 'function'
      ? nextOrUpdater(hudState.activeLuckyCombo)
      : nextOrUpdater;
  hudState.activeLuckyCombo = nextVal;

  if (autoDismissMs && nextVal) {
    if (luckyComboTimer) clearTimeout(luckyComboTimer);
    luckyComboTimer = setTimeout(() => {
      hudState.activeLuckyCombo = null;
      luckyComboTimer = null;
      notifyHudListeners();
    }, autoDismissMs);
  } else if (!nextVal && luckyComboTimer) {
    clearTimeout(luckyComboTimer);
    luckyComboTimer = null;
  }

  notifyHudListeners();
}

export function upsertRoomGiftBannerHud(
  banner: Omit<ActiveGiftBannerState, 'bannerKey' | 'expiresAt'> & {
    keepPreviousLuckyWonOnCombo?: boolean;
  },
  autoDismissMs: number = 3600
) {
  const now = Date.now();
  const expiresAt = now + Math.max(1000, autoDismissMs);
  const bannerKey = buildGiftBannerKey(
    banner.senderId,
    banner.senderName,
    banner.giftId,
    banner.recipientName
  );
  const { keepPreviousLuckyWonOnCombo, ...bannerFields } = banner;

  const activeList = hudState.activeGiftBanners.filter((b) => (b.expiresAt || 0) > now);
  const existingIdx = activeList.findIndex((b) => b.bannerKey === bannerKey);

  if (existingIdx !== -1) {
    const prev = activeList[existingIdx];
    const nextEntry: ActiveGiftBannerState = {
      ...prev,
      ...bannerFields,
      bannerKey,
      luckyTotalWon: keepPreviousLuckyWonOnCombo
        ? prev.luckyTotalWon || 0
        : bannerFields.luckyTotalWon ?? 0,
      expiresAt,
    };
    const nextList = [...activeList];
    nextList[existingIdx] = nextEntry;
    hudState.activeGiftBanners = nextList;
  } else {
    const nextEntry: ActiveGiftBannerState = {
      ...bannerFields,
      bannerKey,
      luckyTotalWon: bannerFields.luckyTotalWon ?? 0,
      expiresAt,
    };
    const trimmed =
      activeList.length >= MAX_ACTIVE_GIFT_BANNERS
        ? activeList.slice(-(MAX_ACTIVE_GIFT_BANNERS - 1))
        : activeList;
    hudState.activeGiftBanners = [...trimmed, nextEntry];
  }

  scheduleGiftBannerSweep();
  notifyHudListeners();
}

export function creditRoomGiftBannerLuckyWinHud(
  payload: {
    senderId?: number | string;
    senderName: string;
    senderAvatar?: string;
    giftId: string;
    giftName: string;
    quantity: number;
    comboCount?: number;
    recipientName: string;
    winCoins: number;
    fallbackTotalWon?: number;
  },
  autoDismissMs: number = 4200
) {
  const now = Date.now();
  const expiresAt = now + Math.max(1000, autoDismissMs);
  const activeList = hudState.activeGiftBanners.filter((b) => (b.expiresAt || 0) > now);
  const senderStr = payload.senderId !== undefined ? String(payload.senderId) : '';
  const matchIdx = activeList.findIndex(
    (b) =>
      b.giftId === payload.giftId &&
      String(b.senderId ?? '') === senderStr
  );

  if (matchIdx !== -1) {
    const prev = activeList[matchIdx];
    const nextList = [...activeList];
    nextList[matchIdx] = {
      ...prev,
      isLucky: true,
      luckyTotalWon: (prev.luckyTotalWon || 0) + payload.winCoins,
      expiresAt,
    };
    hudState.activeGiftBanners = nextList;
  } else {
    const bannerKey = buildGiftBannerKey(
      payload.senderId,
      payload.senderName,
      payload.giftId,
      payload.recipientName
    );
    const trimmed =
      activeList.length >= MAX_ACTIVE_GIFT_BANNERS
        ? activeList.slice(-(MAX_ACTIVE_GIFT_BANNERS - 1))
        : activeList;
    hudState.activeGiftBanners = [
      ...trimmed,
      {
        bannerKey,
        senderId: payload.senderId,
        senderName: payload.senderName,
        senderAvatar: payload.senderAvatar || '',
        giftId: payload.giftId,
        giftName: payload.giftName,
        quantity: payload.quantity,
        comboCount: payload.comboCount || 1,
        isLucky: true,
        luckyTotalWon: payload.fallbackTotalWon ?? payload.winCoins,
        recipientName: payload.recipientName,
        expiresAt,
      },
    ];
  }

  scheduleGiftBannerSweep();
  notifyHudListeners();
}

function scheduleLuckyPopupSweep() {
  if (luckyPopupsCleanupTimer) clearTimeout(luckyPopupsCleanupTimer);
  if (hudState.luckyPopups.length === 0) {
    luckyPopupsCleanupTimer = null;
    return;
  }
  const now = Date.now();
  const nextExpiry = Math.min(...hudState.luckyPopups.map((p) => p.expiresAt || now + 1080));
  const waitMs = Math.max(80, nextExpiry - now + 20);
  luckyPopupsCleanupTimer = setTimeout(() => {
    const t = Date.now();
    hudState.luckyPopups = hudState.luckyPopups.filter((p) => (p.expiresAt || 0) > t);
    luckyPopupsCleanupTimer = null;
    notifyHudListeners();
    if (hudState.luckyPopups.length > 0) {
      scheduleLuckyPopupSweep();
    }
  }, waitMs);
}

export function pushRoomLuckyPopupHud(popup: Omit<LuckyWinPopup, 'expiresAt'>) {
  const expiresAt = Date.now() + 1080;
  hudState.luckyPopups = [...hudState.luckyPopups.slice(-5), { ...popup, expiresAt }];
  scheduleLuckyPopupSweep();
  notifyHudListeners();
}

export function setRoomJackpotNoticeHud(
  notice: LuckyJackpotNotice | null,
  autoDismissMs: number = 3000
) {
  if (luckyJackpotTimer) {
    clearTimeout(luckyJackpotTimer);
    luckyJackpotTimer = null;
  }
  hudState.luckyJackpotNotice = notice;
  if (notice && autoDismissMs > 0) {
    luckyJackpotTimer = setTimeout(() => {
      hudState.luckyJackpotNotice = null;
      luckyJackpotTimer = null;
      notifyHudListeners();
    }, autoDismissMs);
  }
  notifyHudListeners();
}

function scheduleFlyingGiftSweep() {
  if (flyingGiftsCleanupTimer) clearTimeout(flyingGiftsCleanupTimer);
  if (hudState.flyingGifts.length === 0) {
    flyingGiftsCleanupTimer = null;
    return;
  }
  const now = Date.now();
  const nextExpiry = Math.min(...hudState.flyingGifts.map((f) => f.expiresAt));
  const waitMs = Math.max(80, nextExpiry - now + 20);
  flyingGiftsCleanupTimer = setTimeout(() => {
    const t = Date.now();
    hudState.flyingGifts = hudState.flyingGifts.filter((f) => f.expiresAt > t);
    flyingGiftsCleanupTimer = null;
    notifyHudListeners();
    if (hudState.flyingGifts.length > 0) {
      scheduleFlyingGiftSweep();
    }
  }, waitMs);
}

export function pushRoomFlyingGiftsBatchHud(
  items: Array<Omit<FlyingGiftItem, 'expiresAt'>>,
  isLite: boolean
) {
  if (items.length === 0) return;
  const now = Date.now();
  const expiresAt = now + 1180;
  const maxKeep = Math.max(isLite ? 20 : 28, items.length);
  const existingActive = hudState.flyingGifts.filter((f) => f.expiresAt > now);
  const nextBatch = items.map((item) => ({ ...item, expiresAt }));
  hudState.flyingGifts = [...existingActive, ...nextBatch].slice(-maxKeep);
  scheduleFlyingGiftSweep();
  notifyHudListeners();
}

export function pushRoomFlyingGiftHud(
  item: Omit<FlyingGiftItem, 'expiresAt'>,
  isLite: boolean
) {
  pushRoomFlyingGiftsBatchHud([item], isLite);
}

export function clearRoomGiftHud(options?: { keepCombo?: boolean; keepJackpot?: boolean }) {
  if (giftBannerTimer) {
    clearTimeout(giftBannerTimer);
    giftBannerTimer = null;
  }
  hudState.activeGiftBanners = [];

  if (!options?.keepCombo) {
    if (luckyComboTimer) {
      clearTimeout(luckyComboTimer);
      luckyComboTimer = null;
    }
    hudState.activeLuckyCombo = null;
  }

  if (!options?.keepJackpot) {
    if (luckyJackpotTimer) {
      clearTimeout(luckyJackpotTimer);
      luckyJackpotTimer = null;
    }
    hudState.luckyJackpotNotice = null;
  }

  if (luckyPopupsCleanupTimer) {
    clearTimeout(luckyPopupsCleanupTimer);
    luckyPopupsCleanupTimer = null;
  }
  hudState.luckyPopups = [];

  if (flyingGiftsCleanupTimer) {
    clearTimeout(flyingGiftsCleanupTimer);
    flyingGiftsCleanupTimer = null;
  }
  hudState.flyingGifts = [];

  notifyHudListeners();
}

interface RoomGiftHudLayerProps {
  userId: number | string;
  userName?: string;
  userAvatar?: string;
  onComboTap: () => void;
  onDismissCombo: () => void;
  isLowPerformanceMode?: boolean;
}

const RoomGiftHudLayerInner: React.FC<RoomGiftHudLayerProps> = ({
  userId,
  userName,
  userAvatar,
  onComboTap,
  onDismissCombo,
  isLowPerformanceMode = false,
}) => {
  const { dir } = useAppI18n();
  const [, setTick] = useState(0);

  useEffect(() => {
    const onUpdate = () => setTick((t) => (t + 1) & 0x7fffffff);
    listeners.add(onUpdate);
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  const { activeGiftBanners, activeLuckyCombo, luckyPopups, luckyJackpotNotice, flyingGifts } = hudState;
  const slideOffset = dir === 'rtl' ? 42 : -42;

  return (
    <>
      {/* Side Gift Support Banners (stacked vertically under each other when multiple supporters are active) */}
      <div
        className={`fixed ${dir === 'rtl' ? 'right-2' : 'left-2'} top-[55%] -translate-y-1/2 z-[59] pointer-events-none select-none max-w-[calc(100vw-16px)] flex flex-col items-start gap-1.5`}
        dir={dir}
      >
        <AnimatePresence initial={false}>
          {activeGiftBanners.map((banner) => {
            const bannerCount =
              banner.comboCount && banner.comboCount > 1
                ? banner.comboCount
                : banner.quantity;
            const isSelfLuckyBanner =
              Boolean(banner.isLucky) &&
              String(banner.senderId ?? '') === String(userId);
            const luckyWinTotal = isSelfLuckyBanner
              ? Math.max(
                  banner.luckyTotalWon || 0,
                  activeLuckyCombo && activeLuckyCombo.gift.id === banner.giftId
                    ? activeLuckyCombo.totalWon
                    : 0
                )
              : 0;
            const showOrangeWinCapsule = isSelfLuckyBanner && luckyWinTotal > 0;
            const bannerPopups = luckyPopups.filter(
              (pop) =>
                (!pop.giftId || pop.giftId === banner.giftId) &&
                (!pop.senderId || String(pop.senderId) === String(banner.senderId ?? ''))
            );
            const visibleLuckyPopups =
              bannerPopups.length > 3 ? bannerPopups.slice(-3) : bannerPopups;

            return (
              <motion.div
                key={banner.bannerKey || `${banner.senderName}-${banner.giftId}`}
                initial={{ opacity: 0, x: slideOffset, scale: 0.92 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: slideOffset * 0.75, scale: 0.92 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                className="relative flex items-center max-w-full gpu-layer"
              >
                <div
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(96, 206, 255, 0.88) 0%, rgba(44, 154, 244, 0.94) 55%, rgba(28, 118, 224, 0.98) 100%)',
                    boxShadow:
                      'inset 0 1px 0 rgba(255,255,255,0.45), 0 6px 20px rgba(14,116,214,0.34)',
                  }}
                  className={`relative z-10 flex items-center gap-2 rounded-full py-1 ps-1.5 ${
                    showOrangeWinCapsule ? 'pe-5' : 'pe-3.5'
                  }`}
                >
                  {banner.senderAvatar ? (
                    <img
                      src={banner.senderAvatar}
                      alt={banner.senderName}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border-[1.5px] border-white/90 shadow-sm shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-sky-900/60 text-white flex items-center justify-center text-xs font-black shrink-0 border-[1.5px] border-white/85">
                      👑
                    </div>
                  )}

                  <div className="flex flex-col text-start min-w-0 leading-tight max-w-[72px] sm:max-w-[96px]">
                    <div className="text-[11px] sm:text-[12px] font-black text-white truncate [text-shadow:0_1px_2px_rgba(3,105,161,0.5)]">
                      <span data-no-translate="true">{banner.senderName}</span>
                      <span> ،</span>
                    </div>
                    <div className="text-[10px] sm:text-[10.5px] font-bold text-white/95 truncate [text-shadow:0_1px_2px_rgba(3,105,161,0.45)]">
                      <span>أرسل إلى </span>
                      <span data-no-translate="true">{banner.recipientName}</span>
                    </div>
                  </div>

                  <div
                    dir="ltr"
                    className="relative shrink-0 flex items-center gap-1.5 pl-1 pr-0.5"
                  >
                    <div className="flex items-baseline">
                      <span className="text-[16px] sm:text-[18px] font-black italic text-white leading-none mr-0.5 [text-shadow:0_2px_6px_rgba(3,105,161,0.7)]">
                        ×
                      </span>
                      <span className="text-[22px] sm:text-[25px] font-black italic text-white leading-none tabular-nums [text-shadow:0_2px_8px_rgba(3,105,161,0.75)]">
                        {bannerCount}
                      </span>
                    </div>
                    <div className="flex items-center justify-center shrink-0 pointer-events-none">
                      <GiftSvgArt giftId={banner.giftId} size={32} animated={false} />
                    </div>
                  </div>
                </div>

                {showOrangeWinCapsule && (
                  <div className="relative z-20 -ms-3 shrink-0 flex items-center justify-center">
                    <div className="absolute -top-6 left-1/2 -translate-x-1/2 w-24 h-0 flex justify-center pointer-events-none">
                      {visibleLuckyPopups.map((pop) => (
                        <div
                          key={pop.id}
                          dir="ltr"
                          className="lucky-popup-rise absolute bottom-0 whitespace-nowrap font-black text-[14px] sm:text-[15px] text-[#FBBF24] tabular-nums [text-shadow:0_2px_4px_rgba(0,0,0,0.88),0_0_8px_rgba(245,158,11,0.45)]"
                        >
                          +{pop.winCoins.toLocaleString('en-US')}
                        </div>
                      ))}
                    </div>

                    <div
                      dir="ltr"
                      style={{
                        backgroundColor: '#F4513E',
                        backgroundImage:
                          'linear-gradient(135deg, rgba(255,255,255,0.12) 25%, transparent 25%), linear-gradient(225deg, rgba(255,255,255,0.12) 25%, transparent 25%), linear-gradient(45deg, rgba(124,45,18,0.08) 25%, transparent 25%), linear-gradient(315deg, rgba(124,45,18,0.08) 25%, transparent 25%)',
                        backgroundPosition: '7px 0, 7px 0, 0 0, 0 0',
                        backgroundSize: '14px 14px',
                        boxShadow:
                          'inset 0 2px 6px rgba(255, 224, 130, 0.32), 0 6px 16px rgba(185, 28, 28, 0.35)',
                      }}
                      className="relative px-3 sm:px-4 py-1.5 min-w-[78px] sm:min-w-[104px] rounded-full border-[2px] border-[#FDE047] flex items-center justify-center"
                    >
                      <span className="relative inline-grid place-items-center font-black text-[18px] sm:text-[22px] leading-none tabular-nums tracking-tight">
                        <span
                          aria-hidden="true"
                          className="col-start-1 row-start-1 translate-y-[2px] text-[#9A3412] select-none"
                        >
                          +{luckyWinTotal.toLocaleString('en-US')}
                        </span>
                        <span className="col-start-1 row-start-1 bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] to-[#F59E0B] bg-clip-text text-transparent drop-shadow-[0_1px_1px_rgba(124,45,18,0.45)]">
                          +{luckyWinTotal.toLocaleString('en-US')}
                        </span>
                      </span>
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Lucky Gift Floating Combo Orb & Jackpot Celebrations */}
      <LuckyComboOverlay
        activeCombo={activeLuckyCombo}
        jackpotNotice={luckyJackpotNotice}
        onComboTap={onComboTap}
        onDismissCombo={onDismissCombo}
        isLowPerformanceMode={isLowPerformanceMode}
        currentUserName={userName}
        currentUserAvatar={userAvatar}
      />

      {/* Flying Gift Trajectories Layer */}
      {flyingGifts.length > 0 && (
        <div className="fixed inset-0 pointer-events-none z-[55] overflow-hidden">
          {flyingGifts.map((flight) => {
            const dx = flight.endX - flight.startX;
            const dy = flight.endY - flight.startY;
            const fanX = flight.fanOffsetX || 0;
            const midDx = flight.isBurst ? dx * 0.54 + fanX : dx * 0.48;
            const midDy = flight.isBurst ? dy * 0.42 - 18 : dy * 0.48 - 28;
            const giftSize = flight.isBurst
              ? flight.isLite
                ? 74
                : 80
              : flight.isLite
              ? 90
              : 96;
            return (
              <div
                key={flight.id}
                style={{
                  position: 'absolute',
                  left: flight.startX,
                  top: flight.startY,
                  right: 'auto',
                  bottom: 'auto',
                  marginLeft: -48,
                  marginTop: -48,
                }}
                className="w-24 h-24 pointer-events-none flex items-center justify-center"
              >
                <div
                  style={
                    {
                      '--mid-dx': `${midDx}px`,
                      '--mid-dy': `${midDy}px`,
                      '--end-dx': `${dx}px`,
                      '--end-dy': `${dy}px`,
                    } as React.CSSProperties
                  }
                  className={`gift-flight-arc w-24 h-24 flex items-center justify-center ${
                    flight.isLite ? '' : 'drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]'
                  }`}
                >
                  {!flight.isLite && flight.effectType !== 'none' && (
                    <div className="absolute inset-0 flex items-center justify-center opacity-90 scale-110">
                      <GiftImpactEffectSvg effectType={flight.effectType} />
                    </div>
                  )}
                  <GiftSvgArt
                    giftId={flight.giftId}
                    size={giftSize}
                    animated={!flight.isLite && !isLowPerformanceMode}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
};

export const RoomGiftHudLayer = React.memo(RoomGiftHudLayerInner);
