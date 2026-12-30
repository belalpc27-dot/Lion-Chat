import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';

interface WelcomeSplashOverlayProps {
  onComplete: () => void;
}

export const WelcomeSplashOverlay: React.FC<WelcomeSplashOverlayProps> = ({ onComplete }) => {
  // 4 total seconds: 1 hidden lead-in second (display stays at 3s, 0% bar) followed by visible 3 -> 2 -> 1 -> 0 countdown
  const [ticksLeft, setTicksLeft] = useState<number>(4);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (ticksLeft <= 0) {
      // Defer completion to a microtask/timer outside render
      const exitTimer = window.setTimeout(() => {
        onCompleteRef.current();
      }, 80);
      return () => {
        window.clearTimeout(exitTimer);
      };
    }

    const timer = window.setTimeout(() => {
      setTicksLeft((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [ticksLeft]);

  const displayTimeLeft = Math.min(3, ticksLeft);
  const progressPct = Math.min(100, Math.max(0, ((3 - displayTimeLeft) / 3) * 100));

  return (
    <motion.div
      key="welcome-splash-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.02, transition: { duration: 0.45, ease: 'easeInOut' } }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="fixed inset-0 z-[99999] bg-[#5B21B6] overflow-hidden select-none pointer-events-none"
      dir="rtl"
    >
      {/* Full Screen Image */}
      <img
        src="/assets/aistudio/5879557310944842954_c9a8a724.jpg"
        alt="Lion Chat Welcome Poster"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
        draggable={false}
      />

      {/* Subtle top vignette scrim to ensure badge readability */}
      <div className="absolute top-0 inset-x-0 h-28 bg-gradient-to-b from-black/60 via-black/25 to-transparent pointer-events-none z-10" />

      {/* Non-clickable Countdown Badge ("تخطي 3s") */}
      <div
        className="absolute z-20 pointer-events-none select-none flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/65 backdrop-blur-md border border-white/20 shadow-2xl"
        style={{
          top: 'calc(16px + env(safe-area-inset-top, 0px))',
          left: '16px',
        }}
      >
        <span className="text-xs font-bold text-amber-200 tracking-wide">
          تخطي
        </span>
        <span className="w-1 h-1 rounded-full bg-amber-400/50" />
        <span className="text-xs font-black text-amber-400 min-w-[20px] text-center tabular-nums">
          {displayTimeLeft}s
        </span>
      </div>

      {/* Bottom Progress Bar */}
      <div className="absolute bottom-0 inset-x-0 h-1 bg-white/10 z-20">
        <div
          className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-300 transition-all duration-1000 ease-linear shadow-[0_0_8px_rgba(245,158,11,0.6)]"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </motion.div>
  );
};

export default WelcomeSplashOverlay;
