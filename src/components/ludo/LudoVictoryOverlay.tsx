import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { RoomGroupGamePlayer, RoomGroupGameState } from '../../types.ts';

interface RankedPlayerEntry {
  userId: number;
  name: string;
  avatar: string;
}

interface LudoVictoryOverlayProps {
  game: RoomGroupGameState;
  busy?: boolean;
  onRematch: () => void;
  onClose: () => void;
  onAutoClose: () => void;
}

const AUTO_CLOSE_SECONDS = 12;

function getPlayerProgressScore(p: RoomGroupGamePlayer): number {
  const pieces = Array.isArray(p.pieces) ? p.pieces : [];
  const finished = typeof p.finishedCount === 'number'
    ? p.finishedCount
    : pieces.filter((step) => step >= 56).length;
  const totalSteps = pieces.reduce((sum, step) => sum + (step >= 0 ? step + 1 : 0), 0);
  const outCount = pieces.filter((step) => step >= 0).length;
  return finished * 10000 + totalSteps * 10 + outCount * 5 + (Number(p.score) || 0);
}

function getTopTwoPlayers(game: RoomGroupGameState): RankedPlayerEntry[] {
  const players = Array.isArray(game.players) ? [...game.players] : [];
  const winnerIdNum = game.winnerId !== null && game.winnerId !== undefined ? Number(game.winnerId) : null;

  players.sort((a, b) => {
    const aIsWinner = winnerIdNum !== null && Number(a.userId) === winnerIdNum ? 1 : 0;
    const bIsWinner = winnerIdNum !== null && Number(b.userId) === winnerIdNum ? 1 : 0;
    if (aIsWinner !== bIsWinner) return bIsWinner - aIsWinner;
    return getPlayerProgressScore(b) - getPlayerProgressScore(a);
  });

  const ranked: RankedPlayerEntry[] = [];

  if (players[0]) {
    ranked.push({
      userId: Number(players[0].userId),
      name: players[0].name || game.winnerName || 'البطل',
      avatar: players[0].avatar || '',
    });
  } else if (game.winnerName) {
    ranked.push({
      userId: winnerIdNum ?? -1,
      name: game.winnerName,
      avatar: '',
    });
  }

  if (players[1]) {
    ranked.push({
      userId: Number(players[1].userId),
      name: players[1].name || 'المركز 2',
      avatar: players[1].avatar || '',
    });
  } else if (game.forfeitedByName) {
    ranked.push({
      userId: Number(game.forfeitedById ?? -2),
      name: game.forfeitedByName,
      avatar: game.forfeitedByAvatar || '',
    });
  }

  return ranked.slice(0, 2);
}

/** Crisp 3D faceted golden star for flanking the crown */
const FacetedStarSvg: React.FC<{ className?: string; uid: string }> = ({ className = '', uid }) => {
  const cx = 36;
  const cy = 36;
  const outerR = 32;
  const innerR = 13.5;
  const points: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const angle = (-90 + i * 36) * (Math.PI / 180);
    const r = i % 2 === 0 ? outerR : innerR;
    points.push([cx + r * Math.cos(angle), cy + r * Math.sin(angle)]);
  }
  const lightTones = ['#FFF6A8', '#FFE14D', '#FFD42A', '#FFBE12', '#F59E0B', '#D97706', '#FFCC1E', '#FDE047', '#FBBF24', '#FFF29C'];

  return (
    <svg viewBox="0 0 72 72" className={className} aria-hidden="true">
      <defs>
        <filter id={`star-glow-${uid}`} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="2" stdDeviation="2.2" floodColor="#B45309" floodOpacity="0.5" />
        </filter>
      </defs>
      <g filter={`url(#star-glow-${uid})`}>
        {points.map((pt, i) => {
          const next = points[(i + 1) % 10];
          return (
            <polygon
              key={i}
              points={`${cx},${cy} ${pt[0].toFixed(1)},${pt[1].toFixed(1)} ${next[0].toFixed(1)},${next[1].toFixed(1)}`}
              fill={lightTones[i]}
              stroke="#FFE873"
              strokeWidth="0.4"
              strokeLinejoin="round"
            />
          );
        })}
      </g>
    </svg>
  );
};

