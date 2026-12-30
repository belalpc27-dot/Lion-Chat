import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';

interface WelcomeSplashOverlayProps {
  onComplete: () => void;
}

const SPLASH_DURATION_MS = 3000;

export const WelcomeSplashOverlay: React.FC<WelcomeSplashOverlayProps> = ({ onComplete }) => {
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const imgRef = useRef<HTMLImageElement | null>(null);
  const countTextRef = useRef<HTMLSpanElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    let startTimerId: number | null = null;
    let finishTimerId: number | null = null;
    let started = false;
    let cancelled = false;
    let lastSecShown = 3;

    const startClock = () => {
      if (started || cancelled) return;
      started = true;
      if (startTimerId !== null) {
        window.clearTimeout(startTimerId);
        startTimerId = null;
      }

      const startAt = performance.now();

      const step = (now: number) => {
        if (cancelled) return;
        const elapsed = Math.max(0, now - startAt);
        const progress = Math.min(1, elapsed / SPLASH_DURATION_MS);

        if (progressBarRef.current) {
          progressBarRef.current.style.transform = `scaleX(${progress}) translateZ(0)`;
        }

        const secLeft = elapsed >= SPLASH_DURATION_MS
          ? 0
          : Math.max(1, Math.min(3, Math.ceil((SPLASH_DURATION_MS - elapsed) / 1000)));

        if (secLeft !== lastSecShown) {
          lastSecShown = secLeft;
          if (countTextRef.current) {
            countTextRef.current.textContent = `${secLeft}s`;
          }
        }

        if (progress < 1) {
          rafId = requestAnimationFrame(step);
        } else {
          finishTimerId = window.setTimeout(() => {
            if (!cancelled) onCompleteRef.current();
          }, 90);
        }
      };

      rafId = requestAnimationFrame(step);
    };

    // Wait briefly for image decode so the countdown never stutters during first paint
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      rafId = requestAnimationFrame(startClock);
    } else if (img) {
      const handleReady = () => {
        if (!cancelled) startClock();
      };
      img.addEventListener('load', handleReady, { once: true });
      img.addEventListener('error', handleReady, { once: true });
      // Fallback cap so slow storage/network never stalls the splash
      startTimerId = window.setTimeout(startClock, 350);

      return () => {
        cancelled = true;
        img.removeEventListener('load', handleReady);
        img.removeEventListener('error', handleReady);
        if (rafId) cancelAnimationFrame(rafId);
        if (startTimerId !== null) window.clearTimeout(startTimerId);
        if (finishTimerId !== null) window.clearTimeout(finishTimerId);
      };
    } else {
      startClock();
    }

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (startTimerId !== null) window.clearTimeout(startTimerId);
      if (finishTimerId !== null) window.clearTimeout(finishTimerId);
    };
  }, []);

  return (
    <motion.div
      key="welcome-splash-overlay"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.015, transition: { duration: 0.36, ease: [0.22, 1, 0.36, 1] } }}
      className="fixed inset-0 z-[99999] bg-[#5B21B6] overflow-hidden select-none pointer-events-none"
      style={{ willChange: 'opacity, transform', backfaceVisibility: 'hidden' }}
      dir="rtl"
    >
      {/* Full Screen Image */}
      <img
        ref={imgRef}
        src="/assets/aistudio/5879557310944842954_c9a8a724.jpg"
        alt="Lion Chat Welcome Poster"
        decoding="sync"
        fetchPriority="high"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
        draggable={false}
      />

      {/* Subtle top vignette scrim to ensure badge readability */}
      <div className="absolute top-0 inset-x-0 h-28 bg-gradient-to-b from-black/60 via-black/25 to-transparent pointer-events-none z-10" />

      {/* Non-clickable Countdown Badge ("تخطي 3s") */}
      <div
        className="absolute z-20 pointer-events-none select-none flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/75 border border-white/20 shadow-xl"
        style={{
          top: 'calc(16px + env(safe-area-inset-top, 0px))',
          left: '16px',
          transform: 'translateZ(0)',
        }}
      >
        <span className="text-xs font-bold text-amber-200 tracking-wide">
          تخطي
        </span>
        <span className="w-1 h-1 rounded-full bg-amber-400/50" />
        <span
          ref={countTextRef}
          dir="ltr"
          className="text-xs font-black text-amber-400 min-w-[20px] text-center tabular-nums"
        >
          3s
        </span>
      </div>

      {/* Bottom Progress Bar (100% GPU-composited scaleX, zero layout reflow) */}
      <div className="absolute bottom-0 inset-x-0 h-1 bg-white/15 z-20 overflow-hidden">
        <div
          ref={progressBarRef}
          className="h-full w-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-300 shadow-[0_0_8px_rgba(245,158,11,0.6)]"
          style={{
            transform: 'scaleX(0) translateZ(0)',
            transformOrigin: 'right center',
            willChange: 'transform',
          }}
        />
      </div>
    </motion.div>
  );
};

export default WelcomeSplashOverlay;
