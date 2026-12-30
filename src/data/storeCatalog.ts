import type { ShowcaseSceneType } from '../components/GiftSheet.tsx';
import { VIP_FRAMES, VIP_ENTRANCES, VIP_BUBBLES } from './vipCatalog.ts';
import { ADMIN_STAFF_FRAMES } from './adminCosmeticsCatalog.ts';

export type StoreTier = 'royal' | 'legendary' | 'epic';
export type StoreItemCategory = 'frame' | 'entrance' | 'bubble' | 'background';

export type FrameMotionType =
  | 'phoenix_ember'
  | 'galaxy_orbit'
  | 'astrolabe_spin'
  | 'emerald_vortex'
  | 'amethyst_wing_aura';

export type EntranceMotionScene =
  | 'stealth_jet'
  | 'sky_falcon'
  | 'fire_horse'
  | 'blue_yacht'
  | 'imperial_dragon'
  | 'royal_lion'
  | 'thunder_pickup'
  | 'frost_pickup'
  | 'star_rocket';

export interface StoreFrameItem {
  id: string;
  name: string;
  subtitle: string;
  tier: StoreTier;
  price: number;
  durationDays?: number;
  isAnimated: boolean;
  category?: 'classic' | 'flags';
  customArtworkId?: string;
  motionType?: FrameMotionType;
  fallbackScaleRatio: number;
  avatarScaleRatio?: number;
  offsetXRatio?: number;
  offsetYRatio?: number;
  preCutoutUrl?: string;
  svgaUrl?: string;
  alphaVideoUrl?: string;
  previewUrl?: string;
  vipLevel?: number;
  vipOnly?: boolean;
}

export type VideoBgKeyMode = 'auto' | 'black' | 'green' | 'white' | 'blue' | 'none';

export interface VideoEffectConfig {
  removeBg: boolean;
  bgKeyMode: VideoBgKeyMode;
  keyThreshold: number;
  keySmoothness: number;
  edgeFeather: number;
  scale?: number;
  muteAudio?: boolean;
}

export interface StoreEntranceItem {
  id: string;
  name: string;
  subtitle: string;
  tier: StoreTier;
  price: number;
  durationDays?: number;
  isAnimated: boolean;
  svgaUrl?: string;
  alphaVideoUrl?: string;
  svgaHeroPct?: number;
  cutoutUrl?: string;
  secondaryUrl?: string;
  motionScene?: EntranceMotionScene;
  spriteOverrides?: Record<string, string>;
  stageTone?: 'gold' | 'crimson' | 'emerald' | 'sky';
  previewImage: string;
  soundScene: ShowcaseSceneType;
  soundUrl?: string;
  bannerPhrase: string;
  accentGradient: string;
  isCustomVideo?: boolean;
  videoUrl?: string;
  videoEffect?: VideoEffectConfig;
  isEntryBanner?: boolean;
  entryBannerSvgaUrl?: string;
  entryBannerAlphaVideoUrl?: string;
  entryBannerImage?: string;
  durationMs?: number;
  createdAt?: number;
  vipLevel?: number;
  vipOnly?: boolean;
}

export interface StoreBubbleItem {
  id: string;
  name: string;
  subtitle: string;
  tier: StoreTier;
  price: number;
  durationDays?: number;
  themeStyle:
    | 'moonlight'
    | 'celebrate'
    | 'speed'
    | 'candy'
    | 'strawberry'
    | 'vip_emerald'
    | 'vip_sapphire'
    | 'vip_amethyst'
    | 'vip_amber'
    | 'vip_royal_purple'
    | 'vip_crimson'
    | 'vip_gold_dragon'
    | 'vip_sovereign';
  bgCss: string;
  borderCss: string;
  textColor: string;
  glowCss: string;
  svgaUrl?: string;
  alphaVideoUrl?: string;
  previewUrl?: string;
  vipLevel?: number;
  vipOnly?: boolean;
}

export interface StoreBackgroundItem {
  id: string;
  name: string;
  subtitle: string;
  tier: StoreTier;
  price: number;
  durationDays?: number;
  imageUrl: string;
  isAnimated?: boolean;
}

