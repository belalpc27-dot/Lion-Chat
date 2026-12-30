import React, { useEffect, useMemo, useRef } from 'react';
import { CoinEmblem3D } from './CoinEmblem3D.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

export type SlotsWinTier = 'big' | 'mega' | 'super';

export function getSlotsWinTier(multiplier: number, isJackpot: boolean): SlotsWinTier | null {
  if (isJackpot || multiplier >= 20) return 'super';
  if (multiplier >= 10) return 'mega';
  if (multiplier >= 4) return 'big';
  return null;
}

interface SlotsWinCelebrationProps {
  tier: SlotsWinTier;
  amount: number;
  multiplier: number;
  isJackpot: boolean;
  isTurbo?: boolean;
  isPerformanceMode?: boolean;
  onTickSound?: () => void;
  onComplete: () => void;
}

interface CoinParticle {
  id: number;
  tx: number;
  ty: number;
  rot: number;
  delayMs: number;
  durMs: number;
  sizePx: number;
}

const TIER_CONFIG: Record<
  SlotsWinTier,
  {
    title: string;
    arSubtitle: string;
    countUpMs: number;
    holdMs: number;
    coinCount: number;
    rayColorA: string;
    rayColorB: string;
    auraBg: string;
    ribbonTop: string;
    ribbonMid: string;
    ribbonBot: string;
    titleTop: string;
    titleMid: string;
    titleBot: string;
    strokeColor: string;
    badgeBorder: string;
  }
> = {
  big: {
    title: 'BIG WIN',
    arSubtitle: 'فوز كبير',
    countUpMs: 850,
    holdMs: 950,
    coinCount: 16,
    rayColorA: 'rgba(253, 224, 71, 0.34)',
    rayColorB: 'rgba(245, 158, 11, 0.14)',
    auraBg: 'radial-gradient(circle, rgba(251,191,36,0.34) 0%, rgba(180,83,9,0.12) 48%, rgba(11,5,48,0.72) 100%)',
    ribbonTop: '#F59E0B',
    ribbonMid: '#D97706',
    ribbonBot: '#78350F',
    titleTop: '#FFFBEB',
    titleMid: '#FDE047',
    titleBot: '#F59E0B',
    strokeColor: '#581C0C',
    badgeBorder: 'border-amber-300/85',
  },
  mega: {
    title: 'MEGA WIN',
    arSubtitle: 'فوز ضخم',
    countUpMs: 1150,
    holdMs: 1150,
    coinCount: 24,
    rayColorA: 'rgba(244, 114, 182, 0.36)',
    rayColorB: 'rgba(168, 85, 247, 0.2)',
    auraBg: 'radial-gradient(circle, rgba(236,72,153,0.36) 0%, rgba(126,34,206,0.22) 48%, rgba(11,5,48,0.82) 100%)',
    ribbonTop: '#F472B6',
    ribbonMid: '#DB2777',
    ribbonBot: '#701A75',
    titleTop: '#FFFBEB',
    titleMid: '#FDE047',
    titleBot: '#FB923C',
    strokeColor: '#4A044E',
    badgeBorder: 'border-fuchsia-300/90',
  },
  super: {
    title: 'SUPER WIN',
    arSubtitle: 'فوز أسطوري',
    countUpMs: 1450,
    holdMs: 1400,
    coinCount: 32,
    rayColorA: 'rgba(250, 204, 21, 0.42)',
    rayColorB: 'rgba(239, 68, 68, 0.24)',
    auraBg: 'radial-gradient(circle, rgba(250,204,21,0.4) 0%, rgba(220,38,38,0.28) 46%, rgba(9,4,36,0.86) 100%)',
    ribbonTop: '#FB7185',
    ribbonMid: '#DC2626',
    ribbonBot: '#7F1D1D',
    titleTop: '#FFFFFF',
    titleMid: '#FEF08A',
    titleBot: '#F59E0B',
    strokeColor: '#450A0A',
    badgeBorder: 'border-yellow-300',
  },
};

