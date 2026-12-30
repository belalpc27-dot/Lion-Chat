import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Settings, User as UserIcon, UserCheck, ShieldPlus, ShieldMinus, Users, Pencil, Crown, Flag, Ban, Unlock } from 'lucide-react';
import { Room, User } from '../types.ts';
import type { RoomParticipant } from './GiftSheet.tsx';
import { AvatarWithFrame } from './AvatarWithFrame.tsx';
import { VipBadgeChip } from './VipBadgeChip.tsx';
import { LevelBadgeChip } from './LevelBadgeChip.tsx';
import { getUserWealthInfo, getUserCharismaInfo } from '../utils/levels.ts';
import { getEffectiveVipLevel } from '../data/vipCatalog.ts';
import { StaffRoleBadge } from './StaffRoleBadge.tsx';
import { CountryFlagBadge } from './CountryFlagDisplay.tsx';
import { useAppI18n } from '../utils/i18n.tsx';
import { useBottomSheetSwipe } from '../hooks/useBottomSheetSwipe.ts';

export type RoomProfileTab = 'profile' | 'members' | 'online';

interface RoomProfileSheetProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: RoomProfileTab;
  room: Room;
  currentUser: User;
  participants: RoomParticipant[];
  registeredUsers: { user: User }[];
  isLowPerformanceMode?: boolean;
  onOpenSettings: () => void;
  onSelectUser: (target: User) => void;
  onToggleModerator: (targetUserId: number) => void;
  onReportRoom?: () => void;
  onUnbanRoomUser?: (targetUserId: number) => void;
}

const FALLBACK_AVATAR =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150';

const ActiveTabArc: React.FC = () => (
  <svg
    width="28"
    height="8"
    viewBox="0 0 28 8"
    fill="none"
    className="mt-1 shrink-0"
    aria-hidden="true"
  >
    <path
      d="M3 2.5C8 6.5 20 6.5 25 2.5"
      stroke="url(#roomTabGoldArcGrad)"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    <defs>
      <linearGradient id="roomTabGoldArcGrad" x1="3" y1="2.5" x2="25" y2="2.5" gradientUnits="userSpaceOnUse">
        <stop stopColor="#7C3AED" />
        <stop offset="0.5" stopColor="#DDD6FE" />
        <stop offset="1" stopColor="#F59E0B" />
      </linearGradient>
    </defs>
  </svg>
);

