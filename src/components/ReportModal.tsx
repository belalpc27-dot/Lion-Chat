import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ShieldAlert, X, CheckCircle2 } from 'lucide-react';
import { useAppI18n } from '../utils/i18n.tsx';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  reporterId: number;
  reporterName: string;
  targetType: 'user' | 'room' | 'message';
  targetId: number | string;
  targetName: string;
  onSubmitted?: (msg: string) => void;
}

const REPORT_REASONS = [
  'إساءة لفظية أو تنمّر',
  'محتوى غير لائق أو مخالف',
  'احتيال أو انتحال شخصية',
  'إزعاج متكرر أو سبام',
  'مخالفة شروط الغرف الصوتية',
];

export const ReportModal: React.FC<ReportModalProps> = ({
  isOpen,
  onClose,
  reporterId,
  reporterName,
  targetType,
  targetId,
  targetName,
  onSubmitted,
}) => {
  const { dir } = useAppI18n();
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reporterId,
          reporterName,
          targetType,
          targetId,
          targetName,
          reason,
          details,
        }),
      });
      if (res.ok) {
        setDone(true);
        onSubmitted?.('تم إرسال البلاغ للإدارة بنجاح 🛡️');
        window.setTimeout(() => {
          setDone(false);
          setDetails('');
          onClose();
        }, 1200);
      }
    } finally {
      setSubmitting(false);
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
          overlayClassName="fixed inset-0 z-[150] flex items-end sm:items-center justify-center p-0 sm:p-4 font-sans select-none"
          backdropClassName="fixed inset-0 bg-black/70"
          sheetStyle={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
          sheetClassName="relative z-10 w-full max-w-sm bg-white rounded-t-3xl sm:rounded-3xl px-5 pt-2 sm:!pb-5 border border-[#E5E0F3] text-start max-h-[88dvh] overflow-y-auto"
        >
            <div className="flex items-center justify-between pb-3 border-b border-[#EEEAF8]">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-200">
                  <ShieldAlert size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#1B1333]">
                    إبلاغ عن {targetType === 'room' ? 'غرفة' : targetType === 'message' ? 'رسالة' : 'مستخدم'}
                  </h3>
                  <p data-no-translate="true" className="text-[11px] font-bold text-[#6B5F86] truncate max-w-[200px]">{targetName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-[#F7F6FB] text-[#5B507A] flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {done ? (
              <div className="py-10 flex flex-col items-center justify-center text-center gap-2">
                <CheckCircle2 size={42} className="text-emerald-500" />
                <p className="text-sm font-black text-[#1B1333]">تم استلام بلاغك للمراجعة الفورية</p>
                <p className="text-xs font-medium text-[#6B5F86]">شكراً لحرصك على أمان المجتمع</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-3.5 space-y-3">
                <div className="space-y-1.5">
                  <span className="text-xs font-black text-[#1B1333] block">اختر سبب البلاغ:</span>
                  <div className="space-y-1.5">
                    {REPORT_REASONS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setReason(r)}
                        className={`w-full text-start px-3 py-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          reason === r
                            ? 'bg-[#F5F3FF] border-[#7C3AED] text-[#5B21B6]'
                            : 'bg-[#F7F6FB] border-[#E5E0F3] text-[#1B1333]'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-xs font-black text-[#1B1333] block mb-1">تفاصيل إضافية (اختياري)</span>
                  <textarea
                    rows={2}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="اكتب وصفاً مختصراً للمخالفة لمساعدة الإدارة..."
                    className="w-full rounded-xl bg-[#F7F6FB] border border-[#E5E0F3] focus:border-[#7C3AED] p-2.5 text-xs text-[#1B1333] outline-none resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-rose-600 to-rose-500 text-white font-black text-xs shadow-md active:scale-95 transition-transform cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'جاري إرسال البلاغ...' : 'تأكيد وإرسال البلاغ 🛡️'}
                </button>
              </form>
            )}
        </SwipeBottomSheet>
      )}
    </AnimatePresence>
  );
};
