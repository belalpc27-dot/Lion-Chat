import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronUp,
  Crown,
  Users,
  Briefcase
} from 'lucide-react';
import { User, Room } from '../types.ts';
import { getUnifiedBalance } from '../utils/wallet.ts';
import { GiftSvgArt, GiftEffectType, preloadLuckyVisualAssets } from './GiftSvgArt.tsx';
import { CoinEmblem3D } from './CoinEmblem3D.tsx';
import { useAppI18n } from '../utils/i18n.tsx';
import { useBottomSheetSwipe } from '../hooks/useBottomSheetSwipe.ts';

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
  | 'roaring_lion_svga';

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

export interface GiftSheetProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User;
  activeRoom: Room | null;
  seatOccupants?: Record<number, any>;
  roomParticipants?: RoomParticipant[];
  initialTargetUser?: { id: number | string; name: string; avatar?: string } | 'all' | null;
  onSendGift: (
    gift: GiftItem,
    quantity: number,
    targetUser: { id: number | string; name: string; avatar?: string } | 'all'
  ) => void;
  onOpenRecharge?: () => void;
  isPerformanceMode?: boolean;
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

  // 3. CP (Romance — Exclusive Couple & Love SVGA Gifts)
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
    name: 'قلب الألماس',
    price: 520000,
    category: 'cp',
    badge: 'diamond',
    effectType: 'hearts',
    cinematicScene: 'romance_petals',
    specialTag: 'CP'
  },
  {
    id: 'rose_bouquet',
    name: 'هلال وزهور اللوتس',
    price: 880000,
    category: 'cp',
    badge: 'magic',
    effectType: 'petal_storm',
    cinematicScene: 'moon_lotus_svga',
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
    name: 'خاتم التوأم الماسي',
    price: 2500000,
    category: 'cp',
    badge: 'vip',
    effectType: 'diamond_burst',
    cinematicScene: 'diamond_ring_svga',
    specialTag: 'SVGA'
  },
  {
    id: 'cp_ruby_ring',
    name: 'خاتم الوعد الماسي',
    price: 3500000,
    category: 'cp',
    badge: 'diamond',
    effectType: 'diamond_burst',
    cinematicScene: 'romance_petals',
    specialTag: 'رومانسي'
  },
  {
    id: 'wedding_gown',
    name: 'فستان الزفاف',
    price: 8888000,
    category: 'cp',
    badge: 'vip',
    effectType: 'sparkle',
    cinematicScene: 'wedding_dress_svga',
    specialTag: 'زفاف'
  },
  {
    id: 'dream_wedding',
    name: 'قوس الزفاف الملكي',
    price: 13140000,
    category: 'cp',
    badge: 'vip',
    effectType: 'fireworks',
    cinematicScene: 'dream_wedding_svga',
    specialTag: 'ملكي'
  },
  {
    id: 'astronaut_love',
    name: 'عشاق الفضاء',
    price: 25000000,
    category: 'cp',
    badge: 'vip',
    effectType: 'galaxy',
    cinematicScene: 'astronaut_svga',
    specialTag: 'أسطوري'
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

const QUANTITY_PRESETS = [
  { count: 1, label: 'أنت فريد' },
  { count: 10, label: 'عشرة على عشرة' },
  { count: 66, label: 'سنة سعيدة' },
  { count: 99, label: 'أحبك للأبد' },
  { count: 188, label: 'ثراء دائم' },
  { count: 520, label: 'أحبك' },
  { count: 1314, label: 'مدى الحياة' }
];

export function GiftSheet({
  isOpen,
  onClose,
  currentUser,
  activeRoom,
  seatOccupants = {},
  roomParticipants = [],
  initialTargetUser = null,
  onSendGift,
  onOpenRecharge,
  isPerformanceMode = false
}: GiftSheetProps) {
  const [activeTab, setActiveTab] = useState<'gifts' | 'lucky' | 'cp' | 'backpack'>('gifts');
  const [selectedGiftId, setSelectedGiftId] = useState<string>('rose_crystal');
  const [quantity, setQuantity] = useState<number>(1);
  const [showQuantityMenu, setShowQuantityMenu] = useState<boolean>(false);
  const [showRecipientMenu, setShowRecipientMenu] = useState<boolean>(false);

  const [targetRecipient, setTargetRecipient] = useState<{ id: number | string; name: string; avatar?: string } | 'all'>(() => {
    if (initialTargetUser) return initialTargetUser;
    if (activeRoom) {
      return {
        id: activeRoom.ownerId,
        name: activeRoom.name || 'المضيف',
        avatar: activeRoom.image || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'
      };
    }
    return 'all';
  });

  React.useEffect(() => {
    if (!isOpen) {
      setShowRecipientMenu(false);
      setShowQuantityMenu(false);
      return;
    }
    preloadLuckyVisualAssets();
    if (initialTargetUser) {
      setTargetRecipient(initialTargetUser);
    } else if (activeRoom) {
      setTargetRecipient(prev => {
        if (prev === 'all') return 'all';
        const stillInRoom =
          String(prev.id) === String(activeRoom.ownerId) ||
          Object.values(seatOccupants || {}).some((occ: any) => occ && String(occ.id) === String(prev.id)) ||
          roomParticipants.some(p => String(p.id) === String(prev.id));
        if (stillInRoom) return prev;
        return {
          id: activeRoom.ownerId,
          name: activeRoom.name || 'المضيف',
          avatar: activeRoom.image || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'
        };
      });
    }
  }, [isOpen, initialTargetUser, activeRoom?.id]);

  const userBalance = getUnifiedBalance(currentUser);

  const recipientList = React.useMemo(() => {
    const list: Array<{ id: number | string; name: string; avatar?: string; isAll?: boolean; seatNum?: number | null }> = [
      {
        id: 'all',
        name: 'جميع من على المايك',
        avatar: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=150',
        isAll: true
      }
    ];
    const seenIds = new Set<string>(['all']);

    Object.entries(seatOccupants).forEach(([seatNumStr, occ]: [string, any]) => {
      if (!occ || !occ.id) return;
      const key = String(occ.id);
      if (seenIds.has(key)) return;
      seenIds.add(key);
      list.push({
        id: occ.id,
        name: occ.name || `المقعد ${seatNumStr}`,
        avatar: occ.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
        seatNum: Number(seatNumStr)
      });
    });

    roomParticipants.forEach((p) => {
      if (!p || !p.id) return;
      const key = String(p.id);
      if (seenIds.has(key)) return;
      seenIds.add(key);
      list.push({
        id: p.id,
        name: p.name,
        avatar: p.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
        seatNum: p.seatNum ?? null
      });
    });

    if (initialTargetUser && initialTargetUser !== 'all' && initialTargetUser.id !== undefined) {
      const key = String(initialTargetUser.id);
      if (!seenIds.has(key)) {
        seenIds.add(key);
        list.push({
          id: initialTargetUser.id,
          name: initialTargetUser.name || `عضو #${key}`,
          avatar: initialTargetUser.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
          seatNum: null
        });
      }
    }

    if (activeRoom && activeRoom.ownerId && !seenIds.has(String(activeRoom.ownerId))) {
      seenIds.add(String(activeRoom.ownerId));
      list.push({
        id: activeRoom.ownerId,
        name: `المضيف (${activeRoom.name})`,
        avatar: activeRoom.image || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
        seatNum: null
      });
    }

    return list;
  }, [activeRoom, seatOccupants, roomParticipants, initialTargetUser]);

  const currentTabGifts = GIFTS_CATALOG.filter(g => g.category === activeTab);
  const selectedGift = GIFTS_CATALOG.find(g => g.id === selectedGiftId) || currentTabGifts[0] || GIFTS_CATALOG[0];

  const effectiveRecipientIds = React.useMemo(() => {
    if (targetRecipient === 'all') {
      const seatedIds = Array.from(
        new Set(
          Object.values(seatOccupants || {})
            .filter((occ: any) => occ && occ.id !== undefined && String(occ.id) !== String(currentUser?.id ?? ''))
            .map((occ: any) => String(occ.id).trim())
            .filter((id: string) => id && !isNaN(Number(id)) && Number(id) > 0)
        )
      );
      if (seatedIds.length > 0) return seatedIds;
      if (activeRoom?.ownerId && !isNaN(Number(activeRoom.ownerId)) && Number(activeRoom.ownerId) > 0) {
        return [String(activeRoom.ownerId)];
      }
      return [];
    }
    if (targetRecipient && targetRecipient.id !== undefined) {
      const rid = String(targetRecipient.id).trim();
      if (rid && !isNaN(Number(rid)) && Number(rid) > 0) return [rid];
    }
    return [];
  }, [targetRecipient, seatOccupants, currentUser?.id, activeRoom?.ownerId]);
  const effectiveRecipientCount = Math.max(1, effectiveRecipientIds.length);
  const totalCost = selectedGift ? (selectedGift.price * quantity * effectiveRecipientCount) : 0;
  const hasEnoughBalance = userBalance >= totalCost;

  const { dir } = useAppI18n();
  const giftHandleRef = useRef<HTMLDivElement | null>(null);
  const { sheetRef: giftSheetRef, backdropRef: giftBackdropRef } = useBottomSheetSwipe({
    isOpen,
    onClose,
    handleRef: giftHandleRef,
    headerDragHeight: 56,
  });

  const handleSend = () => {
    if (!selectedGift) return;

    if (!hasEnoughBalance && selectedGift.price > 0) {
      if (onOpenRecharge) {
        onOpenRecharge();
      }
      return;
    }

    onSendGift(selectedGift, quantity, targetRecipient);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[125] flex flex-col justify-end pointer-events-auto select-none" dir={dir}>
          {/* Backdrop */}
          <motion.div
            ref={giftBackdropRef}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65 z-0"
          />

          {/* Bottom Sheet Modal Container (Pure Minimal Dark Tray) */}
          <motion.div
            ref={giftSheetRef}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'tween', duration: 0.21, ease: [0.22, 1, 0.36, 1] }}
            style={{ transform: 'translate3d(0, 0, 0)', willChange: 'transform', contain: 'layout paint style' }}
            className="relative z-10 w-full max-w-md mx-auto bg-[#0E0E12] border-t border-white/[0.1] text-white rounded-t-[24px] flex flex-col overflow-hidden h-[calc(440px+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] max-h-[85dvh] overscroll-contain"
          >
            {/* 1. TOP CATEGORY TABS & INVENTORY */}
            <div ref={giftHandleRef} data-sheet-handle="true" className="flex items-center justify-between px-4 pt-2.5 pb-2 border-b border-white/[0.06] shrink-0 bg-[#0E0E12] touch-none">
              <div className="flex items-center gap-6 overflow-x-auto scrollbar-none py-0.5 text-sm font-semibold">
                {(
                  [
                    { id: 'gifts', label: 'الهدايا' },
                    { id: 'lucky', label: 'مَحْظُوظ' },
                    { id: 'cp', label: 'CP' }
                  ] as const
                ).map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setActiveTab(tab.id);
                      const firstInTab = GIFTS_CATALOG.find(g => g.category === tab.id);
                      if (firstInTab) setSelectedGiftId(firstInTab.id);
                    }}
                    className={`flex flex-col items-center transition-colors shrink-0 cursor-pointer ${
                      activeTab === tab.id ? 'text-white font-bold' : 'text-white/45 hover:text-white/85'
                    }`}
                  >
                    <span className="text-[13.5px] whitespace-nowrap">{tab.label}</span>
                    <div className="h-[3px] mt-1.5 flex items-center justify-center">
                      {activeTab === tab.id && (
                        <motion.div
                          layoutId="activeGiftTabIndicator"
                          className="w-4 h-[2.5px] bg-white rounded-full"
                        />
                      )}
                    </div>
                  </button>
                ))}
              </div>

              {/* Backpack Icon */}
              <button
                onClick={() => {
                  setActiveTab('backpack');
                  const firstInBackpack = GIFTS_CATALOG.find(g => g.category === 'backpack');
                  if (firstInBackpack) setSelectedGiftId(firstInBackpack.id);
                }}
                className={`p-1.5 rounded-xl transition-colors shrink-0 relative cursor-pointer ${
                  activeTab === 'backpack' ? 'bg-white/12 text-white' : 'text-white/45 hover:text-white/85'
                }`}
                title="حقيبة الهدايا الخاصة بي"
              >
                <Briefcase size={18} className="stroke-[2]" />
              </button>
            </div>

            {/* 2. RECIPIENT SELECTOR BAR + OVERLAY DROPDOWN (Clean Minimal Bar) */}
            <div className="relative shrink-0">
              <div className="flex items-center justify-between px-4 py-2 bg-[#0E0E12] border-b border-white/[0.05] text-xs text-white/70">
                <div className="flex items-center gap-2 truncate">
                  <span className="text-[11px] text-white/45 shrink-0">إرسال إلى:</span>
                  <button
                    onClick={() => setShowRecipientMenu(prev => !prev)}
                    className="flex items-center gap-1.5 bg-white/[0.06] hover:bg-white/[0.1] px-2.5 py-1 rounded-full border border-white/[0.08] transition-colors truncate cursor-pointer"
                  >
                    {targetRecipient === 'all' ? (
                      <div className="flex items-center gap-1.5 text-white font-semibold truncate">
                        <Users size={12} className="text-white/75" />
                        <span className="truncate text-[11.5px]">جميع من على المايك</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 truncate">
                        {targetRecipient.avatar ? (
                          <img
                            src={targetRecipient.avatar}
                            className="w-4 h-4 rounded-full object-cover"
                            alt=""
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <Crown size={12} className="text-amber-300" />
                        )}
                        <span data-no-translate="true" className="font-semibold text-white truncate max-w-[130px] text-[11.5px]">{targetRecipient.name}</span>
                      </div>
                    )}
                    <ChevronUp size={12} className={`text-white/50 transition-transform ${showRecipientMenu ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              </div>

              {/* Floating Recipient Dropdown Menu */}
              <AnimatePresence>
                {showRecipientMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.14 }}
                    className="absolute top-full inset-x-0 bg-[#15151C]/[0.99] border-b border-white/[0.08] px-3.5 py-2.5 flex flex-wrap gap-1.5 z-30 max-h-44 overflow-y-auto shadow-2xl"
                  >
                    {recipientList.map((rec) => {
                      const isSelected =
                        (targetRecipient === 'all' && rec.id === 'all') ||
                        (typeof targetRecipient === 'object' && String(targetRecipient?.id) === String(rec.id));
                      return (
                        <button
                          key={String(rec.id)}
                          onClick={() => {
                            setTargetRecipient(rec.id === 'all' ? 'all' : { id: rec.id, name: rec.name, avatar: rec.avatar });
                            setShowRecipientMenu(false);
                          }}
                          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-white text-[#0E0E12] font-bold'
                              : 'bg-white/[0.06] hover:bg-white/[0.12] text-white/80'
                          }`}
                        >
                          {rec.avatar && (
                            <img src={rec.avatar} className="w-4 h-4 rounded-full object-cover" alt="" referrerPolicy="no-referrer" />
                          )}
                          <span data-no-translate={rec.isAll ? undefined : 'true'}>{rec.name}</span>
                          {!rec.isAll && (
                            <span
                              className={`text-[9px] px-1.5 rounded-full ${
                                rec.seatNum
                                  ? (isSelected ? 'bg-black/15 text-[#0E0E12]' : 'bg-white/10 text-amber-300')
                                  : (isSelected ? 'bg-black/15 text-[#0E0E12]' : 'bg-white/10 text-white/55')
                              }`}
                            >
                              {rec.seatNum ? `مايك ${rec.seatNum}` : 'مستمع'}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* 3. PURE MINIMAL 4-COLUMN GIFT GRID (No cards, no badges, no clutter — only clean icon + coin price) */}
            <div className="flex-1 min-h-0 px-3 py-3 overflow-y-auto scrollbar-thin grid grid-cols-4 gap-x-2.5 gap-y-4 content-start auto-rows-max">
              {currentTabGifts.map((gift) => {
                const isSelected = selectedGiftId === gift.id;
                const hasEffect = Boolean(gift.effectType && gift.effectType !== 'none');

                return (
                  <button
                    key={gift.id}
                    type="button"
                    onClick={() => setSelectedGiftId(gift.id)}
                    title={gift.name}
                    aria-label={gift.name}
                    className={`relative flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl cursor-pointer transition-all duration-150 select-none ${
                      isSelected
                        ? (gift.category === 'cp'
                            ? 'bg-gradient-to-b from-rose-500/[0.16] to-amber-300/[0.06] ring-1 ring-rose-300/60 scale-[1.04] z-10'
                            : 'bg-white/[0.08] ring-1 ring-white/40 scale-[1.03] z-10')
                        : 'bg-transparent hover:bg-white/[0.03]'
                    }`}
                  >
                    {/* Clean Gift Visual */}
                    <div
                      className={`flex items-center justify-center overflow-hidden ${
                        gift.category === 'cp'
                          ? 'w-[68px] h-[68px] rounded-2xl bg-transparent'
                          : 'w-[64px] h-[64px] rounded-xl bg-transparent'
                      }`}
                    >
                      <GiftSvgArt
                        giftId={gift.id}
                        size={gift.category === 'cp' ? 64 : 60}
                        animated={!gift.isLucky && gift.category !== 'lucky' && isSelected && hasEffect && !isPerformanceMode}
                      />
                    </div>

                    {/* Clean Price + Coin Vector Only */}
                    <div className="flex items-center justify-center gap-1 mt-1.5 leading-none max-w-full">
                      <span className="text-[11px] font-bold text-white/95 tabular-nums tracking-tight truncate">
                        {gift.price === 0 ? 'مجاناً' : gift.price.toLocaleString('en-US')}
                      </span>
                      {gift.price > 0 && (
                        <CoinEmblem3D className="w-3.5 h-3.5 shrink-0" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* 4. FOOTER ACTION BAR */}
            <div
              style={{ paddingBottom: 'calc(0.625rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
              className="px-3.5 pt-2.5 bg-[#0E0E12] border-t border-white/[0.06] flex items-center justify-between shrink-0"
            >
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenRecharge}
                  className="flex items-center gap-1.5 bg-[#191920] hover:bg-[#22222B] border border-white/[0.08] rounded-full px-3 py-1 text-white font-bold text-xs sm:text-[13px] tabular-nums transition-colors cursor-pointer"
                >
                  <CoinEmblem3D className="w-4 h-4 shrink-0" />
                  <span>{userBalance.toLocaleString()}</span>
                  <span className="text-white/55 text-[11px] ms-0.5 inline-block rtl-flip">&lt;</span>
                </button>
              </div>

              <div className="flex items-center gap-2 relative">
                <div className="relative">
                  <button
                    onClick={() => setShowQuantityMenu(prev => !prev)}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1C1C24] hover:bg-[#252530] border border-white/[0.1] text-white text-xs font-bold transition-colors cursor-pointer"
                    title="تحديد عدد الهدايا"
                  >
                    <ChevronUp size={13} className={`text-white/65 transition-transform ${showQuantityMenu ? 'rotate-180' : ''}`} />
                    <span className="tabular-nums">{quantity}</span>
                  </button>

                  <AnimatePresence>
                    {showQuantityMenu && (
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        className="absolute bottom-full left-0 mb-2 w-44 bg-[#16161D] border border-white/10 rounded-2xl p-1.5 shadow-2xl z-30 flex flex-col gap-1"
                      >
                        <div className="text-[10px] text-white/45 font-bold px-2 py-0.5 border-b border-white/[0.06]">
                          اختر كمية الإرسال:
                        </div>
                        {QUANTITY_PRESETS.map((preset) => (
                          <button
                            key={preset.count}
                            onClick={() => {
                              setQuantity(preset.count);
                              setShowQuantityMenu(false);
                            }}
                            className={`flex items-center justify-between px-2.5 py-1 rounded-xl text-xs transition-colors cursor-pointer ${
                              quantity === preset.count
                                ? 'bg-white text-[#0E0E12] font-bold'
                                : 'hover:bg-white/10 text-white/85'
                            }`}
                          >
                            <span className="font-bold tabular-nums">{preset.count}</span>
                            <span className="text-[10px] opacity-75">{preset.label}</span>
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <button
                  onClick={handleSend}
                  disabled={!selectedGift}
                  title={totalCost > 0 ? `الإجمالي: ${totalCost.toLocaleString('en-US')} كوينز` : undefined}
                  className="bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] hover:brightness-105 active:scale-95 disabled:opacity-50 text-[#111116] font-black text-xs sm:text-[13px] px-4 py-1.5 rounded-full transition-transform flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <span>إرسال</span>
                  {selectedGift && selectedGift.price > 0 && (effectiveRecipientCount > 1 || quantity > 1) && (
                    <span className="text-[10.5px] font-black opacity-85 tabular-nums">
                      ({totalCost.toLocaleString('en-US')})
                    </span>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
