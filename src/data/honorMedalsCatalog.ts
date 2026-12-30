import type { User } from '../types';
import { calculateLevelFromXp } from '../utils/levels.ts';

export type HonorMedalCategory = 'activity' | 'recharge' | 'level' | 'giving' | 'social';
export type HonorMedalTabGroup = 'achievement' | 'gift' | 'activity';
export type HonorMedalRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';

export interface HonorMedalTier {
  level: number;
  label: string;
  title: string;
  shortGoalLabel: string;
  conditionText: string;
  target: number;
  stars: number;
  svgaUrl: string;
  previewUrl: string;
  hueFilterClass: string;
  glowClass: string;
}

export interface HonorMedalDefinition {
  id: string;
  order: number;
  name: string;
  subtitle: string;
  description: string;
  category: HonorMedalCategory;
  tabGroup: HonorMedalTabGroup;
  categoryLabel: string;
  rarity: HonorMedalRarity;
  rarityLabel: string;
  requirementLabel: string;
  unitLabel: string;
  targetValue: number;
  tiers: HonorMedalTier[];
  svgaUrl: string;
  previewUrl: string;
  accentHex: string;
}

const TIER_GLOW_CLASSES: Record<number, string> = {
  1: 'from-amber-500/30 via-rose-500/15 to-transparent',
  2: 'from-amber-400/40 via-orange-500/20 to-transparent',
  3: 'from-yellow-300/50 via-amber-500/25 to-transparent',
};

