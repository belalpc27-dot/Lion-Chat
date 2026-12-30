/**
 * Single authoritative source of truth for gift prices, lucky gift IDs,
 * diamond-to-coin exchange math, and server-verified mission rewards.
 *
 * Used by server.ts for strict server-side pricing (never trust client prices or coinsToAdd).
 */

export const GIFT_PRICES: Record<string, number> = {
  // Regular Gifts
  rose_crystal: 5_000,
  coffee_dallah: 15_000,
  golden_mic: 35_000,
  music_box: 75_000,
  cute_tiger_kiss: 150_000,
  flip_flop_slap: 1_000_000,
  cloud_bear: 300_000,
  balloon_arch: 500_000,
  royal_crown: 1_000_000,
  candy_kingdom: 2_000_000,
  cruiser_moto_gift: 3_000_000,
  luxury_carriage: 3_500_000,
  rich_cash_gun: 4_000_000,
  golden_money_tree: 4_500_000,
  moon_castle_wish: 5_000_000,
  rolls_limo: 7_500_000,
  angel_wings_gift: 8_500_000,
  luxury_yacht: 10_000_000,
  lightning_hypercar: 12_000_000,
  bugatti_supercar: 15_000_000,
  golden_helicopter: 18_000_000,
  golden_lion: 20_000_000,
  private_jet: 25_000_000,
  royal_white_eagle: 28_000_000,
  deep_sea_whale: 30_000_000,
  imperial_king_set: 35_000_000,
  imperial_castle: 40_000_000,
  cyber_dragon: 50_000_000,
  golden_warrior_chariot: 55_000_000,
  roaring_golden_lion: 60_000_000,
  lava_phoenix: 65_000_000,
  mythic_thunder_dragon: 75_000_000,
  twin_dragon_guardian: 85_000_000,

  // Lucky Gifts
  lucky_clover: 5_000,
  golden_dice: 10_000,
  lucky_coin_pouch: 20_000,
  crystal_pinwheel: 35_000,
  lucky_horseshoe: 50_000,
  lucky_chest: 75_000,
  lucky_bell: 100_000,
  celestial_orb: 150_000,
  lucky_777: 200_000,
  nebula_rocket: 250_000,
  lucky_wheel: 300_000,
  lucky_trophy: 400_000,
  lucky_barcelona: 500_000,
  lucky_real_madrid: 500_000,

  // CP / Love Gifts
  kiss_love: 20_000,
  teddy_love: 52_000,
  love_lock: 131_400,
  cupid_arrow: 250_000,
  diamond_heart_cp: 520_000,
  rose_bouquet: 880_000,
  pearl_necklace: 1_314_000,
  twin_rings: 2_500_000,
  cp_ruby_ring: 3_500_000,
  wedding_gown: 8_888_000,
  dream_wedding: 13_140_000,
  astronaut_love: 25_000_000,

  // Free Event Gifts
  free_spark_heart: 0,
  free_star_badge: 0,
  free_mint_tea: 0,
  free_gift_box: 0,
};

export const LUCKY_GIFT_ID_SET = new Set<string>([
  'lucky_clover',
  'golden_dice',
  'lucky_coin_pouch',
  'crystal_pinwheel',
  'lucky_horseshoe',
  'lucky_chest',
  'lucky_bell',
  'celestial_orb',
  'lucky_777',
  'nebula_rocket',
  'lucky_wheel',
  'lucky_trophy',
  'lucky_barcelona',
  'lucky_real_madrid',
]);

/**
 * Exact authoritative diamond -> coin exchange packs (33% conversion ratio).
 * Mirrors WalletBalanceModal.tsx.
 */
export const DIAMOND_EXCHANGE_PACKS: Array<{ diamonds: number; coins: number }> = [
  { diamonds: 50_000, coins: 16_500 },
  { diamonds: 100_000, coins: 33_000 },
  { diamonds: 1_000_000, coins: 330_000 },
  { diamonds: 2_000_000, coins: 660_000 },
  { diamonds: 5_000_000, coins: 1_650_000 },
  { diamonds: 10_000_000, coins: 3_300_000 },
  { diamonds: 20_000_000, coins: 6_600_000 },
  { diamonds: 50_000_000, coins: 16_500_000 },
  { diamonds: 100_000_000, coins: 33_000_000 },
];

export const DIAMOND_EXCHANGE_RATE = 0.33;

export function calculateAuthoritativeExchangeCoins(diamondsToSpend: number): number | null {
  const clean = Math.floor(Number(diamondsToSpend));
  if (!Number.isFinite(clean) || clean < 100 || clean > 10_000_000_000) return null;
  const exactPack = DIAMOND_EXCHANGE_PACKS.find((p) => p.diamonds === clean);
  if (exactPack) return exactPack.coins;
  // Allow custom positive amounts strictly capped at the 33% floor rate
  return Math.floor(clean * DIAMOND_EXCHANGE_RATE);
}

export function resolveAuthoritativeGiftPrice(giftId: string | undefined | null): number | null {
  if (!giftId || typeof giftId !== 'string') return null;
  const clean = giftId.trim();
  if (!Object.prototype.hasOwnProperty.call(GIFT_PRICES, clean)) return null;
  return GIFT_PRICES[clean];
}

export const FAMILY_ALLOWED_DAILY_MISSIONS = new Set<string>([
  'checkin',
  'voice_time',
  'send_gift',
  'invite',
]);

export const FAMILY_DAILY_MISSION_REWARD_COINS = 5_400;
