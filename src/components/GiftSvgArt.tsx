import React, { useState } from 'react';

export type GiftEffectType =
  | 'none'
  | 'sparkle'
  | 'hearts'
  | 'fireworks'
  | 'crown_aura'
  | 'meteor'
  | 'petal_storm'
  | 'dragon_flame'
  | 'galaxy'
  | 'diamond_burst';

interface GiftSvgArtProps {
  giftId: string;
  size?: number;
  animated?: boolean;
  className?: string;
}

const GIFT_ASSET_MAP: Record<string, { src: string; animatedSrc?: string; isPitchBlackBackdrop: boolean }> = {
  // 1. الهدايا (Normal & Luxury SVGA Gifts — exclusive to `gifts` tab)
  rose_crystal: { src: '/gifts/cutout/rose_crystal.png', isPitchBlackBackdrop: false },
  coffee_dallah: { src: '/gifts/cutout/coffee_dallah.png', isPitchBlackBackdrop: false },
  golden_mic: { src: '/gifts/cutout/golden_mic.png', isPitchBlackBackdrop: false },
  music_box: { src: '/gifts/zego_musicbox.png', isPitchBlackBackdrop: false },
  cute_tiger_kiss: { src: '/gifts/svga/galaxy_star.png', isPitchBlackBackdrop: false },
  flip_flop_slap: { src: '/gifts/svga/flip_flop_slap_emoji.png', isPitchBlackBackdrop: false },
  cloud_bear: { src: '/gifts/luxury/cloud_bear.png', isPitchBlackBackdrop: false },
  balloon_arch: { src: '/gifts/svga/sovereign_crown.png', isPitchBlackBackdrop: false },
  royal_crown: { src: '/gifts/cutout/royal_crown.png', isPitchBlackBackdrop: false },
  candy_kingdom: { src: '/gifts/luxury/candy_town.png', isPitchBlackBackdrop: false },
  luxury_carriage: { src: '/gifts/luxury/horse_carriage.png', isPitchBlackBackdrop: false },
  moon_castle_wish: { src: '/gifts/luxury/moon_castle.png', isPitchBlackBackdrop: false },
  rolls_limo: { src: '/gifts/luxury/rolls_royce.png', isPitchBlackBackdrop: false },
  luxury_yacht: { src: '/gifts/luxury/luxury_yacht.png', isPitchBlackBackdrop: false },
  bugatti_supercar: { src: '/gifts/luxury/bugatti_chiron.png', isPitchBlackBackdrop: false },
  lucky_tiger: { src: '/gifts/svga/lion_king.png', isPitchBlackBackdrop: false },
  golden_lion: { src: '/gifts/svga/lion_king.png', isPitchBlackBackdrop: false },
  private_jet: { src: '/gifts/luxury/stealth_jet.png', isPitchBlackBackdrop: false },
  deep_sea_whale: { src: '/gifts/luxury/ocean_whale.png', isPitchBlackBackdrop: false },
  imperial_castle: { src: '/gifts/luxury/dream_castle.png', isPitchBlackBackdrop: false },
  cyber_dragon: { src: '/gifts/cutout/cyber_dragon.png', isPitchBlackBackdrop: false },
  cruiser_moto_gift: { src: '/gifts/luxury/cruiser_moto.png', isPitchBlackBackdrop: false },
  golden_money_tree: { src: '/gifts/luxury/money_tree.png', isPitchBlackBackdrop: false },
  angel_wings_gift: { src: '/gifts/luxury/angel_wings.png', isPitchBlackBackdrop: false },
  lightning_hypercar: { src: '/gifts/luxury/lightning_car.png', isPitchBlackBackdrop: false },
  golden_helicopter: { src: '/gifts/luxury/gold_heli.png', isPitchBlackBackdrop: false },
  royal_white_eagle: { src: '/gifts/luxury/white_eagle.png', isPitchBlackBackdrop: false },
  imperial_king_set: { src: '/gifts/luxury/imperial_set.png', isPitchBlackBackdrop: false },
  lava_phoenix: { src: '/gifts/luxury/phoenix_lava.png', isPitchBlackBackdrop: false },
  mythic_thunder_dragon: { src: '/gifts/luxury/thunder_dragon.png', isPitchBlackBackdrop: false },
  twin_dragon_guardian: { src: '/gifts/luxury/twin_dragon.png', isPitchBlackBackdrop: false },
  golden_warrior_chariot: { src: '/gifts/luxury/golden_warrior_chariot.png', isPitchBlackBackdrop: false },
  rich_cash_gun: { src: '/gifts/luxury/rich_cash_gun.png', isPitchBlackBackdrop: false },
  roaring_golden_lion: { src: '/gifts/luxury/roaring_golden_lion.png', isPitchBlackBackdrop: false },

  // 2. مَحْظُوظ (Dedicated Lucky-Themed Gifts ONLY — zero overlap with normal or CP)
  lucky_clover: { src: '/gifts/lucky/lucky_clover.png', isPitchBlackBackdrop: false },
  golden_dice: { src: '/gifts/cutout/golden_dice.png', isPitchBlackBackdrop: false },
  lucky_coin_pouch: { src: '/gifts/lucky/lucky_coin_pouch.png', isPitchBlackBackdrop: false },
  crystal_pinwheel: { src: '/gifts/svga/crystal_pinwheel.png', isPitchBlackBackdrop: false },
  lucky_horseshoe: { src: '/gifts/lucky/lucky_horseshoe.png', isPitchBlackBackdrop: false },
  lucky_chest: { src: '/gifts/cutout/lucky_chest.png', isPitchBlackBackdrop: false },
  lucky_bell: { src: '/gifts/lucky/lucky_bell.png', isPitchBlackBackdrop: false },
  celestial_orb: { src: '/gifts/cutout/celestial_orb.png', isPitchBlackBackdrop: false },
  lucky_777: { src: '/gifts/lucky/lucky_777.png', isPitchBlackBackdrop: false },
  nebula_rocket: { src: '/gifts/cutout/nebula_rocket.png', isPitchBlackBackdrop: false },
  lucky_wheel: { src: '/gifts/lucky/lucky_wheel.png', isPitchBlackBackdrop: false },
  lucky_trophy: { src: '/gifts/lucky/lucky_trophy.png', isPitchBlackBackdrop: false },
  lucky_barcelona: { src: '/gifts/lucky/lucky_barcelona.png', isPitchBlackBackdrop: false },
  lucky_real_madrid: { src: '/gifts/lucky/lucky_real_madrid.png', isPitchBlackBackdrop: false },

  // 3. CP (Dedicated Romantic & Couple Gifts ONLY — zero overlap with normal or Lucky)
  kiss_love: { src: '/gifts/cp/kiss_love.png', isPitchBlackBackdrop: false },
  teddy_love: { src: '/gifts/cp/teddy_love.png', isPitchBlackBackdrop: false },
  love_lock: { src: '/gifts/cp/velvet_rose.png', isPitchBlackBackdrop: false },
  cupid_arrow: { src: '/gifts/cp/cupid_arrow.png', isPitchBlackBackdrop: false },
  diamond_heart_cp: { src: '/gifts/cutout/diamond_heart.png', isPitchBlackBackdrop: false },
  rose_bouquet: { src: '/gifts/cp/moon_lotus.png', isPitchBlackBackdrop: false },
  pearl_necklace: { src: '/gifts/cp/pearl_necklace.png', isPitchBlackBackdrop: false },
  twin_rings: { src: '/gifts/cp/diamond_ring.png', isPitchBlackBackdrop: false },
  cp_ruby_ring: { src: '/gifts/cutout/jackpot_gem.png', isPitchBlackBackdrop: false },
  wedding_gown: { src: '/gifts/cp/wedding_gown.png', isPitchBlackBackdrop: false },
  dream_wedding: { src: '/gifts/cp/dream_wedding.png', isPitchBlackBackdrop: false },
  astronaut_love: { src: '/gifts/cp/astronaut_love.png', isPitchBlackBackdrop: false },

  // 4. حقيبة الظهر (Free / Inventory)
  free_spark_heart: { src: '/gifts/cutout/rose_crystal.png', isPitchBlackBackdrop: false },
  free_star_badge: { src: '/gifts/cutout/golden_mic.png', isPitchBlackBackdrop: false },
  free_mint_tea: { src: '/gifts/cutout/coffee_dallah.png', isPitchBlackBackdrop: false },
  free_gift_box: { src: '/gifts/zego_musicbox.png', isPitchBlackBackdrop: false },

  // Legacy fallbacks (only for historical chat/replay lookup)
  diamond_heart: { src: '/gifts/cutout/diamond_heart.png', isPitchBlackBackdrop: false },
  golden_fireworks_gift: { src: '/gifts/svga/golden_fireworks.png', isPitchBlackBackdrop: false },
  sports_coupe: { src: '/entrances/hypercar_02.png', isPitchBlackBackdrop: false },
  lucky_diamond_heart: { src: '/gifts/cutout/diamond_heart.png', isPitchBlackBackdrop: false },
  jackpot_gem: { src: '/gifts/cutout/jackpot_gem.png', isPitchBlackBackdrop: false },
  emerald_fortune: { src: '/gifts/svga/emerald_jewel.png', isPitchBlackBackdrop: false },
  galaxy_lucky_star: { src: '/gifts/svga/galaxy_star.png', isPitchBlackBackdrop: false },
  magic_spellbook: { src: '/gifts/svga/magic_book.png', isPitchBlackBackdrop: false },
  love_potion: { src: '/gifts/svga/magic_book.png', isPitchBlackBackdrop: false },
  lucky_fireworks: { src: '/gifts/svga/golden_fireworks.png', isPitchBlackBackdrop: false },
  lucky_phoenix: { src: '/gifts/svga/phoenix_fire.png', isPitchBlackBackdrop: false },
  lucky_sovereign_crown: { src: '/gifts/svga/sovereign_crown.png', isPitchBlackBackdrop: false },
  lucky_carriage: { src: '/gifts/luxury/horse_carriage.png', isPitchBlackBackdrop: false },
  lucky_rolls: { src: '/gifts/luxury/rolls_royce.png', isPitchBlackBackdrop: false },
  lucky_bugatti: { src: '/gifts/luxury/bugatti_chiron.png', isPitchBlackBackdrop: false },
  fireworks_show: { src: '/gifts/svga/golden_fireworks.png', isPitchBlackBackdrop: false },
  swan_romance: { src: '/gifts/cutout/royal_crown.png', isPitchBlackBackdrop: false },
  moonlight_carriage: { src: '/gifts/luxury/horse_carriage.png', isPitchBlackBackdrop: false },
  emerald_clover: { src: '/gifts/lucky/lucky_clover.png', isPitchBlackBackdrop: false },
  teddy_bear: { src: '/gifts/svga/teddy_heart.png', isPitchBlackBackdrop: false },
  magic_lantern: { src: '/gifts/cutout/celestial_orb.png', isPitchBlackBackdrop: false },
  starlight_wand: { src: '/gifts/cutout/nebula_rocket.png', isPitchBlackBackdrop: false },
  fortune_wheel: { src: '/gifts/lucky/lucky_wheel.png', isPitchBlackBackdrop: false },
  golden_horseshoe: { src: '/gifts/lucky/lucky_horseshoe.png', isPitchBlackBackdrop: false },
  phoenix_crest: { src: '/gifts/cutout/cyber_dragon.png', isPitchBlackBackdrop: false },
  emperor_scepter: { src: '/gifts/cutout/royal_crown.png', isPitchBlackBackdrop: false }
};