export const HONOR_MEDALS_CATALOG: HonorMedalDefinition[] = [
  {
    id: 'medal_first_step',
    order: 1,
    name: 'وسام الحضور الدائم',
    subtitle: 'رصيد أيام التواجد النشط في المنصة',
    description:
      'يُفتح تلقائياً عند إتمام 30 يوم نشاط إجمالي في التطبيق، ويترقى عبر 3 مستويات حتى عام كامل من التواجد النشط (365 يوماً).',
    category: 'activity',
    tabGroup: 'activity',
    categoryLabel: 'نشاط',
    rarity: 'rare',
    rarityLabel: 'نادر',
    requirementLabel: 'إتمام 30 يوم نشاط إجمالي في التطبيق',
    unitLabel: 'يوم نشاط',
    targetValue: 30,
    tiers: [
      {
        level: 1,
        label: 'المستوى 1',
        title: 'وسام الحضور الدائم · مستوى 1',
        shortGoalLabel: '30 يوم',
        conditionText: 'إلغاء القفل عند إتمام 30 يوم نشاط إجمالي',
        target: 30,
        stars: 1,
        svgaUrl: '/medals/honor/medal_first_step_lv1.webp',
        previewUrl: '/medals/honor/medal_first_step_lv1.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[1],
      },
      {
        level: 2,
        label: 'المستوى 2',
        title: 'وسام الحضور الدائم · مستوى 2',
        shortGoalLabel: '120 يوم',
        conditionText: 'إلغاء القفل عند إتمام 120 يوم نشاط إجمالي',
        target: 120,
        stars: 2,
        svgaUrl: '/medals/honor/medal_first_step_lv2.webp',
        previewUrl: '/medals/honor/medal_first_step_lv2.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[2],
      },
      {
        level: 3,
        label: 'المستوى 3',
        title: 'وسام الحضور الدائم · مستوى 3',
        shortGoalLabel: '365 يوم',
        conditionText: 'إلغاء القفل عند إتمام 365 يوم نشاط إجمالي',
        target: 365,
        stars: 3,
        svgaUrl: '/medals/honor/medal_first_step_lv3.webp',
        previewUrl: '/medals/honor/medal_first_step_lv3.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[3],
      },
    ],
    svgaUrl: '/medals/honor/medal_first_step_lv1.webp',
    previewUrl: '/medals/honor/medal_first_step_lv1.webp',
    accentHex: '#F59E0B',
  },
  {
    id: 'medal_streak_15',
    order: 2,
    name: 'شعلة المواظبة اليومية',
    subtitle: 'الدخول المتواصل دون انقطاع',
    description:
      'تُمنح تلقائياً عند الحفاظ على الدخول اليومي المتواصل لمدة 45 يوماً دون انقطاع، وتشتعل رتبها الثلاث حتى 300 يوم متتالي.',
    category: 'activity',
    tabGroup: 'activity',
    categoryLabel: 'نشاط',
    rarity: 'legendary',
    rarityLabel: 'أسطوري',
    requirementLabel: 'الدخول المتواصل لمدة 45 يوماً دون انقطاع',
    unitLabel: 'يوم متتالي',
    targetValue: 45,
    tiers: [
      {
        level: 1,
        label: 'المستوى 1',
        title: 'شعلة المواظبة اليومية · مستوى 1',
        shortGoalLabel: '45 يوم',
        conditionText: 'إلغاء القفل عند إتمام 45 يوماً متتالياً',
        target: 45,
        stars: 1,
        svgaUrl: '/medals/honor/medal_streak_15_lv1.webp',
        previewUrl: '/medals/honor/medal_streak_15_lv1.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[1],
      },
      {
        level: 2,
        label: 'المستوى 2',
        title: 'شعلة المواظبة اليومية · مستوى 2',
        shortGoalLabel: '120 يوم',
        conditionText: 'إلغاء القفل عند إتمام 120 يوماً متتالياً',
        target: 120,
        stars: 2,
        svgaUrl: '/medals/honor/medal_streak_15_lv2.webp',
        previewUrl: '/medals/honor/medal_streak_15_lv2.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[2],
      },
      {
        level: 3,
        label: 'المستوى 3',
        title: 'شعلة المواظبة اليومية · مستوى 3',
        shortGoalLabel: '300 يوم',
        conditionText: 'إلغاء القفل عند إتمام 300 يوم متتالي',
        target: 300,
        stars: 3,
        svgaUrl: '/medals/honor/medal_streak_15_lv3.webp',
        previewUrl: '/medals/honor/medal_streak_15_lv3.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[3],
      },
    ],
    svgaUrl: '/medals/honor/medal_streak_15_lv1.webp',
    previewUrl: '/medals/honor/medal_streak_15_lv1.webp',
    accentHex: '#F97316',
  },
  {
    id: 'medal_mic_knight',
    order: 3,
    name: 'فارس المايك والشعبية',
    subtitle: 'ساعات الصوت على المايك أو قاعدة المتابعين',
    description:
      'تُفعّل تلقائياً عند قضاء 20 ساعة على المايك داخل الغرف الصوتية أو جمع 500 متابع، وتتصاعد عبر 3 مستويات حتى 200 ساعة.',
    category: 'social',
    tabGroup: 'activity',
    categoryLabel: 'نشاط',
    rarity: 'epic',
    rarityLabel: 'ملحمي',
    requirementLabel: '1,200 دقيقة على المايك أو 500 متابع',
    unitLabel: 'نقطة صوتية',
    targetValue: 1200,
    tiers: [
      {
        level: 1,
        label: 'المستوى 1',
        title: 'فارس المايك والشعبية · مستوى 1',
        shortGoalLabel: '20س / 500 متابع',
        conditionText: 'إلغاء القفل عند 1,200 دقيقة على المايك أو 500 متابع',
        target: 1200,
        stars: 1,
        svgaUrl: '/medals/honor/medal_mic_knight_lv1.webp',
        previewUrl: '/medals/honor/medal_mic_knight_lv1.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[1],
      },
      {
        level: 2,
        label: 'المستوى 2',
        title: 'فارس المايك والشعبية · مستوى 2',
        shortGoalLabel: '80س / 2K متابع',
        conditionText: 'إلغاء القفل عند 4,800 دقيقة على المايك أو 2,000 متابع',
        target: 4800,
        stars: 2,
        svgaUrl: '/medals/honor/medal_mic_knight_lv2.webp',
        previewUrl: '/medals/honor/medal_mic_knight_lv2.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[2],
      },
      {
        level: 3,
        label: 'المستوى 3',
        title: 'فارس المايك والشعبية · مستوى 3',
        shortGoalLabel: '200س / 5K متابع',
        conditionText: 'إلغاء القفل عند 12,000 دقيقة على المايك أو 5,000 متابع',
        target: 12000,
        stars: 3,
        svgaUrl: '/medals/honor/medal_mic_knight_lv3.webp',
        previewUrl: '/medals/honor/medal_mic_knight_lv3.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[3],
      },
    ],
    svgaUrl: '/medals/honor/medal_mic_knight_lv1.webp',
    previewUrl: '/medals/honor/medal_mic_knight_lv1.webp',
    accentHex: '#E11D48',
  },
  {
    id: 'medal_generosity',
    order: 4,
    name: 'وسام العطاء والكرم',
    subtitle: 'إرسال الهدايا ونقاط الثروة في الغرف',
    description:
      'يُفعّل تلقائياً مع إرسال الهدايا ورفع نقاط الثروة داخل الغرف بدايةً من 200 مليون نقطة ويترقى عبر 3 رتب حتى 15 مليار.',
    category: 'giving',
    tabGroup: 'gift',
    categoryLabel: 'هدية',
    rarity: 'legendary',
    rarityLabel: 'ملحمي',
    requirementLabel: 'جمع 200,000,000 نقطة ثروة',
    unitLabel: 'نقطة ثروة',
    targetValue: 200_000_000,
    tiers: [
      {
        level: 1,
        label: 'المستوى 1',
        title: 'وسام العطاء والكرم · مستوى 1',
        shortGoalLabel: '200M',
        conditionText: 'إلغاء القفل عند الوصول إلى 200,000,000 نقطة ثروة',
        target: 200_000_000,
        stars: 1,
        svgaUrl: '/medals/honor/medal_generosity_lv1.webp',
        previewUrl: '/medals/honor/medal_generosity_lv1.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[1],
      },
      {
        level: 2,
        label: 'المستوى 2',
        title: 'وسام العطاء والكرم · مستوى 2',
        shortGoalLabel: '2B',
        conditionText: 'إلغاء القفل عند الوصول إلى 2,000,000,000 نقطة ثروة',
        target: 2_000_000_000,
        stars: 2,
        svgaUrl: '/medals/honor/medal_generosity_lv2.webp',
        previewUrl: '/medals/honor/medal_generosity_lv2.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[2],
      },
      {
        level: 3,
        label: 'المستوى 3',
        title: 'وسام العطاء والكرم · مستوى 3',
        shortGoalLabel: '15B',
        conditionText: 'إلغاء القفل عند الوصول إلى 15,000,000,000 نقطة ثروة',
        target: 15_000_000_000,
        stars: 3,
        svgaUrl: '/medals/honor/medal_generosity_lv3.webp',
        previewUrl: '/medals/honor/medal_generosity_lv3.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[3],
      },
    ],
    svgaUrl: '/medals/honor/medal_generosity_lv1.webp',
    previewUrl: '/medals/honor/medal_generosity_lv1.webp',
    accentHex: '#F43F5E',
  },
  {
    id: 'medal_charisma_star',
    order: 5,
    name: 'نجم الكاريزما',
    subtitle: 'استقبال الهدايا وتألّق الحضور',
    description:
      'تُفعّل تلقائياً عند استقبال الهدايا في الغرف الصوتية وجمع 200 مليون نقطة كاريزما، وتترقى عبر 3 رتب متألقة حتى 8 مليار.',
    category: 'social',
    tabGroup: 'gift',
    categoryLabel: 'هدية',
    rarity: 'epic',
    rarityLabel: 'ملحمي',
    requirementLabel: 'جمع 200,000,000 نقطة كاريزما',
    unitLabel: 'نقطة كاريزما',
    targetValue: 200_000_000,
    tiers: [
      {
        level: 1,
        label: 'المستوى 1',
        title: 'نجم الكاريزما · مستوى 1',
        shortGoalLabel: '200M',
        conditionText: 'إلغاء القفل عند جمع 200,000,000 نقطة كاريزما',
        target: 200_000_000,
        stars: 1,
        svgaUrl: '/medals/honor/medal_charisma_star_lv1.webp',
        previewUrl: '/medals/honor/medal_charisma_star_lv1.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[1],
      },
      {
        level: 2,
        label: 'المستوى 2',
        title: 'نجم الكاريزما · مستوى 2',
        shortGoalLabel: '1.5B',
        conditionText: 'إلغاء القفل عند جمع 1,500,000,000 نقطة كاريزما',
        target: 1_500_000_000,
        stars: 2,
        svgaUrl: '/medals/honor/medal_charisma_star_lv2.webp',
        previewUrl: '/medals/honor/medal_charisma_star_lv2.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[2],
      },
      {
        level: 3,
        label: 'المستوى 3',
        title: 'نجم الكاريزما · مستوى 3',
        shortGoalLabel: '8B',
        conditionText: 'إلغاء القفل عند جمع 8,000,000,000 نقطة كاريزما',
        target: 8_000_000_000,
        stars: 3,
        svgaUrl: '/medals/honor/medal_charisma_star_lv3.webp',
        previewUrl: '/medals/honor/medal_charisma_star_lv3.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[3],
      },
    ],
    svgaUrl: '/medals/honor/medal_charisma_star_lv1.webp',
    previewUrl: '/medals/honor/medal_charisma_star_lv1.webp',
    accentHex: '#FACC15',
  },
  {
    id: 'medal_recharge',
    order: 6,
    name: 'وسام الشحن والثراء',
    subtitle: 'شحن رصيد الكوينز ودعم المحفظة',
    description:
      'يُفعّل تلقائياً عند شحن 200 مليون كوينز في المحفظة، ويتصاعد عبر 3 رتب فاخرة حتى الرتبة العليا عند 15 مليار كوينز.',
    category: 'recharge',
    tabGroup: 'gift',
    categoryLabel: 'هدية',
    rarity: 'epic',
    rarityLabel: 'متدرج',
    requirementLabel: 'شحن 200,000,000 كوينز',
    unitLabel: 'كوينز',
    targetValue: 200_000_000,
    tiers: [
      {
        level: 1,
        label: 'المستوى 1',
        title: 'وسام الشحن والثراء · مستوى 1',
        shortGoalLabel: '200M',
        conditionText: 'إلغاء القفل عند شحن 200,000,000 كوينز',
        target: 200_000_000,
        stars: 1,
        svgaUrl: '/medals/honor/medal_recharge_lv1.webp',
        previewUrl: '/medals/honor/medal_recharge_lv1.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[1],
      },
      {
        level: 2,
        label: 'المستوى 2',
        title: 'وسام الشحن والثراء · مستوى 2',
        shortGoalLabel: '2B',
        conditionText: 'إلغاء القفل عند شحن 2,000,000,000 كوينز',
        target: 2_000_000_000,
        stars: 2,
        svgaUrl: '/medals/honor/medal_recharge_lv2.webp',
        previewUrl: '/medals/honor/medal_recharge_lv2.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[2],
      },
      {
        level: 3,
        label: 'المستوى 3',
        title: 'وسام الشحن والثراء · مستوى 3',
        shortGoalLabel: '15B',
        conditionText: 'إلغاء القفل عند شحن 15,000,000,000 كوينز',
        target: 15_000_000_000,
        stars: 3,
        svgaUrl: '/medals/honor/medal_recharge_lv3.webp',
        previewUrl: '/medals/honor/medal_recharge_lv3.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[3],
      },
    ],
    svgaUrl: '/medals/honor/medal_recharge_lv1.webp',
    previewUrl: '/medals/honor/medal_recharge_lv1.webp',
    accentHex: '#F59E0B',
  },
  {
    id: 'medal_level',
    order: 7,
    name: 'وسام الارتقاء والمستوى',
    subtitle: 'التقدّم في مستويات الثروة والكاريزما',
    description:
      'يُفتح تلقائياً عند الوصول للمستوى Lv 35 في الثروة أو الكاريزما أو الحساب، وتتصاعد شاراته الثلاث حتى المستوى Lv 200.',
    category: 'level',
    tabGroup: 'achievement',
    categoryLabel: 'إنجاز',
    rarity: 'epic',
    rarityLabel: 'متدرج',
    requirementLabel: 'الوصول إلى Lv 35',
    unitLabel: 'Lv',
    targetValue: 35,
    tiers: [
      {
        level: 1,
        label: 'المستوى 1',
        title: 'وسام الارتقاء والمستوى · مستوى 1',
        shortGoalLabel: 'Lv 35',
        conditionText: 'إلغاء القفل عند الوصول إلى Lv 35',
        target: 35,
        stars: 1,
        svgaUrl: '/medals/honor/medal_level_lv1.webp',
        previewUrl: '/medals/honor/medal_level_lv1.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[1],
      },
      {
        level: 2,
        label: 'المستوى 2',
        title: 'وسام الارتقاء والمستوى · مستوى 2',
        shortGoalLabel: 'Lv 100',
        conditionText: 'إلغاء القفل عند الوصول إلى Lv 100',
        target: 100,
        stars: 2,
        svgaUrl: '/medals/honor/medal_level_lv2.webp',
        previewUrl: '/medals/honor/medal_level_lv2.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[2],
      },
      {
        level: 3,
        label: 'المستوى 3',
        title: 'وسام الارتقاء والمستوى · مستوى 3',
        shortGoalLabel: 'Lv 200',
        conditionText: 'إلغاء القفل عند الوصول إلى Lv 200',
        target: 200,
        stars: 3,
        svgaUrl: '/medals/honor/medal_level_lv3.webp',
        previewUrl: '/medals/honor/medal_level_lv3.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[3],
      },
    ],
    svgaUrl: '/medals/honor/medal_level_lv1.webp',
    previewUrl: '/medals/honor/medal_level_lv1.webp',
    accentHex: '#FBBF24',
  },
  {
    id: 'medal_palace_honor',
    order: 8,
    name: 'شرف العائلة والقصر',
    subtitle: 'الجمع بين العائلة والغرفة وعضوية VIP 5+',
    description:
      'وسام النخبة الملكية؛ يُفعّل تلقائياً عند جمع الأركان الثلاثة: الانتماء لعائلة، امتلاك غرفة صوتية، وتفعيل عضوية VIP 5 فأعلى.',
    category: 'social',
    tabGroup: 'achievement',
    categoryLabel: 'إنجاز',
    rarity: 'legendary',
    rarityLabel: 'ملكي',
    requirementLabel: 'جمع العائلة وامتلاك غرفة وتفعيل VIP 5 فأعلى',
    unitLabel: 'ركن',
    targetValue: 3,
    tiers: [
      {
        level: 1,
        label: 'المستوى 1',
        title: 'شرف العائلة والقصر · مستوى 1',
        shortGoalLabel: '3 أركان',
        conditionText: 'جمع العائلة وامتلاك غرفة وتفعيل VIP 5 فأعلى',
        target: 3,
        stars: 1,
        svgaUrl: '/medals/honor/medal_palace_honor_lv1.webp',
        previewUrl: '/medals/honor/medal_palace_honor_lv1.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[1],
      },
      {
        level: 2,
        label: 'المستوى 2',
        title: 'شرف العائلة والقصر · مستوى 2',
        shortGoalLabel: 'سيادة ملكية',
        conditionText: 'إتمام الأركان الثلاثة مع الوصول إلى VIP 7 أو Lv 100',
        target: 4,
        stars: 2,
        svgaUrl: '/medals/honor/medal_palace_honor_lv2.webp',
        previewUrl: '/medals/honor/medal_palace_honor_lv2.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[2],
      },
      {
        level: 3,
        label: 'المستوى 3',
        title: 'شرف العائلة والقصر · مستوى 3',
        shortGoalLabel: 'إمبراطورية عليا',
        conditionText: 'إتمام الأركان الثلاثة مع الوصول إلى VIP 9 أو Lv 180',
        target: 5,
        stars: 3,
        svgaUrl: '/medals/honor/medal_palace_honor_lv3.webp',
        previewUrl: '/medals/honor/medal_palace_honor_lv3.webp',
        hueFilterClass: '',
        glowClass: TIER_GLOW_CLASSES[3],
      },
    ],
    svgaUrl: '/medals/honor/medal_palace_honor_lv1.webp',
    previewUrl: '/medals/honor/medal_palace_honor_lv1.webp',
    accentHex: '#D97706',
  },
];

