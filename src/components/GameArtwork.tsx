import React, { useEffect, useId, useState } from 'react';
import appleImg from '../assets/images/cartoon_red_apple_1795045212130.jpg';
import lemonImg from '../assets/images/cartoon_fresh_lemon_1795045211472.jpg';
import strawberryImg from '../assets/images/cartoon_ripe_strawberry_1795045211721.jpg';
import mangoImg from '../assets/images/cartoon_golden_mango_1795045212555.jpg';
import watermelonImg from '../assets/images/cartoon_watermelon_slice_1795045213244.jpg';
import fishImg from '../assets/images/cartoon_roasted_fish_1795045214938.jpg';
import burgerImg from '../assets/images/cartoon_gourmet_burger_1795045215174.jpg';
import pizzaImg from '../assets/images/cartoon_pepperoni_pizza_1795045214885.jpg';
import chickenImg from '../assets/images/cartoon_roasted_chicken_1795045216050.jpg';
import fruitPlateImg from '../assets/images/cartoon_fruit_platter_1795045216282.jpg';
import meatPlateImg from '../assets/images/cartoon_feast_platter_1795045216688.jpg';
import royal77Img from '../assets/images/cartoon_royal_77_1795045216520.jpg';

export type GameFoodId =
  | 'apple'
  | 'lemon'
  | 'strawberry'
  | 'mango'
  | 'fish'
  | 'burger'
  | 'pizza'
  | 'chicken'
  | 'watermelon'
  | '77'
  | 'fruit_plate'
  | 'pizza_plate';

export const FOOD_IMAGE_MAP: Record<
  string,
  { src: string; label: string; shortGlyph: string }
> = {
  apple: { src: appleImg, label: 'تفاح أحمر', shortGlyph: 'ت' },
  lemon: { src: lemonImg, label: 'ليمون طازج', shortGlyph: 'ل' },
  strawberry: { src: strawberryImg, label: 'فراولة ناضجة', shortGlyph: 'ف' },
  mango: { src: mangoImg, label: 'مانجو ذهبي', shortGlyph: 'م' },
  watermelon: { src: watermelonImg, label: 'بطيخ طازج', shortGlyph: 'ب' },
  fish: { src: fishImg, label: 'سمكة مشوية', shortGlyph: 'س' },
  burger: { src: burgerImg, label: 'برجر فاخر', shortGlyph: 'ب' },
  pizza: { src: pizzaImg, label: 'بيتزا بيبروني', shortGlyph: 'ب' },
  chicken: { src: chickenImg, label: 'دجاج مشوي', shortGlyph: 'د' },
  fruit_plate: { src: fruitPlateImg, label: 'صحن الفواكه', shortGlyph: 'ف' },
  pizza_plate: { src: meatPlateImg, label: 'صحن الوليمة', shortGlyph: 'و' },
  '77': { src: royal77Img, label: '77 الملكية', shortGlyph: '77' },
};

interface FoodItemArtProps {
  id: string;
  className?: string;
}

export const FoodItemArt: React.FC<FoodItemArtProps> = React.memo(({ id, className = 'w-8 h-8' }) => {
  const [imgError, setImgError] = useState(false);
  const entry = FOOD_IMAGE_MAP[id];

  useEffect(() => {
    setImgError(false);
  }, [id]);

  if (!entry) return null;

  return (
    <div
      className={`relative rounded-full overflow-hidden border border-amber-300/80 shadow-[0_2px_8px_rgba(0,0,0,0.48),inset_0_1px_2px_rgba(255,255,255,0.22)] bg-[#3D122C] flex items-center justify-center ${className}`}
      style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
    >
      {!imgError ? (
        <img
          src={entry.src}
          alt={entry.label}
          referrerPolicy="no-referrer"
          draggable={false}
          decoding="async"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover scale-[1.14] select-none pointer-events-none"
        />
      ) : (
        <span className="text-[10px] font-black text-amber-200 select-none">
          {entry.shortGlyph}
        </span>
      )}
    </div>
  );
});

