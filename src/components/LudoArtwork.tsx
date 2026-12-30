import React, { useEffect, useId, useRef } from 'react';
import { motion } from 'motion/react';
import { LudoSeatColor } from '../types.ts';

export const LudoLogo3D: React.FC<{ className?: string }> = React.memo(({ className = 'w-44 h-28' }) => {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      viewBox="0 0 220 138"
      className={className}
      fill="none"
      shapeRendering="geometricPrecision"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-dieTop`} x1="0" y1="-22" x2="18" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A5F3FC" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
        <linearGradient id={`${uid}-dieLeft`} x1="-20" y1="-11" x2="0" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0891B2" />
          <stop offset="100%" stopColor="#0369A1" />
        </linearGradient>
        <linearGradient id={`${uid}-dieRight`} x1="0" y1="0" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id={`${uid}-pawnRed`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FDA4AF" />
          <stop offset="50%" stopColor="#EF4444" />
          <stop offset="100%" stopColor="#991B1B" />
        </linearGradient>
        <linearGradient id={`${uid}-pawnBlue`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#93C5FD" />
          <stop offset="50%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
        <linearGradient id={`${uid}-pawnGreen`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#86EFAC" />
          <stop offset="50%" stopColor="#22C55E" />
          <stop offset="100%" stopColor="#14532D" />
        </linearGradient>
        <linearGradient id={`${uid}-pawnYellow`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
        <filter id={`${uid}-drop`} x="-15%" y="-15%" width="130%" height="145%">
          <feDropShadow dx="0" dy="5" stdDeviation="4" floodColor="#04241A" floodOpacity="0.48" />
        </filter>
      </defs>

      {/* Isometric Board Shadow & Base */}
      <g filter={`url(#${uid}-drop)`}>
        <path
          d="M44 45 L176 45 L196 86 Q197 92 188 94 L32 94 Q23 92 24 86 Z"
          fill="#CBD5E1"
        />
        <path
          d="M45 42 L175 42 L194 84 Q195 88 188 89 L32 89 Q25 88 26 84 Z"
          fill="#FFFDF7"
          stroke="#E2E8F0"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path d="M47 44 L96 44 L92 60 L38 60 Z" fill="#22C55E" />
        <path d="M51 47 L88 47 L85 57 L45 57 Z" fill="#FFFDF7" />
        <path d="M124 44 L173 44 L182 60 L128 60 Z" fill="#FACC15" />
        <path d="M132 47 L169 47 L175 57 L135 57 Z" fill="#FFFDF7" />
        <path d="M35 67 L89 67 L83 86 L29 86 Z" fill="#EF4444" />
        <path d="M42 70 L81 70 L77 82 L37 82 Z" fill="#FFFDF7" />
        <path d="M131 67 L185 67 L191 86 L137 86 Z" fill="#3B82F6" />
        <path d="M139 70 L178 70 L183 82 L143 82 Z" fill="#FFFDF7" />

        {/* Cross Center Tracks */}
        <path d="M97 44 L123 44 L127 60 L93 60 Z" fill="#E2E8F0" />
        <path d="M103 44 L117 44 L119 60 L101 60 Z" fill="#4ADE80" />
        <path d="M90 67 L130 67 L136 86 L84 86 Z" fill="#E2E8F0" />
        <path d="M102 67 L118 67 L121 86 L99 86 Z" fill="#F87171" />
        <path d="M37 61 L183 61 L185 66 L35 66 Z" fill="#E2E8F0" />
        <path d="M95 60 L125 60 L129 67 L91 67 Z" fill="#FBBF24" />
      </g>

      {/* Back-Left Green Pawn */}
      <g>
        <ellipse cx="67" cy="52" rx="7" ry="2.6" fill="#14532D" fillOpacity="0.35" />
        <path d="M61 52 L65 32 L69 32 L73 52 Z" fill={`url(#${uid}-pawnGreen)`} />
        <circle cx="67" cy="30" r="4.8" fill={`url(#${uid}-pawnGreen)`} />
        <circle cx="65.4" cy="28.4" r="1.5" fill="#FFFFFF" fillOpacity="0.75" />
      </g>

      {/* Back-Right Yellow Pawn */}
      <g>
        <ellipse cx="153" cy="52" rx="7" ry="2.6" fill="#713F12" fillOpacity="0.35" />
        <path d="M147 52 L151 32 L155 32 L159 52 Z" fill={`url(#${uid}-pawnYellow)`} />
        <circle cx="153" cy="30" r="4.8" fill={`url(#${uid}-pawnYellow)`} />
        <circle cx="151.4" cy="28.4" r="1.5" fill="#FFFFFF" fillOpacity="0.8" />
      </g>

      {/* Floating Tilted 3D Cyan Die (Smooth Rounded Edges) */}
      <g transform="translate(110 31) rotate(-12)">
        <ellipse cx="0" cy="24" rx="14" ry="4" fill="#064E3B" fillOpacity="0.35" />
        <path
          d="M0 -21 L19 -10.5 L0 0 L-19 -10.5 Z"
          fill={`url(#${uid}-dieTop)`}
          stroke="#ECFEFF"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M-19 -10.5 L0 0 L0 20 L-19 9.5 Z"
          fill={`url(#${uid}-dieLeft)`}
          stroke="#0E7490"
          strokeWidth="0.6"
          strokeLinejoin="round"
        />
        <path
          d="M19 -10.5 L0 0 L0 20 L19 9.5 Z"
          fill={`url(#${uid}-dieRight)`}
          stroke="#0284C7"
          strokeWidth="0.6"
          strokeLinejoin="round"
        />
        {/* Clean isometric pips on top (5) */}
        <circle cx="0" cy="-10.5" r="1.8" fill="#FFFFFF" />
        <circle cx="-7" cy="-10.5" r="1.7" fill="#FFFFFF" />
        <circle cx="7" cy="-10.5" r="1.7" fill="#FFFFFF" />
        <circle cx="0" cy="-14.5" r="1.7" fill="#FFFFFF" />
        <circle cx="0" cy="-6.5" r="1.7" fill="#FFFFFF" />
        {/* Left face (3) */}
        <circle cx="-13" cy="-2" r="1.7" fill="#FFFFFF" />
        <circle cx="-9.5" cy="4.5" r="1.7" fill="#FFFFFF" />
        <circle cx="-6" cy="11" r="1.7" fill="#FFFFFF" />
        {/* Right face (1) */}
        <ellipse cx="9.5" cy="5" rx="3.2" ry="3.8" fill="#FFFFFF" />
      </g>

      {/* Front-Left Red Pawn */}
      <g>
        <ellipse cx="59" cy="77" rx="10" ry="3.6" fill="#450A0A" fillOpacity="0.35" />
        <path d="M51 77 L56 49 L62 49 L67 77 Z" fill={`url(#${uid}-pawnRed)`} />
        <circle cx="59" cy="46" r="6.2" fill={`url(#${uid}-pawnRed)`} />
        <circle cx="57" cy="44" r="2" fill="#FFFFFF" fillOpacity="0.75" />
      </g>

      {/* Front-Right Blue Pawn */}
      <g>
        <ellipse cx="161" cy="77" rx="10" ry="3.6" fill="#0C4A6E" fillOpacity="0.35" />
        <path d="M153 77 L158 49 L164 49 L169 77 Z" fill={`url(#${uid}-pawnBlue)`} />
        <circle cx="161" cy="46" r="6.2" fill={`url(#${uid}-pawnBlue)`} />
        <circle cx="159" cy="44" r="2" fill="#FFFFFF" fillOpacity="0.8" />
      </g>

      {/* 3D Colorful Letters: L U D O */}
      <g transform="translate(0, 4)" filter={`url(#${uid}-drop)`}>
        <g transform="translate(27, 74) rotate(-8)">
          <path d="M4 4 H16 V28 H32 V39 H4 Z" fill="#991B1B" transform="translate(2, 4)" strokeLinejoin="round" />
          <path d="M4 4 H16 V28 H32 V39 H4 Z" fill="#F43F5E" stroke="#FFE4E6" strokeWidth="1.1" strokeLinejoin="round" />
        </g>
        <g transform="translate(65, 81) rotate(-3)">
          <path
            d="M4 4 H15 V22 C15 26 18 28 21 28 C24 28 27 26 27 22 V4 H38 V23 C38 34 31 39 21 39 C11 39 4 34 4 23 Z"
            fill="#0369A1"
            transform="translate(1.5, 4)"
          />
          <path
            d="M4 4 H15 V22 C15 26 18 28 21 28 C24 28 27 26 27 22 V4 H38 V23 C38 34 31 39 21 39 C11 39 4 34 4 23 Z"
            fill="#38BDF8"
            stroke="#E0F2FE"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
        </g>
        <g transform="translate(110, 77) rotate(2)">
          <path
            d="M4 4 H20 C31 4 38 11 38 21.5 C38 32 31 39 20 39 H4 Z M15 13 V30 H19.5 C24.5 30 27 27 27 21.5 C27 16 24.5 13 19.5 13 Z"
            fill="#B45309"
            transform="translate(1.5, 4)"
          />
          <path
            d="M4 4 H20 C31 4 38 11 38 21.5 C38 32 31 39 20 39 H4 Z M15 13 V30 H19.5 C24.5 30 27 27 27 21.5 C27 16 24.5 13 19.5 13 Z"
            fill="#FACC15"
            stroke="#FEF9C3"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
        </g>
        <g transform="translate(152, 74) rotate(7)">
          <path
            d="M21 3 C32 3 40 11 40 21.5 C40 32 32 40 21 40 C10 40 2 32 2 21.5 C2 11 10 3 21 3 Z M21 13 C16 13 13 16.5 13 21.5 C13 26.5 16 30 21 30 C26 30 29 26.5 29 21.5 C29 16.5 26 13 21 13 Z"
            fill="#15803D"
            transform="translate(1, 4)"
          />
          <path
            d="M21 3 C32 3 40 11 40 21.5 C40 32 32 40 21 40 C10 40 2 32 2 21.5 C2 11 10 3 21 3 Z M21 13 C16 13 13 16.5 13 21.5 C13 26.5 16 30 21 30 C26 30 29 26.5 29 21.5 C29 16.5 26 13 21 13 Z"
            fill="#4ADE80"
            stroke="#DCFCE7"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
        </g>
      </g>
    </svg>
  );
});