export const LUCKY_PRELOAD_ASSETS: string[] = [
  '/gifts/lucky/lucky_clover.png',
  '/gifts/cutout/golden_dice.png',
  '/gifts/lucky/lucky_coin_pouch.png',
  '/gifts/svga/crystal_pinwheel.png',
  '/gifts/lucky/lucky_horseshoe.png',
  '/gifts/cutout/lucky_chest.png',
  '/gifts/lucky/lucky_bell.png',
  '/gifts/cutout/celestial_orb.png',
  '/gifts/lucky/lucky_777.png',
  '/gifts/cutout/nebula_rocket.png',
  '/gifts/lucky/lucky_wheel.png',
  '/gifts/lucky/lucky_trophy.png',
  '/gifts/lucky/lucky_barcelona.png',
  '/gifts/lucky/lucky_real_madrid.png',
];

let hasPreloadedLuckyAssets = false;
export function preloadLuckyVisualAssets(): void {
  if (hasPreloadedLuckyAssets || typeof window === 'undefined') return;
  hasPreloadedLuckyAssets = true;
  LUCKY_PRELOAD_ASSETS.forEach((src) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
  });
}

export function getGiftImageUrl(giftId: string): string {
  return (GIFT_ASSET_MAP[giftId] || GIFT_ASSET_MAP.rose_crystal).src;
}

