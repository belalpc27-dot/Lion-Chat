import type { StoreFrameItem } from './storeCatalog.ts';
import type { SpecialIdTier } from '../utils/specialId.ts';

export type StaffCosmeticRank = 'admin' | 'super_admin' | 'both';

export interface StaffFrameDefinition extends StoreFrameItem {
  staffRoleTarget: StaffCosmeticRank;
  tagLabel: string;
  sourceTitle?: string;
}

export interface StaffBadgeItem {
  id: string;
  name: string;
  shortLabel: string;
  subtitle: string;
  staffRoleTarget: StaffCosmeticRank;
  renderMode: 'artwork_only' | 'artwork_with_label';
  crestImageUrl: string;
  gradientClass: string;
  borderClass: string;
  textClass: string;
  accentHex: string;
}

export interface SpecialIdBadgeAsset {
  tier: Exclude<SpecialIdTier, 0>;
  codeLabel: string;
  titleAr: string;
  crestImageUrl: string;
  barGradientClass: string;
  borderClass: string;
  textClass: string;
  glowShadow: string;
}

/**
 * Curated Admin & Super Admin Frames sourced directly from https://svgagifts.com/badges
 * (plus top site animated SVGA royalty frames for bonus variety).
 */
export const ADMIN_STAFF_FRAMES: StaffFrameDefinition[] = [
  // --- Admin Frame (1) ---
  {
    id: 'staff_golden_crown_admin',
    name: 'إطار الأدمن التاج الذهبي',
    sourceTitle: 'Golden Crown Admin Frame',
    subtitle: 'أجنحة ذهبية مكللة بجوهرة زرقاء وشعار ADMIN الرسمي',
    tier: 'epic',
    price: 0,
    durationDays: 3650,
    isAnimated: true,
    vipOnly: true,
    category: 'classic',
    preCutoutUrl: '/staff-cosmetics/frames/staff_golden_crown_admin.png?v=2',
    avatarScaleRatio: 0.94,
    fallbackScaleRatio: 1.63,
    offsetXRatio: 0,
    offsetYRatio: 0,
    motionType: 'astrolabe_spin',
    staffRoleTarget: 'admin',
    tagLabel: 'إطار أدمن',
  },

  // --- Super Admin Frame (1) ---
  {
    id: 'staff_golden_super_admin',
    name: 'إطار السوبر أدمن الذهبي الملكي',
    sourceTitle: 'Golden Super Admin Badge Frame',
    subtitle: 'أجنحة ذهبية فاخرة ولافتة Super Admin مرصعة بالياقوت',
    tier: 'royal',
    price: 0,
    durationDays: 3650,
    isAnimated: true,
    vipOnly: true,
    category: 'classic',
    preCutoutUrl: '/staff-cosmetics/frames/staff_golden_super_admin.png?v=2',
    avatarScaleRatio: 0.96,
    fallbackScaleRatio: 1.54,
    offsetXRatio: 0,
    offsetYRatio: 0,
    motionType: 'phoenix_ember',
    staffRoleTarget: 'super_admin',
    tagLabel: 'سوبر أدمن',
  },
];

/**
 * Curated Admin, Super Admin & Owner Badges selected by the owner from https://svgagifts.com/badges
 */
export const ADMIN_STAFF_BADGES: StaffBadgeItem[] = [
  {
    id: 'badge_golden_wings_admin',
    name: 'شارة الأدمن بالأجنحة الذهبية',
    shortLabel: 'Admin',
    subtitle: 'Golden Wings Admin Badge — شارة الأدمن الذهبية المجنحة',
    staffRoleTarget: 'admin',
    renderMode: 'artwork_only',
    crestImageUrl: '/staff-cosmetics/badges/badge_golden_wings_admin.png',
    gradientClass: 'from-[#B45309] via-[#D97706] to-[#F59E0B]',
    borderClass: 'border-amber-200/90',
    textClass: 'text-amber-50',
    accentHex: '#F59E0B',
  },
  {
    id: 'badge_country_super_admin',
    name: 'شارة سوبر أدمن الدولة الذهبية',
    shortLabel: 'Country Super Admin',
    subtitle: 'Country Super Admin Badge — درع القيادة الذهبي والقرمزي',
    staffRoleTarget: 'super_admin',
    renderMode: 'artwork_only',
    crestImageUrl: '/staff-cosmetics/badges/badge_country_super_admin.png',
    gradientClass: 'from-[#B91C1C] via-[#D97706] to-[#FBBF24]',
    borderClass: 'border-amber-200/95',
    textClass: 'text-white',
    accentHex: '#F59E0B',
  },
  {
    id: 'badge_golden_owner',
    name: 'وسام القيادة المالك الذهبي',
    shortLabel: 'OWNER',
    subtitle: 'Golden Owner Badge — الشارة الذهبية الزرقاء الملكية',
    staffRoleTarget: 'super_admin',
    renderMode: 'artwork_only',
    crestImageUrl: '/staff-cosmetics/badges/badge_golden_owner.png',
    gradientClass: 'from-[#1E3A8A] via-[#2563EB] to-[#D97706]',
    borderClass: 'border-amber-200/95',
    textClass: 'text-amber-50',
    accentHex: '#FBBF24',
  },
];

