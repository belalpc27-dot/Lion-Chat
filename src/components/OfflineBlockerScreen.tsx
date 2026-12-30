import React, { useState } from 'react';
import { Crown, RefreshCw, WifiOff } from 'lucide-react';
import { useAppI18n } from '../utils/i18n.tsx';

interface OfflineBlockerScreenProps {
  isChecking: boolean;
  onRetry: () => Promise<boolean>;
}

export const OfflineBlockerScreen: React.FC<OfflineBlockerScreenProps> = ({
  isChecking,
  onRetry,
}) => {
  const { dir } = useAppI18n();
  const [retryFeedback, setRetryFeedback] = useState<string | null>(null);

  const handleRetryClick = async () => {
    if (isChecking) return;
    setRetryFeedback(null);
    const ok = await onRetry();
    if (!ok) {
      setRetryFeedback('لا يزال الجهاز غير متصل بالإنترنت. تأكد من تشغيل الشبكة وأعد المحاولة.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[5000] flex flex-col items-center justify-center p-5 text-white select-none overflow-hidden font-sans"
      style={{
        background: 'radial-gradient(circle at 50% 22%, #231446 0%, #110B22 52%, #080611 100%)',
      }}
      dir={dir}
      role="dialog"
      aria-modal="true"
      aria-labelledby="offline-gate-title"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Subtle decorative glow */}
      <div
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[380px] h-[380px] rounded-full opacity-45"
        style={{
          background: 'radial-gradient(circle, rgba(124,58,237,0.38) 0%, rgba(245,158,11,0.08) 45%, transparent 72%)',
        }}
      />

      <div className="relative w-full max-w-sm rounded-[32px] bg-[#140F26]/95 border border-[#8B5CF6]/45 p-7 text-center shadow-[0_24px_80px_rgba(0,0,0,0.82)]">
        {/* Top brand badge */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7C3AED]/20 border border-[#8B5CF6]/35 text-[11px] font-black text-[#FDE68A] mb-5">
          <Crown size={13} className="text-[#F59E0B]" />
          <span>Lion Chat</span>
        </div>

        {/* Offline icon emblem */}
        <div className="mx-auto mb-5 w-20 h-20 rounded-3xl bg-gradient-to-br from-[#F59E0B]/20 via-[#7C3AED]/25 to-[#EF4444]/20 border border-[#F59E0B]/40 flex items-center justify-center shadow-[0_0_32px_rgba(245,158,11,0.18)]">
          <WifiOff size={36} className="text-[#FBBF24]" strokeWidth={2.2} />
        </div>

        <h1
          id="offline-gate-title"
          className="text-xl font-black text-white tracking-tight mb-2.5"
        >
          لا يوجد اتصال بالإنترنت
        </h1>

        <p className="text-xs font-semibold text-[#DDD6FE]/90 leading-relaxed mb-6">
          يتطلب استخدام تطبيق <span className="text-[#FDE68A] font-black">Lion Chat</span> وجود اتصال نشط بالإنترنت. يرجى تشغيل الواي فاي أو بيانات الهاتف للمتابعة.
        </p>

        {retryFeedback && !isChecking && (
          <div className="mb-4 rounded-2xl bg-red-500/15 border border-red-400/35 px-3.5 py-2.5 text-[11px] font-bold text-red-200 leading-relaxed">
            {retryFeedback}
          </div>
        )}

        <button
          type="button"
          onClick={handleRetryClick}
          disabled={isChecking}
          className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-[#7C3AED] to-[#5B21B6] hover:brightness-110 active:scale-[0.98] disabled:opacity-75 disabled:cursor-wait border border-[#F59E0B]/45 text-white font-black text-sm shadow-[0_10px_28px_rgba(124,58,237,0.35)] transition flex items-center justify-center gap-2.5 cursor-pointer"
        >
          <RefreshCw size={17} className={isChecking ? 'animate-spin text-[#FDE68A]' : 'text-[#FDE68A]'} />
          <span>{isChecking ? 'جاري التحقق من الاتصال...' : 'إعادة المحاولة الآن'}</span>
        </button>

        <p className="mt-4 text-[10px] font-bold text-[#A78BFA]/75">
          سيفتح التطبيق تلقائياً فور عودة الاتصال بالإنترنت
        </p>
      </div>
    </div>
  );
};