export const STORE_FRAMES: StoreFrameItem[] = [
  // === إطارات أعلام الدول العربية ===
  {
    id: 'flag_syria',
    name: 'إطار علم سوريا 🇸🇾',
    subtitle: 'أكاليل الغار الذهبية وشريط العلم السوري بالنجوم الثلاث متوهجة حول صورتك',
    tier: 'epic',
    price: 5500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_syria',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_jordan',
    name: 'إطار علم الأردن 🇯🇴',
    subtitle: 'إكليل المجد الذهبي وألوان العلم الأردني بالنجمة السباعية الهاشمية',
    tier: 'epic',
    price: 5500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_jordan',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_yemen',
    name: 'إطار علم اليمن 🇾🇪',
    subtitle: 'شريط العلم اليمني المذهّب مع أكاليل الفخر وبريق النجوم المتحركة',
    tier: 'epic',
    price: 5500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_yemen',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_lebanon',
    name: 'إطار علم لبنان 🇱🇧',
    subtitle: 'أرزة لبنان الخضراء الشامخة محاطة بألوان العلم وأكاليل الذهب',
    tier: 'epic',
    price: 5500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_lebanon',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_saudi',
    name: 'إطار علم السعودية 🇸🇦',
    subtitle: 'راية التوحيد الخضراء وشعار السيفين والنخلة الذهبي المتألق',
    tier: 'royal',
    price: 6500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_saudi',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_palestine',
    name: 'إطار علم فلسطين 🇵🇸',
    subtitle: 'ألوان العلم الفلسطيني وأغصان الزيتون الذهبية ببريق حيّ متحرك',
    tier: 'epic',
    price: 5500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_palestine',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_iraq',
    name: 'إطار علم العراق 🇮🇶',
    subtitle: 'إطار الرافدين الذهبي وألوان العلم العراقي بتوهج فاخر متحرك',
    tier: 'epic',
    price: 5500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_iraq',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_egypt',
    name: 'إطار علم مصر 🇪🇬',
    subtitle: 'شريط علم مصر الذهبي وشعار النسر الفرعوني بإضاءة متألقة',
    tier: 'epic',
    price: 5500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_egypt',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_uae',
    name: 'إطار علم الإمارات 🇦🇪',
    subtitle: 'أكاليل الصقر الذهبية وألوان علم الإمارات العربية المتحدة المتحركة',
    tier: 'royal',
    price: 6500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_uae',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_kuwait',
    name: 'إطار علم الكويت 🇰🇼',
    subtitle: 'شريط علم الكويت اللؤلؤي مع أكاليل الذهب وبريق النجوم السماوية',
    tier: 'epic',
    price: 5500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_kuwait',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_qatar',
    name: 'إطار علم قطر 🇶🇦',
    subtitle: 'لون العنابي القطري الفاخر والزخرفة الذهبية المتألقة حول صورتك',
    tier: 'royal',
    price: 6500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_qatar',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_morocco',
    name: 'إطار علم المغرب 🇲🇦',
    subtitle: 'نجمة المغرب الخضراء على القماش القرمزي وإكليل الذهب الأندلسي',
    tier: 'epic',
    price: 5500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_morocco',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_algeria',
    name: 'إطار علم الجزائر 🇩🇿',
    subtitle: 'هلال ونجمة الجزائر المضيئة مع شريط العلم الأخضر والأبيض المذهّب',
    tier: 'epic',
    price: 5500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_algeria',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_turkey',
    name: 'إطار علم تركيا 🇹🇷',
    subtitle: 'الهلال والنجمة التركية المتوهجة على خلفية قرمزية وأكاليل ذهبية فاخرة',
    tier: 'epic',
    price: 5500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_turkey',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_pakistan',
    name: 'إطار علم باكستان 🇵🇰',
    subtitle: 'هلال ونجمة باكستان المتألقة بألوان الأخضر الزمردي والأبيض المذهّب',
    tier: 'epic',
    price: 5500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_pakistan',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_india',
    name: 'إطار علم الهند 🇮🇳',
    subtitle: 'ألوان العلم الهندي الثلاثية وعجلة أشوكا النيلية مع إكليل ذهبي متوهج',
    tier: 'epic',
    price: 5500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_india',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_bangladesh',
    name: 'إطار علم بنغلادش 🇧🇩',
    subtitle: 'شمس بنغلادش القرمزية في قلب الزمرد الأخضر وإطار النصر الذهبي',
    tier: 'epic',
    price: 5500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_bangladesh',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_indonesia',
    name: 'إطار علم إندونيسيا 🇮🇩',
    subtitle: 'شريط إندونيسيا الأحمر والأبيض الملكي محاطاً بأكاليل الغار الذهبية',
    tier: 'epic',
    price: 5500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_indonesia',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_philippines',
    name: 'إطار علم الفلبين 🇵🇭',
    subtitle: 'شمس الفلبين الذهبية والنجوم الثلاث مع ألوان الأزرق والأحمر المتألقة',
    tier: 'epic',
    price: 5500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_philippines',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_malaysia',
    name: 'إطار علم ماليزيا 🇲🇾',
    subtitle: 'هلال ماليزيا الذهبي وخطوط العلم الساحرة بتوهج فاخر متحرك',
    tier: 'epic',
    price: 5500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_malaysia',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_iran',
    name: 'إطار علم إيران 🇮🇷',
    subtitle: 'ألوان الأخضر والأبيض والأحمر المتلألئة بإكليل ذهبي فاخر',
    tier: 'epic',
    price: 5500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_iran',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_germany',
    name: 'إطار علم ألمانيا 🇩🇪',
    subtitle: 'شريط العلم الألماني الذهبي والأحمر والأسود بإضاءة ملكية متحركة',
    tier: 'epic',
    price: 5500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_germany',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'flag_usa',
    name: 'إطار علم أمريكا 🇺🇸',
    subtitle: 'النجوم البيضاء والخطوط الكلاسيكية محاطة ببريق الغار الذهبي',
    tier: 'royal',
    price: 6500,
    durationDays: 7,
    isAnimated: true,
    category: 'flags',
    customArtworkId: 'flag_usa',
    fallbackScaleRatio: 1.58,
  },

  // === إطارات مميزة وحصرية ===
  {
    id: 'svga_pink_halo',
    name: 'هالة النيون المرحة',
    subtitle: 'حلقة أضواء نيون وردية وسماوية نابضة بإيقاع متحرك',
    tier: 'epic',
    price: 4999,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.66,
    offsetYRatio: -0.026,
    svgaUrl: '/svga/frames/svga_pink_halo.svga',
    previewUrl: '/store/frames/svga_pink_halo.webp',
  },
  {
    id: 'svga_emerald_neon',
    name: 'انتعاش الصيف الاستوائي',
    subtitle: 'فواكه صيفية منعشة وإطار زمردي وذهبي متحرك',
    tier: 'epic',
    price: 6999,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.38,
    svgaUrl: '/svga/frames/svga_emerald_neon.svga',
    previewUrl: '/store/frames/svga_emerald_neon.webp',
  },
  {
    id: 'svga_sailor_pink',
    name: 'احتفال العيد الملكي',
    subtitle: 'كعكة عيد ميلاد مضيئة وبالونات وتاج احتفالي متحرك',
    tier: 'epic',
    price: 7999,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.60,
    offsetXRatio: 0.03,
    offsetYRatio: 0.017,
    svgaUrl: '/svga/frames/svga_sailor_pink.svga',
    previewUrl: '/store/frames/svga_sailor_pink.webp',
  },
  {
    id: 'svga_purple_crescent',
    name: 'بلورات الجليد البنفسجية',
    subtitle: 'شفرات طاقة بنفسجية وبلورات ثلجية تدور حول الصورة',
    tier: 'epic',
    price: 8999,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.38,
    offsetXRatio: 0.012,
    offsetYRatio: 0.018,
    svgaUrl: '/svga/frames/svga_purple_crescent.svga',
    previewUrl: '/store/frames/svga_purple_crescent.webp',
  },
  {
    id: 'svga_silver_halo',
    name: 'أجنحة الكريستال الفضية',
    subtitle: 'أجنحة فضية متوهجة مع جوهرة سماوية تسبح بنعومة',
    tier: 'epic',
    price: 9999,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.62,
    offsetYRatio: 0.048,
    svgaUrl: '/svga/frames/svga_silver_halo.svga',
    previewUrl: '/store/frames/svga_silver_halo.webp',
  },
  {
    id: 'svga_pink_wings',
    name: 'أجنحة الملاك الوردية',
    subtitle: 'ريش ملائكي وردي ناعم وقلوب متحركة بأضواء رومانسية',
    tier: 'epic',
    price: 12000,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.88,
    avatarScaleRatio: 0.98,
    offsetYRatio: 0.028,
    svgaUrl: '/svga/frames/svga_pink_wings.svga',
    previewUrl: '/store/frames/svga_pink_wings.webp',
  },
  {
    id: 'svga_violet_scroll',
    name: 'أجنحة النور الذهبية',
    subtitle: 'أجنحة ذهبية رشيقة مع قلب بنفسجي متوهج وأشرطة متحركة',
    tier: 'epic',
    price: 15000,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.60,
    offsetYRatio: 0.02,
    svgaUrl: '/svga/frames/svga_violet_scroll.svga',
    previewUrl: '/store/frames/svga_violet_scroll.webp',
  },
  {
    id: 'svga_celestial_ribbon',
    name: 'أجنحة السماء الياقوتية',
    subtitle: 'أجنحة سماوية ذهبية وقلب أزرق كريستالي ينبض بالنور',
    tier: 'epic',
    price: 15000,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.60,
    offsetYRatio: 0.02,
    svgaUrl: '/svga/frames/svga_celestial_ribbon.svga',
    previewUrl: '/store/frames/svga_celestial_ribbon.webp',
  },
  // === حزمة الإطارات الملكية الذهبية (Golden Royal Pack) ===
  {
    id: 'pack_emerald_gold_ring',
    name: 'إكليل الزمرد والتاج الذهبي',
    subtitle: 'أجنحة ذهبية مرصعة بأحجار الزمرد وتاج ملكي متألق',
    tier: 'royal',
    price: 18000,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.70,
    avatarScaleRatio: 1.0,
    offsetYRatio: 0.02,
    alphaVideoUrl: '/alpha/frames/pack_emerald_gold_ring.mp4',
    previewUrl: '/store/frames/pack/pack_emerald_gold_ring.webp',
  },
  {
    id: 'pack_fire_lion_crown',
    name: 'أسد اللهب والتاج الملكي',
    subtitle: 'ألسنة لهب نارية تحيط بالأسد الذهبي والتاج القرمزي',
    tier: 'royal',
    price: 19500,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.66,
    avatarScaleRatio: 1.0,
    offsetYRatio: 0.02,
    alphaVideoUrl: '/alpha/frames/pack_fire_lion_crown.mp4',
    previewUrl: '/store/frames/pack/pack_fire_lion_crown.webp',
  },
  {
    id: 'pack_golden_crown_wing',
    name: 'أجنحة التاج الإمبراطوري',
    subtitle: 'تاج ذهبي مهيب وأجنحة متوهجة بهالة شمسية متحركة',
    tier: 'legendary',
    price: 22000,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.84,
    avatarScaleRatio: 1.0,
    offsetYRatio: -0.002,
    alphaVideoUrl: '/alpha/frames/pack_golden_crown_wing.mp4',
    previewUrl: '/store/frames/pack/pack_golden_crown_wing.webp',
  },
  {
    id: 'pack_golden_dragon_ring',
    name: 'التنين الذهبي الملتف',
    subtitle: 'تنين ذهبي يلتف حول حلقة مضيئة مع ياقوتة قرمزية',
    tier: 'legendary',
    price: 23000,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.88,
    avatarScaleRatio: 0.95,
    offsetYRatio: 0.016,
    alphaVideoUrl: '/alpha/frames/pack_golden_dragon_ring.mp4',
    previewUrl: '/store/frames/pack/pack_golden_dragon_ring.webp',
  },
  {
    id: 'pack_golden_eagle_crown',
    name: 'أجنحة النسر والتاج الذهبي',
    subtitle: 'أجنحة ذهبية فخمة تحيط بصورتك مع تاج ذهبي لامع',
    tier: 'legendary',
    price: 24000,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.86,
    avatarScaleRatio: 0.98,
    offsetYRatio: 0.05,
    alphaVideoUrl: '/alpha/frames/pack_golden_eagle_crown.mp4',
    previewUrl: '/store/frames/pack/pack_golden_eagle_crown.webp',
  },
  {
    id: 'pack_golden_eagle_flame',
    name: 'النسر الناري المتوهج',
    subtitle: 'نسر ذهبي محلق فوق هالة برق وريش طاووس متلألئة',
    tier: 'royal',
    price: 21000,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 2.02,
    avatarScaleRatio: 0.90,
    offsetYRatio: 0.018,
    alphaVideoUrl: '/alpha/frames/pack_golden_eagle_flame.mp4',
    previewUrl: '/store/frames/pack/pack_golden_eagle_flame.webp',
  },
  {
    id: 'pack_golden_lion_crest',
    name: 'فهد النار الزمردي',
    subtitle: 'نحت فهد ذهبي بعيون متوهجة وأحجار زمرد وألسنة لهب',
    tier: 'royal',
    price: 20000,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.56,
    avatarScaleRatio: 1.0,
    offsetYRatio: -0.068,
    alphaVideoUrl: '/alpha/frames/pack_golden_lion_crest.mp4',
    previewUrl: '/store/frames/pack/pack_golden_lion_crest.webp',
  },
  {
    id: 'pack_golden_lion_sapphire',
    name: 'أسود الزفير الملكية',
    subtitle: 'أسود ذهبية وزفير أزرق متوهج مع لهب أسطوري متحرك',
    tier: 'legendary',
    price: 29000,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.80,
    avatarScaleRatio: 0.96,
    offsetYRatio: 0.048,
    alphaVideoUrl: '/alpha/frames/pack_golden_lion_sapphire.mp4',
    previewUrl: '/store/frames/pack/pack_golden_lion_sapphire.webp',
  },
  {
    id: 'pack_golden_phoenix_flame',
    name: 'لهب العنقاء المتقد',
    subtitle: 'أجنحة لهب ذهبية متأججة وتاج متوهج يحيط بصورتك',
    tier: 'royal',
    price: 21500,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.72,
    avatarScaleRatio: 1.0,
    offsetYRatio: 0.042,
    alphaVideoUrl: '/alpha/frames/pack_golden_phoenix_flame.mp4',
    previewUrl: '/store/frames/pack/pack_golden_phoenix_flame.webp',
  },
  {
    id: 'pack_golden_phoenix_wing',
    name: 'أجنحة الغار والنسر الذهبي',
    subtitle: 'أكاليل غار ذهبية متلألئة مع رأس النسر والماسة الوردية',
    tier: 'legendary',
    price: 23500,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.74,
    avatarScaleRatio: 1.0,
    offsetYRatio: 0.012,
    alphaVideoUrl: '/alpha/frames/pack_golden_phoenix_wing.mp4',
    previewUrl: '/store/frames/pack/pack_golden_phoenix_wing.webp',
  },
  {
    id: 'pack_golden_ruby_crest',
    name: 'شعار الياقوت وأجنحة الذهب',
    subtitle: 'إطار ذهبي مرصع بالياقوت الأحمر وأجنحة متوهجة',
    tier: 'royal',
    price: 19000,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.60,
    avatarScaleRatio: 1.0,
    offsetYRatio: 0.03,
    alphaVideoUrl: '/alpha/frames/pack_golden_ruby_crest.mp4',
    previewUrl: '/store/frames/pack/pack_golden_ruby_crest.webp',
  },
  {
    id: 'pack_golden_skull_crown',
    name: 'التاج القرمزي والجمجمة الذهبية',
    subtitle: 'تاج أحمر ملكي وسيوف ذهبية مع شرارات برق متحركة',
    tier: 'legendary',
    price: 26000,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.88,
    avatarScaleRatio: 0.94,
    offsetYRatio: 0.032,
    alphaVideoUrl: '/alpha/frames/pack_golden_skull_crown.mp4',
    previewUrl: '/store/frames/pack/pack_golden_skull_crown.webp',
  },
  {
    id: 'pack_lion_king_crown',
    name: 'الأسد الزائر وتاج الملوك',
    subtitle: 'أسد مهيب وأجنحة بيضاء وذهبية مع التاج الأحمر المرصع',
    tier: 'legendary',
    price: 27500,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.88,
    avatarScaleRatio: 0.92,
    offsetYRatio: 0.008,
    alphaVideoUrl: '/alpha/frames/pack_lion_king_crown.mp4',
    previewUrl: '/store/frames/pack/pack_lion_king_crown.webp',
  },
  {
    id: 'pack_queen_jewel',
    name: 'جوهرة التاج وأجنحة المجد',
    subtitle: 'تيجان ذهبية وياقوت قرمزي مع أجنحة ناعمة متلألئة',
    tier: 'royal',
    price: 22500,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.80,
    avatarScaleRatio: 0.98,
    offsetYRatio: 0.025,
    alphaVideoUrl: '/alpha/frames/pack_queen_jewel.mp4',
    previewUrl: '/store/frames/pack/pack_queen_jewel.webp',
  },
  {
    id: 'pack_red_crown_wing',
    name: 'إكليل الغار والتاج القرمزي',
    subtitle: 'أوراق غار ذهبية متشابكة مع التاج القرمزي والأجنحة',
    tier: 'royal',
    price: 18500,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.62,
    avatarScaleRatio: 1.0,
    offsetYRatio: 0.035,
    alphaVideoUrl: '/alpha/frames/pack_red_crown_wing.mp4',
    previewUrl: '/store/frames/pack/pack_red_crown_wing.webp',
  },
  {
    id: 'pack_red_gold_throne',
    name: 'درع العرش الأحمر والذهب',
    subtitle: 'زخارف درع ذهبي وأشرطة قرمزية مع حجر الياقوت المضيء',
    tier: 'royal',
    price: 20500,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.64,
    avatarScaleRatio: 1.0,
    offsetYRatio: 0.015,
    alphaVideoUrl: '/alpha/frames/pack_red_gold_throne.mp4',
    previewUrl: '/store/frames/pack/pack_red_gold_throne.webp',
  },
  {
    id: 'pack_supreme_tycoon',
    name: 'أجنحة الماس البنفسجية',
    subtitle: 'حلقة بنفسجية أنيقة بأجنحة ملائكية وماسة وردية',
    tier: 'epic',
    price: 17500,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.62,
    avatarScaleRatio: 1.0,
    offsetYRatio: -0.024,
    alphaVideoUrl: '/alpha/frames/pack_supreme_tycoon.mp4',
    previewUrl: '/store/frames/pack/pack_supreme_tycoon.webp',
  },
  {
    id: 'pack_turquoise_crown_gold',
    name: 'تاج الفيروز والفوانيس الذهبية',
    subtitle: 'تاج فيروزي وفوانيس ذهبية مضيئة مع أجنحة وماسة سماوية',
    tier: 'legendary',
    price: 28500,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.90,
    avatarScaleRatio: 0.92,
    offsetYRatio: 0.06,
    alphaVideoUrl: '/alpha/frames/pack_turquoise_crown_gold.mp4',
    previewUrl: '/store/frames/pack/pack_turquoise_crown_gold.webp',
  },
  {
    id: 'svga_royal_dragon',
    name: 'شعار التنين الإمبراطوري',
    subtitle: 'تنين ذهبي ناري يلتف بحركة حية حول صورتك الشخصية',
    tier: 'legendary',
    price: 28000,
    durationDays: 7,
    isAnimated: true,
    category: 'classic',
    fallbackScaleRatio: 1.68,
    avatarScaleRatio: 1.0,
    offsetYRatio: -0.024,
    svgaUrl: '/svga/frames/svga_royal_dragon.svga',
    previewUrl: '/store/frames/svga_royal_dragon.webp',
  },
];

