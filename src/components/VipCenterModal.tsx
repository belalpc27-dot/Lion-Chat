import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { getAuthHeaders } from '../utils/authToken.ts';
import {
  ChevronRight,
  Crown,
  Play,
  Check,
  X,
  HelpCircle,
  Mic,
  Users,
  Gift,
  Lock,
  Sparkles,
  MessageSquare,
  EyeOff,
} from 'lucide-react';
import { User } from '../types';
import type { StoreEntranceItem } from '../data/storeCatalog.ts';
import {
  VIP_TIERS,
  MAX_VIP_LEVEL,
  VipTierConfig,
  getEffectiveVipLevel,
  getVipRemainingDays,
} from '../data/vipCatalog.ts';
import { AvatarWithFrame } from './AvatarWithFrame.tsx';
import { ChatBubbleArtwork } from './ChatBubbleArtwork.tsx';
import { VipBadgeChip } from './VipBadgeChip.tsx';
import { VipMicRing } from './VipMicRing.tsx';
import { CoinEmblem3D } from './CoinEmblem3D.tsx';
import { RoomEntranceOverlay, ActiveRoomEntrance } from './RoomEntranceOverlay.tsx';
import { AlphaVideoCanvas, preloadAlphaVideo } from './AlphaVideoCanvas.tsx';
import { getUnifiedBalance } from '../utils/wallet.ts';
import { useAppI18n } from '../utils/i18n.tsx';

interface VipCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User;
  onUserUpdated: (nextUser: User) => void;
  onOpenWallet?: () => void;
}