export interface MedalEvaluationContext {
  hasOwnedRoom?: boolean;
  hasFamily?: boolean;
  now?: number;
}

export interface PalacePillarStatus {
  hasFamily: boolean;
  hasOwnedRoom: boolean;
  hasActiveVip: boolean;
  hasRoyalSovereignty: boolean;
  hasImperialCrown: boolean;
}

export interface MedalProgressResult {
  medal: HonorMedalDefinition;
  rawMetric: number;
  current: number;
  target: number;
  percent: number;
  unlocked: boolean;
  unlockedAt?: number;
  tierLevel: number;
  tierLabel?: string;
  nextTierTarget?: number;
  nextTierLabel?: string;
  activeRequirementText: string;
  micStats?: { voiceMinutes: number; followers: number };
  palacePillars?: PalacePillarStatus;
}

export function getHonorMedalById(medalId?: string | null): HonorMedalDefinition | undefined {
  if (!medalId) return undefined;
  return HONOR_MEDALS_CATALOG.find((m) => m.id === medalId);
}

export function getMedalTierArtwork(
  medal: HonorMedalDefinition,
  tierLevel?: number
): { svgaUrl: string; previewUrl: string; tier: HonorMedalTier } {
  const safeLevel = Math.max(1, Number(tierLevel) || 1);
  const tier = medal.tiers.find((t) => t.level === safeLevel) || medal.tiers[0];
  return {
    svgaUrl: tier?.svgaUrl || medal.svgaUrl,
    previewUrl: tier?.previewUrl || medal.previewUrl,
    tier,
  };
}

