import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { CountryTextWithFlag } from './CountryFlagDisplay.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

export type AppToastTone = 'info' | 'success' | 'error';

interface ToastItem {
  id: string;
  text: string;
  tone: AppToastTone;
}

export function dispatchAppToast(text: string, tone: AppToastTone = 'info'): void {
  if (typeof window === 'undefined' || !text) return;
  window.dispatchEvent(new CustomEvent('app-toast', { detail: { text, tone } }));
}

export const AppToastContainer: React.FC = () => {
  const { dir } = useAppI18n();
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const onToast = (e: Event) => {
      const detail = (e as CustomEvent<{ text?: string; tone?: AppToastTone }>).detail;
      const text = (detail?.text || '').trim();
      if (!text) return;
      const tone: AppToastTone = detail?.tone || 'info';
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    };
    window.addEventListener('app-toast', onToast);
    return () => window.removeEventListener('app-toast', onToast);
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-4 inset-x-0 z-[3500] pointer-events-none flex flex-col items-center gap-2 px-4"
      dir={dir}
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((t) => {
          const isSuccess = t.tone === 'success';
          const isError = t.tone === 'error';
          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: -16, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.94 }}
              transition={{ duration: 0.2 }}
              className={`pointer-events-auto max-w-sm w-full px-3.5 py-2.5 rounded-2xl shadow-2xl border flex items-center gap-2.5 text-start ${
                isSuccess
                  ? 'bg-[#140F26]/[0.98] border-amber-400/60 text-amber-50'
                  : isError
                  ? 'bg-[#2A1014]/[0.98] border-red-400/50 text-red-100'
                  : 'bg-[#140F26]/[0.98] border-[#8B5CF6]/55 text-[#EDE9FE]'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                  isSuccess
                    ? 'bg-amber-400/20 text-amber-300'
                    : isError
                    ? 'bg-red-500/20 text-red-300'
                    : 'bg-[#7C3AED]/25 text-[#DDD6FE]'
                }`}
              >
                {isSuccess ? (
                  <CheckCircle2 size={16} />
                ) : isError ? (
                  <AlertTriangle size={16} />
                ) : (
                  <Info size={16} />
                )}
              </div>
              <span className="flex-1 text-xs font-bold leading-snug">
                <CountryTextWithFlag text={t.text} />
              </span>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
                className="p-1 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                aria-label="إغلاق"
              >
                <X size={13} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
