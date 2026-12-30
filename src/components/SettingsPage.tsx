import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronRight,
  ChevronLeft,
  Trash2,
  AlertTriangle,
  Star,
  Check,
  ShieldCheck,
  FileText,
  Send,
} from 'lucide-react';
import type { User } from '../types';
import { getAuthHeaders } from '../utils/authToken.ts';
import { useAppI18n } from '../utils/i18n.tsx';

type SettingsSubPage =
  | null
  | 'account'
  | 'notifications'
  | 'blocked'
  | 'suggestions'
  | 'policy'
  | 'rate';

const APP_VERSION = '2.6.4';

function formatMb(bytes: number): string {
  const mb = Math.max(0, bytes) / (1024 * 1024);
  if (mb < 0.05) return '0.0 MB';
  return `${mb.toFixed(1)} MB`;
}

async function estimateAppCacheBytes(): Promise<number> {
  let total = 0;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      if (typeof est.usage === 'number' && Number.isFinite(est.usage)) {
        total += est.usage;
      }
    }
  } catch {}
  try {
    if (typeof localStorage !== 'undefined') {
      let lsBytes = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || '';
        const v = localStorage.getItem(k) || '';
        lsBytes += (k.length + v.length) * 2;
      }
      if (total < lsBytes) total = lsBytes;
    }
  } catch {}
  return total;
}