// إطارات قديمة أو خاصة بالجوائز فقط (غير معروضة في المتجر)
const LEGACY_REWARD_FRAMES: StoreFrameItem[] = [
  {
    id: 'luxury_lotus_moon',
    name: 'زهرة اللوتس القمرية',
    subtitle: 'بتلات لوتس لؤلؤية متوهجة مع هلال ذهبي ونجوم سابحة',
    tier: 'epic',
    price: 16000,
    durationDays: 7,
    isAnimated: true,
    customArtworkId: 'luxury_lotus_moon',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'luxury_damask_rose',
    name: 'إكليل الورد الدمشقي',
    subtitle: 'ورود قرمزية مخملية مع أغصان ذهبية وشرارات ياقوتية متلألئة',
    tier: 'epic',
    price: 17500,
    durationDays: 7,
    isAnimated: true,
    customArtworkId: 'luxury_damask_rose',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'golden_lion',
    name: 'أسد المجد الذهبي',
    subtitle: 'نحت رأس الأسد الذهبي مع إكليل الزمرد الملكي المضيء',
    tier: 'royal',
    price: 18500,
    durationDays: 7,
    isAnimated: true,
    motionType: 'emerald_vortex',
    fallbackScaleRatio: 1.40,
  },
  {
    id: 'luxury_aurora_prism',
    name: 'طيف الشفق القطبي',
    subtitle: 'أضواء الشفق السماوية والبنفسجية مع شظايا بلورية دوارة',
    tier: 'royal',
    price: 19500,
    durationDays: 7,
    isAnimated: true,
    customArtworkId: 'luxury_aurora_prism',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'luxury_arabian_turquoise',
    name: 'فيروز الصحراء الذهبي',
    subtitle: 'زخارف عربية ذهبية مرصعة بأحجار الفيروز وبريق النجوم',
    tier: 'royal',
    price: 21000,
    durationDays: 7,
    isAnimated: true,
    customArtworkId: 'luxury_arabian_turquoise',
    fallbackScaleRatio: 1.58,
  },
  {
    id: 'cyber_galaxy',
    name: 'مجرة الجمشت الساحرة',
    subtitle: 'دوامة كريستال الجمشت والبلاتين مع شهب سماوية دوارة',
    tier: 'royal',
    price: 22000,
    durationDays: 7,
    isAnimated: true,
    motionType: 'galaxy_orbit',
    fallbackScaleRatio: 1.40,
  },
  {
    id: 'angel_halo',
    name: 'هالة الملاك الماسية',
    subtitle: 'أجنحة بيضاء ناعمة مع ماسة زرقاء متألقة وهالة سماوية',
    tier: 'royal',
    price: 24000,
    durationDays: 7,
    isAnimated: true,
    motionType: 'amethyst_wing_aura',
    fallbackScaleRatio: 1.40,
  },
  {
    id: 'emerald_vortex',
    name: 'دوامة الزمرد الذهبية',
    subtitle: 'أشرطة ذهب وزمرد متداخلة تدور بانسيابية متلألئة',
    tier: 'royal',
    price: 26000,
    durationDays: 7,
    isAnimated: true,
    motionType: 'emerald_vortex',
    fallbackScaleRatio: 1.40,
  },
  {
    id: 'royal_crown',
    name: 'تاج الياقوت الملكي',
    subtitle: 'تاج ياقوتي فاخر مع زخارف الباروك الذهبية وأغصان الغار',
    tier: 'legendary',
    price: 29000,
    durationDays: 7,
    isAnimated: true,
    motionType: 'phoenix_ember',
    fallbackScaleRatio: 1.47,
  },
  {
    id: 'celestial_astrolabe',
    name: 'الإسطرلاب السماوي',
    subtitle: 'حلقات فلكية ذهبية متعاكسة الدوران مع نجوم سماوية متلألئة',
    tier: 'legendary',
    price: 31000,
    durationDays: 7,
    isAnimated: true,
    motionType: 'astrolabe_spin',
    fallbackScaleRatio: 1.40,
  },
  {
    id: 'phoenix_wings',
    name: 'أجنحة العنقاء الذهبية',
    subtitle: 'أجنحة عنقاء ذهبية ترفرف بحركة حية مع ياقوتة قرمزية وشرارات نار',
    tier: 'legendary',
    price: 34000,
    durationDays: 7,
    isAnimated: true,
    motionType: 'phoenix_ember',
    fallbackScaleRatio: 1.40,
  },
  {
    id: 'imperial_dragon',
    name: 'التنين الأسطوري الذهبي',
    subtitle: 'تنين ذهبي ثلاثي الأبعاد يلتف حول حلقة السبج بشرارات مشتعلة',
    tier: 'legendary',
    price: 38000,
    durationDays: 7,
    isAnimated: true,
    motionType: 'phoenix_ember',
    fallbackScaleRatio: 1.40,
  },
  {
    id: 'svga_couple_crown',
    name: 'تاج القلوب الملكي',
    subtitle: 'قلوب كريستال أرجوانية وتاج ذهبي مرصع متلألئ بالنجوم',
    tier: 'legendary',
    price: 22000,
    durationDays: 7,
    isAnimated: true,
    fallbackScaleRatio: 1.66,
    avatarScaleRatio: 0.90,
    offsetYRatio: 0.032,
    svgaUrl: '/svga/frames/svga_couple_crown.svga',
    previewUrl: '/store/frames/svga_couple_crown.webp',
  },
  {
    id: 'svga_cyberpunk',
    name: 'خيول الزمرد الملكية',
    subtitle: 'حصانا الذهب الأصيلان مع تاج الزمرد وتوهج الإمارة',
    tier: 'legendary',
    price: 26000,
    durationDays: 7,
    isAnimated: true,
    fallbackScaleRatio: 1.44,
    offsetYRatio: 0.02,
    svgaUrl: '/svga/frames/svga_cyberpunk.svga',
    previewUrl: '/store/frames/svga_cyberpunk.webp',
  },
  {
    id: 'svga_vip8',
    name: 'نسور التاج',
    subtitle: 'نسرا المجد الذهبيان وأحجار الزفير المضيئة بحركة متوهجة',
    tier: 'legendary',
    price: 24000,
    durationDays: 7,
    isAnimated: true,
    vipOnly: true,
    fallbackScaleRatio: 1.76,
    avatarScaleRatio: 0.92,
    offsetYRatio: 0.012,
    svgaUrl: '/svga/frames/svga_vip8.svga',
    previewUrl: '/store/frames/svga_vip8.webp',
  },
  {
    id: 'svga_vip10',
    name: 'إطار الفخامة الملكية',
    subtitle: 'هالة الجمشت الملكية وسيوف الفرسان الذهبية المتحركة',
    tier: 'legendary',
    price: 32000,
    durationDays: 7,
    isAnimated: true,
    vipOnly: true,
    fallbackScaleRatio: 1.70,
    offsetYRatio: 0.012,
    svgaUrl: '/svga/frames/svga_vip10.svga',
    previewUrl: '/store/frames/svga_vip10.webp',
  },
  {
    id: 'svga_vip11',
    name: 'إطار الأسد الياقوتي',
    subtitle: 'تاج أزرق ملكي وسيوف متقاطعة مع أسدين ذهبيين متحركين',
    tier: 'royal',
    price: 38000,
    durationDays: 7,
    isAnimated: true,
    vipOnly: true,
    fallbackScaleRatio: 1.76,
    offsetXRatio: 0.005,
    offsetYRatio: 0.012,
    svgaUrl: '/svga/frames/svga_vip11.svga',
    previewUrl: '/store/frames/svga_vip11.webp',
  },
  {
    id: 'svga_svip5_dragon',
    name: 'تنين الأجنحة الأرجوانية',
    subtitle: 'تنين ذهبي بأجنحة بنفسجية فاخرة وهالة طاقة متحركة',
    tier: 'royal',
    price: 42000,
    durationDays: 7,
    isAnimated: true,
    vipOnly: true,
    fallbackScaleRatio: 1.80,
    avatarScaleRatio: 0.94,
    offsetYRatio: -0.004,
    svgaUrl: '/svga/frames/svga_svip5_dragon.svga',
    previewUrl: '/store/frames/svga_svip5_dragon.webp',
  },
  {
    id: 'svga_vip12',
    name: 'إطار الأسدين الملكي',
    subtitle: 'تاج الياقوت الملكي وأسدا الذهب المتوهجان بتصميم متحرك',
    tier: 'royal',
    price: 45000,
    durationDays: 7,
    isAnimated: true,
    vipOnly: true,
    fallbackScaleRatio: 1.70,
    offsetXRatio: 0.005,
    offsetYRatio: 0.012,
    svgaUrl: '/svga/frames/svga_vip12.svga',
    previewUrl: '/store/frames/svga_vip12.webp',
  },
  {
    id: 'svga_svip_dragon',
    name: 'التنين المجنّح الملكي',
    subtitle: 'أجنحة التنين الذهبي الملكي وشرارات الماس المتلألئة المتحركة',
    tier: 'royal',
    price: 52000,
    durationDays: 7,
    isAnimated: true,
    vipOnly: true,
    fallbackScaleRatio: 1.82,
    avatarScaleRatio: 0.88,
    offsetXRatio: 0.014,
    offsetYRatio: 0.02,
    svgaUrl: '/svga/frames/svga_svip_dragon.svga',
    previewUrl: '/store/frames/svga_svip_dragon.webp',
  },
];

