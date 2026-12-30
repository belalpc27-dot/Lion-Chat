export type RocketLevel = 1 | 2 | 3 | 4 | 5;
export type RocketColorKey = 'green' | 'blue' | 'pink' | 'purple' | 'gold';

export interface RocketSmallReward {
  slot: 'gift' | 'frame' | 'coins_big' | 'coins_small';
  rankAssigned: number;
  title: string;
  subtitle: string;
  coins: number;
  diamonds: number;
  frameId?: string;
  frameSvgaUrl?: string;
  frameAlphaVideoUrl?: string;
  framePreviewUrl?: string;
  giftId?: string;
  giftSvgaUrl?: string;
  giftPreviewUrl?: string;
}

export interface RocketTierConfig {
  level: RocketLevel;
  key: RocketColorKey;
  name: string;
  targetCoins: number;
  accentHex: string;
  secondaryHex: string;
  glowRgba: string;
  progressGradient: string;
  svgaUrl: string;
  launchSvgaUrl: string;
  launchRocketImageUrl: string;
  launchAlphaVideoUrl?: string;
  previewUrl: string;
  bannerSvgaUrl: string;
  bannerPreviewUrl: string;
  featuredReward: {
    title: string;
    subtitle: string;
    imageUrl: string;
    svgaUrl: string;
    entranceId: string;
    coins: number;
    diamonds: number;
  };
  smallRewards: [
    RocketSmallReward,
    RocketSmallReward,
    RocketSmallReward,
    RocketSmallReward
  ];
  participantReward: {
    coins: number;
    diamonds: number;
  };
}

export interface RoomRocketContributor {
  userId: number | string;
  name: string;
  avatar: string;
  coins: number;
  lastAt: number;
}

export interface RoomRocketAward {
  rank: number;
  userId: number | string;
  name: string;
  avatar: string;
  supportCoins: number;
  rewardLabel: string;
  coins: number;
  diamonds: number;
  frameId?: string | null;
  entranceId?: string | null;
}

export interface RoomRocketExplosionEvent {
  id: string;
  roomId: string;
  level: RocketLevel;
  tierName: string;
  tierKey: RocketColorKey;
  targetCoins: number;
  triggeredByName: string;
  awards: RoomRocketAward[];
  timestamp: number;
}

export interface GlobalRocketBannerEvent {
  id: string;
  roomId: string;
  roomName: string;
  roomCover?: string;
  level: RocketLevel;
  tierName: string;
  tierKey: RocketColorKey;
  targetCoins: number;
  triggeredByName: string;
  countdownEndsAt: number;
  serverNow?: number;
}

export interface RoomRocketState {
  dayKey: string;
  level: RocketLevel;
  currentCoins: number;
  targetCoins: number;
  launchedCount: number;
  countdownEndsAt?: number | null;
  pendingLevel?: RocketLevel | null;
  cycleContributors: Record<string, RoomRocketContributor>;
  lastExplosion?: RoomRocketExplosionEvent | null;
  updatedAt: number;
}

