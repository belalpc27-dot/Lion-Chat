import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';
import {
  User as UserIcon,
  Crown,
  Settings,
  ChevronLeft,
  ArrowRight,
  Copy,
  Check,
  Radio,
  Shield,
  Heart,
  Gem,
  CheckCircle2,
  Lock,
  Award,
  ShoppingBag,
  Users,
  MessageSquare,
  Store,
  X,
  Gift
} from 'lucide-react';
import { AvatarWithFrame } from './AvatarWithFrame.tsx';
import { User, Room } from '../types';
import { getUnifiedBalance } from '../utils/wallet.ts';
import { SettingsPage } from './SettingsPage.tsx';
import { CoinEmblem3D } from './CoinEmblem3D.tsx';
import { CountryFlagBadge } from './CountryFlagDisplay.tsx';
import {
  getUserWealthInfo,
  getUserCharismaInfo,
  getLevelTierMeta,
  LEVEL_THRESHOLDS,
  KEY_MILESTONE_LEVELS,
  MAX_LEVEL
} from '../utils/levels.ts';
import { LevelBadgeChip } from './LevelBadgeChip.tsx';
import {
  PalaceTopCanopy,
  WalletTreasureIllustration
} from './RoyalPalaceDecor.tsx';
import { VipBadgeChip } from './VipBadgeChip.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import {
  getEffectiveVipLevel,
} from '../data/vipCatalog.ts';
import {
  evaluateUserHonorMedals,
  HONOR_MEDALS_CATALOG,
} from '../data/honorMedalsCatalog.ts';
import { HonorMedalEmblem } from './HonorMedalEmblem.tsx';
import { StaffRoleBadge } from './StaffRoleBadge.tsx';
import { IdBadgeChip } from './IdBadgeChip.tsx';
import { canAccessStaffDashboard, getUserStaffRole } from '../utils/staffPermissions.ts';
import { useAppI18n } from '../utils/i18n.tsx';
const HonorMedalsModal = lazy(() => import('./HonorMedalsModal.tsx').then((m) => ({ default: m.HonorMedalsModal })));