const SettingsToggle: React.FC<{
  checked: boolean;
  onChange: () => void;
  ariaLabel: string;
}> = ({ checked, onChange, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={onChange}
    dir="ltr"
    className={`relative w-[50px] h-[28px] rounded-full transition-colors duration-200 shrink-0 cursor-pointer focus:outline-none ${
      checked ? 'bg-[#7C3AED]' : 'bg-[#E2E2E8]'
    }`}
  >
    <span
      className={`absolute top-[3px] left-[3px] w-[22px] h-[22px] rounded-full bg-white shadow-[0_1.5px_4px_rgba(0,0,0,0.22)] transition-transform duration-200 ${
        checked ? 'translate-x-[22px]' : 'translate-x-0'
      }`}
    />
  </button>
);

export interface SettingsPageProps {
  isOpen: boolean;
  onClose: () => void;
  user: User;
  isOwner: boolean;
  effectiveVipLevel: number;
  registeredUsers?: any[];
  isLowPerformanceMode?: boolean;
  onToggleLowPerformanceMode?: () => void;
  giftBannerEnabled: boolean;
  onToggleGiftBanner: () => void;
  soundEffectsEnabled: boolean;
  onToggleSoundEffects: () => void;
  autoMuteOnSeat: boolean;
  onToggleAutoMuteOnSeat: () => void;
  browserPushEnabled: boolean;
  onToggleBrowserPush: () => void;
  onEditProfile: () => void;
  onToggleBlockUser?: (userId: number) => void;
  onToggleInvisibleMode?: (enabled: boolean) => void;
  onLogout: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  isOpen,
  onClose,
  user,
  isOwner,
  effectiveVipLevel,
  registeredUsers = [],
  isLowPerformanceMode = false,
  onToggleLowPerformanceMode,
  giftBannerEnabled,
  onToggleGiftBanner,
  soundEffectsEnabled,
  onToggleSoundEffects,
  autoMuteOnSeat,
  onToggleAutoMuteOnSeat,
  browserPushEnabled,
  onToggleBrowserPush,
  onEditProfile,
  onToggleBlockUser,
  onToggleInvisibleMode,
  onLogout,
}) => {
  const { dir } = useAppI18n();
  const [subPage, setSubPage] = useState<SettingsSubPage>(null);
  const [cacheSizeLabel, setCacheSizeLabel] = useState<string>('0.0 MB');
  const [clearingCache, setClearingCache] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Account delete state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Logout confirm dialog state
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  // Suggestions state
  const [suggestionText, setSuggestionText] = useState('');
  const [suggestionSending, setSuggestionSending] = useState(false);
  const [suggestionSent, setSuggestionSent] = useState(false);
  const [suggestionError, setSuggestionError] = useState<string | null>(null);

  // Rating state
  const [ratingStars, setRatingStars] = useState<number>(() => {
    try {
      return Math.max(0, Math.min(5, Number(localStorage.getItem('app_user_rating')) || 0));
    } catch {
      return 0;
    }
  });
  const [ratingSubmitted, setRatingSubmitted] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  useEffect(() => {
    if (!isOpen) {
      setSubPage(null);
      setShowDeleteConfirm(false);
      setShowLogoutConfirm(false);
      setDeleteConfirmText('');
      setDeleteError(null);
      setSuggestionSent(false);
      setSuggestionError(null);
      setRatingSubmitted(false);
      return;
    }
    let cancelled = false;
    void estimateAppCacheBytes().then((bytes) => {
      if (!cancelled) setCacheSizeLabel(formatMb(bytes));
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  // Allow hardware Back to dismiss logout dialog or step back out of a sub-page before closing Settings
  useEffect(() => {
    if (!isOpen) return;
    const onBack = (e: Event) => {
      if (showLogoutConfirm) {
        e.preventDefault();
        e.stopPropagation();
        setShowLogoutConfirm(false);
        return;
      }
      if (subPage) {
        e.preventDefault();
        e.stopPropagation();
        setSubPage(null);
      }
    };
    window.addEventListener('app-hardware-back', onBack, true);
    return () => window.removeEventListener('app-hardware-back', onBack, true);
  }, [isOpen, subPage, showLogoutConfirm]);

  const handleClearCache = async () => {
    if (clearingCache) return;
    setClearingCache(true);
    try {
      if (typeof caches !== 'undefined' && caches.keys) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
      }
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.clear();
      }
      setCacheSizeLabel('0.0 MB');
      showToast('تم مسح ذاكرة التخزين المؤقت');
    } catch {
      showToast('تم تحديث الذاكرة المؤقتة');
    } finally {
      setClearingCache(false);
    }
  };

  const handleSendSuggestion = async () => {
    const trimmed = suggestionText.trim();
    if (trimmed.length < 4) {
      setSuggestionError('يرجى كتابة اقتراحك بوضوح أولاً');
      return;
    }
    setSuggestionSending(true);
    setSuggestionError(null);
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          reporterId: user.id,
          reporterName: user.name,
          targetType: 'user',
          targetId: user.id,
          targetName: 'اقتراح للتطبيق',
          reason: 'اقتراح / ملاحظة',
          details: trimmed,
        }),
      });
      if (!res.ok) {
        setSuggestionError('تعذر الإرسال حالياً، حاول مرة أخرى');
        return;
      }
      setSuggestionText('');
      setSuggestionSent(true);
    } catch {
      setSuggestionError('تعذر الاتصال بالخادم، حاول مجدداً');
    } finally {
      setSuggestionSending(false);
    }
  };

  const handleSubmitRating = (stars: number) => {
    setRatingStars(stars);
    setRatingSubmitted(true);
    try {
      localStorage.setItem('app_user_rating', String(stars));
    } catch {}
    showToast('شكراً لتقييمك!');
  };

  const pageTitle =
    subPage === 'account'
      ? 'الحساب'
      : subPage === 'notifications'
        ? 'اشعار الرسالة'
        : subPage === 'blocked'
          ? 'قائمة الحظر'
          : subPage === 'suggestions'
            ? 'اقتراحات'
            : subPage === 'policy'
              ? 'سياسة البرنامج'
              : subPage === 'rate'
                ? 'قم بتقيمنا'
                : 'الإعدادات';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="profile-settings-full-page"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ type: 'tween', duration: 0.14, ease: 'easeOut' }}
          dir={dir}
          className="fixed inset-0 z-[130] bg-[#F5F5F7] text-[#1F1F24] flex flex-col font-sans select-none overflow-hidden gpu-layer"
        >
          {/* Clean White Top Header matching native Settings layout */}
          <header
            style={{ paddingTop: 'calc(0.4rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
            className="bg-white border-b border-[#EFEFF2] shrink-0"
          >
            <div className="relative h-[52px] px-3 flex items-center justify-center max-w-2xl mx-auto">
              <button
                type="button"
                onClick={() => (subPage ? setSubPage(null) : onClose())}
                aria-label="رجوع"
                className="absolute start-2 w-10 h-10 rounded-full hover:bg-[#F5F5F7] text-[#3F3F46] flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
              >
                <ChevronRight size={24} strokeWidth={2} className="rtl-flip" />
              </button>
              <h1 className="text-[17px] font-semibold text-[#1F1F24]">{pageTitle}</h1>
            </div>
          </header>

          {/* Main Scrollable Body */}
          <main
            style={{ paddingBottom: 'calc(2rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
            className="flex-1 overflow-y-auto scrollbar-none"
          >
            <div className="w-full max-w-2xl mx-auto">
              {subPage === null && (
                <>
                  {/* Group 1: الحساب, لافتة هدية, اشعار الرسالة, قائمة الحظر, اقتراحات */}
                  <div className="bg-white divide-y divide-[#F1F1F4]">
                    <button
                      type="button"
                      onClick={() => setSubPage('account')}
                      className="w-full min-h-[58px] px-5 flex items-center justify-between gap-3 hover:bg-[#FAFAFC] active:bg-[#F2F2F6] transition-colors cursor-pointer text-start"
                    >
                      <span className="text-[15px] font-medium text-[#1F1F24]">الحساب</span>
                      <ChevronLeft size={18} strokeWidth={1.9} className="text-[#C7C7CC] rtl-flip shrink-0" />
                    </button>

                    <div className="w-full min-h-[58px] px-5 flex items-center justify-between gap-3">
                      <span className="text-[15px] font-medium text-[#1F1F24]">لافتة هدية</span>
                      <SettingsToggle
                        checked={giftBannerEnabled}
                        onChange={onToggleGiftBanner}
                        ariaLabel="لافتة هدية"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => setSubPage('notifications')}
                      className="w-full min-h-[58px] px-5 flex items-center justify-between gap-3 hover:bg-[#FAFAFC] active:bg-[#F2F2F6] transition-colors cursor-pointer text-start"
                    >
                      <span className="text-[15px] font-medium text-[#1F1F24]">اشعار الرسالة</span>
                      <ChevronLeft size={18} strokeWidth={1.9} className="text-[#C7C7CC] rtl-flip shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setSubPage('blocked')}
                      className="w-full min-h-[58px] px-5 flex items-center justify-between gap-3 hover:bg-[#FAFAFC] active:bg-[#F2F2F6] transition-colors cursor-pointer text-start"
                    >
                      <span className="text-[15px] font-medium text-[#1F1F24]">قائمة الحظر</span>
                      <ChevronLeft size={18} strokeWidth={1.9} className="text-[#C7C7CC] rtl-flip shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSuggestionSent(false);
                        setSuggestionError(null);
                        setSubPage('suggestions');
                      }}
                      className="w-full min-h-[58px] px-5 flex items-center justify-between gap-3 hover:bg-[#FAFAFC] active:bg-[#F2F2F6] transition-colors cursor-pointer text-start"
                    >
                      <span className="text-[15px] font-medium text-[#1F1F24]">اقتراحات</span>
                      <ChevronLeft size={18} strokeWidth={1.9} className="text-[#C7C7CC] rtl-flip shrink-0" />
                    </button>
                  </div>

                  {/* Group 2: مسح ذاكرة التخزين المؤقت, سياسة البرنامج, قم بتقيمنا */}
                  <div className="mt-2.5 bg-white divide-y divide-[#F1F1F4]">
                    <button
                      type="button"
                      disabled={clearingCache}
                      onClick={() => void handleClearCache()}
                      className="w-full min-h-[58px] px-5 flex items-center justify-between gap-3 hover:bg-[#FAFAFC] active:bg-[#F2F2F6] transition-colors cursor-pointer text-start disabled:opacity-60"
                    >
                      <span className="text-[15px] font-medium text-[#1F1F24]">مسح ذاكرة التخزين المؤقت</span>
                      <span className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[14px] font-normal text-[#8E8E93] tabular-nums" dir="ltr">
                          {clearingCache ? '...' : cacheSizeLabel}
                        </span>
                        <ChevronLeft size={18} strokeWidth={1.9} className="text-[#C7C7CC] rtl-flip" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSubPage('policy')}
                      className="w-full min-h-[58px] px-5 flex items-center justify-between gap-3 hover:bg-[#FAFAFC] active:bg-[#F2F2F6] transition-colors cursor-pointer text-start"
                    >
                      <span className="text-[15px] font-medium text-[#1F1F24]">سياسة البرنامج</span>
                      <ChevronLeft size={18} strokeWidth={1.9} className="text-[#C7C7CC] rtl-flip shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setRatingSubmitted(false);
                        setSubPage('rate');
                      }}
                      className="w-full min-h-[58px] px-5 flex items-center justify-between gap-3 hover:bg-[#FAFAFC] active:bg-[#F2F2F6] transition-colors cursor-pointer text-start"
                    >
                      <span className="text-[15px] font-medium text-[#1F1F24]">
                        قم بتقيمنا <span className="tabular-nums" dir="ltr">{APP_VERSION}</span>
                      </span>
                      <ChevronLeft size={18} strokeWidth={1.9} className="text-[#C7C7CC] rtl-flip shrink-0" />
                    </button>
                  </div>

                  {/* Group 3: تسجيل خروج */}
                  <div className="mt-2.5 bg-white">
                    <button
                      type="button"
                      onClick={() => {
                        setShowLogoutConfirm(true);
                      }}
                      className="w-full min-h-[58px] px-5 flex items-center justify-center hover:bg-red-50/50 active:bg-red-50 transition-colors cursor-pointer"
                    >
                      <span className="text-[15px] font-medium text-[#B93832]">تسجيل خروج</span>
                    </button>
                  </div>
                </>
              )}

              {/* SUB-PAGE: الحساب */}
              {subPage === 'account' && (
                <div className="space-y-2.5">
                  <div className="bg-white divide-y divide-[#F1F1F4]">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onEditProfile();
                      }}
                      className="w-full min-h-[58px] px-5 flex items-center justify-between gap-3 hover:bg-[#FAFAFC] active:bg-[#F2F2F6] cursor-pointer text-start"
                    >
                      <span className="text-[15px] font-medium text-[#1F1F24]">تعديل الملف الشخصي</span>
                      <ChevronLeft size={18} strokeWidth={1.9} className="text-[#C7C7CC] rtl-flip shrink-0" />
                    </button>

                    <div className="w-full min-h-[58px] px-5 flex items-center justify-between gap-3">
                      <span className="text-[15px] font-medium text-[#1F1F24]">المؤثرات الصوتية والهدايا</span>
                      <SettingsToggle
                        checked={soundEffectsEnabled}
                        onChange={onToggleSoundEffects}
                        ariaLabel="المؤثرات الصوتية والهدايا"
                      />
                    </div>

                    <div className="w-full min-h-[58px] px-5 flex items-center justify-between gap-3">
                      <span className="text-[15px] font-medium text-[#1F1F24]">كتم المايك تلقائياً عند الصعود</span>
                      <SettingsToggle
                        checked={autoMuteOnSeat}
                        onChange={onToggleAutoMuteOnSeat}
                        ariaLabel="كتم المايك تلقائياً عند الصعود"
                      />
                    </div>

                    {onToggleLowPerformanceMode && (
                      <div className="w-full min-h-[58px] px-5 flex items-center justify-between gap-3">
                        <span className="text-[15px] font-medium text-[#1F1F24]">وضع الأداء السلس</span>
                        <SettingsToggle
                          checked={isLowPerformanceMode}
                          onChange={onToggleLowPerformanceMode}
                          ariaLabel="وضع الأداء السلس"
                        />
                      </div>
                    )}

                    {effectiveVipLevel >= 5 && onToggleInvisibleMode && (
                      <div className="w-full min-h-[58px] px-5 flex items-center justify-between gap-3">
                        <span className="text-[15px] font-medium text-[#1F1F24]">الوضع الخفي الملكي (VIP 5+)</span>
                        <SettingsToggle
                          checked={Boolean(user.isInvisibleMode)}
                          onChange={() => onToggleInvisibleMode(!Boolean(user.isInvisibleMode))}
                          ariaLabel="الوضع الخفي الملكي"
                        />
                      </div>
                    )}
                  </div>

                  {!isOwner && (
                    <div className="bg-white p-5 space-y-3">
                      {!showDeleteConfirm ? (
                        <button
                          type="button"
                          onClick={() => {
                            setShowDeleteConfirm(true);
                            setDeleteConfirmText('');
                            setDeleteError(null);
                          }}
                          className="w-full flex items-center justify-center gap-2 py-2 text-[15px] font-medium text-[#B93832] cursor-pointer"
                        >
                          <Trash2 size={16} />
                          <span>حذف الحساب نهائياً</span>
                        </button>
                      ) : (
                        <div className="space-y-3">
                          <div className="flex items-start gap-2 text-xs font-medium text-[#B93832] leading-relaxed">
                            <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                            <span>
                              سيُحذف حسابك وبياناتك ورصيدك نهائياً. اكتب كلمة <strong>حذف</strong> للتأكيد:
                            </span>
                          </div>
                          <input
                            type="text"
                            value={deleteConfirmText}
                            onChange={(e) => setDeleteConfirmText(e.target.value)}
                            placeholder="حذف"
                            className="w-full rounded-xl border border-red-200 bg-[#FAFAFC] px-3.5 py-2.5 text-sm text-[#1F1F24] focus:outline-none focus:border-red-400"
                          />
                          {deleteError && <div className="text-xs font-medium text-red-600">{deleteError}</div>}
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={deleteBusy || deleteConfirmText.trim() !== 'حذف'}
                              onClick={async () => {
                                setDeleteBusy(true);
                                setDeleteError(null);
                                try {
                                  const res = await fetch('/api/auth/delete-account', {
                                    method: 'POST',
                                    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                                    body: JSON.stringify({ confirmText: deleteConfirmText.trim() }),
                                  });
                                  const data = await res.json().catch(() => ({}));
                                  if (!res.ok) {
                                    setDeleteError(data?.error || 'تعذر حذف الحساب الآن');
                                    return;
                                  }
                                  setShowDeleteConfirm(false);
                                  onClose();
                                  onLogout();
                                } catch {
                                  setDeleteError('تعذر الاتصال بالخادم، حاول مجدداً');
                                } finally {
                                  setDeleteBusy(false);
                                }
                              }}
                              className="flex-1 bg-[#B93832] hover:bg-red-700 text-white text-xs font-bold py-2.5 rounded-xl cursor-pointer disabled:opacity-50"
                            >
                              {deleteBusy ? 'جاري الحذف...' : 'تأكيد الحذف'}
                            </button>
                            <button
                              type="button"
                              disabled={deleteBusy}
                              onClick={() => {
                                setShowDeleteConfirm(false);
                                setDeleteConfirmText('');
                                setDeleteError(null);
                              }}
                              className="px-4 bg-[#F5F5F7] text-[#3F3F46] text-xs font-semibold py-2.5 rounded-xl cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* SUB-PAGE: اشعار الرسالة */}
              {subPage === 'notifications' && (
                <div className="bg-white divide-y divide-[#F1F1F4]">
                  <div className="w-full min-h-[58px] px-5 flex items-center justify-between gap-3">
                    <span className="text-[15px] font-medium text-[#1F1F24]">تنبيهات الرسائل المباشرة</span>
                    <SettingsToggle
                      checked={browserPushEnabled}
                      onChange={onToggleBrowserPush}
                      ariaLabel="تنبيهات الرسائل المباشرة"
                    />
                  </div>
                  <div className="w-full min-h-[58px] px-5 flex items-center justify-between gap-3">
                    <span className="text-[15px] font-medium text-[#1F1F24]">أصوات الإشعارات والهدايا</span>
                    <SettingsToggle
                      checked={soundEffectsEnabled}
                      onChange={onToggleSoundEffects}
                      ariaLabel="أصوات الإشعارات والهدايا"
                    />
                  </div>
                </div>
              )}

              {/* SUB-PAGE: قائمة الحظر */}
              {subPage === 'blocked' && (
                <div className="bg-white">
                  {!user.blockedUserIds || user.blockedUserIds.length === 0 ? (
                    <div className="py-16 px-6 text-center text-sm font-medium text-[#8E8E93]">
                      لا يوجد مستخدمون في قائمة الحظر
                    </div>
                  ) : (
                    <div className="divide-y divide-[#F1F1F4]">
                      {user.blockedUserIds.map((bid) => {
                        const bUser = registeredUsers.find(
                          (r) => Number(r?.user?.id) === Number(bid)
                        )?.user;
                        return (
                          <div
                            key={bid}
                            className="min-h-[60px] px-5 py-3 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0 flex-1 text-start">
                              <p
                                data-no-translate={bUser?.name ? 'true' : undefined}
                                className="text-[15px] font-medium text-[#1F1F24] truncate"
                              >
                                {bUser?.name || `عضو #${bid}`}
                              </p>
                              <p className="text-xs text-[#8E8E93] tabular-nums">ID: {bid}</p>
                            </div>
                            {onToggleBlockUser && (
                              <button
                                type="button"
                                onClick={() => onToggleBlockUser(Number(bid))}
                                className="px-3.5 py-1.5 rounded-full bg-[#F5F3FF] text-[#7C3AED] text-xs font-semibold cursor-pointer shrink-0 active:scale-95 transition-transform"
                              >
                                فك الحظر
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* SUB-PAGE: اقتراحات */}
              {subPage === 'suggestions' && (
                <div className="bg-white p-5 space-y-4">
                  {suggestionSent ? (
                    <div className="py-10 text-center space-y-3">
                      <div className="w-12 h-12 rounded-full bg-[#F5F3FF] text-[#7C3AED] flex items-center justify-center mx-auto">
                        <Check size={24} strokeWidth={2.5} />
                      </div>
                      <p className="text-[15px] font-semibold text-[#1F1F24]">
                        تم استلام اقتراحك بنجاح
                      </p>
                      <p className="text-xs text-[#8E8E93]">
                        شكراً لمساعدتنا في تحسين التطبيق.
                      </p>
                    </div>
                  ) : (
                    <>
                      <textarea
                        rows={5}
                        maxLength={500}
                        value={suggestionText}
                        onChange={(e) => {
                          setSuggestionText(e.target.value);
                          if (suggestionError) setSuggestionError(null);
                        }}
                        placeholder="اكتب اقتراحك أو ملاحظتك هنا..."
                        className="w-full rounded-xl bg-[#F5F5F7] p-3.5 text-sm text-[#1F1F24] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30 resize-none"
                      />
                      {suggestionError && (
                        <p className="text-xs font-medium text-[#B93832]">{suggestionError}</p>
                      )}
                      <button
                        type="button"
                        disabled={suggestionSending}
                        onClick={() => void handleSendSuggestion()}
                        className="w-full h-11 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition-transform"
                      >
                        <Send size={15} />
                        <span>{suggestionSending ? 'جاري الإرسال...' : 'إرسال الاقتراح'}</span>
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* SUB-PAGE: سياسة البرنامج */}
              {subPage === 'policy' && (
                <div className="bg-white divide-y divide-[#F1F1F4]">
                  <a
                    href="/privacy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[58px] px-5 flex items-center justify-between gap-3 hover:bg-[#FAFAFC] transition-colors"
                  >
                    <span className="flex items-center gap-2.5 text-[15px] font-medium text-[#1F1F24]">
                      <ShieldCheck size={18} className="text-[#7C3AED]" />
                      <span>سياسة الخصوصية</span>
                    </span>
                    <ChevronLeft size={18} strokeWidth={1.9} className="text-[#C7C7CC] rtl-flip shrink-0" />
                  </a>
                  <a
                    href="/terms"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[58px] px-5 flex items-center justify-between gap-3 hover:bg-[#FAFAFC] transition-colors"
                  >
                    <span className="flex items-center gap-2.5 text-[15px] font-medium text-[#1F1F24]">
                      <FileText size={18} className="text-[#7C3AED]" />
                      <span>شروط الاستخدام</span>
                    </span>
                    <ChevronLeft size={18} strokeWidth={1.9} className="text-[#C7C7CC] rtl-flip shrink-0" />
                  </a>
                </div>
              )}

              {/* SUB-PAGE: قم بتقيمنا */}
              {subPage === 'rate' && (
                <div className="bg-white py-12 px-6 text-center space-y-5">
                  <p className="text-[16px] font-semibold text-[#1F1F24]">
                    كيف تقيم تجربتك معنا؟
                  </p>
                  <div className="flex items-center justify-center gap-2.5" dir="ltr">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => handleSubmitRating(star)}
                        aria-label={`${star} نجوم`}
                        className="p-1 cursor-pointer active:scale-90 transition-transform"
                      >
                        <Star
                          size={34}
                          className={
                            star <= ratingStars
                              ? 'text-[#F59E0B] fill-[#F59E0B]'
                              : 'text-[#D4D4D8]'
                          }
                        />
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-[#8E8E93]">
                    {ratingSubmitted
                      ? 'شكراً لتقييمك ودعمك!'
                      : `الإصدار الحالي ${APP_VERSION}`}
                  </p>
                </div>
              )}
            </div>
          </main>

          {/* Logout Confirmation Modal */}
          <AnimatePresence>
            {showLogoutConfirm && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                onClick={() => setShowLogoutConfirm(false)}
                className="fixed inset-0 z-[150] bg-black/55 flex items-center justify-center p-5"
                dir={dir}
              >
                <motion.div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="logout-confirm-title"
                  initial={{ opacity: 0, scale: 0.92, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94, y: 6 }}
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-[300px] rounded-3xl bg-white px-5 py-6 shadow-[0_20px_50px_rgba(15,10,30,0.28)] border border-[#ECECF1] text-center space-y-5"
                >
                  <div className="space-y-1.5">
                    <h3
                      id="logout-confirm-title"
                      className="text-[16px] font-black text-[#1F1F24]"
                    >
                      هل أنت متأكد من تسجيل الخروج؟
                    </h3>
                    <p className="text-[12.5px] font-medium text-[#71717A] leading-relaxed">
                      يمكنك إعادة تسجيل الدخول إلى حسابك في أي وقت.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowLogoutConfirm(false);
                        onClose();
                        onLogout();
                      }}
                      className="h-11 rounded-2xl bg-[#B93832] hover:bg-[#A32E29] active:scale-[0.98] text-white text-[14px] font-bold transition-all cursor-pointer shadow-[0_4px_12px_rgba(185,56,50,0.28)]"
                    >
                      نعم
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowLogoutConfirm(false)}
                      className="h-11 rounded-2xl bg-[#F2F2F6] hover:bg-[#E7E7EE] active:scale-[0.98] text-[#1F1F24] text-[14px] font-bold transition-all cursor-pointer"
                    >
                      لا
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Subtle Toast Notice */}
          <AnimatePresence>
            {toastMsg && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 12 }}
                className="fixed bottom-10 left-1/2 -translate-x-1/2 z-[140] px-5 py-2.5 rounded-full bg-[#1F1F24]/92 text-white text-xs font-medium shadow-lg whitespace-nowrap"
              >
                {toastMsg}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