export const ROCKET_TIERS: RocketTierConfig[] = [
  {
    level: 1,
    key: 'green',
    name: 'الصاروخ الزمردي',
    targetCoins: 15_000_000,
    accentHex: '#22C55E',
    secondaryHex: '#86EFAC',
    glowRgba: 'rgba(34, 197, 94, 0.55)',
    progressGradient: 'linear-gradient(90deg, #34D399 0%, #22C55E 55%, #A7F3D0 100%)',
    svgaUrl: '/svga/rockets/rocket_lv1.svga',
    launchSvgaUrl: '/assets/rockets/purple_gold_rocket.mp4',
    launchRocketImageUrl: '/assets/rockets/purple_gold_poster.webp',
    launchAlphaVideoUrl: '/assets/rockets/purple_gold_rocket.mp4',
    previewUrl: '/svga/rockets/rocket_lv1.webp',
    bannerSvgaUrl: '/svga/banners/banner_lv1.svga',
    bannerPreviewUrl: '/svga/banners/banner_lv1.webp',
    featuredReward: {
      title: 'طائر العنقاء الناري',
      subtitle: 'دخولية من المتجر للمتصدر #1 + 1,200,000 كوينز',
      imageUrl: '/store/entrances/ent_baby_phoenix.png',
      svgaUrl: '/svga/entrances/ent_baby_phoenix.svga',
      entranceId: 'ent_baby_phoenix',
      coins: 1_200_000,
      diamonds: 0,
    },
    smallRewards: [
      {
        slot: 'gift',
        rankAssigned: 3,
        title: 'سهم كيوبيد',
        subtitle: 'للمركز الثالث · هدية من التطبيق + 400,000 كوينز',
        coins: 400_000,
        diamonds: 0,
        giftId: 'cupid_arrow',
        giftSvgaUrl: '/svga/gifts/cupid_arrow.svga',
        giftPreviewUrl: '/gifts/cp/cupid_arrow.png',
      },
      {
        slot: 'frame',
        rankAssigned: 2,
        title: 'أجنحة النور الذهبية',
        subtitle: 'للمركز الثاني · إطار من المتجر + 700,000 كوينز',
        coins: 700_000,
        diamonds: 0,
        frameId: 'svga_violet_scroll',
        frameSvgaUrl: '/svga/frames/svga_violet_scroll.svga',
        framePreviewUrl: '/store/frames/svga_violet_scroll.webp',
      },
      {
        slot: 'coins_big',
        rankAssigned: 4,
        title: 'صندوق الكوينز الكبير',
        subtitle: 'للمركز الرابع · 220,000 كوينز',
        coins: 220_000,
        diamonds: 0,
      },
      {
        slot: 'coins_small',
        rankAssigned: 5,
        title: 'حزمة الكوينز',
        subtitle: 'لبقية الحضور · تصل إلى 100,000 كوينز',
        coins: 100_000,
        diamonds: 0,
      },
    ],
    participantReward: { coins: 100_000, diamonds: 0 },
  },
  {
    level: 2,
    key: 'blue',
    name: 'الصاروخ الياقوتي',
    targetCoins: 35_000_000,
    accentHex: '#3B82F6',
    secondaryHex: '#93C5FD',
    glowRgba: 'rgba(59, 130, 246, 0.58)',
    progressGradient: 'linear-gradient(90deg, #38BDF8 0%, #3B82F6 55%, #BAE6FD 100%)',
    svgaUrl: '/svga/rockets/rocket_lv2_blue.svga',
    launchSvgaUrl: '/assets/rockets/purple_gold_rocket.mp4',
    launchRocketImageUrl: '/assets/rockets/purple_gold_poster.webp',
    launchAlphaVideoUrl: '/assets/rockets/purple_gold_rocket.mp4',
    previewUrl: '/svga/rockets/rocket_lv2_blue.webp',
    bannerSvgaUrl: '/svga/banners/banner_lv2.svga',
    bannerPreviewUrl: '/svga/banners/banner_lv2.webp',
    featuredReward: {
      title: 'المركبة الفضائية الذهبية',
      subtitle: 'دخولية من المتجر للمتصدر #1 + 2,800,000 كوينز',
      imageUrl: '/store/entrances/ent_golden_ufo.png',
      svgaUrl: '/svga/entrances/ent_golden_ufo.svga',
      entranceId: 'ent_golden_ufo',
      coins: 2_800_000,
      diamonds: 0,
    },
    smallRewards: [
      {
        slot: 'gift',
        rankAssigned: 3,
        title: 'طاحونة الحظ',
        subtitle: 'للمركز الثالث · هدية من التطبيق + 900,000 كوينز',
        coins: 900_000,
        diamonds: 0,
        giftId: 'crystal_pinwheel',
        giftSvgaUrl: '/svga/gifts_extra/crystal_pinwheel.svga',
        giftPreviewUrl: '/gifts/svga/crystal_pinwheel.png',
      },
      {
        slot: 'frame',
        rankAssigned: 2,
        title: 'أجنحة السماء الياقوتية',
        subtitle: 'للمركز الثاني · إطار من المتجر + 1,600,000 كوينز',
        coins: 1_600_000,
        diamonds: 0,
        frameId: 'svga_celestial_ribbon',
        frameSvgaUrl: '/svga/frames/svga_celestial_ribbon.svga',
        framePreviewUrl: '/store/frames/svga_celestial_ribbon.webp',
      },
      {
        slot: 'coins_big',
        rankAssigned: 4,
        title: 'صندوق الكوينز الكبير',
        subtitle: 'للمركز الرابع · 500,000 كوينز',
        coins: 500_000,
        diamonds: 0,
      },
      {
        slot: 'coins_small',
        rankAssigned: 5,
        title: 'حزمة الكوينز',
        subtitle: 'لبقية الحضور · تصل إلى 220,000 كوينز',
        coins: 220_000,
        diamonds: 0,
      },
    ],
    participantReward: { coins: 220_000, diamonds: 0 },
  },
  {
    level: 3,
    key: 'pink',
    name: 'الصاروخ الوردي',
    targetCoins: 75_000_000,
    accentHex: '#F43F5E',
    secondaryHex: '#FDA4AF',
    glowRgba: 'rgba(244, 63, 94, 0.58)',
    progressGradient: 'linear-gradient(90deg, #FB7185 0%, #EC4899 55%, #FBCFE8 100%)',
    svgaUrl: '/svga/rockets/rocket_lv3_pink.svga',
    launchSvgaUrl: '/assets/rockets/purple_gold_rocket.mp4',
    launchRocketImageUrl: '/assets/rockets/purple_gold_poster.webp',
    launchAlphaVideoUrl: '/assets/rockets/purple_gold_rocket.mp4',
    previewUrl: '/svga/rockets/rocket_lv3_pink.webp',
    bannerSvgaUrl: '/svga/banners/banner_lv3.svga',
    bannerPreviewUrl: '/svga/banners/banner_lv3.webp',
    featuredReward: {
      title: 'فيراري القرمزية الفاخرة',
      subtitle: 'دخولية من المتجر للمتصدر #1 + 6,000,000 كوينز',
      imageUrl: '/store/entrances/ent_crimson_ferrari.png',
      svgaUrl: '/svga/entrances/ent_crimson_ferrari.svga',
      entranceId: 'ent_crimson_ferrari',
      coins: 6_000_000,
      diamonds: 0,
    },
    smallRewards: [
      {
        slot: 'gift',
        rankAssigned: 3,
        title: 'مدينة الحلوى',
        subtitle: 'للمركز الثالث · هدية من التطبيق + 1,900,000 كوينز',
        coins: 1_900_000,
        diamonds: 0,
        giftId: 'candy_kingdom',
        giftSvgaUrl: '/svga/gifts_extra/candy_town.svga',
        giftPreviewUrl: '/gifts/luxury/candy_town.png',
      },
      {
        slot: 'frame',
        rankAssigned: 2,
        title: 'أجنحة التاج الإمبراطوري',
        subtitle: 'للمركز الثاني · إطار من المتجر + 3,400,000 كوينز',
        coins: 3_400_000,
        diamonds: 0,
        frameId: 'pack_golden_crown_wing',
        frameAlphaVideoUrl: '/alpha/frames/pack_golden_crown_wing.mp4',
        framePreviewUrl: '/store/frames/pack/pack_golden_crown_wing.webp',
      },
      {
        slot: 'coins_big',
        rankAssigned: 4,
        title: 'صندوق الكوينز الكبير',
        subtitle: 'للمركز الرابع · 1,000,000 كوينز',
        coins: 1_000_000,
        diamonds: 0,
      },
      {
        slot: 'coins_small',
        rankAssigned: 5,
        title: 'حزمة الكوينز',
        subtitle: 'لبقية الحضور · تصل إلى 450,000 كوينز',
        coins: 450_000,
        diamonds: 0,
      },
    ],
    participantReward: { coins: 450_000, diamonds: 0 },
  },
  {
    level: 4,
    key: 'purple',
    name: 'الصاروخ البنفسجي الملكي',
    targetCoins: 150_000_000,
    accentHex: '#A855F7',
    secondaryHex: '#DDD6FE',
    glowRgba: 'rgba(168, 85, 247, 0.62)',
    progressGradient: 'linear-gradient(90deg, #A855F7 0%, #6366F1 55%, #E9D5FF 100%)',
    svgaUrl: '/svga/rockets/rocket_lv2.svga',
    launchSvgaUrl: '/assets/rockets/purple_gold_rocket.mp4',
    launchRocketImageUrl: '/assets/rockets/purple_gold_poster.webp',
    launchAlphaVideoUrl: '/assets/rockets/purple_gold_rocket.mp4',
    previewUrl: '/svga/rockets/rocket_lv2.webp',
    bannerSvgaUrl: '/svga/banners/banner_lv4.svga',
    bannerPreviewUrl: '/svga/banners/banner_lv4.webp',
    featuredReward: {
      title: 'لامبورغيني الذهبية',
      subtitle: 'دخولية من المتجر للمتصدر #1 + 12,000,000 كوينز',
      imageUrl: '/store/entrances/ent_gold_lambo.png',
      svgaUrl: '/svga/entrances/ent_gold_lambo.svga',
      entranceId: 'ent_gold_lambo',
      coins: 12_000_000,
      diamonds: 0,
    },
    smallRewards: [
      {
        slot: 'gift',
        rankAssigned: 3,
        title: 'قصر الأحلام الملكي',
        subtitle: 'للمركز الثالث · هدية من التطبيق + 3,600,000 كوينز',
        coins: 3_600_000,
        diamonds: 0,
        giftId: 'imperial_castle',
        giftSvgaUrl: '/svga/gifts/dream_castle.svga',
        giftPreviewUrl: '/gifts/luxury/dream_castle.png',
      },
      {
        slot: 'frame',
        rankAssigned: 2,
        title: 'الأسد الزائر وتاج الملوك',
        subtitle: 'للمركز الثاني · إطار من المتجر + 6,500,000 كوينز',
        coins: 6_500_000,
        diamonds: 0,
        frameId: 'pack_lion_king_crown',
        frameAlphaVideoUrl: '/alpha/frames/pack_lion_king_crown.mp4',
        framePreviewUrl: '/store/frames/pack/pack_lion_king_crown.webp',
      },
      {
        slot: 'coins_big',
        rankAssigned: 4,
        title: 'صندوق الكوينز الكبير',
        subtitle: 'للمركز الرابع · 2,000,000 كوينز',
        coins: 2_000_000,
        diamonds: 0,
      },
      {
        slot: 'coins_small',
        rankAssigned: 5,
        title: 'حزمة الكوينز',
        subtitle: 'لبقية الحضور · تصل إلى 900,000 كوينز',
        coins: 900_000,
        diamonds: 0,
      },
    ],
    participantReward: { coins: 900_000, diamonds: 0 },
  },
  {
    level: 5,
    key: 'gold',
    name: 'صاروخ الملاك الذهبي',
    targetCoins: 300_000_000,
    accentHex: '#F59E0B',
    secondaryHex: '#FDE68A',
    glowRgba: 'rgba(245, 158, 11, 0.65)',
    progressGradient: 'linear-gradient(90deg, #F59E0B 0%, #FBBF24 55%, #FEF08A 100%)',
    svgaUrl: '/svga/rockets/rocket_lv3.svga',
    launchSvgaUrl: '/assets/rockets/purple_gold_rocket.mp4',
    launchRocketImageUrl: '/assets/rockets/purple_gold_poster.webp',
    launchAlphaVideoUrl: '/assets/rockets/purple_gold_rocket.mp4',
    previewUrl: '/svga/rockets/rocket_lv3.webp',
    bannerSvgaUrl: '/svga/banners/banner_lv5.svga',
    bannerPreviewUrl: '/svga/banners/banner_lv5.webp',
    featuredReward: {
      title: 'التنين السماوي بين الغيوم',
      subtitle: 'دخولية المتجر الأسطورية للمتصدر #1 + 25,000,000 كوينز',
      imageUrl: '/store/entrances/ent_cloud_dragon.png',
      svgaUrl: '/svga/entrances/ent_cloud_dragon.svga',
      entranceId: 'ent_cloud_dragon',
      coins: 25_000_000,
      diamonds: 0,
    },
    smallRewards: [
      {
        slot: 'gift',
        rankAssigned: 3,
        title: 'التاج الإمبراطوري',
        subtitle: 'للمركز الثالث · هدية من التطبيق + 7,500,000 كوينز',
        coins: 7_500_000,
        diamonds: 0,
        giftId: 'imperial_king_set',
        giftSvgaUrl: '/svga/kingset.svga',
        giftPreviewUrl: '/gifts/luxury/imperial_set.png',
      },
      {
        slot: 'frame',
        rankAssigned: 2,
        title: 'شعار التنين الإمبراطوري',
        subtitle: 'للمركز الثاني · إطار من المتجر + 13,000,000 كوينز',
        coins: 13_000_000,
        diamonds: 0,
        frameId: 'svga_royal_dragon',
        frameSvgaUrl: '/svga/frames/svga_royal_dragon.svga',
        framePreviewUrl: '/store/frames/svga_royal_dragon.webp',
      },
      {
        slot: 'coins_big',
        rankAssigned: 4,
        title: 'صندوق الكوينز الكبير',
        subtitle: 'للمركز الرابع · 4,200,000 كوينز',
        coins: 4_200_000,
        diamonds: 0,
      },
      {
        slot: 'coins_small',
        rankAssigned: 5,
        title: 'حزمة الكوينز',
        subtitle: 'لبقية الحضور · تصل إلى 1,800,000 كوينز',
        coins: 1_800_000,
        diamonds: 0,
      },
    ],
    participantReward: { coins: 1_800_000, diamonds: 0 },
  },
];

export function getRocketTierConfig(level?: number): RocketTierConfig {
  const lvl = Math.min(5, Math.max(1, Math.floor(Number(level) || 1))) as RocketLevel;
  return ROCKET_TIERS[lvl - 1] || ROCKET_TIERS[0];
}

export function formatRocketCoins(amount: number): string {
  const n = Math.max(0, Math.floor(Number(amount) || 0));
  if (n >= 1_000_000_000) {
    const val = n / 1_000_000_000;
    return `${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)}B`;
  }
  if (n >= 1_000_000) {
    const val = n / 1_000_000;
    return `${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)}M`;
  }
  if (n >= 1_000) {
    const val = n / 1_000;
    return `${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)}K`;
  }
  return n.toLocaleString('en-US');
}