/**
 * Tier 1..5 Special ID Strength Crests sourced from https://svgagifts.com/badges
 * Progression scales smoothly with Special ID rarity & strength!
 */
export const SPECIAL_ID_BADGES_BY_TIER: Record<Exclude<SpecialIdTier, 0>, SpecialIdBadgeAsset> = {
  1: {
    tier: 1,
    codeLabel: 'ID · L1',
    titleAr: 'الآيدي السداسي الوردي (المستوى 1)',
    crestImageUrl: '/staff-cosmetics/id-badges/id_set_tier1.png',
    barGradientClass: 'from-[#4A1C24] via-[#7F3441] to-[#B76E79]',
    borderClass: 'border-[#F3C5CA]/85',
    textClass: 'text-[#FFF5F6]',
    glowShadow: 'shadow-[0_2px_8px_rgba(183,110,121,0.34)]',
  },
  2: {
    tier: 2,
    codeLabel: 'ID · L2',
    titleAr: 'الآيدي السداسي الفضي المجنّح (المستوى 2)',
    crestImageUrl: '/staff-cosmetics/id-badges/id_set_tier2.png',
    barGradientClass: 'from-[#1E293B] via-[#334155] to-[#64748B]',
    borderClass: 'border-slate-200/85',
    textClass: 'text-slate-50',
    glowShadow: 'shadow-[0_2px_10px_rgba(100,116,139,0.36)]',
  },
  3: {
    tier: 3,
    codeLabel: 'ID · L3',
    titleAr: 'الآيدي البلوري الجليدي (المستوى 3)',
    crestImageUrl: '/staff-cosmetics/id-badges/id_set_tier3.png',
    barGradientClass: 'from-[#0C4A6E] via-[#0284C7] to-[#38BDF8]',
    borderClass: 'border-sky-200/95',
    textClass: 'text-sky-50',
    glowShadow: 'shadow-[0_2px_12px_rgba(14,165,233,0.42)]',
  },
  4: {
    tier: 4,
    codeLabel: 'ID · L4',
    titleAr: 'الآيدي الملكي البنفسجي والذهبي (المستوى 4)',
    crestImageUrl: '/staff-cosmetics/id-badges/id_set_tier4.png',
    barGradientClass: 'from-[#4C1D95] via-[#7C3AED] to-[#D97706]',
    borderClass: 'border-amber-200/95',
    textClass: 'text-amber-50',
    glowShadow: 'shadow-[0_2px_14px_rgba(124,58,237,0.46)]',
  },
  5: {
    tier: 5,
    codeLabel: 'ID · L5',
    titleAr: 'التاج الكريستالي الذهبي الأسطوري (المستوى 5)',
    crestImageUrl: '/staff-cosmetics/id-badges/id_set_tier5.png',
    barGradientClass: 'from-[#78350F] via-[#B45309] to-[#7C3AED]',
    borderClass: 'border-[#FEF08A]',
    textClass: 'text-[#FFFBEB]',
    glowShadow: 'shadow-[0_3px_16px_rgba(245,158,11,0.56)]',
  },
};

export const COIN_SELLER_BADGE_ID = 'badge_coin_seller';

/**
 * Automatic Coin Seller role tag displayed on profiles whenever `user.isRechargeAgent === true`.
 * Kept separate from `ADMIN_STAFF_BADGES` so it auto-activates/deactivates solely with recharge agency status.
 */
export const COIN_SELLER_BADGE: StaffBadgeItem = {
  id: COIN_SELLER_BADGE_ID,
  name: 'شارة بائع العملات',
  shortLabel: 'COIN SELLER',
  subtitle: 'وكيل شحن معتمد · تتفعل تلقائياً عند تفعيل وكالة الشحن',
  staffRoleTarget: 'both',
  renderMode: 'artwork_only',
  crestImageUrl: '/staff-cosmetics/badges/badge_coin_seller.png',
  gradientClass: 'from-[#065F46] via-[#047857] to-[#D97706]',
  borderClass: 'border-amber-200/95',
  textClass: 'text-amber-50',
  accentHex: '#10B981',
};

export const ALL_STAFF_FRAME_IDS = new Set(ADMIN_STAFF_FRAMES.map((f) => f.id));
export const ALL_STAFF_BADGE_IDS = new Set(ADMIN_STAFF_BADGES.map((b) => b.id));

export function getStaffFrameById(id?: string | null): StaffFrameDefinition | undefined {
  if (!id) return undefined;
  return ADMIN_STAFF_FRAMES.find((f) => f.id === id);
}

export function getStaffBadgeById(id?: string | null): StaffBadgeItem | undefined {
  if (!id) return undefined;
  if (id === COIN_SELLER_BADGE_ID) return COIN_SELLER_BADGE;
  return ADMIN_STAFF_BADGES.find((b) => b.id === id);
}