export function getMedalProgress(
  medal: HonorMedalDefinition,
  user: Partial<User> | null | undefined,
  context: MedalEvaluationContext = {}
): MedalProgressResult {
  const safeUser = user || {};
  const persistedUnlockedAt = safeUser.medalUnlockedAt?.[medal.id];

  const streakDays = Math.max(
    0,
    Math.floor(Number(safeUser.activityStreakDays) || 0),
    Math.floor(Number(safeUser.bestActivityStreakDays) || 0)
  );
  const totalActiveDays = Math.max(
    streakDays > 0 ? 1 : 0,
    Math.floor(Number(safeUser.totalActiveDays) || 0),
    Array.isArray(safeUser.activeDateKeys) ? safeUser.activeDateKeys.length : 0
  );
  const voiceMinutes = Math.max(0, Math.floor(Number(safeUser.voiceMinutesTotal) || 0));
  const wealthXp = Math.max(0, Math.floor(Number(safeUser.wealthXp) || 0));
  const wealthLevel = Math.max(
    1,
    Math.floor(Number(safeUser.wealthLevel) || calculateLevelFromXp(wealthXp) || 1)
  );
  const charismaXp = Math.max(
    0,
    Math.floor(
      typeof safeUser.charismaXp === 'number'
        ? safeUser.charismaXp
        : Number(safeUser.diamonds) || 0
    )
  );
  const charismaLevel = Math.max(
    1,
    Math.floor(Number(safeUser.charismaLevel) || calculateLevelFromXp(charismaXp) || 1)
  );
  const maxAccountLevel = Math.max(
    1,
    Math.floor(Number(safeUser.level) || 1),
    wealthLevel,
    charismaLevel
  );
  const totalRecharged = Math.max(
    0,
    Math.floor(Number(safeUser.totalRechargedCoins) || 0)
  );
  const followers = Math.max(0, Math.floor(Number(safeUser.followers) || 0));
  const hasFamily = Boolean(context.hasFamily || (safeUser.familyId && Number(safeUser.familyId) > 0));
  const hasOwnedRoom = Boolean(context.hasOwnedRoom);
  const nowTs = context.now || Date.now();
  const activeVipLevel = (() => {
    const lvl = Number(safeUser.vipLevel || 0);
    const exp = typeof safeUser.vipExpiresAt === 'number' ? safeUser.vipExpiresAt : 0;
    const owned = Array.isArray(safeUser.ownedVipLevels) ? safeUser.ownedVipLevels : [];
    const maxOwned = owned.length > 0 ? Math.max(...owned.map((v) => Number(v) || 0)) : 0;
    if (exp !== 0 && exp <= nowTs) return 0;
    return Math.max(lvl, maxOwned);
  })();
  const hasEliteVip = activeVipLevel >= 5;

  let rawMetric = 0;
  let meetsBaseCondition = false;
  let micStats: { voiceMinutes: number; followers: number } | undefined;
  let palacePillars: PalacePillarStatus | undefined;

  switch (medal.id) {
    case 'medal_streak_15':
      rawMetric = streakDays;
      meetsBaseCondition = streakDays >= medal.targetValue;
      break;
    case 'medal_first_step':
      rawMetric = totalActiveDays;
      meetsBaseCondition = totalActiveDays >= medal.targetValue;
      break;
    case 'medal_charisma_star':
      rawMetric = charismaXp;
      meetsBaseCondition = charismaXp >= medal.targetValue;
      break;
    case 'medal_recharge':
      rawMetric = totalRecharged;
      meetsBaseCondition = totalRecharged >= medal.targetValue;
      break;
    case 'medal_level':
      rawMetric = maxAccountLevel;
      meetsBaseCondition = maxAccountLevel >= medal.targetValue;
      break;
    case 'medal_generosity':
      rawMetric = wealthXp;
      meetsBaseCondition = wealthXp >= medal.targetValue;
      break;
    case 'medal_mic_knight': {
      const followerEquivalent =
        followers >= 5000
          ? 12000
          : followers >= 2000
          ? 4800 + Math.round(((followers - 2000) / 3000) * 7200)
          : followers >= 500
          ? 1200 + Math.round(((followers - 500) / 1500) * 3600)
          : Math.round((followers / 500) * 1200);
      rawMetric = Math.max(voiceMinutes, followerEquivalent);
      meetsBaseCondition = voiceMinutes >= 1200 || followers >= 500;
      micStats = { voiceMinutes, followers };
      break;
    }
    case 'medal_palace_honor': {
      const basePillars = (hasFamily ? 1 : 0) + (hasOwnedRoom ? 1 : 0) + (hasEliteVip ? 1 : 0);
      const hasRoyalSovereignty = basePillars === 3 && (activeVipLevel >= 7 || maxAccountLevel >= 100);
      const hasImperialCrown = hasRoyalSovereignty && (activeVipLevel >= 9 || maxAccountLevel >= 180);
      rawMetric = basePillars + (hasRoyalSovereignty ? 1 : 0) + (hasImperialCrown ? 1 : 0);
      meetsBaseCondition = basePillars >= 3;
      palacePillars = {
        hasFamily,
        hasOwnedRoom,
        hasActiveVip: hasEliteVip,
        hasRoyalSovereignty,
        hasImperialCrown,
      };
      break;
    }
    default:
      rawMetric = 0;
      meetsBaseCondition = false;
  }

  const unlocked = meetsBaseCondition;

  let tierLevel = unlocked ? 1 : 0;
  let tierLabel: string | undefined;
  let nextTierTarget: number | undefined;
  let nextTierLabel: string | undefined;
  let target = medal.targetValue;
  let activeRequirementText = medal.requirementLabel;

  if (medal.tiers && medal.tiers.length > 0) {
    const achievedTiers = medal.tiers.filter((t) => rawMetric >= t.target);
    if (achievedTiers.length > 0) {
      const highest = achievedTiers[achievedTiers.length - 1];
      tierLevel = highest.level;
      tierLabel = highest.label;
      const nextTier = medal.tiers.find((t) => t.level > highest.level);
      if (nextTier) {
        nextTierTarget = nextTier.target;
        nextTierLabel = nextTier.label;
        target = nextTier.target;
        activeRequirementText = nextTier.conditionText;
      } else {
        target = highest.target;
        activeRequirementText = `تم بلوغ أعلى مستوى (${highest.label})`;
      }
    } else {
      target = medal.tiers[0].target;
      nextTierTarget = medal.tiers[0].target;
      nextTierLabel = medal.tiers[0].label;
      activeRequirementText = medal.tiers[0].conditionText;
    }
  }

  const displayCurrent = unlocked && !nextTierTarget
    ? Math.max(rawMetric, target)
    : Math.min(rawMetric, target);

  const percent = unlocked && !nextTierTarget
    ? 100
    : Math.max(0, Math.min(99, Math.round((displayCurrent / Math.max(1, target)) * 100)));

  return {
    medal,
    rawMetric,
    current: displayCurrent,
    target,
    percent: unlocked && !nextTierTarget ? 100 : percent,
    unlocked,
    unlockedAt: unlocked ? persistedUnlockedAt : undefined,
    tierLevel,
    tierLabel,
    nextTierTarget,
    nextTierLabel,
    activeRequirementText,
    micStats,
    palacePillars,
  };
}

