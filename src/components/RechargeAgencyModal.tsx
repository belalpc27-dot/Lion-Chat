import React, { useState, useEffect, useMemo } from 'react';
import {
  ChevronRight,
  Store,
  Send,
  Search,
  CheckCircle2,
  AlertCircle,
  History,
  UserCheck,
  RefreshCw,
} from 'lucide-react';
import { User, RechargeAgencyLogEntry } from '../types';
import { CoinEmblem3D } from './CoinEmblem3D';
import { AvatarWithFrame } from './AvatarWithFrame';
import { getUnifiedBalance } from '../utils/wallet';
import { dispatchAppToast } from './AppToast';
import { useAppI18n } from '../utils/i18n.tsx';
import { getAuthHeaders } from '../utils/authToken.ts';

interface RegisteredUserEntry {
  email: string;
  password?: string;
  user: User;
  updatedAt?: number;
}

interface RechargeAgencyModalProps {
  user: User;
  registeredUsers?: RegisteredUserEntry[];
  onClose: () => void;
  onUserUpdated: (updatedUser: User) => void;
  onRegisteredUsersUpdated?: (users: RegisteredUserEntry[]) => void;
}

interface LookupTargetPreview {
  id: number;
  name: string;
  avatar: string;
  level: number;
  country?: string;
  equippedFrameId?: string | null;
}

const PRESET_AMOUNTS = [10000, 50000, 100000, 500000, 1000000, 5000000, 10000000, 25000000];

