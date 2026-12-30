import React, { useState, useEffect, FormEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  X,
  ShieldCheck,
  FileText,
  Loader2,
  Check,
  CheckCircle2,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { useAppI18n } from '../utils/i18n.tsx';
import portraitOne from '../assets/images/login_portrait_one_1797544801564.jpg';
import portraitTwo from '../assets/images/login_portrait_two_1797544802022.jpg';
import portraitThree from '../assets/images/login_portrait_three_1797544802439.jpg';
import portraitFour from '../assets/images/login_portrait_four_1797544803019.jpg';
import portraitFive from '../assets/images/login_portrait_five_1797544803067.jpg';
import portraitSix from '../assets/images/login_portrait_six_1797544803127.jpg';

interface LoginScreenProps {
  authMode: 'login' | 'signup';
  setAuthMode: (mode: 'login' | 'signup') => void;
  loginMethod: 'otp' | 'password';
  setLoginMethod: (method: 'otp' | 'password') => void;
  authEmail: string;
  setAuthEmail: (val: string) => void;
  authPassword: string;
  setAuthPassword: (val: string) => void;
  emailOtpCode: string;
  setEmailOtpCode: (val: string) => void;
  otpSentEmail: string;
  otpSentPurpose: 'login' | 'signup' | null;
  otpCooldown: number;
  isSendingOtp: boolean;
  isSubmittingAuth: boolean;
  emailOtpSuccessMessage: string;
  onSendOtp: () => void;
  authError: string;
  setAuthError: (val: string) => void;
  showPassword: boolean;
  setShowPassword: (val: boolean) => void;
  onSubmitAuth: (e: FormEvent) => void;
  onGoogleLogin: () => void;
  isGoogleLoading?: boolean;
}

/** Authentic Google G Icon */
const GoogleMultiColorIcon: React.FC = () => (
  <span className="w-7 h-7 rounded-full bg-white flex items-center justify-center shrink-0">
    <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  </span>
);

/** Official Lion Chat App Logo Centerpiece */
const LionChatCenterHeroLogo: React.FC = () => (
  <div className="relative flex flex-col items-center justify-center select-none pointer-events-none">
    {/* Warm violet-amber radial halo behind the official app icon */}
    <div
      aria-hidden="true"
      className="absolute -inset-6 rounded-full blur-2xl opacity-80"
      style={{
        background:
          'radial-gradient(circle, rgba(168, 85, 247, 0.5) 0%, rgba(245, 158, 11, 0.3) 48%, transparent 74%)',
      }}
    />

    <img
      src="/assets/aistudio/image_4857f54f.png"
      alt="Lion Chat"
      referrerPolicy="no-referrer"
      className="relative z-10 w-[142px] h-[142px] min-[380px]:w-[156px] min-[380px]:h-[156px] rounded-[34px] object-cover border-[2.5px] border-[#FDE68A]/75 shadow-[0_14px_42px_rgba(124,58,237,0.58),0_10px_28px_rgba(0,0,0,0.85)]"
    />
  </div>
);

interface DiamondTileConfig {
  id: string;
  row: number;
  colOffset: number; // Relative to center column (0 = center)
  src?: string;
  alt?: string;
  isLogoCenter?: boolean;
}

const DIAMOND_TILES: DiamondTileConfig[] = [
  // Row 0 (Top edge row)
  { id: 'r0-l1', row: 0, colOffset: -1, src: portraitOne, alt: 'عضو يستمع للدردشة الصوتية' },
  { id: 'r0-c0', row: 0, colOffset: 0, src: portraitTwo, alt: 'عضوة مبتسمة في Lion Chat' },
  { id: 'r0-r1', row: 0, colOffset: 1, src: portraitThree, alt: 'عضوة ترتدي سماعات' },

  // Row 1 (Upper-mid staggered row)
  { id: 'r1-l1', row: 1, colOffset: -0.5, src: portraitThree, alt: 'عضوة تستمتع بالبث الصوتي' },
  { id: 'r1-r1', row: 1, colOffset: 0.5, src: portraitFour, alt: 'عضو يبتسم في Lion Chat' },

  // Row 2 (Center row with Lion Chat Emblem Diamond in middle!)
  { id: 'r2-l1', row: 2, colOffset: -1, src: portraitSix, alt: 'عضوة في غرفة Lion Chat' },
  { id: 'r2-c0', row: 2, colOffset: 0, isLogoCenter: true },
  { id: 'r2-r1', row: 2, colOffset: 1, src: portraitFive, alt: 'عضو يرتدي نظارة وسماعات' },

  // Row 3 (Lower-mid staggered row)
  { id: 'r3-l1', row: 3, colOffset: -0.5, src: portraitFive, alt: 'عضو في الغرف الصوتية' },
  { id: 'r3-r1', row: 3, colOffset: 0.5, src: portraitTwo, alt: 'عضوة في الغرف الصوتية' },

  // Row 4 (Bottom fade row behind action pills)
  { id: 'r4-l1', row: 4, colOffset: -1, src: portraitFour, alt: 'عضو سعيد في Lion Chat' },
  { id: 'r4-c0', row: 4, colOffset: 0, src: portraitSix, alt: 'عضوة مبتسمة في Lion Chat' },
  { id: 'r4-r1', row: 4, colOffset: 1, src: portraitOne, alt: 'عضو في Lion Chat' },
];

export const LoginScreen: React.FC<LoginScreenProps> = ({
  authMode,
  setAuthMode,
  loginMethod,
  setLoginMethod,
  authEmail,
  setAuthEmail,
  authPassword,
  setAuthPassword,
  emailOtpCode,
  setEmailOtpCode,
  otpSentEmail,
  otpSentPurpose,
  otpCooldown,
  isSendingOtp,
  isSubmittingAuth,
  emailOtpSuccessMessage,
  onSendOtp,
  authError,
  setAuthError,
  showPassword,
  setShowPassword,
  onSubmitAuth,
  onGoogleLogin,
  isGoogleLoading = false,
}) => {
  const { dir } = useAppI18n();
  const [legalModal, setLegalModal] = useState<'terms' | 'privacy' | null>(null);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [agreedToPrivacy, setAgreedToPrivacy] = useState(true);
  const [privacyNotice, setPrivacyNotice] = useState(false);

  const needsOtpFlow = authMode === 'signup' || loginMethod === 'otp';
  const currentPurpose: 'login' | 'signup' = authMode === 'signup' ? 'signup' : 'login';
  const isCodeSentForCurrentEmail =
    Boolean(otpSentEmail) &&
    otpSentPurpose === currentPurpose &&
    authEmail.trim().toLowerCase() === otpSentEmail;

  // If server returns an auth error, ensure the account sheet is visible so the user sees the error clearly
  useEffect(() => {
    if (authError) {
      setShowAccountModal(true);
    }
  }, [authError]);

  const requirePrivacyAgreement = (onConfirmed: () => void) => {
    if (!agreedToPrivacy) {
      setPrivacyNotice(true);
      return;
    }
    setPrivacyNotice(false);
    onConfirmed();
  };

  return (
    <div
      className="w-full h-full h-[100dvh] max-h-[100dvh] md:h-screen md:max-h-none bg-[#0D0A18] md:bg-[#080611] text-white font-sans flex items-center justify-center relative overflow-hidden select-none"
      dir={dir}
    >
      {/* Mobile Phone App Container matching the rest of the app */}
      <div className="w-full h-full h-[100dvh] max-h-[100dvh] md:w-[390px] md:h-[min(92vh,844px)] md:my-auto md:max-h-[844px] md:rounded-[36px] md:border md:border-[#8B5CF6]/25 bg-[#0D0A18] md:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.95)] relative overflow-hidden flex flex-col justify-end z-10 app-container">
        {/* FULL-BLEED PROPORTIONAL DIAMOND PORTRAIT LATTICE STAGE */}
        <div
          aria-hidden="true"
          className="absolute inset-0 overflow-hidden pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 34%, #2E1065 0%, #160E2B 62%, #0D0A18 100%)',
          }}
        >
          {/* Square coordinate box ensures 1:1 diamond math scales cleanly on every mobile width */}
          <div className="relative w-full aspect-square overflow-visible">
            {DIAMOND_TILES.map((tile) => {
              const leftPct = 50 + tile.colOffset * 53;
              const topPct = 13 + tile.row * 26.5;

              if (tile.isLogoCenter) {
                return (
                  <div
                    key={tile.id}
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      width: '37%',
                      height: '37%',
                      transform: 'translate(-50%, -50%) rotate(45deg)',
                      background:
                        'radial-gradient(circle at 45% 45%, #5B21B6 0%, #24103B 68%, #0D0A18 100%)',
                    }}
                    className="absolute rounded-[24%] border-[3px] border-[#A78BFA]/60 shadow-[0_0_45px_rgba(139,92,246,0.48),inset_0_0_24px_rgba(251,191,36,0.2)]"
                  />
                );
              }

              return (
                <div
                  key={tile.id}
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    width: '35.5%',
                    height: '35.5%',
                    transform: 'translate(-50%, -50%) rotate(45deg)',
                  }}
                  className="absolute overflow-hidden rounded-[22%] border-[3px] border-[#0D0A18] bg-gradient-to-br from-[#3B1B74] to-[#140F26] shadow-[0_10px_28px_rgba(7,4,16,0.85)]"
                >
                  {tile.src && (
                    <img
                      src={tile.src}
                      alt={tile.alt || 'Lion Chat'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center"
                      style={{
                        transform: 'rotate(-45deg) scale(1.42)',
                      }}
                    />
                  )}
                </div>
              );
            })}

            {/* Centered Official Lion Chat Logo locked directly over Center Diamond */}
            <div
              style={{ left: '50%', top: `${13 + 2 * 26.5}%` }}
              className="absolute z-10 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            >
              <LionChatCenterHeroLogo />
            </div>
          </div>

          {/* Bottom Royal Midnight Purple Scrim Gradient so pills & privacy copy stay crisp */}
          <div
            className="absolute inset-x-0 bottom-0 h-[56%]"
            style={{
              background:
                'linear-gradient(to top, #0D0A18 0%, #0D0A18 34%, rgba(13, 10, 24, 0.92) 58%, rgba(13, 10, 24, 0.35) 82%, transparent 100%)',
            }}
          />
        </div>

        {/* BOTTOM ACTION PILLS & CONSENT ZONE (MOBILE THUMB ERGONOMICS) */}
        <div
          style={{ paddingBottom: 'calc(1.5rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
          className="relative z-20 w-full max-w-[336px] mx-auto px-4 pt-3 flex flex-col items-center gap-3"
        >
          {/* Primary White Pill 1: Email / Phone / Account Login */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.98 }}
            onClick={() =>
              requirePrivacyAgreement(() => {
                setAuthError('');
                setShowAccountModal(true);
              })
            }
            className="w-full h-[50px] rounded-full bg-white hover:bg-[#F5F3FF] text-[#1B1333] font-bold text-[14.5px] shadow-[0_8px_24px_rgba(7,4,16,0.55)] flex items-center justify-center gap-3 px-5 transition-colors cursor-pointer"
          >
            <span className="w-7 h-7 rounded-md bg-gradient-to-br from-[#7C3AED] to-[#5B21B6] text-[#FDE68A] flex items-center justify-center shrink-0 shadow-xs">
              <Mail size={16} strokeWidth={2.5} />
            </span>
            <span className="whitespace-nowrap">تسجيل الدخول بالبريد الإلكتروني</span>
          </motion.button>

          {/* Primary White Pill 2: Google Login */}
          <motion.button
            type="button"
            disabled={isGoogleLoading}
            whileHover={{ scale: isGoogleLoading ? 1 : 1.015 }}
            whileTap={{ scale: isGoogleLoading ? 1 : 0.98 }}
            onClick={() => requirePrivacyAgreement(onGoogleLogin)}
            className="w-full h-[50px] rounded-full bg-white hover:bg-[#F5F3FF] disabled:opacity-80 text-[#1B1333] font-bold text-[14.5px] shadow-[0_8px_24px_rgba(7,4,16,0.55)] flex items-center justify-center gap-3 px-5 transition-colors cursor-pointer"
          >
          {isGoogleLoading ? (
            <>
              <Loader2 size={20} className="animate-spin text-[#6D28D9]" />
              <span className="whitespace-nowrap">جاري الاتصال بجوجل...</span>
            </>
          ) : (
            <>
              <GoogleMultiColorIcon />
              <span className="whitespace-nowrap">تسجيل الدخول بجوجل</span>
            </>
          )}
        </motion.button>

        {/* Privacy Policy & Terms Consent Row */}
        <div className="flex flex-col items-center gap-1 mt-1">
          <div className="flex items-center justify-center gap-2 text-xs font-medium text-[#DDD6FE]">
            <button
              type="button"
              role="checkbox"
              aria-checked={agreedToPrivacy}
              aria-label="الموافقة على سياسة الخصوصية"
              onClick={() => {
                setAgreedToPrivacy((prev) => !prev);
                setPrivacyNotice(false);
              }}
              className="min-w-[44px] min-h-[44px] -my-2.5 -me-2.5 flex items-center justify-center cursor-pointer"
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                  agreedToPrivacy
                    ? 'bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#140F26] shadow-[0_0_12px_rgba(245,158,11,0.45)]'
                    : 'border-2 border-[#A78BFA] bg-transparent'
                }`}
              >
                {agreedToPrivacy && <Check size={12} strokeWidth={3.2} />}
              </span>
            </button>
            <p className="leading-snug text-center">
              بالمتابعة، أنت توافق على{' '}
              <button
                type="button"
                onClick={() => setLegalModal('privacy')}
                className="text-[#FDE68A] hover:text-white font-bold cursor-pointer underline-offset-2 hover:underline"
              >
                سياسة الخصوصية
              </button>
              <span className="mx-1 text-[#A78BFA]/60">·</span>
              <button
                type="button"
                onClick={() => setLegalModal('terms')}
                className="text-[#C4B5FD] hover:text-white font-semibold cursor-pointer underline-offset-2 hover:underline"
              >
                الشروط
              </button>
            </p>
          </div>
          {privacyNotice && (
            <p className="text-[11px] font-bold text-[#FDE68A]">
              يرجى تفعيل الموافقة على سياسة الخصوصية للمتابعة
            </p>
          )}
        </div>

        {/* Bottom Circular Royal Purple Email / Account Trigger */}
        <motion.button
          type="button"
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.94 }}
          onClick={() =>
            requirePrivacyAgreement(() => {
              setAuthError('');
              setShowAccountModal(true);
            })
          }
          aria-label="تسجيل الدخول بالبريد الإلكتروني"
          title="تسجيل الدخول بالبريد الإلكتروني"
          className="mt-0.5 w-11 h-11 rounded-full bg-gradient-to-b from-[#8B5CF6] to-[#6D28D9] text-[#FDE68A] shadow-[0_6px_22px_rgba(124,58,237,0.52)] border border-[#F59E0B]/55 flex items-center justify-center cursor-pointer"
        >
          <Mail size={20} strokeWidth={2.3} />
        </motion.button>
      </div>

      {/* EMAIL / PHONE LOGIN & SIGNUP SHEET MODAL */}
      <AnimatePresence>
        {showAccountModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-[70] bg-black/78 flex items-end justify-center p-0"
            onClick={() => setShowAccountModal(false)}
          >
            <motion.div
              initial={{ y: 36, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 36, opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              style={{ paddingBottom: 'calc(1.75rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
              className="w-full bg-[#140F26] border-t border-[#8B5CF6]/35 rounded-t-[28px] px-5 pt-5 shadow-[0_24px_60px_rgba(0,0,0,0.85)] max-h-[88dvh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/assets/aistudio/image_4857f54f.png"
                    alt="Lion Chat"
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-xl object-cover border border-[#8B5CF6]/50 shadow"
                  />
                  <div>
                    <h2 className="text-base font-black text-[#FDE68A]">Lion Chat</h2>
                    <p className="text-[11px] font-bold text-[#DDD6FE]/80">
                      الدخول وإنشاء الحساب بالبريد الإلكتروني الحقيقي
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAccountModal(false)}
                  aria-label="إغلاق"
                  className="min-w-[44px] min-h-[44px] rounded-full bg-white/5 hover:bg-white/15 flex items-center justify-center text-[#DDD6FE]/80 hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Login / Sign Up Mode Switch */}
              <div className="flex gap-1.5 p-1 rounded-2xl border border-[#8B5CF6]/30 bg-black/45 mb-3">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError('');
                  }}
                  className={`flex-1 min-h-[44px] text-xs font-black rounded-xl transition-all cursor-pointer ${
                    authMode === 'login'
                      ? 'bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#D97706] text-[#1B1333] shadow'
                      : 'text-[#DDD6FE]/80 hover:text-white'
                  }`}
                >
                  تسجيل الدخول
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    setAuthError('');
                  }}
                  className={`flex-1 min-h-[44px] text-xs font-black rounded-xl transition-all cursor-pointer ${
                    authMode === 'signup'
                      ? 'bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#D97706] text-[#1B1333] shadow'
                      : 'text-[#DDD6FE]/80 hover:text-white'
                  }`}
                >
                  حساب جديد
                </button>
              </div>

              {/* Login Sub-mode Switch: Email OTP vs Password */}
              {authMode === 'login' && (
                <div className="flex gap-1.5 p-1 rounded-xl border border-[#8B5CF6]/20 bg-white/[0.03] mb-3">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMethod('otp');
                      setAuthError('');
                    }}
                    className={`flex-1 min-h-[36px] text-[11px] font-black rounded-lg transition-all cursor-pointer ${
                      loginMethod === 'otp'
                        ? 'bg-[#7C3AED] text-[#FDE68A] shadow-xs'
                        : 'text-[#C4B5FD]/80 hover:text-white'
                    }`}
                  >
                    الدخول بكود البريد
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMethod('password');
                      setAuthError('');
                    }}
                    className={`flex-1 min-h-[36px] text-[11px] font-black rounded-lg transition-all cursor-pointer ${
                      loginMethod === 'password'
                        ? 'bg-[#7C3AED] text-[#FDE68A] shadow-xs'
                        : 'text-[#C4B5FD]/80 hover:text-white'
                    }`}
                  >
                    الدخول بكلمة المرور
                  </button>
                </div>
              )}

              {authMode === 'signup' && (
                <p className="text-[11px] font-bold text-[#C4B5FD]/90 bg-[#7C3AED]/15 border border-[#8B5CF6]/30 rounded-xl px-3 py-2 mb-3 leading-relaxed">
                  يتطلب فتح حساب جديد بريداً إلكترونياً حقيقياً لاستلام رمز التحقق المكون من ٦ أرقام.
                </p>
              )}

              <form onSubmit={onSubmitAuth} className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-[#DDD6FE] font-bold ms-1 text-start">
                    البريد الإلكتروني الحقيقي
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 flex items-center">
                      <Mail className="absolute start-3.5 text-[#A78BFA] pointer-events-none" size={17} />
                      <input
                        type="email"
                        required
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        placeholder="name@gmail.com"
                        className="w-full h-11 bg-white/5 border border-[#8B5CF6]/25 focus:border-[#8B5CF6] rounded-2xl ps-11 pe-3 text-sm font-bold text-white placeholder:text-[#A78BFA]/45 outline-none transition-colors text-left"
                        dir="ltr"
                      />
                    </div>
                    {needsOtpFlow && (
                      <button
                        type="button"
                        onClick={onSendOtp}
                        disabled={isSendingOtp || otpCooldown > 0 || !authEmail.trim()}
                        className="h-11 px-3.5 rounded-2xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-55 disabled:cursor-not-allowed text-[#FDE68A] border border-[#A78BFA]/40 font-black text-xs whitespace-nowrap flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                      >
                        {isSendingOtp ? (
                          <>
                            <Loader2 size={14} className="animate-spin" />
                            <span>جاري الإرسال</span>
                          </>
                        ) : otpCooldown > 0 ? (
                          <span>إعادة ({otpCooldown}ث)</span>
                        ) : isCodeSentForCurrentEmail ? (
                          <span>إعادة إرسال</span>
                        ) : (
                          <span>إرسال الكود</span>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {needsOtpFlow && emailOtpSuccessMessage && (
                  <div className="flex items-start gap-2 text-emerald-200 bg-emerald-500/15 border border-emerald-400/35 px-3 py-2.5 rounded-2xl text-[11px] font-bold leading-relaxed">
                    <CheckCircle2 size={15} className="text-emerald-300 shrink-0 mt-0.5" />
                    <span>{emailOtpSuccessMessage}</span>
                  </div>
                )}

                {needsOtpFlow && (
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-[#DDD6FE] font-bold ms-1 text-start">
                      رمز التحقق المرسل إلى بريدك (٦ أرقام)
                    </label>
                    <div className="relative flex items-center">
                      <ShieldCheck className="absolute start-3.5 text-[#A78BFA] pointer-events-none" size={17} />
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        required
                        value={emailOtpCode}
                        onChange={(e) => setEmailOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        className="w-full h-11 bg-white/5 border border-[#8B5CF6]/25 focus:border-[#8B5CF6] rounded-2xl ps-11 pe-4 text-base font-black tracking-[0.45em] text-[#FDE68A] placeholder:text-[#A78BFA]/35 placeholder:tracking-[0.45em] outline-none transition-colors text-center"
                        dir="ltr"
                      />
                    </div>
                  </div>
                )}

                {(authMode === 'signup' || loginMethod === 'password') && (
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-[#DDD6FE] font-bold ms-1 text-start">
                      كلمة المرور
                    </label>
                    <div className="relative flex items-center">
                      <Lock className="absolute start-3.5 text-[#A78BFA] pointer-events-none" size={17} />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full h-11 bg-white/5 border border-[#8B5CF6]/25 focus:border-[#8B5CF6] rounded-2xl ps-11 pe-11 text-sm font-bold text-white placeholder:text-[#A78BFA]/45 outline-none transition-colors text-left"
                        dir="ltr"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute end-2 text-[#C4B5FD] hover:text-white transition-colors min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center cursor-pointer"
                        aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                      >
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </div>
                )}

                {authError && (
                  <div className="text-red-200 bg-red-500/20 border border-red-500/35 px-3.5 py-2.5 rounded-2xl text-xs font-bold text-center">
                    {authError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmittingAuth}
                  className="h-12 rounded-2xl bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#D97706] disabled:opacity-70 border border-[#FFFBEB]/75 text-[#1B1333] font-black text-sm shadow-lg active:scale-[0.98] transition-transform cursor-pointer mt-1 flex items-center justify-center gap-2"
                >
                  {isSubmittingAuth ? (
                    <>
                      <Loader2 size={17} className="animate-spin text-[#1B1333]" />
                      <span>جاري التحقق...</span>
                    </>
                  ) : authMode === 'signup' ? (
                    <span>تأكيد الرمز وإنشاء الحساب</span>
                  ) : loginMethod === 'otp' ? (
                    <span>تأكيد الرمز والدخول</span>
                  ) : (
                    <span>تأكيد الدخول</span>
                  )}
                </button>
              </form>

              <div className="mt-4 pt-3.5 border-t border-white/10 flex justify-center">
                <PWAInstallButton variant="compact" />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Terms & Privacy Modal */}
      <AnimatePresence>
        {legalModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[75] bg-black/80 flex items-center justify-center p-4"
            onClick={() => setLegalModal(null)}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-[#140F26] border border-[#8B5CF6]/35 rounded-[28px] p-6 shadow-2xl max-h-[80dvh] flex flex-col"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#7C3AED]/20 border border-[#8B5CF6]/35 flex items-center justify-center text-[#FDE68A]">
                    {legalModal === 'terms' ? <FileText size={18} /> : <ShieldCheck size={18} />}
                  </div>
                  <h3 className="text-base font-black text-white">
                    {legalModal === 'terms' ? 'شروط الخدمة — Lion Chat' : 'سياسة الخصوصية — Lion Chat'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setLegalModal(null)}
                  aria-label="إغلاق"
                  className="min-w-[44px] min-h-[44px] rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#DDD6FE]/80 hover:text-white cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="text-xs text-[#DDD6FE]/90 leading-7 space-y-3 overflow-y-auto pl-1">
                {legalModal === 'terms' ? (
                  <>
                    <p>
                      مرحباً بك في منصة <strong>Lion Chat</strong> للدردشة الصوتية والفعاليات. باستخدامك
                      للتطبيق، فإنك توافق على الالتزام بالآداب العامة واحترام جميع الأعضاء داخل الغرف.
                    </p>
                    <p>
                      • يُمنع منعاً باتاً نشر أي محتوى مسيء أو تحريضي أو انتحال شخصية المشرفين أو الملاك.
                    </p>
                    <p>
                      • العملات والهدايا الافتراضية مخصصة للاستخدام داخل غرف Lion Chat وألعابها الترفيهية
                      فقط.
                    </p>
                  </>
                ) : (
                  <>
                    <p>
                      نحن في <strong>Lion Chat</strong> نحترم خصوصيتك ونلتزم بحماية بيانات حسابك ومعلومات
                      تواصلك داخل المنصة.
                    </p>
                    <p>
                      • يتم استخدام البريد الإلكتروني الحقيقي ومعلومات الملف الشخصي حصرياً لتوثيق
                      عضويتك برمز التحقق ومزامنة رصيدك ومستواك عبر الأجهزة.
                    </p>
                    <p>
                      • لا تتم مشاركة بياناتك الخاصة مع أي أطراف خارجية غير مصرح لها.
                    </p>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="mt-5 w-full h-11 rounded-2xl bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#D97706] text-[#1B1333] font-black text-xs cursor-pointer"
              >
                فهمت وموافق
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </div>
  );
};
