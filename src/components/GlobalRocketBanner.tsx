import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft } from 'lucide-react';
import {
  GlobalRocketBannerEvent,
  getRocketTierConfig,
} from '../data/rocketCatalog.ts';
import { SvgaPlayerBox } from './SvgaPlayerBox.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

interface GlobalRocketBannerProps {
  banner: GlobalRocketBannerEvent | null;
  serverClockOffsetMs?: number;
  currentRoomId?: string | number | null;
  onJoinRoom: (banner: GlobalRocketBannerEvent) => void;
  onDismiss: () => void;
}

export const GlobalRocketBanner: React.FC<GlobalRocketBannerProps> = ({
  banner,
  serverClockOffsetMs = 0,
  currentRoomId,
  onJoinRoom,
  onDismiss,
}) => {
  const { dir } = useAppI18n();
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [isExiting, setIsExiting] = useState<boolean>(false);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    if (!banner) {
      setSecondsLeft(0);
      setIsExiting(false);
      return;
    }

    setIsExiting(false);
    let dismissed = false;

    const tick = () => {
      const serverNow = Date.now() + serverClockOffsetMs;
      const diffMs = banner.countdownEndsAt - serverNow;

      if (diffMs <= -50) {
        if (!dismissed) {
          dismissed = true;
          setSecondsLeft(0);
          onDismissRef.current();
        }
        return false;
      }

      if (diffMs <= 1000) {
        setIsExiting(true);
      }

      setSecondsLeft(Math.max(1, Math.ceil(Math.max(1, diffMs) / 1000)));
      return true;
    };

    if (!tick()) return;
    const interval = setInterval(() => {
      if (!tick()) {
        clearInterval(interval);
      }
    }, 100);

    return () => clearInterval(interval);
  }, [banner?.id, banner?.countdownEndsAt, serverClockOffsetMs]);

  const tier = useMemo(
    () => (banner ? getRocketTierConfig(banner.level) : null),
    [banner?.level]
  );

  const imageReplacements = useMemo(() => {
    if (!tier) return undefined;
    return { Avatar: tier.previewUrl };
  }, [tier?.previewUrl]);

  const clearKeys = useMemo(() => ['test', 'tag'], []);

  const isInTargetRoom =
    banner && currentRoomId !== undefined && currentRoomId !== null
      ? String(currentRoomId) === String(banner.roomId)
      : false;

  return (
    <AnimatePresence>
      {banner && tier && (secondsLeft > 0 || isExiting) && (
        <div
          style={{
            top: 'calc(0.5rem + var(--safe-top, env(safe-area-inset-top, 0px)))',
          }}
          className="fixed inset-x-0 z-[2510] pointer-events-none flex justify-center px-2 select-none overflow-hidden"
          dir="ltr"
        >
          <motion.div
            key={banner.id}
            initial={{ x: '-110vw', opacity: 0.4 }}
            animate={
              isExiting
                ? { x: '110vw', opacity: 0 }
                : { x: '0vw', opacity: 1 }
            }
            exit={{ x: '110vw', opacity: 0 }}
            transition={
              isExiting
                ? { duration: 0.9, ease: [0.4, 0, 1, 1] }
                : { duration: 0.72, ease: [0.22, 1, 0.36, 1] }
            }
            className="pointer-events-auto relative w-full max-w-[376px]"
          >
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
              aria-label={`انفجار ${tier.name} في ${banner.roomName} — اضغط للدخول`}
              className="relative w-full aspect-[750/230] cursor-pointer active:scale-[0.98] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-2xl"
            >
              {/* Tier-Matched Real SVGA Floating Banner Strip */}
              <SvgaPlayerBox
                svgaUrl={tier.bannerSvgaUrl}
                fallbackImage={tier.bannerPreviewUrl}
                alt={tier.name}
                loops={0}
                clearKeys={clearKeys}
                imageReplacements={imageReplacements}
                className="w-full h-full"
              />

              {/* Crisp Rocket Emblem on Left Circular Slot */}
              <div className="absolute left-[8.5%] top-[28%] w-[14.5%] aspect-square flex items-center justify-center pointer-events-none">
                <img
                  src={tier.previewUrl}
                  alt={tier.name}
                  className="w-full h-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]"
                  referrerPolicy="no-referrer"
                />
              </div>

              {/* Readable Arabic Text & Live Countdown inside the Crystal Strip */}
              <div
                dir={dir}
                className="absolute left-[24%] right-[9.5%] top-[33%] bottom-[21%] flex items-center justify-between gap-2 px-1 pointer-events-none"
              >
                <div className="min-w-0 flex-1 text-start">
                  <p className="text-[11px] sm:text-[12px] font-black text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] truncate leading-tight">
                    <span>{tier.name} في «</span>
                    <span data-no-translate="true">{banner.roomName}</span>
                    <span>»</span>
                  </p>
                  <p className="text-[10px] font-extrabold text-amber-200 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] truncate mt-0.5 tabular-nums">
                    {isInTargetRoom
                      ? `ينفجر الآن خلال ${secondsLeft}ث`
                      : `ينفجر خلال ${secondsLeft}ث · اضغط للدخول`}
                  </p>
                </div>

                <div className="shrink-0 flex items-center gap-0.5 text-[10px] font-black text-amber-300 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                  <span>{isInTargetRoom ? `${secondsLeft}ث` : 'دخول'}</span>
                  {!isInTargetRoom && <ChevronLeft size={13} strokeWidth={2.8} className="rtl-flip" />}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