export const VipCenterModal: React.FC<VipCenterModalProps> = ({
  isOpen,
  onClose,
  user,
  onUserUpdated,
  onOpenWallet,
}) => {
  const effectiveVipLevel = getEffectiveVipLevel(user);
  const ownedVipLevels = Array.isArray(user.ownedVipLevels) ? user.ownedVipLevels : [];
  const remainingDays = effectiveVipLevel > 0 ? getVipRemainingDays(user.vipExpiresAt) : 0;

  const [selectedLevel, setSelectedLevel] = useState<number>(() =>
    effectiveVipLevel > 0 ? effectiveVipLevel : 1
  );
  const [busyAction, setBusyAction] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ text: string; kind: 'ok' | 'err' } | null>(null);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [previewBadgeTier, setPreviewBadgeTier] = useState<VipTierConfig | null>(null);
  const [previewFrameTier, setPreviewFrameTier] = useState<VipTierConfig | null>(null);
  const [previewBubbleTier, setPreviewBubbleTier] = useState<VipTierConfig | null>(null);
  const [previewProfileTier, setPreviewProfileTier] = useState<VipTierConfig | null>(null);
  const [previewMicTier, setPreviewMicTier] = useState<VipTierConfig | null>(null);
  const [previewEntrance, setPreviewEntrance] = useState<{
    active: ActiveRoomEntrance;
    item: StoreEntranceItem;
    tier: VipTierConfig;
    title: string;
  } | null>(null);

  const entranceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const swipeDirectionRef = useRef<1 | -1>(1);
  const tierStageRef = useRef<HTMLDivElement | null>(null);
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const suppressClickRef = useRef(false);
  const swipeGestureRef = useRef<{
    active: boolean;
    pointerType: 'touch' | 'mouse';
    startX: number;
    startY: number;
    lastX: number;
    startTime: number;
    axis: 'none' | 'x' | 'y';
  }>({
    active: false,
    pointerType: 'touch',
    startX: 0,
    startY: 0,
    lastX: 0,
    startTime: 0,
    axis: 'none',
  });

  const activeTier = VIP_TIERS.find((t) => t.level === selectedLevel) || VIP_TIERS[0];
  const userCoins = getUnifiedBalance(user);
  const isSelectedActive = effectiveVipLevel === activeTier.level;
  const isSelectedOwned =
    isSelectedActive || (ownedVipLevels.includes(activeTier.level) && effectiveVipLevel > 0);
  const canAfford = userCoins >= activeTier.price;

  const hasOpenSubModal = Boolean(
    previewEntrance ||
      previewBadgeTier ||
      previewFrameTier ||
      previewBubbleTier ||
      previewProfileTier ||
      previewMicTier ||
      showHelpModal
  );

  const applySwipeTransform = (offsetX: number) => {
    const el = tierStageRef.current;
    if (!el) return;
    el.style.transform = offsetX !== 0 ? `translate3d(${offsetX}px, 0, 0)` : '';
  };

  const selectTierLevel = (nextLevel: number) => {
    const clamped = Math.max(1, Math.min(MAX_VIP_LEVEL, nextLevel));
    if (clamped === selectedLevel) return;
    swipeDirectionRef.current = clamped > selectedLevel ? 1 : -1;
    setSelectedLevel(clamped);
    const el = tierStageRef.current;
    if (el && typeof el.animate === 'function') {
      try {
        el.animate(
          [
            { opacity: 0.78, transform: `translate3d(${clamped > selectedLevel ? -24 : 24}px, 0, 0)` },
            { opacity: 1, transform: 'translate3d(0, 0, 0)' },
          ],
          { duration: 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
      } catch {}
    }
  };

  const computeDragOffset = (dx: number) => {
    const tryingBeforeStart = selectedLevel <= 1 && dx < 0;
    const tryingAfterEnd = selectedLevel >= MAX_VIP_LEVEL && dx > 0;
    const factor = tryingBeforeStart || tryingAfterEnd ? 0.18 : 0.4;
    return Math.max(-46, Math.min(46, Math.round(dx * factor)));
  };

  const finishHorizontalSwipe = (dx: number, dt: number) => {
    applySwipeTransform(0);
    const triggered = Math.abs(dx) >= 44 || (Math.abs(dx) >= 24 && dt < 260);
    if (triggered) {
      if (dx > 0) {
        selectTierLevel(selectedLevel + 1);
      } else if (dx < 0) {
        selectTierLevel(selectedLevel - 1);
      }
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const initialLevel = effectiveVipLevel > 0 ? effectiveVipLevel : 1;
    setSelectedLevel(initialLevel);

    // Preload all VIP badge animations & posters prioritizing active + adjacent tiers
    const orderedTiers = [...VIP_TIERS].sort(
      (a, b) => Math.abs(a.level - initialLevel) - Math.abs(b.level - initialLevel)
    );
    orderedTiers.forEach((tier, idx) => {
      const preloadTierAssets = () => {
        if (tier.badge.alphaVideoUrl) {
          void preloadAlphaVideo(tier.badge.alphaVideoUrl);
        }
        if (tier.nameTag.alphaVideoUrl) {
          void preloadAlphaVideo(tier.nameTag.alphaVideoUrl);
        }
        if (idx < 3 && tier.roomCard.alphaVideoUrl) {
          void preloadAlphaVideo(tier.roomCard.alphaVideoUrl);
        }
        const imgUrls = [
          tier.badge.previewUrl,
          tier.entryBanner.previewImage,
          tier.micRing.previewUrl,
          tier.nameTag.previewUrl,
          tier.roomCard.previewUrl,
        ];
        imgUrls.forEach((url) => {
          if (!url) return;
          const img = new Image();
          img.decoding = 'async';
          img.src = url;
        });
      };
      if (idx < 3) {
        preloadTierAssets();
      } else {
        setTimeout(preloadTierAssets, (idx - 2) * 90);
      }
    });
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (entranceTimerRef.current) clearTimeout(entranceTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const id = setTimeout(() => setToastMsg(null), 2800);
    return () => clearTimeout(id);
  }, [toastMsg]);

  const stopEntrancePreview = () => {
    if (entranceTimerRef.current) {
      clearTimeout(entranceTimerRef.current);
      entranceTimerRef.current = null;
    }
    setPreviewEntrance(null);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onBack = (e: Event) => {
      if (previewEntrance) {
        e.preventDefault();
        stopEntrancePreview();
        return;
      }
      if (previewBadgeTier) {
        e.preventDefault();
        setPreviewBadgeTier(null);
        return;
      }
      if (previewFrameTier) {
        e.preventDefault();
        setPreviewFrameTier(null);
        return;
      }
      if (previewBubbleTier) {
        e.preventDefault();
        setPreviewBubbleTier(null);
        return;
      }
      if (previewProfileTier) {
        e.preventDefault();
        setPreviewProfileTier(null);
        return;
      }
      if (previewMicTier) {
        e.preventDefault();
        setPreviewMicTier(null);
        return;
      }
      if (showHelpModal) {
        e.preventDefault();
        setShowHelpModal(false);
        return;
      }
      e.preventDefault();
      onClose();
    };
    window.addEventListener('app-hardware-back', onBack);
    return () => window.removeEventListener('app-hardware-back', onBack);
  }, [
    isOpen,
    previewEntrance,
    previewBadgeTier,
    previewFrameTier,
    previewBubbleTier,
    previewProfileTier,
    previewMicTier,
    showHelpModal,
    onClose,
  ]);

  const triggerEntrancePreview = (tier: VipTierConfig, mode: 'ride' | 'banner') => {
    stopEntrancePreview();
    const item: StoreEntranceItem =
      mode === 'banner'
        ? {
            ...tier.entrance,
            id: tier.entryBanner.id,
            name: tier.entryBanner.name,
            subtitle: tier.entryBanner.subtitle,
            alphaVideoUrl: tier.entryBanner.alphaVideoUrl,
            previewImage: tier.entryBanner.previewImage,
            isEntryBanner: true,
            entryBannerAlphaVideoUrl: undefined,
            entryBannerSvgaUrl: undefined,
            entryBannerImage: undefined,
            soundUrl: '/vip/sounds/vip_banner_chime.mp3',
            durationMs: 4200,
          }
        : tier.entrance;

    setPreviewEntrance({
      tier,
      item,
      title:
        mode === 'banner'
          ? `معاينة شريط الدخول · ${tier.compactLabel}`
          : `معاينة الدخولية وشريط الترحيب · ${tier.compactLabel}`,
      active: {
        id: `vip-preview-${mode}-${tier.level}-${Date.now()}`,
        entranceId: item.id,
        userId: user.id,
        userName: user.name,
        userAvatar: user.avatar,
        equippedFrameId: tier.frame.id,
        userLevel: user.level,
      },
    });
    entranceTimerRef.current = setTimeout(() => {
      setPreviewEntrance(null);
    }, item.durationMs || 5300);
  };

  const handlePurchaseVip = async (tier: VipTierConfig) => {
    if (busyAction) return;
    if (userCoins < tier.price) {
      setToastMsg({ text: 'رصيد الكوينز غير كافٍ للاشتراك في هذه الرتبة', kind: 'err' });
      return;
    }

    setBusyAction(true);
    try {
      const res = await fetch('/api/vip/purchase', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ userId: user.id, vipLevel: tier.level }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToastMsg({ text: data?.error || 'تعذر تفعيل الاشتراك', kind: 'err' });
        return;
      }
      if (data?.user) {
        onUserUpdated(data.user);
      }
      setToastMsg({
        text: `تم تفعيل ${tier.compactLabel} · ${tier.title} وتجهيز الطقم الملكي بالكامل!`,
        kind: 'ok',
      });
    } catch {
      setToastMsg({ text: 'تعذر الاتصال بالخادم، يرجى المحاولة مجدداً', kind: 'err' });
    } finally {
      setBusyAction(false);
    }
  };

  const handleActivateOwnedVip = async (tier: VipTierConfig) => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      const res = await fetch('/api/vip/activate', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ userId: user.id, vipLevel: tier.level }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToastMsg({ text: data?.error || 'تعذر تبديل الرتبة', kind: 'err' });
        return;
      }
      if (data?.user) {
        onUserUpdated(data.user);
      }
      setToastMsg({
        text: `تم تجهيز شارة وإطار ودخولية وفقاعة ${tier.compactLabel} بنجاح`,
        kind: 'ok',
      });
    } catch {
      setToastMsg({ text: 'حدث خطأ أثناء تفعيل الرتبة', kind: 'err' });
    } finally {
      setBusyAction(false);
    }
  };

  const { dir } = useAppI18n();

  if (!isOpen) return null;

  return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        dir={dir}
        className="fixed inset-0 z-[125] bg-[#07080A] text-white flex flex-col select-none overflow-hidden font-sans"
      >
        {/* Arabesque Canopy Header Backdrop */}
        <div
          className="absolute inset-x-0 top-0 h-60 pointer-events-none transition-[background] duration-300 overflow-hidden"
          style={{
            background: `linear-gradient(180deg, ${activeTier.theme.canopyTintHex} 0%, ${activeTier.theme.accentHex}38 55%, transparent 100%)`,
          }}
        >
          <svg
            viewBox="0 0 400 220"
            preserveAspectRatio="none"
            className="w-full h-full opacity-20"
          >
            <defs>
              <pattern id="vipDomePattern" width="44" height="44" patternUnits="userSpaceOnUse">
                <path
                  d="M22 0 L44 22 L22 44 L0 22 Z M22 8 L36 22 L22 36 L8 22 Z"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="0.9"
                />
                <circle cx="22" cy="22" r="3" fill="none" stroke="#FFFFFF" strokeWidth="0.8" />
              </pattern>
            </defs>
            <rect width="400" height="220" fill="url(#vipDomePattern)" />
            <ellipse cx="200" cy="0" rx="190" ry="125" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.4" />
            <ellipse cx="200" cy="0" rx="125" ry="82" fill="none" stroke="#FFFFFF" strokeWidth="1" opacity="0.35" />
          </svg>
        </div>

        {/* Top Bar: Back | VIP Title | Help */}
        <header
          style={{ paddingTop: 'calc(0.55rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
          className="relative z-20 px-4 pb-2 flex items-center justify-between shrink-0"
        >
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-black/25 hover:bg-black/40 border border-white/15 flex items-center justify-center text-white active:scale-90 transition-transform cursor-pointer"
            aria-label="رجوع"
          >
            <ChevronRight size={22} className="rtl-flip" />
          </button>

          <h1
            dir="ltr"
            className="text-lg font-black tracking-widest text-white"
          >
            VIP ROYAL
          </h1>

          <button
            type="button"
            onClick={() => setShowHelpModal(true)}
            className="w-10 h-10 rounded-full bg-black/25 hover:bg-black/40 border border-white/15 flex items-center justify-center text-white/90 active:scale-90 transition-transform cursor-pointer"
            aria-label="دليل VIP"
          >
            <HelpCircle size={20} />
          </button>
        </header>

        {/* Clean 8-Tier Switcher Bar: VIP1 .. VIP8 (Fits cleanly in 390px single row) */}
        <nav className="relative z-20 px-3 pt-1 pb-2.5 grid grid-cols-8 gap-0.5 max-w-md mx-auto w-full shrink-0">
          {VIP_TIERS.map((tier) => {
            const isSelected = tier.level === activeTier.level;
            const isActiveUserTier = effectiveVipLevel === tier.level;
            return (
              <button
                key={tier.level}
                type="button"
                onClick={() => selectTierLevel(tier.level)}
                dir="ltr"
                className={`relative py-1.5 px-0.5 flex flex-col items-center justify-center transition-transform cursor-pointer active:scale-95 ${
                  isSelected
                    ? 'text-[#FFE259] font-black scale-105'
                    : 'text-white/65 hover:text-white font-bold'
                }`}
              >
                <div className="flex items-center justify-center gap-0.5 text-[11px] sm:text-xs tracking-tight">
                  <span>{tier.compactLabel}</span>
                  {isActiveUserTier && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34D399]" />
                  )}
                </div>
                <span
                  className={`mt-1 h-[3px] w-4 rounded-full bg-[#FFE259] transition-opacity duration-150 ${
                    isSelected ? 'opacity-100 shadow-[0_0_8px_#FFE259]' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Toast Notification */}
        <AnimatePresence>
          {toastMsg && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className={`fixed top-24 left-1/2 -translate-x-1/2 z-[150] px-4 py-2.5 rounded-2xl border shadow-2xl text-xs font-black flex items-center gap-2 max-w-[90vw] ${
                toastMsg.kind === 'ok'
                  ? 'bg-emerald-950/95 border-emerald-400/50 text-emerald-100'
                  : 'bg-red-950/95 border-red-400/50 text-red-100'
              }`}
            >
              <span>{toastMsg.text}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Scrollable VIP Arena Body (supports horizontal swipe between VIP1..VIP8) */}
        <main
          ref={mainScrollRef}
          onTouchStart={(e) => {
            if (hasOpenSubModal || e.touches.length !== 1) return;
            const t = e.touches[0];
            swipeGestureRef.current = {
              active: true,
              pointerType: 'touch',
              startX: t.clientX,
              startY: t.clientY,
              lastX: t.clientX,
              startTime: Date.now(),
              axis: 'none',
            };
          }}
          onTouchMove={(e) => {
            const g = swipeGestureRef.current;
            if (!g.active || g.pointerType !== 'touch' || e.touches.length !== 1) return;
            const t = e.touches[0];
            const dx = t.clientX - g.startX;
            const dy = t.clientY - g.startY;
            g.lastX = t.clientX;
            if (g.axis === 'none') {
              if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
              g.axis = Math.abs(dx) > Math.abs(dy) * 1.25 ? 'x' : 'y';
            }
            if (g.axis === 'x') {
              applySwipeTransform(computeDragOffset(dx));
            }
          }}
          onTouchEnd={() => {
            const g = swipeGestureRef.current;
            if (!g.active || g.pointerType !== 'touch') return;
            g.active = false;
            if (g.axis === 'x') {
              finishHorizontalSwipe(g.lastX - g.startX, Date.now() - g.startTime);
            } else {
              applySwipeTransform(0);
            }
          }}
          onTouchCancel={() => {
            swipeGestureRef.current.active = false;
            applySwipeTransform(0);
          }}
          onMouseDown={(e) => {
            if (hasOpenSubModal || e.button !== 0) return;
            suppressClickRef.current = false;
            swipeGestureRef.current = {
              active: true,
              pointerType: 'mouse',
              startX: e.clientX,
              startY: e.clientY,
              lastX: e.clientX,
              startTime: Date.now(),
              axis: 'none',
            };
          }}
          onMouseMove={(e) => {
            const g = swipeGestureRef.current;
            if (!g.active || g.pointerType !== 'mouse') return;
            const dx = e.clientX - g.startX;
            const dy = e.clientY - g.startY;
            g.lastX = e.clientX;
            if (g.axis === 'none') {
              if (Math.abs(dx) < 16 && Math.abs(dy) < 16) return;
              g.axis = Math.abs(dx) > Math.abs(dy) * 1.25 ? 'x' : 'y';
            }
            if (g.axis === 'x') {
              suppressClickRef.current = true;
              applySwipeTransform(computeDragOffset(dx));
            }
          }}
          onMouseUp={() => {
            const g = swipeGestureRef.current;
            if (!g.active || g.pointerType !== 'mouse') return;
            g.active = false;
            if (g.axis === 'x') {
              finishHorizontalSwipe(g.lastX - g.startX, Date.now() - g.startTime);
              setTimeout(() => {
                suppressClickRef.current = false;
              }, 0);
            } else {
              applySwipeTransform(0);
            }
          }}
          onMouseLeave={() => {
            const g = swipeGestureRef.current;
            if (!g.active || g.pointerType !== 'mouse') return;
            g.active = false;
            if (g.axis === 'x') {
              finishHorizontalSwipe(g.lastX - g.startX, Date.now() - g.startTime);
            } else {
              applySwipeTransform(0);
            }
            suppressClickRef.current = false;
          }}
          onClickCapture={(e) => {
            if (suppressClickRef.current) {
              e.preventDefault();
              e.stopPropagation();
              suppressClickRef.current = false;
            }
          }}
          style={{ transform: 'translateZ(0)' }}
          className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain touch-pan-y px-4 pt-3 pb-6 max-w-md mx-auto w-full scrollbar-none"
        >
          <div
            ref={tierStageRef}
            className="space-y-6 will-change-transform"
          >
          {/* 1. HERO VIP TIER CARD */}
          <section className="relative pt-2">
            <div
              style={{
                background: activeTier.theme.heroBgGradient,
                borderColor: `${activeTier.theme.borderHex}45`,
                boxShadow: activeTier.theme.cardGlow,
              }}
              className="rounded-2xl border overflow-visible relative min-h-[126px] flex flex-col justify-between"
            >
              <div
                className="absolute inset-0 rounded-2xl opacity-[0.12] pointer-events-none"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 12px 12px, rgba(255,255,255,0.45) 1px, transparent 1px)',
                  backgroundSize: '20px 20px',
                }}
              />

              <div className="relative z-10 flex items-center justify-between px-5 pt-4 pb-3 gap-2">
                <div className="flex flex-col items-start text-start min-w-0">
                  <div dir="ltr" className="relative inline-flex items-baseline">
                    <Crown
                      size={15}
                      style={{ color: activeTier.theme.borderHex }}
                      className="absolute -top-2.5 left-4 fill-current drop-shadow"
                    />
                    <span
                      style={{ color: activeTier.theme.nameTextColor }}
                      className="text-3xl font-black italic tracking-tight drop-shadow-[0_3px_10px_rgba(0,0,0,0.55)]"
                    >
                      {activeTier.compactLabel}
                    </span>
                  </div>

                  <span className="text-xs font-bold text-white/85 mt-0.5">
                    طقم {activeTier.title} · {activeTier.privilegeCount} عناصر متطابقة
                  </span>

                  <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                    {isSelectedActive ? (
                      <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-300/50 text-emerald-100">
                        مُفعّل الآن · متبقي {remainingDays} يوم
                      </span>
                    ) : isSelectedOwned ? (
                      <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-amber-400/25 border border-amber-300/50 text-amber-100">
                        مملوك في الباقة
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-black/25 border border-white/15 text-white/85">
                        باقة VIP Royal الموحدة
                      </span>
                    )}
                  </div>
                </div>

                <div className="relative w-32 h-32 sm:w-36 sm:h-36 -mt-8 -mb-2 shrink-0 flex items-center justify-center">
                  <div
                    aria-hidden="true"
                    style={{
                      background: `radial-gradient(circle, ${activeTier.theme.accentHex}38 0%, transparent 70%)`,
                    }}
                    className="absolute inset-1 rounded-full pointer-events-none"
                  />
                  <AlphaVideoCanvas
                    videoUrl={activeTier.badge.alphaVideoUrl}
                    posterUrl={activeTier.badge.previewUrl}
                    alt={activeTier.badge.name}
                    loop={true}
                    muted={true}
                    initialSeekSec={0.07}
                    className="w-full h-full"
                  />
                </div>
              </div>

              <div
                style={{ background: activeTier.theme.heroBottomStrip }}
                className="h-3 w-full rounded-b-2xl opacity-90 relative z-10 flex items-center justify-center"
              >
                <div className="w-1/2 h-[1px] bg-white/40 rounded-full" />
              </div>
            </div>
          </section>

          {/* 2. SYMMETRICAL ORNATE "المظهر النبيل 8/8" PANEL */}
          <section className="relative pt-10">
            {/* Crowned Winged Tier Emblem Sitting on Top Border */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none">
              <div className="relative flex items-center justify-center">
                <svg
                  viewBox="0 0 220 76"
                  className="w-52 h-[72px]"
                >
                  <path
                    d="M110 38 C86 38 68 20 18 14 C36 28 54 38 78 44 C50 42 32 36 10 32 C32 45 58 50 86 50 L110 46 Z"
                    fill={activeTier.theme.accentHex}
                    stroke={activeTier.theme.borderHex}
                    strokeWidth="1.2"
                    opacity="0.92"
                  />
                  <path
                    d="M110 38 C134 38 152 20 202 14 C184 28 166 38 142 44 C170 42 188 36 210 32 C188 45 162 50 134 50 L110 46 Z"
                    fill={activeTier.theme.accentHex}
                    stroke={activeTier.theme.borderHex}
                    strokeWidth="1.2"
                    opacity="0.92"
                  />
                </svg>
                <img
                  src={activeTier.badge.previewUrl}
                  alt={activeTier.compactLabel}
                  decoding="async"
                  className="w-20 h-20 object-contain absolute -top-3"
                />
              </div>
            </div>

            {/* Ornate Framed Panel */}
            <div
              style={{
                background: activeTier.theme.panelBgGradient,
                borderColor: `${activeTier.theme.borderHex}60`,
                boxShadow: `0 12px 26px rgba(0,0,0,0.52)`,
              }}
              className="rounded-3xl border-[1.5px] px-3 pt-12 pb-5 relative overflow-hidden"
            >
              {/* Faint Centered Watermark Crest */}
              <img
                src={activeTier.badge.previewUrl}
                alt=""
                aria-hidden="true"
                decoding="async"
                className="w-64 h-64 object-contain absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.07] pointer-events-none"
              />

              {/* Ornate Header: المظهر النبيل 8/8 */}
              <div className="relative z-10 flex items-center justify-center gap-2.5 mb-5">
                <div
                  className="h-[1px] flex-1 max-w-[62px]"
                  style={{
                    background: `linear-gradient(90deg, transparent, ${activeTier.theme.borderHex})`,
                  }}
                />
                <div
                  style={{
                    borderColor: `${activeTier.theme.borderHex}45`,
                    background: `${activeTier.theme.accentHex}22`,
                  }}
                  className="px-4 py-1 rounded-full border flex items-center gap-1.5"
                >
                  <Sparkles size={12} style={{ color: activeTier.theme.borderHex }} />
                  <h2
                    style={{ color: activeTier.theme.nameTextColor }}
                    className="text-sm font-black tracking-wide"
                  >
                    المظهر النبيل 8/8
                  </h2>
                </div>
                <div
                  className="h-[1px] flex-1 max-w-[62px]"
                  style={{
                    background: `linear-gradient(270deg, transparent, ${activeTier.theme.borderHex})`,
                  }}
                />
              </div>

              {/* CALIBRATED 3-COLUMN GRID (All 8 VIP Royal Items) */}
              <div className="relative z-10 grid grid-cols-3 gap-x-2 gap-y-5 text-center items-start">
                {/* 1. وسام وشعار VIP */}
                <button
                  type="button"
                  onClick={() => setPreviewBadgeTier(activeTier)}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-95 transition-transform"
                >
                  <div className="h-[74px] w-full flex items-center justify-center">
                    <img
                      src={activeTier.badge.previewUrl}
                      alt={activeTier.badge.name}
                      draggable={false}
                      decoding="async"
                      className="w-16 h-16 object-contain drop-shadow-[0_3px_8px_rgba(0,0,0,0.45)]"
                    />
                  </div>
                  <span className="text-[11px] font-bold text-white/85 group-hover:text-white leading-tight">
                    وسام وشعار VIP
                  </span>
                </button>

                {/* 2. إطار الصورة الشخصية */}
                <button
                  type="button"
                  onClick={() => setPreviewFrameTier(activeTier)}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-95 transition-transform"
                >
                  <div className="h-[74px] w-full flex items-center justify-center overflow-visible">
                    <AvatarWithFrame
                      src={user.avatar}
                      name={user.name}
                      frameId={activeTier.frame.id}
                      size={32}
                      animated={false}
                    />
                  </div>
                  <span className="text-[11px] font-bold text-white/85 group-hover:text-white leading-tight">
                    إطار الصورة
                  </span>
                </button>

                {/* 3. فقاعة الدردشة */}
                <button
                  type="button"
                  onClick={() => setPreviewBubbleTier(activeTier)}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-95 transition-transform"
                >
                  <div className="h-[74px] w-full flex items-center justify-center">
                    <ChatBubbleArtwork bubbleId={activeTier.bubble.id} compact animated={false}>
                      <span className="text-[10px] font-black tracking-tight opacity-95">
                        أهلاً بك ✨
                      </span>
                    </ChatBubbleArtwork>
                  </div>
                  <span className="text-[11px] font-bold text-white/85 group-hover:text-white leading-tight">
                    فقاعة الدردشة
                  </span>
                </button>

                {/* 4. عرض دخول رائع (Entry Bar) */}
                <button
                  type="button"
                  onClick={() => triggerEntrancePreview(activeTier, 'banner')}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-95 transition-transform"
                >
                  <div className="h-[74px] w-full flex items-center justify-center relative px-0.5">
                    <AlphaVideoCanvas
                      videoUrl={activeTier.entryBanner.alphaVideoUrl}
                      posterUrl={activeTier.entryBanner.previewImage}
                      alt={activeTier.entryBanner.name}
                      animated={false}
                      loop={true}
                      muted={true}
                      className="w-[98px] h-10"
                    />
                    <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-black/80 border border-white/25 flex items-center justify-center text-white z-20">
                      <Play size={8} className="fill-current" />
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-white/85 group-hover:text-white leading-tight">
                    شريط الدخول
                  </span>
                </button>

                {/* 5. دخولية VIP (Full Entry Effect) */}
                <button
                  type="button"
                  onClick={() => triggerEntrancePreview(activeTier, 'ride')}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-95 transition-transform"
                >
                  <div className="h-[74px] w-full flex items-center justify-center relative">
                    <AlphaVideoCanvas
                      videoUrl={activeTier.entrance.alphaVideoUrl || ''}
                      posterUrl={activeTier.badge.previewUrl}
                      alt={activeTier.entrance.name}
                      animated={false}
                      loop={true}
                      muted={true}
                      className="w-16 h-16"
                    />
                    <span className="absolute bottom-1 right-2 w-4 h-4 rounded-full bg-black/80 border border-amber-300/45 flex items-center justify-center text-amber-200 z-20">
                      <Play size={8} className="fill-current" />
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-white/85 group-hover:text-white leading-tight">
                    دخولية {activeTier.compactLabel}
                  </span>
                </button>

                {/* 6. شارة ولقب VIP (Name Tag Plaque) */}
                <button
                  type="button"
                  onClick={() => setPreviewBadgeTier(activeTier)}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-95 transition-transform"
                >
                  <div className="h-[74px] w-full flex items-center justify-center px-0.5 relative">
                    <img
                      src={activeTier.nameTag.previewUrl}
                      alt={activeTier.shortLabel}
                      draggable={false}
                      decoding="async"
                      className="w-[104px] h-11 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
                    />
                  </div>
                  <span className="text-[11px] font-bold text-white/85 group-hover:text-white leading-tight">
                    شارة ولقب VIP
                  </span>
                </button>

                {/* Row 3 Centered Pair: 7. حلقة المايك الصوتي + 8. بطاقة خلفية الغرفة */}
                <div className="col-span-3 flex items-start justify-center gap-8 pt-1">
                  {/* 7. حلقة المايك الصوتي (Mic Ring / Voice Ripple) */}
                  <button
                    type="button"
                    onClick={() => setPreviewMicTier(activeTier)}
                    className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-95 transition-transform w-24"
                  >
                    <div className="h-[74px] w-full flex items-center justify-center relative">
                      <VipMicRing
                        tier={activeTier}
                        active={true}
                        animated={true}
                        className="w-16 h-16"
                      />
                      <div className="w-8 h-8 rounded-full overflow-hidden border border-white/40 absolute z-10 pointer-events-none">
                        {user.avatar ? (
                          <img
                            src={user.avatar}
                            alt={user.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Mic size={14} className="m-auto mt-2 text-white" />
                        )}
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-white/85 group-hover:text-white leading-tight">
                      حلقة المايك الصوتي
                    </span>
                  </button>

                  {/* 8. بطاقة خلفية الغرفة (Room Card) */}
                  <button
                    type="button"
                    onClick={() => setPreviewProfileTier(activeTier)}
                    className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-95 transition-transform w-24"
                  >
                    <div className="h-[74px] w-full flex items-center justify-center relative">
                      <AlphaVideoCanvas
                        videoUrl={activeTier.roomCard.alphaVideoUrl}
                        posterUrl={activeTier.roomCard.previewUrl}
                        alt={activeTier.roomCard.name}
                        animated={false}
                        loop={true}
                        muted={true}
                        className="w-11 h-[74px]"
                      />
                    </div>
                    <span className="text-[11px] font-bold text-white/85 group-hover:text-white leading-tight">
                      بطاقة الخلفية
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 3. CLEAN NON-OVERLAPPING BONUS NOTE & PRIVILEGES */}
          <section className="space-y-3 pb-2">
            <p
              style={{ color: activeTier.theme.nameTextColor }}
              className="text-center text-xs font-bold leading-relaxed px-2 opacity-90"
            >
              {activeTier.bonusNote}
            </p>

            <div className="grid grid-cols-1 gap-2">
              {activeTier.level >= 5 && (
                <div
                  style={{ borderColor: `${activeTier.theme.borderHex}55` }}
                  className="flex items-center justify-between gap-3 px-3 py-3 rounded-2xl bg-gradient-to-l from-amber-500/15 to-purple-500/15 border"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      style={{ background: activeTier.theme.badgeBgGradient }}
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                    >
                      <EyeOff size={14} className="text-white" />
                    </div>
                    <div className="min-w-0 text-start">
                      <div className="text-xs font-black text-amber-200">
                        الوضع الخفي الملكي (VIP 5+)
                      </div>
                      <div className="text-[11px] text-white/70 font-medium">
                        دخول الغرف وزيارة الملفات الشخصية بصمت بدون إشعارات
                      </div>
                    </div>
                  </div>
                  {effectiveVipLevel >= 5 ? (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={async () => {
                        setBusyAction(true);
                        try {
                          const nextVal = !Boolean(user.isInvisibleMode);
                          const res = await fetch('/api/users/invisible-mode', {
                            method: 'POST',
                            headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                            body: JSON.stringify({ userId: user.id, enabled: nextVal }),
                          });
                          const data = await res.json();
                          if (res.ok && data.user) {
                            onUserUpdated(data.user);
                            setToastMsg({
                              text: nextVal ? 'تم تفعيل الوضع الخفي الملكي 👻' : 'تم إيقاف الوضع الخفي',
                              kind: 'ok',
                            });
                          } else {
                            setToastMsg({ text: data.error || 'تعذر تغيير الوضع الخفي', kind: 'err' });
                          }
                        } catch {
                          setToastMsg({ text: 'تعذر الاتصال بالسيرفر', kind: 'err' });
                        } finally {
                          setBusyAction(false);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-black cursor-pointer shrink-0 transition-all ${
                        user.isInvisibleMode
                          ? 'bg-emerald-500 text-white shadow-sm'
                          : 'bg-white/15 text-white/80 hover:bg-white/25'
                      }`}
                    >
                      {user.isInvisibleMode ? 'مفعّل ✓' : 'تفعيل'}
                    </button>
                  ) : (
                    <span className="px-2.5 py-1 rounded-lg bg-black/35 text-[10px] font-bold text-white/55 shrink-0">
                      VIP 5+
                    </span>
                  )}
                </div>
              )}

              {activeTier.privileges.map((priv) => (
                <div
                  key={priv.id}
                  style={{ borderColor: `${activeTier.theme.borderHex}22` }}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-2xl bg-white/[0.03] border"
                >
                  <div
                    style={{ background: activeTier.theme.badgeBgGradient }}
                    className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                  >
                    <Check size={13} className="text-white stroke-[3]" />
                  </div>
                  <div className="min-w-0 flex-1 text-start">
                    <div className="text-xs font-black text-white">{priv.title}</div>
                    <div className="text-[11px] text-white/60 font-medium">{priv.description}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
          </div>
        </main>

        {/* 4. ORNATE BOTTOM FOOTER BAR */}
        <footer
          style={{
            background: activeTier.theme.footerBgGradient,
            paddingBottom: 'calc(0.75rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))',
          }}
          className="relative z-20 px-4 pt-3 shrink-0"
        >
          <div
            className="absolute inset-x-0 top-0 h-[1.5px]"
            style={{
              background: `linear-gradient(90deg, transparent, ${activeTier.theme.borderHex}, transparent)`,
            }}
          />
          <div
            style={{
              borderColor: activeTier.theme.borderHex,
              background: activeTier.theme.canopyTintHex,
            }}
            className="w-2.5 h-2.5 rotate-45 border absolute -top-[5px] left-1/2 -translate-x-1/2"
          />

          <div className="max-w-md mx-auto w-full flex items-center justify-between gap-3">
            {isSelectedActive ? (
              <button
                type="button"
                onClick={() => handleActivateOwnedVip(activeTier)}
                disabled={busyAction}
                className="min-h-[44px] px-5 rounded-full bg-emerald-500/25 border border-emerald-300/60 text-emerald-100 font-black text-xs flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
              >
                <Check size={15} />
                <span>مُفعّل حالياً</span>
              </button>
            ) : isSelectedOwned ? (
              <button
                type="button"
                onClick={() => handleActivateOwnedVip(activeTier)}
                disabled={busyAction}
                style={{ background: activeTier.theme.badgeBgGradient }}
                className="min-h-[44px] px-6 rounded-full text-white font-black text-xs shadow-lg border border-white/25 cursor-pointer active:scale-95 transition-all"
              >
                {busyAction ? 'جارٍ التفعيل...' : `تفعيل طقم ${activeTier.compactLabel}`}
              </button>
            ) : canAfford ? (
              <button
                type="button"
                onClick={() => handlePurchaseVip(activeTier)}
                disabled={busyAction}
                style={{ background: activeTier.theme.badgeBgGradient }}
                className="min-h-[44px] px-7 rounded-full text-white font-black text-xs shadow-lg border border-white/25 cursor-pointer active:scale-95 transition-all flex items-center gap-1.5"
              >
                <Crown size={15} />
                <span>{busyAction ? 'جارٍ الاشتراك...' : 'اشترك الآن'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (onOpenWallet) {
                    onClose();
                    onOpenWallet();
                  } else {
                    setToastMsg({ text: 'رصيد الكوينز غير كافٍ، اشحن المحفظة أولاً', kind: 'err' });
                  }
                }}
                className="min-h-[44px] px-5 rounded-full bg-white/10 hover:bg-white/15 border border-white/25 text-amber-200 font-black text-xs cursor-pointer active:scale-95 transition-all flex items-center gap-1.5"
              >
                <Lock size={14} />
                <span>شحن الرصيد</span>
              </button>
            )}

            <div className="flex flex-col items-end text-end">
              <div className="flex items-center gap-1.5 text-sm font-black text-[#FFE259] tabular-nums">
                <span className="text-white/75 text-xs font-bold">
                  {activeTier.durationDays} يوماً /
                </span>
                <CoinEmblem3D className="w-4 h-4 shrink-0" />
                <span>{activeTier.price.toLocaleString()}</span>
              </div>
              <span className="text-[10px] text-white/55 font-bold tabular-nums">
                رصيدك: {userCoins.toLocaleString()} كوينز
              </span>
            </div>
          </div>
        </footer>

        {/* HELP (?) EXPLANATION MODAL */}
        {showHelpModal && (
          <div
            onClick={() => setShowHelpModal(false)}
            className="fixed inset-0 z-[140] bg-black/85 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-[#140F26] border border-amber-400/35 p-5 text-start space-y-3.5 shadow-2xl relative"
            >
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center absolute top-3.5 end-3.5 cursor-pointer"
                aria-label="إغلاق"
              >
                <X size={16} />
              </button>
              <div className="flex items-center gap-2">
                <Crown size={18} className="text-amber-300" />
                <h3 className="text-base font-black text-white">دليل باقات VIP Royal</h3>
              </div>
              <p className="text-xs text-white/75 leading-relaxed">
                عند الاشتراك في أي رتبة من <strong className="text-amber-200">VIP1 إلى VIP8</strong> تحصل فوراً على الطقم الملكي الكامل بالهوية الموحدة لمدة 30 يوماً:
              </p>
              <ul className="space-y-1.5 text-xs text-white/80">
                <li>• <strong className="text-white">الشارة واللقب ولوحة الاسم:</strong> تظهر بجانب اسمك في الغرف والدردشة.</li>
                <li>• <strong className="text-white">إطار الصورة الشخصية:</strong> إطار متحرك بدقة عالية حول صورتك.</li>
                <li>• <strong className="text-white">دخولية وشريط الترحيب:</strong> مؤثر سينمائي بالصوت مع شريط دخول وسط الغرفة.</li>
                <li>• <strong className="text-white">فقاعة الدردشة وحلقة المايك:</strong> تصميم موحد لرسائلك وموجات صوتية حول مقعدك.</li>
                <li>• <strong className="text-white">بطاقة الغرفة والملف الشخصي:</strong> خلفية ملكية متكاملة لهويتك.</li>
              </ul>
            </div>
          </div>
        )}

        {/* ZOOMED VIP BADGE & TITLE PREVIEW MODAL */}
        {previewBadgeTier && (
          <div
            onClick={() => setPreviewBadgeTier(null)}
            className="fixed inset-0 z-[140] bg-black/85 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ borderColor: `${previewBadgeTier.theme.borderHex}55` }}
              className="w-full max-w-xs rounded-3xl bg-[#140F26] border p-6 flex flex-col items-center text-center gap-4 shadow-2xl relative"
            >
              <button
                type="button"
                onClick={() => setPreviewBadgeTier(null)}
                className="absolute top-3 left-3 w-8 h-8 rounded-full bg-white/10 text-white/80 flex items-center justify-center cursor-pointer"
                aria-label="إغلاق"
              >
                <X size={16} />
              </button>
              <span
                style={{ color: previewBadgeTier.theme.nameTextColor }}
                className="text-xs font-black flex items-center gap-1.5"
              >
                <Crown size={14} />
                <span>{previewBadgeTier.compactLabel} · شارة ولقب VIP</span>
              </span>
              <div className="py-2 flex items-center justify-center">
                <AlphaVideoCanvas
                  videoUrl={previewBadgeTier.badge.alphaVideoUrl}
                  posterUrl={previewBadgeTier.badge.previewUrl}
                  alt={previewBadgeTier.badge.name}
                  loop={true}
                  muted={true}
                  initialSeekSec={0.07}
                  className="w-36 h-36"
                />
              </div>
              <div className="flex items-center justify-center gap-2 bg-black/45 px-4 py-2.5 rounded-2xl border border-white/10 max-w-full">
                <span
                  style={{ color: previewBadgeTier.theme.nameTextColor }}
                  className="text-xs font-black truncate"
                >
                  {user.name}
                </span>
                <VipBadgeChip vipLevel={previewBadgeTier.level} size="md" animated={true} />
              </div>
              <div>
                <h4 className="text-base font-black text-white">{previewBadgeTier.badge.name}</h4>
                <p className="text-xs text-white/65 mt-1">
                  تظهر الشارة واللقب بشكل حي ومتحرك بجانب اسمك في الغرف والدردشة
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ZOOMED VIP FRAME PREVIEW MODAL */}
        {previewFrameTier && (
          <div
            onClick={() => setPreviewFrameTier(null)}
            className="fixed inset-0 z-[140] bg-black/85 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ borderColor: `${previewFrameTier.theme.borderHex}55` }}
              className="w-full max-w-xs rounded-3xl bg-[#140F26] border p-6 flex flex-col items-center text-center gap-4 shadow-2xl relative"
            >
              <button
                type="button"
                onClick={() => setPreviewFrameTier(null)}
                className="absolute top-3 left-3 w-8 h-8 rounded-full bg-white/10 text-white/80 flex items-center justify-center cursor-pointer"
                aria-label="إغلاق"
              >
                <X size={16} />
              </button>
              <span
                style={{ color: previewFrameTier.theme.nameTextColor }}
                className="text-xs font-black"
              >
                {previewFrameTier.compactLabel} · إطار الصورة الشخصية
              </span>
              <div className="py-8 flex items-center justify-center">
                <AvatarWithFrame
                  src={user.avatar}
                  name={user.name}
                  frameId={previewFrameTier.frame.id}
                  size={74}
                  animated
                />
              </div>
              <div>
                <h4 className="text-base font-black text-white">{previewFrameTier.frame.name}</h4>
                <p className="text-xs text-white/65 mt-1">{previewFrameTier.frame.subtitle}</p>
              </div>
            </div>
          </div>
        )}

        {/* ZOOMED VIP MIC RING PREVIEW MODAL */}
        {previewMicTier && (
          <div
            onClick={() => setPreviewMicTier(null)}
            className="fixed inset-0 z-[140] bg-black/85 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ borderColor: `${previewMicTier.theme.borderHex}55` }}
              className="w-full max-w-xs rounded-3xl bg-[#140F26] border p-6 flex flex-col items-center text-center gap-4 shadow-2xl relative"
            >
              <button
                type="button"
                onClick={() => setPreviewMicTier(null)}
                className="absolute top-3 left-3 w-8 h-8 rounded-full bg-white/10 text-white/80 flex items-center justify-center cursor-pointer"
                aria-label="إغلاق"
              >
                <X size={16} />
              </button>
              <span
                style={{ color: previewMicTier.theme.nameTextColor }}
                className="text-xs font-black flex items-center gap-1.5"
              >
                <Mic size={14} />
                <span>{previewMicTier.compactLabel} · حلقة المايك الصوتي</span>
              </span>
              <div className="py-4 flex items-center justify-center relative">
                <VipMicRing
                  tier={previewMicTier}
                  active={true}
                  animated={true}
                  className="w-44 h-44"
                />
                <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-white/60 absolute z-10 shadow-xl">
                  {user.avatar ? (
                    <img
                      src={user.avatar}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Mic size={24} className="m-auto mt-4 text-white" />
                  )}
                </div>
              </div>
              <div>
                <h4 className="text-base font-black text-white">{previewMicTier.micRing.name}</h4>
                <p className="text-xs text-white/65 mt-1">{previewMicTier.micRing.subtitle}</p>
              </div>
            </div>
          </div>
        )}

        {/* ZOOMED VIP CHAT BUBBLE & NAME TAG PREVIEW MODAL */}
        {previewBubbleTier && (
          <div
            onClick={() => setPreviewBubbleTier(null)}
            className="fixed inset-0 z-[140] bg-black/85 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ borderColor: `${previewBubbleTier.theme.borderHex}55` }}
              className="w-full max-w-sm rounded-3xl bg-[#140F26] border p-5 flex flex-col items-center text-center gap-4 shadow-2xl relative"
            >
              <button
                type="button"
                onClick={() => setPreviewBubbleTier(null)}
                className="absolute top-3 left-3 w-8 h-8 rounded-full bg-white/10 text-white/80 flex items-center justify-center cursor-pointer"
                aria-label="إغلاق"
              >
                <X size={16} />
              </button>
              <span
                style={{ color: previewBubbleTier.theme.nameTextColor }}
                className="text-xs font-black flex items-center gap-1.5"
              >
                <MessageSquare size={14} />
                <span>{previewBubbleTier.compactLabel} · فقاعة الدردشة ولوحة الاسم</span>
              </span>

              <div className="w-full grid grid-cols-2 gap-2.5">
                <div className="h-24 bg-black/40 rounded-2xl border border-white/10 p-2 flex items-center justify-center">
                  <AlphaVideoCanvas
                    videoUrl={previewBubbleTier.bubble.alphaVideoUrl || ''}
                    posterUrl={previewBubbleTier.bubble.previewUrl}
                    alt={previewBubbleTier.bubble.name}
                    loop={true}
                    muted={true}
                    className="w-full h-full"
                  />
                </div>
                <div className="h-24 bg-black/40 rounded-2xl border border-white/10 p-2 flex items-center justify-center relative">
                  <AlphaVideoCanvas
                    videoUrl={previewBubbleTier.nameTag.alphaVideoUrl}
                    posterUrl={previewBubbleTier.nameTag.previewUrl}
                    alt={previewBubbleTier.shortLabel}
                    loop={true}
                    muted={true}
                    className="w-full h-full"
                  />
                </div>
              </div>

              <div className="w-full bg-black/45 rounded-2xl p-3.5 border border-white/10 flex items-start gap-3 text-start">
                <AvatarWithFrame
                  src={user.avatar}
                  name={user.name}
                  frameId={previewBubbleTier.frame.id}
                  size={30}
                  animated={false}
                />
                <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      data-no-translate="true"
                      style={{ color: previewBubbleTier.theme.nameTextColor }}
                      className="text-xs font-black"
                    >
                      {user.name}
                    </span>
                    <VipBadgeChip vipLevel={previewBubbleTier.level} size="xs" animated />
                  </div>
                  <ChatBubbleArtwork bubbleId={previewBubbleTier.bubble.id} animated>
                    <span className="font-bold text-xs">
                      مرحباً بالجميع في الغرفة الصوتية ✨👑
                    </span>
                  </ChatBubbleArtwork>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-black text-white">{previewBubbleTier.bubble.name}</h4>
                <p className="text-xs text-white/65 mt-0.5">{previewBubbleTier.bubble.subtitle}</p>
              </div>
            </div>
          </div>
        )}

        {/* PROFILE BACKGROUND & ROOM CARD PREVIEW MODAL */}
        {previewProfileTier && (
          <div
            onClick={() => setPreviewProfileTier(null)}
            className="fixed inset-0 z-[140] bg-black/85 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                background: previewProfileTier.theme.heroBgGradient,
                borderColor: `${previewProfileTier.theme.borderHex}75`,
              }}
              className="w-full max-w-xs rounded-3xl border p-5 flex flex-col items-center text-center gap-3 shadow-2xl relative overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setPreviewProfileTier(null)}
                className="absolute top-3 left-3 w-8 h-8 rounded-full bg-black/45 text-white flex items-center justify-center cursor-pointer z-20"
                aria-label="إغلاق"
              >
                <X size={16} />
              </button>
              <span
                style={{ color: previewProfileTier.theme.nameTextColor }}
                className="text-xs font-black z-10"
              >
                {previewProfileTier.compactLabel} · بطاقة الخلفية واللقب
              </span>

              <div className="relative w-36 h-60 flex items-center justify-center my-1">
                <AlphaVideoCanvas
                  videoUrl={previewProfileTier.roomCard.alphaVideoUrl}
                  posterUrl={previewProfileTier.roomCard.previewUrl}
                  alt={previewProfileTier.roomCard.name}
                  loop={true}
                  muted={true}
                  sharpen={0.34}
                  className="w-full h-full"
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 z-20 pointer-events-none px-4">
                  <AvatarWithFrame
                    src={user.avatar}
                    name={user.name}
                    frameId={previewProfileTier.frame.id}
                    size={48}
                    animated
                  />
                  <span
                    style={{ color: previewProfileTier.theme.nameTextColor }}
                    className="text-xs font-black truncate max-w-full drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]"
                  >
                    {user.name}
                  </span>
                  <VipBadgeChip vipLevel={previewProfileTier.level} size="xs" animated />
                </div>
              </div>

              <p className="text-[11px] text-white/80 font-bold z-10">
                {previewProfileTier.title} · مظهر موحد بالكامل داخل الملف الشخصي والغرف
              </p>
            </div>
          </div>
        )}

        {/* SIMULATED VOICE ROOM STAGE FOR VIP ENTRANCE & ENTRY BAR PREVIEW */}
        {previewEntrance && (
          <div className="fixed inset-0 z-[145] bg-[#0B0D14] flex flex-col items-center justify-between overflow-hidden">
            <div className="w-full h-full md:w-[390px] md:h-[min(92vh,844px)] md:my-auto md:rounded-[36px] md:border md:border-amber-400/30 bg-gradient-to-b from-[#171226] via-[#0F111A] to-[#08090F] relative flex flex-col justify-between p-4 overflow-hidden">
              <div className="flex items-center justify-between text-xs text-white/80 z-10">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="font-black text-[11px]">{previewEntrance.title}</span>
                </div>
                <button
                  type="button"
                  onClick={stopEntrancePreview}
                  className="w-8 h-8 rounded-full bg-black/50 border border-white/20 text-white flex items-center justify-center cursor-pointer"
                  aria-label="إغلاق المعاينة"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-3 my-auto opacity-45 pointer-events-none">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((seat) => (
                  <div key={seat} className="flex flex-col items-center gap-1">
                    <div className="w-12 h-12 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-white/60">
                      <Mic size={15} />
                    </div>
                    <span className="text-[10px] text-white/50 font-bold">#{seat}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between text-white/45 text-xs z-10">
                <span className="inline-flex items-center gap-1">
                  <Users size={14} /> مجلس {previewEntrance.tier.compactLabel}
                </span>
                <Gift size={16} />
              </div>

              <RoomEntranceOverlay
                entrance={previewEntrance.active}
                previewItem={previewEntrance.item}
                zIndexClass="z-[160]"
              />
            </div>
          </div>
        )}
      </motion.div>
  );
};
