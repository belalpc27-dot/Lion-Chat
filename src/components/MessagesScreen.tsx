import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';
import {
  Search,
  Headphones,
  Bell,
  Gift,
  Crown,
  X,
  MessageSquare,
  ChevronLeft
} from 'lucide-react';
import { User } from '../types';
import {
  PalaceTopCanopy,
  EmeraldGoldCircleIcon
} from './RoyalPalaceDecor.tsx';
import { CountryFlagBadge } from './CountryFlagDisplay.tsx';
import { useAppI18n } from '../utils/i18n.tsx';
import { useSmoothTabSwipe } from '../hooks/useSmoothTabSwipe.ts';

interface MessagesScreenProps {
  privateChats: Record<string | number, { otherUser: any; messages: any[]; unreadCount: number }>;
  onSelectChat: (userId: number) => void;
  onOpenCustomerSupport: () => void;
  onOpenExplore: () => void;
  currentUser: User;
  isTabActive?: boolean;
  unreadNotificationsCount?: number;
  onOpenNotifications?: () => void;
}

const SafeChatAvatar: React.FC<{ src?: string; name?: string }> = ({ src, name = 'م' }) => {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-12 h-12 rounded-full object-cover border-2 border-[#C4B5FD] shadow-xs"
      />
    );
  }

  return (
    <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#D97706] to-[#F59E0B] border-2 border-[#7C3AED] text-white font-black text-base flex items-center justify-center shadow-xs">
      {name.slice(0, 1)}
    </div>
  );
};