interface ProfileScreenProps {
  user: User;
  onEditProfile: () => void;
  onOpenFullProfile?: () => void;
  onOpenOwnerPanel?: () => void;
  onOpenRechargeAgency?: () => void;
  onOpenFamily?: () => void;
  onOpenMyRoom?: () => void;
  onOpenWallet?: () => void;
  onOpenStore?: () => void;
  onOpenRelationship?: () => void;
  relationshipSummary?: string | null;
  pendingRelationshipCount?: number;
  onOpenVip?: () => void;
  onLogout: () => void;
  userOwnedRoom?: Room | null;
  isTabActive?: boolean;
  isLowPerformanceMode?: boolean;
  onToggleLowPerformanceMode?: () => void;
  voiceMinutes?: number;
  registeredUsers?: any[];
  followedUserIds?: number[];
  onOpenUserProfile?: (user: any) => void;
  onToggleFollowUser?: (userId: number) => void;
  onOpenChatWithUser?: (userId: number) => void;
  onOpenReferral?: () => void;
  onToggleBlockUser?: (userId: number) => void;
  onToggleInvisibleMode?: (enabled: boolean) => void;
  disableGiftEffects?: boolean;
  onToggleGiftEffects?: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = React.memo(({
  user,
  onEditProfile,
  onOpenFullProfile,
  onOpenOwnerPanel,
  onOpenRechargeAgency,
  onOpenFamily,
  onOpenMyRoom,
  onOpenWallet,
  onOpenStore,
  onOpenRelationship,
  relationshipSummary,
  pendingRelationshipCount = 0,
  onOpenVip,
  onLogout,
  userOwnedRoom,
  isTabActive = true,
  isLowPerformanceMode = false,
  onToggleLowPerformanceMode,
  voiceMinutes = 0,
  registeredUsers = [],
  followedUserIds = [],
  onOpenUserProfile,
  onToggleFollowUser,
  onOpenChatWithUser,
  onOpenReferral,
  onToggleBlockUser,
  onToggleInvisibleMode,
  disableGiftEffects,
  onToggleGiftEffects,
}) => {
  const { dir } = useAppI18n();
  const [copiedId, setCopiedId] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showHonorMedalsModal, setShowHonorMedalsModal] = useState(false);
  const [activeLevelModal, setActiveLevelModal] = useState<'wealth' | 'charisma' | null>(null);
  const [followListModalTab, setFollowListModalTab] = useState<'followers' | 'following' | 'visitors' | null>(null);
  const [avatarError, setAvatarError] = useState(false);
  const [localDisableGiftEffects, setLocalDisableGiftEffects] = useState<boolean>(() => {
    try { return localStorage.getItem('disable_gift_effects') === 'true'; } catch { return false; }
  });
  const [soundEffectsEnabled, setSoundEffectsEnabled] = useState<boolean>(() => {
    try { return localStorage.getItem('sound_effects_enabled') !== 'false'; } catch { return true; }
  });
  const [autoMuteOnSeat, setAutoMuteOnSeat] = useState<boolean>(() => {
    try { return localStorage.getItem('auto_mute_on_seat') === 'true'; } catch { return false; }
  });
  const [browserPushEnabled, setBrowserPushEnabled] = useState<boolean>(() => {
    try {
      return (
        localStorage.getItem('browser_push_enabled') === 'true' &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      );
    } catch {
      return false;
    }
  });

  const handleToggleGiftBanner = () => {
    if (onToggleGiftEffects) {
      onToggleGiftEffects();
      return;
    }
    setLocalDisableGiftEffects((prev) => {
      const next = !prev;
      try { localStorage.setItem('disable_gift_effects', String(next)); } catch {}
      return next;
    });
  };

  const handleToggleSoundEffects = () => {
    setSoundEffectsEnabled((prev) => {
      const next = !prev;
      try { localStorage.setItem('sound_effects_enabled', String(next)); } catch {}
      return next;
    });
  };

  const handleToggleAutoMuteOnSeat = () => {
    setAutoMuteOnSeat((prev) => {
      const next = !prev;
      try { localStorage.setItem('auto_mute_on_seat', String(next)); } catch {}
      return next;
    });
  };

  const handleToggleBrowserPush = async () => {
    if (browserPushEnabled) {
      setBrowserPushEnabled(false);
      try { localStorage.setItem('browser_push_enabled', 'false'); } catch {}
      return;
    }
    if (typeof Notification !== 'undefined') {
      const perm =
        Notification.permission === 'granted'
          ? 'granted'
          : await Notification.requestPermission().catch(() => 'denied');
      if (perm === 'granted') {
        setBrowserPushEnabled(true);
        try { localStorage.setItem('browser_push_enabled', 'true'); } catch {}
      }
    }
  };

  const profileBackRef = useRef({ activeLevelModal, showHonorMedalsModal, showSettingsModal, followListModalTab, isTabActive });
  profileBackRef.current = { activeLevelModal, showHonorMedalsModal, showSettingsModal, followListModalTab, isTabActive };

  useEffect(() => {
    const onHardwareBack = (e: Event) => {
      const s = profileBackRef.current;
      if (!s.isTabActive) return;
      const detail = (e as CustomEvent).detail || {};
      if (detail.isRoomOpen || detail.hasTopOverlay) return;
      if (s.followListModalTab) {
        e.preventDefault();
        setFollowListModalTab(null);
        return;
      }
      if (s.showHonorMedalsModal) {
        e.preventDefault();
        setShowHonorMedalsModal(false);
        return;
      }
      if (s.activeLevelModal) {
        e.preventDefault();
        setActiveLevelModal(null);
        return;
      }
      if (s.showSettingsModal) {
        e.preventDefault();
        setShowSettingsModal(false);
      }
    };
    window.addEventListener('app-hardware-back', onHardwareBack);
    return () => window.removeEventListener('app-hardware-back', onHardwareBack);
  }, []);

  const wealthInfo = getUserWealthInfo(user);
  const charismaInfo = getUserCharismaInfo(user);

  const handleCopyId = () => {
    navigator.clipboard.writeText(String(user.id));
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const staffRole = getUserStaffRole(user);
  const isOwner = staffRole === 'owner';
  const canOpenStaffDashboard = canAccessStaffDashboard(user);

  const countryFlag = user.country ? user.country.split(' ')[0] : '';
  const effectiveVipLevel = getEffectiveVipLevel(user);
  const effectiveVoiceMinutes = Math.max(voiceMinutes || 0, Number(user.voiceMinutesTotal || 0));
  const honorEvaluation = evaluateUserHonorMedals(
    { ...user, voiceMinutesTotal: effectiveVoiceMinutes },
    {
      hasOwnedRoom: Boolean(userOwnedRoom),
      hasFamily: Boolean(user.familyId && Number(user.familyId) > 0),
    }
  );
  const unlockedHonorMedals = honorEvaluation.progressList.filter((p) => p.unlocked);
  const portalTarget =
    typeof document !== 'undefined'
      ? document.querySelector('.app-container') || document.body
      : null;

  return (
    <div className="w-full h-full bg-[#F7F6FB] text-[#1B1333] flex flex-col font-sans select-none overflow-hidden relative" dir={dir}>
      {/* Royal Purple Palace Arch & Lanterns Canopy */}
      <PalaceTopCanopy heightClass="h-32" idSuffix="profile" />

      {/* 1. SCROLLABLE BODY */}
      <main
        style={{
          paddingTop: 'calc(0.65rem + var(--safe-top, env(safe-area-inset-top, 0px)))',
          paddingBottom: 'calc(6.75rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))',
        }}
        className="flex-1 overflow-y-auto px-4 space-y-3.5 scrollbar-none relative z-10"
      >
        {/* TOP PROFILE IDENTITY ROW */}
        <div
          onClick={onOpenFullProfile || onEditProfile}
          className="flex items-start justify-between gap-3 pt-2 cursor-pointer active:opacity-95 transition-opacity"
        >
          <div className="flex items-center gap-4 min-w-0 flex-1">
            {/* Circular Purple-Gold Rimmed Avatar with Optional Luxury Store Frame */}
            <div
              className="relative w-20 h-20 rounded-full shrink-0 active:scale-95 transition-transform flex items-center justify-center overflow-visible"
              title="عرض الملف الشخصي"
            >
              <AvatarWithFrame
                src={!avatarError ? user.avatar : undefined}
                name={user.name}
                frameId={user.equippedFrameId}
                size={58}
                avatarClassName="border-2 border-[#D97706] bg-[#F5F3FF] shadow-md"
              />
              {isOwner && !user.equippedFrameId && (
                <Crown size={15} className="absolute -top-0.5 left-1/2 -translate-x-1/2 text-[#F59E0B] fill-[#FDE68A] drop-shadow" />
              )}
            </div>

            {/* Name + Flag + Staff Badges + Level Crest + UID */}
            <div className="flex flex-col items-start min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 data-no-translate="true" className="text-lg font-black text-[#1B1333] truncate max-w-[170px]">{user.name}</h2>
                {countryFlag && (
                  <span className="text-base inline-flex items-center">
                    <CountryFlagBadge value={user.country || countryFlag} flagOnly />
                  </span>
                )}
                <StaffRoleBadge user={user} size="sm" showRoleFallback showAllOwned />
              </div>

              <div className="flex items-center gap-2 mt-1 flex-wrap">
                {effectiveVipLevel > 0 && <VipBadgeChip vipLevel={effectiveVipLevel} size="sm" />}

                <span onClick={(e) => e.stopPropagation()} className="inline-flex items-center">
                  <IdBadgeChip
                    id={user.id}
                    prefix="UID:"
                    size="sm"
                    copyable
                    copied={copiedId}
                    onCopy={handleCopyId}
                  />
                </span>
              </div>

              {unlockedHonorMedals.length > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowHonorMedalsModal(true);
                  }}
                  className="mt-1.5 flex items-center gap-1 flex-wrap cursor-pointer active:scale-95 transition-transform"
                  title="ميداليات الشرف المكتسبة"
                >
                  {unlockedHonorMedals.slice(0, 6).map((item) => (
                    <HonorMedalEmblem
                      key={item.medal.id}
                      medalId={item.medal.id}
                      tierLevel={item.tierLevel}
                      unlocked
                      size={22}
                    />
                  ))}
                </button>
              )}
            </div>
          </div>

          {/* 3D Sculpted Gold-Trimmed Ceramic Arrow to Open Full Profile */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              (onOpenFullProfile || onEditProfile)();
            }}
            className="relative overflow-hidden w-9 h-9 rounded-full bg-gradient-to-b from-[#FFFDF7] via-[#F7F3FF] to-[#E9E1FC] border border-[#FDE68A]/90 border-b-[3px] border-b-[#92400E]/60 shadow-[0_2.5px_0_rgba(146,64,14,0.22),0_4px_8px_rgba(91,33,182,0.12),inset_0_1px_0_rgba(255,255,255,0.95)] flex items-center justify-center text-[#5B21B6] active:translate-y-[1.5px] transition-transform cursor-pointer shrink-0 self-center"
            title="عرض الملف الشخصي"
            aria-label="عرض الملف الشخصي"
          >
            <span className="pointer-events-none absolute top-[1.5px] inset-x-1 h-[38%] rounded-full bg-gradient-to-b from-white/80 to-white/10" />
            <ChevronLeft size={20} className="relative z-10 rtl-flip" />
          </button>
        </div>