export const STORE_ENTRANCES: StoreEntranceItem[] = [
  // === دخوليات منوعة فاخرة ===
  {
    id: 'ent_baby_phoenix',
    name: 'طائر العنقاء الناري',
    subtitle: 'عنقاء نارية صغيرة تتطاير مع شرارات اللهب الذهبية عند دخولك الغرفة',
    tier: 'epic',
    price: 18000,
    durationDays: 7,
    isAnimated: true,
    svgaUrl: '/svga/entrances/ent_baby_phoenix.svga',
    durationMs: 2500,
    previewImage: '/store/entrances/ent_baby_phoenix.png',
    soundScene: 'phoenix_svga',
    bannerPhrase: 'أطلّ بشعلة العنقاء النارية المتوهجة!',
    accentGradient: 'from-amber-300 via-orange-300 to-rose-300',
  },
  {
    id: 'ent_holy_sword',
    name: 'سيف النور المجنح',
    subtitle: 'سيف ملكي مجنح يهبط من السماء بشقوق الأرض ووهج الألماس الأزرق',
    tier: 'epic',
    price: 24000,
    durationDays: 7,
    isAnimated: true,
    svgaUrl: '/svga/entrances/ent_holy_sword.svga',
    durationMs: 5000,
    previewImage: '/store/entrances/ent_holy_sword.png',
    soundScene: 'kingset_svga',
    bannerPhrase: 'أشرق بسيف النور المجنح الإمبراطوري!',
    accentGradient: 'from-amber-200 via-sky-200 to-yellow-300',
  },
  {
    id: 'ent_golden_ufo',
    name: 'المركبة الفضائية الذهبية',
    subtitle: 'صحن طائر ذهبي متلألئ بنجوم المجرة وإضاءة النيون الكونية',
    tier: 'legendary',
    price: 30000,
    durationDays: 7,
    isAnimated: true,
    svgaUrl: '/svga/entrances/ent_golden_ufo.svga',
    durationMs: 6000,
    previewImage: '/store/entrances/ent_golden_ufo.png',
    soundScene: 'astronaut_svga',
    bannerPhrase: 'هبط بالمركبة الفضائية الذهبية المضيئة!',
    accentGradient: 'from-yellow-200 via-amber-300 to-cyan-200',
  },

  // === دخوليات السيارات الفاخرة ===
  {
    id: 'ent_crimson_vip_van',
    name: 'سيارة VIP الملكية',
    subtitle: 'حافلة كبار الشخصيات القرمزية بأضواء النجوم وتاج VIP الفاخر',
    tier: 'legendary',
    price: 36000,
    durationDays: 7,
    isAnimated: true,
    svgaUrl: '/svga/entrances/ent_crimson_vip_van.svga',
    durationMs: 6000,
    previewImage: '/store/entrances/ent_crimson_vip_van.png',
    soundScene: 'rolls_royce_svga',
    bannerPhrase: 'وصل بسيارة كبار الشخصيات الملكية VIP!',
    accentGradient: 'from-rose-300 via-pink-200 to-amber-200',
  },
  {
    id: 'ent_crimson_ferrari',
    name: 'فيراري القرمزية الفاخرة',
    subtitle: 'سوبركار فيراري حمراء بانسيابية رياضية مذهلة وأضواء السباق',
    tier: 'legendary',
    price: 44000,
    durationDays: 7,
    isAnimated: true,
    svgaUrl: '/svga/entrances/ent_crimson_ferrari.svga',
    durationMs: 6000,
    previewImage: '/store/entrances/ent_crimson_ferrari.png',
    soundScene: 'posche_svga',
    soundUrl: '/vip/sounds/vip3_phantom.mp3',
    bannerPhrase: 'اقتحم الغرفة بسيارة فيراري القرمزية!',
    accentGradient: 'from-red-300 via-rose-200 to-amber-300',
  },
  {
    id: 'ent_royal_limo_carpet',
    name: 'الليموزين الملكية والسجادة الحمراء',
    subtitle: 'استقبال القصر الإمبراطوري بالليموزين البيضاء والسجادة الحمراء المهيبة',
    tier: 'royal',
    price: 52000,
    durationDays: 7,
    isAnimated: true,
    svgaUrl: '/svga/entrances/ent_royal_limo_carpet.svga',
    durationMs: 5000,
    previewImage: '/store/entrances/ent_royal_limo_carpet.png',
    soundScene: 'rolls_royce_svga',
    soundUrl: '/vip/sounds/vip4_rolls.mp3',
    bannerPhrase: 'تشريف الليموزين الملكية على السجادة الحمراء!',
    accentGradient: 'from-amber-200 via-rose-200 to-yellow-200',
  },
  {
    id: 'ent_gold_lambo',
    name: 'لامبورغيني الذهبية',
    subtitle: 'سوبركار لامبورغيني ذهبية لامعة مع صواعق البرق واحتفال الأضواء',
    tier: 'royal',
    price: 60000,
    durationDays: 7,
    isAnimated: true,
    svgaUrl: '/svga/entrances/ent_gold_lambo.svga',
    durationMs: 6000,
    previewImage: '/store/entrances/ent_gold_lambo.png',
    soundScene: 'lightning_car_alpha',
    soundUrl: '/vip/sounds/vip2_bugatti.mp3',
    bannerPhrase: 'انطلق بموكب لامبورغيني الذهبية الأسطورية!',
    accentGradient: 'from-amber-300 via-yellow-200 to-orange-300',
  },

  // === دخوليات الأسد والموكب الإمبراطوري ===
  {
    id: 'ent_fire_lion',
    name: 'الأسد الناري الملتهب',
    subtitle: 'زئير الأسد الذهبي وسط ألسنة اللهب المشتعلة بصوته الحقيقي المهيب',
    tier: 'royal',
    price: 68000,
    durationDays: 7,
    isAnimated: true,
    svgaUrl: '/svga/entrances/ent_fire_lion.svga',
    durationMs: 4200,
    previewImage: '/store/entrances/ent_fire_lion.png',
    soundScene: 'roaring_lion_svga',
    soundUrl: '/sounds/entrances/ent_fire_lion.mp3',
    bannerPhrase: 'زأر الأسد الناري الملتهب معلناً حضوره!',
    accentGradient: 'from-amber-300 via-orange-400 to-red-300',
  },
  {
    id: 'ent_billionaire_heli',
    name: 'هليكوبتر الملياردير الذهبية',
    subtitle: 'مروحية ذهبية فاخرة مرصعة بعملات الثراء تحلّق فوق قصر الملوك',
    tier: 'royal',
    price: 75000,
    durationDays: 7,
    isAnimated: true,
    svgaUrl: '/svga/entrances/ent_billionaire_heli.svga',
    durationMs: 5500,
    previewImage: '/store/entrances/ent_billionaire_heli.png',
    soundScene: 'gold_heli_alpha',
    bannerPhrase: 'هبط بهليكوبتر الملياردير الذهبية الفاخرة!',
    accentGradient: 'from-yellow-200 via-amber-300 to-cyan-200',
  },
  {
    id: 'ent_golden_fire_lion',
    name: 'الأسد الذهبي الأسطوري',
    subtitle: 'أسد الذهب الملكي بأجنحة النار المتوهجة وجوهرة التاج الزرقاء',
    tier: 'royal',
    price: 85000,
    durationDays: 7,
    isAnimated: true,
    svgaUrl: '/svga/entrances/ent_golden_fire_lion.svga',
    durationMs: 6000,
    previewImage: '/store/entrances/ent_golden_fire_lion.png',
    soundScene: 'lion_svga',
    bannerPhrase: 'حضور مهيب للأسد الذهبي الأسطوري المجنح!',
    accentGradient: 'from-amber-300 via-yellow-200 to-orange-400',
  },
  {
    id: 'ent_cloud_dragon',
    name: 'التنين السماوي بين الغيوم',
    subtitle: 'تنين السماء الفيروزي ينبثق من بحر الغيوم مع الفوانيس المضيئة وصوته الساحر',
    tier: 'royal',
    price: 99000,
    durationDays: 7,
    isAnimated: true,
    svgaUrl: '/svga/entrances/ent_cloud_dragon.svga',
    durationMs: 12000,
    previewImage: '/store/entrances/ent_cloud_dragon.png',
    soundScene: 'dragon_svga',
    soundUrl: '/sounds/entrances/ent_cloud_dragon.mp3',
    bannerPhrase: 'انبثق التنين السماوي الأسطوري من بحر الغيوم!',
    accentGradient: 'from-cyan-200 via-sky-300 to-indigo-200',
  },
];