export const RechargeAgencyModal: React.FC<RechargeAgencyModalProps> = ({
  user,
  registeredUsers = [],
  onClose,
  onUserUpdated,
  onRegisteredUsersUpdated,
}) => {
  const { dir, lang } = useAppI18n();
  const [targetUserId, setTargetUserId] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [liveAgencyBalance, setLiveAgencyBalance] = useState<number>(() =>
    Math.max(0, Math.floor(Number(user.rechargeAgencyBalance) || 0))
  );
  const [liveLogs, setLiveLogs] = useState<RechargeAgencyLogEntry[]>(() =>
    Array.isArray(user.rechargeAgencyLogs) ? user.rechargeAgencyLogs : []
  );
  const [remoteLookupUser, setRemoteLookupUser] = useState<LookupTargetPreview | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  useEffect(() => {
    setLiveAgencyBalance(Math.max(0, Math.floor(Number(user.rechargeAgencyBalance) || 0)));
    if (Array.isArray(user.rechargeAgencyLogs)) {
      setLiveLogs(user.rechargeAgencyLogs);
    }
  }, [user.rechargeAgencyBalance, user.rechargeAgencyLogs]);

  const fetchAgencySelfState = async () => {
    if (!user?.id) return;
    setIsRefreshing(true);
    try {
      const res = await fetch(`/api/agency/me?userId=${encodeURIComponent(String(user.id))}`, {
        headers: getAuthHeaders(),
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = await res.json();
      if (typeof data?.rechargeAgencyBalance === 'number') {
        setLiveAgencyBalance(data.rechargeAgencyBalance);
      }
      if (Array.isArray(data?.rechargeAgencyLogs)) {
        setLiveLogs(data.rechargeAgencyLogs);
      }
      onUserUpdated({
        ...user,
        isRechargeAgent: Boolean(data?.isRechargeAgent ?? user.isRechargeAgent),
        rechargeAgencyBalance:
          typeof data?.rechargeAgencyBalance === 'number'
            ? data.rechargeAgencyBalance
            : user.rechargeAgencyBalance,
        rechargeAgencyNote: data?.rechargeAgencyNote ?? user.rechargeAgencyNote,
        rechargeAgencyLogs: Array.isArray(data?.rechargeAgencyLogs)
          ? data.rechargeAgencyLogs
          : user.rechargeAgencyLogs,
      });
    } catch (_) {
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAgencySelfState();
  }, [user.id]);

  // Fast local match + server fallback lookup for target ID
  const cleanTargetId = targetUserId.trim();
  const localMatchedTarget = useMemo<LookupTargetPreview | null>(() => {
    if (!cleanTargetId || isNaN(Number(cleanTargetId)) || Number(cleanTargetId) <= 0) return null;
    const found = registeredUsers.find(
      (entry) => entry?.user && String(entry.user.id) === cleanTargetId
    )?.user;
    if (!found) return null;
    return {
      id: found.id,
      name: found.name,
      avatar: found.avatar,
      level: found.level || 1,
      country: found.country,
      equippedFrameId: found.equippedFrameId ?? null,
    };
  }, [cleanTargetId, registeredUsers]);

  useEffect(() => {
    setLookupError(null);
    if (!cleanTargetId || isNaN(Number(cleanTargetId)) || Number(cleanTargetId) <= 0) {
      setRemoteLookupUser(null);
      return;
    }
    if (localMatchedTarget) {
      setRemoteLookupUser(localMatchedTarget);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/agency/lookup?userId=${encodeURIComponent(cleanTargetId)}`,
          {
            headers: getAuthHeaders(),
            cache: 'no-store',
          }
        );
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (res.ok && data?.user) {
          setRemoteLookupUser(data.user);
          setLookupError(null);
        } else {
          setRemoteLookupUser(null);
          setLookupError(data?.error || 'لم يتم العثور على عضو بهذا الآيدي');
        }
      } catch {
        if (!cancelled) {
          setRemoteLookupUser(null);
        }
      }
    }, 260);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [cleanTargetId, localMatchedTarget, user.id]);

  const parsedAmount = Math.floor(Number(amountInput) || 0);
  const remainingAfter = liveAgencyBalance - parsedAmount;
  const canSubmit =
    !isSubmitting &&
    Boolean(user.isRechargeAgent) &&
    Number.isInteger(Number(cleanTargetId)) &&
    Number(cleanTargetId) > 0 &&
    parsedAmount > 0 &&
    parsedAmount <= liveAgencyBalance;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    setIsSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/agency/recharge', {
        method: 'POST',
        headers: getAuthHeaders({
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify({
          actorUserId: user.id,
          targetUserId: Number(cleanTargetId),
          amount: parsedAmount,
          note: noteInput.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'err', text: data?.error || 'تعذر إتمام عملية الشحن' });
        return;
      }

      if (data?.agentUser) {
        onUserUpdated(data.agentUser);
        setLiveAgencyBalance(
          Math.max(0, Math.floor(Number(data.agentUser.rechargeAgencyBalance) || 0))
        );
        if (Array.isArray(data.agentUser.rechargeAgencyLogs)) {
          setLiveLogs(data.agentUser.rechargeAgencyLogs);
        }
      }
      if (Array.isArray(data?.registeredUsers)) {
        onRegisteredUsersUpdated?.(data.registeredUsers);
      }

      const recipientLabel = data?.targetUser?.name
        ? `${data.targetUser.name} (#${data.targetUser.id})`
        : `#${cleanTargetId}`;
      const okMsg = `تم شحن ${parsedAmount.toLocaleString('en-US')} كوينز لحساب ${recipientLabel} بنجاح`;
      setFeedback({ type: 'ok', text: okMsg });
      dispatchAppToast(okMsg, 'success');
      setAmountInput('');
      setNoteInput('');
    } catch {
      setFeedback({ type: 'err', text: 'تعذر الاتصال بالخادم، يرجى المحاولة مجدداً' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[140] bg-[#F7F6FB] flex flex-col overflow-hidden select-none"
      dir={dir}
    >
      {/* Top Header */}
      <header className="shrink-0 bg-white border-b border-[#E5E0F3] px-4 py-3 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onClose}
          className="w-10 h-10 rounded-full bg-[#F7F6FB] hover:bg-[#EDE9FE] text-[#1B1333] flex items-center justify-center cursor-pointer transition-colors"
          aria-label="رجوع"
        >
          <ChevronRight size={22} className="rtl-flip" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <Store size={19} className="text-[#D97706] shrink-0" />
          <h1 className="text-[16px] font-black text-[#1B1333] truncate">وكالة الشحن المعتمدة</h1>
        </div>

        <button
          type="button"
          onClick={fetchAgencySelfState}
          disabled={isRefreshing}
          className="w-10 h-10 rounded-full bg-[#F7F6FB] hover:bg-[#EDE9FE] text-[#6D28D9] flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50"
          aria-label="تحديث الرصيد"
        >
          <RefreshCw size={18} className={isRefreshing ? 'animate-spin' : ''} />
        </button>
      </header>

      {/* Main Scrollable Content */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 pb-20 space-y-4">
        <div className="max-w-xl mx-auto space-y-4">
          {/* Agency Balance Card */}
          <div
            className="rounded-[22px] p-5 text-white shadow-[0_10px_28px_rgba(91,33,182,0.22)] border border-[#FDE68A]/35 relative overflow-hidden"
            style={{
              background: 'linear-gradient(135deg, #4C1D95 0%, #6D28D9 52%, #B45309 100%)',
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[#FEF3C7]">رصيد وكالة الشحن المتاح</div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-[30px] leading-none font-black tabular-nums tracking-tight">
                    {liveAgencyBalance.toLocaleString('en-US')}
                  </span>
                  <CoinEmblem3D className="w-7 h-7 shrink-0" />
                </div>
                <div className="mt-2.5 text-[11px] font-semibold text-white/80 tabular-nums">
                  محفظتك الشخصية: {getUnifiedBalance(user).toLocaleString('en-US')} كوينز · معرّف الوكيل #{user.id}
                </div>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                <Store size={22} className="text-[#FDE047]" />
              </div>
            </div>
          </div>

          {!user.isRechargeAgent && (
            <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] rounded-2xl p-4 text-xs font-bold flex items-center gap-2">
              <AlertCircle size={17} className="shrink-0" />
              <span>تم إيقاف وكالة الشحن لهذا الحساب حالياً من قبل المالك.</span>
            </div>
          )}

          {feedback && (
            <div
              className={`rounded-2xl p-3.5 text-xs font-bold flex items-center gap-2 border ${
                feedback.type === 'ok'
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]'
              }`}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle2 size={17} className="shrink-0" />
              ) : (
                <AlertCircle size={17} className="shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Direct ID Recharge Form */}
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-[24px] p-4 sm:p-5 border border-[#E5E0F3] shadow-[0_2px_16px_rgba(27,19,51,0.04)] space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#EFEAF9] pb-3">
              <div>
                <h2 className="text-[15px] font-black text-[#1B1333]">شحن كوينز عبر الآيدي</h2>
                <p className="text-xs text-[#6B5F8A] mt-0.5">
                  أدخل آيدي العضو وتحقق من اسمه وصورته قبل تأكيد الشحن
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-[#1B1333] block">
                آيدي العضو المستلم (User ID)
              </label>
              <div className="flex items-center gap-2 bg-[#F7F6FB] border border-[#DDD6FE] focus-within:border-[#7C3AED] rounded-xl px-3.5 py-2.5">
                <Search size={16} className="text-[#7C3AED] shrink-0" />
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={targetUserId}
                  onChange={(e) => setTargetUserId(e.target.value.replace(/[^\d]/g, ''))}
                  placeholder="مثال: 52464"
                  className="bg-transparent w-full text-sm font-black text-[#1B1333] outline-none text-start tabular-nums"
                />
              </div>

              {/* Recipient Preview Card */}
              {remoteLookupUser && (
                <div className="mt-2 p-3 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarWithFrame
                      src={remoteLookupUser.avatar}
                      name={remoteLookupUser.name}
                      frameId={remoteLookupUser.equippedFrameId}
                      size={40}
                      animated={false}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-black text-[#1B1333] truncate" data-no-translate="true">
                        {remoteLookupUser.name}
                      </div>
                      <div className="text-[11px] font-bold text-[#6D28D9] tabular-nums">
                        ID: {remoteLookupUser.id} · LV.{remoteLookupUser.level}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 text-[#059669] text-xs font-extrabold shrink-0">
                    <UserCheck size={15} />
                    <span>حساب مؤكد</span>
                  </div>
                </div>
              )}

              {lookupError && cleanTargetId && (
                <div className="mt-1.5 text-xs font-bold text-[#DC2626] flex items-center gap-1.5">
                  <AlertCircle size={14} />
                  <span>{lookupError}</span>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-xs font-extrabold text-[#1B1333] flex items-center gap-1.5">
                <span>كمية الكوينز المطلوب شحنها</span>
                <CoinEmblem3D className="w-4 h-4 shrink-0" />
              </label>
              <input
                type="number"
                required
                min={1}
                max={liveAgencyBalance > 0 ? liveAgencyBalance : undefined}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="أدخل عدد الكوينز..."
                className="w-full bg-[#F7F6FB] border border-[#DDD6FE] focus:border-[#7C3AED] rounded-xl px-3.5 py-2.5 text-sm font-black text-start outline-none text-[#1B1333] tabular-nums"
              />

              <div className="grid grid-cols-4 gap-2">
                {PRESET_AMOUNTS.map((qty) => (
                  <button
                    key={qty}
                    type="button"
                    disabled={qty > liveAgencyBalance}
                    onClick={() => setAmountInput(String(qty))}
                    className="min-h-[38px] py-1.5 px-1 rounded-xl border border-[#E5E0F3] hover:border-[#7C3AED] bg-[#F7F6FB] hover:bg-[#F5F3FF] text-[#4C1D95] text-xs font-extrabold tabular-nums cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    {qty >= 1000000 ? `${qty / 1000000}M` : `${qty / 1000}K`}
                  </button>
                ))}
              </div>

              {parsedAmount > 0 && (
                <div className="flex items-center justify-between text-xs font-bold pt-1 px-1">
                  <span className="text-[#6B5F8A]">رصيد الوكالة المتبقي بعد الشحن:</span>
                  <span
                    className={`tabular-nums font-black ${
                      remainingAfter >= 0 ? 'text-[#059669]' : 'text-[#DC2626]'
                    }`}
                  >
                    {remainingAfter >= 0
                      ? `${remainingAfter.toLocaleString('en-US')} كوينز`
                      : 'الرصيد غير كافٍ'}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1B1333] block">ملاحظة العملية (اختياري)</label>
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="مثال: تحويل كوينز فوري"
                maxLength={100}
                className="w-full bg-[#F7F6FB] border border-[#E5E0F3] focus:border-[#7C3AED] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-start outline-none text-[#1B1333]"
              />
            </div>

            <button
              type="submit"
              disabled={!canSubmit}
              className="w-full min-h-[48px] bg-gradient-to-r from-[#7C3AED] to-[#5B21B6] hover:from-[#6D28D9] hover:to-[#4C1D95] text-white font-black py-3 rounded-xl text-sm shadow-[0_6px_18px_rgba(124,58,237,0.28)] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send size={16} />
              <span>{isSubmitting ? 'جاري تنفيذ الشحن...' : 'تأكيد شحن الكوينز للآيدي'}</span>
            </button>
          </form>

          {/* Agency History */}
          <section className="bg-white rounded-[24px] p-4 sm:p-5 border border-[#E5E0F3] shadow-[0_2px_16px_rgba(27,19,51,0.04)] space-y-3">
            <div className="flex items-center gap-2 border-b border-[#EFEAF9] pb-2.5">
              <History size={17} className="text-[#7C3AED]" />
              <h3 className="text-sm font-black text-[#1B1333]">سجل عمليات الوكالة</h3>
            </div>

            {liveLogs.length === 0 ? (
              <div className="py-6 text-center text-xs font-semibold text-[#7C7199]">
                لا توجد عمليات مسجلة في وكالتك حتى الآن.
              </div>
            ) : (
              <div className="divide-y divide-[#F2EEF9]">
                {liveLogs.slice(0, 25).map((log) => (
                  <div key={log.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-extrabold text-[#1B1333] truncate">
                        {log.type === 'agent_transfer'
                          ? `شحن إلى ${log.targetUserName || 'عضو'} (#${log.targetUserId})`
                          : log.type === 'owner_deduct'
                          ? 'خصم رصيد من المالك'
                          : log.type === 'owner_set'
                          ? 'تعديل رصيد من المالك'
                          : 'إنزال رصيد من المالك'}
                      </div>
                      <div className="text-[11px] text-[#7C7199] mt-0.5">
                        {new Date(log.timestamp).toLocaleString(lang)}
                        {log.note ? ` · ${log.note}` : ''}
                      </div>
                    </div>

                    <div className="text-end shrink-0 tabular-nums">
                      <div
                        className={`font-black ${
                          log.type === 'owner_topup'
                            ? 'text-[#059669]'
                            : log.type === 'agent_transfer' || log.type === 'owner_deduct'
                            ? 'text-[#DC2626]'
                            : 'text-[#6D28D9]'
                        }`}
                      >
                        {log.type === 'owner_topup'
                          ? '+'
                          : log.type === 'agent_transfer' || log.type === 'owner_deduct'
                          ? '-'
                          : ''}
                        {Number(log.amount || 0).toLocaleString('en-US')}
                      </div>
                      <div className="text-[11px] text-[#7C7199]">
                        المتبقي: {Number(log.balanceAfter || 0).toLocaleString('en-US')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default RechargeAgencyModal;