        {/* 3-COLUMN CLEAN STAT STRIP */}
        {(() => {
          const selfId = Number(user.id || 0);
          const selfRegistryUser = (Array.isArray(registeredUsers) ? registeredUsers : []).find(
            (entry: any) => Number(entry?.user?.id) === selfId
          )?.user;
          const followerSet = new Set<number>(
            (Array.isArray(user.followerIds) ? user.followerIds : [])
              .map(Number)
              .filter((id) => Number.isFinite(id) && id > 0 && id !== selfId)
          );
          (Array.isArray(registeredUsers) ? registeredUsers : []).forEach((entry: any) => {
            const u = entry?.user;
            if (!u) return;
            const uid = Number(u.id);
            if (uid > 0 && uid !== selfId && Array.isArray(u.followingIds) && u.followingIds.map(Number).includes(selfId)) {
              followerSet.add(uid);
            }
          });
          const resolvedFollowersCount = Math.max(Number(user.followers || 0), followerSet.size);

          const followingSet = new Set<number>(
            [
              ...(Array.isArray(followedUserIds) ? followedUserIds : []),
              ...(Array.isArray(user.followingIds) ? user.followingIds : []),
            ]
              .map(Number)
              .filter((id) => Number.isFinite(id) && id > 0 && id !== selfId)
          );
          const resolvedFollowingCount = followingSet.size;

          const visitorSet = new Set<number>(
            [
              ...(Array.isArray(user.visitorIds) ? user.visitorIds : []),
              ...(Array.isArray(selfRegistryUser?.visitorIds) ? selfRegistryUser.visitorIds : []),
            ]
              .map(Number)
              .filter((id) => Number.isFinite(id) && id > 0 && id !== selfId)
          );
          const resolvedVisitorsCount = Math.max(
            0,
            Number(user.visitorsCount) || 0,
            Number(selfRegistryUser?.visitorsCount) || 0,
            visitorSet.size
          );

          return (
        <div className="bg-gradient-to-b from-[#FFFFFF] to-[#FAF8FF] rounded-2xl border border-[#E0D8F5] border-b-[3px] border-b-[#C4B5FD] shadow-[0_3px_12px_rgba(91,33,182,0.06),inset_0_1px_0_#FFFFFF] grid grid-cols-3 py-2.5 divide-x divide-[#EEEAF8] text-center">
          <button
            type="button"
            onClick={() => setFollowListModalTab('followers')}
            className="flex flex-col items-center justify-center cursor-pointer active:scale-95 transition-transform"
          >
            <span className="text-lg font-black text-[#2E1065] tabular-nums">
              {resolvedFollowersCount}
            </span>
            <span className="text-xs text-[#5B507A] font-bold mt-0.5">المتابعون</span>
          </button>

          <button
            type="button"
            onClick={() => setFollowListModalTab('following')}
            className="flex flex-col items-center justify-center cursor-pointer active:scale-95 transition-transform"
          >
            <span className="text-lg font-black text-[#2E1065] tabular-nums">
              {resolvedFollowingCount}
            </span>
            <span className="text-xs text-[#5B507A] font-bold mt-0.5">تمت المتابعة</span>
          </button>

          <button
            type="button"
            onClick={() => setFollowListModalTab('visitors')}
            className="flex flex-col items-center justify-center cursor-pointer active:scale-95 transition-transform"
          >
            <span className="text-lg font-black text-[#2E1065] tabular-nums">
              {resolvedVisitorsCount}
            </span>
            <span className="text-xs text-[#5B507A] font-bold mt-0.5">الزوار</span>
          </button>
        </div>
          );
        })()}