// Reward-only legacy entrances (Rocket & Family Weekly Rewards — hidden from Store catalog)
const LEGACY_REWARD_ENTRANCES: StoreEntranceItem[] = [
  {
    id: 'rocket_ent_cruiser',
    name: 'دراجة الكروم الكلاسيكية',
    subtitle: 'دخولية دراجة نارية فاخرة بالكروم اللامع (جائزة الصاروخ الزمردي)',
    tier: 'epic',
    price: 30000,
    durationDays: 7,
    isAnimated: true,
    svgaUrl: '/svga/entrances/cruiser_moto.svga',
    svgaHeroPct: 0.48,
    previewImage: '/svga/entrances/cruiser_moto.webp',
    soundScene: 'moto_cruiser_svga',
    bannerPhrase: 'اقتحم الغرفة بدراجة الكروم الكلاسيكية!',
    accentGradient: 'from-emerald-300 via-teal-200 to-amber-200',
  },
  {
    id: 'rocket_ent_porsche',
    name: 'بورش تيربو الذهبية',
    subtitle: 'دخولية سيارة بورش مكشوفة فاخرة (جائزة الصاروخ الياقوتي)',
    tier: 'epic',
    price: 50000,
    durationDays: 7,
    isAnimated: true,
    svgaUrl: '/svga/entrances/porsche_turbo.svga',
    svgaHeroPct: 0.45,
    previewImage: '/svga/entrances/porsche_turbo.webp',
    soundScene: 'posche_svga',
    soundUrl: '/vip/sounds/vip3_phantom.mp3',
    bannerPhrase: 'أطلّ بسيارة بورش تيربو الذهبية الفاخرة!',
    accentGradient: 'from-sky-300 via-yellow-200 to-amber-300',
  },
  {
    id: 'rocket_ent_bugatti',
    name: 'بوغاتي تشيرون السايبر',
    subtitle: 'دخولية سوبركار بوغاتي مضيئة بالنيون الأزرق (جائزة الصاروخ الوردي)',
    tier: 'legendary',
    price: 75000,
    durationDays: 7,
    isAnimated: true,
    svgaUrl: '/svga/entrances/cyber_bugatti.svga',
    svgaHeroPct: 0.48,
    previewImage: '/svga/entrances/cyber_bugatti.webp',
    soundScene: 'bugatti_svga',
    soundUrl: '/vip/sounds/vip2_bugatti.mp3',
    bannerPhrase: 'وصل بسيارة بوغاتي تشيرون السايبر!',
    accentGradient: 'from-cyan-300 via-pink-200 to-indigo-300',
  },
  {
    id: 'rocket_ent_limo',
    name: 'رولز رويس الملكية الذهبية',
    subtitle: 'ليموزين ذهبية ملكية مع صواعق البرق (جائزة الصاروخ البنفسجي)',
    tier: 'royal',
    price: 110000,
    durationDays: 7,
    isAnimated: true,
    svgaUrl: '/svga/entrances/royal_limo.svga',
    svgaHeroPct: 0.48,
    previewImage: '/svga/entrances/royal_limo.webp',
    soundScene: 'rolls_royce_svga',
    soundUrl: '/vip/sounds/vip4_rolls.mp3',
    bannerPhrase: 'تشريف موكب الرولز رويس الذهبية الملكية!',
    accentGradient: 'from-amber-300 via-purple-300 to-yellow-200',
  },
  {
    id: 'rocket_ent_carriage',
    name: 'عربة القصر الملكية',
    subtitle: 'دخولية القصر الطائر والعربة الذهبية المسحورة (جائزة صاروخ الملاك)',
    tier: 'royal',
    price: 160000,
    durationDays: 7,
    isAnimated: true,
    svgaUrl: '/svga/entrances/horse_carriage.svga',
    svgaHeroPct: 0.45,
    previewImage: '/svga/entrances/horse_carriage.webp',
    soundScene: 'carriage_svga',
    bannerPhrase: 'أطلّ بموكب عربة القصر الملكية الأسطورية!',
    accentGradient: 'from-amber-200 via-rose-200 to-yellow-300',
  },
];

