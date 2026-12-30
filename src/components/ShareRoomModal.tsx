import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Share2, Search, X, Send, Check, Users, Radio } from 'lucide-react';
import { Room, User } from '../types.ts';
import { LevelBadgeChip } from './LevelBadgeChip.tsx';
import { getUserWealthInfo } from '../utils/levels.ts';
import { useAppI18n } from '../utils/i18n.tsx';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';

export interface ShareFriendEntry {
  id: number;
  name: string;
  avatar: string;
  level: number;
  wealthLevel?: number;
  country?: string;
  relation: 'mutual' | 'following' | 'follower';
}

interface ShareRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeRoom: Room | null;
  currentUser: User;
  followedUserIds: number[];
  registeredUsers: any[];
  mockSeatUsers?: Record<number, any>;
  privateChats?: Record<number, any>;
  onShareToFriend: (friend: ShareFriendEntry, note?: string) => void;
}

export const ShareRoomModal: React.FC<ShareRoomModalProps> = ({
  isOpen,
  onClose,
  activeRoom,
  currentUser,
  followedUserIds,
  registeredUsers,
  mockSeatUsers = {},
  privateChats = {},
  onShareToFriend,
}) => {
  const { dir } = useAppI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [customNote, setCustomNote] = useState('');
  const [sentIds, setSentIds] = useState<number[]>([]);

  const friendsList = useMemo(() => {
    const selfId = Number(currentUser?.id || 0);
    const followingSet = new Set<number>(
      [
        ...(Array.isArray(followedUserIds) ? followedUserIds : []),
        ...(Array.isArray(currentUser?.followingIds) ? currentUser.followingIds : []),
      ]
        .map((id) => Number(id))
        .filter((id) => Number.isFinite(id) && id > 0 && id !== selfId)
    );

    const followerSet = new Set<number>(
      (Array.isArray(currentUser?.followerIds) ? currentUser.followerIds : [])
        .map((id) => Number(id))
        .filter((id) => Number.isFinite(id) && id > 0 && id !== selfId)
    );

    // Also include anyone in registeredUsers whose followingIds contains selfId (fallback safety)
    (Array.isArray(registeredUsers) ? registeredUsers : []).forEach((entry: any) => {
      const u = entry?.user;
      if (!u) return;
      const uid = Number(u.id);
      if (uid > 0 && uid !== selfId && Array.isArray(u.followingIds) && u.followingIds.map(Number).includes(selfId)) {
        followerSet.add(uid);
      }
    });

    const allFriendIds = Array.from(new Set([...followingSet, ...followerSet]));
    const resolveUserInfo = (uid: number) => {
      const reg = (Array.isArray(registeredUsers) ? registeredUsers : []).find(
        (r: any) => r?.user && Number(r.user.id) === uid
      )?.user;
      if (reg) return reg;
      const chatUser = privateChats?.[uid]?.otherUser;
      if (chatUser) return chatUser;
      const seatUser = (Object.values(mockSeatUsers || {}) as any[]).find((u) => u && Number(u.id) === uid);
      if (seatUser) return seatUser;
      return {
        id: uid,
        name: `مستخدم #${uid}`,
        avatar: '',
        level: 1,
      };
    };

    const list: ShareFriendEntry[] = allFriendIds.map((uid) => {
      const info = resolveUserInfo(uid);
      const isFollowing = followingSet.has(uid);
      const isFollower = followerSet.has(uid);
      const relation: ShareFriendEntry['relation'] =
        isFollowing && isFollower ? 'mutual' : isFollowing ? 'following' : 'follower';
      const wealthInfo = getUserWealthInfo(info);
      return {
        id: uid,
        name: info.name || `مستخدم #${uid}`,
        avatar: info.avatar || '',
        level: Number(info.level || 1),
        wealthLevel: wealthInfo.level || Number(info.level || 1),
        country: info.country,
        relation,
      };
    });

    const rankWeight = (rel: ShareFriendEntry['relation']) =>
      rel === 'mutual' ? 0 : rel === 'following' ? 1 : 2;
    return list.sort((a, b) => rankWeight(a.relation) - rankWeight(b.relation));
  }, [currentUser?.id, currentUser?.followingIds, currentUser?.followerIds, followedUserIds, registeredUsers, mockSeatUsers, privateChats]);

  const filteredFriends = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return friendsList;
    return friendsList.filter(
      (f) => f.name.toLowerCase().includes(q) || String(f.id).includes(q)
    );
  }, [friendsList, searchQuery]);

  const handleSend = (friend: ShareFriendEntry) => {
    onShareToFriend(friend, customNote.trim() || undefined);
    setSentIds((prev) => (prev.includes(friend.id) ? prev : [...prev, friend.id]));
  };

  const handleClose = () => {
    setSearchQuery('');
    setCustomNote('');
    setSentIds([]);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && activeRoom && (
        <SwipeBottomSheet
          isOpen={isOpen}
          onClose={handleClose}
          dir={dir}
          showHandle
          overlayClassName="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4 select-none"
          backdropClassName="fixed inset-0 bg-black/70"
          sheetClassName="relative z-10 w-full max-w-md bg-[#130E24] border-t sm:border border-[#8B5CF6]/45 text-white rounded-t-[28px] sm:rounded-[28px] flex flex-col max-h-[82dvh] overflow-hidden"
        >
            {/* Header */}
            <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between bg-[#1A1331]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#7C3AED] to-[#F59E0B] flex items-center justify-center shadow-md">
                  <Share2 size={18} className="text-white" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white leading-tight">مشاركة الغرفة مع الأصدقاء</h3>
                  <p className="text-[10.5px] text-[#C4B5FD] font-bold">
                    إرسال دعوة الغرفة عبر الرسائل الخاصة
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-gray-300 cursor-pointer active:scale-90 transition-transform"
                aria-label="إغلاق"
              >
                <X size={16} />
              </button>
            </div>

            {/* Active Room Preview Strip */}
            <div className="px-4 pt-3 pb-2 shrink-0 space-y-2.5">
              <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#1D1536] border border-[#8B5CF6]/30">
                <img
                  src={activeRoom.image}
                  alt={activeRoom.name}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-xl object-cover border border-[#FBBF24]/50 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <Radio size={12} className="text-emerald-400 shrink-0" />
                    <span data-no-translate="true" className="text-xs font-black text-white truncate">{activeRoom.name}</span>
                  </div>
                  <div className="text-[10px] text-[#C4B5FD] font-bold mt-0.5 tabular-nums">
                    ID: {activeRoom.id} · {activeRoom.mode || 'غرفة صوتية'}
                  </div>
                </div>
              </div>

              {/* Optional Custom Message Note */}
              <input
                type="text"
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                maxLength={80}
                placeholder="أضف رسالة مرفقة مع الدعوة (اختياري)..."
                className="w-full bg-white/5 border border-white/10 focus:border-[#8B5CF6] rounded-xl px-3 py-2 text-xs text-white placeholder:text-gray-400 outline-none font-semibold"
              />

              {/* Search Friends */}
              <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
                <Search size={14} className="text-[#C4B5FD] shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث بالاسم أو ID..."
                  className="bg-transparent text-xs text-white placeholder:text-gray-400 outline-none flex-1 font-semibold"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-gray-400 hover:text-white cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>

            {/* Friends List (Following + Followers) */}
            <div
              style={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
              className="flex-1 overflow-y-auto px-4 pt-1 sm:!pb-5 space-y-2 scrollbar-thin"
            >
              {filteredFriends.length === 0 ? (
                <div className="py-10 text-center flex flex-col items-center gap-2.5">
                  <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-[#C4B5FD]">
                    <Users size={22} />
                  </div>
                  <p className="text-xs font-black text-gray-200">
                    {friendsList.length === 0
                      ? 'لا يوجد أصدقاء أو متابعون بعد'
                      : 'لا توجد نتائج مطابقة للبحث'}
                  </p>
                  <p className="text-[11px] text-gray-400 max-w-[240px] leading-relaxed">
                    تابع الأصدقاء أو شارك مع من يتابعونك لتتمكن من دعوتهم مباشرة عبر الرسائل الخاصة.
                  </p>
                </div>
              ) : (
                filteredFriends.map((friend) => {
                  const isSent = sentIds.includes(friend.id);
                  const badgeLabel =
                    friend.relation === 'mutual'
                      ? 'صديق متبادل'
                      : friend.relation === 'following'
                      ? 'أتابعه'
                      : 'يتابعني';
                  const badgeClass =
                    friend.relation === 'mutual'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35'
                      : friend.relation === 'following'
                      ? 'bg-[#7C3AED]/25 text-[#DDD6FE] border-[#8B5CF6]/40'
                      : 'bg-amber-500/20 text-amber-300 border-amber-400/35';

                  return (
                    <div
                      key={friend.id}
                      className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        {friend.avatar ? (
                          <img
                            src={friend.avatar}
                            alt={friend.name}
                            referrerPolicy="no-referrer"
                            className="w-11 h-11 rounded-xl object-cover border border-[#8B5CF6]/45 shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-[#7C3AED] to-[#F59E0B] flex items-center justify-center text-white font-black text-sm shrink-0">
                            {friend.name.slice(0, 1)}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-black text-white truncate max-w-[130px]">
                              {friend.name}
                            </span>
                            <LevelBadgeChip level={friend.wealthLevel || friend.level} kind="wealth" size="xs" />
                          </div>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded-md border ${badgeClass}`}>
                              {badgeLabel}
                            </span>
                            <span className="text-[10px] text-gray-400 font-mono tabular-nums">
                              ID:{friend.id}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isSent}
                        onClick={() => handleSend(friend)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all shrink-0 cursor-pointer ${
                          isSent
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 cursor-default'
                            : 'bg-gradient-to-b from-[#F59E0B] to-[#D97706] text-white border border-[#FDE68A]/50 shadow-md active:scale-95 hover:brightness-105'
                        }`}
                      >
                        {isSent ? (
                          <>
                            <Check size={14} strokeWidth={2.8} />
                            <span>تمت المشاركة</span>
                          </>
                        ) : (
                          <>
                            <Send size={13} />
                            <span>مشاركة</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
        </SwipeBottomSheet>
      )}
    </AnimatePresence>
  );
};
