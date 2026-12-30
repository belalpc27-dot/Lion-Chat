import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GlobalLuckyBagBannerEvent } from '../types.ts';
import { LuckyBagArtwork } from './LuckyBagArtwork.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

interface GlobalLuckyBagBannerProps {
  banner: GlobalLuckyBagBannerEvent | null;
  serverClockOffsetMs?: number;
  currentRoomId?: string | number | null;
  hasRocketBannerAbove?: boolean;
  onJoinRoom: (banner: GlobalLuckyBagBannerEvent) => void;
  onDismiss: () => void;
}

const LUCKY_BAG_BANNER_DURATION_MS = 5000;
const LUCKY_BAG_BANNER_EXIT_MS = 650;

export const GlobalLuckyBagBanner: React.FC<GlobalLuckyBagBannerProps> = ({
  banner,
  serverClockOffsetMs = 0,
  currentRoomId,
  hasRocketBannerAbove = false,
  onJoinRoom,
  onDismiss,
}) => {
  const { dir } = useAppI18n();
  const [isVisible, setIsVisible] = useState<boolean>(false);
  const [isExiting, setIsExiting] = useState<boolean>(false);
  const [countdownSec, setCountdownSec] = useState<number>(5);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const serverClockOffsetRef = useRef<number>(serverClockOffsetMs);
  serverClockOffsetRef.current = serverClockOffsetMs;
  const activeBannerRef = useRef<GlobalLuckyBagBannerEvent | null>(banner);
  activeBannerRef.current = banner;
  const handledBannerIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const currentBanner = activeBannerRef.current;
    if (!currentBanner) {
      setIsVisible(false);
      setIsExiting(false);
      setCountdownSec(5);
      return;
    }

    const bannerId = currentBanner.id;
    if (handledBannerIdsRef.current.has(bannerId)) {
      setIsVisible(false);
      setIsExiting(false);
      onDismissRef.current();
      return;
    }

    const startLocalMs = Date.now();
    const serverNowAtStart = startLocalMs + serverClockOffsetRef.current;
    const msUntilBagExpires = Math.max(0, currentBanner.expiresAt - serverNowAtStart);
    const totalDurationMs = Math.min(LUCKY_BAG_BANNER_DURATION_MS, msUntilBagExpires);

    if (totalDurationMs <= 300) {
      handledBannerIdsRef.current.add(bannerId);
      setIsVisible(false);
      setIsExiting(false);
      setCountdownSec(1);
      onDismissRef.current();
      return;
    }

    const exitDelayMs = Math.max(300, totalDurationMs - LUCKY_BAG_BANNER_EXIT_MS);
    const finishAtMs = startLocalMs + totalDurationMs;

    setIsVisible(true);
    setIsExiting(false);
    setCountdownSec(Math.max(1, Math.min(5, Math.ceil(totalDurationMs / 1000))));
    let dismissed = false;

    const finish = () => {
      if (dismissed) return;
      dismissed = true;
      handledBannerIdsRef.current.add(bannerId);
      if (handledBannerIdsRef.current.size > 60) {
        const first = handledBannerIdsRef.current.values().next().value;
        if (first) handledBannerIdsRef.current.delete(first);
      }
      setIsExiting(true);
      setIsVisible(false);
      onDismissRef.current();
    };

    const exitTimeout = window.setTimeout(() => {
      if (!dismissed) {
        setIsExiting(true);
      }
    }, exitDelayMs);

    const finishTimeout = window.setTimeout(finish, totalDurationMs);

    const interval = window.setInterval(() => {
      const remainingMs = Math.max(0, finishAtMs - Date.now());
      if (remainingMs <= 0) {
        window.clearInterval(interval);
        finish();
        return;
      }
      const nextSec = Math.max(1, Math.min(5, Math.ceil(remainingMs / 1000)));
      setCountdownSec((prev) => (prev === nextSec ? prev : nextSec));
    }, 200);

    return () => {
      window.clearTimeout(exitTimeout);
      window.clearTimeout(finishTimeout);
      window.clearInterval(interval);
    };
  }, [banner?.id]);

  const isInTargetRoom =
    banner && currentRoomId !== undefined && currentRoomId !== null
      ? String(currentRoomId) === String(banner.roomId)
      : false;

  const formattedCoins = banner ? banner.totalCoins.toLocaleString('en-US') : '0';

  return (
    <AnimatePresence>
      {banner && isVisible && (
        <motion.div
          key={banner.id}
          initial={{ x: '-105vw', opacity: 0.4 }}
          animate={
            isExiting
              ? { x: '105vw', opacity: 0 }
              : { x: '0vw', opacity: 1 }
          }
          exit={{ x: '105vw', opacity: 0 }}
          transition={
            isExiting
              ? { duration: 0.65, ease: [0.4, 0, 1, 1] }
              : { duration: 0.65, ease: [0.22, 1, 0.36, 1] }
          }
          className={`fixed inset-x-0 z-[2505] pointer-events-none flex justify-center px-2.5 select-none transition-[top] duration-300 ${
            hasRocketBannerAbove
              ? 'top-[calc(env(safe-area-inset-top,0px)+96px)]'
              : 'top-[calc(env(safe-area-inset-top,0px)+32px)]'
          }`}
          dir="ltr"
        >
          <div className="pointer-events-auto relative w-full max-w-[356px] aspect-[360/110]">
            {/* Animated Red-Packet & Fireworks Ribbon (exact 360:110 ratio, feathered sides) */}
            <img
              src="/assets/lucky_svga/red-packet-tassel-banner-svga.webp"
              alt=""
              aria-hidden="true"
              draggable={false}
              className="pointer-events-none absolute inset-0 w-full h-full object-contain"
              style={{
                WebkitMaskImage:
                  'linear-gradient(90deg, transparent 0%, rgba(0,0,0,0.88) 9%, #000 16%, #000 84%, rgba(0,0,0,0.88) 91%, transparent 100%)',
                maskImage:
                  'linear-gradient(90deg, transparent 0%, rgba(0,0,0,0.88) 9%, #000 16%, #000 84%, rgba(0,0,0,0.88) 91%, transparent 100%)',
              }}
            />

            {/* Interactive Ribbon Content aligned exactly over the solid central bar (y: 23.6%..76.4%) */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => onJoinRoom(banner)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onJoinRoom(banner);
                }
              }}
              aria-label={`حقيبة حظ من ${banner.senderName} بقيمة ${formattedCoins} عملة — اضغط للانتقال`}
              className="absolute inset-x-[6.5%] top-[22.5%] bottom-[22.5%] flex items-center justify-between gap-2 px-2.5 cursor-pointer active:scale-[0.98] transition-transform"
            >
              {/* Soft borderless readability scrim behind center text only */}
              <div
                className="pointer-events-none absolute inset-y-[3px] inset-x-10 rounded-full"
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(68,12,4,0.34) 0%, rgba(68,12,4,0.16) 60%, transparent 100%)',
                }}
              />

              {/* Left Action Pill: انتقال > / فتح > */}
              <div className="relative z-10 shrink-0">
                <span
                  className="inline-flex items-center justify-center px-2.5 py-[5px] rounded-full text-[10px] sm:text-[11px] font-black text-[#451A03] border border-[#FEF9C3] shadow-[0_2px_8px_rgba(92,28,6,0.55),inset_0_1px_1px_rgba(255,255,255,0.9)] leading-none"
                  style={{
                    background: 'linear-gradient(180deg, #FFF5BE 0%, #FACC15 55%, #EAB308 100%)',
                  }}
                >
                  {isInTargetRoom ? 'فتح >' : 'انتقال >'}
                </span>
              </div>

              {/* Lucky Envelope Artwork with Nestled Countdown Badge */}
              <div className="relative z-10 shrink-0 -my-1.5">
                <LuckyBagArtwork size={39} withCoins />
                <span className="absolute -bottom-0.5 -right-1 w-[19px] h-[19px] rounded-full bg-[#3D1206] border border-[#FDE68A]/90 text-[#FFFBEB] text-[9.5px] font-black flex items-center justify-center shadow-[0_1px_4px_rgba(0,0,0,0.6)] tabular-nums leading-none">
                  {countdownSec}
                </span>
              </div>

              {/* Middle-Right Arabic Info (RTL) */}
              <div dir={dir} className="relative z-10 min-w-0 flex-1 text-start pe-0.5">
                <p
                  className="text-[11.5px] sm:text-[12.5px] font-black text-white truncate leading-tight"
                  style={{ textShadow: '0 1px 4px rgba(58,10,2,0.95)' }}
                >
                  <span data-no-translate="true">{banner.senderName}</span>
                </p>
                <p
                  className="text-[10px] sm:text-[11px] font-extrabold text-[#FEF9C3] truncate mt-0.5 tabular-nums leading-tight"
                  style={{ textShadow: '0 1px 3px rgba(58,10,2,0.95)' }}
                >
                  {formattedCoins} من العملات
                </p>
              </div>

              {/* Right Royal Gold-Framed Sender Avatar (anchors & covers right seam) */}
              <div className="relative z-10 shrink-0 -me-0.5">
                <div className="w-[41px] h-[41px] rounded-full p-[2px] bg-gradient-to-b from-[#FEF9C3] via-[#FACC15] to-[#B45309] shadow-[0_2px_10px_rgba(45,8,2,0.65)]">
                  <div className="w-full h-full rounded-full p-[1px] bg-[#450A0A]">
                    <img
                      src={banner.senderAvatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'}
                      alt={banner.senderName}
                      className="w-full h-full rounded-full object-cover bg-slate-900"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
