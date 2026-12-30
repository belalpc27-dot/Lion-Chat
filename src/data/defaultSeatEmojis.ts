export type SeatEmojiCategoryId =
  | 'yellow'
  | 'bear'
  | 'cat'
  | 'blob'
  | 'special'
  | 'custom';

export interface SeatEmojiCategoryMeta {
  id: SeatEmojiCategoryId;
  label: string;
  icon: string;
}

export interface SeatReactionEmojiItem {
  id: string;
  name: string;
  svg: string;
  staticSvg?: string;
  duration: number;
  category?: SeatEmojiCategoryId;
}

export const LEGACY_DEFAULT_EMOJI_ID_PREFIXES = ['fluent_', 'party_', 'pack_'] as const;

export const REMOVED_EMOJI_CATEGORIES = new Set(['bunny', 'characters']);

export const REMOVED_DEFAULT_EMOJI_IDS = new Set([
  'svga_pinching-cute-cheek-emoji',
  'svga_laughing-bunny-pointing-emoji',
  'svga_bunny-no-no-no-emoji',
  'svga_bunny-headphones-jam-emoji',
  'svga_emoji-27',
  'svga_white-bunny-ear-closeup-emoji',
  'svga_little-girl-ribbon-dance-emoji',
  'svga_hahaha-floor-laugh-girl-emoji',
  'svga_girl-yes-excited-emoji',
  'svga_girl-cat-disco-dance-emoji',
  'svga_crying-girl-tissues-emoji',
  'svga_angry-baby-slap-emoji',
  'svga_exploding-bomb-emoji',
]);

export function isLegacyDefaultEmojiId(id: unknown, category?: unknown): boolean {
  const str = String(id || '');
  if (LEGACY_DEFAULT_EMOJI_ID_PREFIXES.some((prefix) => str.startsWith(prefix))) {
    return true;
  }
  if (REMOVED_DEFAULT_EMOJI_IDS.has(str)) {
    return true;
  }
  if (category && REMOVED_EMOJI_CATEGORIES.has(String(category))) {
    return true;
  }
  return false;
}

export const SEAT_EMOJI_CATEGORIES: SeatEmojiCategoryMeta[] = [
  { id: 'yellow', label: 'الأصفر', icon: '/emojis/svgafile/static/laughing-tears-joy-emoji.png' },
  { id: 'bear', label: 'الدبدوب', icon: '/emojis/svgafile/static/white-bear-red-guitar-emoji.png' },
  { id: 'cat', label: 'القطط', icon: '/emojis/svgafile/static/tabby-cat-rose-bouquet-emoji.png' },
  { id: 'blob', label: 'كرات كيوت', icon: '/emojis/svgafile/static/cute-blobs-cheek-kiss-emoji.png' },
  { id: 'special', label: 'مميزة', icon: '/emojis/svgafile/static/royal-desert-king-celebration-emoji.webp?v=2' },
];