export const MessagesScreen: React.FC<MessagesScreenProps> = React.memo(({
  privateChats,
  onSelectChat,
  onOpenCustomerSupport,
  onOpenExplore,
  isTabActive = true,
  unreadNotificationsCount = 0,
  onOpenNotifications,
}) => {
  const { dir, lang } = useAppI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');
  const [selectedNotice, setSelectedNotice] = useState<string | null>(null);
  const portalTarget =
    typeof document !== 'undefined'
      ? document.querySelector('.app-container') || document.body
      : null;

  const selectedNoticeRef = React.useRef<string | null>(selectedNotice);
  selectedNoticeRef.current = selectedNotice;
  const isTabActiveRef = React.useRef(isTabActive);
  isTabActiveRef.current = isTabActive;

  React.useEffect(() => {
    const onHardwareBack = (e: Event) => {
      if (!isTabActiveRef.current) return;
      const detail = (e as CustomEvent).detail || {};
      if (detail.isRoomOpen || detail.hasTopOverlay) return;
      if (selectedNoticeRef.current !== null) {
        e.preventDefault();
        setSelectedNotice(null);
      }
    };
    window.addEventListener('app-hardware-back', onHardwareBack);
    return () => window.removeEventListener('app-hardware-back', onHardwareBack);
  }, []);

  const chatList = useMemo(() => {
    const list = Object.values(privateChats || {});
    return list.sort((a, b) => {
      const timeA = a.messages.length > 0 ? new Date(a.messages[a.messages.length - 1].timestamp).getTime() : 0;
      const timeB = b.messages.length > 0 ? new Date(b.messages[b.messages.length - 1].timestamp).getTime() : 0;
      return timeB - timeA;
    });
  }, [privateChats]);

  const {
    containerRef: bodySwipeRef,
    firstPaneRef: allPaneRef,
    secondPaneRef: unreadPaneRef,
  } = useSmoothTabSwipe<'all' | 'unread'>({
    firstTab: 'all',
    secondTab: 'unread',
    activeTab,
    dir,
    isScreenActive: isTabActive,
    onChangeTab: setActiveTab,
    minDurationMs: 420,
    maxDurationMs: 520,
  });

  const allFilteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return chatList;
    return chatList.filter((chat) => {
      return (
        chat.otherUser?.name?.toLowerCase().includes(q) ||
        String(chat.otherUser?.id || '').includes(searchQuery.trim()) ||
        (chat.messages.length > 0 &&
          chat.messages[chat.messages.length - 1]?.text?.toLowerCase().includes(q))
      );
    });
  }, [chatList, searchQuery]);

  const unreadFilteredChats = useMemo(() => {
    return allFilteredChats.filter((chat) => (chat.unreadCount || 0) > 0);
  }, [allFilteredChats]);

  const totalUnread = useMemo(() => {
    return chatList.reduce((acc, c) => acc + (c.unreadCount || 0), 0);
  }, [chatList]);

  return (
    <div className="w-full h-full bg-[#F7F6FB] text-[#1B1333] flex flex-col font-sans select-none overflow-hidden relative" dir={dir}>
      {/* Royal Purple Palace Arch & Lanterns Canopy */}
      <PalaceTopCanopy heightClass="h-28" idSuffix="messages" />

      {/* 1. TOP HEADER */}
      <header
        style={{ paddingTop: 'calc(0.75rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
        className="px-4 pb-2 flex items-center justify-between shrink-0 z-20 relative"
      >
        {/* Right side: Tabs inside Frosted Glass Cards */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`relative flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl transition-all duration-200 cursor-pointer active:scale-95 ${
              activeTab === 'all'
                ? 'bg-white/95 backdrop-blur-md text-[#1E1135] font-black border border-white shadow-[0_4px_14px_rgba(91,33,182,0.14),inset_0_1px_1px_#ffffff]'
                : 'bg-white/50 backdrop-blur-sm text-[#4A3E63] font-bold border border-white/60 hover:bg-white/75 hover:text-[#1E1135] shadow-[0_2px_6px_rgba(91,33,182,0.05)]'
            }`}
          >
            <span className="text-[15px] leading-none">رسالة</span>
            {totalUnread > 0 && (
              <span className="bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#451A03] border border-[#FFFBEB] text-[10px] font-black px-1.5 py-0.2 rounded-full tabular-nums shadow-xs">
                {totalUnread}
              </span>
            )}
            {activeTab === 'all' && (
              <span className="w-1.5 h-1.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#D97706] shadow-[0_0_6px_rgba(245,158,11,0.6)]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('unread')}
            className={`relative flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl transition-all duration-200 cursor-pointer active:scale-95 ${
              activeTab === 'unread'
                ? 'bg-white/95 backdrop-blur-md text-[#1E1135] font-black border border-white shadow-[0_4px_14px_rgba(91,33,182,0.14),inset_0_1px_1px_#ffffff]'
                : 'bg-white/50 backdrop-blur-sm text-[#4A3E63] font-bold border border-white/60 hover:bg-white/75 hover:text-[#1E1135] shadow-[0_2px_6px_rgba(91,33,182,0.05)]'
            }`}
          >
            <span className="text-[15px] leading-none">غير مقروءة</span>
            {activeTab === 'unread' && (
              <span className="w-1.5 h-1.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#D97706] shadow-[0_0_6px_rgba(245,158,11,0.6)]" />
            )}
          </button>
        </div>

        {/* Left side: Notifications Bell + 24K Gold Search toggle button */}
        <div className="flex items-center gap-2 shrink-0">
          {onOpenNotifications && (
            <button
              type="button"
              onClick={onOpenNotifications}
              className="relative w-8 h-8 rounded-full bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] text-[#451A03] border border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/35 border-b-[3px] border-b-[#78350F] shadow-[0_2.5px_0_rgba(120,53,15,0.38),0_4px_10px_rgba(217,119,6,0.28)] flex items-center justify-center active:translate-y-[1.5px] transition-transform cursor-pointer"
              title="مركز الإشعارات"
            >
              <span className="pointer-events-none absolute inset-0 rounded-full overflow-hidden">
                <span className="absolute top-[1.5px] inset-x-1 h-[38%] rounded-full bg-gradient-to-b from-white/75 to-white/10" />
              </span>
              <Bell size={15} className="relative z-10 stroke-[2.5]" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -end-1 z-20 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center border border-white tabular-nums">
                  {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowSearchBar(prev => !prev)}
            className="relative w-8 h-8 rounded-full bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] text-[#451A03] border border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/35 border-b-[3px] border-b-[#78350F] shadow-[0_2.5px_0_rgba(120,53,15,0.38),0_4px_10px_rgba(217,119,6,0.28)] flex items-center justify-center active:translate-y-[1.5px] transition-transform cursor-pointer overflow-hidden"
            title="البحث في الرسائل"
          >
            <span className="pointer-events-none absolute top-[1.5px] inset-x-1 h-[38%] rounded-full bg-gradient-to-b from-white/75 to-white/10" />
            <Search size={16} className="relative z-10 stroke-[2.6]" />
          </button>
        </div>
      </header>

      {/* Expandable Search Input (kept anchored cleanly above swipe panes) */}
      {showSearchBar && (
        <div className="px-3.5 pt-1 pb-2 shrink-0 z-20 relative">
          <div className="bg-white rounded-2xl px-3.5 py-2.5 border border-[#C4B5FD] shadow-xs flex items-center gap-2.5">
            <Search size={17} className="text-[#7C3AED] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="البحث بين الأصدقاء والمحادثات..."
              className="bg-transparent text-[#1B1333] placeholder:text-[#7E729F] text-xs font-semibold outline-none flex-1"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-[#7E729F] hover:text-[#1B1333] p-1 cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* 2. SWIPEABLE DUAL-PANE SCROLLABLE BODY */}
      <div ref={bodySwipeRef} className="flex-1 relative overflow-hidden min-h-0 z-10">
        {(['all', 'unread'] as const).map((paneTab) => {
          const isUnreadPane = paneTab === 'unread';
          const paneChats = isUnreadPane ? unreadFilteredChats : allFilteredChats;
          const isActivePane = activeTab === paneTab;
          return (
            <div
              key={paneTab}
              ref={isUnreadPane ? unreadPaneRef : allPaneRef}
              aria-hidden={!isActivePane}
              data-subtab-active={isActivePane ? 'true' : 'false'}
              className="absolute inset-0 swipe-subtab-pane flex flex-col z-10 overflow-hidden"
            >
              <main
                style={{ paddingBottom: 'calc(6.75rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                className="w-full h-full overflow-y-auto overscroll-y-contain px-3.5 pt-1 space-y-3 scrollbar-none relative"
              >
                {/* Official System Rows */}
                <div className="bg-gradient-to-b from-[#FFFFFF] to-[#FAF8FF] rounded-2xl border border-[#E0D8F5] border-b-[3px] border-b-[#C4B5FD] shadow-[0_4px_14px_rgba(124,58,237,0.08),inset_0_1px_0_#FFFFFF] divide-y divide-[#EEEAF8] overflow-hidden">
                  {/* 1. إعلان */}
                  <button
                    type="button"
                    onClick={() => setSelectedNotice('announcements')}
                    className="w-full px-3.5 py-3 flex items-center gap-3.5 hover:bg-[#F7F6FB] active:scale-[0.99] transition-all cursor-pointer text-start"
                  >
                    <EmeraldGoldCircleIcon>
                      <Bell size={22} className="fill-white/30 text-white" />
                    </EmeraldGoldCircleIcon>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="font-black text-sm text-[#1B1333]">إعلان</span>
                        <span className="text-[11px] text-[#7E729F] font-medium">الإدارة</span>
                      </div>
                      <p className="text-xs text-[#5B507A] truncate font-medium">
                        مكافآت الشحن وكبار الشخصيات والفعاليات الملكية تتجدد باستمرار
                      </p>
                    </div>
                  </button>

                  {/* 2. المساعد / خدمة العملاء */}
                  <button
                    type="button"
                    onClick={onOpenCustomerSupport}
                    className="w-full px-3.5 py-3 flex items-center gap-3.5 hover:bg-[#F7F6FB] active:scale-[0.99] transition-all cursor-pointer text-start"
                  >
                    <EmeraldGoldCircleIcon>
                      <Headphones size={22} className="text-white stroke-[2.2]" />
                    </EmeraldGoldCircleIcon>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="font-black text-sm text-[#1B1333]">المساعد · خدمة العملاء</span>
                        <span className="text-[11px] text-[#D97706] font-bold">متاح 24 ساعة</span>
                      </div>
                      <p className="text-xs text-[#5B507A] truncate font-medium">
                        تواصل مباشر مع فريق الدعم لأي استفسار أو مساعدة
                      </p>
                    </div>
                  </button>

                  {/* 3. سجل المكافأة */}
                  <button
                    type="button"
                    onClick={() => setSelectedNotice('gifts')}
                    className="w-full px-3.5 py-3 flex items-center gap-3.5 hover:bg-[#F7F6FB] active:scale-[0.99] transition-all cursor-pointer text-start"
                  >
                    <EmeraldGoldCircleIcon>
                      <Gift size={22} className="fill-white/25 text-white" />
                    </EmeraldGoldCircleIcon>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="font-black text-sm text-[#1B1333]">سجل المكافأة والهدايا</span>
                        <span className="text-[11px] text-[#7E729F] font-medium">الهدايا</span>
                      </div>
                      <p className="text-xs text-[#5B507A] truncate font-medium">
                        سجل الهدايا الملكية وخواتم الـ CP المستلمة داخل الغرف
                      </p>
                    </div>
                  </button>
                </div>

                {/* Private Chat Conversations List */}
                {paneChats.length === 0 ? (
                  <div className="bg-gradient-to-b from-[#FFFFFF] to-[#FAF8FF] rounded-3xl p-7 border border-[#E0D8F5] border-b-[3px] border-b-[#C4B5FD] shadow-[0_4px_16px_rgba(124,58,237,0.08)] flex flex-col items-center justify-center text-center">
                    <div className="mb-3">
                      <EmeraldGoldCircleIcon>
                        <MessageSquare size={22} className="text-white" />
                      </EmeraldGoldCircleIcon>
                    </div>
                    <h4 className="font-black text-[#1B1333] text-sm mb-1">
                      {searchQuery
                        ? 'لم يتم العثور على محادثات مطابقة'
                        : isUnreadPane
                        ? 'لا توجد رسائل غير مقروءة حالياً'
                        : 'لا توجد محادثات خاصة بعد'}
                    </h4>
                    <p className="text-xs text-[#5B507A] max-w-xs mb-4 leading-relaxed">
                      {searchQuery
                        ? 'تأكد من كتابة اسم الصديق أو المعرف بشكل صحيح.'
                        : isUnreadPane
                        ? 'تمت قراءة جميع رسائلك الخاصة، يمكنك متابعة الدردشة مع أصدقائك!'
                        : 'تواصل مع الأصدقاء في الغرف الصوتية وابدأ محادثات خاصة بكل راحة وأمان!'}
                    </p>
                    <button
                      type="button"
                      onClick={onOpenExplore}
                      className="relative overflow-hidden bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] border border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/30 border-b-[3px] border-b-[#78350F] shadow-[0_3px_0_rgba(120,53,15,0.32),0_5px_12px_rgba(217,119,6,0.28)] active:translate-y-[1.5px] text-[#451A03] font-black text-xs px-8 py-2.5 rounded-full transition-all cursor-pointer"
                    >
                      <span className="pointer-events-none absolute top-[1.5px] inset-x-2 h-[38%] rounded-full bg-gradient-to-b from-white/75 to-white/10" />
                      <span className="relative z-10">استكشف الأصدقاء في الغرف</span>
                    </button>
                  </div>
                ) : (
                  <div className="bg-gradient-to-b from-[#FFFFFF] to-[#FAF8FF] rounded-2xl border border-[#E0D8F5] border-b-[3px] border-b-[#C4B5FD] shadow-[0_4px_14px_rgba(124,58,237,0.08)] divide-y divide-[#EEEAF8] overflow-hidden">
                    {paneChats.map((dm) => {
                      const lastMsg = dm.messages.length > 0 ? dm.messages[dm.messages.length - 1] : null;
                      const isUnread = (dm.unreadCount || 0) > 0;

                      return (
                        <div
                          key={dm.otherUser?.id}
                          onClick={() => onSelectChat(dm.otherUser.id)}
                          className="px-3.5 py-3 flex items-center gap-3.5 cursor-pointer hover:bg-[#F7F6FB] active:scale-[0.99] transition-all group scroll-card"
                        >
                          <div className="relative shrink-0">
                            <SafeChatAvatar src={dm.otherUser?.avatar} name={dm.otherUser?.name} />
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <h4
                                  data-no-translate={dm.otherUser?.name ? 'true' : undefined}
                                  className="font-black text-sm text-[#1B1333] truncate"
                                >
                                  {dm.otherUser?.name || 'مستخدم Lion Chat'}
                                </h4>
                                {dm.otherUser?.country && (
                                  <span
                                    className="text-xs select-none inline-flex items-center"
                                    title={dm.otherUser.country.replace(/[\u{1F1E6}-\u{1F1FF}]{2}/gu, '').trim() || dm.otherUser.country}
                                  >
                                    <CountryFlagBadge value={dm.otherUser.country} flagOnly />
                                  </span>
                                )}
                              </div>

                              <span className="text-[11px] text-[#7E729F] font-medium shrink-0 tabular-nums">
                                {lastMsg
                                  ? new Date(lastMsg.timestamp).toLocaleTimeString(lang, {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : 'الآن'}
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <p className={`text-xs truncate ${isUnread ? 'text-[#1B1333] font-extrabold' : 'text-[#5B507A] font-medium'}`}>
                                {lastMsg
                                  ? lastMsg.privateLuckyBag
                                    ? `🧧 ظرف حظ بقيمة ${Number(lastMsg.privateLuckyBag.netCoins || 0).toLocaleString('en-US')} عملة${lastMsg.privateLuckyBag.status === 'pending' ? ' · اضغط للفتح' : ' · تم الاستلام ✓'}`
                                    : lastMsg.relationshipInvite
                                    ? `💌 ظرف دعوة ${lastMsg.relationshipInvite.ringName || 'علاقة'}${lastMsg.relationshipInvite.status === 'pending' ? ' · اضغط للفتح' : ''}`
                                    : <span data-no-translate="true">{lastMsg.text}</span>
                                  : 'ابدأ المحادثة الخاصة والآمنة الآن...'}
                              </p>

                              {isUnread ? (
                                <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#EF4444] text-white text-[10px] font-black flex items-center justify-center shrink-0 shadow-xs tabular-nums">
                                  {dm.unreadCount}
                                </span>
                              ) : (
                                <ChevronLeft size={15} className="text-[#9E93BA] shrink-0 rtl-flip" />
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </main>
            </div>
          );
        })}
      </div>

      {/* Notice Modal for Gifts and Announcements (portaled above bottom nav) */}
      {portalTarget && createPortal(
        <AnimatePresence>
        {selectedNotice && (
          <SwipeBottomSheet
            isOpen={Boolean(selectedNotice)}
            onClose={() => setSelectedNotice(null)}
            dir={dir}
            showHandle
            overlayClassName="fixed inset-0 z-[125] flex items-end sm:items-center justify-center p-0 sm:p-4"
            backdropClassName="fixed inset-0 bg-black/70"
            sheetStyle={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
            sheetClassName="relative z-10 bg-white w-full max-w-sm rounded-t-3xl sm:rounded-3xl p-5 pt-2 flex flex-col gap-3 text-start border-t-2 border-[#7C3AED]"
          >
            <div className="flex items-center justify-between border-b border-[#E5E0F3] pb-3">
              <div className="flex items-center gap-2">
                {selectedNotice === 'gifts' ? (
                  <>
                    <Gift size={20} className="text-[#D97706]" />
                    <h3 className="font-black text-base text-[#1B1333]">سجل الهدايا والمكافآت 🎁</h3>
                  </>
                ) : (
                  <>
                    <Crown size={20} className="text-[#7C3AED]" />
                    <h3 className="font-black text-base text-[#1B1333]">التعاميم والإعلانات الملكية 👑</h3>
                  </>
                )}
              </div>
              <button
                onClick={() => setSelectedNotice(null)}
                className="p-1 rounded-full hover:bg-[#F5F3FF] text-[#5B507A] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-[#5B507A] leading-relaxed font-medium">
              {selectedNotice === 'gifts'
                ? 'يتم توثيق جميع الهدايا الملكية وخواتم الـ CP المرسلة إليك داخل الغرف الصوتية فورياً. رصيدك الحالي محدّث وآمن.'
                : 'تطبيق Lion Chat يعمل وفق أعلى معايير الخصوصية والأمان. تابع قرارات وتحديثات الإدارة الملكية دائماً.'}
            </p>

            <button
              type="button"
              onClick={() => setSelectedNotice(null)}
              className="w-full bg-gradient-to-b from-[#F59E0B] to-[#D97706] border border-[#FDE68A]/70 text-white font-bold py-2.5 rounded-xl transition-all shadow-xs active:scale-95 text-xs flex items-center justify-center cursor-pointer"
            >
              حسناً، فهمت
            </button>
          </SwipeBottomSheet>
        )}
        </AnimatePresence>,
        portalTarget
      )}
    </div>
  );
});
MessagesScreen.displayName = 'MessagesScreen';
