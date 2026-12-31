import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence } from 'motion/react';
import { Bell, Heart, Image as ImageIcon, MessageCircle, Plus, Radio, Send, Trash2, X } from 'lucide-react';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';
import { Banner, MomentPost, Room, User } from '../types.ts';
import { PalaceTopCanopy } from './RoyalPalaceDecor.tsx';
import { VipBadgeChip } from './VipBadgeChip.tsx';
import { CountryFlagBadge } from './CountryFlagDisplay.tsx';
import { HomeHeroBanner } from './HomeHeroBanner.tsx';
import {
  syncMomentCreateToFirestore,
  syncMomentLikesToFirestore,
  syncMomentCommentsToFirestore,
  deleteMomentFromFirestore,
} from '../firebase.ts';
import { useAppI18n } from '../utils/i18n.tsx';
import { getAuthHeaders } from '../utils/authToken.ts';
import { useSmoothTabSwipe } from '../hooks/useSmoothTabSwipe.ts';

interface MomentsScreenProps {
  banners?: Banner[];
  isTabActive?: boolean;
  userOwnedRoom?: Room | null;
  onSelectRoom?: (room: Room) => void;
  onOpenCreateRoom?: () => void;
  currentUser: User;
  moments: MomentPost[];
  followedUserIds: number[];
  rooms: Room[];
  unreadNotificationsCount: number;
  onOpenNotifications: () => void;
  onMomentsChanged: (updater: (prev: MomentPost[]) => MomentPost[]) => void;
  onOpenUserProfile: (userId: number) => void;
  onEnterRoom: (room: Room) => void;
  onToast?: (msg: string, type?: 'info' | 'error' | 'success') => void;
  compressImageFn: (file: File, maxDim?: number, quality?: number) => Promise<string>;
}

