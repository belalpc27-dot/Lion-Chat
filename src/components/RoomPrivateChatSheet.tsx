import React, { useMemo, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Search, MessageSquare, X, Headphones } from 'lucide-react';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

interface RoomPrivateChatThread {
  otherUser: {
    id: number;
    name: string;
    avatar: string;
    level: number;
    country?: string;
  };
  messages: Array<{
    id: string;
    senderId: number;
    senderName: string;
    text?: string;
    timestamp: number;
    roomShare?: { roomName?: string };
    relationshipInvite?: unknown;
    privateLuckyBag?: unknown;
    imageUrl?: string;
  }>;
  unreadCount: number;
}

interface RoomParticipantQuickItem {
  id: number | string;
  name: string;
  avatar?: string;
  seatNum?: number | null;
}

interface RoomPrivateChatSheetProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserId: number | string;
  privateChats: Record<number, RoomPrivateChatThread>;
  roomParticipants: RoomParticipantQuickItem[];
  onSelectChat: (userId: number) => void;
  onOpenCustomerSupport: () => void;
}

const formatRelativeTime = (ts: number): string => {
  if (!ts) return '';
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'الآن';
  if (diffMin < 60) return `${diffMin} د`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} س`;
  return new Date(ts).toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' });
};

const getMessagePreview = (msg?: RoomPrivateChatThread['messages'][number]): string => {
  if (!msg) return 'ابدأ محادثة خاصة...';
  if (msg.privateLuckyBag) return '🎁 حقيبة حظ خاصة';
  if (msg.relationshipInvite) return '💌 دعوة علاقة ملكية';
  if (msg.roomShare) return `🎙️ دعوة لغرفة: ${msg.roomShare.roomName || ''}`.trim();
  if (msg.imageUrl && !msg.text) return '🖼️ صورة';
  return (msg.text || '').trim() || 'رسالة جديدة';
};

export const RoomPrivateChatSheet: React.FC<RoomPrivateChatSheetProps> = React.memo(({
  isOpen,
  onClose,
  currentUserId,
  privateChats,
  roomParticipants,
  onSelectChat,
  onOpenCustomerSupport,
}) => {
  const { dir } = useAppI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [tab, setTab] = useState<'all' | 'unread'>('all');

  const chatList = useMemo(() => {
    const list = Object.values(privateChats || {}) as RoomPrivateChatThread[];
    return list.sort((a, b) => {
      const tA = a.messages.length > 0 ? Number(a.messages[a.messages.length - 1]?.timestamp || 0) : 0;
      const tB = b.messages.length > 0 ? Number(b.messages[b.messages.length - 1]?.timestamp || 0) : 0;
      return tB - tA;
    });
  }, [privateChats]);

  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return chatList.filter((chat) => {
      if (tab === 'unread' && (chat.unreadCount || 0) <= 0) return false;
      if (!q) return true;
      const nameMatch = (chat.otherUser?.name || '').toLowerCase().includes(q);
      const idMatch = String(chat.otherUser?.id || '').includes(q);
      const lastMsg = chat.messages[chat.messages.length - 1];
      const msgMatch = (lastMsg?.text || '').toLowerCase().includes(q);
      return nameMatch || idMatch || msgMatch;
    });
  }, [chatList, searchQuery, tab]);

  const otherRoomMembers = useMemo(() => {
    const seen = new Set<string>();
    const q = searchQuery.trim().toLowerCase();
    const out: RoomParticipantQuickItem[] = [];
    for (const p of roomParticipants || []) {
      const pid = p?.id !== undefined ? String(p.id) : '';
      if (!pid || pid === String(currentUserId) || seen.has(pid)) continue;
      if (q && !(p.name || '').toLowerCase().includes(q) && !pid.includes(q)) continue;
      seen.add(pid);
      out.push(p);
    }
    return out.slice(0, 14);
  }, [roomParticipants, currentUserId, searchQuery]);

  const totalUnread = useMemo(
    () => chatList.reduce((acc, c) => acc + (c.unreadCount || 0), 0),
    [chatList]
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <SwipeBottomSheet
          isOpen={isOpen}
          onClose={onClose}
          dir={dir}
          showHandle
          overlayClassName="fixed inset-0 z-[75] flex items-end justify-center font-sans select-none"
          backdropClassName="fixed inset-0 bg-black/60"
          sheetStyle={{ paddingBottom: 'var(--safe-bottom, env(safe-area-inset-bottom, 0px))' }}
          sheetClassName="relative z-10 w-full max-w-md h-[calc(76dvh+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] max-h-[85dvh] rounded-t-[28px] bg-[#F7F6FB] border-t border-[#E5E0F3] flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 pt-1 pb-3 bg-white border-b border-[#E9E4F5] shrink-0 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#7C3AED] to-[#5B21B6] text-white flex items-center justify-center shadow-sm">
                  <MessageSquare size={16} strokeWidth={2.2} />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-black text-[#1B1333] leading-tight">الدردشة الخاصة</h3>
                    {totalUnread > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black leading-none tabular-nums">
                        {totalUnread > 99 ? '99+' : totalUnread}
                      </span>
                    )}
                  </div>
                  <p className="text-[10.5px] font-semibold text-[#6B5F86]">
                    تواصل بالخاص مباشرة دون مغادرة الغرفة
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCustomerSupport();
                  }}
                  title="خدمة العملاء"
                  className="w-8 h-8 rounded-full bg-[#F3EFFE] hover:bg-[#EDE9FE] text-[#6D28D9] flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
                >
                  <Headphones size={15} strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="إغلاق"
                  className="w-8 h-8 rounded-full bg-[#F3EFFE] hover:bg-[#EDE9FE] text-[#5B507A] flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
                >
                  <X size={16} strokeWidth={2.4} />
                </button>
              </div>
            </div>

            {/* Search & Filter Row */}
            <div className="flex items-center gap-2">
              <div className="flex-1 relative">
                <Search size={14} className="absolute start-3 top-1/2 -translate-y-1/2 text-[#8B7FA6] pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث بالاسم أو المعرف..."
                  className="w-full h-9 ps-8 pe-3 rounded-xl bg-[#F3EFFE]/70 border border-[#E5E0F3] text-xs font-semibold text-[#1B1333] placeholder:text-[#8B7FA6] focus:outline-none focus:border-[#7C3AED]"
                />
              </div>
              <div className="flex items-center gap-1 bg-[#F3EFFE] p-0.5 rounded-xl border border-[#E5E0F3] shrink-0">
                <button
                  type="button"
                  onClick={() => setTab('all')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                    tab === 'all' ? 'bg-[#7C3AED] text-white shadow-xs' : 'text-[#5B507A]'
                  }`}
                >
                  الكل
                </button>
                <button
                  type="button"
                  onClick={() => setTab('unread')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                    tab === 'unread' ? 'bg-[#7C3AED] text-white shadow-xs' : 'text-[#5B507A]'
                  }`}
                >
                  غير مقروء
                </button>
              </div>
            </div>
          </div>

          {/* Quick-Start DM with Present Room Members */}
          {otherRoomMembers.length > 0 && (
            <div className="px-4 py-2.5 bg-white/75 border-b border-[#EDE9F7] shrink-0">
              <div className="text-[10.5px] font-black text-[#5B507A] mb-1.5">المتواجدون في الغرفة الآن</div>
              <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
                {otherRoomMembers.map((member) => (
                  <button
                    key={String(member.id)}
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectChat(Number(member.id));
                    }}
                    className="flex flex-col items-center gap-1 shrink-0 w-12 cursor-pointer active:scale-95 transition-transform"
                  >
                    <div className="relative">
                      {member.avatar ? (
                        <img
                          src={member.avatar}
                          alt={member.name}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full object-cover border-2 border-[#C4B5FD]"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#7C3AED] to-[#A855F7] text-white font-black text-xs flex items-center justify-center border-2 border-[#DDD6FE]">
                          {(member.name || 'م').slice(0, 1)}
                        </div>
                      )}
                      <span className="absolute -bottom-0.5 -end-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white" />
                    </div>
                    <span data-no-translate="true" className="text-[10px] font-bold text-[#1B1333] truncate w-full text-center">
                      {member.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Conversations List */}
          <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-1.5">
            {filteredChats.length === 0 ? (
              <div className="h-full min-h-[180px] flex flex-col items-center justify-center text-center px-6 py-8">
                <div className="w-12 h-12 rounded-2xl bg-[#EDE9FE] text-[#7C3AED] flex items-center justify-center mb-2.5">
                  <MessageSquare size={22} />
                </div>
                <p className="text-xs font-black text-[#1B1333]">
                  {tab === 'unread' ? 'لا توجد رسائل غير مقروءة حالياً' : 'لا توجد محادثات خاصة بعد'}
                </p>
                <p className="text-[11px] font-semibold text-[#6B5F86] mt-1">
                  اضغط على أي عضو في الغرفة أعلاه لبدء محادثة خاصة فورية.
                </p>
              </div>
            ) : (
              filteredChats.map((chat) => {
                const lastMsg = chat.messages[chat.messages.length - 1];
                const unread = chat.unreadCount || 0;
                return (
                  <button
                    key={String(chat.otherUser.id)}
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectChat(Number(chat.otherUser.id));
                    }}
                    className="w-full flex items-center gap-3 p-2.5 rounded-2xl bg-white hover:bg-[#FAF8FF] border border-[#E9E4F5] shadow-[0_1px_4px_rgba(124,58,237,0.04)] active:scale-[0.99] transition-transform text-start cursor-pointer"
                  >
                    <div className="relative shrink-0">
                      {chat.otherUser.avatar ? (
                        <img
                          src={chat.otherUser.avatar}
                          alt={chat.otherUser.name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-full object-cover border border-[#DDD6FE]"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-[#D97706] to-[#F59E0B] text-white font-black text-sm flex items-center justify-center border border-[#DDD6FE]">
                          {(chat.otherUser.name || 'م').slice(0, 1)}
                        </div>
                      )}
                      {unread > 0 && (
                        <span className="absolute -top-0.5 -end-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center border-2 border-white tabular-nums">
                          {unread > 99 ? '99+' : unread}
                        </span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span data-no-translate="true" className="text-xs font-black text-[#1B1333] truncate">
                          {chat.otherUser.name}
                        </span>
                        <span className="text-[10px] font-semibold text-[#8B7FA6] shrink-0 tabular-nums">
                          {formatRelativeTime(lastMsg?.timestamp || 0)}
                        </span>
                      </div>
                      <p className={`text-[11px] truncate mt-0.5 ${unread > 0 ? 'font-bold text-[#5B21B6]' : 'font-medium text-[#6B5F86]'}`}>
                        {getMessagePreview(lastMsg)}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </SwipeBottomSheet>
      )}
    </AnimatePresence>
  );
});

RoomPrivateChatSheet.displayName = 'RoomPrivateChatSheet';