export const ChefBearMascot: React.FC<{ className?: string }> = React.memo(({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 100 96" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="gb-hat" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#E2E8F0" />
      </linearGradient>
      <linearGradient id="gb-apron" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#FDE047" />
        <stop offset="100%" stopColor="#EA580C" />
      </linearGradient>
    </defs>
    {/* Chef Hat */}
    <path d="M30 22 C24 14, 34 6, 43 11 C47 6, 55 6, 59 11 C68 6, 76 14, 70 22 Z" fill="url(#gb-hat)" stroke="#CBD5E1" strokeWidth="1.5" />
    <rect x="33" y="20" width="34" height="7" rx="2" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.2" />

    {/* Bear Ears */}
    <circle cx="27" cy="32" r="9.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.4" />
    <circle cx="27" cy="32" r="4.8" fill="#FDA4AF" />
    <circle cx="73" cy="32" r="9.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.4" />
    <circle cx="73" cy="32" r="4.8" fill="#FDA4AF" />

    {/* Head */}
    <ellipse cx="50" cy="46" rx="27" ry="22" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />

    {/* Happy Eyes */}
    <path d="M38 41 Q41.5 36.5 45 41" stroke="#0F172A" strokeWidth="2.8" fill="none" strokeLinecap="round" />
    <path d="M55 41 Q58.5 36.5 62 41" stroke="#0F172A" strokeWidth="2.8" fill="none" strokeLinecap="round" />

    {/* Blush */}
    <ellipse cx="32" cy="48" rx="4.2" ry="2.6" fill="#FB7185" fillOpacity="0.55" />
    <ellipse cx="68" cy="48" rx="4.2" ry="2.6" fill="#FB7185" fillOpacity="0.55" />

    {/* Snout */}
    <ellipse cx="50" cy="51" rx="10.5" ry="7.5" fill="#F1F5F9" />
    <ellipse cx="50" cy="48" rx="3.8" ry="2.4" fill="#0F172A" />
    <path d="M45 53 Q50 57.5 55 53" stroke="#0F172A" strokeWidth="2" fill="none" strokeLinecap="round" />

    {/* Gourmet Bib / Bowtie */}
    <path d="M35 64 L65 64 L61 88 L39 88 Z" fill="url(#gb-apron)" stroke="#FDE047" strokeWidth="1.3" />
    <polygon points="44,64 56,64 50,69" fill="#E11D48" />

    {/* Gold Fork & Spoon Paws */}
    <circle cx="22" cy="68" r="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
    <line x1="18" y1="53" x2="22" y2="68" stroke="#F59E0B" strokeWidth="2.6" strokeLinecap="round" />
    <line x1="15" y1="52" x2="21" y2="52" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" />

    <circle cx="78" cy="68" r="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
    <line x1="82" y1="53" x2="78" y2="68" stroke="#F59E0B" strokeWidth="2.6" strokeLinecap="round" />
    <ellipse cx="83" cy="51" rx="3" ry="4" transform="rotate(15 83 51)" fill="#FBBF24" />
  </svg>
));

export type PokerChipVariant = 'sky' | 'emerald' | 'cobalt' | 'amber' | 'crimson' | 'violet' | 'fuchsia' | 'teal' | 'obsidian';

interface RealisticPokerChipProps {
  label: string;
  variant: PokerChipVariant;
  selected?: boolean;
  className?: string;
}

const CHIP_PALETTES: Record<
  PokerChipVariant,
  {
    faceTop: string;
    faceMid: string;
    faceBot: string;
    edgeBot: string;
    stripe: string;
    ringAccent: string;
    labelColor: string;
  }
> = {
  sky: {
    faceTop: '#38BDF8',
    faceMid: '#0284C7',
    faceBot: '#075985',
    edgeBot: '#0C4A6E',
    stripe: '#FFFDF5',
    ringAccent: '#0369A1',
    labelColor: '#0C4A6E',
  },
  emerald: {
    faceTop: '#34D399',
    faceMid: '#059669',
    faceBot: '#065F46',
    edgeBot: '#064E3B',
    stripe: '#FFFDF5',
    ringAccent: '#047857',
    labelColor: '#064E3B',
  },
  cobalt: {
    faceTop: '#60A5FA',
    faceMid: '#2563EB',
    faceBot: '#1E3A8A',
    edgeBot: '#172554',
    stripe: '#FEF3C7',
    ringAccent: '#1D4ED8',
    labelColor: '#1E3A8A',
  },
  amber: {
    faceTop: '#FBBF24',
    faceMid: '#D97706',
    faceBot: '#92400E',
    edgeBot: '#78350F',
    stripe: '#FFFBEB',
    ringAccent: '#B45309',
    labelColor: '#78350F',
  },
  crimson: {
    faceTop: '#FB7185',
    faceMid: '#E11D48',
    faceBot: '#9F1239',
    edgeBot: '#881337',
    stripe: '#FFF1F2',
    ringAccent: '#BE123C',
    labelColor: '#881337',
  },
  violet: {
    faceTop: '#C084FC',
    faceMid: '#9333EA',
    faceBot: '#581C87',
    edgeBot: '#3B0764',
    stripe: '#FEF3C7',
    ringAccent: '#7E22CE',
    labelColor: '#4C1D95',
  },
  fuchsia: {
    faceTop: '#F472B6',
    faceMid: '#DB2777',
    faceBot: '#9D174D',
    edgeBot: '#831843',
    stripe: '#FFFDF5',
    ringAccent: '#BE185D',
    labelColor: '#831843',
  },
  teal: {
    faceTop: '#2DD4BF',
    faceMid: '#0D9488',
    faceBot: '#115E59',
    edgeBot: '#134E4A',
    stripe: '#FEF3C7',
    ringAccent: '#0F766E',
    labelColor: '#134E4A',
  },
  obsidian: {
    faceTop: '#475569',
    faceMid: '#1E293B',
    faceBot: '#090D16',
    edgeBot: '#020617',
    stripe: '#FDE047',
    ringAccent: '#B45309',
    labelColor: '#78350F',
  },
};

export const RealisticPokerChip: React.FC<RealisticPokerChipProps> = React.memo(({
  label,
  variant,
  selected = false,
  className = 'w-11 h-[46px]',
}) => {
  const uid = useId().replace(/:/g, '');
  const p = CHIP_PALETTES[variant];
  const fontSize = label.length >= 4 ? '10.5' : label.length === 3 ? '12' : '13';

  return (
    <svg viewBox="0 0 64 68" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`chip-face-${uid}`} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor={p.faceTop} />
          <stop offset="52%" stopColor={p.faceMid} />
          <stop offset="100%" stopColor={p.faceBot} />
        </linearGradient>
        <linearGradient id={`chip-rim-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={p.edgeBot} />
          <stop offset="28%" stopColor={p.faceBot} />
          <stop offset="50%" stopColor={p.faceMid} />
          <stop offset="72%" stopColor={p.faceBot} />
          <stop offset="100%" stopColor={p.edgeBot} />
        </linearGradient>
        <radialGradient id={`chip-inlay-${uid}`} cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#FFF8E7" />
          <stop offset="100%" stopColor="#EADBC0" />
        </radialGradient>
        <linearGradient id={`chip-gloss-${uid}`} x1="0%" y1="0%" x2="70%" y2="85%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
          <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`chip-clip-${uid}`}>
          <circle cx="32" cy="30" r="27.5" />
        </clipPath>
      </defs>

      {/* Drop shadow on table */}
      <ellipse cx="32" cy="37.5" rx="27" ry="26" fill="rgba(0,0,0,0.42)" />

      {/* Selected glowing aura ring */}
      {selected && (
        <circle
          cx="32"
          cy="30"
          r="29.5"
          fill="none"
          stroke="#FDE047"
          strokeWidth="2.5"
          strokeOpacity="0.95"
        />
      )}

      {/* 3D Stacked Clay Edge Thickness */}
      <path
        d="M 4.5 30 L 4.5 35.5 A 27.5 27.5 0 0 0 59.5 35.5 L 59.5 30 Z"
        fill={`url(#chip-rim-${uid})`}
        stroke={p.edgeBot}
        strokeWidth="0.8"
      />

      {/* Side edge stripes visible on 3D thickness */}
      <rect x="13" y="51.2" width="4.5" height="4.8" rx="0.8" fill={p.stripe} fillOpacity="0.88" />
      <rect x="29.75" y="53.6" width="4.5" height="5" rx="0.8" fill={p.stripe} fillOpacity="0.92" />
      <rect x="46.5" y="51.2" width="4.5" height="4.8" rx="0.8" fill={p.stripe} fillOpacity="0.88" />

      {/* Top Clay Body */}
      <circle
        cx="32"
        cy="30"
        r="27.5"
        fill={`url(#chip-face-${uid})`}
        stroke={selected ? '#FEF08A' : 'rgba(255,255,255,0.45)'}
        strokeWidth="1.1"
      />

      {/* 6 Authentic Vegas Composite Edge Spots */}
      <g clipPath={`url(#chip-clip-${uid})`}>
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <g key={deg} transform={`rotate(${deg} 32 30)`}>
            <polygon
              points="28.2,2.2 35.8,2.2 34.4,10.2 29.6,10.2"
              fill={p.stripe}
              fillOpacity="0.95"
            />
            <polygon
              points="30.6,2.2 33.4,2.2 33,10.2 31,10.2"
              fill={p.ringAccent}
              fillOpacity="0.35"
            />
          </g>
        ))}
      </g>

      {/* Recessed Molded Ring & Knurled Dash Collar */}
      <circle
        cx="32"
        cy="30"
        r="20.4"
        fill="none"
        stroke="rgba(255,255,255,0.42)"
        strokeWidth="0.9"
      />
      <circle
        cx="32"
        cy="30"
        r="19"
        fill="none"
        stroke="rgba(255,255,255,0.75)"
        strokeWidth="1.5"
        strokeDasharray="2.3 2.2"
      />

      {/* Outer Metallic Bevel for Pearl Center Inlay */}
      <circle
        cx="32"
        cy="30"
        r="16.2"
        fill="#D4AF37"
        stroke="rgba(0,0,0,0.28)"
        strokeWidth="0.8"
      />

      {/* Brushed Pearl-Ivory Center Medallion */}
      <circle
        cx="32"
        cy="30"
        r="14.7"
        fill={`url(#chip-inlay-${uid})`}
        stroke={p.ringAccent}
        strokeOpacity="0.45"
        strokeWidth="0.9"
      />

      {/* Top & Bottom Micro Diamond Accents */}
      <polygon points="32,18.2 33.6,20 32,21.8 30.4,20" fill={p.ringAccent} fillOpacity="0.72" />
      <polygon points="32,38.2 33.6,40 32,41.8 30.4,40" fill={p.ringAccent} fillOpacity="0.72" />

      {/* Crisp Denomination Label */}
      <text
        x="32"
        y="30.6"
        textAnchor="middle"
        dominantBaseline="central"
        fill={p.labelColor}
        fontWeight="900"
        fontSize={fontSize}
        fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
        letterSpacing="-0.4"
      >
        {label}
      </text>

      {/* Top-Left Specular Resin Sheen */}
      <ellipse
        cx="26"
        cy="21"
        rx="20"
        ry="13"
        transform="rotate(-22 26 21)"
        fill={`url(#chip-gloss-${uid})`}
        pointerEvents="none"
      />
    </svg>
  );
});

