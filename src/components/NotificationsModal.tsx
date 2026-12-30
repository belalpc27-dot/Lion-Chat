import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bell, CheckCheck, Eye, Gift, Heart, MessageCircle, Shield, Sparkles, UserPlus, X } from 'lucide-react';
import { AppNotification } from '../types.ts';
import { useAppI18n } from '../utils/i18n.tsx';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  onMarkAllRead: () => void;
  onSelectNotification: (notif: AppNotification) => void;
  browserNotifyEnabled: boolean;
  onToggleBrowserNotify: () => void;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkAllRead,
  onSelectNotification,
  browserNotifyEnabled,
  onToggleBrowserNotify,
}) => {
  const { dir, lang } = useAppI18n();
  const renderKindIcon = (kind: AppNotification['kind']) => {
    switch (kind) {
      case 'follow':
        return <UserPlus size={16} className="text-[#7C3AED]" />;
      case 'visit':
        return <Eye size={16} className="text-sky-600" />;
      case 'gift':
        return <Gift size={16} className="text-amber-600" />;
      case 'moment':
        return <Heart size={16} className="text-rose-500" />;
      case 'referral':
        return <Sparkles size={16} className="text-emerald-600" />;
      case 'report':
        return <Shield size={16} className="text-rose-600" />;
      default:
        return <MessageCircle size={16} className="text-[#5B21B6]" />;
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <SwipeBottomSheet
          isOpen={isOpen}
          onClose={onClose}
          dir={dir}
          showHandle
          overlayClassName="fixed inset-0 z-[135] flex items-end sm:items-center justify-center p-0 sm:p-4 font-sans select-none"
          backdropClassName="fixed inset-0 bg-black/65"
          sheetClassName="relative z-10 w-full max-w-md h-[82dvh] sm:h-[76dvh] bg-[#F7F6FB] rounded-t-[28px] sm:rounded-[28px] border-t border-[#E5E0F3] flex flex-col overflow-hidden"
        >
            {/* Header */}
            <div className="bg-white px-4 py-3.5 border-b border-[#E5E0F3] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-b from-[#8B5CF6] to-[#5B21B6] text-[#FEF3C7] flex items-center justify-center shadow-xs">
                  <Bell size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#1B1333]">مركز الإشعارات</h3>
                  <p className="text-[11px] font-bold text-[#6B5F86] tabular-nums">
                    {notifications.filter((n) => !n.isRead).length} إشعار غير مقروء
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {notifications.some((n) => !n.isRead) && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="h-9 px-2.5 rounded-xl bg-[#F5F3FF] hover:bg-[#EDE9FE] text-[#5B21B6] text-[11px] font-black flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCheck size={14} />
                    <span>تحديد الكل</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="w-9 h-9 rounded-full bg-[#F7F6FB] text-[#5B507A] flex items-center justify-center cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Browser Notification Opt-in Strip */}
            <div className="px-4 py-2.5 bg-[#EFEAFF] border-b border-[#DED4F8] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <p className="text-xs font-black text-[#4C1D95]">تنبيهات الجهاز المباشرة</p>
                <p className="text-[10.5px] font-semibold text-[#5B507A]">
                  استقبل تنبيهات بالرسائل والهدايا والمتابعين خارج التطبيق
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleBrowserNotify}
                className={`h-9 px-3 rounded-xl text-[11px] font-black shrink-0 cursor-pointer transition-colors ${
                  browserNotifyEnabled
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#7C3AED] text-white'
                }`}
              >
                {browserNotifyEnabled ? 'مفعّلة ✓' : 'تفعيل'}
              </button>
            </div>

            {/* Notifications List */}
            <div
              style={{ paddingBottom: 'calc(1rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
              className="flex-1 overflow-y-auto p-3.5 sm:!pb-3.5 space-y-2 scrollbar-none"
            >
              {notifications.length === 0 ? (
                <div className="py-16 flex flex-col items-center justify-center text-center text-[#6B5F86] gap-2">
                  <Bell size={34} className="opacity-35 text-[#7C3AED]" />
                  <p className="text-xs font-black">لا توجد إشعارات جديدة حالياً</p>
                  <p className="text-[11px] font-medium opacity-80">ستظهر هنا إشعارات الهدايا والمتابعين والزوار واللحظات</p>
                </div>
              ) : (
                notifications.map((notif) => (
                  <button
                    key={notif.id}
                    type="button"
                    onClick={() => onSelectNotification(notif)}
                    className={`w-full text-start p-3 rounded-2xl border flex items-start gap-3 transition-colors cursor-pointer ${
                      notif.isRead
                        ? 'bg-white border-[#E5E0F3]'
                        : 'bg-[#F5F3FF] border-[#C4B5FD]'
                    }`}
                  >
                    <div className="relative shrink-0">
                      {notif.actorAvatar ? (
                        <img
                          src={notif.actorAvatar}
                          alt={notif.actorName || ''}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full object-cover border border-[#C4B5FD]"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-white border border-[#E5E0F3] flex items-center justify-center">
                          {renderKindIcon(notif.kind)}
                        </div>
                      )}
                      <span className="absolute -bottom-0.5 -end-0.5 w-5 h-5 rounded-full bg-white border border-[#E5E0F3] flex items-center justify-center shadow-2xs">
                        {renderKindIcon(notif.kind)}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-[#1B1333] truncate">{notif.title}</span>
                        <span className="text-[10px] font-bold text-[#7E729F] tabular-nums shrink-0">
                          {new Date(notif.createdAt).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-[11px] font-semibold text-[#5B507A] mt-0.5 leading-relaxed">
                        {notif.body}
                      </p>
                    </div>
                    {!notif.isRead && (
                      <span className="w-2 h-2 rounded-full bg-[#7C3AED] mt-1.5 shrink-0" />
                    )}
                  </button>
                ))
              )}
            </div>
        </SwipeBottomSheet>
      )}
    </AnimatePresence>
  );
};
