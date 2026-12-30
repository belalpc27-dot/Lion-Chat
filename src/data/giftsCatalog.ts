import type { GiftEffectType } from '../components/GiftSvgArt.tsx';

export type ShowcaseSceneType =
  | 'yacht_sea'
  | 'yacht_svga'
  | 'posche_svga'
  | 'thunder_truck'
  | 'frost_truck'
  | 'jet_sky'
  | 'jet_svga'
  | 'falcon_cry'
  | 'fire_horse'
  | 'castle_fireworks'
  | 'castle_svga'
  | 'lion_roar'
  | 'lion_svga'
  | 'dragon_svga'
  | 'kingset_svga'
  | 'rocket_svga'
  | 'rose_svga'
  | 'angel_svga'
  | 'angel_wings_svga'
  | 'romance_petals'
  | 'velvet_rose_svga'
  | 'diamond_ring_svga'
  | 'carriage_svga'
  | 'rolls_royce_svga'
  | 'bugatti_svga'
  | 'whale_svga'
  | 'fireworks_svga'
  | 'balloon_arch_svga'
  | 'cloud_bear_svga'
  | 'wedding_dress_svga'
  | 'moon_lotus_svga'
  | 'magic_book_svga'
  | 'dream_wedding_svga'
  | 'cupid_arrow_svga'
  | 'pearl_necklace_svga'
  | 'teddy_heart_svga'
  | 'kiss_svga'
  | 'moto_cruiser_svga'
  | 'wolf_svga'
  | 'phoenix_svga'
  | 'candy_town_svga'
  | 'astronaut_svga'
  | 'extra_castle_svga'
  | 'royal_crown_scene'
  | 'money_tree_alpha'
  | 'lightning_car_alpha'
  | 'gold_heli_alpha'
  | 'white_eagle_alpha'
  | 'phoenix_lava_alpha'
  | 'twin_dragon_alpha'
  | 'thunder_dragon_alpha'
  | 'warrior_chariot_svga'
  | 'cash_gun_svga'
  | 'roaring_lion_svga'
  | 'cp_perfume_svga'
  | 'rose_bouquet_svga'
  | 'twin_hearts_cp_svga'
  | 'love_roadster_svga'
  | 'cp_castle_svga';

export interface GiftItem {
  id: string;
  name: string;
  price: number;
  category: 'gifts' | 'custom' | 'lucky' | 'cp' | 'svip' | 'country' | 'backpack';
  badge?: 'diamond' | 'sound' | 'magic' | 'bonus' | 'star' | 'vip';
  effectType?: GiftEffectType;
  cinematicScene?: ShowcaseSceneType;
  specialTag?: string;
  soundPitch?: number;
  isLucky?: boolean;
  seatReactionSvgaUrl?: string;
  seatReactionStaticUrl?: string;
  seatReactionSoundUrl?: string;
  seatReactionDurationMs?: number;
}

export interface RoomParticipant {
  id: number | string;
  name: string;
  avatar?: string;
  level?: number;
  country?: string;
  equippedFrameId?: string | null;
  seatNum?: number | null;
}