export const STORE_BUBBLES: StoreBubbleItem[] = [
  {
    id: 'bubble_moonlight',
    name: 'ضوء القمر',
    subtitle: 'فقاعة ملكية داكنة بإطار ذهبي وأهلة مضيئة لرسائل الدردشة',
    tier: 'epic',
    price: 999,
    durationDays: 7,
    themeStyle: 'moonlight',
    bgCss: 'linear-gradient(135deg, #2D1B06 0%, #170E04 100%)',
    borderCss: '#EAB308',
    textColor: '#FEF3C7',
    glowCss: '0 0 14px rgba(234, 179, 8, 0.38)',
  },
  {
    id: 'bubble_celebrate',
    name: 'احتفال',
    subtitle: 'فقاعة سماوية لامعة مع كعكة الاحتفال وأضواء الحفلة',
    tier: 'royal',
    price: 2999,
    durationDays: 7,
    themeStyle: 'celebrate',
    bgCss: 'linear-gradient(135deg, #38BDF8 0%, #6366F1 100%)',
    borderCss: '#93C5FD',
    textColor: '#FFFFFF',
    glowCss: '0 0 14px rgba(56, 189, 248, 0.42)',
  },
  {
    id: 'bubble_speed',
    name: 'سرعة',
    subtitle: 'فقاعة السباق الذهبية بشعار الخوذة وأعلام خط النهاية',
    tier: 'royal',
    price: 2999,
    durationDays: 7,
    themeStyle: 'speed',
    bgCss: 'linear-gradient(135deg, #291B07 0%, #110B03 100%)',
    borderCss: '#F59E0B',
    textColor: '#FDE68A',
    glowCss: '0 0 14px rgba(245, 158, 11, 0.36)',
  },
  {
    id: 'bubble_candy',
    name: 'حلوى',
    subtitle: 'فقاعة ياقوتية زرقاء مزينة باللآلئ والقلب الأحمر اللامع',
    tier: 'legendary',
    price: 5999,
    durationDays: 7,
    themeStyle: 'candy',
    bgCss: 'linear-gradient(135deg, #1D4ED8 0%, #1E3A8A 100%)',
    borderCss: '#93C5FD',
    textColor: '#EFF6FF',
    glowCss: '0 0 14px rgba(59, 130, 246, 0.4)',
  },
  {
    id: 'bubble_strawberry',
    name: 'فراولة',
    subtitle: 'فقاعة وردية ناعمة مزينة بحبات الفراولة والقلب القرمزي',
    tier: 'legendary',
    price: 5999,
    durationDays: 7,
    themeStyle: 'strawberry',
    bgCss: 'linear-gradient(135deg, #F472B6 0%, #DB2777 100%)',
    borderCss: '#FBCFE8',
    textColor: '#FFF1F2',
    glowCss: '0 0 14px rgba(244, 114, 182, 0.4)',
  },
];

