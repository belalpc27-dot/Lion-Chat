import React, { useState } from 'react';
import { Download, Share, PlusSquare, X, Smartphone, WifiOff } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';
import { useAppI18n } from '../utils/i18n.tsx';

interface PWAInstallButtonProps {
  variant?: 'card' | 'compact';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'card' }) => {
  const { dir } = useAppI18n();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    if (variant === 'compact') {
      return (
        <button
          type="button"
          onClick={install}
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#5B21B6] px-4 py-2 text-xs font-black text-white border border-[#F59E0B]/40 shadow-sm hover:brightness-110 active:scale-95 transition cursor-pointer"
        >
          <Download size={14} />
          <span>تثبيت التطبيق</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={install}
        className="w-full flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#7C3AED] to-[#4C1D95] px-4 py-3.5 text-white border border-[#F59E0B]/40 shadow-[0_6px_18px_rgba(124,58,237,0.22)] hover:brightness-105 active:scale-[0.985] transition cursor-pointer"
        dir={dir}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <Smartphone size={20} className="text-[#FDE68A]" />
          </div>
          <div className="text-start">
            <div className="text-sm font-black leading-tight">تثبيت تطبيق Lion Chat</div>
            <div className="text-[11px] font-bold text-white/85 mt-0.5">
              تجربة أسرع وأكثر سلاسة على الشاشة الرئيسية
            </div>
          </div>
        </div>
        <span className="px-3 py-1.5 rounded-xl bg-[#F59E0B] text-white text-xs font-black shrink-0 flex items-center gap-1 shadow-xs">
          <Download size={13} />
          <span>تثبيت</span>
        </span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        {variant === 'compact' ? (
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className="inline-flex items-center gap-2 rounded-full border border-[#7C3AED]/35 bg-[#F5F3FF] px-3.5 py-1.5 text-xs font-black text-[#5B21B6] hover:bg-[#EDE9FE] active:scale-95 transition cursor-pointer"
          >
            <Download size={14} />
            <span>تثبيت على iPhone</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className="w-full flex items-center justify-between gap-3 rounded-2xl bg-white border border-[#E5E0F3] px-4 py-3.5 text-[#1B1333] shadow-xs hover:bg-[#F7F6FB] active:scale-[0.985] transition cursor-pointer"
            dir={dir}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F5F3FF] border border-[#DDD6FE] flex items-center justify-center shrink-0">
                <Smartphone size={20} className="text-[#7C3AED]" />
              </div>
              <div className="text-start">
                <div className="text-sm font-black leading-tight">تثبيت التطبيق على iPhone</div>
                <div className="text-[11px] font-bold text-[#5B507A] mt-0.5">
                  اضغط لمعرفة خطوات الإضافة للشاشة الرئيسية
                </div>
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-xl bg-[#F5F3FF] text-[#5B21B6] text-xs font-black shrink-0">
              الخطوات
            </span>
          </button>
        )}

        {showIOSGuide && (
          <div
            onClick={() => setShowIOSGuide(false)}
            className="fixed inset-0 z-[3600] flex items-center justify-center bg-black/75 p-4"
            dir={dir}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-white border border-[#E5E0F3] p-5 text-[#1B1333] shadow-2xl relative"
            >
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-8 h-8 rounded-full bg-[#F7F6FB] text-[#5B507A] flex items-center justify-center absolute top-4 end-4 cursor-pointer"
                aria-label="إغلاق"
              >
                <X size={16} />
              </button>
              <div className="flex items-center gap-2.5 mb-3">
                <div className="w-9 h-9 rounded-xl bg-[#F5F3FF] flex items-center justify-center text-[#7C3AED]">
                  <Smartphone size={18} />
                </div>
                <h3 className="text-base font-black text-[#1B1333]">التثبيت على iPhone / iPad</h3>
              </div>
              <div className="space-y-2.5 text-xs font-bold text-[#5B507A] leading-relaxed">
                <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#F7F6FB]">
                  <Share size={16} className="text-[#7C3AED] shrink-0" />
                  <span>1. اضغط على زر المشاركة (Share) في شريط متصفح Safari.</span>
                </div>
                <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#F7F6FB]">
                  <PlusSquare size={16} className="text-[#F59E0B] shrink-0" />
                  <span>2. مرّر للأسفل واختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen).</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-2xl bg-[#7C3AED] py-2.5 text-xs font-black text-white hover:brightness-110 active:scale-95 transition cursor-pointer"
              >
                فهمت
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const { dir } = useAppI18n();
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[3550] pointer-events-none flex items-center gap-2 rounded-full bg-[#D97706] border border-[#FDE68A]/60 px-3.5 py-1.5 text-[11px] font-black text-white shadow-lg"
      dir={dir}
    >
      <WifiOff size={13} className="shrink-0" />
      <span>أنت غير متصل بالإنترنت — يتم استخدام الوضع المؤقت</span>
    </div>
  );
};