        {/* FULL-WIDTH 3D ORNATE ROYAL PURPLE & GOLD "محفظة" (WALLET) BANNER */}
        <button
          type="button"
          onClick={onOpenWallet}
          className="w-full rounded-2xl p-[3px] border border-[#FFFBEB]/90 border-b-[4px] border-b-[#78350F] shadow-[0_4px_0_rgba(120,53,15,0.28),0_8px_18px_rgba(91,33,182,0.22),inset_0_1px_0_rgba(255,255,255,0.9)] cursor-pointer active:translate-y-[1.5px] transition-all text-start group"
          style={{
            background: 'linear-gradient(155deg, #FFFBEB 0%, #FDE047 26%, #D97706 68%, #78350F 100%)',
          }}
        >
          <div
            className="w-full rounded-[13px] px-4 py-2.5 flex items-center justify-between gap-3 relative overflow-hidden border border-[#FDE047]/30 shadow-[inset_0_2px_8px_rgba(28,8,64,0.48)]"
            style={{
              background: 'linear-gradient(90deg, #2E054E 0%, #5B21B6 52%, #7C3AED 100%)',
            }}
          >
            <div className="pointer-events-none absolute inset-x-3 top-[1.5px] h-[34%] rounded-t-[10px] bg-gradient-to-b from-white/24 to-transparent" />
            <div
              className="absolute inset-0 opacity-15 pointer-events-none"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 25% 50%, #FDE68A 1.5px, transparent 1.5px)',
                backgroundSize: '20px 20px',
              }}
            />

            <div className="relative z-10 flex flex-col items-start">
              <span className="text-xl sm:text-2xl font-black text-white drop-shadow-[0_2px_4px_rgba(46,16,101,0.65)] tracking-tight">
                محفظة
              </span>
              <span className="text-xs font-black text-[#FEF3C7] inline-flex items-center gap-1 mt-0.5 tabular-nums">
                <span>{getUnifiedBalance(user).toLocaleString()}</span>
                <CoinEmblem3D className="w-4 h-4 shrink-0" />
              </span>
            </div>

            <div className="relative z-10 group-hover:scale-105 transition-transform">
              <WalletTreasureIllustration />
            </div>
          </div>
        </button>

        {/* 2-COLUMN 3D ORNATE JEWEL BANNERS (مستوى الثروة Royal Purple & مستوى الكاريزما Warm Gold) */}
        <div className="grid grid-cols-2 gap-2.5">
          {/* Right Banner: Royal Purple 3D Jewel "مستوى الثروة" */}
          <button
            type="button"
            onClick={() => setActiveLevelModal('wealth')}
            className="rounded-2xl p-[3px] border border-[#F5F3FF]/90 border-b-[4px] border-b-[#3B0764] shadow-[0_4px_0_rgba(59,7,100,0.28),0_8px_16px_rgba(109,40,217,0.2),inset_0_1px_0_rgba(255,255,255,0.9)] cursor-pointer active:translate-y-[1.5px] transition-all"
            style={{
              background: 'linear-gradient(155deg, #FFFFFF 0%, #DDD6FE 28%, #7C3AED 68%, #3B0764 100%)',
            }}
          >
            <div
              className="rounded-[12px] px-3 py-2.5 h-[68px] flex items-center justify-between gap-2 relative overflow-hidden border border-white/20 shadow-[inset_0_2px_6px_rgba(28,8,64,0.45)]"
              style={{
                background: 'linear-gradient(135deg, #8B5CF6 0%, #6D28D9 58%, #3B0764 100%)',
              }}
            >
              <div className="pointer-events-none absolute inset-x-2 top-[1.5px] h-[34%] rounded-t-[9px] bg-gradient-to-b from-white/28 to-transparent" />
              <div className="relative z-10 w-10 h-10 rounded-full bg-white/15 border border-[#DDD6FE]/65 flex items-center justify-center shrink-0 shadow-[inset_0_2px_4px_rgba(255,255,255,0.35),0_2px_6px_rgba(0,0,0,0.28)]">
                <Gem size={20} className="text-[#FDE68A] fill-[#FDE68A]/35 drop-shadow-xs" />
              </div>
              <div className="relative z-10 flex flex-col items-end min-w-0 text-end">
                <span className="text-[11px] font-black text-[#FDE68A] truncate">مستوى الثروة</span>
                <span dir="ltr" className="text-base font-black text-white italic tabular-nums drop-shadow-xs">
                  LV.{wealthInfo.level}
                </span>
              </div>
            </div>
          </button>

          {/* Left Banner: Luxury Gold 3D Jewel "مستوى الكاريزما" */}
          <button
            type="button"
            onClick={() => setActiveLevelModal('charisma')}
            className="rounded-2xl p-[3px] border border-[#FFFBEB]/90 border-b-[4px] border-b-[#78350F] shadow-[0_4px_0_rgba(120,53,15,0.28),0_8px_16px_rgba(217,119,6,0.24),inset_0_1px_0_rgba(255,255,255,0.9)] cursor-pointer active:translate-y-[1.5px] transition-all"
            style={{
              background: 'linear-gradient(155deg, #FFFBEB 0%, #FDE047 28%, #D97706 68%, #78350F 100%)',
            }}
          >
            <div
              className="rounded-[12px] px-3 py-2.5 h-[68px] flex items-center justify-between gap-2 relative overflow-hidden border border-[#FFFBEB]/30 shadow-[inset_0_2px_6px_rgba(120,53,15,0.44)]"
              style={{
                background: 'linear-gradient(135deg, #FBBF24 0%, #D97706 58%, #92400E 100%)',
              }}
            >
              <div className="pointer-events-none absolute inset-x-2 top-[1.5px] h-[34%] rounded-t-[9px] bg-gradient-to-b from-white/35 to-transparent" />
              <div className="relative z-10 w-10 h-10 rounded-full bg-white/20 border border-amber-100/75 flex items-center justify-center shrink-0 shadow-[inset_0_2px_4px_rgba(255,255,255,0.4),0_2px_6px_rgba(0,0,0,0.25)]">
                <Heart size={20} className="text-white fill-white/40 drop-shadow-xs" />
              </div>
              <div className="relative z-10 flex flex-col items-end min-w-0 text-end">
                <span className="text-[11px] font-black text-[#FEF3C7] truncate">مستوى الكاريزما</span>
                <span dir="ltr" className="text-base font-black text-white italic tabular-nums drop-shadow-xs">
                  LV.{charismaInfo.level}
                </span>
              </div>
            </div>
          </button>
        </div>

        {/* STAFF / OWNER DASHBOARD ACCESS */}
        {canOpenStaffDashboard && onOpenOwnerPanel && (
          <button
            type="button"
            onClick={onOpenOwnerPanel}
            className="w-full bg-gradient-to-r from-[#F5F3FF] to-[#FEF3C7]/60 border-2 border-[#7C3AED] border-b-[4px] border-b-[#4C1D95] p-3.5 rounded-2xl flex items-center justify-between shadow-[0_4px_12px_rgba(124,58,237,0.12)] cursor-pointer active:translate-y-[1.5px] transition-all text-start group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#D97706] text-white border border-[#FFFBEB]/85 border-b-[2.5px] border-b-[#92400E] flex items-center justify-center shadow-[0_3px_8px_rgba(217,119,6,0.28),inset_0_1px_0_rgba(255,255,255,0.65)]">
                {isOwner ? <Crown size={20} /> : <Shield size={20} />}
              </div>
              <div className="flex flex-col items-start text-start">
                <span className="font-black text-sm text-[#4C1D95]">
                  {isOwner
                    ? 'لوحة الأونر والتحكم العام 👑'
                    : staffRole === 'super_admin'
                      ? 'لوحة السوبر أدمن والتحكم 🛡️'
                      : 'لوحة الإشراف الإدارية 🛡️'}
                </span>
                <span className="text-[10px] text-[#6D28D9] font-bold">
                  {isOwner
                    ? 'إدارة المشرفين والحسابات والغرف والبنرات'
                    : 'صلاحيات الإدارة المفعّلة لك من المالك'}
                </span>
              </div>
            </div>
            <ChevronLeft size={18} className="text-[#6D28D9] rtl-flip" />
          </button>
        )}

        {/* VERIFIED RECHARGE AGENT PORTAL ACCESS */}
        {Boolean(user.isRechargeAgent) && onOpenRechargeAgency && (
          <button
            type="button"
            onClick={onOpenRechargeAgency}
            className="w-full bg-gradient-to-r from-[#FFFBEB] to-[#F5F3FF] border-2 border-[#F59E0B] border-b-[4px] border-b-[#B45309] p-3.5 rounded-2xl flex items-center justify-between shadow-[0_4px_12px_rgba(245,158,11,0.14)] cursor-pointer active:translate-y-[1.5px] transition-all text-start group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#B45309] text-white border border-[#FFFBEB]/85 border-b-[2.5px] border-b-[#78350F] flex items-center justify-center shadow-[0_3px_8px_rgba(180,83,9,0.28),inset_0_1px_0_rgba(255,255,255,0.65)] shrink-0">
                <Store size={20} />
              </div>
              <div className="flex flex-col items-start text-start min-w-0">
                <span className="font-black text-sm text-[#78350F]">وكالة الشحن المعتمدة</span>
                <span className="text-[11px] text-[#B45309] font-extrabold tabular-nums truncate">
                  رصيد الوكالة: {Math.max(0, Math.floor(Number(user.rechargeAgencyBalance) || 0)).toLocaleString('en-US')} كوينز · شحن عبر الآيدي
                </span>
              </div>
            </div>
            <ChevronLeft size={18} className="text-[#B45309] shrink-0 rtl-flip" />
          </button>
        )}

        {/* MENU CARD GROUP 1 */}
        <div className="bg-gradient-to-b from-[#FFFFFF] to-[#FAF8FF] rounded-2xl border border-[#E0D8F5] border-b-[3px] border-b-[#C4B5FD] shadow-[0_4px_14px_rgba(124,58,237,0.07),inset_0_1px_0_#FFFFFF] divide-y divide-[#EEEAF8] overflow-hidden">
          {/* ميداليات الشرف */}
          <button
            type="button"
            onClick={() => setShowHonorMedalsModal(true)}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#F7F6FB] transition-colors cursor-pointer text-start"
          >
            <div className="flex items-center gap-3">
              <div className="relative overflow-hidden w-8 h-8 rounded-xl bg-gradient-to-b from-[#A78BFA] via-[#6D28D9] to-[#3B0764] text-[#FEF3C7] border border-[#FDE68A]/55 border-b-[2.5px] border-b-[#2E1065] shadow-[0_2px_6px_rgba(91,33,182,0.28),inset_0_1px_0_rgba(255,255,255,0.45)] flex items-center justify-center">
                <span className="pointer-events-none absolute top-[1px] inset-x-1 h-[36%] rounded-t-md bg-gradient-to-b from-white/40 to-white/5" />
                <Award size={17} className="relative z-10 stroke-[2.4]" />
              </div>
              <span className="font-bold text-sm text-[#1B1333]">ميداليات الشرف</span>
            </div>
            <div className="flex items-center gap-2">
              {unlockedHonorMedals.length > 0 && (
                <div className="flex items-center gap-1">
                  {unlockedHonorMedals.slice(0, 3).map((item) => (
                    <HonorMedalEmblem
                      key={item.medal.id}
                      medalId={item.medal.id}
                      tierLevel={item.tierLevel}
                      unlocked
                      size={22}
                    />
                  ))}
                </div>
              )}
              <span className="text-[11px] font-black text-[#6D28D9] tabular-nums">
                {unlockedHonorMedals.length}/{HONOR_MEDALS_CATALOG.length}
              </span>
              <ChevronLeft size={17} className="text-[#7E729F] rtl-flip" />
            </div>
          </button>

          {/* نادي VIP */}
          {onOpenVip && (
            <button
              type="button"
              onClick={onOpenVip}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#F7F6FB] transition-colors cursor-pointer text-start"
            >
              <div className="flex items-center gap-3">
                <div className="relative overflow-hidden w-8 h-8 rounded-xl bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] text-[#451A03] border border-[#FFFBEB] border-b-[2.5px] border-b-[#78350F] shadow-[0_2px_6px_rgba(217,119,6,0.28),inset_0_1px_0_rgba(255,255,255,0.75)] flex items-center justify-center">
                  <span className="pointer-events-none absolute top-[1px] inset-x-1 h-[38%] rounded-t-md bg-gradient-to-b from-white/75 to-white/10" />
                  <Crown size={17} className="relative z-10 stroke-[2.5]" />
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-[#1B1333]">نادي VIP والمقتنيات</span>
                  {effectiveVipLevel > 0 && <VipBadgeChip vipLevel={effectiveVipLevel} size="xs" />}
                </div>
              </div>
              <ChevronLeft size={17} className="text-[#7E729F] rtl-flip" />
            </button>
          )}

          {/* المتجر */}
          {onOpenStore && (
            <button
              type="button"
              onClick={onOpenStore}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#F7F6FB] transition-colors cursor-pointer text-start"
            >
              <div className="flex items-center gap-3">
                <div className="relative overflow-hidden w-8 h-8 rounded-xl bg-gradient-to-b from-[#A78BFA] via-[#6D28D9] to-[#3B0764] text-[#FEF3C7] border border-[#FDE68A]/55 border-b-[2.5px] border-b-[#2E1065] shadow-[0_2px_6px_rgba(91,33,182,0.28),inset_0_1px_0_rgba(255,255,255,0.45)] flex items-center justify-center">
                  <span className="pointer-events-none absolute top-[1px] inset-x-1 h-[36%] rounded-t-md bg-gradient-to-b from-white/40 to-white/5" />
                  <ShoppingBag size={17} className="relative z-10 stroke-[2.4]" />
                </div>
                <span className="font-bold text-sm text-[#1B1333]">المتجر</span>
              </div>
              <ChevronLeft size={17} className="text-[#7E729F] rtl-flip" />
            </button>
          )}

          {/* العلاقة */}
          {onOpenRelationship && (
            <button
              type="button"
              onClick={onOpenRelationship}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#F7F6FB] transition-colors cursor-pointer text-start"
            >
              <div className="flex items-center gap-3">
                <div className="relative overflow-hidden w-8 h-8 rounded-xl bg-gradient-to-b from-[#FB7185] via-[#E11D48] to-[#9F1239] text-[#FEF3C7] border border-[#FDE68A]/55 border-b-[2.5px] border-b-[#881337] shadow-[0_2px_6px_rgba(225,29,72,0.28),inset_0_1px_0_rgba(255,255,255,0.45)] flex items-center justify-center">
                  <span className="pointer-events-none absolute top-[1px] inset-x-1 h-[36%] rounded-t-md bg-gradient-to-b from-white/40 to-white/5" />
                  <Heart size={17} className="relative z-10 stroke-[2.4] fill-current" />
                </div>
                <span className="font-bold text-sm text-[#1B1333]">العلاقة</span>
              </div>
              <div className="flex items-center gap-2 min-w-0">
                {pendingRelationshipCount > 0 ? (
                  <span className="text-[11px] font-black text-rose-600 tabular-nums whitespace-nowrap">
                    {pendingRelationshipCount} طلب جديد
                  </span>
                ) : relationshipSummary ? (
                  <span className="text-[11px] font-bold text-[#6D28D9] truncate max-w-[120px]">
                    {relationshipSummary}
                  </span>
                ) : null}
                <ChevronLeft size={17} className="text-[#7E729F] shrink-0 rtl-flip" />
              </div>
            </button>
          )}

          {/* غرفتي الصوتية الخاصة */}
          <button
            type="button"
            onClick={onOpenMyRoom}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#F7F6FB] transition-colors cursor-pointer text-start"
          >
            <div className="flex items-center gap-3">
              <div className="relative overflow-hidden w-8 h-8 rounded-xl bg-gradient-to-b from-[#A78BFA] via-[#6D28D9] to-[#3B0764] text-[#FEF3C7] border border-[#FDE68A]/55 border-b-[2.5px] border-b-[#2E1065] shadow-[0_2px_6px_rgba(91,33,182,0.28),inset_0_1px_0_rgba(255,255,255,0.45)] flex items-center justify-center">
                <span className="pointer-events-none absolute top-[1px] inset-x-1 h-[36%] rounded-t-md bg-gradient-to-b from-white/40 to-white/5" />
                <Radio size={17} className="relative z-10 stroke-[2.4]" />
              </div>
              <div className="flex flex-col items-start">
                <span
                  data-no-translate={userOwnedRoom?.name ? 'true' : undefined}
                  className="font-bold text-sm text-[#1B1333]"
                >
                  {userOwnedRoom ? userOwnedRoom.name : 'غرفتي الصوتية الخاصة'}
                </span>
              </div>
            </div>
            <ChevronLeft size={17} className="text-[#7E729F] rtl-flip" />
          </button>
        </div>

        {/* MENU CARD GROUP 2 */}
        <div className="bg-gradient-to-b from-[#FFFFFF] to-[#FAF8FF] rounded-2xl border border-[#E0D8F5] border-b-[3px] border-b-[#C4B5FD] shadow-[0_4px_14px_rgba(124,58,237,0.07),inset_0_1px_0_#FFFFFF] divide-y divide-[#EEEAF8] overflow-hidden">
          {/* عائلة */}
          <button
            type="button"
            onClick={onOpenFamily}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#F7F6FB] transition-colors cursor-pointer text-start"
          >
            <div className="flex items-center gap-3">
              <div className="relative overflow-hidden w-8 h-8 rounded-xl bg-gradient-to-b from-[#A78BFA] via-[#6D28D9] to-[#3B0764] text-[#FEF3C7] border border-[#FDE68A]/55 border-b-[2.5px] border-b-[#2E1065] shadow-[0_2px_6px_rgba(91,33,182,0.28),inset_0_1px_0_rgba(255,255,255,0.45)] flex items-center justify-center">
                <span className="pointer-events-none absolute top-[1px] inset-x-1 h-[36%] rounded-t-md bg-gradient-to-b from-white/40 to-white/5" />
                <Shield size={17} className="relative z-10 stroke-[2.4]" />
              </div>
              <span className="font-bold text-sm text-[#1B1333]">عائلتي والقصر</span>
            </div>
            <ChevronLeft size={17} className="text-[#7E729F] rtl-flip" />
          </button>

          {/* دعوة الأصدقاء والمكافآت */}
          {onOpenReferral && (
            <button
              type="button"
              onClick={onOpenReferral}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#F7F6FB] transition-colors cursor-pointer text-start"
            >
              <div className="flex items-center gap-3">
                <div className="relative overflow-hidden w-8 h-8 rounded-xl bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] text-[#451A03] border border-[#FFFBEB] border-b-[2.5px] border-b-[#78350F] shadow-[0_2px_6px_rgba(217,119,6,0.28),inset_0_1px_0_rgba(255,255,255,0.75)] flex items-center justify-center">
                  <span className="pointer-events-none absolute top-[1px] inset-x-1 h-[38%] rounded-t-md bg-gradient-to-b from-white/75 to-white/10" />
                  <Gift size={17} className="relative z-10 stroke-[2.5]" />
                </div>
                <div className="flex flex-col items-start">
                  <span className="font-bold text-sm text-[#1B1333]">دعوة الأصدقاء والمكافآت</span>
                  <span className="text-[11px] font-bold text-[#D97706]">اربح 500 كوينز عن كل صديق</span>
                </div>
              </div>
              <ChevronLeft size={17} className="text-[#7E729F] rtl-flip" />
            </button>
          )}

          {/* الإعدادات */}
          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#F7F6FB] transition-colors cursor-pointer text-start"
          >
            <div className="flex items-center gap-3">
              <div className="relative overflow-hidden w-8 h-8 rounded-xl bg-gradient-to-b from-[#A78BFA] via-[#6D28D9] to-[#3B0764] text-[#FEF3C7] border border-[#FDE68A]/55 border-b-[2.5px] border-b-[#2E1065] shadow-[0_2px_6px_rgba(91,33,182,0.28),inset_0_1px_0_rgba(255,255,255,0.45)] flex items-center justify-center">
                <span className="pointer-events-none absolute top-[1px] inset-x-1 h-[36%] rounded-t-md bg-gradient-to-b from-white/40 to-white/5" />
                <Settings size={17} className="relative z-10 stroke-[2.4]" />
              </div>
              <span className="font-bold text-sm text-[#1B1333]">الإعدادات</span>
            </div>
            <ChevronLeft size={17} className="text-[#7E729F] rtl-flip" />
          </button>
        </div>

        <PWAInstallButton />
      </main>

      {/* Full-Screen Settings Page */}
      {portalTarget && createPortal(
        <SettingsPage
          isOpen={showSettingsModal}
          onClose={() => setShowSettingsModal(false)}
          user={user}
          isOwner={isOwner}
          effectiveVipLevel={effectiveVipLevel}
          registeredUsers={registeredUsers}
          isLowPerformanceMode={isLowPerformanceMode}
          onToggleLowPerformanceMode={onToggleLowPerformanceMode}
          giftBannerEnabled={!(disableGiftEffects ?? localDisableGiftEffects)}
          onToggleGiftBanner={handleToggleGiftBanner}
          soundEffectsEnabled={soundEffectsEnabled}
          onToggleSoundEffects={handleToggleSoundEffects}
          autoMuteOnSeat={autoMuteOnSeat}
          onToggleAutoMuteOnSeat={handleToggleAutoMuteOnSeat}
          browserPushEnabled={browserPushEnabled}
          onToggleBrowserPush={() => { void handleToggleBrowserPush(); }}
          onEditProfile={onEditProfile}
          onToggleBlockUser={onToggleBlockUser}
          onToggleInvisibleMode={onToggleInvisibleMode}
          onLogout={onLogout}
        />,
        portalTarget
      )}

      {/* WEALTH & CHARISMA LEVEL PROGRESSION FULL PAGE */}
      {portalTarget && createPortal(
        <AnimatePresence>
          {activeLevelModal && (() => {
          const isWealth = activeLevelModal === 'wealth';
          const info = isWealth ? wealthInfo : charismaInfo;
          return (
            <motion.div
              key="level-progression-full-page"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'tween', duration: 0.14, ease: 'easeOut' }}
              className="fixed inset-0 z-[130] bg-[#F7F6FB] text-[#1B1333] flex flex-col font-sans select-none overflow-hidden gpu-layer"
              dir={dir}
            >
              {/* Sticky Full-Page Header */}
              <header
                style={{ paddingTop: 'calc(0.55rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
                className="px-3 pb-2.5 bg-white border-b border-[#E5E0F3] flex items-center justify-between gap-2 shrink-0 z-20"
              >
                <button
                  type="button"
                  onClick={() => setActiveLevelModal(null)}
                  className="w-10 h-10 rounded-full flex items-center justify-center text-[#1B1333] hover:bg-[#F5F3FF] active:scale-95 transition-all cursor-pointer shrink-0"
                  aria-label="رجوع"
                >
                  <ArrowRight size={20} className="stroke-[2.2] rtl-flip" />
                </button>

                <div className="flex items-center gap-1 bg-[#F7F6FB] p-1 rounded-2xl border border-[#E5E0F3]">
                  <button
                    type="button"
                    onClick={() => setActiveLevelModal('wealth')}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black transition-all cursor-pointer inline-flex items-center gap-1 whitespace-nowrap ${
                      isWealth
                        ? 'bg-gradient-to-r from-[#7C3AED] to-[#8B5CF6] text-white shadow-xs'
                        : 'text-[#5B507A] hover:text-[#1B1333]'
                    }`}
                  >
                    <Crown size={11} className={isWealth ? 'fill-current' : ''} />
                    <span>مستوى الثروة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveLevelModal('charisma')}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black transition-all cursor-pointer inline-flex items-center gap-1 whitespace-nowrap ${
                      !isWealth
                        ? 'bg-gradient-to-r from-[#D97706] to-[#F59E0B] text-white shadow-xs'
                        : 'text-[#5B507A] hover:text-[#1B1333]'
                    }`}
                  >
                    <Heart size={11} className={!isWealth ? 'fill-current' : ''} />
                    <span>مستوى الكاريزما</span>
                  </button>
                </div>

                <div className="w-10 h-10 shrink-0" aria-hidden="true" />
              </header>

              {/* Scrollable Full-Page Body */}
              <div
                style={{ paddingBottom: 'calc(2rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                className="flex-1 overflow-y-auto px-4 pt-4 space-y-3.5 max-w-2xl mx-auto w-full scrollbar-none"
              >
                <div
                  className={`rounded-2xl p-4 sm:p-5 text-white shadow-md relative overflow-hidden bg-gradient-to-br ${
                    isWealth
                      ? 'from-[#4C1D95] via-[#7C3AED] to-[#8B5CF6]'
                      : 'from-[#B45309] via-[#D97706] to-[#FBBF24]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-11 h-11 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center shadow-inner">
                        {isWealth ? (
                          <Crown size={22} className="text-[#FDE68A] fill-[#FDE68A]/80" />
                        ) : (
                          <Heart size={22} className="text-white fill-white/80" />
                        )}
                      </div>
                      <div className="text-start">
                        <div className="text-xs text-white/85 font-bold">
                          {isWealth ? 'مستوى الثروة الحالي' : 'مستوى الكاريزما الحالي'}
                        </div>
                        <div className="text-xl font-black tracking-tight flex items-center gap-2 tabular-nums flex-wrap mt-0.5">
                          <LevelBadgeChip level={info.level} kind={activeLevelModal} size="md" />
                          <span className="text-[11px] bg-white/20 border border-white/25 px-2 py-0.5 rounded-full font-bold">
                            {info.tierName}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-end">
                      <span className="block text-[10px] text-white/80 font-bold">إجمالي النقاط</span>
                      <span className="text-sm font-black font-mono tabular-nums">
                        {info.xp.toLocaleString('en-US')}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="w-full h-2.5 rounded-full bg-black/25 overflow-hidden p-0.5">
                      <div
                        className="h-full rounded-full bg-white transition-all duration-500"
                        style={{ width: `${Math.max(4, info.progressPercent)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-bold text-white/95 tabular-nums">
                      <span>{info.progressPercent}% نحو LV.{info.nextLevelXp !== null ? info.level + 1 : info.level}</span>
                      <span>
                        {info.nextLevelXp !== null
                          ? `المتبقي: ${info.xpNeededForNext.toLocaleString('en-US')} نقطة`
                          : 'تم الوصول لأعلى مستوى 👑'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-3.5 border border-[#E5E0F3] space-y-1.5 text-start">
                  <div className="flex items-center gap-1.5 text-xs font-black text-[#1B1333]">
                    {isWealth ? (
                      <Gem size={14} className="text-[#7C3AED]" />
                    ) : (
                      <Heart size={14} className="text-[#DB2777] fill-[#DB2777]/20" />
                    )}
                    <span>كيف يرتفع {isWealth ? 'مستوى الثروة' : 'مستوى الكاريزما'}؟</span>
                  </div>
                  <p className="text-[11px] text-[#5B507A] leading-relaxed font-medium">
                    {isWealth
                      ? 'يزداد مستوى الثروة تلقائياً كلما قمت بدعم الآخرين وإرسال الهدايا داخل الغرف الصوتية: كل 1 كوينز تنفقه في الهدايا يمنحك +1 نقطة خبرة ثروة.'
                      : 'يزداد مستوى الكاريزما تلقائياً كلما قام شخص بدعمك وإرسال الهدايا لك: كل 1 كوينز/ألماس تستلمه من الهدايا يمنحك +1 نقطة كاريزما دائمة ولا تنقص عند تحويل الألماس إلى كوينز.'}
                  </p>
                </div>

                <div className="bg-white rounded-2xl p-3.5 border border-[#E5E0F3]">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <h4 className="text-xs font-black text-[#1B1333] text-start">
                      جدول ترقية المستويات (LV.1 – LV.{MAX_LEVEL})
                    </h4>
                    <span className="text-[10px] font-bold text-[#5B21B6] bg-[#F5F3FF] border border-[#DDD6FE] px-2 py-0.5 rounded-md">
                      شارة جديدة كل 10 ليفلات
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {KEY_MILESTONE_LEVELS.map((lvl) => {
                      const reqXp = LEVEL_THRESHOLDS[lvl - 1] ?? 0;
                      const unlocked = info.level >= lvl;
                      const { tierName } = getLevelTierMeta(lvl, activeLevelModal);
                      return (
                        <div
                          key={lvl}
                          className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs transition-colors ${
                            unlocked
                              ? isWealth
                                ? 'bg-[#F5F3FF] border-[#DDD6FE]'
                                : 'bg-amber-50/80 border-amber-200/80'
                              : 'bg-[#F7F6FB] border-[#E5E0F3] opacity-85'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <LevelBadgeChip level={lvl} kind={activeLevelModal} size="sm" />
                            <span className="font-bold text-[#1B1333] text-[11px] truncate">{tierName}</span>
                          </div>

                          <div className="flex items-center gap-1.5 tabular-nums">
                            <span className="font-mono font-black text-[11px] text-[#5B507A]">
                              {reqXp === 0 ? 'البداية' : `${reqXp.toLocaleString('en-US')} نقطة`}
                            </span>
                            {unlocked ? (
                              <CheckCircle2 size={14} className={isWealth ? 'text-[#7C3AED] shrink-0' : 'text-[#D97706] shrink-0'} />
                            ) : (
                              <Lock size={13} className="text-[#7E729F] shrink-0" />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>,
      portalTarget
      )}

      {/* HONOR MEDALS FULL PAGE */}
      {portalTarget && createPortal(
        <AnimatePresence>
          {showHonorMedalsModal && (
            <Suspense fallback={null}>
              <HonorMedalsModal
                user={{ ...user, voiceMinutesTotal: effectiveVoiceMinutes }}
                hasOwnedRoom={Boolean(userOwnedRoom)}
                hasFamily={Boolean(user.familyId && Number(user.familyId) > 0)}
                isLowPerformanceMode={isLowPerformanceMode}
                onClose={() => setShowHonorMedalsModal(false)}
              />
            </Suspense>
          )}
        </AnimatePresence>,
        portalTarget
      )}

      {/* FOLLOWERS, FOLLOWING & VISITORS MODAL */}
      {portalTarget && followListModalTab && createPortal((() => {
        const selfId = Number(user.id || 0);
        const selfRegistryUser = (Array.isArray(registeredUsers) ? registeredUsers : []).find(
          (entry: any) => Number(entry?.user?.id) === selfId
        )?.user;
        const followingIdsList = Array.from(
          new Set(
            [
              ...(Array.isArray(followedUserIds) ? followedUserIds : []),
              ...(Array.isArray(user.followingIds) ? user.followingIds : []),
            ]
              .map(Number)
              .filter((id) => Number.isFinite(id) && id > 0 && id !== selfId)
          )
        );
        const followerSet = new Set<number>(
          (Array.isArray(user.followerIds) ? user.followerIds : [])
            .map(Number)
            .filter((id) => Number.isFinite(id) && id > 0 && id !== selfId)
        );
        (Array.isArray(registeredUsers) ? registeredUsers : []).forEach((entry: any) => {
          const u = entry?.user;
          if (!u) return;
          const uid = Number(u.id);
          if (uid > 0 && uid !== selfId && Array.isArray(u.followingIds) && u.followingIds.map(Number).includes(selfId)) {
            followerSet.add(uid);
          }
        });
        const followerIdsList = Array.from(followerSet);
        const visitorIdsList = Array.from(
          new Set(
            [
              ...(Array.isArray(user.visitorIds) ? user.visitorIds : []),
              ...(Array.isArray(selfRegistryUser?.visitorIds) ? selfRegistryUser.visitorIds : []),
            ]
              .map(Number)
              .filter((id) => Number.isFinite(id) && id > 0 && id !== selfId)
          )
        ).reverse();
        const activeIds =
          followListModalTab === 'followers'
            ? followerIdsList
            : followListModalTab === 'following'
            ? followingIdsList
            : visitorIdsList;

        return (
          <AnimatePresence>
          <SwipeBottomSheet
            isOpen={Boolean(followListModalTab)}
            onClose={() => setFollowListModalTab(null)}
            dir={dir}
            showHandle
            overlayClassName="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4"
            backdropClassName="fixed inset-0 bg-black/70"
            sheetStyle={{ paddingBottom: 'calc(1rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
            sheetClassName="relative z-10 bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl px-4 pt-2 sm:!pb-4 max-h-[82dvh] flex flex-col gap-3 text-start border-t-2 border-[#7C3AED]"
          >
              <div className="flex items-center justify-between border-b border-[#E5E0F3] pb-2.5">
                <div className="flex items-center gap-2">
                  <Users size={18} className="text-[#7C3AED]" />
                  <h3 className="font-black text-base text-[#1B1333]">المتابعون والزوار</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setFollowListModalTab(null)}
                  className="p-1.5 rounded-full hover:bg-[#F5F3FF] text-[#5B507A] cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5 bg-[#F7F6FB] p-1 rounded-2xl border border-[#E5E0F3]">
                <button
                  type="button"
                  onClick={() => setFollowListModalTab('followers')}
                  className={`py-2 rounded-xl text-[11px] font-black transition-all cursor-pointer tabular-nums ${
                    followListModalTab === 'followers'
                      ? 'bg-[#7C3AED] text-white shadow-xs'
                      : 'text-[#5B507A] hover:text-[#1B1333]'
                  }`}
                >
                  المتابعون ({followerIdsList.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFollowListModalTab('following')}
                  className={`py-2 rounded-xl text-[11px] font-black transition-all cursor-pointer tabular-nums ${
                    followListModalTab === 'following'
                      ? 'bg-[#7C3AED] text-white shadow-xs'
                      : 'text-[#5B507A] hover:text-[#1B1333]'
                  }`}
                >
                  تمت المتابعة ({followingIdsList.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFollowListModalTab('visitors')}
                  className={`py-2 rounded-xl text-[11px] font-black transition-all cursor-pointer tabular-nums ${
                    followListModalTab === 'visitors'
                      ? 'bg-[#7C3AED] text-white shadow-xs'
                      : 'text-[#5B507A] hover:text-[#1B1333]'
                  }`}
                >
                  الزوار ({Math.max(Number(user.visitorsCount) || 0, Number(selfRegistryUser?.visitorsCount) || 0, visitorIdsList.length)})
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-2 py-1">
                {activeIds.length === 0 ? (
                  <div className="py-10 text-center text-xs font-bold text-[#5B507A]">
                    {followListModalTab === 'followers'
                      ? 'لا يوجد متابعون لك بعد'
                      : followListModalTab === 'following'
                      ? 'لم تقم بمتابعة أي مستخدم بعد'
                      : 'لا يوجد زوار لملفك الشخصي بعد'}
                  </div>
                ) : (
                  activeIds.map((uid) => {
                    const foundUser = (Array.isArray(registeredUsers) ? registeredUsers : []).find(
                      (r: any) => Number(r?.user?.id) === Number(uid)
                    )?.user || { id: uid, name: `مستخدم #${uid}`, avatar: '', level: 1 };
                    const isFollowingThis = followingIdsList.includes(uid);
                    const isMutual = isFollowingThis && followerSet.has(uid);

                    return (
                      <div
                        key={uid}
                        className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-[#F7F6FB] border border-[#E5E0F3]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setFollowListModalTab(null);
                            onOpenUserProfile?.(foundUser);
                          }}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-start cursor-pointer"
                        >
                          {foundUser.avatar ? (
                            <img src={foundUser.avatar} alt="" referrerPolicy="no-referrer" className="w-11 h-11 rounded-xl object-cover border border-[#DDD6FE] shrink-0" />
                          ) : (
                            <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-[#7C3AED] to-[#6D28D9] text-white font-black text-sm flex items-center justify-center shrink-0">
                              {(foundUser.name || 'م').slice(0, 1)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-black text-[#1B1333] truncate max-w-[125px]">{foundUser.name}</span>
                              <StaffRoleBadge user={foundUser} size="xs" showRoleFallback />
                              {isMutual && (
                                <span className="text-[9px] font-black bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-md">
                                  صديق
                                </span>
                              )}
                            </div>
                            <IdBadgeChip id={uid} size="xs" />
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {onOpenChatWithUser && (
                            <button
                              type="button"
                              onClick={() => {
                                setFollowListModalTab(null);
                                onOpenChatWithUser(uid);
                              }}
                              className="p-2 rounded-xl bg-amber-500 text-white cursor-pointer active:scale-95 transition-transform"
                              title="رسالة خاصة"
                            >
                              <MessageSquare size={14} />
                            </button>
                          )}
                          {onToggleFollowUser && (
                            <button
                              type="button"
                              onClick={() => onToggleFollowUser(uid)}
                              className={`px-2.5 py-1.5 rounded-xl text-[10px] font-black cursor-pointer active:scale-95 transition-all ${
                                isFollowingThis
                                  ? 'bg-white border border-[#DDD6FE] text-[#5B21B6]'
                                  : 'bg-[#7C3AED] text-white'
                              }`}
                            >
                              {isFollowingThis ? 'إلغاء' : followListModalTab === 'visitors' ? 'متابعة' : 'رد المتابعة'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
          </SwipeBottomSheet>
          </AnimatePresence>
        );
      })(), portalTarget)}
    </div>
  );
});
ProfileScreen.displayName = 'ProfileScreen';
