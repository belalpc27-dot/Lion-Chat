import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Copy, Check, Gift, Users, X, Sparkles } from 'lucide-react';
import { User } from '../types.ts';
import { useAppI18n } from '../utils/i18n.tsx';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';
import { getAuthHeaders } from '../utils/authToken.ts';

interface ReferralModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User;
  onUserUpdated: (nextUser: User) => void;
  onToast?: (msg: string, type?: 'info' | 'error' | 'success') => void;
}

export const ReferralModal: React.FC<ReferralModalProps> = ({
  isOpen,
  onClose,
  user,
  onUserUpdated,
  onToast,
}) => {
  const { dir } = useAppI18n();
  const [copied, setCopied] = useState(false);
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const myCode = user.referralCode || `LION-${user.id}`;
  const myCount = Math.max(0, Number(user.referralCount) || 0);
  const alreadyClaimed = Boolean(user.referredByUserId);

  const handleCopy = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(myCode).catch(() => {});
    }
    setCopied(true);
    onToast?.('تم نسخ كود الدعوة الخاص بك!', 'info');
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || !inviteCodeInput.trim()) return;
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/referral/claim', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ userId: user.id, code: inviteCodeInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ text: data?.error || 'تعذر تفعيل كود الدعوة', ok: false });
        return;
      }
      if (data?.user) onUserUpdated(data.user);
      setStatusMsg({
        text: `مبروك! حصلت على +${(data?.bonusCoins || 5000).toLocaleString()} كوينز هدية ترحيبية 🎉`,
        ok: true,
      });
      setInviteCodeInput('');
      onToast?.('تمت إضافة مكافأة الدعوة إلى رصيدك!', 'success');
    } catch {
      setStatusMsg({ text: 'تعذر الاتصال بالخادم', ok: false });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <SwipeBottomSheet
          isOpen={isOpen}
          onClose={onClose}
          dir={dir}
          overlayClassName="fixed inset-0 z-[140] flex items-end sm:items-center justify-center p-0 sm:p-4 font-sans select-none"
          backdropClassName="fixed inset-0 bg-black/70"
          sheetClassName="relative z-10 w-full max-w-sm bg-[#F7F6FB] rounded-t-3xl sm:rounded-3xl border border-[#E5E0F3] overflow-hidden text-start"
        >
            {/* Header Banner */}
            <div className="bg-gradient-to-br from-[#5B21B6] via-[#7C3AED] to-[#D97706] p-5 text-white relative">
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center absolute top-4 end-4 cursor-pointer"
              >
                <X size={16} />
              </button>
              <div className="flex items-center gap-2.5">
                <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/30 flex items-center justify-center shrink-0">
                  <Gift size={22} className="text-[#FDE047]" />
                </div>
                <div>
                  <h3 className="text-base font-black">دعوة الأصدقاء والمكافآت</h3>
                  <p className="text-[11px] font-semibold text-white/85">
                    اربح 10,000 كوينز عن كل صديق يستخدم كودك
                  </p>
                </div>
              </div>
            </div>

            <div
              style={{ paddingBottom: 'calc(1rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
              className="p-4 sm:!pb-4 space-y-4 max-h-[75dvh] overflow-y-auto"
            >
              {/* My Referral Code Card */}
              <div className="bg-white rounded-2xl border border-[#E5E0F3] p-4 space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#1B1333]">كود الدعوة الخاص بك</span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-black text-[#5B21B6] bg-[#F5F3FF] px-2.5 py-0.5 rounded-full tabular-nums">
                    <Users size={12} />
                    <span>{myCount} مدعو</span>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div
                    dir="ltr"
                    className="flex-1 h-11 rounded-xl bg-[#F7F6FB] border border-dashed border-[#8B5CF6] flex items-center justify-center font-mono font-black text-base text-[#5B21B6] tracking-wider"
                  >
                    {myCode}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="h-11 px-4 rounded-xl bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#D97706] text-white font-black text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition-transform cursor-pointer shrink-0"
                  >
                    {copied ? <Check size={15} /> : <Copy size={15} />}
                    <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 text-center">
                  <div className="rounded-xl bg-[#F7F6FB] p-2 border border-[#EEEAF8]">
                    <div className="text-xs font-black text-[#D97706] tabular-nums">+10,000 كوينز</div>
                    <div className="text-[10px] font-bold text-[#6B5F86]">لك عند دعوة صديق</div>
                  </div>
                  <div className="rounded-xl bg-[#F7F6FB] p-2 border border-[#EEEAF8]">
                    <div className="text-xs font-black text-[#7C3AED] tabular-nums">+5,000 كوينز</div>
                    <div className="text-[10px] font-bold text-[#6B5F86]">هدية ترحيب لصديقك</div>
                  </div>
                </div>
              </div>

              {/* Claim a Friend's Code */}
              <div className="bg-white rounded-2xl border border-[#E5E0F3] p-4 space-y-2.5 shadow-xs">
                <div className="flex items-center gap-1.5 text-xs font-black text-[#1B1333]">
                  <Sparkles size={14} className="text-[#D97706]" />
                  <span>هل لديك كود دعوة من صديق؟</span>
                </div>

                {alreadyClaimed ? (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5 text-xs font-bold text-emerald-700">
                    تم تفعيل كود الدعوة واستلام مكافأتك بنجاح ✓
                  </div>
                ) : (
                  <form onSubmit={handleClaim} className="flex items-center gap-2">
                    <input
                      type="text"
                      dir="ltr"
                      value={inviteCodeInput}
                      onChange={(e) => setInviteCodeInput(e.target.value)}
                      placeholder="LION-52464"
                      className="flex-1 h-11 rounded-xl bg-[#F7F6FB] border border-[#E5E0F3] focus:border-[#7C3AED] px-3 text-xs font-mono font-bold text-[#1B1333] outline-none uppercase"
                    />
                    <button
                      type="submit"
                      disabled={loading || !inviteCodeInput.trim()}
                      className="h-11 px-4 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white font-black text-xs cursor-pointer active:scale-95 transition-transform shrink-0"
                    >
                      {loading ? '...' : 'تفعيل'}
                    </button>
                  </form>
                )}

                {statusMsg && (
                  <p className={`text-[11px] font-bold ${statusMsg.ok ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {statusMsg.text}
                  </p>
                )}
              </div>
            </div>
        </SwipeBottomSheet>
      )}
    </AnimatePresence>
  );
};
