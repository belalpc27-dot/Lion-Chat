import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Gift,
  MessageCircle,
  Plus,
  Trophy,
  User as UserIcon,
  X,
  Ban,
  Flag,
} from 'lucide-react';
import { User, Room, Family, UserRelationship } from '../types';
import { getUserWealthInfo, getUserCharismaInfo } from '../utils/levels.ts';
import { AvatarWithFrame } from './AvatarWithFrame.tsx';
import { VipBadgeChip } from './VipBadgeChip.tsx';
import { LevelBadgeChip } from './LevelBadgeChip.tsx';
import { getEffectiveVipLevel } from '../data/vipCatalog.ts';
import { resolveFamilyImageSrc } from '../utils/familyImages.ts';
import {
  evaluateUserHonorMedals,
  getMedalTierArtwork,
  type MedalProgressResult,
} from '../data/honorMedalsCatalog.ts';
import { HonorMedalEmblem } from './HonorMedalEmblem.tsx';
import { StaffRoleBadge, resolveUserDisplayStaffBadges } from './StaffRoleBadge.tsx';
import { IdBadgeChip } from './IdBadgeChip.tsx';
import { GIFTS_CATALOG } from '../data/giftsCatalog.ts';
import { GiftSvgArt } from './GiftSvgArt.tsx';
import { CountryFlagBadge } from './CountryFlagDisplay.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

export interface UserProfileViewProps {
  targetUser: User & { bio?: string };
  currentUserId?: number;
  isFollowing: boolean;
  ownedRoom?: Room | null;
  userFamily?: Family | null;
  relationships?: UserRelationship[];
  currentRoomPresence?: {
    roomId?: number;
    roomName: string;
    roomImage?: string;
    listenersCount?: number;
    seatNum?: number | null;
    roomObj?: Room;
  } | null;
  onClose: () => void;
  onToggleFollow: (userId: number) => void;
  onOpenDm: (targetUser: User & { bio?: string }) => void;
  onEnterRoom?: (room: Room) => void;
  onEditOwnProfile?: () => void;
  onOpenRelationships?: (targetUser?: User) => void;
  isBlocked?: boolean;
  onToggleBlockUser?: (userId: number) => void;
  onReportUser?: (targetUser: User) => void;
}

const extractFlagOnly = (rawCountry?: string): string => {
  if (!rawCountry || !rawCountry.trim()) return '';
  return rawCountry.trim().split(/\s+/)[0] || '';
};