/** Circular avatar wrapped in a bespoke gold (rank 1) or silver-aqua (rank 2) laurel wreath */
const LaurelAvatar: React.FC<{
  name: string;
  avatar: string;
  variant: 'gold' | 'silver';
}> = ({ name, avatar, variant }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const isGold = variant === 'gold';

  useEffect(() => {
    setImgFailed(false);
  }, [avatar]);

  const leafGradId = isGold ? 'laurel-gold-grad' : 'laurel-silver-grad';
  const leafStroke = isGold ? '#9A5B00' : '#4A93AD';
  const ringBorder = isGold ? 'border-[#FFE86B]' : 'border-[#DDF7FF]';
  const fallbackBg = isGold
    ? 'bg-gradient-to-br from-[#92400E] to-[#D97706]'
    : 'bg-gradient-to-br from-[#0F766E] to-[#14B8A6]';

  // Left branch leaves curving upward around circle
  const leafAnglesLeft = [208, 190, 172, 152, 132, 114];
  const initial = (name || '?').trim().charAt(0).toUpperCase();

  return (
    <div className="relative w-[56px] h-[52px] shrink-0 flex items-center justify-center">
      {/* Laurel wreath SVG behind/around avatar */}
      <svg viewBox="0 0 64 58" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
        <defs>
          {isGold ? (
            <linearGradient id={leafGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFF7B0" />
              <stop offset="48%" stopColor="#FFC929" />
              <stop offset="100%" stopColor="#D97D00" />
            </linearGradient>
          ) : (
            <linearGradient id={leafGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="52%" stopColor="#C8F1FF" />
              <stop offset="100%" stopColor="#6EC1DC" />
            </linearGradient>
          )}
        </defs>

        {/* Subtle circular backing halo */}
        <circle
          cx="32"
          cy="27"
          r="20.5"
          fill={isGold ? '#FFF194' : '#E0F7FF'}
          opacity="0.32"
        />

        {/* Left curved stem */}
        <path
          d="M 32 50 C 17 48, 9 36, 12 20 C 13 14, 17 9, 20 7"
          fill="none"
          stroke={isGold ? '#E59B00' : '#8AD4EC'}
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Right curved stem */}
        <path
          d="M 32 50 C 47 48, 55 36, 52 20 C 51 14, 47 9, 44 7"
          fill="none"
          stroke={isGold ? '#E59B00' : '#8AD4EC'}
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Left laurel leaves (outer + inner pairs) */}
        {leafAnglesLeft.map((deg, idx) => {
          const rad = (deg * Math.PI) / 180;
          const x = 32 + 21 * Math.cos(rad);
          const y = 28 + 20 * Math.sin(rad);
          const rotOut = deg + 42;
          const rotIn = deg - 32;
          const scale = idx === 5 ? 0.78 : idx === 0 ? 0.85 : 1;
          return (
            <g key={`l-${idx}`}>
              <ellipse
                cx={x}
                cy={y}
                rx={5.8 * scale}
                ry={2.8 * scale}
                transform={`rotate(${rotOut} ${x} ${y})`}
                fill={`url(#${leafGradId})`}
                stroke={leafStroke}
                strokeWidth="0.45"
              />
              {idx > 0 && (
                <ellipse
                  cx={x + 2.5}
                  cy={y + 0.5}
                  rx={4.6 * scale}
                  ry={2.3 * scale}
                  transform={`rotate(${rotIn} ${x + 2.5} ${y + 0.5})`}
                  fill={`url(#${leafGradId})`}
                  stroke={leafStroke}
                  strokeWidth="0.4"
                />
              )}
            </g>
          );
        })}

        {/* Right mirrored laurel leaves */}
        <g transform="translate(64, 0) scale(-1, 1)">
          {leafAnglesLeft.map((deg, idx) => {
            const rad = (deg * Math.PI) / 180;
            const x = 32 + 21 * Math.cos(rad);
            const y = 28 + 20 * Math.sin(rad);
            const rotOut = deg + 42;
            const rotIn = deg - 32;
            const scale = idx === 5 ? 0.78 : idx === 0 ? 0.85 : 1;
            return (
              <g key={`r-${idx}`}>
                <ellipse
                  cx={x}
                  cy={y}
                  rx={5.8 * scale}
                  ry={2.8 * scale}
                  transform={`rotate(${rotOut} ${x} ${y})`}
                  fill={`url(#${leafGradId})`}
                  stroke={leafStroke}
                  strokeWidth="0.45"
                />
                {idx > 0 && (
                  <ellipse
                    cx={x + 2.5}
                    cy={y + 0.5}
                    rx={4.6 * scale}
                    ry={2.3 * scale}
                    transform={`rotate(${rotIn} ${x + 2.5} ${y + 0.5})`}
                    fill={`url(#${leafGradId})`}
                    stroke={leafStroke}
                    strokeWidth="0.4"
                  />
                )}
              </g>
            );
          })}
        </g>

        {/* Bottom crossed laurel knot */}
        <path
          d="M 24 49 Q 32 45 40 49 Q 32 53 24 49 Z"
          fill={`url(#${leafGradId})`}
          stroke={leafStroke}
          strokeWidth="0.5"
        />
        <circle
          cx="32"
          cy="49"
          r="2.4"
          fill={isGold ? '#FFF5A8' : '#FFFFFF'}
          stroke={leafStroke}
          strokeWidth="0.45"
        />
      </svg>

      {/* Avatar circle */}
      <div
        className={`relative z-10 w-[36px] h-[36px] -mt-[3px] rounded-full overflow-hidden border-[2px] ${ringBorder} shadow-[0_2px_6px_rgba(0,0,0,0.35)] ${fallbackBg} flex items-center justify-center`}
      >
        {avatar && !imgFailed ? (
          <img
            src={avatar}
            alt={name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-white font-black text-sm" data-no-translate="true">
            {initial}
          </span>
        )}
      </div>
    </div>
  );
};

/** Golden hanging medal with orange-red striped V-ribbon and bold rank numeral */
const RankMedalSvg: React.FC<{ rank: 1 | 2 }> = ({ rank }) => (
  <svg viewBox="0 0 46 52" className="w-[42px] h-[48px] shrink-0 drop-shadow-[0_2px_3px_rgba(120,40,0,0.45)]" aria-hidden="true">
    <defs>
      <linearGradient id={`medal-rim-${rank}`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFF7B2" />
        <stop offset="45%" stopColor="#FFD029" />
        <stop offset="100%" stopColor="#DC7200" />
      </linearGradient>
      <linearGradient id={`medal-face-${rank}`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#FFE96E" />
        <stop offset="60%" stopColor="#FFB81C" />
        <stop offset="100%" stopColor="#E68200" />
      </linearGradient>
      <linearGradient id={`ribbon-left-${rank}`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FF9600" />
        <stop offset="100%" stopColor="#D93B00" />
      </linearGradient>
    </defs>

    {/* V-shaped hanging ribbon */}
    <polygon points="8,2 18,2 25,18 16,18" fill={`url(#ribbon-left-${rank})`} />
    <polygon points="12,2 15,2 22,18 19,18" fill="#FFE066" opacity="0.6" />
    <polygon points="38,2 28,2 21,18 30,18" fill="#EA4C00" />
    <polygon points="34,2 31,2 24,18 27,18" fill="#FFD94D" opacity="0.55" />

    {/* Outer gold rim */}
    <circle cx="23" cy="32" r="17.5" fill={`url(#medal-rim-${rank})`} stroke="#B85300" strokeWidth="1" />
    {/* Recessed warm shadow ring */}
    <circle cx="23" cy="32" r="14" fill="#B84B00" opacity="0.72" />
    {/* Bright inner face */}
    <circle cx="23" cy="32" r="12.2" fill={`url(#medal-face-${rank})`} />
    {/* Top specular highlight arc */}
    <path d="M 14.5 27 A 10.5 10.5 0 0 1 31.5 27" fill="none" stroke="#FFFCE0" strokeWidth="1.4" strokeLinecap="round" opacity="0.75" />

    {/* Bold rank number */}
    <text
      x="23"
      y="38.2"
      textAnchor="middle"
      fill="#9A2A00"
      fontSize="19"
      fontWeight="900"
      fontFamily="'Arial Black', 'Cairo', sans-serif"
      style={{ fontVariantNumeric: 'tabular-nums' }}
    >
      {rank}
    </text>
  </svg>
);

const argyleGoldStyle: React.CSSProperties = {
  backgroundImage: `
    linear-gradient(45deg, rgba(255, 224, 77, 0.25) 25%, transparent 25%),
    linear-gradient(-45deg, rgba(255, 224, 77, 0.25) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, rgba(255, 224, 77, 0.25) 75%),
    linear-gradient(-45deg, transparent 75%, rgba(255, 224, 77, 0.25) 75%),
    linear-gradient(180deg, #FFC814 0%, #FFA300 50%, #F07B00 100%)
  `,
  backgroundSize: '26px 26px, 26px 26px, 26px 26px, 26px 26px, 100% 100%',
  backgroundPosition: '0 0, 0 13px, 13px -13px, -13px 0px, 0 0',
};

const argyleTealStyle: React.CSSProperties = {
  backgroundImage: `
    linear-gradient(45deg, rgba(94, 255, 221, 0.18) 25%, transparent 25%),
    linear-gradient(-45deg, rgba(94, 255, 221, 0.18) 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, rgba(94, 255, 221, 0.18) 75%),
    linear-gradient(-45deg, transparent 75%, rgba(94, 255, 221, 0.18) 75%),
    linear-gradient(180deg, #1BE3AE 0%, #0EC49B 52%, #099D81 100%)
  `,
  backgroundSize: '26px 26px, 26px 26px, 26px 26px, 26px 26px, 100% 100%',
  backgroundPosition: '0 0, 0 13px, 13px -13px, -13px 0px, 0 0',
};

export const LudoVictoryOverlay: React.FC<LudoVictoryOverlayProps> = ({
  game,
  busy = false,
  onRematch,
  onClose,
  onAutoClose,
}) => {
  const [closeCountdown, setCloseCountdown] = useState(AUTO_CLOSE_SECONDS);
  const hasAutoClosedRef = useRef(false);
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const topTwo = useMemo(() => getTopTwoPlayers(game), [game]);

  useEffect(() => {
    hasAutoClosedRef.current = false;
    setCloseCountdown(AUTO_CLOSE_SECONDS);
    const id = setInterval(() => {
      if (busyRef.current) return;
      setCloseCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [game.id, game.winnerId, game.turnStartedAt]);

  useEffect(() => {
    if (closeCountdown === 0 && !busy && !hasAutoClosedRef.current) {
      hasAutoClosedRef.current = true;
      onAutoClose();
    }
  }, [closeCountdown, busy, onAutoClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="absolute inset-0 z-50 flex items-center justify-center px-4 py-3 bg-[#06241B]/93 select-none overflow-hidden rounded-t-[24px]"
      dir="ltr"
      onClick={(e) => e.stopPropagation()}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.88, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94 }}
        transition={{ type: 'spring', stiffness: 290, damping: 22 }}
        className="relative w-full max-w-[338px] flex flex-col items-center"
      >
        {/* Top Celebration Centerpiece: Rays + Confetti + Crown + 3D Stars + Congratulations Banner */}
        <div className="relative w-full h-[186px] flex items-end justify-center pointer-events-none">
          {/* Radiating golden sunburst rays behind crown & ribbon */}
          <div className="absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 w-[310px] h-[310px] overflow-hidden rounded-full">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 36, repeat: Infinity, ease: 'linear' }}
              className="w-full h-full"
              style={{
                background:
                  'repeating-conic-gradient(from 0deg, rgba(255,238,140,0.42) 0deg 8deg, rgba(255,210,70,0.02) 8deg 18deg)',
                WebkitMaskImage:
                  'radial-gradient(circle, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.68) 38%, rgba(0,0,0,0) 72%)',
                maskImage:
                  'radial-gradient(circle, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.68) 38%, rgba(0,0,0,0) 72%)',
              }}
            />
          </div>

          {/* Warm golden core bloom behind crown */}
          <div
            className="absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 w-[210px] h-[160px] rounded-full opacity-75"
            style={{
              background:
                'radial-gradient(circle, rgba(255,234,130,0.65) 0%, rgba(255,180,30,0.22) 48%, rgba(255,150,0,0) 76%)',
            }}
          />

          {/* Floating confetti spirals, shards & sparkling stars */}
          <svg
            viewBox="0 0 380 210"
            className="absolute -top-6 left-1/2 -translate-x-1/2 w-[380px] h-[210px] overflow-visible"
            aria-hidden="true"
          >
            {/* Left gold curled ribbon */}
            <motion.path
              d="M 88 2 C 74 14, 96 26, 82 40 C 70 50, 88 60, 79 70"
              fill="none"
              stroke="#FFD538"
              strokeWidth="4.2"
              strokeLinecap="round"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1, duration: 0.45 }}
            />
            {/* Mid-left orange-gold S-ribbon */}
            <motion.path
              d="M 74 78 C 88 72, 92 92, 102 88 C 112 84, 110 70, 122 72"
              fill="none"
              stroke="#FFBE1A"
              strokeWidth="4.5"
              strokeLinecap="round"
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.14, duration: 0.4 }}
            />
            {/* Top-center gold spiral */}
            <motion.path
              d="M 152 4 C 142 12, 166 16, 158 26 C 150 36, 174 34, 168 44"
              fill="none"
              stroke="#FFE46B"
              strokeWidth="4"
              strokeLinecap="round"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08, duration: 0.45 }}
            />
            {/* Top-right gold spiral */}
            <motion.path
              d="M 224 8 C 236 14, 214 24, 224 34 C 234 44, 216 50, 224 58"
              fill="none"
              stroke="#FFD538"
              strokeWidth="4"
              strokeLinecap="round"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12, duration: 0.45 }}
            />
            {/* Right green/emerald ribbon curl */}
            <motion.path
              d="M 284 44 C 296 36, 294 56, 286 64 C 278 72, 292 78, 282 86"
              fill="none"
              stroke="#34D399"
              strokeWidth="4"
              strokeLinecap="round"
              initial={{ opacity: 0, x: 6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.16, duration: 0.45 }}
            />
            {/* Small gold curl near right crown tip */}
            <path
              d="M 264 62 C 276 58, 272 74, 260 80"
              fill="none"
              stroke="#FFE25E"
              strokeWidth="3.8"
              strokeLinecap="round"
            />
            {/* Colored confetti diamond/shard pieces */}
            <polygon points="108,34 118,38 114,48 104,43" fill="#38BDF8" />
            <polygon points="124,18 134,14 130,24" fill="#FDE68A" />
            <polygon points="242,18 250,24 246,32 238,26" fill="#60A5FA" />
            <polygon points="258,34 268,30 264,40" fill="#FB923C" />
            <polygon points="316,58 329,50 326,64 314,68" fill="#F59E0B" opacity="0.88" />
            <polygon points="56,36 66,42 58,50" fill="#FDE047" opacity="0.85" />
            {/* Tiny white-gold sparkles */}
            <path d="M 114 26 L 116 20 L 118 26 L 124 28 L 118 30 L 116 36 L 114 30 L 108 28 Z" fill="#FFF8C4" />
            <path d="M 262 24 L 264 19 L 266 24 L 271 26 L 266 28 L 264 33 L 262 28 L 257 26 Z" fill="#FFF8C4" />
            <path d="M 188 18 L 189.5 14 L 191 18 L 195 19.5 L 191 21 L 189.5 25 L 188 21 L 184 19.5 Z" fill="#FFFFFF" opacity="0.92" />
            <circle cx="144" cy="40" r="2.2" fill="#FFF9D2" />
            <circle cx="246" cy="48" r="2.2" fill="#FFF9D2" />
          </svg>

          {/* Left & Right 3D Faceted Golden Stars tucked behind banner */}
          <motion.div
            initial={{ scale: 0.4, opacity: 0, rotate: -20 }}
            animate={{ scale: 1, opacity: 1, rotate: -14 }}
            transition={{ delay: 0.12, type: 'spring', stiffness: 260, damping: 16 }}
            className="absolute left-[18%] bottom-[64px] w-[48px] h-[48px] z-10"
          >
            <FacetedStarSvg uid="left" className="w-full h-full" />
          </motion.div>
          <motion.div
            initial={{ scale: 0.4, opacity: 0, rotate: 20 }}
            animate={{ scale: 1, opacity: 1, rotate: 14 }}
            transition={{ delay: 0.14, type: 'spring', stiffness: 260, damping: 16 }}
            className="absolute right-[18%] bottom-[64px] w-[48px] h-[48px] z-10"
          >
            <FacetedStarSvg uid="right" className="w-full h-full" />
          </motion.div>

          {/* Main Crown + Curved Red-Orange "Congratulations" Ribbon Banner */}
          <svg
            viewBox="0 0 420 205"
            className="relative z-20 w-[328px] h-[160px] overflow-visible drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]"
            role="img"
            aria-label="Congratulations"
          >
            <defs>
              {/* Crown metallic gold gradients */}
              <linearGradient id="ludo-crown-body" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFF58E" />
                <stop offset="35%" stopColor="#FFC91F" />
                <stop offset="78%" stopColor="#F59300" />
                <stop offset="100%" stopColor="#C96400" />
              </linearGradient>
              <linearGradient id="ludo-crown-inner" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#C46A00" />
                <stop offset="100%" stopColor="#7C3200" />
              </linearGradient>
              <linearGradient id="ludo-crown-rim" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#D97A00" />
                <stop offset="28%" stopColor="#FFE866" />
                <stop offset="50%" stopColor="#FFFBD0" />
                <stop offset="74%" stopColor="#FFCA28" />
                <stop offset="100%" stopColor="#C96A00" />
              </linearGradient>
              <radialGradient id="ludo-crown-pearl" cx="35%" cy="32%" r="65%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="38%" stopColor="#FFF080" />
                <stop offset="82%" stopColor="#E69200" />
                <stop offset="100%" stopColor="#A65300" />
              </radialGradient>
              <radialGradient id="ludo-ruby-gem" cx="42%" cy="32%" r="68%">
                <stop offset="0%" stopColor="#FF9478" />
                <stop offset="32%" stopColor="#EF2E18" />
                <stop offset="75%" stopColor="#AE1308" />
                <stop offset="100%" stopColor="#690802" />
              </radialGradient>

              {/* Ribbon banner gradients */}
              <linearGradient id="ludo-ribbon-face" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FF6B00" />
                <stop offset="48%" stopColor="#E24100" />
                <stop offset="100%" stopColor="#B82A00" />
              </linearGradient>
              <linearGradient id="ludo-ribbon-tail" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#D83B00" />
                <stop offset="100%" stopColor="#8A1E00" />
              </linearGradient>
              <linearGradient id="ludo-gold-trim" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#E07D00" />
                <stop offset="22%" stopColor="#FFD942" />
                <stop offset="50%" stopColor="#FFF39A" />
                <stop offset="78%" stopColor="#FFD42A" />
                <stop offset="100%" stopColor="#CF6A00" />
              </linearGradient>
              <linearGradient id="ludo-congrats-text" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFFBE0" />
                <stop offset="55%" stopColor="#FFE88A" />
                <stop offset="100%" stopColor="#FFD038" />
              </linearGradient>

              {/* Subtle argyle diamond pattern on ribbon */}
              <pattern id="ludo-ribbon-argyle" width="24" height="24" patternUnits="userSpaceOnUse">
                <path d="M12 0 L24 12 L12 24 L0 12 Z" fill="#FFAA22" opacity="0.14" />
              </pattern>

              {/* Clip path for main ribbon face */}
              <clipPath id="ludo-ribbon-clip">
                <path d="M 48 112 Q 210 74 372 112 L 366 172 Q 210 138 54 172 Z" />
              </clipPath>
            </defs>

            {/* === CROWN === */}
            <g transform="translate(0, 6)">
              {/* Dark back interior arch for 3D depth */}
              <path
                d="M 164 95 C 154 70, 146 52, 138 38 C 156 54, 174 58, 186 44 C 194 56, 202 58, 210 24 C 218 58, 226 56, 234 44 C 246 58, 264 54, 282 38 C 274 52, 266 70, 256 95 Z"
                fill="url(#ludo-crown-inner)"
                opacity="0.78"
              />
              {/* Main front golden crown body */}
              <path
                d="M 161 95 C 150 68, 140 50, 133 34 C 152 54, 165 56, 173 28 C 180 54, 196 58, 210 18 C 224 58, 240 54, 247 28 C 255 56, 268 54, 287 34 C 280 50, 270 68, 259 95 Z"
                fill="url(#ludo-crown-body)"
                stroke="#C26A00"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              {/* Crisp center spine highlight */}
              <path
                d="M 210 20 L 210 92"
                stroke="#FFF7B0"
                strokeWidth="2.4"
                opacity="0.65"
                strokeLinecap="round"
              />
              {/* Left & right mid spine highlights */}
              <path
                d="M 173 30 L 181 88 M 247 30 L 239 88"
                stroke="#FFE97A"
                strokeWidth="1.8"
                opacity="0.58"
                strokeLinecap="round"
              />
              {/* Inner triangular bevel shadow accents */}
              <path d="M 176 58 L 194 86 L 168 88 Z" fill="#D97A00" opacity="0.28" />
              <path d="M 244 58 L 226 86 L 252 88 Z" fill="#D97A00" opacity="0.28" />

              {/* Curved golden lower crown band */}
              <path
                d="M 157 93 Q 210 81 263 93 L 260 105 Q 210 94 160 105 Z"
                fill="url(#ludo-crown-rim)"
                stroke="#B85C00"
                strokeWidth="1.1"
              />
              {/* Soft inner band crease */}
              <path d="M 162 96 Q 210 86 258 96" fill="none" stroke="#FFFAD0" strokeWidth="1.4" opacity="0.8" />

              {/* Five glossy spherical crown pearls */}
              <circle cx="132" cy="32" r="7.2" fill="url(#ludo-crown-pearl)" stroke="#B86200" strokeWidth="0.9" />
              <circle cx="172" cy="25" r="7.2" fill="url(#ludo-crown-pearl)" stroke="#B86200" strokeWidth="0.9" />
              <circle cx="210" cy="14" r="9" fill="url(#ludo-crown-pearl)" stroke="#B86200" strokeWidth="0.95" />
              <circle cx="248" cy="25" r="7.2" fill="url(#ludo-crown-pearl)" stroke="#B86200" strokeWidth="0.9" />
              <circle cx="288" cy="32" r="7.2" fill="url(#ludo-crown-pearl)" stroke="#B86200" strokeWidth="0.9" />

              {/* Central oval ruby jewel bezel + gem */}
              <ellipse cx="210" cy="74" rx="13.5" ry="15.5" fill="url(#ludo-crown-rim)" stroke="#9A4800" strokeWidth="1.2" />
              <ellipse cx="210" cy="74" rx="10" ry="12" fill="url(#ludo-ruby-gem)" />
              <ellipse cx="206.5" cy="69" rx="3.4" ry="5" fill="#FFC4B0" opacity="0.58" transform="rotate(-14 206.5 69)" />
              <circle cx="205.5" cy="66.5" r="1.8" fill="#FFFFFF" opacity="0.92" />
            </g>

            {/* === RIBBON TAILS (Left & Right) === */}
            {/* Left back fold triangle */}
            <polygon points="56,166 76,174 52,188" fill="#681200" />
            {/* Left curling tail */}
            <path
              d="M 50 124 L 18 134 C 24 148, 22 162, 10 176 L 54 190 L 58 164 Z"
              fill="url(#ludo-ribbon-tail)"
              stroke="#FFE052"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M 15 174 L 54 186" stroke="#FFC826" strokeWidth="2" opacity="0.8" />

            {/* Right back fold triangle */}
            <polygon points="364,166 344,174 368,188" fill="#681200" />
            {/* Right curling tail */}
            <path
              d="M 370 124 L 402 134 C 396 148, 398 162, 410 176 L 366 190 L 362 164 Z"
              fill="url(#ludo-ribbon-tail)"
              stroke="#FFE052"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M 405 174 L 366 186" stroke="#FFC826" strokeWidth="2" opacity="0.8" />

            {/* === MAIN CURVED BANNER === */}
            <path
              d="M 48 112 Q 210 74 372 112 L 366 172 Q 210 138 54 172 Z"
              fill="url(#ludo-ribbon-face)"
            />
            <g clipPath="url(#ludo-ribbon-clip)">
              <rect x="44" y="72" width="332" height="106" fill="url(#ludo-ribbon-argyle)" />
              {/* Subtle warm sheen under the crown */}
              <ellipse cx="210" cy="96" rx="108" ry="26" fill="#FFCA42" opacity="0.24" />
            </g>

            {/* Double gold borders along banner top & bottom contours */}
            <path
              d="M 48 112 Q 210 74 372 112"
              fill="none"
              stroke="url(#ludo-gold-trim)"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path
              d="M 52 117.5 Q 210 80.5 368 117.5"
              fill="none"
              stroke="#FFF29C"
              strokeWidth="1.3"
              opacity="0.72"
            />
            <path
              d="M 54 172 Q 210 138 366 172"
              fill="none"
              stroke="url(#ludo-gold-trim)"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path
              d="M 57 166 Q 210 133 363 166"
              fill="none"
              stroke="#FFE066"
              strokeWidth="1.2"
              opacity="0.62"
            />

            {/* "Congratulations" bold condensed cream-gold headline */}
            <text
              x="210"
              y="141"
              textAnchor="middle"
              fill="#7A1D00"
              fontSize="43"
              fontWeight="900"
              fontFamily="'Impact', 'Arial Narrow', 'Franklin Gothic Heavy', sans-serif"
              letterSpacing="0.8"
              opacity="0.6"
              transform="translate(0, 2.5)"
            >
              Congratulations
            </text>
            <text
              x="210"
              y="141"
              textAnchor="middle"
              fill="url(#ludo-congrats-text)"
              fontSize="43"
              fontWeight="900"
              fontFamily="'Impact', 'Arial Narrow', 'Franklin Gothic Heavy', sans-serif"
              letterSpacing="0.8"
            >
              Congratulations
            </text>
          </svg>
        </div>

        {/* Rank Bars: Top 1 (Gold/Orange Argyle) & Top 2 (Teal/Mint Argyle) */}
        <div className="w-full space-y-[10px] mt-1">
          {topTwo.map((player, index) => {
            const rank: 1 | 2 = index === 0 ? 1 : 2;
            const isFirst = rank === 1;
            return (
              <motion.div
                key={`${rank}-${player.userId}`}
                initial={{ opacity: 0, x: isFirst ? -28 : 28 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: isFirst ? 0.16 : 0.26, type: 'spring', stiffness: 280, damping: 24 }}
                className={`relative w-full h-[60px] rounded-[13px] p-[2.5px] ${
                  isFirst
                    ? 'bg-gradient-to-b from-[#FFF29C] via-[#FFB300] to-[#B45309] shadow-[0_6px_18px_rgba(0,0,0,0.45),0_0_18px_rgba(255,176,0,0.28)]'
                    : 'bg-gradient-to-b from-[#9BFFE8] via-[#13D3A6] to-[#047857] shadow-[0_6px_18px_rgba(0,0,0,0.45),0_0_16px_rgba(16,214,168,0.22)]'
                }`}
              >
                <div className="w-full h-full rounded-[10.5px] overflow-hidden flex items-stretch relative">
                  {/* Left solid glossy color cap */}
                  <div
                    className={`w-[50px] shrink-0 relative ${
                      isFirst
                        ? 'bg-gradient-to-b from-[#FFA400] via-[#FF8800] to-[#F06D00]'
                        : 'bg-gradient-to-b from-[#17E9B8] via-[#0CD2A3] to-[#00B48C]'
                    }`}
                  >
                    {/* Subtle vertical gloss seam */}
                    <div className="absolute top-0 bottom-0 right-0 w-[1.5px] bg-white/30" />
                    <div className="absolute inset-x-0 top-0 h-[40%] bg-gradient-to-b from-white/25 to-transparent" />
                  </div>

                  {/* Main argyle patterned content field */}
                  <div
                    className="flex-1 relative overflow-hidden flex items-center justify-end gap-2.5 pr-2 pl-3"
                    style={isFirst ? argyleGoldStyle : argyleTealStyle}
                  >
                    {/* Soft top inner glossy reflection */}
                    <div className="absolute inset-x-0 top-0 h-[36%] bg-gradient-to-b from-white/22 to-transparent pointer-events-none" />

                    {/* Player Name */}
                    <span
                      data-no-translate="true"
                      className={`relative z-10 text-white font-bold text-[15px] leading-tight truncate max-w-[146px] ${
                        isFirst
                          ? '[text-shadow:0_1px_2px_rgba(120,45,0,0.65)]'
                          : '[text-shadow:0_1px_2px_rgba(0,70,58,0.62)]'
                      }`}
                    >
                      {player.name}
                    </span>

                    {/* Avatar inside Gold / Silver Laurel Wreath */}
                    <div className="relative z-10">
                      <LaurelAvatar
                        name={player.name}
                        avatar={player.avatar}
                        variant={isFirst ? 'gold' : 'silver'}
                      />
                    </div>

                    {/* Hanging Medal "1" / "2" */}
                    <div className="relative z-10">
                      <RankMedalSvg rank={rank} />
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Bottom Glossy Golden Pill Buttons: left "مرة اخرى", right "يغلق (Xs)" */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.34, duration: 0.25 }}
          className="w-full grid grid-cols-2 gap-4 mt-4 px-1"
        >
          <button
            type="button"
            disabled={busy}
            onClick={onRematch}
            className="relative h-[46px] rounded-full overflow-hidden border-[1.5px] border-[#FFF5A6] shadow-[0_5px_16px_rgba(0,0,0,0.42),inset_0_-3px_6px_rgba(180,83,9,0.42),inset_0_2px_2px_rgba(255,255,255,0.72)] cursor-pointer active:scale-95 transition-transform disabled:opacity-65 disabled:cursor-wait flex items-center justify-center whitespace-nowrap"
            style={{
              background: 'linear-gradient(180deg, #FFE961 0%, #FFB700 54%, #FF8C00 100%)',
            }}
          >
            <span className="absolute inset-x-2 top-[2px] h-[44%] rounded-full bg-gradient-to-b from-white/60 via-white/18 to-transparent pointer-events-none" />
            <span
              dir="rtl"
              className="relative z-10 text-[#7A3500] font-black text-[16px] tracking-tight [text-shadow:0_1px_0_rgba(255,245,185,0.65)]"
            >
              مرة اخرى
            </span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="relative h-[46px] rounded-full overflow-hidden border-[1.5px] border-[#FFF5A6] shadow-[0_5px_16px_rgba(0,0,0,0.42),inset_0_-3px_6px_rgba(180,83,9,0.42),inset_0_2px_2px_rgba(255,255,255,0.72)] cursor-pointer active:scale-95 transition-transform disabled:opacity-65 disabled:cursor-wait flex items-center justify-center whitespace-nowrap"
            style={{
              background: 'linear-gradient(180deg, #FFE961 0%, #FFB700 54%, #FF8C00 100%)',
            }}
          >
            <span className="absolute inset-x-2 top-[2px] h-[44%] rounded-full bg-gradient-to-b from-white/60 via-white/18 to-transparent pointer-events-none" />
            <span
              dir="rtl"
              className="relative z-10 text-[#7A3500] font-black text-[16px] tracking-tight [text-shadow:0_1px_0_rgba(255,245,185,0.65)] tabular-nums"
            >
              يغلق ({closeCountdown}s)
            </span>
          </button>
        </motion.div>
      </motion.div>
    </motion.div>
  );
};
