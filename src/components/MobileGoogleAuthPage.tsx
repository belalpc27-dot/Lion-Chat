import React, { useEffect, useState } from 'react';
import { signInWithGoogleAndGetTokens } from '../firebase.ts';

export const MobileGoogleAuthPage: React.FC = () => {
  const [stateParam] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('state') || '';
    } catch {
      return '';
    }
  });
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [deepLink, setDeepLink] = useState('');

  useEffect(() => {
    if (!stateParam) {
      setStatus('error');
      setErrorMsg('رابط تسجيل الدخول غير صالح أو منتهي الصلاحية، يرجى المحاولة من داخل التطبيق.');
    }
  }, [stateParam]);

  const handleStartGoogle = async () => {
    if (!stateParam || status === 'loading') return;
    setStatus('loading');
    setErrorMsg('');
    try {
      const tokens = await signInWithGoogleAndGetTokens();
      const res = await fetch('/api/auth/mobile-google/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          state: stateParam,
          firebaseIdToken: tokens.idToken,
          googleIdToken: tokens.googleIdToken,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.deepLink) {
        throw new Error(data?.error || 'تعذر إتمام ربط الحساب مع التطبيق.');
      }
      setDeepLink(String(data.deepLink));
      setStatus('success');
      window.location.href = String(data.deepLink);
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg('تم إلغاء نافذة تسجيل الدخول، يمكنك المحاولة مجدداً.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg('المتصفح حظر النافذة المنبثقة، يرجى الضغط على الزر مرة أخرى أو السماح بالنوافذ.');
      } else {
        setErrorMsg(err?.message || 'تعذر تسجيل الدخول بحساب جوجل، يرجى المحاولة مرة أخرى.');
      }
      setStatus('error');
    }
  };

  return (
    <div
      dir="rtl"
      className="min-h-[100dvh] w-full bg-[#0D0A18] text-white flex items-center justify-center p-4 font-sans select-none"
      style={{
        background:
          'radial-gradient(circle at 50% 18%, #2E1065 0%, #140D26 60%, #0D0A18 100%)',
      }}
    >
      <div className="w-full max-w-[360px] rounded-[24px] bg-[#16102A]/95 border border-[#8B5CF6]/40 px-5 py-6 text-center shadow-[0_16px_40px_rgba(0,0,0,0.65)] flex flex-col items-center gap-4">
        <div className="w-12 h-1 rounded-full bg-white/20 -mt-2 mb-0.5" aria-hidden="true" />
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#7C3AED] to-[#4C1D95] border border-[#FBBF24]/55 flex items-center justify-center text-2xl shadow-lg">
          👑
        </div>

        <div className="space-y-1">
          <h1 className="text-lg font-black text-[#FDE68A]">Lion Chat</h1>
          <p className="text-xs text-[#DDD6FE] leading-relaxed">
            {status === 'success'
              ? 'تم تسجيل الدخول بنجاح، جاري العودة...'
              : 'اختر حساب جوجل لإكمال الدخول فوراً'}
          </p>
        </div>

        {status === 'success' ? (
          <div className="w-full flex flex-col items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 flex items-center justify-center text-xl font-black">
              ✓
            </div>
            {deepLink && (
              <a
                href={deepLink}
                className="w-full h-11 rounded-full bg-gradient-to-l from-[#7C3AED] to-[#5B21B6] text-white font-bold text-sm flex items-center justify-center shadow-lg"
              >
                العودة إلى Lion Chat
              </a>
            )}
          </div>
        ) : (
          <button
            type="button"
            disabled={status === 'loading' || !stateParam}
            onClick={handleStartGoogle}
            className="w-full h-12 rounded-full bg-white text-[#1B1333] font-bold text-sm shadow-lg flex items-center justify-center gap-2.5 disabled:opacity-70 active:scale-[0.98] transition-transform cursor-pointer"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29A7.18 7.18 0 0 1 4.9 12c0-.8.14-1.57.37-2.29V6.62H1.29A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            {status === 'loading' ? (
              <span>جاري التحقق من حساب جوجل...</span>
            ) : (
              <span>المتابعة بحساب جوجل</span>
            )}
          </button>
        )}

        {errorMsg && (
          <p className="w-full rounded-xl bg-rose-500/15 border border-rose-400/35 px-3 py-2 text-xs text-rose-200 font-bold leading-relaxed">
            {errorMsg}
          </p>
        )}
      </div>
    </div>
  );
};