export const LudoGoldDieIcon: React.FC<{ className?: string }> = React.memo(({ className = 'w-7 h-7' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 36 36" className={className} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-gTop`} x1="6" y1="3" x2="29" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF9C4" />
          <stop offset="100%" stopColor="#FBBF24" />
        </linearGradient>
        <linearGradient id={`${uid}-gLeft`} x1="4" y1="12" x2="18" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id={`${uid}-gRight`} x1="18" y1="12" x2="32" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <path d="M18 3.5 L30.5 10.5 L18 17.5 L5.5 10.5 Z" fill={`url(#${uid}-gTop)`} stroke="#FEF08A" strokeWidth="1" strokeLinejoin="round" />
      <path d="M5.5 10.5 L18 17.5 L18 31.5 L5.5 24.5 Z" fill={`url(#${uid}-gLeft)`} strokeLinejoin="round" />
      <path d="M30.5 10.5 L18 17.5 L18 31.5 L30.5 24.5 Z" fill={`url(#${uid}-gRight)`} strokeLinejoin="round" />
      <circle cx="18" cy="10.5" r="1.45" fill="#78350F" />
      <circle cx="13" cy="10.5" r="1.35" fill="#78350F" />
      <circle cx="23" cy="10.5" r="1.35" fill="#78350F" />
      <circle cx="9.5" cy="18.5" r="1.35" fill="#78350F" />
      <circle cx="13.5" cy="23.5" r="1.35" fill="#78350F" />
      <circle cx="22.5" cy="23.5" r="1.35" fill="#78350F" />
      <circle cx="26.5" cy="18.5" r="1.35" fill="#78350F" />
      <circle cx="24.5" cy="21" r="1.35" fill="#78350F" />
    </svg>
  );
});