export const SlotsWinCelebration: React.FC<SlotsWinCelebrationProps> = React.memo(
  ({
    tier,
    amount,
    multiplier,
    isJackpot,
    isTurbo = false,
    isPerformanceMode = false,
    onTickSound,
    onComplete,
  }) => {
    const { dir } = useAppI18n();
    const cfg = TIER_CONFIG[tier];
    const amountTextRef = useRef<HTMLSpanElement | null>(null);
    const onCompleteRef = useRef(onComplete);
    onCompleteRef.current = onComplete;
    const onTickRef = useRef(onTickSound);
    onTickRef.current = onTickSound;

    const coins = useMemo<CoinParticle[]>(() => {
      const count = isPerformanceMode ? Math.min(10, cfg.coinCount) : cfg.coinCount;
      return Array.from({ length: count }, (_, i) => {
        const angle = ((i / count) * Math.PI * 2) + ((i % 3) - 1) * 0.18;
        const dist = 95 + (i % 5) * 32;
        return {
          id: i,
          tx: Math.round(Math.cos(angle) * dist),
          ty: Math.round(Math.sin(angle) * dist * 0.72 + (i % 2 === 0 ? 45 : -25)),
          rot: (i % 2 === 0 ? 1 : -1) * (180 + (i % 4) * 90),
          delayMs: (i % 6) * 85,
          durMs: 880 + (i % 4) * 160,
          sizePx: i % 3 === 0 ? 30 : i % 2 === 0 ? 24 : 20,
        };
      });
    }, [cfg.coinCount, isPerformanceMode]);

    useEffect(() => {
      if (amountTextRef.current) {
        amountTextRef.current.textContent = '+0';
      }

      const speedScale = isTurbo ? 0.65 : 1;
      const countMs = Math.max(480, Math.round(cfg.countUpMs * speedScale));
      const holdMs = Math.max(700, Math.round(cfg.holdMs * speedScale));
      const startAt = performance.now();
      let lastTickAt = 0;
      let lastShownVal = -1;
      let rafId = 0;
      let dismissTimer: ReturnType<typeof setTimeout> | null = null;
      let cancelled = false;

      const step = (now: number) => {
        if (cancelled) return;
        const elapsed = now - startAt;
        const p = Math.min(1, elapsed / countMs);
        // Smooth easeOutQuart so numbers accelerate fast then land crisply
        const eased = 1 - Math.pow(1 - p, 4);
        const currentVal = p >= 1 ? amount : Math.floor(amount * eased);
        if (currentVal !== lastShownVal && amountTextRef.current) {
          lastShownVal = currentVal;
          amountTextRef.current.textContent = `+${currentVal.toLocaleString('en-US')}`;
        }

        if (p < 0.96 && now - lastTickAt >= 75) {
          lastTickAt = now;
          onTickRef.current?.();
        }

        if (p < 1) {
          rafId = requestAnimationFrame(step);
        } else {
          dismissTimer = setTimeout(() => {
            if (!cancelled) {
              onCompleteRef.current();
            }
          }, holdMs);
        }
      };

      rafId = requestAnimationFrame(step);

      return () => {
        cancelled = true;
        if (rafId) cancelAnimationFrame(rafId);
        if (dismissTimer) clearTimeout(dismissTimer);
      };
    }, [amount, cfg.countUpMs, cfg.holdMs, isTurbo, tier]);

    const starCount = tier === 'super' ? 5 : tier === 'mega' ? 3 : 1;

    return (
      <div
        dir="ltr"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        aria-label={`${cfg.title} +${amount.toLocaleString('en-US')}`}
        className="absolute inset-0 z-40 flex flex-col items-center justify-center px-3 select-none overflow-hidden"
        style={{ background: cfg.auraBg }}
      >
        {/* Rotating Radial Sunburst Rays (GPU-composited) */}
        <svg
          viewBox="0 0 320 320"
          aria-hidden="true"
          className={`pointer-events-none absolute w-[430px] h-[430px] ${
            isPerformanceMode ? '' : 'slots-rays-spin'
          }`}
        >
          {Array.from({ length: 16 }).map((_, idx) => {
            const a0 = (idx * 22.5 * Math.PI) / 180;
            const a1 = ((idx * 22.5 + 11.25) * Math.PI) / 180;
            const r = 160;
            const x0 = 160 + r * Math.cos(a0);
            const y0 = 160 + r * Math.sin(a0);
            const x1 = 160 + r * Math.cos(a1);
            const y1 = 160 + r * Math.sin(a1);
            return (
              <path
                key={idx}
                d={`M160 160 L${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1} Z`}
                fill={idx % 2 === 0 ? cfg.rayColorA : cfg.rayColorB}
              />
            );
          })}
        </svg>

        {/* Bursting App Coin Particles */}
        {coins.map((c) => (
          <div
            key={c.id}
            aria-hidden="true"
            style={
              {
                width: `${c.sizePx}px`,
                height: `${c.sizePx}px`,
                '--coin-tx': `${c.tx}px`,
                '--coin-ty': `${c.ty}px`,
                '--coin-rot': `${c.rot}deg`,
                animationDelay: `${c.delayMs}ms`,
                animationDuration: `${c.durMs}ms`,
              } as React.CSSProperties
            }
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 slots-coin-burst z-10"
          >
            <CoinEmblem3D className="w-full h-full" />
          </div>
        ))}

        {/* Main 3D Emblem Crest */}
        <div className="relative z-20 flex flex-col items-center slots-win-pop max-w-[330px] w-full">
          {/* Top Crown / Stars Row */}
          <div className="flex items-center justify-center gap-1.5 -mb-2 z-20">
            {Array.from({ length: starCount }).map((_, idx) => {
              const isCenter = idx === Math.floor(starCount / 2);
              return (
                <svg
                  key={idx}
                  viewBox="0 0 36 36"
                  className={isCenter ? 'w-8 h-8 drop-shadow-[0_3px_8px_rgba(250,204,21,0.95)]' : 'w-5 h-5 opacity-95 drop-shadow'}
                  aria-hidden="true"
                >
                  <polygon
                    points="18,2 22.8,12 34,13.6 25.8,21.4 27.8,32.5 18,27.2 8.2,32.5 10.2,21.4 2,13.6 13.2,12"
                    fill="#FEF08A"
                    stroke="#92400E"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                </svg>
              );
            })}
          </div>

          {/* Sculpted 3D Casino Ribbon + Extruded Title SVG */}
          <svg
            viewBox="0 0 340 128"
            className="w-full max-w-[310px] h-auto drop-shadow-[0_12px_24px_rgba(0,0,0,0.85)]"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`sw-rib-${tier}`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor={cfg.ribbonTop} />
                <stop offset="52%" stopColor={cfg.ribbonMid} />
                <stop offset="100%" stopColor={cfg.ribbonBot} />
              </linearGradient>
              <linearGradient id={`sw-gold-${tier}`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor={cfg.titleTop} />
                <stop offset="38%" stopColor={cfg.titleMid} />
                <stop offset="78%" stopColor={cfg.titleBot} />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
              <linearGradient id={`sw-frame-${tier}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFFBEB" />
                <stop offset="45%" stopColor="#FACC15" />
                <stop offset="100%" stopColor="#92400E" />
              </linearGradient>
            </defs>

            {/* Left & Right Folded Ribbon Tails */}
            <path d="M14 52 L54 44 L54 96 L12 86 L25 69 Z" fill={cfg.ribbonBot} stroke="#FDE047" strokeWidth="1.6" />
            <path d="M326 52 L286 44 L286 96 L328 86 L315 69 Z" fill={cfg.ribbonBot} stroke="#FDE047" strokeWidth="1.6" />

            {/* Central Beveled Banner Shield */}
            <path
              d="M34 32 Q170 10 306 32 L294 96 Q170 114 46 96 Z"
              fill={`url(#sw-rib-${tier})`}
              stroke={`url(#sw-frame-${tier})`}
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            <path
              d="M44 39 Q170 19 296 39 L286 89 Q170 105 54 89 Z"
              fill="none"
              stroke="rgba(255,255,255,0.38)"
              strokeWidth="1.5"
            />

            {/* Deep 3D Extruded Drop Shadow Text */}
            <text
              x="170"
              y="81"
              textAnchor="middle"
              fontFamily="Impact, Arial Black, sans-serif"
              fontWeight="900"
              fontSize={tier === 'super' ? '44' : tier === 'mega' ? '46' : '50'}
              letterSpacing="2.5"
              fill={cfg.strokeColor}
              stroke={cfg.strokeColor}
              strokeWidth="11"
              strokeLinejoin="round"
            >
              {cfg.title}
            </text>
            {/* Illuminated Metallic Gold Front Face */}
            <text
              x="170"
              y="76"
              textAnchor="middle"
              fontFamily="Impact, Arial Black, sans-serif"
              fontWeight="900"
              fontSize={tier === 'super' ? '44' : tier === 'mega' ? '46' : '50'}
              letterSpacing="2.5"
              fill={`url(#sw-gold-${tier})`}
              stroke="#78350F"
              strokeWidth="2"
              strokeLinejoin="round"
            >
              {cfg.title}
            </text>
          </svg>

          {/* Arabic + Multiplier / Jackpot Tag */}
          <div
            dir={dir}
            className="-mt-3 mb-2 px-3.5 py-1 rounded-full bg-[#130538]/95 border border-amber-300/80 shadow-lg flex items-center gap-2"
          >
            <span className="text-[11.5px] font-black text-amber-200">{cfg.arSubtitle}</span>
            <span className="text-white/40 text-xs">•</span>
            <span dir="ltr" className="text-[12px] font-black text-[#FDE047] tabular-nums">
              {isJackpot ? '777 JACKPOT' : `x${multiplier}`}
            </span>
          </div>

          {/* Rolling App Coin Counter Bar */}
          <div
            className={`relative px-5 py-2 rounded-2xl border-2 ${cfg.badgeBorder} bg-gradient-to-b from-[#1E0A4F]/95 via-[#110433]/98 to-[#07021A] shadow-[0_10px_28px_rgba(0,0,0,0.85),0_0_24px_rgba(250,204,21,0.45)] flex items-center justify-center gap-2.5 min-w-[210px]`}
          >
            <CoinEmblem3D className="w-7 h-7" />
            <span
              ref={amountTextRef}
              className="text-[24px] font-black text-white tabular-nums tracking-tight leading-none"
              style={{ textShadow: '0 2px 6px rgba(0,0,0,0.9), 0 0 12px rgba(250,204,21,0.45)' }}
            >
              +0
            </span>
          </div>
        </div>
      </div>
    );
  }
);

SlotsWinCelebration.displayName = 'SlotsWinCelebration';
