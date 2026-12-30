import React from 'react';
import { Crown, Sparkles } from 'lucide-react';

/**
 * Royal Purple Palace Arch & Golden Lanterns Top Canopy
 * Appears smoothly at the top of Home, Messages, Search, and Profile ("أنا") screens.
 */
export const PalaceTopCanopy: React.FC<{ heightClass?: string; idSuffix?: string }> = ({
  heightClass = 'h-32',
  idSuffix = 'main',
}) => {
  const baseHeightPx =
    heightClass === 'h-24'
      ? 96
      : heightClass === 'h-28'
        ? 112
        : heightClass === 'h-36'
          ? 144
          : heightClass === 'h-40'
            ? 160
            : 128;

  return (
    <div
      className="absolute top-0 left-0 right-0 pointer-events-none select-none overflow-hidden z-0"
      style={{
        height: `calc(${baseHeightPx}px + var(--safe-top, env(safe-area-inset-top, 0px)))`,
        WebkitMaskImage:
          'linear-gradient(to bottom, #000 0%, #000 58%, rgba(0,0,0,0.72) 76%, rgba(0,0,0,0.24) 89%, transparent 100%)',
        maskImage:
          'linear-gradient(to bottom, #000 0%, #000 58%, rgba(0,0,0,0.72) 76%, rgba(0,0,0,0.24) 89%, transparent 100%)',
      }}
      aria-hidden="true"
    >
      {/* Seamless Deep Atmospheric Royal Lavender Sky Backdrop Flowing Behind Status Bar into #F7F6FB */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, #C2AFFC 0%, #D3C5FF 28%, #E6DDFF 54%, #F2EEFD 78%, #F7F6FB 94%, rgba(247,246,251,0) 100%)',
        }}
      />

      {/* Soft 3D Overhead Royal Crown Key-Light Halo */}
      <div
        className="absolute inset-x-0 top-0 opacity-85"
        style={{
          height: `calc(8.5rem + var(--safe-top, env(safe-area-inset-top, 0px)))`,
          background:
            'radial-gradient(ellipse 76% 68% at 50% 0%, rgba(254,240,138,0.44) 0%, rgba(124,58,237,0.22) 48%, transparent 80%)',
        }}
      />

      {/* Seamless Status-Bar Extension Band: straight vertical curtain folds, lattice & lantern cords (zero distortion) */}
      <div
        className="absolute inset-x-0 top-0 overflow-hidden"
        style={{ height: 'var(--safe-top, env(safe-area-inset-top, 0px))' }}
      >
        <svg
          viewBox="0 0 430 40"
          preserveAspectRatio="none"
          className="w-full h-full block"
          fill="none"
        >
          <rect width="430" height="40" fill="#4C1D95" fillOpacity="0.38" />
          {/* Matching continuous vertical curtain folds aligned 1:1 with the canopy SVG below */}
          <path d="M36 0 V40 M108 0 V40 M180 0 V40 M250 0 V40 M322 0 V40 M394 0 V40" stroke="#FFFFFF" strokeWidth="1.6" strokeOpacity="0.28" />
          <path d="M72 0 V40 M144 0 V40 M215 0 V40 M286 0 V40 M358 0 V40" stroke="#3B0764" strokeWidth="1.4" strokeOpacity="0.16" />
          {/* Matching hanging cords for the left & right lanterns and faceted stars */}
          <line x1="48" y1="0" x2="48" y2="40" stroke="#B45309" strokeWidth="1.4" strokeOpacity="0.65" />
          <line x1="382" y1="0" x2="382" y2="40" stroke="#B45309" strokeWidth="1.4" strokeOpacity="0.65" />
          <line x1="108" y1="0" x2="108" y2="40" stroke="#5B21B6" strokeWidth="1.1" strokeOpacity="0.45" />
          <line x1="322" y1="0" x2="322" y2="40" stroke="#5B21B6" strokeWidth="1.1" strokeOpacity="0.45" />
        </svg>
      </div>

      {/* 3D Volumetric Royal Palace Architecture, Beveled Arch & Faceted Lanterns (unstretched, positioned cleanly below status bar) */}
      <svg
        viewBox="0 0 430 140"
        preserveAspectRatio="none"
        className="absolute inset-x-0 w-full"
        style={{
          top: 'var(--safe-top, env(safe-area-inset-top, 0px))',
          height: `${baseHeightPx}px`,
        }}
        fill="none"
      >
      <defs>
        {/* Smooth Vertical Alpha Feather Mask so Architecture Dissolves Naturally */}
        <linearGradient id={`canopyFadeGrad-${idSuffix}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="48%" stopColor="#FFFFFF" stopOpacity="1" />
          <stop offset="70%" stopColor="#FFFFFF" stopOpacity="0.62" />
          <stop offset="86%" stopColor="#FFFFFF" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <mask id={`canopyFadeMask-${idSuffix}`}>
          <rect x="0" y="0" width="430" height="140" fill={`url(#canopyFadeGrad-${idSuffix})`} />
        </mask>

        {/* Subtle 8-Pointed Geometric Lattice */}
        <pattern
          id={`arabesque-top-${idSuffix}`}
          width="34"
          height="34"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M17 2L20.5 13.5L32 17L20.5 20.5L17 32L13.5 20.5L2 17L13.5 13.5Z"
            stroke="#5B21B6"
            strokeWidth="0.65"
            opacity="0.14"
          />
          <rect
            x="11"
            y="11"
            width="12"
            height="12"
            transform="rotate(45 17 17)"
            stroke="#B45309"
            strokeWidth="0.55"
            opacity="0.14"
          />
          <circle cx="17" cy="17" r="1.7" fill="#F59E0B" opacity="0.22" />
        </pattern>

        {/* 3D Spherical Lighting for Center Grand Dome */}
        <radialGradient id={`dome3DMain-${idSuffix}`} cx="36%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
          <stop offset="42%" stopColor="#EDE9FE" stopOpacity="0.82" />
          <stop offset="78%" stopColor="#C4B5FD" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.24" />
        </radialGradient>

        {/* 3D Spherical Lighting for Side Domes */}
        <radialGradient id={`dome3DSide-${idSuffix}`} cx="34%" cy="30%" r="74%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
          <stop offset="48%" stopColor="#E4DCFF" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#A78BFA" stopOpacity="0.25" />
        </radialGradient>

        {/* 3D Cylindrical Shading for Minaret Towers */}
        <linearGradient id={`pillar3D-${idSuffix}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
          <stop offset="45%" stopColor="#DDD6FE" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.34" />
        </linearGradient>

        {/* 3D Pleated Canopy Curtain Shading */}
        <linearGradient id={`canopy3DFill-${idSuffix}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5B21B6" stopOpacity="0.34" />
          <stop offset="52%" stopColor="#7C3AED" stopOpacity="0.18" />
          <stop offset="88%" stopColor="#C4B5FD" stopOpacity="0.10" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.14" />
        </linearGradient>

        {/* 3D Embossed Metallic Gold Cornice */}
        <linearGradient id={`gold3DCornice-${idSuffix}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="35%" stopColor="#FDE047" />
          <stop offset="72%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>

        {/* 3D Jewel Cabochon Sphere */}
        <radialGradient id={`jewel3D-${idSuffix}`} cx="32%" cy="28%" r="70%">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="38%" stopColor="#FDE047" />
          <stop offset="75%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#78350F" />
        </radialGradient>

        {/* Warm Volumetric Lantern Glow */}
        <radialGradient id={`lanternGlow-${idSuffix}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.95" />
          <stop offset="50%" stopColor="#FBBF24" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </radialGradient>

        {/* 3D Lantern Facets */}
        <linearGradient id={`lanternLeft-${idSuffix}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFBEB" />
          <stop offset="100%" stopColor="#FDE047" />
        </linearGradient>
        <linearGradient id={`lanternCenter-${idSuffix}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient id={`lanternRight-${idSuffix}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
      </defs>

      <g mask={`url(#canopyFadeMask-${idSuffix})`}>
        {/* Background Lattice (extended full height so fade mask dissolves it cleanly) */}
        <rect width="430" height="140" fill={`url(#arabesque-top-${idSuffix})`} />

        {/* 3D PALACE SKYLINE (Depth Layer, extended smoothly to y=140) */}
        <g>
          {/* Left & Right 3D Cylindrical Minarets */}
          <path d="M51 140 V74 L56 60 L61 74 V140 Z" fill={`url(#pillar3D-${idSuffix})`} />
          <rect x="49.5" y="74" width="13" height="2.4" rx="1.2" fill="#FFFFFF" opacity="0.7" />
          <path d="M369 140 V74 L374 60 L379 74 V140 Z" fill={`url(#pillar3D-${idSuffix})`} />
          <rect x="367.5" y="74" width="13" height="2.4" rx="1.2" fill="#FFFFFF" opacity="0.7" />

          {/* Left & Right 3D Onion Domes with Rib Highlights */}
          <g>
            <path
              d="M84 140 C84 94, 126 68, 126 53 C126 68, 168 94, 168 140 Z"
              fill={`url(#dome3DSide-${idSuffix})`}
              stroke="#FFFFFF"
              strokeWidth="0.9"
              strokeOpacity="0.65"
            />
            <path
              d="M104 138 C104 98, 124 72, 126 55"
              stroke="#FFFFFF"
              strokeWidth="1"
              strokeOpacity="0.55"
            />
            <circle cx="126" cy="49" r="2.2" fill={`url(#jewel3D-${idSuffix})`} opacity="0.85" />
          </g>
          <g>
            <path
              d="M262 140 C262 94, 304 68, 304 53 C304 68, 346 94, 346 140 Z"
              fill={`url(#dome3DSide-${idSuffix})`}
              stroke="#FFFFFF"
              strokeWidth="0.9"
              strokeOpacity="0.65"
            />
            <path
              d="M282 138 C282 98, 302 72, 304 55"
              stroke="#FFFFFF"
              strokeWidth="1"
              strokeOpacity="0.55"
            />
            <circle cx="304" cy="49" r="2.2" fill={`url(#jewel3D-${idSuffix})`} opacity="0.85" />
          </g>

          {/* Grand Center 3D Ribbed Palace Dome & Finial Spire */}
          <g>
            <line x1="215" y1="14" x2="215" y2="25" stroke="#B45309" strokeWidth="1.2" strokeOpacity="0.7" />
            <circle cx="215" cy="14" r="2.5" fill={`url(#jewel3D-${idSuffix})`} />
            <path
              d="M148 140 C148 76, 215 43, 215 22 C215 43, 282 76, 282 140 Z"
              fill={`url(#dome3DMain-${idSuffix})`}
              stroke="#FFFFFF"
              strokeWidth="1.1"
              strokeOpacity="0.8"
            />
            {/* 3D Dome Specular Ribs */}
            <path d="M174 138 C175 88, 204 52, 215 24" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity="0.65" />
            <path d="M256 138 C255 88, 226 52, 215 24" stroke="#7C3AED" strokeWidth="0.8" strokeOpacity="0.18" />
            {/* Recessed 3D Palace Arch Alcove */}
            <path
              d="M196 140 V93 C196 81, 215 73, 215 66 C215 73, 234 81, 234 93 V140"
              fill="#7C3AED"
              fillOpacity="0.08"
              stroke="#6D28D9"
              strokeWidth="0.9"
              strokeOpacity="0.25"
            />
          </g>
        </g>

      {/* 3D SCULPTED ROYAL ARCH CANOPY & CORNICE (Foreground Relief Layer) */}
      <g>
        {/* Drop Shadow Cast onto Domes Behind */}
        <path
          d="M0 44.5 Q36 63.5 72 43.5 Q108 23.5 144 41.5 Q180 59.5 215 36.5 Q250 59.5 286 41.5 Q322 23.5 358 43.5 Q394 63.5 430 44.5"
          stroke="#3B0764"
          strokeWidth="5"
          strokeOpacity="0.15"
          fill="none"
        />

        {/* Pleated Canopy Curtain Body */}
        <path
          d="M0 40 Q36 58 72 39 Q108 20 144 37 Q180 54 215 32 Q250 54 286 37 Q322 20 358 39 Q394 58 430 40 L430 0 L0 0 Z"
          fill={`url(#canopy3DFill-${idSuffix})`}
        />

        {/* Subtle Vertical Curtain Fold Highlights */}
        <path d="M36 0 L36 48 M108 0 L108 28 M180 0 L180 44 M250 0 L250 44 M322 0 L322 28 M394 0 L394 48" stroke="#FFFFFF" strokeWidth="1.6" strokeOpacity="0.26" />
        <path d="M72 0 L72 38 M144 0 L144 36 M215 0 L215 31 M286 0 L286 36 M358 0 L358 38" stroke="#4C1D95" strokeWidth="1.4" strokeOpacity="0.14" />

        {/* 3D Extruded Golden Molding Rim (Dark Bronze Under-Bevel + Gold Core + Specular Crest) */}
        <path
          d="M0 41.8 Q36 59.8 72 40.8 Q108 21.8 144 38.8 Q180 55.8 215 33.8 Q250 55.8 286 38.8 Q322 21.8 358 40.8 Q394 59.8 430 41.8"
          stroke="#78350F"
          strokeWidth="3.2"
          strokeOpacity="0.45"
          fill="none"
        />
        <path
          d="M0 40 Q36 58 72 39 Q108 20 144 37 Q180 54 215 32 Q250 54 286 37 Q322 20 358 39 Q394 58 430 40"
          stroke={`url(#gold3DCornice-${idSuffix})`}
          strokeWidth="3.2"
          fill="none"
        />
        <path
          d="M0 38.6 Q36 56.6 72 37.6 Q108 18.6 144 35.6 Q180 52.6 215 30.6 Q250 52.6 286 35.6 Q322 18.6 358 37.6 Q394 56.6 430 38.6"
          stroke="#FFFBEB"
          strokeWidth="1"
          strokeOpacity="0.9"
          fill="none"
        />

        {/* Delicate Inner Beaded Filigree + Hanging Golden Drops */}
        <path
          d="M0 47.5 Q36 65.5 72 46.5 Q108 27.5 144 44.5 Q180 61.5 215 39.5 Q250 61.5 286 44.5 Q322 27.5 358 46.5 Q394 65.5 430 47.5"
          stroke="#B45309"
          strokeWidth="1"
          strokeDasharray="2.2 4.2"
          strokeOpacity="0.45"
          fill="none"
        />

        {/* 3D Cabochon Gold & Royal Amethyst Jewels + Hanging Finials on Arch Peaks */}
        {[
          { cx: 72, cy: 39, r: 3.3, tint: 'gold' },
          { cx: 144, cy: 37, r: 3.3, tint: 'gold' },
          { cx: 215, cy: 32, r: 4.4, tint: 'center' },
          { cx: 286, cy: 37, r: 3.3, tint: 'gold' },
          { cx: 358, cy: 39, r: 3.3, tint: 'gold' },
        ].map((j, idx) => (
          <g key={idx}>
            {/* Hanging teardrop pendant under each arch peak */}
            <line x1={j.cx} y1={j.cy + j.r} x2={j.cx} y2={j.cy + j.r + 5.5} stroke="#B45309" strokeWidth="0.9" strokeOpacity="0.7" />
            <circle cx={j.cx} cy={j.cy + j.r + 7} r={j.tint === 'center' ? 2.1 : 1.5} fill={`url(#jewel3D-${idSuffix})`} stroke="#78350F" strokeWidth="0.5" />
            <circle cx={j.cx} cy={j.cy + 1.3} r={j.r + 0.7} fill="#3B0764" opacity="0.28" />
            <circle cx={j.cx} cy={j.cy} r={j.r} fill={`url(#jewel3D-${idSuffix})`} stroke="#FFFBEB" strokeWidth="0.8" />
            <circle cx={j.cx - j.r * 0.32} cy={j.cy - j.r * 0.32} r={j.r * 0.3} fill="#FFFFFF" opacity="0.95" />
          </g>
        ))}

        {/* Crisp Static 4-Point Royal Sparkle Diamonds Framing Center Crown */}
        {[
          { x: 173, y: 18, s: 3.4 },
          { x: 257, y: 18, s: 3.4 },
          { x: 138, y: 54, s: 2.5 },
          { x: 292, y: 54, s: 2.5 },
        ].map((sp, i) => (
          <path
            key={i}
            d={`M${sp.x} ${sp.y - sp.s} L${sp.x + sp.s * 0.28} ${sp.y - sp.s * 0.28} L${sp.x + sp.s} ${sp.y} L${sp.x + sp.s * 0.28} ${sp.y + sp.s * 0.28} L${sp.x} ${sp.y + sp.s} L${sp.x - sp.s * 0.28} ${sp.y + sp.s * 0.28} L${sp.x - sp.s} ${sp.y} L${sp.x - sp.s * 0.28} ${sp.y - sp.s * 0.28} Z`}
            fill="#FFFBEB"
            opacity="0.85"
          />
        ))}
      </g>

      {/* 3D HANGING HEXAGONAL GOLDEN LANTERNS */}
      {/* Left 3D Lantern */}
      <g>
        <circle cx="48" cy="52" r="21" fill={`url(#lanternGlow-${idSuffix})`} />
        <line x1="48" y1="0" x2="48" y2="31" stroke="#92400E" strokeWidth="1.4" strokeOpacity="0.8" />
        <circle cx="48" cy="31" r="2.4" fill={`url(#jewel3D-${idSuffix})`} stroke="#78350F" strokeWidth="0.5" />
        {/* 3D Stepped Dome Cap */}
        <path d="M40 37 L48 31.5 L56 37 Z" fill={`url(#gold3DCornice-${idSuffix})`} stroke="#78350F" strokeWidth="0.7" />
        <rect x="38.5" y="37" width="19" height="3" rx="1.2" fill={`url(#gold3DCornice-${idSuffix})`} stroke="#78350F" strokeWidth="0.6" />
        {/* 3-Facet Lantern Body (Lit Left, Bright Center, Shaded Right) */}
        <polygon points="40,40 44.5,40 44.5,58.5 40,58.5" fill={`url(#lanternLeft-${idSuffix})`} stroke="#92400E" strokeWidth="0.65" />
        <polygon points="44.5,40 51.5,40 51.5,58.5 44.5,58.5" fill={`url(#lanternCenter-${idSuffix})`} stroke="#B45309" strokeWidth="0.65" />
        <polygon points="51.5,40 56,40 56,58.5 51.5,58.5" fill={`url(#lanternRight-${idSuffix})`} stroke="#78350F" strokeWidth="0.65" />
        {/* Inner Flame Highlight */}
        <ellipse cx="48" cy="49.5" rx="2" ry="4" fill="#FFFFFF" opacity="0.9" />
        {/* Bottom 3D Cone & Tassel */}
        <path d="M40 58.5 H56 L48 66 Z" fill={`url(#lanternRight-${idSuffix})`} stroke="#78350F" strokeWidth="0.6" />
        <circle cx="48" cy="67.8" r="1.8" fill={`url(#jewel3D-${idSuffix})`} />
      </g>

      {/* Right 3D Lantern */}
      <g>
        <circle cx="382" cy="52" r="21" fill={`url(#lanternGlow-${idSuffix})`} />
        <line x1="382" y1="0" x2="382" y2="31" stroke="#92400E" strokeWidth="1.4" strokeOpacity="0.8" />
        <circle cx="382" cy="31" r="2.4" fill={`url(#jewel3D-${idSuffix})`} stroke="#78350F" strokeWidth="0.5" />
        <path d="M374 37 L382 31.5 L390 37 Z" fill={`url(#gold3DCornice-${idSuffix})`} stroke="#78350F" strokeWidth="0.7" />
        <rect x="372.5" y="37" width="19" height="3" rx="1.2" fill={`url(#gold3DCornice-${idSuffix})`} stroke="#78350F" strokeWidth="0.6" />
        <polygon points="374,40 378.5,40 378.5,58.5 374,58.5" fill={`url(#lanternLeft-${idSuffix})`} stroke="#92400E" strokeWidth="0.65" />
        <polygon points="378.5,40 385.5,40 385.5,58.5 378.5,58.5" fill={`url(#lanternCenter-${idSuffix})`} stroke="#B45309" strokeWidth="0.65" />
        <polygon points="385.5,40 390,40 390,58.5 385.5,58.5" fill={`url(#lanternRight-${idSuffix})`} stroke="#78350F" strokeWidth="0.65" />
        <ellipse cx="382" cy="49.5" rx="2" ry="4" fill="#FFFFFF" opacity="0.9" />
        <path d="M374 58.5 H390 L382 66 Z" fill={`url(#lanternRight-${idSuffix})`} stroke="#78350F" strokeWidth="0.6" />
        <circle cx="382" cy="67.8" r="1.8" fill={`url(#jewel3D-${idSuffix})`} />
      </g>

      {/* 3D FACETED HANGING STARS */}
      {[108, 322].map((sx) => (
        <g key={sx}>
          <line x1={sx} y1="0" x2={sx} y2="19" stroke="#92400E" strokeWidth="1" strokeOpacity="0.65" />
          {/* Drop Shadow */}
          <path
            d={`M${sx} 19.5 L${sx + 2.4} 24.4 L${sx + 7.8} 25.2 L${sx + 3.9} 29 L${sx + 4.8} 34.4 L${sx} 31.8 L${sx - 4.8} 34.4 L${sx - 3.9} 29 L${sx - 7.8} 25.2 L${sx - 2.4} 24.4 Z`}
            fill="#4C1D95"
            opacity="0.22"
          />
          {/* Left Bright Facet Half */}
          <path
            d={`M${sx} 18 L${sx} 30.3 L${sx - 4.8} 32.9 L${sx - 3.9} 27.5 L${sx - 7.8} 23.7 L${sx - 2.4} 22.9 Z`}
            fill="#FEF08A"
          />
          {/* Right Shaded Gold Facet Half */}
          <path
            d={`M${sx} 18 L${sx + 2.4} 22.9 L${sx + 7.8} 23.7 L${sx + 3.9} 27.5 L${sx + 4.8} 32.9 L${sx} 30.3 Z`}
            fill="#D97706"
          />
          <path
            d={`M${sx} 18 L${sx + 2.4} 22.9 L${sx + 7.8} 23.7 L${sx + 3.9} 27.5 L${sx + 4.8} 32.9 L${sx} 30.3 L${sx - 4.8} 32.9 L${sx - 3.9} 27.5 L${sx - 7.8} 23.7 L${sx - 2.4} 22.9 Z`}
            stroke="#FFFBEB"
            strokeWidth="0.65"
            fill="none"
          />
        </g>
      ))}
      </g>
    </svg>
  </div>
  );
};

/**
 * Sculpted 3D Warm Gold & Royal Purple Rimmed Circular Medallion
 */
export const EmeraldGoldCircleIcon: React.FC<{
  children: React.ReactNode;
  badge?: number;
}> = ({ children, badge }) => (
  <div className="relative shrink-0">
    <div
      className="w-12 h-12 rounded-full p-[3px] border border-[#FFFBEB]/85 border-b-[3px] border-b-[#78350F] shadow-[0_3px_0_rgba(120,53,15,0.34),0_6px_14px_rgba(91,33,182,0.22),inset_0_1px_0_rgba(255,255,255,0.85)] flex items-center justify-center"
      style={{
        background: 'linear-gradient(155deg, #FFFBEB 0%, #FDE047 26%, #D97706 68%, #78350F 100%)',
      }}
    >
      <div
        className="w-full h-full rounded-full p-[2px] flex items-center justify-center shadow-[inset_0_2px_4px_rgba(28,8,64,0.65)]"
        style={{
          background: 'linear-gradient(180deg, #5B21B6 0%, #2E1065 100%)',
        }}
      >
        <div
          className="w-full h-full rounded-full flex items-center justify-center text-white shadow-[inset_0_2px_4px_rgba(255,255,255,0.5),inset_0_-3px_5px_rgba(120,53,15,0.65)] relative overflow-hidden"
          style={{
            background: 'radial-gradient(circle at 34% 24%, #FFFBEB 0%, #FDE047 26%, #F59E0B 60%, #92400E 100%)',
          }}
        >
          <div className="absolute top-[1.5px] inset-x-1.5 h-[38%] rounded-full bg-gradient-to-b from-white/75 to-white/5 pointer-events-none" />
          <div className="relative z-10 drop-shadow-[0_1.5px_2px_rgba(120,53,15,0.68)]">{children}</div>
        </div>
      </div>
    </div>
    {badge !== undefined && badge > 0 && (
      <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-b from-[#F87171] to-[#DC2626] border-[1.5px] border-white text-white text-[10px] font-black flex items-center justify-center shadow-[0_2px_4px_rgba(185,28,28,0.45)] tabular-nums">
        {badge > 99 ? '99+' : badge}
      </span>
    )}
  </div>
);

/**
 * 3D Royal Gold & Velvet Stage Feature Arch Frame for Home 3 Cards (قائمة الغرف | قائمة CP | عائلة)
 */
export const GoldenThroneFeatureCard: React.FC<{
  title: string;
  ribbonGradient: string;
  stageGradient: string;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ title, ribbonGradient, stageGradient, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className="relative h-[118px] sm:h-[126px] w-full rounded-2xl p-[3px] border border-[#FFFBEB]/90 border-b-[4px] border-b-[#78350F] shadow-[0_4px_0_rgba(120,53,15,0.34),0_8px_18px_rgba(76,29,149,0.24),inset_0_1px_0_rgba(255,255,255,0.92)] active:translate-y-[2px] active:scale-[0.98] transition-all cursor-pointer overflow-hidden group text-center"
    style={{
      background: 'linear-gradient(170deg, #FFFBEB 0%, #FDE047 22%, #D97706 60%, #78350F 100%)',
    }}
  >
    {/* Inner 3D Recessed Stage with Royal Gold Hairline Ring */}
    <div
      className={`w-full h-full rounded-[13px] bg-gradient-to-b ${stageGradient} border border-[#FDE047]/35 relative overflow-hidden flex flex-col items-center justify-between py-2 px-1.5 shadow-[inset_0_3px_10px_rgba(0,0,0,0.48),inset_0_-2px_6px_rgba(255,255,255,0.12)]`}
    >
      {/* Overhead 3D Stage Spotlight & Curved Glass Specular Arc */}
      <div
        className="absolute inset-0 opacity-45 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 26%, rgba(254,243,199,0.58) 0%, rgba(255,255,255,0.08) 42%, transparent 74%)',
        }}
      />
      <div className="pointer-events-none absolute top-[2px] inset-x-2 h-[32%] rounded-t-[11px] bg-gradient-to-b from-white/22 to-transparent" />

      {/* 3D Royal Top Crown Ribbon */}
      <div
        className={`relative z-10 px-2.5 py-0.5 rounded-full bg-gradient-to-b ${ribbonGradient} border border-[#FEF3C7]/90 border-b-[2px] border-b-black/45 shadow-[0_2px_5px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.55)] flex items-center gap-1 max-w-full overflow-hidden`}
      >
        <span className="pointer-events-none absolute top-[1px] inset-x-1 h-[40%] rounded-full bg-gradient-to-b from-white/35 to-transparent" />
        <Crown size={10} className="relative z-10 text-[#FDE68A] fill-[#FDE68A] shrink-0 drop-shadow-xs" />
        <span className="relative z-10 text-white font-black text-[10.5px] sm:text-xs truncate drop-shadow-xs">
          {title}
        </span>
      </div>

      {/* Podium / Avatars Content */}
      <div className="relative z-10 w-full flex-1 flex items-end justify-center pt-1 drop-shadow-[0_3px_4px_rgba(0,0,0,0.4)]">
        {children}
      </div>

      {/* 3D Extruded Gold Pedestal Step */}
      <div
        className="w-[92%] h-3 rounded-t-md border-t border-[#FFFBEB]/95 border-b-[2px] border-b-[#5C2604] mt-0.5 shrink-0 shadow-[0_2px_6px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(255,255,255,0.65)]"
        style={{
          background: 'linear-gradient(180deg, #FEF08A 0%, #F59E0B 48%, #92400E 100%)',
        }}
      />
    </div>
  </button>
);

/**
 * Ornate 3D Luxury Gold & Royal Purple Winged Room Frame for Top 2 Featured Rooms
 */
export const TopRoomWingedFrame: React.FC<{
  rank: 1 | 2;
  children: React.ReactNode;
}> = ({ rank, children }) => {
  const isFirst = rank === 1;
  return (
    <div
      className={`relative rounded-2xl p-[3px] border overflow-visible transition-transform duration-200 shadow-md ${
        isFirst
          ? 'border-[#FFFBEB] shadow-[0_4px_14px_rgba(217,119,6,0.22),inset_0_1px_0_rgba(255,255,255,0.9)]'
          : 'border-[#F5F3FF] shadow-[0_4px_14px_rgba(109,40,217,0.18),inset_0_1px_0_rgba(255,255,255,0.9)]'
      }`}
      style={{
        background: isFirst
          ? 'linear-gradient(135deg, #FFFBEB 0%, #FDE047 30%, #D97706 70%, #92400E 100%)'
          : 'linear-gradient(135deg, #FFFFFF 0%, #DDD6FE 30%, #7C3AED 70%, #4C1D95 100%)',
      }}
    >
      {/* Top 3D Crown Crest Badge (#1 or #2) */}
      <div
        className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 px-3.5 py-0.5 rounded-full border shadow-[0_3px_8px_rgba(0,0,0,0.3)] flex items-center gap-1 overflow-hidden"
        style={{
          background: isFirst
            ? 'linear-gradient(180deg, #FEF08A 0%, #F59E0B 52%, #B45309 100%)'
            : 'linear-gradient(180deg, #DDD6FE 0%, #7C3AED 52%, #4C1D95 100%)',
          borderColor: isFirst ? '#FFFBEB' : '#F5F3FF',
        }}
      >
        <span className="pointer-events-none absolute top-[1px] inset-x-1 h-[40%] rounded-full bg-gradient-to-b from-white/55 to-transparent" />
        <Crown size={11} className="relative z-10 text-white fill-white drop-shadow-xs" />
        <span className="relative z-10 text-[10px] font-black text-white tabular-nums drop-shadow">
          {rank}
        </span>
      </div>

      <div className="rounded-[14px] overflow-hidden bg-[#0D0A18] relative">
        {children}
      </div>
    </div>
  );
};

/**
 * Rich SVG Treasure Coins Bag Illustration for Profile "المحفظة" Banner
 */
export const WalletTreasureIllustration: React.FC = () => (
  <svg width="72" height="54" viewBox="0 0 80 60" fill="none" aria-hidden="true" className="shrink-0 drop-shadow-md">
    <defs>
      <radialGradient id="bagGold" cx="38%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#FFF7BE" />
        <stop offset="45%" stopColor="#F5B82E" />
        <stop offset="100%" stopColor="#B86E06" />
      </radialGradient>
      <linearGradient id="coinShine" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FFF9CE" />
        <stop offset="50%" stopColor="#FBBF24" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
    </defs>
    {/* Sparkles */}
    <path d="M12 14L13.5 18L17.5 19.5L13.5 21L12 25L10.5 21L6.5 19.5L10.5 18Z" fill="#FFFDF0" />
    <path d="M68 10L69 13L72 14L69 15L68 18L67 15L64 14L67 13Z" fill="#FFFDF0" />
    {/* Gold Treasure Sack */}
    <path d="M34 10 C32 6, 48 6, 46 10 L43 17 H37 Z" fill="url(#bagGold)" stroke="#9A5B04" strokeWidth="1" />
    <path
      d="M36 17 C24 22, 20 38, 24 48 C27 54, 53 54, 56 48 C60 38, 56 22, 44 17 Z"
      fill="url(#bagGold)"
      stroke="#9A5B04"
      strokeWidth="1.2"
    />
    <rect x="35" y="15.5" width="10" height="3" rx="1.5" fill="#B45309" />
    <text x="40" y="40" textAnchor="middle" fill="#854D0E" fontSize="14" fontWeight="900">
      $
    </text>
    {/* Stacked Gold Coins */}
    <ellipse cx="22" cy="50" rx="8" ry="3.2" fill="url(#coinShine)" stroke="#92400E" strokeWidth="0.8" />
    <ellipse cx="22" cy="47" rx="8" ry="3.2" fill="url(#coinShine)" stroke="#92400E" strokeWidth="0.8" />
    <ellipse cx="56" cy="51" rx="9" ry="3.4" fill="url(#coinShine)" stroke="#92400E" strokeWidth="0.8" />
    <ellipse cx="56" cy="47.5" rx="9" ry="3.4" fill="url(#coinShine)" stroke="#92400E" strokeWidth="0.8" />
    <ellipse cx="40" cy="53" rx="10" ry="3.5" fill="url(#coinShine)" stroke="#92400E" strokeWidth="0.8" />
  </svg>
);

/**
 * Sculpted 3D Royal Purple & Warm Gold Bottom Navigation Medallion Icon
 */
export const BottomNavMedallion: React.FC<{
  type: 'home' | 'moments' | 'messages' | 'profile';
  active: boolean;
}> = ({ type, active }) => (
  <div
    className={`relative w-10 h-10 rounded-2xl p-[2.5px] transition-transform duration-200 ease-out flex items-center justify-center ${
      active
        ? 'scale-105 -translate-y-0.5 border border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/40 border-b-[3px] border-b-[#78350F] shadow-[0_4px_0_rgba(120,53,15,0.38),0_6px_14px_rgba(245,158,11,0.38),inset_0_1px_0_rgba(255,255,255,0.92)]'
        : 'scale-95 bg-gradient-to-b from-[#FFFFFF] via-[#F3EEFF] to-[#DDD6FE] border border-[#FFFBEB]/80 border-b-[3px] border-b-[#A78BFA] shadow-[0_2.5px_0_rgba(124,58,237,0.22),0_3px_8px_rgba(91,33,182,0.12),inset_0_1px_0_rgba(255,255,255,0.95)]'
    }`}
    style={
      active
        ? {
            background:
              'linear-gradient(160deg, #FFFBEB 0%, #FDE047 26%, #F59E0B 66%, #92400E 100%)',
          }
        : undefined
    }
  >
    {/* Inner 3D Recessed Royal Amethyst Gem Face */}
    <div
      className="relative w-full h-full rounded-[11px] flex items-center justify-center overflow-hidden shadow-[inset_0_2px_5px_rgba(20,5,50,0.58),inset_0_-1px_1px_rgba(255,255,255,0.3)]"
      style={{
        background: active
          ? 'radial-gradient(circle at 32% 22%, #C084FC 0%, #7C3AED 48%, #3B0764 100%)'
          : 'radial-gradient(circle at 35% 24%, #9F85F7 0%, #6D28D9 62%, #3B0764 100%)',
      }}
    >
      {/* Top 3D Glossy Specular Dome Arc */}
      <span className="pointer-events-none absolute inset-x-1 top-[1.5px] h-[36%] rounded-t-[8px] bg-gradient-to-b from-white/65 to-white/5" />
      {/* Subtle Inner Gold Hairline Frame on Active State */}
      {active && (
        <span className="pointer-events-none absolute inset-[1px] rounded-[10px] border border-[#FEF08A]/45" />
      )}

      {type === 'home' && (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="relative z-10">
          <defs>
            <linearGradient id={`nav-home-${active ? 'a' : 'i'}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="60%" stopColor="#FEF3C7" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
          </defs>
          {/* Side Palace Towers */}
          <path d="M4 13.5L7.5 11.2V20.5H4V13.5ZM20 13.5L16.5 11.2V20.5H20V13.5Z" fill="#FDE68A" opacity="0.9" />
          {/* Main 3D Shaded Dome */}
          <path
            d="M12 2.5C9.2 5.6 6.8 8 6.8 11.5V20.5H17.2V11.5C17.2 8 14.8 5.6 12 2.5Z"
            fill={`url(#nav-home-${active ? 'a' : 'i'})`}
          />
          {/* Dome Finial */}
          <circle cx="12" cy="2.3" r="1.1" fill="#FDE047" />
          {/* Shaded Royal Arch Door */}
          <path
            d="M10.2 20.5V15.8C10.2 14.8 11 14 12 14C13 14 13.8 14.8 13.8 15.8V20.5H10.2Z"
            fill={active ? '#B45309' : '#3B0764'}
          />
          {/* Golden Base Sill */}
          <rect x="3" y="19.6" width="18" height="1.8" rx="0.9" fill="#FDE047" />
        </svg>
      )}

      {type === 'moments' && (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="relative z-10">
          <defs>
            <linearGradient id={`nav-mom-${active ? 'a' : 'i'}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="58%" stopColor="#FDE68A" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
          </defs>
          {/* Main 4-Point Diamond Star */}
          <path
            d="M11.5 2.4L13.9 8.6L20.1 11L13.9 13.4L11.5 19.6L9.1 13.4L2.9 11L9.1 8.6L11.5 2.4Z"
            fill={`url(#nav-mom-${active ? 'a' : 'i'})`}
          />
          {/* Secondary Accent Sparkle */}
          <path
            d="M18.5 15.2L19.4 17.5L21.7 18.4L19.4 19.3L18.5 21.6L17.6 19.3L15.3 18.4L17.6 17.5L18.5 15.2Z"
            fill="#FDE047"
          />
          <circle cx="11.5" cy="11" r="1.7" fill={active ? '#B45309' : '#4C1D95'} opacity="0.65" />
        </svg>
      )}

      {type === 'messages' && (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="relative z-10">
          <defs>
            <linearGradient id={`nav-msg-${active ? 'a' : 'i'}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="68%" stopColor="#FDE68A" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
          </defs>
          {/* Envelope 3D Body */}
          <rect x="2.8" y="5.2" width="18.4" height="13.6" rx="3.2" fill={`url(#nav-msg-${active ? 'a' : 'i'})`} />
          {/* Lower Fold Shadow */}
          <path d="M3.5 17.5L10.2 12H13.8L20.5 17.5C20 18.3 19.2 18.8 18.2 18.8H5.8C4.8 18.8 4 18.3 3.5 17.5Z" fill="#D97706" opacity="0.28" />
          {/* Top Envelope Flap */}
          <path
            d="M3.6 6.4L12 12.6L20.4 6.4"
            stroke={active ? '#B45309' : '#4C1D95'}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Royal Wax Seal Heart/Gem */}
          <circle cx="12" cy="12.5" r="2.1" fill={active ? '#F59E0B' : '#7C3AED'} stroke="#FFFFFF" strokeWidth="0.8" />
        </svg>
      )}

      {type === 'profile' && (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="relative z-10">
          <defs>
            <linearGradient id={`nav-prof-${active ? 'a' : 'i'}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="55%" stopColor="#FEF3C7" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
          </defs>
          {/* 3D Sculpted Crescent Moon */}
          <path
            d="M14.3 4.2C10.2 5 7.2 8.6 7.2 12.8C7.2 17.4 10.9 21.1 15.5 21.1C17.2 21.1 18.7 20.6 20 19.6C16.7 19.4 14.1 16.7 14.1 13.3C14.1 10.5 15.9 8.1 18.5 7.1C17.3 5.4 15.9 4.5 14.3 4.2Z"
            fill={`url(#nav-prof-${active ? 'a' : 'i'})`}
          />
          {/* Faceted Golden Star */}
          <path
            d="M17.6 8.1L18.5 10L20.5 10.3L19 11.7L19.4 13.7L17.6 12.7L15.8 13.7L16.2 11.7L14.7 10.3L16.7 10Z"
            fill="#FDE047"
            stroke="#FFFFFF"
            strokeWidth="0.6"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  </div>
);

/**
 * Clean 3D Royal Purple & Gold Banner with Sculpted Bezel
 */
export const RoyalVoiceLoungeBanner: React.FC<{
  title: string;
  subtitle: string;
  onAction?: () => void;
  actionLabel?: string;
}> = ({ title, subtitle, onAction, actionLabel }) => (
  <div
    className="relative rounded-2xl p-[2.5px] border border-[#FFFBEB]/85 border-b-[4px] border-b-[#78350F] shadow-[0_4px_0_rgba(120,53,15,0.26),0_8px_18px_rgba(91,33,182,0.2),inset_0_1px_0_rgba(255,255,255,0.88)] overflow-hidden"
    style={{
      background: 'linear-gradient(155deg, #FFFBEB 0%, #FDE047 26%, #D97706 68%, #78350F 100%)',
    }}
  >
    <div
      className="rounded-[13px] px-4 py-3 flex items-center justify-between gap-3 relative overflow-hidden shadow-[inset_0_2px_8px_rgba(28,8,64,0.48)]"
      style={{
        background: 'linear-gradient(125deg, #2E054E 0%, #5B21B6 52%, #7C3AED 100%)',
      }}
    >
      {/* Top Gloss Highlight */}
      <div className="pointer-events-none absolute inset-x-3 top-[1.5px] h-[34%] rounded-t-[10px] bg-gradient-to-b from-white/22 to-transparent" />
      {/* Subtle Diamond Star Pattern */}
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 50%, #FDE68A 1px, transparent 1px), radial-gradient(circle at 80% 30%, #FDE68A 1px, transparent 1px)',
          backgroundSize: '26px 26px',
        }}
      />
      <div className="relative z-10 min-w-0">
        <div className="flex items-center gap-1.5">
          <Crown size={15} className="text-[#FDE68A] fill-[#FDE68A] shrink-0 drop-shadow-xs" />
          <h3 className="text-[#FEF3C7] font-black text-sm truncate drop-shadow">{title}</h3>
        </div>
        <p className="text-[#EDE9FE]/90 text-[11px] font-bold mt-0.5 truncate">{subtitle}</p>
      </div>

      {onAction && actionLabel ? (
        <button
          type="button"
          onClick={onAction}
          className="relative z-10 px-4 py-1.5 rounded-full text-xs font-black text-[#451A03] border border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/35 border-b-[3px] border-b-[#78350F] shadow-[0_3px_0_rgba(120,53,15,0.38),0_4px_10px_rgba(245,158,11,0.32),inset_0_1px_0_rgba(255,255,255,0.8)] active:translate-y-[1.5px] transition-all shrink-0 cursor-pointer overflow-hidden"
          style={{
            background: 'linear-gradient(180deg, #FFFBEB 0%, #FDE047 30%, #F59E0B 72%, #D97706 100%)',
          }}
        >
          <span className="pointer-events-none absolute top-[1.5px] inset-x-1 h-[38%] rounded-full bg-gradient-to-b from-white/70 to-white/10" />
          <span className="relative z-10">{actionLabel}</span>
        </button>
      ) : (
        <div className="relative z-10 w-10 h-10 rounded-full bg-amber-400/20 border border-amber-300/60 shadow-[inset_0_1px_2px_rgba(255,255,255,0.35)] flex items-center justify-center text-[#FDE68A] shrink-0">
          <Sparkles size={18} />
        </div>
      )}
    </div>
  </div>
);