/**
 * Photorealistic 3D studio-rendered virtual gift icon.
 * Pure black studio backdrops use screen blending so gifts float cleanly on dark UI surfaces.
 */
export const GiftSvgArt: React.FC<GiftSvgArtProps> = ({
  giftId,
  size = 48,
  animated = true,
  className = ''
}) => {
  const [fallbackActive, setFallbackActive] = useState(false);
  const entry = GIFT_ASSET_MAP[giftId] || GIFT_ASSET_MAP.rose_crystal;
  const resolvedSrc = animated && entry.animatedSrc ? entry.animatedSrc : entry.src;
  const imgSrc = fallbackActive ? '/gifts/zego_musicbox.png' : resolvedSrc;
  const useScreen = !fallbackActive && entry.isPitchBlackBackdrop;

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 select-none ${
        animated ? 'transition-transform duration-300' : ''
      }`}
      style={{ width: size, height: size }}
    >
      <img
        src={imgSrc}
        alt={giftId}
        width={size}
        height={size}
        draggable={false}
        loading="eager"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => {
          if (!fallbackActive) setFallbackActive(true);
        }}
        className={`w-full h-full object-contain pointer-events-none ${
          useScreen ? 'mix-blend-screen scale-[1.12]' : 'drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]'
        } ${className}`}
      />
    </span>
  );
};

/**
 * Lightweight, GPU-friendly SVG particle/aura effect rendered on target seat or top button
 * when gifts with special effects arrive.
 */
export const GiftImpactEffectSvg: React.FC<{ effectType: GiftEffectType }> = ({ effectType }) => {
  if (!effectType || effectType === 'none') return null;

  switch (effectType) {
    case 'hearts':
      return (
        <svg viewBox="0 0 120 120" className="w-28 h-28 pointer-events-none">
          <circle cx="60" cy="60" r="42" fill="none" stroke="#EC4899" strokeWidth="2" strokeDasharray="6 6" opacity="0.65" />
          <path d="M26 36 C26 30 34 30 34 35 C34 30 42 30 42 36 C42 43 34 48 34 48 C34 48 26 43 26 36 Z" fill="#F472B6" />
          <path d="M80 28 C80 23 87 23 87 27 C87 23 94 23 94 28 C94 34 87 38 87 38 C87 38 80 34 80 28 Z" fill="#F43F5E" />
          <path d="M78 82 C78 77 85 77 85 81 C85 77 92 77 92 82 C92 88 85 92 85 92 C85 92 78 88 78 82 Z" fill="#FBCFE8" />
        </svg>
      );
    case 'crown_aura':
      return (
        <svg viewBox="0 0 120 120" className="w-32 h-32 pointer-events-none">
          <circle cx="60" cy="60" r="46" fill="none" stroke="#FACC15" strokeWidth="2.5" opacity="0.7" />
          <circle cx="60" cy="60" r="34" fill="none" stroke="#22C55E" strokeWidth="2" strokeDasharray="5 4" opacity="0.8" />
          <polygon points="60,8 63,16 71,16 64,21 67,29 60,24 53,29 56,21 49,16 57,16" fill="#FEF08A" />
        </svg>
      );
    case 'fireworks':
    case 'diamond_burst':
      return (
        <svg viewBox="0 0 120 120" className="w-32 h-32 pointer-events-none">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line
              key={deg}
              x1="60"
              y1="60"
              x2="60"
              y2="14"
              stroke={deg % 90 === 0 ? '#38BDF8' : '#FACC15'}
              strokeWidth="2.4"
              strokeLinecap="round"
              transform={`rotate(${deg} 60 60)`}
              opacity="0.85"
            />
          ))}
          <circle cx="60" cy="60" r="14" fill="#FEF08A" opacity="0.35" />
        </svg>
      );
    case 'dragon_flame':
    case 'meteor':
      return (
        <svg viewBox="0 0 120 120" className="w-32 h-32 pointer-events-none">
          <circle cx="60" cy="60" r="44" fill="none" stroke="#F97316" strokeWidth="3" strokeDasharray="10 6" opacity="0.8" />
          <circle cx="60" cy="60" r="30" fill="#EF4444" opacity="0.22" />
          <polygon points="22,22 27,31 36,32 29,39 31,48 22,43 13,48 15,39 8,32 17,31" fill="#FDE047" />
          <polygon points="94,74 98,81 105,82 100,87 101,94 94,90 87,94 88,87 83,82 90,81" fill="#FB923C" />
        </svg>
      );
    case 'galaxy':
      return (
        <svg viewBox="0 0 120 120" className="w-32 h-32 pointer-events-none">
          <ellipse cx="60" cy="60" rx="50" ry="18" transform="rotate(-25 60 60)" fill="none" stroke="#67E8F9" strokeWidth="2.5" opacity="0.8" />
          <ellipse cx="60" cy="60" rx="44" ry="15" transform="rotate(25 60 60)" fill="none" stroke="#818CF8" strokeWidth="2" opacity="0.7" />
          <circle cx="24" cy="24" r="3" fill="#FEF08A" />
          <circle cx="96" cy="30" r="2.5" fill="#38BDF8" />
          <circle cx="90" cy="95" r="3" fill="#C084FC" />
        </svg>
      );
    case 'petal_storm':
      return (
        <svg viewBox="0 0 120 120" className="w-28 h-28 pointer-events-none">
          <ellipse cx="26" cy="28" rx="6" ry="3.5" transform="rotate(25 26 28)" fill="#FB7185" />
          <ellipse cx="94" cy="34" rx="6" ry="3.5" transform="rotate(-35 94 34)" fill="#F43F5E" />
          <ellipse cx="30" cy="90" rx="6" ry="3.5" transform="rotate(-20 30 90)" fill="#FDA4AF" />
          <ellipse cx="90" cy="86" rx="6" ry="3.5" transform="rotate(40 90 86)" fill="#E11D48" />
        </svg>
      );
    case 'sparkle':
    default:
      return (
        <svg viewBox="0 0 120 120" className="w-28 h-28 pointer-events-none">
          <circle cx="60" cy="60" r="38" fill="none" stroke="#22C55E" strokeWidth="2" strokeDasharray="4 6" opacity="0.7" />
          <path d="M22 24 L25 31 L32 34 L25 37 L22 44 L19 37 L12 34 L19 31 Z" fill="#FEF08A" />
          <path d="M96 28 L98 33 L103 35 L98 37 L96 42 L94 37 L89 35 L94 33 Z" fill="#4ADE80" />
          <path d="M88 86 L90 91 L95 93 L90 95 L88 100 L86 95 L81 93 L86 91 Z" fill="#FDE047" />
        </svg>
      );
  }
};