// ---------------- REAL 3D & SVGA VIRTUAL GIFTS CATALOG ----------------
export const GIFTS_CATALOG: GiftItem[] = [
  // 1. الهدايا (Normal & Luxury SVGA Gifts — $1 = 1,000,000 coins economy)
  {
    id: 'rose_crystal',
    name: 'وردة الكريستال',
    price: 5000,
    category: 'gifts',
    badge: 'diamond',
    effectType: 'none'
  },
  {
    id: 'coffee_dallah',
    name: 'دلة الضيافة',
    price: 15000,
    category: 'gifts',
    badge: 'diamond',
    effectType: 'none'
  },
  {
    id: 'golden_mic',
    name: 'المايك الذهبي',
    price: 35000,
    category: 'gifts',
    badge: 'star',
    effectType: 'none'
  },
  {
    id: 'music_box',
    name: 'صندوق الموسيقى',
    price: 75000,
    category: 'gifts',
    badge: 'magic',
    effectType: 'sparkle'
  },
  {
    id: 'cute_tiger_kiss',
    name: 'النمر اللطيف',
    price: 150000,
    category: 'gifts',
    badge: 'magic',
    effectType: 'sparkle',
    specialTag: 'مميز'
  },
  {
    id: 'flip_flop_slap',
    name: 'صفعة الشبشب',
    price: 1000000,
    category: 'gifts',
    badge: 'magic',
    effectType: 'sparkle',
    specialTag: 'تفاعل',
    seatReactionSvgaUrl: '/svga/gifts/flip_flop_slap_emoji.svga?v=2',
    seatReactionStaticUrl: '/gifts/svga/flip_flop_slap_emoji.png',
    seatReactionSoundUrl: '/sounds/gifts/flip_flop_slap.mp3',
    seatReactionDurationMs: 2800
  },
  {
    id: 'cloud_bear',
    name: 'منطاد الدب السماوي',
    price: 300000,
    category: 'gifts',
    badge: 'magic',
    effectType: 'sparkle',
    cinematicScene: 'cloud_bear_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'balloon_arch',
    name: 'قوس البالونات',
    price: 500000,
    category: 'gifts',
    badge: 'magic',
    effectType: 'sparkle',
    cinematicScene: 'balloon_arch_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'royal_crown',
    name: 'التاج الملكي',
    price: 1000000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'crown_aura',
    cinematicScene: 'royal_crown_scene',
    specialTag: 'ملكي'
  },
  {
    id: 'candy_kingdom',
    name: 'مدينة الحلوى',
    price: 2000000,
    category: 'gifts',
    badge: 'magic',
    effectType: 'sparkle',
    cinematicScene: 'candy_town_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'cruiser_moto_gift',
    name: 'دراجة الكروم الكلاسيكية',
    price: 3000000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'meteor',
    cinematicScene: 'moto_cruiser_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'luxury_carriage',
    name: 'العربة الملكية',
    price: 3500000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'crown_aura',
    cinematicScene: 'carriage_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'rich_cash_gun',
    name: 'مدفع النقود الوردي',
    price: 4000000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'sparkle',
    cinematicScene: 'cash_gun_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'golden_money_tree',
    name: 'شجرة الثراء الذهبية',
    price: 4500000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'sparkle',
    cinematicScene: 'money_tree_alpha',
    specialTag: 'فاخر'
  },
  {
    id: 'moon_castle_wish',
    name: 'قلعة القمر الذهبية',
    price: 5000000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'fireworks',
    cinematicScene: 'extra_castle_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'rolls_limo',
    name: 'رولز رويس الفاخرة',
    price: 7500000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'crown_aura',
    cinematicScene: 'rolls_royce_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'angel_wings_gift',
    name: 'أجنحة الملاك الذهبية',
    price: 8500000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'sparkle',
    cinematicScene: 'angel_wings_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'luxury_yacht',
    name: 'اليخت الذهبي الملكي',
    price: 10000000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'sparkle',
    cinematicScene: 'yacht_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'lightning_hypercar',
    name: 'هايبركار البرق الأزرق',
    price: 12000000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'meteor',
    cinematicScene: 'lightning_car_alpha',
    specialTag: 'فاخر'
  },
  {
    id: 'bugatti_supercar',
    name: 'بوغاتي تشيرون',
    price: 15000000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'meteor',
    cinematicScene: 'bugatti_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'golden_helicopter',
    name: 'الهليكوبتر الذهبية',
    price: 18000000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'sparkle',
    cinematicScene: 'gold_heli_alpha',
    specialTag: 'VIP'
  },
  {
    id: 'golden_lion',
    name: 'الأسد المجنح الذهبي',
    price: 20000000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'crown_aura',
    cinematicScene: 'lion_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'private_jet',
    name: 'المقاتلة الأسطورية',
    price: 25000000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'meteor',
    cinematicScene: 'jet_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'royal_white_eagle',
    name: 'الصقر الأبيض الملكي',
    price: 28000000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'crown_aura',
    cinematicScene: 'white_eagle_alpha',
    specialTag: 'ملكي'
  },
  {
    id: 'deep_sea_whale',
    name: 'حوت المحيط المضيء',
    price: 30000000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'galaxy',
    cinematicScene: 'whale_svga',
    specialTag: 'أسطوري'
  },
  {
    id: 'imperial_king_set',
    name: 'التاج الإمبراطوري',
    price: 35000000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'crown_aura',
    cinematicScene: 'kingset_svga',
    specialTag: 'ملكي'
  },
  {
    id: 'imperial_castle',
    name: 'قصر الأحلام الملكي',
    price: 40000000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'fireworks',
    cinematicScene: 'castle_svga',
    specialTag: 'عرض ملكي'
  },
  {
    id: 'cyber_dragon',
    name: 'التنين الناري',
    price: 50000000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'dragon_flame',
    cinematicScene: 'dragon_svga',
    specialTag: 'ناري'
  },
  {
    id: 'golden_warrior_chariot',
    name: 'عربة المحارب الذهبي',
    price: 55000000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'crown_aura',
    cinematicScene: 'warrior_chariot_svga',
    specialTag: 'أسطوري'
  },
  {
    id: 'roaring_golden_lion',
    name: 'الأسد الذهبي البركاني',
    price: 60000000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'dragon_flame',
    cinematicScene: 'roaring_lion_svga',
    specialTag: 'أسطوري'
  },
  {
    id: 'lava_phoenix',
    name: 'عنقاء البركان الأسطورية',
    price: 65000000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'dragon_flame',
    cinematicScene: 'phoenix_lava_alpha',
    specialTag: 'أسطوري'
  },
  {
    id: 'mythic_thunder_dragon',
    name: 'تنين الرعد الأسطوري',
    price: 75000000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'dragon_flame',
    cinematicScene: 'thunder_dragon_alpha',
    specialTag: 'أسطوري'
  },
  {
    id: 'twin_dragon_guardian',
    name: 'حارس التنينين الأسطوري',
    price: 85000000,
    category: 'gifts',
    badge: 'vip',
    effectType: 'crown_aura',
    cinematicScene: 'twin_dragon_alpha',
    specialTag: 'أسطوري'
  },

  // 2. مَحْظُوظ (Lucky — 14 Dedicated Lucky Gifts, Combo & Instant Coin Rebate up to 500x)
  {
    id: 'lucky_clover',
    name: 'برسيم الحظ',
    price: 5000,
    category: 'lucky',
    badge: 'bonus',
    effectType: 'none',
    isLucky: true,
    specialTag: 'حظ ×500'
  },
  {
    id: 'golden_dice',
    name: 'نرد الحظ',
    price: 10000,
    category: 'lucky',
    badge: 'bonus',
    effectType: 'none',
    isLucky: true,
    specialTag: 'حظ ×500'
  },
  {
    id: 'lucky_coin_pouch',
    name: 'كيس العملات',
    price: 20000,
    category: 'lucky',
    badge: 'bonus',
    effectType: 'none',
    isLucky: true,
    specialTag: 'حظ ×500'
  },
  {
    id: 'crystal_pinwheel',
    name: 'طاحونة الحظ',
    price: 35000,
    category: 'lucky',
    badge: 'star',
    effectType: 'none',
    isLucky: true,
    specialTag: 'حظ ×500'
  },
  {
    id: 'lucky_horseshoe',
    name: 'حدوة الحظ',
    price: 50000,
    category: 'lucky',
    badge: 'bonus',
    effectType: 'none',
    isLucky: true,
    specialTag: 'حظ ×500'
  },
  {
    id: 'lucky_chest',
    name: 'صندوق الكنز',
    price: 75000,
    category: 'lucky',
    badge: 'bonus',
    effectType: 'none',
    isLucky: true,
    specialTag: 'حظ ×500'
  },
  {
    id: 'lucky_bell',
    name: 'جرس الحظ',
    price: 100000,
    category: 'lucky',
    badge: 'star',
    effectType: 'none',
    isLucky: true,
    specialTag: 'حظ ×500'
  },
  {
    id: 'celestial_orb',
    name: 'كرة الحظ',
    price: 150000,
    category: 'lucky',
    badge: 'star',
    effectType: 'none',
    isLucky: true,
    specialTag: 'حظ ×500'
  },
  {
    id: 'lucky_777',
    name: 'سبعة الحظ 777',
    price: 200000,
    category: 'lucky',
    badge: 'vip',
    effectType: 'none',
    isLucky: true,
    specialTag: 'حظ ×500'
  },
  {
    id: 'nebula_rocket',
    name: 'صاروخ الحظ',
    price: 250000,
    category: 'lucky',
    badge: 'vip',
    effectType: 'none',
    isLucky: true,
    specialTag: 'حظ ×500'
  },
  {
    id: 'lucky_wheel',
    name: 'عجلة الحظ',
    price: 300000,
    category: 'lucky',
    badge: 'vip',
    effectType: 'none',
    isLucky: true,
    specialTag: 'حظ ×500'
  },
  {
    id: 'lucky_trophy',
    name: 'كأس المليونير',
    price: 400000,
    category: 'lucky',
    badge: 'vip',
    effectType: 'none',
    isLucky: true,
    specialTag: 'حظ ×500'
  },
  {
    id: 'lucky_barcelona',
    name: 'شعار برشلونة',
    price: 500000,
    category: 'lucky',
    badge: 'vip',
    effectType: 'none',
    isLucky: true,
    specialTag: 'حظ ×500'
  },
  {
    id: 'lucky_real_madrid',
    name: 'شعار ريال مدريد',
    price: 500000,
    category: 'lucky',
    badge: 'vip',
    effectType: 'none',
    isLucky: true,
    specialTag: 'حظ ×500'
  },

  // 3. CP (Romance — 12 Curated Couple & Love SVGA Gifts ordered simplest to strongest)
  {
    id: 'kiss_love',
    name: 'قبلة الحب',
    price: 20000,
    category: 'cp',
    badge: 'magic',
    effectType: 'hearts',
    cinematicScene: 'kiss_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'teddy_love',
    name: 'دبدوب الحب',
    price: 52000,
    category: 'cp',
    badge: 'magic',
    effectType: 'hearts',
    cinematicScene: 'teddy_heart_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'love_lock',
    name: 'وردة العشق',
    price: 131400,
    category: 'cp',
    badge: 'magic',
    effectType: 'petal_storm',
    cinematicScene: 'velvet_rose_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'cupid_arrow',
    name: 'سهم كيوبيد',
    price: 250000,
    category: 'cp',
    badge: 'star',
    effectType: 'hearts',
    cinematicScene: 'cupid_arrow_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'diamond_heart_cp',
    name: 'عطر القلوب',
    price: 520000,
    category: 'cp',
    badge: 'diamond',
    effectType: 'hearts',
    cinematicScene: 'cp_perfume_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'rose_bouquet',
    name: 'باقة العشق',
    price: 880000,
    category: 'cp',
    badge: 'magic',
    effectType: 'petal_storm',
    cinematicScene: 'rose_bouquet_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'pearl_necklace',
    name: 'عقد اللؤلؤ',
    price: 1314000,
    category: 'cp',
    badge: 'vip',
    effectType: 'diamond_burst',
    cinematicScene: 'pearl_necklace_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'twin_rings',
    name: 'توأم القلوب',
    price: 2500000,
    category: 'cp',
    badge: 'vip',
    effectType: 'hearts',
    cinematicScene: 'twin_hearts_cp_svga',
    specialTag: 'رومانسي'
  },
  {
    id: 'cp_ruby_ring',
    name: 'خاتم الوعد الماسي',
    price: 3500000,
    category: 'cp',
    badge: 'diamond',
    effectType: 'diamond_burst',
    cinematicScene: 'diamond_ring_svga',
    specialTag: 'ألماس'
  },
  {
    id: 'wedding_gown',
    name: 'سيارة العشق',
    price: 8888000,
    category: 'cp',
    badge: 'vip',
    effectType: 'sparkle',
    cinematicScene: 'love_roadster_svga',
    specialTag: 'فاخر'
  },
  {
    id: 'dream_wedding',
    name: 'حفل الزفاف الملكي',
    price: 13140000,
    category: 'cp',
    badge: 'vip',
    effectType: 'fireworks',
    cinematicScene: 'dream_wedding_svga',
    specialTag: 'زفاف'
  },
  {
    id: 'astronaut_love',
    name: 'قصر العشاق الملكي',
    price: 25000000,
    category: 'cp',
    badge: 'vip',
    effectType: 'crown_aura',
    cinematicScene: 'cp_castle_svga',
    specialTag: 'ملكي'
  },

  // 4. حقيبة الظهر (Free / Inventory Gifts)
  {
    id: 'free_spark_heart',
    name: 'وردة مجانية',
    price: 0,
    category: 'backpack',
    badge: 'magic',
    effectType: 'none'
  },
  {
    id: 'free_star_badge',
    name: 'مايك مجاني',
    price: 0,
    category: 'backpack',
    badge: 'star',
    effectType: 'none'
  },
  {
    id: 'free_mint_tea',
    name: 'قهوة ضيافة',
    price: 0,
    category: 'backpack',
    badge: 'diamond',
    effectType: 'none'
  },
  {
    id: 'free_gift_box',
    name: 'صندوق نغم',
    price: 0,
    category: 'backpack',
    badge: 'bonus',
    effectType: 'none'
  }
];