export function evaluateUserHonorMedals(
  user: Partial<User> | null | undefined,
  context: MedalEvaluationContext = {}
): {
  unlockedMedalIds: string[];
  medalUnlockedAt: Record<string, number>;
  newlyUnlockedIds: string[];
  progressList: MedalProgressResult[];
} {
  const safeUser = user || {};
  const now = context.now || Date.now();
  const validIds = new Set(HONOR_MEDALS_CATALOG.map((m) => m.id));
  const prevUnlockedSet = new Set<string>(
    Array.isArray(safeUser.unlockedMedalIds)
      ? safeUser.unlockedMedalIds.filter((id) => validIds.has(id))
      : []
  );
  const nextUnlockedAt: Record<string, number> = {};
  if (safeUser.medalUnlockedAt && typeof safeUser.medalUnlockedAt === 'object') {
    for (const [k, v] of Object.entries(safeUser.medalUnlockedAt)) {
      if (validIds.has(k) && typeof v === 'number' && Number.isFinite(v)) {
        nextUnlockedAt[k] = v;
      }
    }
  }

  const newlyUnlockedIds: string[] = [];
  const progressList: MedalProgressResult[] = [];
  const unlockedMedalIds: string[] = [];

  for (const medal of HONOR_MEDALS_CATALOG) {
    const prog = getMedalProgress(medal, safeUser, context);
    if (prog.unlocked) {
      unlockedMedalIds.push(medal.id);
      if (!prevUnlockedSet.has(medal.id)) {
        newlyUnlockedIds.push(medal.id);
      }
      if (!nextUnlockedAt[medal.id]) {
        nextUnlockedAt[medal.id] = now;
      }
      prog.unlockedAt = nextUnlockedAt[medal.id];
    } else {
      delete nextUnlockedAt[medal.id];
    }
    progressList.push(prog);
  }

  return {
    unlockedMedalIds,
    medalUnlockedAt: nextUnlockedAt,
    newlyUnlockedIds,
    progressList,
  };
}