export const STORE_BACKGROUNDS: StoreBackgroundItem[] = [
  {
    id: 'bg_starry_night',
    name: 'ليلة مرصعة بالنجوم',
    subtitle: 'سماء المجرة اللامعة وانعكاس الجبال على البحيرة الصافية',
    tier: 'epic',
    price: 2999,
    durationDays: 7,
    imageUrl: '/store/backgrounds/starry_night.jpg',
    isAnimated: false,
  },
  {
    id: 'bg_storm_eagle',
    name: 'نسر',
    subtitle: 'عاصفة النسر الجارح وسط السحب الداكنة والشرارات القرمزية',
    tier: 'epic',
    price: 2999,
    durationDays: 7,
    imageUrl: '/store/backgrounds/storm_eagle.jpg',
    isAnimated: false,
  },
  {
    id: 'bg_moon_waterfall',
    name: 'شلال القمر',
    subtitle: 'شلال النور الذهبي المنهمر من الهلال السماوي فوق أمواج البحر',
    tier: 'royal',
    price: 9999,
    durationDays: 7,
    imageUrl: '/store/backgrounds/moon_waterfall.jpg',
    isAnimated: true,
  },
  {
    id: 'bg_gold_birthday',
    name: 'عيد ميلاد ذهبي',
    subtitle: 'خلفية احتفال ذهبية متلألئة بأضواء المدينة الساهرة',
    tier: 'royal',
    price: 9999,
    durationDays: 7,
    imageUrl: '/store/backgrounds/gold_birthday.jpg',
    isAnimated: true,
  },
  {
    id: 'bg_rose_knight',
    name: 'فارس الورد',
    subtitle: 'فارس الظلال القرمزي وسط حقل الورود الحمراء تحت ضوء القمر',
    tier: 'legendary',
    price: 19999,
    durationDays: 7,
    imageUrl: '/store/backgrounds/rose_knight.jpg',
    isAnimated: true,
  },
  {
    id: 'bg_moon_goddess',
    name: 'نعمة القمر',
    subtitle: 'طيف ذهبي ساحر أمام البدر العملاق وانعكاسات الضوء على الماء',
    tier: 'legendary',
    price: 19999,
    durationDays: 7,
    imageUrl: '/store/backgrounds/moon_goddess.jpg',
    isAnimated: true,
  },
];