export const DEFAULT_PARTY_EMOJIS: SeatReactionEmojiItem[] = [
  { id: 'svga_sgybty7hnb57qa3m6fmycyrc37tyfg', name: 'نظرة جانبية', svg: '/emojis/svgafile/svga/sgybty7hnb57qa3m6fmycyrc37tyfg.svga', staticSvg: '/emojis/svgafile/static/sgybty7hnb57qa3m6fmycyrc37tyfg.webp', duration: 3800, category: 'yellow' },
  { id: 'svga_kjfhwt6n4f7ese3xf7hjjzzx2j3wko', name: 'ضحكة بخجل', svg: '/emojis/svgafile/svga/kjfhwt6n4f7ese3xf7hjjzzx2j3wko.svga', staticSvg: '/emojis/svgafile/static/kjfhwt6n4f7ese3xf7hjjzzx2j3wko.webp', duration: 3800, category: 'yellow' },
  { id: 'svga_g8id40q4j48ld0k4qj4o99q7dlkj5j', name: 'دموع الضحك', svg: '/emojis/svgafile/svga/g8id40q4j48ld0k4qj4o99q7dlkj5j.svga', staticSvg: '/emojis/svgafile/static/g8id40q4j48ld0k4qj4o99q7dlkj5j.webp', duration: 3800, category: 'yellow' },
  { id: 'svga_ee52312304fe957b183dcc7f5191c169314b4784', name: 'متفاجئ', svg: '/emojis/svgafile/svga/ee52312304fe957b183dcc7f5191c169314b4784.svga', staticSvg: '/emojis/svgafile/static/ee52312304fe957b183dcc7f5191c169314b4784.webp', duration: 3800, category: 'yellow' },
  { id: 'svga_thank-you-heart-emoji', name: 'قلب شكراً', svg: '/emojis/svgafile/svga/thank-you-heart-emoji.svga', staticSvg: '/emojis/svgafile/static/thank-you-heart-emoji.png', duration: 3800, category: 'yellow' },
  { id: 'svga_spray-bottle-goggles-emoji', name: 'تعقيم ونظارة', svg: '/emojis/svgafile/svga/spray-bottle-goggles-emoji.svga', staticSvg: '/emojis/svgafile/static/spray-bottle-goggles-emoji.png', duration: 3800, category: 'yellow' },
  { id: 'svga_smoking-hookah-shisha-emoji', name: 'أركيلة وشيشة', svg: '/emojis/svgafile/svga/smoking-hookah-shisha-emoji.svga', staticSvg: '/emojis/svgafile/static/smoking-hookah-shisha-emoji.png', duration: 3800, category: 'yellow' },
  { id: 'svga_sleeping-snot-bubble-emoji', name: 'نائم بسلام', svg: '/emojis/svgafile/svga/sleeping-snot-bubble-emoji.svga', staticSvg: '/emojis/svgafile/static/sleeping-snot-bubble-emoji.png', duration: 3800, category: 'yellow' },
  { id: 'svga_shy-blushing-smile-emoji', name: 'ابتسامة خجولة', svg: '/emojis/svgafile/svga/shy-blushing-smile-emoji.svga', staticSvg: '/emojis/svgafile/static/shy-blushing-smile-emoji.png', duration: 3800, category: 'yellow' },
  { id: 'svga_shrug-confused-emoji', name: 'حيرة وتساؤل', svg: '/emojis/svgafile/svga/shrug-confused-emoji.svga', staticSvg: '/emojis/svgafile/static/shrug-confused-emoji.png', duration: 3800, category: 'yellow' },
  { id: 'svga_picking-nose-emoji', name: 'سرحان وملل', svg: '/emojis/svgafile/svga/picking-nose-emoji.svga', staticSvg: '/emojis/svgafile/static/picking-nose-emoji.png', duration: 3800, category: 'yellow' },
  { id: 'svga_loud-crying-tears-emoji', name: 'بكاء عالي', svg: '/emojis/svgafile/svga/loud-crying-tears-emoji.svga', staticSvg: '/emojis/svgafile/static/loud-crying-tears-emoji.png', duration: 3800, category: 'yellow' },
  { id: 'svga_laughing-tears-joy-emoji', name: 'ضحكة فرح', svg: '/emojis/svgafile/svga/laughing-tears-joy-emoji.svga', staticSvg: '/emojis/svgafile/static/laughing-tears-joy-emoji.png', duration: 3800, category: 'yellow' },
  { id: 'svga_hugging-pink-heart-emoji', name: 'عناق القلب', svg: '/emojis/svgafile/svga/hugging-pink-heart-emoji.svga', staticSvg: '/emojis/svgafile/static/hugging-pink-heart-emoji.png', duration: 3800, category: 'yellow' },
  { id: 'svga_goofy-tongue-out-emoji', name: 'مرح ومزاح', svg: '/emojis/svgafile/svga/goofy-tongue-out-emoji.svga', staticSvg: '/emojis/svgafile/static/goofy-tongue-out-emoji.png', duration: 3800, category: 'yellow' },
  { id: 'svga_dizzy-glasses-thinking-emoji', name: 'تفكير ودوخة', svg: '/emojis/svgafile/svga/dizzy-glasses-thinking-emoji.svga', staticSvg: '/emojis/svgafile/static/dizzy-glasses-thinking-emoji.png', duration: 3800, category: 'yellow' },
  { id: 'svga_arms-crossed-eye-roll-emoji', name: 'تذمر وتجاهل', svg: '/emojis/svgafile/svga/arms-crossed-eye-roll-emoji.svga', staticSvg: '/emojis/svgafile/static/arms-crossed-eye-roll-emoji.png', duration: 3800, category: 'yellow' },
  { id: 'svga_arab-shemagh-smile-emoji', name: 'شماغ وهيبة', svg: '/emojis/svgafile/svga/arab-shemagh-smile-emoji.svga', staticSvg: '/emojis/svgafile/static/arab-shemagh-smile-emoji.png', duration: 3800, category: 'yellow' },
  { id: 'svga_right-kiss-emoji', name: 'قبلة لطيفة', svg: '/emojis/svgafile/svga/right-kiss-emoji.svga', staticSvg: '/emojis/svgafile/static/right-kiss-emoji.png', duration: 3800, category: 'yellow' },
  { id: 'svga_shuiyan-emoji', name: 'استرخاء وشاي', svg: '/emojis/svgafile/svga/shuiyan-emoji.svga', staticSvg: '/emojis/svgafile/static/shuiyan-emoji.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-9', name: 'تثاؤب ونعاس', svg: '/emojis/svgafile/svga/emoji-9.svga', staticSvg: '/emojis/svgafile/static/emoji-9.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-8', name: 'ضحكة مشرقة', svg: '/emojis/svgafile/svga/emoji-8.svga', staticSvg: '/emojis/svgafile/static/emoji-8.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-7', name: 'قبلة قلب 1', svg: '/emojis/svgafile/svga/emoji-7.svga', staticSvg: '/emojis/svgafile/static/emoji-7.png?v=2', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-6', name: 'قبلة قلب 2', svg: '/emojis/svgafile/svga/emoji-6.svga', staticSvg: '/emojis/svgafile/static/emoji-6.png?v=2', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-5', name: 'دوخة وصدمة', svg: '/emojis/svgafile/svga/emoji-5.svga', staticSvg: '/emojis/svgafile/static/emoji-5.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-4', name: 'توتر وخجل', svg: '/emojis/svgafile/svga/emoji-4.svga', staticSvg: '/emojis/svgafile/static/emoji-4.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-3', name: 'غضب مشتعل', svg: '/emojis/svgafile/svga/emoji-3.svga', staticSvg: '/emojis/svgafile/static/emoji-3.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-25', name: 'وردة رومانسية', svg: '/emojis/svgafile/svga/emoji-25.svga', staticSvg: '/emojis/svgafile/static/emoji-25.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-24', name: 'شاي بالنعناع', svg: '/emojis/svgafile/svga/emoji-24.svga', staticSvg: '/emojis/svgafile/static/emoji-24.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-23', name: 'هدية لي', svg: '/emojis/svgafile/svga/emoji-23.svga', staticSvg: '/emojis/svgafile/static/emoji-23.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-22', name: 'طبل واحتفال', svg: '/emojis/svgafile/svga/emoji-22.svga', staticSvg: '/emojis/svgafile/static/emoji-22.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-21', name: 'باي مع السلامة', svg: '/emojis/svgafile/svga/emoji-21.svga', staticSvg: '/emojis/svgafile/static/emoji-21.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-20', name: 'هدوء وصمت', svg: '/emojis/svgafile/svga/emoji-20.svga', staticSvg: '/emojis/svgafile/static/emoji-20.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-2', name: 'نظارة كول', svg: '/emojis/svgafile/svga/emoji-2.svga', staticSvg: '/emojis/svgafile/static/emoji-2.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-19', name: 'آسف', svg: '/emojis/svgafile/svga/emoji-19.svga', staticSvg: '/emojis/svgafile/static/emoji-19.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-18', name: 'رسالة حب', svg: '/emojis/svgafile/svga/emoji-18.svga', staticSvg: '/emojis/svgafile/static/emoji-18.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-17', name: 'غضب لا', svg: '/emojis/svgafile/svga/emoji-17.svga', staticSvg: '/emojis/svgafile/static/emoji-17.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-16', name: 'عيون قلوب', svg: '/emojis/svgafile/svga/emoji-16.svga', staticSvg: '/emojis/svgafile/static/emoji-16.png?v=2', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-15', name: 'شكراً لك', svg: '/emojis/svgafile/svga/emoji-15.svga', staticSvg: '/emojis/svgafile/static/emoji-15.png?v=2', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-14', name: 'غمزة مرحة', svg: '/emojis/svgafile/svga/emoji-14.svga', staticSvg: '/emojis/svgafile/static/emoji-14.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-13', name: 'تعجب وحيرة', svg: '/emojis/svgafile/svga/emoji-13.svga', staticSvg: '/emojis/svgafile/static/emoji-13.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-12', name: 'ضحك بدموع', svg: '/emojis/svgafile/svga/emoji-12.svga', staticSvg: '/emojis/svgafile/static/emoji-12.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-11', name: 'تشجيع وحماس', svg: '/emojis/svgafile/svga/emoji-11.svga', staticSvg: '/emojis/svgafile/static/emoji-11.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-10', name: 'بوسة بدموع', svg: '/emojis/svgafile/svga/emoji-10.svga', staticSvg: '/emojis/svgafile/static/emoji-10.png', duration: 3800, category: 'yellow' },
  { id: 'svga_emoji-1', name: 'بكاء شديد', svg: '/emojis/svgafile/svga/emoji-1.svga', staticSvg: '/emojis/svgafile/static/emoji-1.png', duration: 3800, category: 'yellow' },
  { id: 'svga_sorry-emoji', name: 'اعتذار آسف', svg: '/emojis/svgafile/svga/sorry-emoji.svga', staticSvg: '/emojis/svgafile/static/sorry-emoji.png', duration: 3800, category: 'yellow' },
  { id: 'svga_bye-emoji', name: 'باي وداعاً', svg: '/emojis/svgafile/svga/bye-emoji.svga', staticSvg: '/emojis/svgafile/static/bye-emoji.png', duration: 3800, category: 'yellow' },
  { id: 'svga_white-bear-red-guitar-emoji', name: 'دبدوب جيتار', svg: '/emojis/svgafile/svga/white-bear-red-guitar-emoji.svga', staticSvg: '/emojis/svgafile/static/white-bear-red-guitar-emoji.png', duration: 3800, category: 'bear' },
  { id: 'svga_panda-bear-hug-kiss-emoji', name: 'عناق دبدوب وباندا', svg: '/emojis/svgafile/svga/panda-bear-hug-kiss-emoji.svga', staticSvg: '/emojis/svgafile/static/panda-bear-hug-kiss-emoji.png', duration: 3800, category: 'bear' },
  { id: 'svga_happy-panda-waving-emoji', name: 'باندا يلوّح', svg: '/emojis/svgafile/svga/happy-panda-waving-emoji.svga', staticSvg: '/emojis/svgafile/static/happy-panda-waving-emoji.png', duration: 3800, category: 'bear' },
  { id: 'svga_cute-panda-prayer-emoji', name: 'باندا لطيف', svg: '/emojis/svgafile/svga/cute-panda-prayer-emoji.svga', staticSvg: '/emojis/svgafile/static/cute-panda-prayer-emoji.png', duration: 3800, category: 'bear' },
  { id: 'svga_bunny-tucking-bear-bed-emoji', name: 'تصبح على خير', svg: '/emojis/svgafile/svga/bunny-tucking-bear-bed-emoji.svga', staticSvg: '/emojis/svgafile/static/bunny-tucking-bear-bed-emoji.png', duration: 3800, category: 'bear' },
  { id: 'svga_bear-listening-music-emoji', name: 'دبدوب موسيقى', svg: '/emojis/svgafile/svga/bear-listening-music-emoji.svga', staticSvg: '/emojis/svgafile/static/bear-listening-music-emoji.png', duration: 3800, category: 'bear' },
  { id: 'svga_bear-holding-rose-emoji', name: 'دبدوب وردة', svg: '/emojis/svgafile/svga/bear-holding-rose-emoji.svga', staticSvg: '/emojis/svgafile/static/bear-holding-rose-emoji.png', duration: 3800, category: 'bear' },
  { id: 'svga_tabby-cat-rose-bouquet-emoji', name: 'قطة بباقة ورد', svg: '/emojis/svgafile/svga/tabby-cat-rose-bouquet-emoji.svga', staticSvg: '/emojis/svgafile/static/tabby-cat-rose-bouquet-emoji.png', duration: 3800, category: 'cat' },
  { id: 'svga_grumpy-cat-squint-emoji', name: 'قطة غاضبة', svg: '/emojis/svgafile/svga/grumpy-cat-squint-emoji.svga', staticSvg: '/emojis/svgafile/static/grumpy-cat-squint-emoji.png', duration: 3800, category: 'cat' },
  { id: 'svga_cute-cat-pink-shirt-emoji', name: 'قطة بالوردي', svg: '/emojis/svgafile/svga/cute-cat-pink-shirt-emoji.svga', staticSvg: '/emojis/svgafile/static/cute-cat-pink-shirt-emoji.png', duration: 3800, category: 'cat' },
  { id: 'svga_cat-ok-emoji', name: 'قطة أوكي', svg: '/emojis/svgafile/svga/cat-ok-emoji.svga', staticSvg: '/emojis/svgafile/static/cat-ok-emoji.png', duration: 3800, category: 'cat' },
  { id: 'svga_emoji-26', name: 'قطة ترقص وتضحك', svg: '/emojis/svgafile/svga/emoji-26.svga', staticSvg: '/emojis/svgafile/static/emoji-26.png', duration: 3800, category: 'cat' },
  { id: 'svga_hahaha-emoji', name: 'فهد يضحك', svg: '/emojis/svgafile/svga/hahaha-emoji.svga', staticSvg: '/emojis/svgafile/static/hahaha-emoji.png', duration: 3800, category: 'cat' },
  { id: 'svga_kiss-emoji', name: 'فهد قبلة', svg: '/emojis/svgafile/svga/kiss-emoji.svga', staticSvg: '/emojis/svgafile/static/kiss-emoji.png', duration: 3800, category: 'cat' },
  { id: 'svga_emoji', name: 'نمر كأس العالم', svg: '/emojis/svgafile/svga/emoji.svga', staticSvg: '/emojis/svgafile/static/emoji.png', duration: 3800, category: 'cat' },
  { id: 'svga_golden-sparkle-aura-1', name: 'نمر لطيف وقلب', svg: '/emojis/svgafile/svga/golden-sparkle-aura-1.svga', staticSvg: '/emojis/svgafile/static/golden-sparkle-aura-1.webp', duration: 3800, category: 'cat' },
  { id: 'svga_sobbing-waterfall-emoji-2', name: 'بكاء شلال', svg: '/emojis/svgafile/svga/sobbing-waterfall-emoji-2.svga', staticSvg: '/emojis/svgafile/static/sobbing-waterfall-emoji-2.png', duration: 3800, category: 'blob' },
  { id: 'svga_sad-blob-pulling-rope-emoji', name: 'زعل ومشاغبة', svg: '/emojis/svgafile/svga/sad-blob-pulling-rope-emoji.svga', staticSvg: '/emojis/svgafile/static/sad-blob-pulling-rope-emoji.png', duration: 3800, category: 'blob' },
  { id: 'svga_poking-angry-duck-emoji', name: 'مزاح ووكز', svg: '/emojis/svgafile/svga/poking-angry-duck-emoji.svga', staticSvg: '/emojis/svgafile/static/poking-angry-duck-emoji.png', duration: 3800, category: 'blob' },
  { id: 'svga_happy-blob-flower-ears-emoji', name: 'كيوت بالورد', svg: '/emojis/svgafile/svga/happy-blob-flower-ears-emoji.svga', staticSvg: '/emojis/svgafile/static/happy-blob-flower-ears-emoji.png', duration: 3800, category: 'blob' },
  { id: 'svga_hahaha-laughing-baby-emoji-2', name: 'بيبي هاهاها', svg: '/emojis/svgafile/svga/hahaha-laughing-baby-emoji-2.svga', staticSvg: '/emojis/svgafile/static/hahaha-laughing-baby-emoji-2.png', duration: 3800, category: 'blob' },
  { id: 'svga_girl-finger-hearts-emoji', name: 'إرسال قلوب', svg: '/emojis/svgafile/svga/girl-finger-hearts-emoji.svga', staticSvg: '/emojis/svgafile/static/girl-finger-hearts-emoji.png', duration: 3800, category: 'blob' },
  { id: 'svga_cute-blobs-cheek-kiss-emoji', name: 'قبلة كيوت', svg: '/emojis/svgafile/svga/cute-blobs-cheek-kiss-emoji.svga', staticSvg: '/emojis/svgafile/static/cute-blobs-cheek-kiss-emoji.png', duration: 3800, category: 'blob' },
  { id: 'svga_chibi-slap-duck-emoji', name: 'صفع مضحك', svg: '/emojis/svgafile/svga/chibi-slap-duck-emoji.svga', staticSvg: '/emojis/svgafile/static/chibi-slap-duck-emoji.png', duration: 3800, category: 'blob' },
  { id: 'svga_chibi-boy-blowing-kiss-emoji', name: 'قبلة طائرة', svg: '/emojis/svgafile/svga/chibi-boy-blowing-kiss-emoji.svga', staticSvg: '/emojis/svgafile/static/chibi-boy-blowing-kiss-emoji.png', duration: 3800, category: 'blob' },
  { id: 'svga_buff-blob-flexing-emoji', name: 'استعراض عضلات', svg: '/emojis/svgafile/svga/buff-blob-flexing-emoji.svga', staticSvg: '/emojis/svgafile/static/buff-blob-flexing-emoji.png', duration: 3800, category: 'blob' },
  { id: 'svga_blob-no-shake-emoji', name: 'رفض لااا', svg: '/emojis/svgafile/svga/blob-no-shake-emoji.svga', staticSvg: '/emojis/svgafile/static/blob-no-shake-emoji.png', duration: 3800, category: 'blob' },
  { id: 'svga_blob-duck-kiss-emoji', name: 'قبلة كيوت 2', svg: '/emojis/svgafile/svga/blob-duck-kiss-emoji.svga', staticSvg: '/emojis/svgafile/static/blob-duck-kiss-emoji.png', duration: 3800, category: 'blob' },
  { id: 'svga_angry-blob-tantrum-emoji', name: 'غضب كيوت', svg: '/emojis/svgafile/svga/angry-blob-tantrum-emoji.svga', staticSvg: '/emojis/svgafile/static/angry-blob-tantrum-emoji.png', duration: 3800, category: 'blob' },
  { id: 'svga_emoji-28', name: 'أسد دي جي', svg: '/emojis/svgafile/svga/emoji-28.svga', staticSvg: '/emojis/svgafile/static/emoji-28.png', duration: 3800, category: 'special' },
  { id: 'svga_royal-desert-king-celebration-emoji', name: 'صقر احتفال ملكي', svg: '/emojis/svgafile/svga/royal-desert-king-celebration-emoji.svga', staticSvg: '/emojis/svgafile/static/royal-desert-king-celebration-emoji.webp?v=2', duration: 3800, category: 'special' },
  { id: 'svga_romantic-angel-heart-emoji', name: 'صقر قلب الملاك', svg: '/emojis/svgafile/svga/romantic-angel-heart-emoji.svga', staticSvg: '/emojis/svgafile/static/romantic-angel-heart-emoji.webp?v=2', duration: 3800, category: 'special' },
  { id: 'svga_neon-dj-emoji', name: 'صقر دي جي نيون', svg: '/emojis/svgafile/svga/neon-dj-emoji.svga', staticSvg: '/emojis/svgafile/static/neon-dj-emoji.webp?v=2', duration: 3800, category: 'special' },
];

export const DEFAULT_UNIFIED_FLUENT_EMOJIS: SeatReactionEmojiItem[] = DEFAULT_PARTY_EMOJIS;