export const MomentsScreen: React.FC<MomentsScreenProps> = React.memo(({
  banners = [],
  isTabActive = true,
  userOwnedRoom,
  onSelectRoom,
  onOpenCreateRoom,
  currentUser,
  moments,
  followedUserIds,
  rooms,
  unreadNotificationsCount,
  onOpenNotifications,
  onMomentsChanged,
  onOpenUserProfile,
  onEnterRoom,
  onToast,
  compressImageFn,
}) => {
  const { dir, lang } = useAppI18n();
  const [filterTab, setFilterTab] = useState<'all' | 'following'>('all');
  const [showCompose, setShowCompose] = useState(false);
  const [postText, setPostText] = useState('');
  const [postImage, setPostImage] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [previewImg, setPreviewImg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const portalTarget =
    typeof document !== 'undefined'
      ? document.querySelector('.app-container') || document.body
      : null;

  const {
    containerRef: bodySwipeRef,
    firstPaneRef: allPaneRef,
    secondPaneRef: followingPaneRef,
  } = useSmoothTabSwipe<'all' | 'following'>({
    firstTab: 'all',
    secondTab: 'following',
    activeTab: filterTab,
    dir,
    isScreenActive: isTabActive,
    onChangeTab: setFilterTab,
    minDurationMs: 420,
    maxDurationMs: 520,
  });

  const allMoments = useMemo(() => {
    const blocked = new Set(Array.isArray(currentUser.blockedUserIds) ? currentUser.blockedUserIds : []);
    return moments.filter((m) => !blocked.has(Number(m.authorId)));
  }, [moments, currentUser.blockedUserIds]);

  const followingMoments = useMemo(() => {
    return allMoments.filter(
      (m) => Number(m.authorId) === Number(currentUser.id) || followedUserIds.includes(Number(m.authorId))
    );
  }, [allMoments, followedUserIds, currentUser.id]);

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImageFn(file, 960, 0.78);
      setPostImage(dataUrl);
    } catch {
      onToast?.('تعذر قراءة الصورة المختارة', 'error');
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (publishing || (!postText.trim() && !postImage)) return;
    setPublishing(true);
    try {
      const myLiveRoom = rooms.find((r) => Number(r.ownerId) === Number(currentUser.id));
      const res = await fetch('/api/moments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorId: currentUser.id,
          text: postText.trim(),
          imageUrl: postImage || undefined,
          ...(myLiveRoom ? { roomId: myLiveRoom.id, roomName: myLiveRoom.name } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onToast?.(data?.error || 'تعذر نشر اللحظة', 'error');
        return;
      }
      if (data?.moment) {
        onMomentsChanged((prev) =>
          prev.some((m) => m.id === data.moment.id) ? prev : [data.moment, ...prev]
        );
        void syncMomentCreateToFirestore(data.moment).catch((err) => {
          console.warn('[Firestore Moment Create]:', err);
        });
      }
      setPostText('');
      setPostImage(null);
      setShowCompose(false);
      onToast?.('تم نشر لحظتك بنجاح ✨', 'info');
    } catch {
      onToast?.('حدث خطأ أثناء النشر', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleToggleLike = async (postId: string) => {
    try {
      const res = await fetch(`/api/moments/${postId}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id }),
      });
      const data = await res.json();
      if (res.ok && data?.moment) {
        onMomentsChanged((prev) => prev.map((m) => (m.id === postId ? data.moment : m)));
        void syncMomentLikesToFirestore(postId, data.moment.likes || []).catch(() => {});
      }
    } catch {}
  };

  const handleSendComment = async (postId: string) => {
    const clean = commentDraft.trim();
    if (!clean) return;
    setCommentDraft('');
    try {
      const res = await fetch(`/api/moments/${postId}/comment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id, text: clean }),
      });
      const data = await res.json();
      if (res.ok && data?.moment) {
        onMomentsChanged((prev) => prev.map((m) => (m.id === postId ? data.moment : m)));
        void syncMomentCommentsToFirestore(postId, data.moment.comments || []).catch(() => {});
      }
    } catch {}
  };

  const handleDeletePost = async (postId: string) => {
    try {
      const res = await fetch(`/api/moments/${postId}/delete`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ userId: currentUser.id }),
      });
      if (res.ok) {
        onMomentsChanged((prev) => prev.filter((m) => m.id !== postId));
        onToast?.('تم حذف المنشور', 'info');
        void deleteMomentFromFirestore(postId).catch(() => {});
      }
    } catch {}
  };

  return (
    <div className="w-full h-full bg-[#F7F6FB] text-[#1B1333] flex flex-col font-sans select-none overflow-hidden relative" dir={dir}>
      <PalaceTopCanopy heightClass="h-28" idSuffix="moments" />

      <header
        style={{ paddingTop: 'calc(0.75rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
        className="px-4 pb-2 flex items-center justify-between shrink-0 z-20 relative"
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterTab('all')}
            className={`relative flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl transition-all duration-200 cursor-pointer active:scale-95 ${
              filterTab === 'all'
                ? 'bg-white/95 backdrop-blur-md text-[#1E1135] font-black border border-white shadow-[0_4px_14px_rgba(91,33,182,0.14),inset_0_1px_1px_#ffffff]'
                : 'bg-white/50 backdrop-blur-sm text-[#4A3E63] font-bold border border-white/60 hover:bg-white/75 hover:text-[#1E1135] shadow-[0_2px_6px_rgba(91,33,182,0.05)]'
            }`}
          >
            <span className="text-[15px] leading-none">اللحظات</span>
            {filterTab === 'all' && (
              <span className="w-1.5 h-1.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#D97706] shadow-[0_0_6px_rgba(245,158,11,0.6)]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setFilterTab('following')}
            className={`relative flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl transition-all duration-200 cursor-pointer active:scale-95 ${
              filterTab === 'following'
                ? 'bg-white/95 backdrop-blur-md text-[#1E1135] font-black border border-white shadow-[0_4px_14px_rgba(91,33,182,0.14),inset_0_1px_1px_#ffffff]'
                : 'bg-white/50 backdrop-blur-sm text-[#4A3E63] font-bold border border-white/60 hover:bg-white/75 hover:text-[#1E1135] shadow-[0_2px_6px_rgba(91,33,182,0.05)]'
            }`}
          >
            <span className="text-[15px] leading-none">المتابَعون</span>
            {filterTab === 'following' && (
              <span className="w-1.5 h-1.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#D97706] shadow-[0_0_6px_rgba(245,158,11,0.6)]" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenNotifications}
            className="relative w-8 h-8 rounded-full bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] text-[#451A03] border border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/35 border-b-[3px] border-b-[#78350F] shadow-[0_2.5px_0_rgba(120,53,15,0.38),0_4px_10px_rgba(217,119,6,0.28)] flex items-center justify-center active:translate-y-[1.5px] transition-transform cursor-pointer"
            title="الإشعارات"
          >
            <span className="pointer-events-none absolute inset-0 rounded-full overflow-hidden">
              <span className="absolute top-[1.5px] inset-x-1 h-[38%] rounded-full bg-gradient-to-b from-white/75 to-white/10" />
            </span>
            <Bell size={15} className="relative z-10 stroke-[2.5]" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute -top-1 -end-1 z-20 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-black flex items-center justify-center border border-white tabular-nums">
                {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowCompose(true)}
            className="relative overflow-hidden h-8 px-3.5 rounded-full bg-gradient-to-b from-[#A78BFA] via-[#6D28D9] to-[#3B0764] text-[#FFFBEB] border border-[#FDE68A]/85 border-b-[3px] border-b-[#2E1065] shadow-[0_2.5px_0_rgba(46,16,101,0.4),0_4px_10px_rgba(91,33,182,0.26)] flex items-center gap-1 text-xs font-black active:translate-y-[1.5px] transition-transform cursor-pointer"
          >
            <span className="pointer-events-none absolute top-[1.5px] inset-x-1.5 h-[38%] rounded-full bg-gradient-to-b from-white/45 to-white/5" />
            <Plus size={15} className="relative z-10 text-[#FDE047]" />
            <span className="relative z-10">نشر</span>
          </button>
        </div>
      </header>

      <div ref={bodySwipeRef} className="flex-1 relative overflow-hidden min-h-0 z-10">
        {(['all', 'following'] as const).map((paneTab) => {
          const isFollowingPane = paneTab === 'following';
          const paneMoments = isFollowingPane ? followingMoments : allMoments;
          const isActivePane = filterTab === paneTab;
          return (
            <div
              key={paneTab}
              ref={isFollowingPane ? followingPaneRef : allPaneRef}
              aria-hidden={!isActivePane}
              data-subtab-active={isActivePane ? 'true' : 'false'}
              className="absolute inset-0 swipe-subtab-pane flex flex-col z-10 overflow-hidden"
            >
              <main
                style={{ paddingBottom: 'calc(6.75rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                className="w-full h-full overflow-y-auto overscroll-y-contain px-3.5 pt-[18px] space-y-3 scrollbar-none relative"
              >
                {/* HERO BANNER CAROUSEL MATCHING HOME SCREEN LEVEL */}
                <HomeHeroBanner
                  banners={banners}
                  isTabActive={isTabActive && isActivePane}
                  userOwnedRoom={userOwnedRoom}
                  onSelectRoom={onSelectRoom}
                  onOpenCreateRoom={onOpenCreateRoom}
                />

                {paneMoments.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-[#E0D8F5] border-b-[3px] border-b-[#C4B5FD] p-8 text-center space-y-3 mt-4 shadow-[0_4px_14px_rgba(91,33,182,0.06)]">
                    <p className="text-sm font-black text-[#1B1333]">
                      {isFollowingPane ? 'لا توجد لحظات من المتابَعين بعد' : 'لا توجد لحظات منشورة بعد'}
                    </p>
                    <p className="text-xs font-semibold text-[#6B5F86]">
                      {isFollowingPane
                        ? 'تابع أصدقاءك داخل الغرف لتظهر لحظاتهم هنا فور نشرها'
                        : 'شارك أول لحظة أو صورة مع مجتمع Lion Chat'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowCompose(true)}
                      className="relative overflow-hidden h-10 px-6 rounded-full bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] border border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/30 border-b-[3px] border-b-[#78350F] text-[#451A03] text-xs font-black shadow-[0_3px_0_rgba(120,53,15,0.28),0_4px_10px_rgba(217,119,6,0.25)] active:translate-y-[1.5px] transition-all cursor-pointer"
                    >
                      <span className="pointer-events-none absolute top-[1.5px] inset-x-2 h-[38%] rounded-full bg-gradient-to-b from-white/75 to-white/10" />
                      <span className="relative z-10">اكتب أول منشور ✨</span>
                    </button>
                  </div>
                ) : (
                  paneMoments.map((post) => {
                    const likedByMe = post.likes?.includes(Number(currentUser.id));
                    const liveAuthorRoom = rooms.find(
                      (r) => Number(r.ownerId) === Number(post.authorId) || (post.roomId && Number(r.id) === Number(post.roomId))
                    );
                    const isCommentsOpen = openCommentsId === post.id;
                    const isMine = Number(post.authorId) === Number(currentUser.id) || Number(currentUser.id) === 52464;
                    return (
                      <article
                        key={post.id}
                        className="bg-gradient-to-b from-[#FFFFFF] to-[#FAF8FF] rounded-2xl border border-[#E0D8F5] border-b-[3px] border-b-[#C4B5FD] p-3.5 space-y-2.5 shadow-[0_4px_14px_rgba(124,58,237,0.06),inset_0_1px_0_#FFFFFF]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenUserProfile(post.authorId)}
                            className="flex items-center gap-2.5 min-w-0 text-start cursor-pointer"
                          >
                            <img
                              src={post.authorAvatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'}
                              alt={post.authorName}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-full object-cover border border-[#C4B5FD] shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span data-no-translate="true" className="text-xs font-black text-[#1B1333] truncate max-w-[140px]">
                                  {post.authorName}
                                </span>
                                {Number(post.authorVipLevel) > 0 && <VipBadgeChip vipLevel={Number(post.authorVipLevel)} size="xs" />}
                                {post.authorCountry && !post.authorCountry.includes('الوطن العربي') && (
                                  <CountryFlagBadge value={post.authorCountry} flagOnly />
                                )}
                              </div>
                              <span className="text-[10px] font-bold text-[#7E729F] tabular-nums">
                                {new Date(post.createdAt).toLocaleString(lang, { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}
                              </span>
                            </div>
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {liveAuthorRoom && (
                              <button
                                type="button"
                                onClick={() => onEnterRoom(liveAuthorRoom)}
                                className="relative overflow-hidden h-8 px-3 rounded-full bg-gradient-to-b from-[#FFFDF7] to-[#EDE9FE] border border-[#FDE68A] border-b-[2.5px] border-b-[#B45309]/55 text-[#4C1D95] text-[10.5px] font-black flex items-center gap-1 shadow-xs active:translate-y-[1px] transition-transform cursor-pointer"
                              >
                                <Radio size={12} className="text-rose-500 animate-pulse" />
                                <span>بالغرفة</span>
                              </button>
                            )}
                            {isMine && (
                              <button
                                type="button"
                                onClick={() => handleDeletePost(post.id)}
                                className="w-8 h-8 rounded-full text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                                title="حذف"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </div>

                        {post.text && (
                          <p data-no-translate="true" className="text-xs font-semibold text-[#1B1333] leading-relaxed whitespace-pre-wrap break-words">
                            {post.text}
                          </p>
                        )}

                        {post.imageUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewImg(post.imageUrl || null)}
                            className="block w-full rounded-2xl overflow-hidden border border-[#EEEAF8] bg-[#F7F6FB] cursor-pointer"
                          >
                            <img
                              src={post.imageUrl}
                              alt="Moment"
                              className="w-full max-h-72 object-cover"
                            />
                          </button>
                        )}

                        {/* Actions */}
                        <div className="pt-1 border-t border-[#EEEAF8] flex items-center gap-5">
                          <button
                            type="button"
                            onClick={() => handleToggleLike(post.id)}
                            className={`min-h-[36px] flex items-center gap-1.5 text-xs font-black cursor-pointer ${
                              likedByMe ? 'text-rose-500' : 'text-[#5B507A] hover:text-rose-500'
                            }`}
                          >
                            <Heart size={16} className={likedByMe ? 'fill-rose-500' : ''} />
                            <span className="tabular-nums">{post.likes?.length || 0}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setOpenCommentsId((prev) => (prev === post.id ? null : post.id))}
                            className="min-h-[36px] flex items-center gap-1.5 text-xs font-black text-[#5B507A] hover:text-[#7C3AED] cursor-pointer"
                          >
                            <MessageCircle size={16} />
                            <span className="tabular-nums">{post.comments?.length || 0}</span>
                          </button>
                        </div>

                        {isCommentsOpen && (
                          <div className="pt-2 border-t border-[#EEEAF8] space-y-2">
                            <div className="space-y-1.5 max-h-40 overflow-y-auto">
                              {(post.comments || []).map((c) => (
                                <div key={c.id} className="bg-[#F7F6FB] rounded-xl px-2.5 py-1.5 text-[11px] flex items-start gap-2">
                                  <span data-no-translate="true" className="font-black text-[#5B21B6] shrink-0">{c.userName}:</span>
                                  <span data-no-translate="true" className="font-semibold text-[#1B1333] break-words">{c.text}</span>
                                </div>
                              ))}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={commentDraft}
                                onChange={(e) => setCommentDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSendComment(post.id);
                                }}
                                placeholder="أضف تعليقاً لطيفاً..."
                                className="flex-1 h-9 rounded-xl bg-[#F7F6FB] border border-[#E5E0F3] px-3 text-xs outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleSendComment(post.id)}
                                className="w-9 h-9 rounded-xl bg-[#7C3AED] text-white flex items-center justify-center cursor-pointer"
                              >
                                <Send size={14} />
                              </button>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })
                )}
              </main>
            </div>
          );
        })}
      </div>

      {/* Compose Moment Modal (portaled above bottom nav & stacking context) */}
      {portalTarget && createPortal(
        <AnimatePresence>
        {showCompose && (
          <SwipeBottomSheet
            isOpen={showCompose}
            onClose={() => setShowCompose(false)}
            dir={dir}
            showHandle
            overlayClassName="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-0 sm:p-4"
            backdropClassName="fixed inset-0 bg-black/68"
            sheetStyle={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
            sheetClassName="relative z-10 w-full max-w-md max-h-[92dvh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl p-5 pt-2 border border-[#E5E0F3]"
          >
            <form
              onSubmit={handlePublish}
              onClick={(e) => e.stopPropagation()}
              className="space-y-3.5"
            >
            <div className="flex items-center justify-between border-b border-[#EEEAF8] pb-2.5">
              <h3 className="text-sm font-black text-[#1B1333]">مشاركة لحظة جديدة ✨</h3>
              <button
                type="button"
                onClick={() => setShowCompose(false)}
                className="w-8 h-8 rounded-full bg-[#F7F6FB] flex items-center justify-center text-[#5B507A] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <textarea
              rows={4}
              value={postText}
              onChange={(e) => setPostText(e.target.value)}
              placeholder="بماذا تفكر الآن؟ شارك أصدقاءك في Lion Chat..."
              className="w-full rounded-2xl bg-[#F7F6FB] border border-[#E5E0F3] focus:border-[#7C3AED] p-3 text-xs font-semibold text-[#1B1333] outline-none resize-none"
            />

            {postImage && (
              <div className="relative rounded-2xl overflow-hidden border border-[#E5E0F3]">
                <img src={postImage} alt="Preview" className="w-full max-h-48 object-cover" />
                <button
                  type="button"
                  onClick={() => setPostImage(null)}
                  className="absolute top-2 end-2 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePickPhoto}
            />

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-11 px-4 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] text-[#5B21B6] text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <ImageIcon size={16} />
                <span>إضافة صورة</span>
              </button>
              <button
                type="submit"
                disabled={publishing || (!postText.trim() && !postImage)}
                className="relative overflow-hidden h-11 px-6 rounded-xl bg-gradient-to-b from-[#A78BFA] via-[#6D28D9] to-[#3B0764] border border-[#FDE68A]/75 border-b-[3px] border-b-[#2E1065] disabled:opacity-50 text-[#FFFBEB] text-xs font-black shadow-[0_3px_10px_rgba(91,33,182,0.28)] cursor-pointer"
              >
                <span className="pointer-events-none absolute top-[1.5px] inset-x-1.5 h-[36%] rounded-t-lg bg-gradient-to-b from-white/40 to-white/5" />
                <span className="relative z-10">{publishing ? 'جاري النشر...' : 'نشر الآن'}</span>
              </button>
            </div>
          </form>
          </SwipeBottomSheet>
        )}
        </AnimatePresence>,
        portalTarget
      )}

      {/* Fullscreen Image Lightbox (portaled above bottom nav) */}
      {previewImg && portalTarget && createPortal(
        <div
          className="fixed inset-0 z-[150] bg-black/90 flex items-center justify-center p-4"
          onClick={() => setPreviewImg(null)}
        >
          <img src={previewImg} alt="Full" className="max-w-full max-h-[85vh] rounded-2xl object-contain" />
        </div>,
        portalTarget
      )}
    </div>
  );
});