const LEGACY_FRAME_ALIASES: Record<string, string> = {
  bday_pink: 'svga_sailor_pink',
  bday_gold: 'pack_golden_crown_wing',
  rose_blue: 'svga_celestial_ribbon',
  rose_pink: 'svga_pink_wings',
  flame_gold: 'pack_golden_dragon_ring',
  amethyst_wings: 'svga_violet_scroll',
};

const LEGACY_ENTRANCE_ALIASES: Record<string, string> = {
  phantom_limo: 'ent_royal_limo_carpet',
  supercar_drift: 'ent_gold_lambo',
  celestial_pegasus: 'ent_baby_phoenix',
  angel_wings_descent: 'ent_holy_sword',
  royal_magic_carpet: 'ent_golden_ufo',
  velvet_rose_arrival: 'ent_baby_phoenix',
  imperial_palace_arch: 'ent_royal_limo_carpet',
  royal_throne_procession: 'ent_golden_fire_lion',
};

const LEGACY_BUBBLE_ALIASES: Record<string, string> = {};

export function getAllStoreEntrances(customEntrances: StoreEntranceItem[] = []): StoreEntranceItem[] {
  const safeCustom = Array.isArray(customEntrances) ? customEntrances.filter((item) => item && item.id) : [];
  const merged = [...safeCustom];
  for (const builtIn of STORE_ENTRANCES) {
    if (!merged.some((item) => item.id === builtIn.id)) {
      merged.push(builtIn);
    }
  }
  return merged;
}

export function getAllCatalogFrames(): StoreFrameItem[] {
  const seen = new Set<string>();
  const result: StoreFrameItem[] = [];
  for (const frame of [...STORE_FRAMES, ...LEGACY_REWARD_FRAMES, ...VIP_FRAMES, ...ADMIN_STAFF_FRAMES]) {
    if (frame && frame.id && !seen.has(frame.id)) {
      seen.add(frame.id);
      result.push(frame);
    }
  }
  return result;
}

export function getAllCatalogEntrances(customEntrances: StoreEntranceItem[] = []): StoreEntranceItem[] {
  return [...getAllStoreEntrances(customEntrances), ...LEGACY_REWARD_ENTRANCES, ...VIP_ENTRANCES];
}

export function getAllCatalogBubbles(): StoreBubbleItem[] {
  return [...STORE_BUBBLES, ...VIP_BUBBLES];
}

export function getStoreFrameById(id?: string | null): StoreFrameItem | undefined {
  if (!id) return undefined;
  const resolvedId = LEGACY_FRAME_ALIASES[id] || id;
  return (
    STORE_FRAMES.find((f) => f.id === resolvedId) ||
    LEGACY_REWARD_FRAMES.find((f) => f.id === resolvedId) ||
    VIP_FRAMES.find((f) => f.id === resolvedId) ||
    ADMIN_STAFF_FRAMES.find((f) => f.id === resolvedId)
  );
}

export function getPurchasableStoreFrameById(id?: string | null): StoreFrameItem | undefined {
  if (!id) return undefined;
  const resolvedId = LEGACY_FRAME_ALIASES[id] || id;
  return STORE_FRAMES.find((f) => f.id === resolvedId);
}

export function getStoreEntranceById(
  id?: string | null,
  customEntrances: StoreEntranceItem[] = []
): StoreEntranceItem | undefined {
  if (!id) return undefined;
  const resolvedId = LEGACY_ENTRANCE_ALIASES[id] || id;
  if (Array.isArray(customEntrances) && customEntrances.length > 0) {
    const customFound = customEntrances.find((e) => e && e.id === resolvedId);
    if (customFound) return customFound;
  }
  return (
    STORE_ENTRANCES.find((e) => e.id === resolvedId) ||
    LEGACY_REWARD_ENTRANCES.find((e) => e.id === resolvedId) ||
    VIP_ENTRANCES.find((e) => e.id === resolvedId)
  );
}

export function getStoreBubbleById(id?: string | null): StoreBubbleItem | undefined {
  if (!id) return undefined;
  const resolvedId = LEGACY_BUBBLE_ALIASES[id] || id;
  return STORE_BUBBLES.find((b) => b.id === resolvedId) || VIP_BUBBLES.find((b) => b.id === resolvedId);
}

export function getStoreBackgroundById(id?: string | null): StoreBackgroundItem | undefined {
  if (!id) return undefined;
  return STORE_BACKGROUNDS.find((bg) => bg.id === id);
}