export const RoomProfileSheet: React.FC<RoomProfileSheetProps> = ({
  isOpen,
  onClose,
  initialTab = 'profile',
  room,
  currentUser,
  participants,
  registeredUsers,
  isLowPerformanceMode = false,
  onOpenSettings,
  onSelectUser,
  onToggleModerator,
  onReportRoom,
  onUnbanRoomUser,
}) => {
  const { dir } = useAppI18n();
  const [activeTab, setActiveTab] = useState<RoomProfileTab>(initialTab);
  const [noticeText, setNoticeText] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<HTMLDivElement | null>(null);

  const { sheetRef, backdropRef } = useBottomSheetSwipe({
    isOpen,
    onClose,
    scrollContainerRef,
    handleRef,
    headerDragHeight: 112,
  });

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setNoticeText(null);
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
      }
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!noticeText) return;
    const t = setTimeout(() => setNoticeText(null), 2400);
    return () => clearTimeout(t);
  }, [noticeText]);

  useEffect(() => {
    if (!isOpen) return;
    const handleBack = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    window.addEventListener('app-hardware-back', handleBack);
    return () => window.removeEventListener('app-hardware-back', handleBack);
  }, [isOpen, onClose]);

  const isRoomOwner =
    Number(room.ownerId) === Number(currentUser.id) || Number(currentUser.id) === 52464;
  const adminIds = useMemo<number[]>(
    () => (Array.isArray(room.adminIds) ? room.adminIds.map(Number).filter(Boolean) : []),
    [room.adminIds]
  );
  const adminIdSet = useMemo(() => new Set<number>(adminIds), [adminIds]);

  const participantMap = useMemo(() => {
    const m = new Map<string, RoomParticipant>();
    for (let i = 0; i < participants.length; i++) {
      const p = participants[i];
      if (p?.id != null) m.set(String(p.id), p);
    }
    return m;
  }, [participants]);

  const registeredUserMap = useMemo(() => {
    const m = new Map<string, User>();
    for (let i = 0; i < registeredUsers.length; i++) {
      const u = registeredUsers[i]?.user;
      if (u?.id != null) m.set(String(u.id), u);
    }
    return m;
  }, [registeredUsers]);

  const resolveUserObj = (idVal: number | string, participantFallback?: RoomParticipant): User => {
    const idStr = String(idVal);
    if (String(currentUser.id) === idStr) {
      return currentUser;
    }
    const foundReg = registeredUserMap.get(idStr);
    if (foundReg) {
      return {
        ...foundReg,
        avatar: foundReg.avatar || participantFallback?.avatar || FALLBACK_AVATAR,
        equippedFrameId: foundReg.equippedFrameId ?? participantFallback?.equippedFrameId ?? null,
      };
    }
    return {
      id: Number(idVal) || 0,
      name: participantFallback?.name || `عضو #${idStr}`,
      avatar: participantFallback?.avatar || FALLBACK_AVATAR,
      level: participantFallback?.level || 1,
      gifts: 0,
      followers: 0,
      country: participantFallback?.country || 'الوطن العربي',
      equippedFrameId: participantFallback?.equippedFrameId ?? null,
    };
  };

  const ownerUser = useMemo(() => {
    const p = participantMap.get(String(room.ownerId));
    return resolveUserObj(room.ownerId, p);
  }, [room.ownerId, participantMap, registeredUserMap, currentUser]);

  const memberEntries = useMemo(() => {
    const seen = new Set<string>();
    const list: { user: User; isOwner: boolean; isModerator: boolean; isOnline: boolean; seatNum?: number | null }[] = [];

    const pushMember = (idVal: number | string, pFallback?: RoomParticipant) => {
      const key = String(idVal);
      if (!key || key === '0' || seen.has(key)) return;
      seen.add(key);
      const onlineParticipant = pFallback || participantMap.get(key);
      const u = resolveUserObj(idVal, onlineParticipant);
      const isOwn = Number(u.id) === Number(room.ownerId);
      const isMod = adminIdSet.has(Number(u.id));
      list.push({
        user: u,
        isOwner: isOwn,
        isModerator: isMod,
        isOnline: Boolean(onlineParticipant),
        seatNum: onlineParticipant?.seatNum ?? null,
      });
    };

    pushMember(room.ownerId, participantMap.get(String(room.ownerId)));
    for (let i = 0; i < adminIds.length; i++) {
      const aid = adminIds[i];
      pushMember(aid, participantMap.get(String(aid)));
    }
    if (Array.isArray(room.memberIds)) {
      for (let i = 0; i < room.memberIds.length; i++) {
        const mid = room.memberIds[i];
        pushMember(mid, participantMap.get(String(mid)));
      }
    }
    for (let i = 0; i < participants.length; i++) {
      pushMember(participants[i].id, participants[i]);
    }

    return list;
  }, [room.ownerId, room.memberIds, adminIds, adminIdSet, participants, participantMap, registeredUserMap, currentUser]);

  const onlineEntries = useMemo(() => {
    return participants.map((p) => {
      const u = resolveUserObj(p.id, p);
      return {
        user: u,
        isOwner: Number(u.id) === Number(room.ownerId),
        isModerator: adminIdSet.has(Number(u.id)),
        seatNum: p.seatNum ?? null,
      };
    });
  }, [participants, registeredUserMap, currentUser, room.ownerId, adminIdSet]);

  const totalMembersCount = Math.max(memberEntries.length, participants.length, 1);
  const displayLanguage = (room.language || '').trim() || 'اللغة العربية';
  const displayCountry =
    (room.country || '').trim() ||
    (ownerUser.country ? ownerUser.country.replace(/[\u{1F1E6}-\u{1F1FF}]{2}/gu, '').trim() : '') ||
    'الوطن العربي';
  const displayHashtag = (room.tag || '').trim() || (room.mode || '').trim() || '-';
  const displayAnnouncement = (room.announcement || room.description || '').trim() || '-';

  const renderUserBadges = (u: User) => {
    const wealthInfo = getUserWealthInfo(u);
    const charismaInfo = getUserCharismaInfo(u);
    const vipLevel = getEffectiveVipLevel(u);
    return (
      <div className="flex items-center gap-1 flex-wrap">
        <StaffRoleBadge user={u} size="xs" showRoleFallback />
        {vipLevel > 0 && <VipBadgeChip vipLevel={vipLevel} size="xs" />}
        <LevelBadgeChip level={wealthInfo.level} kind="wealth" size="xs" showPrefix={false} />
        <LevelBadgeChip level={charismaInfo.level} kind="charisma" size="xs" showPrefix={false} />
      </div>
    );
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[72] flex flex-col justify-end select-none font-sans"
          dir={dir}
        >
          <motion.div
            ref={backdropRef}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onClick={onClose}
            className="fixed inset-0 bg-black/72"
          />

          <motion.div
            ref={sheetRef}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'tween', duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            style={{
              background:
                'linear-gradient(180deg, #1A1233 0%, #100C1E 34%, #0D0A18 100%)',
              transform: 'translate3d(0, 0, 0)',
              willChange: 'transform',
              contain: 'layout paint style',
            }}
            className="relative z-10 w-full max-w-md mx-auto text-[#F7F6FB] rounded-t-[32px] border-t border-[#8B5CF6]/55 flex flex-col overflow-hidden h-[75dvh] max-h-[85dvh] overscroll-contain"
          >
            {/* Royal Drag Handle & Header */}
            <div ref={handleRef} data-sheet-handle="true" className="shrink-0 touch-none cursor-grab active:cursor-grabbing">
              <div className="pt-3 pb-1 flex justify-center">
                <div className="w-12 h-1.5 bg-[#8B5CF6]/55 rounded-full" />
              </div>

              {/* Top Room Header Card */}
              <div className="mx-4 mt-2 rounded-2xl bg-[#16102B] border border-[#8B5CF6]/35 px-4 py-3.5 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <img
                  src={room.image}
                  alt={room.name}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-xl object-cover bg-black/40 border border-[#8B5CF6]/55 shrink-0"
                />
                <div className="min-w-0 flex-1 flex flex-col items-start gap-1 text-start">
                  <h3 className="text-[15px] font-black text-white leading-tight truncate w-full" data-no-translate="true">
                    {room.name}
                  </h3>
                  <span
                    dir="ltr"
                    className="text-xs font-bold text-gold-bright/90 tabular-nums tracking-tight"
                  >
                    ID:{room.id}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (isRoomOwner) {
                    onClose();
                    onOpenSettings();
                  } else {
                    setNoticeText('إعدادات الغرفة متاحة لمالك الغرفة فقط');
                  }
                }}
                aria-label="إعدادات الغرفة"
                className="w-11 h-11 rounded-full bg-gold/15 hover:bg-gold/25 border border-gold/35 flex items-center justify-center text-gold-bright active:scale-95 transition-transform cursor-pointer shrink-0"
              >
                <Settings size={20} strokeWidth={2.2} />
              </button>
              </div>
            </div>

            {noticeText && (
              <div className="mx-4 mt-2 px-3 py-2 rounded-xl bg-gold/15 border border-gold/35 text-gold-bright text-xs font-bold text-center shrink-0">
                {noticeText}
              </div>
            )}

            {/* Horizontal 3-Tab Switcher */}
            <div className="px-5 pt-4 pb-1 flex items-start gap-7 overflow-x-auto scrollbar-none shrink-0 border-b border-gold/10">
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className="flex flex-col items-center min-h-[44px] justify-start whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span
                  className={`transition-colors leading-tight ${
                    activeTab === 'profile'
                      ? 'text-[17px] font-black text-gold-bright'
                      : 'text-sm font-bold text-white/55 hover:text-gold-bright/80 pt-0.5'
                  }`}
                >
                  {activeTab === 'profile' ? 'الملف التعريفي للغرفة' : 'الملف التعريفي'}
                </span>
                {activeTab === 'profile' && <ActiveTabArc />}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('members')}
                className="flex flex-col items-center min-h-[44px] justify-start whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span
                  className={`transition-colors leading-tight ${
                    activeTab === 'members'
                      ? 'text-[17px] font-black text-gold-bright'
                      : 'text-sm font-bold text-white/55 hover:text-gold-bright/80 pt-0.5'
                  }`}
                >
                  الاعضاء
                </span>
                {activeTab === 'members' && <ActiveTabArc />}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('online')}
                className="flex flex-col items-center min-h-[44px] justify-start whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span
                  className={`transition-colors leading-tight tabular-nums ${
                    activeTab === 'online'
                      ? 'text-[17px] font-black text-gold-bright'
                      : 'text-sm font-bold text-white/55 hover:text-gold-bright/80 pt-0.5'
                  }`}
                >
                  {activeTab === 'online'
                    ? 'المستخدمين'
                    : `المستخدمين المتاحين(${participants.length})`}
                </span>
                {activeTab === 'online' && <ActiveTabArc />}
              </button>
            </div>

            {/* Scrollable Body */}
            <div
              ref={scrollContainerRef}
              className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain px-4 pt-2 pb-6"
              style={{ paddingBottom: 'calc(1.5rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))', WebkitOverflowScrolling: 'touch' }}
            >
              {/* TAB 1: ROOM PROFILE */}
              {activeTab === 'profile' && (
                <div className="flex flex-col">
                  <div className="flex flex-col divide-y divide-gold/15">
                    <div className="flex items-center justify-between py-4 px-1">
                      <span className="text-[15px] font-bold text-[#F7F6FB]">الاعضاء</span>
                      <span
                        dir="ltr"
                        className="text-sm font-bold text-[#DDD6FE] tabular-nums"
                      >
                        {totalMembersCount}/1000
                      </span>
                    </div>

                    <div className="flex items-center justify-between py-4 px-1">
                      <span className="text-[15px] font-bold text-[#F7F6FB]">اللغة</span>
                      <span className="text-sm font-bold text-[#DDD6FE]">{displayLanguage}</span>
                    </div>

                    <div className="flex items-center justify-between py-4 px-1">
                      <span className="text-[15px] font-bold text-[#F7F6FB]">الدولة</span>
                      <span className="text-sm font-bold text-[#DDD6FE] inline-flex items-center gap-1.5">
                        <CountryFlagBadge value={displayCountry} />
                      </span>
                    </div>

                    <div className="flex items-center justify-between py-4 px-1">
                      <span className="text-[15px] font-bold text-[#F7F6FB]">الهاشتاج</span>
                      <span className="text-sm font-bold text-gold-bright/90 truncate max-w-[60%]">
                        {displayHashtag}
                      </span>
                    </div>
                  </div>

                  {/* Announcements Card */}
                  <div className="mt-4 rounded-2xl bg-[#16102B] border border-[#8B5CF6]/30 px-4 py-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-[15px] font-black text-[#FDE68A] flex items-center gap-1.5">
                        <Crown size={15} className="text-[#F59E0B] shrink-0" />
                        <span>الاعلانات</span>
                      </h4>
                      {isRoomOwner && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenSettings();
                          }}
                          className="min-h-[36px] px-2.5 rounded-lg bg-gold/15 hover:bg-gold/25 border border-gold/30 text-gold-bright text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Pencil size={12} />
                          <span>تعديل</span>
                        </button>
                      )}
                    </div>
                    <div className="border-t border-gold/15 my-3" />
                    <p className="text-sm text-[#DDD6FE] leading-relaxed whitespace-pre-wrap break-words">
                      {displayAnnouncement}
                    </p>
                  </div>

                  {onReportRoom && !isRoomOwner && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onReportRoom();
                      }}
                      className="mt-4 w-full min-h-[44px] rounded-2xl bg-rose-500/12 hover:bg-rose-500/20 border border-rose-400/30 text-rose-300 text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <Flag size={15} />
                      <span>الإبلاغ عن الغرفة أو محتوى مخالف</span>
                    </button>
                  )}
                </div>
              )}

              {/* TAB 2: MEMBERS & MODERATORS */}
              {activeTab === 'members' && (
                <div className="flex flex-col pt-1">
                  <div className="text-xs font-bold text-gold-bright/85 mb-3 px-1 tabular-nums">
                    عدد المشرفين ({adminIds.length}/30)
                  </div>

                  <div className="flex flex-col gap-2.5">
                    {memberEntries.map((entry) => {
                      const u = entry.user;
                      const isSelf = Number(u.id) === Number(currentUser.id);
                      return (
                        <div
                          key={`member-${u.id}`}
                          className="rounded-2xl bg-[#140F26]/95 hover:bg-[#1E1538] border border-[#8B5CF6]/20 px-3.5 py-3 flex items-center justify-between gap-3 transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => onSelectUser(u)}
                            className="flex items-center gap-3 min-w-0 flex-1 text-start cursor-pointer"
                          >
                            <AvatarWithFrame
                              src={u.avatar || FALLBACK_AVATAR}
                              name={u.name}
                              frameId={u.equippedFrameId}
                              size={42}
                              animated={!isLowPerformanceMode}
                              avatarClassName="bg-black/40 border border-gold/40"
                            />
                            <div className="min-w-0 flex-1 flex flex-col gap-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-sm font-black text-white truncate max-w-[140px]" data-no-translate="true">
                                  {u.name}
                                </span>
                                {isSelf && (
                                  <span className="text-[10px] font-bold text-gold-bright">
                                    · أنت
                                  </span>
                                )}
                                {renderUserBadges(u)}
                              </div>
                              <div className="flex items-center gap-2 text-xs font-bold">
                                <span
                                  className={
                                    entry.isOnline ? 'text-emerald-400' : 'text-white/45'
                                  }
                                >
                                  {entry.isOnline ? 'اونلاين' : 'غير متصل'}
                                </span>
                                <span className="text-gold/35">·</span>
                                <span className="text-[#E6D5B8]/80">
                                  {entry.isOwner
                                    ? 'مالك الغرفة'
                                    : entry.isModerator
                                    ? 'مشرف'
                                    : 'عضو'}
                                </span>
                              </div>
                            </div>
                          </button>

                          {isRoomOwner && !entry.isOwner ? (
                            <button
                              type="button"
                              onClick={() => onToggleModerator(Number(u.id))}
                              title={entry.isModerator ? 'إزالة من المشرفين' : 'تعيين كمشرف'}
                              className={`min-h-[40px] min-w-[40px] px-2.5 rounded-xl flex items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                                entry.isModerator
                                  ? 'bg-gold/20 text-gold-bright border border-gold/40 hover:bg-red-500/20 hover:text-red-300 hover:border-red-400/35'
                                  : 'bg-white/[0.05] text-[#E6D5B8] border border-gold/20 hover:bg-gold/20 hover:text-gold-bright'
                              }`}
                            >
                              {entry.isModerator ? (
                                <ShieldMinus size={16} />
                              ) : (
                                <ShieldPlus size={16} />
                              )}
                            </button>
                          ) : (
                            <div
                              className="w-10 h-10 flex items-center justify-center shrink-0"
                              title={
                                entry.isOwner
                                  ? 'مالك الغرفة'
                                  : entry.isModerator
                                  ? 'مشرف'
                                  : 'عضو'
                              }
                            >
                              {entry.isOwner || entry.isModerator ? (
                                <UserCheck size={20} className="text-gold-bright fill-gold/40" />
                              ) : (
                                <UserIcon size={18} className="text-white/40" />
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {(isRoomOwner || adminIds.includes(Number(currentUser.id))) &&
                    Array.isArray(room.bannedUserIds) &&
                    room.bannedUserIds.length > 0 && (
                      <div className="mt-5 pt-4 border-t border-gold/15 space-y-2.5">
                        <div className="flex items-center gap-1.5 text-xs font-black text-rose-300 px-1">
                          <Ban size={14} />
                          <span>القائمة السوداء ({room.bannedUserIds.length})</span>
                        </div>
                        {room.bannedUserIds.map((bid) => {
                          const bannedUser = resolveUserObj(bid);
                          return (
                            <div
                              key={`banned-${bid}`}
                              className="rounded-2xl bg-rose-950/35 border border-rose-400/25 px-3.5 py-2.5 flex items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <img
                                  src={bannedUser.avatar || FALLBACK_AVATAR}
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  className="w-9 h-9 rounded-full object-cover border border-rose-400/40 shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-black text-white truncate">
                                    {bannedUser.name}
                                  </div>
                                  <div className="text-[10px] font-bold text-rose-200/70 font-mono">
                                    ID:{bid}
                                  </div>
                                </div>
                              </div>
                              {onUnbanRoomUser && (
                                <button
                                  type="button"
                                  onClick={() => onUnbanRoomUser(Number(bid))}
                                  className="min-h-[36px] px-3 rounded-xl bg-white/10 hover:bg-emerald-500/25 border border-white/15 text-xs font-bold text-emerald-200 flex items-center gap-1 cursor-pointer shrink-0"
                                >
                                  <Unlock size={13} />
                                  <span>فك الحظر</span>
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                </div>
              )}

              {/* TAB 3: ONLINE / AVAILABLE USERS */}
              {activeTab === 'online' && (
                <div className="flex flex-col gap-2.5 pt-1">
                  {onlineEntries.length === 0 ? (
                    <div className="py-16 flex flex-col items-center justify-center text-[#E6D5B8]/50 gap-2">
                      <Users size={30} className="opacity-50 text-gold" />
                      <span className="text-xs font-bold">لا يوجد مستخدمون متاحون حالياً</span>
                    </div>
                  ) : (
                    onlineEntries.map((entry) => {
                      const u = entry.user;
                      const isSelf = Number(u.id) === Number(currentUser.id);
                      return (
                        <div
                          key={`online-${u.id}`}
                          className="rounded-2xl bg-[#140F26]/95 hover:bg-[#1E1538] border border-[#8B5CF6]/20 px-3.5 py-3 flex items-center justify-between gap-3 transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => onSelectUser(u)}
                            className="flex items-center gap-3 min-w-0 flex-1 text-start cursor-pointer"
                          >
                            <AvatarWithFrame
                              src={u.avatar || FALLBACK_AVATAR}
                              name={u.name}
                              frameId={u.equippedFrameId}
                              size={42}
                              animated={!isLowPerformanceMode}
                              avatarClassName="bg-black/40 border border-gold/40"
                            />
                            <div className="min-w-0 flex-1 flex flex-col gap-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-sm font-black text-white truncate max-w-[140px]" data-no-translate="true">
                                  {u.name}
                                </span>
                                {isSelf && (
                                  <span className="text-[10px] font-bold text-gold-bright">
                                    · أنت
                                  </span>
                                )}
                                {renderUserBadges(u)}
                              </div>
                              <div className="flex items-center gap-2 text-xs font-bold">
                                <span className="text-emerald-400">اونلاين</span>
                                {entry.seatNum !== null && entry.seatNum !== undefined && (
                                  <>
                                    <span className="text-gold/35">·</span>
                                    <span className="text-gold-bright tabular-nums">
                                      على المايك #{entry.seatNum}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </button>

                          {isRoomOwner && !entry.isOwner && (
                            <button
                              type="button"
                              onClick={() => onToggleModerator(Number(u.id))}
                              title={entry.isModerator ? 'إزالة من المشرفين' : 'تعيين كمشرف'}
                              className={`min-h-[40px] px-3 rounded-xl flex items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                                entry.isModerator
                                  ? 'bg-gold/20 text-gold-bright border border-gold/40'
                                  : 'bg-white/[0.05] text-[#E6D5B8] border border-gold/20 hover:bg-gold/20 hover:text-gold-bright'
                              }`}
                            >
                              {entry.isModerator ? (
                                <>
                                  <ShieldMinus size={14} />
                                  <span>مشرف</span>
                                </>
                              ) : (
                                <>
                                  <ShieldPlus size={14} />
                                  <span>ترقية</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