export const LudoDiamondGemIcon: React.FC<{ className?: string }> = React.memo(({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" shapeRendering="geometricPrecision" aria-hidden="true">
    <path d="M6 4 H18 L22 9.5 L12 20.5 L2 9.5 Z" fill="#FACC15" stroke="#FEF08A" strokeWidth="1.2" strokeLinejoin="round" />
    <path d="M6 4 L9 9.5 L12 20.5 L15 9.5 L18 4" fill="#F59E0B" fillOpacity="0.45" strokeLinejoin="round" />
    <path d="M2 9.5 H22" stroke="#FEF9C3" strokeWidth="1" />
  </svg>
));


const TOKEN_COLORS: Record<
  LudoSeatColor,
  { highlightTop: string; mid: string; rim: string; ring: string; glow: string }
> = {
  yellow: {
    highlightTop: '#FEF08A',
    mid: '#EAB308',
    rim: '#854D0E',
    ring: '#FEF9C3',
    glow: 'rgba(250, 204, 21, 0.88)',
  },
  blue: {
    highlightTop: '#93C5FD',
    mid: '#2563EB',
    rim: '#1E3A8A',
    ring: '#DBEAFE',
    glow: 'rgba(59, 130, 246, 0.88)',
  },
  red: {
    highlightTop: '#FCA5A5',
    mid: '#DC2626',
    rim: '#7F1D1D',
    ring: '#FEE2E2',
    glow: 'rgba(239, 68, 68, 0.88)',
  },
  green: {
    highlightTop: '#86EFAC',
    mid: '#16A34A',
    rim: '#14532D',
    ring: '#DCFCE7',
    glow: 'rgba(34, 197, 94, 0.88)',
  },
};

export const LudoAirplaneToken: React.FC<{
  color: LudoSeatColor;
  size?: number;
  highlight?: boolean;
  hopping?: boolean;
  stackCount?: number;
  locked?: boolean;
}> = React.memo(
  ({
    color,
    size = 24,
    highlight = false,
    hopping = false,
    stackCount = 1,
    locked = false,
  }) => {
    const uid = useId().replace(/:/g, '');
    const palette = TOKEN_COLORS[color] || TOKEN_COLORS.yellow;

    return (
      <div
        style={{ width: size, height: size }}
        className={`relative flex items-center justify-center shrink-0 transition-transform duration-150 ${
          hopping ? 'z-40' : highlight ? 'scale-110 z-30' : ''
        }`}
      >
        {/* Crisp pulsing selection halo & floating arrow for movable stones */}
        {highlight && !hopping && (
          <>
            <motion.span
              initial={{ scale: 0.92, opacity: 0.8 }}
              animate={{ scale: 1.5, opacity: 0 }}
              transition={{ duration: 1.05, repeat: Infinity, ease: 'easeOut' }}
              className="absolute inset-0 rounded-full pointer-events-none"
              style={{ border: `2px solid ${palette.highlightTop}`, backgroundColor: palette.glow }}
            />
            <motion.span
              animate={{ y: [0, -3.5, 0] }}
              transition={{ duration: 0.68, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute -top-3.5 left-1/2 -translate-x-1/2 pointer-events-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]"
              aria-hidden="true"
            >
              <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                <path d="M5 8 L0.8 1.2 H9.2 Z" fill="#FFF066" stroke="#78350F" strokeWidth="0.9" strokeLinejoin="round" />
              </svg>
            </motion.span>
          </>
        )}

        {/* Ground contact shadow */}
        <span
          className={`absolute -bottom-[2px] h-[28%] rounded-full bg-black/50 blur-[1.2px] pointer-events-none transition-all duration-150 ${
            hopping ? 'w-[66%] opacity-40' : 'w-[86%] opacity-75'
          }`}
        />

        {/* Sculpted 3D Jewel-Stone Piece (Pure Crisp Vector SVG) */}
        <div
          style={{ width: size, height: size }}
          className="relative flex items-center justify-center"
        >
          <svg
            width={size}
            height={size}
            viewBox="0 0 64 64"
            shapeRendering="geometricPrecision"
            className="block overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id={`${uid}-dome`} cx="35%" cy="27%" r="74%">
                <stop offset="0%" stopColor={palette.highlightTop} />
                <stop offset="48%" stopColor={palette.mid} />
                <stop offset="100%" stopColor={palette.rim} />
              </radialGradient>
              <linearGradient id={`${uid}-rim`} x1="10" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="55%" stopColor="#F1F5F9" />
                <stop offset="100%" stopColor="#CBD5E1" />
              </linearGradient>
            </defs>

            {/* Golden outer selection aura when movable */}
            {highlight && (
              <circle cx="32" cy="32" r="30.5" fill="none" stroke="#FFF066" strokeWidth="3.5" />
            )}

            {/* Base Extrusion Lip (3D thickness) */}
            <circle cx="32" cy="35" r="27" fill={palette.rim} />

            {/* White Ceramic Rim */}
            <circle cx="32" cy="31" r="27" fill={`url(#${uid}-rim)`} />

            {/* Colored Sculpted Jewel Dome */}
            <circle cx="32" cy="31" r="22.4" fill={`url(#${uid}-dome)`} />

            {/* Inner Recessed Ring */}
            <circle
              cx="32"
              cy="31"
              r="18"
              fill="none"
              stroke={palette.ring}
              strokeOpacity="0.58"
              strokeWidth="1.5"
            />

            {/* Top Glass Specular Arc */}
            <path
              d="M17 24 C20 15, 29 12, 39 14 C30 16, 22 20, 17 24 Z"
              fill="#FFFFFF"
              fillOpacity="0.68"
            />

            {/* Crisp Airplane Emblem */}
            <g transform="translate(15 14) scale(1.42)">
              <path
                d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"
                fill={palette.rim}
                fillOpacity="0.5"
                transform="translate(0, 0.9)"
              />
              <path
                d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"
                fill="#FFFFFF"
              />
            </g>
          </svg>
        </div>

        {/* Stack count / shield lock badge for paired safe stones */}
        {stackCount > 1 && (
          <span
            className={`absolute -top-1 -right-1 min-w-[13px] h-[13px] px-0.5 rounded-full border text-[7.5px] font-black leading-none flex items-center justify-center shadow z-40 tabular-nums ${
              locked
                ? 'bg-amber-400 border-[#78350F] text-[#451a03]'
                : 'bg-slate-900 border-white text-white'
            }`}
          >
            {locked ? `🛡${stackCount}` : stackCount}
          </span>
        )}
      </div>
    );
  }
);