export const UserProfileView: React.FC<UserProfileViewProps> = ({
  targetUser,
  currentUserId,
  isFollowing,
  ownedRoom,
  userFamily,
  relationships = [],
  currentRoomPresence,
  onClose,
  onToggleFollow,
  onOpenDm,
  onEnterRoom,
  onEditOwnProfile,
  onOpenRelationships,
  isBlocked = false,
  onToggleBlockUser,
  onReportUser,
}) => {
  const { dir } = useAppI18n();
  const [copiedId, setCopiedId] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [activeTab, setActiveTab] = useState<'medals' | 'gifts'>('medals');
  const [previewMedal, setPreviewMedal] = useState<MedalProgressResult | null>(null);
  const [previewAlbumUrl, setPreviewAlbumUrl] = useState<string | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [liveVisitorsOverride, setLiveVisitorsOverride] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const isSelf = currentUserId !== undefined && String(targetUser.id) === String(currentUserId);
  const wealthInfo = getUserWealthInfo(targetUser);
  const charismaInfo = getUserCharismaInfo(targetUser);
  const effectiveVipLevel = getEffectiveVipLevel(targetUser);
  const countryFlag = extractFlagOnly(targetUser.country);

  // Ensure Android WebView safe-area insets are synced when opening Full Profile
  useEffect(() => {
    try {
      (window as any).LionNativeRoom?.syncSafeAreaInsets?.();
    } catch {}
  }, []);

  // Record visit once when opening someone else's profile
  useEffect(() => {
    setLiveVisitorsOverride(null);
    if (isSelf || !currentUserId || !targetUser?.id) return;
    let cancelled = false;
    fetch('/api/users/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorId: currentUserId, targetUserId: targetUser.id }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && typeof data?.visitorsCount === 'number') {
          setLiveVisitorsOverride(data.visitorsCount);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isSelf, currentUserId, targetUser?.id]);

  // 4 Real Stats: Visitors, Following, Followers, Mutual Friends
  const followersCount = Math.max(
    0,
    Number(targetUser.followers) || 0,
    Array.isArray(targetUser.followerIds) ? targetUser.followerIds.length : 0
  );
  const followingIds = Array.isArray(targetUser.followingIds) ? targetUser.followingIds : [];
  const followerIds = Array.isArray(targetUser.followerIds) ? targetUser.followerIds : [];
  const followingCount = followingIds.length;
  const friendsCount = useMemo(() => {
    if (followingIds.length === 0 || followerIds.length === 0) return 0;
    const fSet = new Set(followingIds.map((id) => Number(id)));
    return followerIds.filter((id) => fSet.has(Number(id))).length;
  }, [followingIds, followerIds]);
  const visitorsCount =
    liveVisitorsOverride !== null
      ? liveVisitorsOverride
      : Math.max(
          0,
          Number(targetUser.visitorsCount) || 0,
          Array.isArray(targetUser.visitorIds) ? targetUser.visitorIds.length : 0
        );

  // Active CP / Relationship lookup
  const activeRelationship = useMemo(() => {
    const tid = Number(targetUser.id);
    const matching = (relationships || []).filter(
      (r) => Number(r.userA?.userId) === tid || Number(r.userB?.userId) === tid
    );
    if (matching.length === 0) return null;
    const picked = matching.find((r) => r.type === 'cp') || matching[0];
    const partner =
      Number(picked.userA?.userId) === tid ? picked.userB : picked.userA;
    return { rel: picked, partner };
  }, [relationships, targetUser.id]);

  // Honor Medals evaluation
  const honorEvaluation = evaluateUserHonorMedals(targetUser, {
    hasOwnedRoom: Boolean(ownedRoom),
    hasFamily: Boolean(userFamily || (targetUser.familyId && Number(targetUser.familyId) > 0)),
  });
  const unlockedMedals = honorEvaluation.progressList.filter((m) => m.unlocked);
  const displayStaffBadges = useMemo(
    () =>
      resolveUserDisplayStaffBadges(targetUser, {
        includeAllOwned: true,
        includeRoleFallback: true,
      }),
    [targetUser]
  );
  const medalPoints = unlockedMedals.reduce((acc, m) => acc + Math.max(10, m.tierLevel * 10), 0);

  // Real Received Gifts Wall
  const receivedGiftEntries = useMemo(() => {
    const map = targetUser.receivedGifts && typeof targetUser.receivedGifts === 'object'
      ? targetUser.receivedGifts
      : {};
    const list: Array<{ giftId: string; name: string; count: number }> = [];
    for (const [giftId, rawCount] of Object.entries(map)) {
      const count = Math.floor(Number(rawCount) || 0);
      if (count <= 0) continue;
      const cat = GIFTS_CATALOG.find((g) => g.id === giftId);
      list.push({
        giftId,
        name: cat?.name || giftId,
        count,
      });
    }
    list.sort((a, b) => b.count - a.count);
    return list;
  }, [targetUser.receivedGifts]);

  const totalReceivedGiftQty = useMemo(
    () => receivedGiftEntries.reduce((sum, item) => sum + item.count, 0),
    [receivedGiftEntries]
  );

  const albumPhotos = useMemo(
    () => (Array.isArray(targetUser.album) ? targetUser.album.filter(Boolean) : []),
    [targetUser.album]
  );

  // Room card target (owned room preferred, otherwise live presence room if passed)
  const roomCardData = ownedRoom
    ? {
        id: ownedRoom.id,
        name: ownedRoom.name,
        image: ownedRoom.image,
        listenersCount: typeof ownedRoom.listenersCount === 'number' ? ownedRoom.listenersCount : 1,
        roomObj: ownedRoom,
      }
    : currentRoomPresence?.roomId
    ? {
        id: currentRoomPresence.roomId,
        name: currentRoomPresence.roomName,
        image: currentRoomPresence.roomImage || targetUser.avatar,
        listenersCount: currentRoomPresence.listenersCount ?? 1,
        roomObj: currentRoomPresence.roomObj || null,
      }
    : null;

  const handleCopyId = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(String(targetUser.id)).catch(() => {});
    }
    setCopiedId(true);
    window.setTimeout(() => setCopiedId(false), 1600);
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const st = e.currentTarget.scrollTop;
    setIsScrolled(st > 115);
  };

  const familyLevelNum = userFamily
    ? Math.max(1, Math.min(20, Math.floor(Math.sqrt(Math.max(0, userFamily.supportCoins || 0) / 50000)) + 1))
    : 1;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ type: 'tween', duration: 0.14, ease: 'easeOut' }}
      className="fixed inset-0 z-[115] bg-white text-[#111827] flex flex-col font-sans select-none overflow-hidden overscroll-none gpu-layer"
      dir={dir}
    >
      {/* Fixed Protective Top Crown Header & Android Status-Bar Separator (prevents merging/pulling under clock & battery) */}
      <header
        className="relative z-30 shrink-0 w-full select-none"
        style={{
          background: 'linear-gradient(180deg, #110820 0%, #1B0E33 60%, #241344 100%)',
        }}
      >
        {/* Subtle Top Royal Ambient Glow */}
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              'radial-gradient(ellipse 80% 90% at 50% 0%, rgba(253,224,71,0.14) 0%, rgba(124,58,237,0.2) 55%, transparent 100%)',
          }}
        />

        {/* Dedicated Status-Bar Protective Safe Zone (sits cleanly behind clock, Wi-Fi & battery) */}
        <div
          className="relative w-full border-b border-white/[0.07]"
          style={{
            height: 'var(--safe-top, env(safe-area-inset-top, 0px))',
            backgroundColor: 'rgba(13, 6, 26, 0.55)',
          }}
        />

        {/* Sculpted Navigation & Title Strip */}
        <div className="relative h-[50px] px-3.5 flex items-center justify-between gap-2 max-w-md mx-auto w-full">
          {/* Start: Back arrow > */}
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/[0.08] border border-amber-300/30 text-white hover:bg-white/[0.15] flex items-center justify-center active:scale-90 transition-transform cursor-pointer shrink-0"
            aria-label="رجوع"
          >
            <ChevronRight size={22} strokeWidth={2.3} className="rtl-flip" />
          </button>

          {/* Center Title (neat label at top, seamlessly switches to user name on scroll) */}
          <div className="flex-1 min-w-0 flex items-center justify-center px-1">
            <span
              data-no-translate={isScrolled && targetUser.name ? 'true' : undefined}
              className={`text-[15px] font-black truncate max-w-full transition-colors duration-150 ${
                isScrolled ? 'text-[#FEF3C7]' : 'text-[#EDE9FE]/90'
              }`}
            >
              {isScrolled
                ? targetUser.name || `عضو #${targetUser.id}`
                : 'الملف الشخصي'}
            </span>
          </div>

          {/* End: Hexagon Settings (isSelf) OR "..." + Live Room Pill (!isSelf) */}
          {isSelf ? (
            <button
              type="button"
              onClick={() => {
                if (onEditOwnProfile) {
                  onClose();
                  onEditOwnProfile();
                }
              }}
              className="w-9 h-9 rounded-full bg-white/[0.08] border border-amber-300/35 text-[#FDE68A] hover:bg-white/[0.15] flex items-center justify-center active:scale-90 transition-transform cursor-pointer shrink-0"
              title="تعديل الملف الشخصي"
              aria-label="تعديل الملف الشخصي"
            >
              <svg
                viewBox="0 0 24 24"
                className="w-[19px] h-[19px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polygon points="12 2.8 19.8 7.3 19.8 16.7 12 21.2 4.2 16.7 4.2 7.3" />
                <circle cx="12" cy="12" r="2.7" />
              </svg>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 shrink-0">
              {(currentRoomPresence || ownedRoom) && (
                <button
                  type="button"
                  onClick={() => {
                    const dest = currentRoomPresence?.roomObj || ownedRoom;
                    if (dest && onEnterRoom) {
                      onEnterRoom(dest);
                    }
                  }}
                  className="h-7 px-2.5 rounded-full bg-white text-[#4F46E5] border border-[#FDE68A]/70 text-[11.5px] font-black flex items-center gap-1.5 shadow-sm cursor-pointer active:scale-95 transition-transform"
                >
                  <span className="flex items-end gap-[2px] h-3">
                    <span className="w-[2.5px] h-2 bg-[#10B981] rounded-full animate-pulse" />
                    <span className="w-[2.5px] h-3 bg-[#10B981] rounded-full animate-pulse" />
                    <span className="w-[2.5px] h-1.5 bg-[#10B981] rounded-full animate-pulse" />
                  </span>
                  <span>العثور</span>
                </button>
              )}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowMoreMenu((prev) => !prev)}
                  className="w-9 h-9 rounded-full bg-white/[0.08] border border-amber-300/30 text-white hover:bg-white/[0.15] flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
                  title="المزيد"
                  aria-label="المزيد"
                >
                  <span className="flex items-center gap-[3px]">
                    <span className="w-1 h-1 rounded-full bg-current" />
                    <span className="w-1 h-1 rounded-full bg-current" />
                    <span className="w-1 h-1 rounded-full bg-current" />
                  </span>
                </button>

                {showMoreMenu && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setShowMoreMenu(false)}
                    />
                    <div className="absolute end-0 top-11 z-50 w-44 rounded-2xl bg-white border border-[#E5E0F3] shadow-[0_12px_30px_rgba(15,23,42,0.18)] py-1.5 overflow-hidden text-start">
                      <button
                        type="button"
                        onClick={() => {
                          setShowMoreMenu(false);
                          handleCopyId();
                        }}
                        className="w-full px-3.5 py-2.5 text-xs font-bold text-[#1B1333] hover:bg-[#F7F6FB] flex items-center gap-2 cursor-pointer"
                      >
                        <Copy size={14} className="text-[#7C3AED]" />
                        <span>نسخ الآيدي</span>
                      </button>
                      {onToggleBlockUser && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowMoreMenu(false);
                            onToggleBlockUser(Number(targetUser.id));
                          }}
                          className="w-full px-3.5 py-2.5 text-xs font-bold text-[#1B1333] hover:bg-[#F7F6FB] flex items-center gap-2 cursor-pointer"
                        >
                          <Ban size={14} className={isBlocked ? 'text-emerald-600' : 'text-rose-500'} />
                          <span>{isBlocked ? 'إلغاء حظر المستخدم' : 'حظر المستخدم'}</span>
                        </button>
                      )}
                      {onReportUser && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowMoreMenu(false);
                            onReportUser(targetUser);
                          }}
                          className="w-full px-3.5 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                        >
                          <Flag size={14} />
                          <span>الإبلاغ عن المستخدم</span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sculpted 24K Gold & Royal Arch Separator Dividing Header from Scrollable Body */}
        <div className="relative w-full pointer-events-none">
          <div
            className="h-[2px] w-full"
            style={{
              background:
                'linear-gradient(90deg, rgba(139,92,246,0.22) 0%, rgba(245,158,11,0.72) 25%, rgba(254,240,138,0.95) 50%, rgba(245,158,11,0.72) 75%, rgba(139,92,246,0.22) 100%)',
            }}
          />
          <div className="h-[1px] w-full bg-[#090414]/85" />
          {/* Delicate Centered Royal Jewel Divider Notch */}
          <div className="absolute left-1/2 -translate-x-1/2 -top-[4px] flex items-center justify-center">
            <span className="w-2.5 h-2.5 rotate-45 rounded-[2px] bg-gradient-to-br from-[#FFFBEB] via-[#FDE047] to-[#D97706] border border-[#78350F] shadow-[0_1px_4px_rgba(0,0,0,0.55)] block" />
          </div>
        </div>
      </header>

      {/* Main Scrollable Container (strictly below the protective top bar; cannot pull under status bar) */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 min-h-0 overflow-y-auto overscroll-none touch-pan-y scrollbar-none max-w-md w-full mx-auto bg-white"
      >
        {/* TOP DARK ATMOSPHERIC COVER HERO */}
        <section className="relative min-h-[252px] pt-6 pb-10 px-5 flex flex-col justify-end overflow-hidden bg-[#161521]">
          {/* Album Cover Background (or Blurred Avatar Fallback) */}
          {albumPhotos[0] ? (
            <img
              src={albumPhotos[0]}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover brightness-[0.68] pointer-events-none"
            />
          ) : targetUser.avatar && !avatarError ? (
            <img
              src={targetUser.avatar}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover scale-115 blur-[10px] brightness-[0.42] pointer-events-none"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#2B1D42] via-[#1B1629] to-[#12101A]" />
          )}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(180deg, rgba(10,10,16,0.45) 0%, rgba(12,12,20,0.35) 55%, rgba(12,12,20,0.82) 100%)',
            }}
          />

          <div className="relative z-10 flex flex-col items-start text-start">
            {/* Avatar */}
            <div className="relative mb-3">
              {targetUser.equippedFrameId ? (
                <AvatarWithFrame
                  src={!avatarError ? targetUser.avatar : undefined}
                  name={targetUser.name}
                  frameId={targetUser.equippedFrameId}
                  size={74}
                  avatarClassName="border-2 border-white/30 bg-[#1B1333] shadow-lg"
                />
              ) : (
                <div className="w-[74px] h-[74px] rounded-full overflow-hidden border-2 border-white/25 bg-[#2A263D] shadow-lg flex items-center justify-center">
                  {targetUser.avatar && !avatarError ? (
                    <img
                      src={targetUser.avatar}
                      alt={targetUser.name}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <UserIcon size={34} className="text-white/70" />
                  )}
                </div>
              )}
            </div>

            {/* Name + Staff Badges */}
            <div className="flex items-center gap-2 flex-wrap max-w-full">
              <h2
                data-no-translate={targetUser.name ? 'true' : undefined}
                className="text-[22px] font-black text-white leading-tight truncate max-w-full"
              >
                {targetUser.name || `عضو #${targetUser.id}`}
              </h2>
              <StaffRoleBadge user={targetUser} size="sm" showRoleFallback showAllOwned />
            </div>

            {/* ID + Copy Icon (or Tiered Special ID Badge) */}
            <div className="mt-1">
              <IdBadgeChip
                id={targetUser.id}
                size="sm"
                variant="dark"
                copyable
                copied={copiedId}
                onCopy={handleCopyId}
              />
            </div>

            {/* Badges Row: Family Pill, Wealth Level, VIP, Gender+Age, Country Flag */}
            <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
              {userFamily && (
                <span className="inline-flex items-center gap-1 h-[20px] px-2 rounded-full bg-black/45 border border-white/20 text-[10px] font-black text-white">
                  <img
                    src={resolveFamilyImageSrc(userFamily.image)}
                    alt=""
                    className="w-3.5 h-3.5 rounded-full object-cover"
                  />
                  <span className="truncate max-w-[70px]">{userFamily.name}</span>
                </span>
              )}

              <LevelBadgeChip level={wealthInfo.level} kind="wealth" size="xs" showPrefix={false} />
              <LevelBadgeChip level={charismaInfo.level} kind="charisma" size="xs" showPrefix={false} />

              {effectiveVipLevel > 0 && <VipBadgeChip vipLevel={effectiveVipLevel} size="xs" />}

              {(targetUser.gender || (typeof targetUser.age === 'number' && targetUser.age > 0)) && (
                <span
                  dir="ltr"
                  className={`inline-flex items-center gap-0.5 h-[19px] px-2 rounded-full text-[10px] font-black text-white shadow-xs ${
                    targetUser.gender === 'أنثى'
                      ? 'bg-gradient-to-r from-[#F472B6] to-[#EC4899]'
                      : 'bg-gradient-to-r from-[#38BDF8] to-[#2563EB]'
                  }`}
                >
                  <span>{targetUser.gender === 'أنثى' ? '♀' : '♂'}</span>
                  {typeof targetUser.age === 'number' && targetUser.age > 0 && (
                    <span className="tabular-nums">{targetUser.age}</span>
                  )}
                </span>
              )}

              {countryFlag && (
                <span className="text-[15px] leading-none inline-flex items-center">
                  <CountryFlagBadge value={targetUser.country || countryFlag} flagOnly />
                </span>
              )}
            </div>

            {/* Unlocked Honor Medals Crest Strip */}
            {unlockedMedals.length > 0 && (
              <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                {unlockedMedals.slice(0, 6).map((item) => {
                  const art = getMedalTierArtwork(item.medal, item.tierLevel);
                  return (
                    <button
                      key={item.medal.id}
                      type="button"
                      onClick={() => setPreviewMedal(item)}
                      className="w-11 h-11 flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                      title={art.tier?.title || item.medal.name}
                    >
                      <HonorMedalEmblem
                        medalId={item.medal.id}
                        tierLevel={item.tierLevel}
                        unlocked
                        size={42}
                        animated
                      />
                    </button>
                  );
                })}
              </div>
            )}

            {/* Bio Line */}
            <p
              data-no-translate={targetUser.bio && targetUser.bio.trim() ? 'true' : undefined}
              className="mt-2 text-[12.5px] font-medium text-white/85 leading-relaxed line-clamp-2"
            >
              {targetUser.bio && targetUser.bio.trim()
                ? targetUser.bio.trim()
                : isSelf
                ? '....'
                : 'التعريف الشخصي خالي'}
            </p>
          </div>
        </section>

        {/* WHITE ROUNDED SHEET BODY */}
        <div
          style={
            isSelf
              ? { paddingBottom: 'calc(2rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }
              : undefined
          }
          className={`relative z-10 -mt-5 rounded-t-[24px] bg-white px-4 pt-4 ${
            isSelf ? '' : 'pb-6'
          }`}
        >
          {/* 4-Column Stats Row: Visitors | Following | Followers | Friends */}
          <div className="grid grid-cols-4 text-center pb-4">
            <div className="flex flex-col items-center">
              <span className="text-[16px] font-black text-[#111827] tabular-nums">
                {visitorsCount}
              </span>
              <span className="text-[11px] font-medium text-[#9CA3AF] mt-0.5">الزوار</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-[16px] font-black text-[#111827] tabular-nums">
                {followingCount}
              </span>
              <span className="text-[11px] font-medium text-[#9CA3AF] mt-0.5">تمت المتابعة</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-[16px] font-black text-[#111827] tabular-nums">
                {followersCount}
              </span>
              <span className="text-[11px] font-medium text-[#9CA3AF] mt-0.5">المتابعين</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-[16px] font-black text-[#111827] tabular-nums">
                {friendsCount}
              </span>
              <span className="text-[11px] font-medium text-[#9CA3AF] mt-0.5">الاصدقاء</span>
            </div>
          </div>

          {/* Family Banner Card (Champagne Metallic) */}
          {userFamily && (
            <div
              className="rounded-2xl p-2.5 px-3 flex items-center justify-between gap-3 mb-3 shadow-xs"
              style={{
                background: 'linear-gradient(110deg, #E3D9CB 0%, #F4EFE7 52%, #D8CBB9 100%)',
              }}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <img
                  src={resolveFamilyImageSrc(userFamily.image)}
                  alt={userFamily.name}
                  referrerPolicy="no-referrer"
                  className="w-[54px] h-[54px] rounded-xl object-cover shrink-0 border border-white/60"
                />
                <div className="min-w-0 flex-1">
                  <div data-no-translate="true" className="text-[15px] font-black text-[#111827] truncate">
                    {userFamily.name}
                  </div>
                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                    <span data-no-translate="true" className="inline-flex items-center gap-1 h-[18px] px-2 rounded-full bg-[#3A3532]/85 text-[10px] font-black text-white">
                      <span>{userFamily.badge || userFamily.name}</span>
                    </span>
                    <span className="inline-flex items-center gap-0.5 h-[18px] px-2 rounded-full bg-[#B45309]/15 border border-[#B45309]/30 text-[10px] font-black text-[#92400E]">
                      Lv.{familyLevelNum}
                    </span>
                  </div>
                </div>
              </div>
              <ChevronLeft size={18} className="text-[#78716C] shrink-0 rtl-flip" />
            </div>
          )}

          {/* CP / Relationship Card (Dreamy Pink Cloud + Winged CP Heart) */}
          <div
            onClick={() => onOpenRelationships && onOpenRelationships(isSelf ? undefined : targetUser)}
            className={`rounded-2xl relative overflow-hidden p-3.5 mb-3 ${
              onOpenRelationships ? 'cursor-pointer active:scale-[0.99] transition-transform' : ''
            }`}
            style={{
              background:
                'radial-gradient(circle at 50% 45%, #FFF7FB 0%, #FCE7F3 45%, #F3E8FF 100%)',
            }}
          >
            {/* Soft cloudy aura circles */}
            <div className="absolute -left-6 -bottom-6 w-28 h-28 rounded-full bg-white/55 blur-md pointer-events-none" />
            <div className="absolute -right-6 -bottom-6 w-28 h-28 rounded-full bg-white/55 blur-md pointer-events-none" />

            <div className="relative z-10 flex items-center justify-between px-3">
              {/* Right (RTL start): Target User */}
              <div className="flex flex-col items-center gap-1.5 w-[92px]">
                <div className="w-[54px] h-[54px] rounded-full p-[2px] bg-gradient-to-tr from-[#F472B6] via-[#C084FC] to-white shadow-sm overflow-hidden">
                  <img
                    src={targetUser.avatar}
                    alt={targetUser.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover bg-white"
                  />
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-white/90 text-[#9333EA] text-[10.5px] font-black truncate max-w-[92px] shadow-xs">
                  {targetUser.name}
                </span>
              </div>

              {/* Center: Crowned Winged CP Heart */}
              <div className="flex flex-col items-center justify-center shrink-0">
                <svg viewBox="0 0 110 74" className="w-[88px] h-[60px] drop-shadow-sm" aria-hidden="true">
                  {/* Left & Right Wings */}
                  <path
                    d="M36 33 C20 20, 8 24, 14 35 C8 38, 13 46, 24 44 C19 49, 25 54, 38 47 Z"
                    fill="rgba(255,255,255,0.88)"
                    stroke="#F9A8D4"
                    strokeWidth="1.2"
                  />
                  <path
                    d="M74 33 C90 20, 102 24, 96 35 C102 38, 97 46, 86 44 C91 49, 85 54, 72 47 Z"
                    fill="rgba(255,255,255,0.88)"
                    stroke="#F9A8D4"
                    strokeWidth="1.2"
                  />
                  {/* Crown */}
                  <path
                    d="M44 16 L48 9 L55 14 L62 9 L66 16 Z"
                    fill="#FDE047"
                    stroke="#F59E0B"
                    strokeWidth="1.2"
                  />
                  {/* Heart */}
                  <path
                    d="M55 61 C55 61 33 48 33 32 C33 23.5 40 18 47.5 18 C51.5 18 53.8 20 55 22.5 C56.2 20 58.5 18 62.5 18 C70 18 77 23.5 77 32 C77 48 55 61 55 61 Z"
                    fill="url(#cpHeartGrad)"
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                  />
                  <defs>
                    <linearGradient id="cpHeartGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#F9A8D4" />
                      <stop offset="100%" stopColor="#EC4899" />
                    </linearGradient>
                  </defs>
                  <text
                    x="55"
                    y="42"
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="16"
                    fontWeight="900"
                    fontFamily="sans-serif"
                  >
                    CP
                  </text>
                </svg>
              </div>

              {/* Left (RTL end): Active Partner OR + دعوة */}
              {activeRelationship ? (
                <div className="flex flex-col items-center gap-1.5 w-[92px]">
                  <div className="w-[54px] h-[54px] rounded-full p-[2px] bg-gradient-to-tr from-[#60A5FA] via-[#C084FC] to-white shadow-sm overflow-hidden">
                    <img
                      src={activeRelationship.partner.avatar}
                      alt={activeRelationship.partner.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full rounded-full object-cover bg-white"
                    />
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/90 text-[#9333EA] text-[10.5px] font-black truncate max-w-[92px] shadow-xs">
                    {activeRelationship.partner.name}
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1.5 w-[92px]">
                  <div className="w-[54px] h-[54px] rounded-full bg-white shadow-sm flex items-center justify-center text-[#9333EA]">
                    <Plus size={22} strokeWidth={2.3} />
                  </div>
                  <span className="px-4 py-0.5 rounded-full bg-[#E9D5FF]/75 text-[#7E22CE] text-[11px] font-black">
                    دعوة
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Room Card (Violet Gradient Banner with "التحقق من" Pill) */}
          {roomCardData && (
            <div
              className="rounded-2xl p-2.5 px-3 flex items-center justify-between gap-3 mb-3.5 shadow-sm text-white"
              style={{
                background: 'linear-gradient(125deg, #B9A3FF 0%, #998BFB 55%, #847DF9 100%)',
              }}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <img
                  src={roomCardData.image}
                  alt={roomCardData.name}
                  referrerPolicy="no-referrer"
                  className="w-[54px] h-[54px] rounded-xl object-cover shrink-0 border border-white/40"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[14px] font-black text-white">غرفة</span>
                    <span className="px-1.5 py-0.5 rounded bg-white text-[#7C3AED] flex items-end gap-[2px] h-4">
                      <span className="w-[2px] h-2 bg-current rounded-full" />
                      <span className="w-[2px] h-2.5 bg-current rounded-full" />
                      <span className="w-[2px] h-1.5 bg-current rounded-full" />
                    </span>
                  </div>
                  <div className="text-[12px] font-bold text-white/95 truncate mt-1">
                    المنضم اليها {roomCardData.listenersCount}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (roomCardData.roomObj && onEnterRoom) {
                    onEnterRoom(roomCardData.roomObj);
                  }
                }}
                className="px-3.5 py-1.5 rounded-full bg-white text-[#6D28D9] text-[12px] font-black shadow-xs shrink-0 cursor-pointer active:scale-95 transition-transform"
              >
                التحقق من
              </button>
            </div>
          )}

          {/* ألبومي Card */}
          {(albumPhotos.length > 0 || isSelf) && (
            <section className="bg-white rounded-2xl p-4 shadow-[0_2px_16px_rgba(15,23,42,0.06)] border border-[#F3F4F6] mb-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[16px] font-black text-[#111827]">ألبومي</h3>
                {isSelf && onEditOwnProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEditOwnProfile();
                    }}
                    className="flex items-center gap-1 text-[13px] font-bold text-[#6B7280] hover:text-[#111827] cursor-pointer"
                  >
                    <span>تعديل الألبوم</span>
                    <ChevronLeft size={16} className="rtl-flip" />
                  </button>
                )}
              </div>

              {albumPhotos.length > 0 ? (
                <div className="flex items-center gap-2.5 overflow-x-auto scrollbar-none pb-0.5">
                  {albumPhotos.map((imgUrl, idx) => (
                    <img
                      key={`${idx}-${imgUrl.slice(0, 20)}`}
                      src={imgUrl}
                      alt={`صورة الألبوم ${idx + 1}`}
                      onClick={() => setPreviewAlbumUrl(imgUrl)}
                      className="w-[74px] h-[74px] rounded-xl object-cover shrink-0 bg-[#F3F4F6] cursor-pointer active:scale-95 transition-transform"
                    />
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (isSelf && onEditOwnProfile) {
                      onClose();
                      onEditOwnProfile();
                    }
                  }}
                  className="w-full py-4 rounded-xl bg-[#F9FAFB] text-xs font-bold text-[#9CA3AF] text-center cursor-pointer"
                >
                  أضف صوراً لألبومك الشخصي +
                </button>
              )}
            </section>
          )}

          {/* Tabs: شارة/ علامة | هدية */}
          <div className="flex items-center gap-7 px-1 mb-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('medals')}
              className="relative pb-2 text-[15px] font-black cursor-pointer transition-colors"
            >
              <span className={activeTab === 'medals' ? 'text-[#111827]' : 'text-[#6B7280]'}>
                شارة/ علامة
              </span>
              {activeTab === 'medals' && (
                <span className="absolute bottom-0 right-1 left-1 h-1 rounded-full bg-gradient-to-r from-[#60A5FA] to-[#8B5CF6]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('gifts')}
              className="relative pb-2 text-[15px] font-black cursor-pointer transition-colors"
            >
              <span className={activeTab === 'gifts' ? 'text-[#111827]' : 'text-[#6B7280]'}>
                هدية
              </span>
              {activeTab === 'gifts' && (
                <span className="absolute bottom-0 right-1 left-1 h-1 rounded-full bg-gradient-to-r from-[#60A5FA] to-[#8B5CF6]" />
              )}
            </button>
          </div>

          {/* Decorated Showcase Panel */}
          <section className="relative rounded-2xl bg-gradient-to-b from-[#ECEAF8] to-[#F7F6FC] p-3.5 min-h-[260px] overflow-hidden">
            {/* Subtle Gold Corner Wing Accents */}
            <svg
              viewBox="0 0 64 26"
              className="w-12 h-5 absolute top-0 right-2 opacity-60 pointer-events-none"
              aria-hidden="true"
            >
              <path
                d="M4 22 C16 4, 42 4, 58 14 C44 13, 28 16, 12 24 Z"
                fill="#D4A373"
              />
            </svg>
            <svg
              viewBox="0 0 64 26"
              className="w-12 h-5 absolute top-0 left-2 opacity-60 pointer-events-none scale-x-[-1]"
              aria-hidden="true"
            >
              <path
                d="M4 22 C16 4, 42 4, 58 14 C44 13, 28 16, 12 24 Z"
                fill="#D4A373"
              />
            </svg>

            {activeTab === 'medals' ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-[12px] font-bold text-[#6B7280] px-1">
                  <div className="flex items-center gap-3">
                    <span>
                      نقاط الشارة <strong className="text-[#111827] tabular-nums">{medalPoints + displayStaffBadges.length * 50}</strong>
                    </span>
                    <span>
                      الشارات <strong className="text-[#111827] tabular-nums">{unlockedMedals.length + displayStaffBadges.length}</strong>
                    </span>
                  </div>
                  <Trophy size={16} className="text-[#F59E0B]" />
                </div>

                {displayStaffBadges.length > 0 && (
                  <div className="rounded-2xl bg-white/80 border border-[#E5E0F3] p-3">
                    <div className="text-[11px] font-black text-[#5B21B6] mb-2">
                      الشارات والرتب الرسمية
                    </div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      {displayStaffBadges.map((sb) => (
                        <div
                          key={sb.id}
                          className="flex flex-col items-center gap-1 bg-[#1B1333] border border-[#2E2252] rounded-xl px-3 py-2 min-w-[92px]"
                        >
                          <StaffRoleBadge badgeId={sb.id} size="md" />
                          <span className="text-[10px] font-bold text-amber-100/90 text-center leading-tight">
                            {sb.name}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {unlockedMedals.length === 0 && displayStaffBadges.length === 0 ? (
                  <div className="py-12 text-center text-xs font-bold text-[#6B7280]">
                    لا توجد شارات مكتسبة بعد
                  </div>
                ) : unlockedMedals.length > 0 ? (
                  <div className="grid grid-cols-3 gap-3">
                    {unlockedMedals.map((item) => {
                      const art = getMedalTierArtwork(item.medal, item.tierLevel);
                      return (
                        <button
                          key={item.medal.id}
                          type="button"
                          onClick={() => setPreviewMedal(item)}
                          className="flex flex-col items-center text-center gap-1 cursor-pointer active:scale-95 transition-transform"
                        >
                          <div className="w-16 h-16 flex items-center justify-center">
                            <HonorMedalEmblem
                              medalId={item.medal.id}
                              tierLevel={item.tierLevel}
                              unlocked
                              size={62}
                            />
                          </div>
                          <span className="text-[11.5px] font-bold text-[#111827] line-clamp-1">
                            {art.tier?.title || item.medal.name}
                          </span>
                          <span className="text-[11px] font-bold text-[#6B7280] flex items-center gap-1 tabular-nums">
                            <span>{Math.max(10, item.tierLevel * 10)}</span>
                            <span className="text-[#FACC15]">★</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between text-[12px] font-bold text-[#6B7280] mb-4 px-1">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span>
                      هدية <strong className="text-[#111827] tabular-nums">{receivedGiftEntries.length}</strong>
                    </span>
                    <span>
                      صالة عرض <strong className="text-[#111827] tabular-nums">{totalReceivedGiftQty}</strong>
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/80 text-[#7C3AED] text-[11px] font-black">
                    <Gift size={13} />
                    <span>{receivedGiftEntries.length}</span>
                  </span>
                </div>

                {receivedGiftEntries.length === 0 ? (
                  <div className="py-12 text-center text-xs font-bold text-[#6B7280]">
                    لم يستلم هدايا بعد
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-2.5">
                    {receivedGiftEntries.map((item) => (
                      <div
                        key={item.giftId}
                        className="flex flex-col items-center text-center relative pt-2"
                      >
                        <span className="absolute top-0 right-0 px-1.5 py-0.5 rounded-md bg-[#EFE7DA] text-[#5C4B37] text-[10px] font-black tabular-nums z-10">
                          X{item.count}
                        </span>
                        <div className="w-14 h-14 flex items-center justify-center mb-1">
                          <GiftSvgArt giftId={item.giftId} size={50} animated={false} />
                        </div>
                        <span className="text-[11px] font-black text-[#111827] line-clamp-1">
                          {item.name}
                        </span>
                        <span className="text-[9.5px] font-semibold text-[#6B7280] mt-0.5">
                          تم استلامها
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Bottom Sticky Action Bar (Shown ONLY for other users, matching Screenshot 1) */}
      {!isSelf && (
        <footer
          style={{ paddingBottom: 'calc(0.85rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
          className="relative shrink-0 z-30 w-full max-w-md mx-auto bg-white px-4 pt-2.5 flex items-center gap-3 border-t border-[#F3F4F6]"
        >
          <button
            type="button"
            onClick={() => onOpenDm(targetUser)}
            className="flex-1 h-11 rounded-full border-[1.5px] border-[#9333EA] bg-white hover:bg-[#FAF5FF] text-[#7E22CE] font-black text-[14px] flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all"
          >
            <MessageCircle size={18} strokeWidth={2.2} />
            <span>الدردشة</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleFollow(targetUser.id)}
            className={`flex-1 h-11 rounded-full font-black text-[14px] flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-all shadow-sm ${
              isFollowing
                ? 'bg-[#F3F4F6] text-[#4B5563]'
                : 'bg-gradient-to-r from-[#5B6CFA] to-[#9333EA] text-white'
            }`}
          >
            <Check size={17} strokeWidth={2.5} />
            <span>{isFollowing ? 'تمت المتابعة' : 'متابعة'}</span>
          </button>
        </footer>
      )}

      {/* Medal SVGA Preview Modal */}
      <AnimatePresence>
      {previewMedal && (
        <SwipeBottomSheet
          isOpen={Boolean(previewMedal)}
          onClose={() => setPreviewMedal(null)}
          dir={dir}
          showHandle
          overlayClassName="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4"
          backdropClassName="fixed inset-0 bg-black/75"
          sheetStyle={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
          sheetClassName="relative z-10 bg-white w-full max-w-sm rounded-t-3xl sm:rounded-3xl px-5 pt-2 sm:!pb-5 flex flex-col items-center text-center gap-3"
        >
            <button
              type="button"
              onClick={() => setPreviewMedal(null)}
              className="absolute top-4 end-4 w-9 h-9 rounded-full bg-[#F7F6FB] text-[#5B507A] flex items-center justify-center cursor-pointer"
              aria-label="إغلاق"
            >
              <X size={18} />
            </button>

            {(() => {
              const previewArt = getMedalTierArtwork(
                previewMedal.medal,
                previewMedal.tierLevel
              );
              return (
                <>
                  <div className="w-32 h-32 rounded-3xl bg-[#F5F3FF] flex items-center justify-center overflow-hidden mt-1">
                    <HonorMedalEmblem
                      medalId={previewMedal.medal.id}
                      tierLevel={previewMedal.tierLevel}
                      unlocked
                      size={108}
                      animated
                    />
                  </div>
                  <h3 className="text-lg font-black text-[#111827]">
                    {previewArt.tier?.title || previewMedal.medal.name}
                  </h3>
                  <p className="text-xs font-bold text-[#6B7280] leading-relaxed px-2">
                    {previewMedal.medal.description}
                  </p>
                </>
              );
            })()}
        </SwipeBottomSheet>
      )}
      </AnimatePresence>

      {/* Album Photo Lightbox */}
      {previewAlbumUrl && (
        <div
          onClick={() => setPreviewAlbumUrl(null)}
          className="fixed inset-0 z-[135] bg-black/88 flex items-center justify-center p-4"
        >
          <img
            src={previewAlbumUrl}
            alt="معاينة الصورة"
            className="max-w-full max-h-[85vh] rounded-2xl object-contain"
          />
        </div>
      )}
    </motion.div>
  );
};
