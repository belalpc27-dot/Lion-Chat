export type FishSpeciesKey =
  | 'ZEBRA_FISH'
  | 'EMERALD_FISH'
  | 'PUFFER_FISH'
  | 'MANTA_RAY'
  | 'PURPLE_SHARK'
  | 'BOMB_CRAB'
  | 'GOLDEN_OCTOPUS'
  | 'PIRATE_MONKEY_BOSS'
  | 'GOLDEN_DRAGON_BOSS';

export interface FishSpeciesSpec {
  type: FishSpeciesKey;
  arabicName: string;
  multiplier: number;
  maxMultiplier?: number;
  multiplierLabel?: string;
  baseScale: number;
  hitRadius: number;
  speed: number;
  weight: number;
  accentHex: string;
  isBoss: boolean;
  isSpecial?: boolean;
  description: string;
}

export const FISH_SPECIES_LIST: FishSpeciesSpec[] = [
  {
    type: 'ZEBRA_FISH',
    arabicName: 'سمكة الزيبرا المخططة',
    multiplier: 2,
    baseScale: 0.88,
    hitRadius: 28,
    speed: 74,
    weight: 30,
    accentHex: '#E2E8F0',
    isBoss: false,
    description: 'تسبح في أسراب جميلة بمضاعف ×2',
  },
  {
    type: 'EMERALD_FISH',
    arabicName: 'سمكة الزمرد الصغيرة',
    multiplier: 3,
    baseScale: 0.92,
    hitRadius: 29,
    speed: 80,
    weight: 24,
    accentHex: '#10B981',
    isBoss: false,
    description: 'سمكة خضراء رشيقة بمضاعف ×3',
  },
  {
    type: 'PUFFER_FISH',
    arabicName: 'السمكة الزرقاء الذهبية',
    multiplier: 5,
    baseScale: 0.92,
    hitRadius: 32,
    speed: 68,
    weight: 18,
    accentHex: '#3B82F6',
    isBoss: false,
    description: 'سمكة مرجانية مستديرة بمضاعف ×5',
  },
  {
    type: 'MANTA_RAY',
    arabicName: 'شيطان البحر الذهبي',
    multiplier: 15,
    baseScale: 1.0,
    hitRadius: 42,
    speed: 78,
    weight: 10,
    accentHex: '#FACC15',
    isBoss: false,
    description: 'أجنحة ذهبية منبسطة بمضاعف ×15',
  },
  {
    type: 'PURPLE_SHARK',
    arabicName: 'قرش المطرقة البنفسجي',
    multiplier: 20,
    baseScale: 1.08,
    hitRadius: 54,
    speed: 90,
    weight: 6.5,
    accentHex: '#A855F7',
    isBoss: false,
    description: 'مفترس سريع بزعانف ذهبية بمضاعف ×20',
  },
  {
    type: 'GOLDEN_OCTOPUS',
    arabicName: 'الأخطبوط الملكي الذهبي',
    multiplier: 40,
    baseScale: 1.0,
    hitRadius: 46,
    speed: 62,
    weight: 3.0,
    accentHex: '#F59E0B',
    isBoss: false,
    isSpecial: true,
    description: 'أخطبوط ذهبي متوج بمضاعف ×40',
  },
  {
    type: 'BOMB_CRAB',
    arabicName: 'سرطان القنبلة ⚡',
    multiplier: 88,
    baseScale: 0.96,
    hitRadius: 40,
    speed: 66,
    weight: 2.2,
    accentHex: '#38BDF8',
    isBoss: false,
    isSpecial: true,
    description: 'اصطياده يفجّر موجة صعق تصطاد الأسماك المجاورة ×88!',
  },
  {
    type: 'PIRATE_MONKEY_BOSS',
    arabicName: 'القرد الذهبي القرصان',
    multiplier: 25,
    maxMultiplier: 150,
    multiplierLabel: '×25-×150',
    baseScale: 1.16,
    hitRadius: 62,
    speed: 52,
    weight: 1.3,
    accentHex: '#FBBF24',
    isBoss: true,
    isSpecial: true,
    description: 'يحتاج ضربات أكثر؛ اصطياده يمنح ×5 أضعاف المكافأة الأساسية (×25-×150)!',
  },
  {
    type: 'GOLDEN_DRAGON_BOSS',
    arabicName: 'التنين الذهبي الأسطوري',
    multiplier: 200,
    maxMultiplier: 1000,
    multiplierLabel: '×200-×1000',
    baseScale: 1.32,
    hitRadius: 58,
    speed: 58,
    weight: 0,
    accentHex: '#FDE047',
    isBoss: true,
    isSpecial: true,
    description: 'الهدف الأندر والأصعب صيداً — انفجار ضخم وجائزة كبرى ×200-×1000!',
  },
];

export const FISH_SPEC_MAP: Record<FishSpeciesKey, FishSpeciesSpec> = FISH_SPECIES_LIST.reduce(
  (acc, item) => {
    acc[item.type] = item;
    return acc;
  },
  {} as Record<FishSpeciesKey, FishSpeciesSpec>
);

export interface CannonTierPalette {
  name: string;
  cost: number;
  barrelCount: 2 | 3 | 4;
  metalLight: string;
  metalDark: string;
  trimHex: string;
  glowHex: string;
  netHex: string;
  wingStyle: 'cyan' | 'emerald' | 'imperial';
}

export const CANNON_TIERS: CannonTierPalette[] = [
  {
    name: 'المدفع المزدوج',
    cost: 10000,
    barrelCount: 2,
    metalLight: '#F8FAFC',
    metalDark: '#475569',
    trimHex: '#F59E0B',
    glowHex: '#38BDF8',
    netHex: '#38BDF8',
    wingStyle: 'cyan',
  },
  {
    name: 'المدفع الثلاثي',
    cost: 50000,
    barrelCount: 3,
    metalLight: '#FEF3C7',
    metalDark: '#78350F',
    trimHex: '#FBBF24',
    glowHex: '#22D3EE',
    netHex: '#22D3EE',
    wingStyle: 'cyan',
  },
  {
    name: 'مدفع الزمرد',
    cost: 100000,
    barrelCount: 3,
    metalLight: '#A7F3D0',
    metalDark: '#064E3B',
    trimHex: '#34D399',
    glowHex: '#10B981',
    netHex: '#10B981',
    wingStyle: 'emerald',
  },
  {
    name: 'التنين الزمردي',
    cost: 1000000,
    barrelCount: 3,
    metalLight: '#D1FAE5',
    metalDark: '#064E3B',
    trimHex: '#FDE047',
    glowHex: '#34D399',
    netHex: '#10B981',
    wingStyle: 'emerald',
  },
  {
    name: 'الإمبراطور الذهبي',
    cost: 2000000,
    barrelCount: 4,
    metalLight: '#FEF9C3',
    metalDark: '#92400E',
    trimHex: '#FDE047',
    glowHex: '#FACC15',
    netHex: '#FACC15',
    wingStyle: 'imperial',
  },
  {
    name: 'الملكي الأسطوري',
    cost: 4000000,
    barrelCount: 4,
    metalLight: '#FFFBEB',
    metalDark: '#78350F',
    trimHex: '#FDE047',
    glowHex: '#F59E0B',
    netHex: '#FDE047',
    wingStyle: 'imperial',
  },
];

export function getCannonTier(cost: number): CannonTierPalette {
  return CANNON_TIERS.find((t) => t.cost === cost) || CANNON_TIERS[0];
}

// ============================================================================
// HIGH-RES 3D ARCADE FISHING SPRITES, CANNONS & CORAL REEF BACKDROP
// ============================================================================
export const FISHING_SEABED_PATH = '/assets/games/fishing/seabed.webp';

export const CANNON_BASE_PATH = '/assets/games/fishing/cannon_base.webp';

export const CANNON_SPRITE_PATHS: Record<CannonTierPalette['wingStyle'], string> = {
  cyan: '/assets/games/fishing/cannon_cyan.webp',
  emerald: '/assets/games/fishing/cannon_emerald.webp',
  imperial: '/assets/games/fishing/cannon_imperial.webp',
};

export const CANNON_BTN_SKINS: Record<
  CannonTierPalette['wingStyle'],
  { round: string; plate: string; iconColor: string; valueColor: string; subColor: string; glow: string }
> = {
  cyan: {
    round: '/assets/games/fishing/btn_cyan_round.webp',
    plate: '/assets/games/fishing/btn_cyan_plate.webp',
    iconColor: '#E0F7FF',
    valueColor: '#FEF9C3',
    subColor: '#7DD3FC',
    glow: 'rgba(56, 189, 248, 0.5)',
  },
  emerald: {
    round: '/assets/games/fishing/btn_emerald_round.webp',
    plate: '/assets/games/fishing/btn_emerald_plate.webp',
    iconColor: '#D1FAE5',
    valueColor: '#FEF9C3',
    subColor: '#6EE7B7',
    glow: 'rgba(16, 185, 129, 0.52)',
  },
  imperial: {
    round: '/assets/games/fishing/btn_imperial_round.webp',
    plate: '/assets/games/fishing/btn_imperial_plate.webp',
    iconColor: '#FEF08A',
    valueColor: '#FFFBEB',
    subColor: '#FDE047',
    glow: 'rgba(250, 204, 21, 0.58)',
  },
};

interface CannonSpriteMeta {
  /** Target rendered height (px) at base tier scale */
  refHeight: number;
  /** X pivot inside image (0..1) */
  pivotX: number;
  /** Y pivot inside image (0..1) centered on crystal reactor core */
  pivotY: number;
  /** Normalized barrel tip X offsets relative to drawn width */
  muzzleOffsetsX: number[];
  /** Muzzle tip Y offset ahead of pivot (fraction of drawn height) */
  muzzleAheadY: number;
}

const CANNON_SPRITE_META: Record<CannonTierPalette['wingStyle'], CannonSpriteMeta> = {
  cyan: {
    refHeight: 84,
    pivotX: 0.5,
    pivotY: 0.625,
    muzzleOffsetsX: [-0.155, 0.155],
    muzzleAheadY: 0.605,
  },
  emerald: {
    refHeight: 92,
    pivotX: 0.5,
    pivotY: 0.655,
    muzzleOffsetsX: [-0.285, 0, 0.285],
    muzzleAheadY: 0.635,
  },
  imperial: {
    refHeight: 100,
    pivotX: 0.5,
    pivotY: 0.515,
    muzzleOffsetsX: [-0.155, -0.052, 0.052, 0.155],
    muzzleAheadY: 0.495,
  },
};

export function getCannonMuzzleDist(tier: CannonTierPalette): number {
  const meta = CANNON_SPRITE_META[tier.wingStyle];
  const tierBoost =
    tier.cost >= 4000000 ? 1.12 : tier.cost >= 2000000 ? 1.08 : tier.cost >= 1000000 ? 1.06 : tier.cost >= 100000 ? 1.04 : tier.cost >= 50000 ? 1.02 : 1.0;
  return meta.refHeight * tierBoost * meta.muzzleAheadY;
}

export const FISH_SPRITE_PATHS: Record<FishSpeciesKey, string> = {
  ZEBRA_FISH: '/assets/games/fishing/zebra.webp',
  EMERALD_FISH: '/assets/games/fishing/emerald.webp',
  PUFFER_FISH: '/assets/games/fishing/puffer.webp',
  MANTA_RAY: '/assets/games/fishing/manta.webp',
  PURPLE_SHARK: '/assets/games/fishing/shark.webp',
  BOMB_CRAB: '/assets/games/fishing/crab.webp',
  GOLDEN_OCTOPUS: '/assets/games/fishing/octopus.webp',
  PIRATE_MONKEY_BOSS: '/assets/games/fishing/pirate_monkey.webp',
  GOLDEN_DRAGON_BOSS: '/assets/games/fishing/dragon_head.webp',
};

export interface SpineNode {
  x: number;
  y: number;
}

export const PIRATE_MONKEY_ASSETS = {
  boat: '/assets/games/fishing/pirate_boat.webp',
  monkey: '/assets/games/fishing/pirate_monkey.webp',
} as const;

export const DRAGON_PART_PATHS = {
  head: '/assets/games/fishing/dragon_head.webp',
  seg: '/assets/games/fishing/dragon_seg.webp',
  tail: '/assets/games/fishing/dragon_tail.webp',
} as const;

interface FishAnimSheetSpec {
  src: string;
  frameW: number;
  frameH: number;
  sequence: number[];
  /** Multiplies the fish's integrated swimPhase to advance animation frames */
  phaseToFrame: number;
  /** Render width/height max dimension when scale === 1 */
  refMax: number;
  /** When set, locks to this clean straight frame and drives true 60fps continuous spine undulation */
  singleFrameIdx?: number;
  waveMode?: 'shark' | 'dragon';
  /** Secondary continuous 60fps kinematics layered on multi-frame sprite sheets */
  motionMode?: 'octopus' | 'crab';
}

export const FISH_ANIM_SHEETS: Partial<Record<FishSpeciesKey, FishAnimSheetSpec>> = {
  PURPLE_SHARK: {
    src: '/assets/games/fishing/shark_sheet.webp',
    frameW: 340,
    frameH: 210,
    sequence: [1],
    phaseToFrame: 1.0,
    refMax: 144,
    singleFrameIdx: 1,
    waveMode: 'shark',
  },
  BOMB_CRAB: {
    src: '/assets/games/fishing/crab_sheet.webp',
    frameW: 280,
    frameH: 280,
    sequence: [0, 1, 2, 3],
    phaseToFrame: 1.72,
    refMax: 102,
    motionMode: 'crab',
  },
  GOLDEN_OCTOPUS: {
    src: '/assets/games/fishing/octopus_sheet.webp',
    frameW: 340,
    frameH: 320,
    sequence: [0, 1, 2, 1, 3],
    phaseToFrame: 1.42,
    refMax: 118,
    motionMode: 'octopus',
  },
};

interface FishSpriteMeta {
  /** Target max rendered dimension (px) when scale === 1 */
  refMax: number;
  /** Clockwise rotation offset (rad) so the sprite's nose aligns with +X (angle = 0) */
  rotOffset: number;
  /** Keep sprite right-side-up and flip horizontally when swimming left */
  keepUpright: boolean;
  /** Contact shadow ellipse radii multiplier relative to rendered half-width/height */
  shadowScale: number;
}

const FISH_SPRITE_META: Record<FishSpeciesKey, FishSpriteMeta> = {
  ZEBRA_FISH: { refMax: 88, rotOffset: 0, keepUpright: false, shadowScale: 0.9 },
  EMERALD_FISH: { refMax: 92, rotOffset: 0, keepUpright: false, shadowScale: 0.9 },
  PUFFER_FISH: { refMax: 84, rotOffset: 0, keepUpright: false, shadowScale: 0.85 },
  MANTA_RAY: { refMax: 112, rotOffset: 0, keepUpright: false, shadowScale: 0.78 },
  PURPLE_SHARK: { refMax: 144, rotOffset: 0, keepUpright: false, shadowScale: 0.78 },
  BOMB_CRAB: { refMax: 102, rotOffset: 0, keepUpright: false, shadowScale: 0.84 },
  GOLDEN_OCTOPUS: { refMax: 118, rotOffset: 0, keepUpright: false, shadowScale: 0.76 },
  PIRATE_MONKEY_BOSS: { refMax: 158, rotOffset: 0, keepUpright: true, shadowScale: 0.9 },
  GOLDEN_DRAGON_BOSS: { refMax: 156, rotOffset: 0, keepUpright: false, shadowScale: 0.82 },
};

const _spriteCache = new Map<string, HTMLImageElement>();

function getLoadedImage(src: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = _spriteCache.get(src);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = src;
    _spriteCache.set(src, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function preloadFishingAssets(): void {
  if (typeof Image === 'undefined') return;
  getLoadedImage(FISHING_SEABED_PATH);
  getLoadedImage(CANNON_BASE_PATH);
  (Object.values(CANNON_SPRITE_PATHS) as string[]).forEach((p) => getLoadedImage(p));
  Object.values(CANNON_BTN_SKINS).forEach((s) => {
    getLoadedImage(s.round);
    getLoadedImage(s.plate);
  });
  (Object.values(FISH_SPRITE_PATHS) as string[]).forEach((p) => getLoadedImage(p));
  (Object.values(FISH_ANIM_SHEETS) as FishAnimSheetSpec[]).forEach((s) => getLoadedImage(s.src));
  (Object.values(DRAGON_PART_PATHS) as string[]).forEach((p) => getLoadedImage(p));
  (Object.values(PIRATE_MONKEY_ASSETS) as string[]).forEach((p) => getLoadedImage(p));
}

let cachedSeabedCanvas: HTMLCanvasElement | null = null;
let cachedSeabedW = 0;
let cachedSeabedH = 0;

function draw3DCoralBranch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  baseHex: string,
  midHex: string,
  tipHex: string,
  flip = 1
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * flip, scale);

  // Soft cast shadow on sand
  ctx.fillStyle = 'rgba(12, 34, 30, 0.25)';
  ctx.beginPath();
  ctx.ellipse(6, 5, 22, 8, 0.15, 0, Math.PI * 2);
  ctx.fill();

  const branches = [
    [0, 0, -4, -22, -16, -38, 7.5],
    [-4, -18, 4, -30, 8, -44, 6.2],
    [0, -10, 14, -22, 22, -34, 6.5],
    [10, -18, 12, -28, 16, -36, 5.2],
    [-6, -14, -18, -18, -24, -26, 5.5],
  ];

  // Outer shadow tube
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [x0, y0, cx, cy, x1, y1, lw] of branches) {
    ctx.strokeStyle = baseHex;
    ctx.lineWidth = lw + 2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();

    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, midHex);
    g.addColorStop(1, tipHex);
    ctx.strokeStyle = g;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();

    // 3D cylindrical specular highlight along left-top side
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = Math.max(1.4, lw * 0.28);
    ctx.beginPath();
    ctx.moveTo(x0 - 1.2, y0 - 1);
    ctx.quadraticCurveTo(cx - 1.2, cy - 1, x1 - 1.2, y1 - 1);
    ctx.stroke();
  }
  ctx.restore();
}

function draw3DStarfish(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  // Soft 3D sand shadow
  ctx.fillStyle = 'rgba(18, 38, 30, 0.34)';
  ctx.beginPath();
  ctx.ellipse(4, 5, r * 0.88, r * 0.68, 0.2, 0, Math.PI * 2);
  ctx.fill();

  const traceStar = (scale = 1) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = (i % 2 === 0 ? r : r * 0.42) * scale;
      const a = (i * Math.PI) / 5;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
  };

  // Base sculpted body
  const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 1, 0, 0, r);
  g.addColorStop(0, '#FEF3C7');
  g.addColorStop(0.45, '#EAB364');
  g.addColorStop(0.85, '#B46525');
  g.addColorStop(1, '#78350F');
  ctx.fillStyle = g;
  traceStar(1);
  ctx.fill();

  // Inner raised 3D ridge
  ctx.strokeStyle = 'rgba(255, 247, 220, 0.55)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
    ctx.stroke();
  }

  // Tiny sculpted bumps on arms
  ctx.fillStyle = 'rgba(254, 243, 199, 0.72)';
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    for (const d of [0.3, 0.54]) {
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * d, Math.sin(a) * r * d, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function draw3DRockTerrace(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  highlightHex: string,
  midHex: string,
  shadowHex: string
) {
  ctx.save();
  ctx.translate(x, y);

  // Deep ambient shadow on sand
  ctx.fillStyle = 'rgba(12, 34, 30, 0.34)';
  ctx.beginPath();
  ctx.ellipse(7, 10, rx * 1.04, ry * 1.02, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3D beveled cliff side (extruded downward)
  const sideG = ctx.createLinearGradient(0, -ry * 0.2, 0, ry);
  sideG.addColorStop(0, midHex);
  sideG.addColorStop(1, shadowHex);
  ctx.fillStyle = sideG;
  ctx.beginPath();
  ctx.ellipse(0, 4, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sunlit 3D top plateau
  const topG = ctx.createRadialGradient(-rx * 0.32, -ry * 0.35, 4, 0, -3, rx * 1.05);
  topG.addColorStop(0, highlightHex);
  topG.addColorStop(0.65, midHex);
  topG.addColorStop(1, shadowHex);
  ctx.fillStyle = topG;
  ctx.beginPath();
  ctx.ellipse(0, -2, rx * 0.94, ry * 0.86, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rim highlight
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, -2, rx * 0.93, ry * 0.85, 0, Math.PI * 0.9, Math.PI * 1.9);
  ctx.stroke();

  ctx.restore();
}

export function drawSunlitSandySeabed(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const targetW = Math.max(240, Math.round(w));
  const targetH = Math.max(220, Math.round(h));

  // Primary luxury 3D coral reef ocean seabed backdrop (aspect-fill cover crop)
  const bgImg = getLoadedImage(FISHING_SEABED_PATH);
  if (bgImg) {
    const imgRatio = bgImg.naturalWidth / bgImg.naturalHeight;
    const viewRatio = targetW / targetH;
    let dw = targetW;
    let dh = targetH;
    let dx = 0;
    let dy = 0;
    if (viewRatio > imgRatio) {
      dh = targetW / imgRatio;
      dy = (targetH - dh) * 0.5;
    } else {
      dw = targetH * imgRatio;
      dx = (targetW - dw) * 0.5;
    }
    ctx.drawImage(bgImg, dx, dy, dw, dh);

    // Subtle deep-ocean vignette so outer corals gain rich depth while bright center pops
    const vig = ctx.createRadialGradient(
      targetW * 0.5,
      targetH * 0.48,
      Math.min(targetW, targetH) * 0.28,
      targetW * 0.5,
      targetH * 0.5,
      Math.max(targetW, targetH) * 0.72
    );
    vig.addColorStop(0, 'rgba(6, 78, 99, 0.04)');
    vig.addColorStop(0.75, 'rgba(6, 56, 76, 0.14)');
    vig.addColorStop(1, 'rgba(3, 30, 46, 0.38)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, targetW, targetH);
    return;
  }

  if (!cachedSeabedCanvas || cachedSeabedW !== targetW || cachedSeabedH !== targetH) {
    if (!cachedSeabedCanvas) cachedSeabedCanvas = document.createElement('canvas');
    cachedSeabedCanvas.width = targetW;
    cachedSeabedCanvas.height = targetH;
    cachedSeabedW = targetW;
    cachedSeabedH = targetH;

    const sctx = cachedSeabedCanvas.getContext('2d');
    if (sctx) {
      // Base sunlit sandy ocean floor gradient
      const bg = sctx.createLinearGradient(0, 0, targetW * 0.78, targetH);
      bg.addColorStop(0, '#5A8577');
      bg.addColorStop(0.28, '#85A488');
      bg.addColorStop(0.56, '#A3B68F');
      bg.addColorStop(0.84, '#769780');
      bg.addColorStop(1, '#52796E');
      sctx.fillStyle = bg;
      sctx.fillRect(0, 0, targetW, targetH);

      // 3D Sculpted Sand Ripples with sunlit crest & trough shadow
      sctx.save();
      for (let i = 0; i < 15; i++) {
        const ry = (i + 0.5) * (targetH / 15);
        sctx.strokeStyle = 'rgba(18, 44, 38, 0.11)';
        sctx.lineWidth = 11;
        sctx.beginPath();
        sctx.moveTo(-20, ry + 4);
        sctx.bezierCurveTo(targetW * 0.34, ry - 15, targetW * 0.68, ry + 20, targetW + 20, ry);
        sctx.stroke();

        sctx.strokeStyle = 'rgba(254, 249, 195, 0.11)';
        sctx.lineWidth = 5;
        sctx.beginPath();
        sctx.moveTo(-20, ry);
        sctx.bezierCurveTo(targetW * 0.34, ry - 19, targetW * 0.68, ry + 16, targetW + 20, ry - 4);
        sctx.stroke();
      }
      sctx.restore();

      // Subtle seabed sand grain & caustic light spots
      sctx.save();
      for (let i = 0; i < 65; i++) {
        const sx = ((i * 73) % 100) * 0.01 * targetW;
        const sy = ((i * 47) % 100) * 0.01 * targetH;
        const sr = 2 + (i % 4) * 1.4;
        sctx.fillStyle = i % 2 === 0 ? 'rgba(254, 249, 195, 0.08)' : 'rgba(20, 48, 42, 0.08)';
        sctx.beginPath();
        sctx.ellipse(sx, sy, sr * 1.6, sr, 0.3, 0, Math.PI * 2);
        sctx.fill();
      }
      sctx.restore();

      // Warm diagonal sunbeams
      sctx.save();
      for (const bx of [0.06, 0.34, 0.62]) {
        const g = sctx.createLinearGradient(targetW * bx, 0, targetW * (bx + 0.36), targetH);
        g.addColorStop(0, 'rgba(254, 249, 195, 0.18)');
        g.addColorStop(0.55, 'rgba(254, 243, 199, 0.07)');
        g.addColorStop(1, 'rgba(254, 243, 199, 0)');
        sctx.fillStyle = g;
        sctx.beginPath();
        sctx.moveTo(targetW * bx, 0);
        sctx.lineTo(targetW * (bx + 0.18), 0);
        sctx.lineTo(targetW * (bx + 0.52), targetH);
        sctx.lineTo(targetW * (bx + 0.24), targetH);
        sctx.closePath();
        sctx.fill();
      }
      sctx.restore();

      // 3D Left Coral Reef Terraces & Corals
      draw3DRockTerrace(sctx, 18, targetH * 0.12, 66, 48, '#A5C9D7', '#749FB1', '#3E6578');
      draw3DRockTerrace(sctx, 6, targetH * 0.24, 52, 42, '#B0D2DF', '#7EA8B9', '#466E81');
      draw3DCoralBranch(sctx, 38, targetH * 0.38, 0.92, '#86198F', '#C026D3', '#F472B6', 1);
      draw3DCoralBranch(sctx, 54, targetH * 0.43, 0.82, '#9F1239', '#E11D48', '#FDA4AF', -1);
      draw3DCoralBranch(sctx, 16, targetH * 0.36, 0.88, '#14532D', '#16A34A', '#86EFAC', 1);
      draw3DRockTerrace(sctx, 14, targetH * 0.62, 44, 34, '#E2EAD8', '#B6C6AF', '#788E7B');
      draw3DStarfish(sctx, targetW * 0.26, targetH * 0.22, 16.5, 0.3);

      // 3D Right Stone Terraces & Corals
      draw3DRockTerrace(sctx, targetW - 14, targetH * 0.11, 56, 38, '#9FC3D1', '#6E98AB', '#3B6174');
      draw3DCoralBranch(sctx, targetW - 30, targetH * 0.17, 0.74, '#92400E', '#D97706', '#FDE047', -1);
      draw3DRockTerrace(sctx, targetW - 22, targetH * 0.84, 74, 54, '#A6CAD8', '#75A0B2', '#3D6578');
      draw3DRockTerrace(sctx, targetW - 8, targetH * 0.71, 52, 42, '#B2D4E1', '#81ABC0', '#456D80');
      draw3DCoralBranch(sctx, targetW * 0.71, targetH * 0.92, 0.84, '#991B1B', '#DC2626', '#FCA5A5', 1);
      draw3DCoralBranch(sctx, targetW * 0.76, targetH * 0.91, 0.68, '#14532D', '#16A34A', '#86EFAC', -1);

      // 3D Rounded Pebbles
      for (const [px, py, rx, ry] of [
        [targetW * 0.68, targetH * 0.76, 11, 6.5],
        [targetW * 0.73, targetH * 0.79, 8, 5],
        [targetW * 0.22, targetH * 0.86, 10, 5.5],
      ]) {
        sctx.fillStyle = 'rgba(14, 34, 30, 0.28)';
        sctx.beginPath();
        sctx.ellipse(px + 2, py + 3, rx, ry, 0.2, 0, Math.PI * 2);
        sctx.fill();

        const pg = sctx.createRadialGradient(px - rx * 0.3, py - ry * 0.3, 1, px, py, rx);
        pg.addColorStop(0, '#94A3B8');
        pg.addColorStop(1, '#334155');
        sctx.fillStyle = pg;
        sctx.beginPath();
        sctx.ellipse(px, py, rx, ry, 0.2, 0, Math.PI * 2);
        sctx.fill();
      }
    }
  }

  ctx.drawImage(cachedSeabedCanvas, 0, 0, targetW, targetH);
}

// ============================================================================
// REALISTIC 3D VOLUMETRIC FISH & BOSSES
// ============================================================================
function draw3DEye(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, irisHex: string) {
  ctx.save();
  // Eye socket recessed ring
  ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
  ctx.beginPath();
  ctx.arc(x, y, r * 1.24, 0, Math.PI * 2);
  ctx.fill();

  // 3D curved sclera sphere
  const sg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  sg.addColorStop(0, '#FFFFFF');
  sg.addColorStop(0.75, '#E2E8F0');
  sg.addColorStop(1, '#94A3B8');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Iris with 3D depth ring
  const ig = ctx.createRadialGradient(x + r * 0.14, y, r * 0.1, x + r * 0.14, y, r * 0.68);
  ig.addColorStop(0, irisHex);
  ig.addColorStop(1, '#0F172A');
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.arc(x + r * 0.14, y, r * 0.66, 0, Math.PI * 2);
  ctx.fill();

  // Deep Pupil
  ctx.fillStyle = '#030712';
  ctx.beginPath();
  ctx.arc(x + r * 0.2, y, r * 0.38, 0, Math.PI * 2);
  ctx.fill();

  // Dual Glossy Specular Catchlights
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(x - r * 0.2, y - r * 0.3, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.arc(x + r * 0.28, y + r * 0.25, r * 0.12, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function draw3DSwingingTail(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  angle: number,
  len: number,
  spread: number,
  darkHex: string,
  midHex: string,
  tipHex: string
) {
  ctx.save();
  ctx.translate(anchorX, anchorY);
  ctx.rotate(angle);

  const g = ctx.createLinearGradient(0, -spread * 0.6, -len, spread * 0.6);
  g.addColorStop(0, darkHex);
  g.addColorStop(0.55, midHex);
  g.addColorStop(1, tipHex);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -spread * 0.18);
  ctx.quadraticCurveTo(-len * 0.52, -spread * 0.96, -len, -spread);
  ctx.quadraticCurveTo(-len * 0.66, 0, -len, spread);
  ctx.quadraticCurveTo(-len * 0.52, spread * 0.96, 0, spread * 0.18);
  ctx.closePath();
  ctx.fill();

  // Translucent fin rays for realistic 3D depth
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  for (const rFrac of [-0.68, -0.34, 0, 0.34, 0.68]) {
    ctx.beginPath();
    ctx.moveTo(-2, rFrac * spread * 0.14);
    ctx.lineTo(-len * 0.88, rFrac * spread * 0.88);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();
}

function drawWetDorsalSpecular(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot = 0,
  alpha = 0.42
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  const sg = ctx.createLinearGradient(0, -ry, 0, ry);
  sg.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
  sg.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function draw3DPectoralFin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  flutter: number,
  len: number,
  width: number,
  baseHex: string,
  tipHex: string,
  side = 1
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(side * (0.28 + flutter));
  const fg = ctx.createLinearGradient(0, 0, -len, side * width);
  fg.addColorStop(0, baseHex);
  fg.addColorStop(1, tipHex);
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.quadraticCurveTo(-len * 0.45, side * width * 1.15, -len, side * width * 0.72);
  ctx.quadraticCurveTo(-len * 0.55, side * width * 0.15, -2, 0);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.restore();
}

let fishEffectScratchCanvas: HTMLCanvasElement | null = null;
let fishEffectScratchCtx: CanvasRenderingContext2D | null = null;

function getFishEffectScratchContext(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  if (!fishEffectScratchCanvas) {
    fishEffectScratchCanvas = document.createElement('canvas');
    fishEffectScratchCanvas.width = 560;
    fishEffectScratchCanvas.height = 420;
    fishEffectScratchCtx = fishEffectScratchCanvas.getContext('2d');
    if (fishEffectScratchCtx) {
      fishEffectScratchCtx.imageSmoothingEnabled = true;
      fishEffectScratchCtx.imageSmoothingQuality = 'high';
    }
  }
  if (!fishEffectScratchCtx) return null;
  return { canvas: fishEffectScratchCanvas, ctx: fishEffectScratchCtx };
}

function drawSpriteSizeFromDim(nw: number, nh: number, refMax: number): { dw: number; dh: number } {
  const s = refMax / Math.max(nw || 1, nh || 1);
  return { dw: nw * s, dh: nh * s };
}

/**
 * Slices a sprite into smooth overlapping strips to produce lifelike 60fps
 * traveling S-curve body undulation, wing flapping, tentacle rippling,
 * crab leg scuttling, and serpentine dragon slithering.
 */
function drawDeformedFishSprite(
  ctx: CanvasRenderingContext2D,
  src: CanvasImageSource,
  srcW: number,
  srcH: number,
  drawW: number,
  drawH: number,
  type: FishSpeciesKey,
  phase: number,
  turnBend: number,
  timeSec: number
) {
  const halfW = drawW * 0.5;
  const halfH = drawH * 0.5;
  const overlap = 0.85; // sub-pixel overlap prevents hairline seams at high DPR

  if (type === 'ZEBRA_FISH' || type === 'EMERALD_FISH') {
    // True carangiform traveling S-wave: steady nose (u=1), silky mid-body flex, crisp tail whip (u=0)
    const slices = 18;
    const maxAmp = drawH * 0.21;
    const waveFreq = 4.4;
    const bendStrength = Math.max(-1, Math.min(1, turnBend)) * drawH * 0.26;

    for (let i = 0; i < slices; i++) {
      const u0 = i / slices;
      const u1 = (i + 1) / slices;
      const uMid = (u0 + u1) * 0.5;
      const tailFactor = Math.pow(1 - uMid, 1.5); // head stays firm, tail whips smoothly
      const waveY =
        Math.sin(phase - (1 - uMid) * waveFreq) * maxAmp * tailFactor +
        bendStrength * tailFactor * tailFactor;
      const headCounter = -Math.sin(phase) * drawH * 0.028 * Math.pow(uMid, 2);
      const yScale = 1 + Math.cos(phase - (1 - uMid) * waveFreq) * 0.026 * tailFactor;
      const sh = drawH * yScale;

      const sx = u0 * srcW;
      const sw = (u1 - u0) * srcW;
      const dx = -halfW + u0 * drawW - overlap * 0.5;
      const dw = (u1 - u0) * drawW + overlap;
      ctx.drawImage(src, sx, 0, sw, srcH, dx, -sh * 0.5 + waveY + headCounter, dw, sh);
    }
    return;
  }

  if (type === 'PUFFER_FISH') {
    // Cute plump buoyant breathing dome (u > 0.44) + brisk fluttering tail (u < 0.44)
    const slices = 16;
    const puff = 1 + Math.sin(phase * 0.45) * 0.044;
    const maxAmp = drawH * 0.15;
    const bendStrength = Math.max(-1, Math.min(1, turnBend)) * drawH * 0.16;

    for (let i = 0; i < slices; i++) {
      const u0 = i / slices;
      const u1 = (i + 1) / slices;
      const uMid = (u0 + u1) * 0.5;
      const tailFlex = uMid < 0.46 ? Math.pow((0.46 - uMid) / 0.46, 1.32) : 0;
      const waveY =
        Math.sin(phase * 1.18 - (1 - uMid) * 5.0) * maxAmp * tailFlex +
        Math.sin(phase * 0.62) * drawH * 0.018 +
        bendStrength * tailFlex;
      const bodyPuff = uMid > 0.34 ? puff : 1;
      const sh = drawH * bodyPuff;
      const sx = u0 * srcW;
      const sw = (u1 - u0) * srcW;
      const dx = -halfW + u0 * drawW - overlap * 0.5;
      const dw = (u1 - u0) * drawW + overlap;
      ctx.drawImage(src, sx, 0, sw, srcH, dx, -sh * 0.5 + waveY, dw, sh);
    }
    return;
  }

  if (type === 'MANTA_RAY') {
    // Graceful horizontal-strip soaring wing flap synced with manta propulsion surge
    const slices = 22;
    const flapPhase = phase * 0.68;
    const turnTilt = Math.max(-0.5, Math.min(0.5, turnBend));

    for (let i = 0; i < slices; i++) {
      const v0 = i / slices;
      const v1 = (i + 1) / slices;
      const vMid = (v0 + v1) * 0.5;
      const distFromSpine = Math.abs(vMid - 0.5) * 2;
      const tipCurve = Math.pow(distFromSpine, 1.38);
      const wingBeat = Math.sin(flapPhase - distFromSpine * 2.15);
      const bankOffset = (vMid - 0.5) * turnTilt * drawW * 0.22 * tipCurve;
      const dxShift = -wingBeat * drawW * 0.062 * tipCurve + bankOffset;
      const yPull = -Math.sign(vMid - 0.5) * (0.5 + 0.5 * wingBeat) * drawH * 0.072 * tipCurve;
      const dw = drawW * (1 + wingBeat * 0.036 * tipCurve);

      const sy = v0 * srcH;
      const sh = (v1 - v0) * srcH;
      const dy = -halfH + v0 * drawH + yPull - overlap * 0.5;
      const dh = (v1 - v0) * drawH + overlap;
      ctx.drawImage(src, 0, sy, srcW, sh, -dw * 0.5 + dxShift, dy, dw, dh);
    }
    return;
  }

  if (type === 'PURPLE_SHARK') {
    // Solid razor-sharp curved hammerhead with smooth predatory yaw glide & turn bank (zero fin shearing)
    const yaw = Math.sin(phase * 0.68) * 0.11 + Math.max(-0.22, Math.min(0.22, turnBend * 0.14));
    const sx = 1 + Math.sin(phase * 0.68) * 0.025;
    const sy = 1 - Math.sin(phase * 0.68) * 0.028;
    ctx.save();
    ctx.rotate(yaw);
    ctx.scale(sx, sy);
    ctx.rotate(FISH_SPRITE_META.PURPLE_SHARK.rotOffset);
    ctx.drawImage(src, -halfW, -halfH, drawW, drawH);
    ctx.restore();
    return;
  }

  if (type === 'GOLDEN_OCTOPUS') {
    // Solid crisp crown & all 8 curled tentacles — authentic elastic jet-propulsion burst & buoyant sway
    const jet = Math.pow(0.5 + 0.5 * Math.sin(phase * 0.68), 1.6);
    const sx = 1 + jet * 0.085 - 0.025;
    const sy = 1 - jet * 0.068 + 0.02;
    const tilt = Math.sin(phase * 0.44) * 0.085 + Math.max(-0.18, Math.min(0.18, turnBend * 0.12));
    ctx.save();
    ctx.rotate(tilt);
    ctx.scale(sx, sy);
    ctx.drawImage(src, -halfW, -halfH, drawW, drawH);
    ctx.restore();
    return;
  }

  if (type === 'BOMB_CRAB') {
    // Solid rigid armored shell, claws & circular orb — snappy alternating crab scuttle tilt & stride hop
    const step = Math.sin(phase * 1.15);
    const tilt = step * 0.105;
    const lateralStep = step * 2.2;
    const breathe = 1 + Math.sin(phase * 0.58) * 0.028;
    ctx.save();
    ctx.translate(0, lateralStep);
    ctx.rotate(tilt);
    ctx.scale(breathe, 2 - breathe);
    ctx.drawImage(src, -halfW, -halfH, drawW, drawH);
    ctx.restore();
    return;
  }

  if (type === 'GOLDEN_DRAGON_BOSS') {
    // Solid razor-sharp coiled imperial dragon — regal breathing surge & gentle sway
    const breathe = Math.sin(phase * 0.48);
    const sx = 1 + breathe * 0.035;
    const sy = 1 - breathe * 0.025;
    const sway = Math.sin(phase * 0.36) * 0.065;
    ctx.save();
    ctx.rotate(sway);
    ctx.scale(sx, sy);
    ctx.drawImage(src, -halfW, -halfH, drawW, drawH);
    ctx.restore();
    return;
  }

  // PIRATE_MONKEY_BOSS — keep ornate solid gold medallion crisp, add sweeping gleam on top
  ctx.drawImage(src, -halfW, -halfH, drawW, drawH);

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, Math.min(halfW, halfH) * 0.9, 0, Math.PI * 2);
  ctx.clip();
  const sweepPos = ((timeSec * 0.52) % 2.4) - 1.2;
  const gleamX = sweepPos * drawW * 0.95;
  const gg = ctx.createLinearGradient(gleamX - 24, -halfH, gleamX + 24, halfH);
  gg.addColorStop(0, 'rgba(255, 251, 235, 0)');
  gg.addColorStop(0.5, 'rgba(255, 251, 235, 0.24)');
  gg.addColorStop(1, 'rgba(255, 251, 235, 0)');
  ctx.fillStyle = gg;
  ctx.fillRect(-halfW, -halfH, drawW, drawH);
  ctx.restore();
}

function drawCrabElectricOverlay(ctx: CanvasRenderingContext2D, r: number, timeSec: number) {
  ctx.save();
  const pulse = 0.55 + Math.sin(timeSec * 12) * 0.35;
  const halo = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 0.62);
  halo.addColorStop(0, `rgba(125, 211, 252, ${0.42 * pulse})`);
  halo.addColorStop(0.55, `rgba(56, 189, 248, ${0.22 * pulse})`);
  halo.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `rgba(186, 230, 253, ${0.85 * pulse})`;
  ctx.lineWidth = 1.6;
  for (let b = 0; b < 3; b++) {
    const baseA = timeSec * 5.2 + b * 2.09;
    ctx.beginPath();
    for (let s = 0; s <= 4; s++) {
      const rr = r * (0.14 + s * 0.085);
      const aa = baseA + Math.sin(timeSec * 22 + s * 2.3 + b) * 0.32;
      const px = Math.cos(aa) * rr;
      const py = Math.sin(aa) * rr;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawBossHalo(
  ctx: CanvasRenderingContext2D,
  radius: number,
  timeSec: number,
  isDragon: boolean
) {
  ctx.save();
  const pulse = 0.86 + Math.sin(timeSec * 3.8) * 0.14;
  const g = ctx.createRadialGradient(0, 0, radius * 0.18, 0, 0, radius * 1.18 * pulse);
  if (isDragon) {
    g.addColorStop(0, 'rgba(254, 240, 138, 0.56)');
    g.addColorStop(0.45, 'rgba(249, 115, 22, 0.28)');
    g.addColorStop(1, 'rgba(234, 88, 12, 0)');
  } else {
    g.addColorStop(0, 'rgba(254, 249, 195, 0.52)');
    g.addColorStop(0.5, 'rgba(245, 158, 11, 0.28)');
    g.addColorStop(1, 'rgba(217, 119, 6, 0)');
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.18 * pulse, 0, Math.PI * 2);
  ctx.fill();

  const dotCount = isDragon ? 10 : 8;
  ctx.rotate(timeSec * (isDragon ? 0.9 : 1.15));
  for (let i = 0; i < dotCount; i++) {
    const a = (i / dotCount) * Math.PI * 2;
    const rx = Math.cos(a) * radius * 0.98;
    const ry = Math.sin(a) * radius * 0.98;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 249, 195, 0.82)' : 'rgba(251, 191, 36, 0.72)';
    ctx.beginPath();
    ctx.arc(rx, ry, isDragon ? 3.2 : 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export interface DragonSpineSample {
  x: number;
  y: number;
  angle: number;
}

const DRAGON_SEG_COUNT = 26;
const DRAGON_SEG_BASE_SPACING = 6.2;

function smoothTrailNodes(raw: SpineNode[]): SpineNode[] {
  if (raw.length < 3) return raw;
  const out: SpineNode[] = [raw[0]];
  for (let i = 1; i < raw.length - 1; i++) {
    const prev = raw[i - 1];
    const curr = raw[i];
    const next = raw[i + 1];
    // Weighted smoothing keeps coils silky without shrinking arc length
    out.push({
      x: prev.x * 0.24 + curr.x * 0.52 + next.x * 0.24,
      y: prev.y * 0.24 + curr.y * 0.52 + next.y * 0.24,
    });
  }
  out.push(raw[raw.length - 1]);
  return out;
}

export function sampleDragonSpinePoints(
  headX: number,
  headY: number,
  headAngle: number,
  scale: number,
  trail?: SpineNode[],
  count = DRAGON_SEG_COUNT
): DragonSpineSample[] {
  const spacing = DRAGON_SEG_BASE_SPACING * scale;
  const raw: SpineNode[] = [{ x: headX, y: headY }];
  if (trail && trail.length > 0) {
    for (let i = 0; i < trail.length; i++) {
      const pt = trail[i];
      const prev = raw[raw.length - 1];
      if (Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 0.45) {
        raw.push(pt);
      }
    }
  }
  const src = smoothTrailNodes(smoothTrailNodes(raw));

  const pts: { x: number; y: number }[] = [];
  let segIdx = 0;
  let segDist = 0;
  let prevSampleX = headX;
  let prevSampleY = headY;
  let fallbackAngle = headAngle + Math.PI;

  for (let i = 1; i <= count; i++) {
    const targetDist = i * spacing;
    let placed = false;

    while (segIdx < src.length - 1) {
      const a = src[segIdx];
      const b = src[segIdx + 1];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (segDist + d >= targetDist && d > 0.001) {
        const t = (targetDist - segDist) / d;
        const px = a.x + (b.x - a.x) * t;
        const py = a.y + (b.y - a.y) * t;
        pts.push({ x: px, y: py });
        prevSampleX = px;
        prevSampleY = py;
        fallbackAngle = Math.atan2(py - a.y, px - a.x);
        placed = true;
        break;
      }
      segDist += d;
      segIdx += 1;
      if (d > 0.001) fallbackAngle = Math.atan2(b.y - a.y, b.x - a.x);
    }

    if (!placed) {
      const px = prevSampleX + Math.cos(fallbackAngle) * spacing;
      const py = prevSampleY + Math.sin(fallbackAngle) * spacing;
      pts.push({ x: px, y: py });
      prevSampleX = px;
      prevSampleY = py;
    }
  }

  // Central-difference tangent angles eliminate sharp kinks on tight serpentine turns
  const result: DragonSpineSample[] = new Array(pts.length);
  for (let i = 0; i < pts.length; i++) {
    const ahead = i === 0 ? { x: headX, y: headY } : pts[i - 1];
    const behind = i === pts.length - 1 ? pts[i] : pts[i + 1];
    const dx = ahead.x - behind.x;
    const dy = ahead.y - behind.y;
    const ang = Math.hypot(dx, dy) > 0.001 ? Math.atan2(dy, dx) : headAngle;
    result[i] = { x: pts[i].x, y: pts[i].y, angle: ang };
  }

  return result;
}

/**
 * Returns world-space hit circles along the dragon's head, undulating scaled body, and tail
 * so players can shoot any part of the dragon just like Ocean King.
 */
export function getDragonSpineWorldPoints(
  headX: number,
  headY: number,
  headAngle: number,
  scale: number,
  trail?: SpineNode[],
  cachedSegs?: DragonSpineSample[]
): { x: number; y: number; r: number }[] {
  const segs = cachedSegs ?? sampleDragonSpinePoints(headX, headY, headAngle, scale, trail, DRAGON_SEG_COUNT);
  const pts: { x: number; y: number; r: number }[] = [
    { x: headX, y: headY, r: 28 * scale },
  ];
  for (let i = 2; i < segs.length; i += 3) {
    const t = i / Math.max(1, segs.length - 1);
    const radius = (22 - t * 9) * scale;
    pts.push({ x: segs[i].x, y: segs[i].y, r: radius });
  }
  return pts;
}

function drawDragonClawPair(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  scale: number,
  phase: number,
  isFront: boolean,
  frozen: boolean
) {
  const reach = (isFront ? 24 : 21) * scale;
  const stroke = Math.sin(phase * 1.1 + (isFront ? 0 : Math.PI * 0.92)) * 0.34;
  const baseDark = frozen ? '#0369A1' : '#78350F';
  const baseMid = frozen ? '#38BDF8' : '#F59E0B';
  const baseTip = frozen ? '#E0F2FE' : '#FEF08A';
  const tuftColor = frozen ? '#0EA5E9' : '#991B1B';

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + side * (Math.PI * 0.56 - stroke));

    const elbowX = reach * 0.44;
    const elbowY = side * -5.8 * scale;
    const wristX = reach * 0.86;
    const wristY = side * 3.0 * scale;

    ctx.strokeStyle = 'rgba(28, 12, 4, 0.55)';
    ctx.lineWidth = (isFront ? 9.0 : 7.8) * scale;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(elbowX, elbowY, wristX, wristY);
    ctx.stroke();

    ctx.strokeStyle = baseDark;
    ctx.lineWidth = (isFront ? 7.4 : 6.4) * scale;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(elbowX, elbowY, wristX, wristY);
    ctx.stroke();

    ctx.strokeStyle = baseMid;
    ctx.lineWidth = (isFront ? 5.0 : 4.2) * scale;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(elbowX, elbowY - side * 0.6 * scale, wristX, wristY);
    ctx.stroke();

    ctx.strokeStyle = baseTip;
    ctx.lineWidth = 1.8 * scale;
    ctx.beginPath();
    ctx.moveTo(reach * 0.14, -side * 0.8 * scale);
    ctx.quadraticCurveTo(elbowX, elbowY - side * 1.4 * scale, wristX - 1 * scale, wristY - side * 0.8 * scale);
    ctx.stroke();

    const tuftWave = Math.sin(phase * 2.0 + side) * 2.4 * scale;
    ctx.strokeStyle = tuftColor;
    ctx.lineWidth = 2.6 * scale;
    ctx.beginPath();
    ctx.moveTo(elbowX, elbowY);
    ctx.quadraticCurveTo(reach * 0.22, elbowY - side * 5.8 * scale, reach * 0.08 + tuftWave * 0.3, elbowY - side * 10.5 * scale);
    ctx.stroke();

    ctx.strokeStyle = baseTip;
    ctx.lineWidth = 1.8 * scale;
    for (const spread of [-0.6, -0.18, 0.22, 0.62]) {
      const talonAng = spread + side * 0.22;
      const tipX = wristX + Math.cos(talonAng) * 6.6 * scale;
      const tipY = wristY + Math.sin(talonAng) * 6.6 * scale;
      const ctrlX = wristX + Math.cos(talonAng - 0.15 * side) * 3.6 * scale;
      const ctrlY = wristY + Math.sin(talonAng - 0.15 * side) * 3.6 * scale;
      ctx.beginPath();
      ctx.moveTo(wristX, wristY);
      ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawPirateMonkeyBoat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angleRad: number,
  scale: number,
  phase: number,
  hitFlash: number,
  frozen: boolean,
  timeSec: number
): boolean {
  const boatImg = getLoadedImage(PIRATE_MONKEY_ASSETS.boat);
  const monkeyImg = getLoadedImage(PIRATE_MONKEY_ASSETS.monkey);
  if (!boatImg || !monkeyImg) return false;

  const normAngle = Math.atan2(Math.sin(angleRad), Math.cos(angleRad));
  const facingLeft = Math.abs(normAngle) > Math.PI / 2;

  const boatW = 148 * scale;
  const boatH = boatW * (boatImg.naturalHeight / Math.max(1, boatImg.naturalWidth));
  const bobY = Math.sin(phase * 1.15) * 3.2;
  const pitch = Math.sin(phase * 0.92 + 0.5) * 0.048;

  ctx.save();
  ctx.translate(x, y + bobY);

  // 1. Soft underwater ambient boss halo + deep boat hull shadow
  drawBossHalo(ctx, boatW * 0.5, timeSec, false);

  ctx.save();
  ctx.translate(0, boatH * 0.34);
  ctx.fillStyle = 'rgba(4, 24, 34, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 0, boatW * 0.48, boatH * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (facingLeft) ctx.scale(-1, 1);

  // 2. Trailing white sea-foam V-wake behind the moving wooden skiff
  ctx.save();
  ctx.strokeStyle = frozen ? 'rgba(186, 230, 253, 0.45)' : 'rgba(224, 242, 254, 0.52)';
  ctx.lineCap = 'round';
  for (let wIdx = 0; wIdx < 2; wIdx++) {
    const waveShift = (timeSec * 22 + wIdx * 18) % 36;
    const alpha = Math.max(0, 1 - waveShift / 36) * 0.55;
    ctx.strokeStyle = `rgba(224, 242, 254, ${alpha})`;
    ctx.lineWidth = 2.2 * scale;
    ctx.beginPath();
    ctx.moveTo(boatW * 0.36, boatH * 0.14);
    ctx.quadraticCurveTo(
      -boatW * 0.1 - waveShift * 0.5,
      boatH * (0.28 + waveShift * 0.012),
      -boatW * 0.56 - waveShift,
      boatH * (0.42 + waveShift * 0.018)
    );
    ctx.stroke();
  }
  ctx.restore();

  // Gentle pitching boat transform
  ctx.save();
  ctx.rotate(pitch);

  // 3. Full wooden pirate boat hull (deck, dragon bow figurehead, coins, lantern, rudder)
  ctx.drawImage(boatImg, -boatW * 0.5, -boatH * 0.44, boatW, boatH);

  // 4. Soft grounded ambient occlusion shadow directly on the boat's center bench beneath the monkey
  ctx.save();
  ctx.fillStyle = 'rgba(28, 12, 4, 0.42)';
  ctx.beginPath();
  ctx.ellipse(-boatW * 0.06, boatH * 0.10, boatW * 0.17, boatH * 0.095, 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 5. Animated Pirate Captain Monkey seated securely INSIDE the wooden boat cockpit
  const monkeyH = boatH * 1.06;
  const monkeyW = monkeyH * (monkeyImg.naturalWidth / Math.max(1, monkeyImg.naturalHeight));
  const monkeyBreath = 1 + Math.sin(phase * 1.85) * 0.022;
  const monkeyRock = Math.sin(phase * 1.02) * 0.055;
  const monkeyPivotX = -boatW * 0.045;
  const monkeyPivotY = boatH * 0.15;

  const drawSeatedMonkey = () => {
    ctx.save();
    // Gentle pivot right at the monkey's seated waist so he stays locked onto the wooden bench
    ctx.translate(monkeyPivotX, monkeyPivotY);
    ctx.rotate(monkeyRock);
    ctx.scale(1, monkeyBreath);
    ctx.drawImage(monkeyImg, -monkeyW * 0.51, -monkeyH * 0.90, monkeyW, monkeyH);
    ctx.restore();
  };

  // Clip bottom edge gently inside the boat interior so nothing protrudes beneath the keel
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-boatW * 0.52, -boatH * 1.3);
  ctx.lineTo(boatW * 0.52, -boatH * 1.3);
  ctx.lineTo(boatW * 0.52, boatH * 0.24);
  ctx.quadraticCurveTo(boatW * 0.05, boatH * 0.36, -boatW * 0.44, boatH * 0.22);
  ctx.closePath();
  ctx.clip();
  drawSeatedMonkey();
  ctx.restore();

  // 6. Re-draw the REAL curved near-side wooden gunwale & riveted hull front right over the monkey's hips/legs
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-boatW * 0.50, boatH * 0.02);
  ctx.quadraticCurveTo(-boatW * 0.30, boatH * 0.06, -boatW * 0.16, boatH * 0.11);
  ctx.quadraticCurveTo(boatW * 0.02, boatH * 0.175, boatW * 0.22, boatH * 0.07);
  ctx.quadraticCurveTo(boatW * 0.38, -boatH * 0.03, boatW * 0.50, -boatH * 0.06);
  ctx.lineTo(boatW * 0.50, boatH * 0.58);
  ctx.lineTo(-boatW * 0.50, boatH * 0.58);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(boatImg, -boatW * 0.5, -boatH * 0.44, boatW, boatH);
  ctx.restore();

  // Subtle dark contact crevice along the inside edge of the near gunwale for natural depth
  ctx.save();
  ctx.strokeStyle = 'rgba(28, 12, 4, 0.36)';
  ctx.lineWidth = 2.6 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-boatW * 0.22, boatH * 0.095);
  ctx.quadraticCurveTo(boatW * 0.01, boatH * 0.165, boatW * 0.18, boatH * 0.095);
  ctx.stroke();
  ctx.restore();

  // 7. Flickering warm golden lantern halo at the bow bench softly illuminating boat & monkey front
  const lanternPulse = 0.74 + Math.sin(timeSec * 7.2) * 0.2;
  const lx = boatW * 0.205;
  const ly = -boatH * 0.14;
  const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 24 * scale);
  lg.addColorStop(0, `rgba(255, 251, 235, ${0.85 * lanternPulse})`);
  lg.addColorStop(0.42, `rgba(251, 191, 36, ${0.36 * lanternPulse})`);
  lg.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.arc(lx, ly, 24 * scale, 0, Math.PI * 2);
  ctx.fill();

  // 8. Fast zero-filter icy freeze tint & bright hit flash
  if (frozen) {
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.38;
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.ellipse(0, -boatH * 0.06, boatW * 0.48, boatH * 0.60, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (hitFlash > 0.05) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(0.55, hitFlash * 0.55);
    ctx.drawImage(boatImg, -boatW * 0.5, -boatH * 0.44, boatW, boatH);
    drawSeatedMonkey();
  }

  ctx.restore();
  ctx.restore();
  return true;
}

function drawArticulatedDragon(
  ctx: CanvasRenderingContext2D,
  headX: number,
  headY: number,
  headAngle: number,
  scale: number,
  phase: number,
  hitFlash: number,
  frozen: boolean,
  timeSec: number,
  trail?: SpineNode[],
  cachedSegs?: DragonSpineSample[]
): boolean {
  const headImg = getLoadedImage(DRAGON_PART_PATHS.head);
  const segImg = getLoadedImage(DRAGON_PART_PATHS.seg);
  const tailImg = getLoadedImage(DRAGON_PART_PATHS.tail);
  if (!headImg || !segImg || !tailImg) return false;

  const segs = cachedSegs ?? sampleDragonSpinePoints(headX, headY, headAngle, scale, trail, DRAGON_SEG_COUNT);
  const headW = 70 * scale;
  const headH = headW * (headImg.naturalHeight / Math.max(1, headImg.naturalWidth));

  // Crop strictly inside the clean flat middle golden-scale section of dragon_seg.webp
  // to eliminate rounded pinched ends and vertical scale crack seams completely
  const srcSegX = segImg.naturalWidth * 0.30;
  const srcSegW = segImg.naturalWidth * 0.40;
  const srcSegH = segImg.naturalHeight;

  const traceSpinePath = (ox: number, oy: number) => {
    ctx.beginPath();
    ctx.moveTo(headX + ox, headY + oy);
    for (let i = 0; i < segs.length; i++) {
      ctx.lineTo(segs[i].x + ox, segs[i].y + oy);
    }
  };

  // 1. Continuous Soft Multi-Layer Seabed Contact Shadow matching the exact dragon coils
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  traceSpinePath(8, 20);
  ctx.strokeStyle = 'rgba(4, 24, 34, 0.22)';
  ctx.lineWidth = 36 * scale;
  ctx.stroke();
  traceSpinePath(5, 14);
  ctx.strokeStyle = 'rgba(4, 24, 34, 0.16)';
  ctx.lineWidth = 22 * scale;
  ctx.stroke();
  ctx.restore();

  // 2. Imperial Spirit Aura & subtle water wake ripples along the flanks
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  traceSpinePath(0, 0);
  ctx.strokeStyle = frozen ? 'rgba(56, 189, 248, 0.18)' : 'rgba(251, 191, 36, 0.20)';
  ctx.lineWidth = 40 * scale;
  ctx.stroke();

  const auraPt = segs[Math.min(3, segs.length - 1)] || { x: headX, y: headY };
  const auraR = 52 * scale;
  const auraG = ctx.createRadialGradient(auraPt.x, auraPt.y, 4, auraPt.x, auraPt.y, auraR);
  auraG.addColorStop(0, frozen ? 'rgba(125, 211, 252, 0.36)' : 'rgba(254, 240, 138, 0.38)');
  auraG.addColorStop(0.5, frozen ? 'rgba(14, 165, 233, 0.14)' : 'rgba(249, 115, 22, 0.16)');
  auraG.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = auraG;
  ctx.beginPath();
  ctx.arc(auraPt.x, auraPt.y, auraR, 0, Math.PI * 2);
  ctx.fill();

  if (!frozen) {
    // Soft trailing golden spirit pearls drifting off the coils
    for (let i = 2; i < segs.length; i += 4) {
      const s = segs[i];
      const twinkle = 0.35 + 0.65 * Math.sin(timeSec * 4.8 + i * 1.1);
      const drift = Math.sin(timeSec * 2.4 + i * 1.8) * 14 * scale;
      const nx = Math.cos(s.angle + Math.PI * 0.5);
      const ny = Math.sin(s.angle + Math.PI * 0.5);
      ctx.fillStyle = i % 2 === 0
        ? `rgba(254, 249, 195, ${0.42 * twinkle})`
        : `rgba(251, 146, 60, ${0.38 * twinkle})`;
      ctx.beginPath();
      ctx.arc(s.x + nx * drift, s.y + ny * drift, (1.5 + twinkle * 1.4) * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  const drawDragonBodyPass = (passMode: 'base' | 'hit' | 'freeze') => {
    ctx.save();
    if (passMode === 'hit') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.65, hitFlash * 0.65);
    } else if (passMode === 'freeze') {
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.42;
    }

    // 3. Fiery Crimson & Gold Feathered Tail seamlessly matched to the final vertebra stalk
    const tailAnchor = segs[segs.length - 1];
    if (tailAnchor) {
      const tailW = 58 * scale;
      const tailH = tailW * (tailImg.naturalHeight / Math.max(1, tailImg.naturalWidth));
      const tailWhip = Math.sin(phase * 1.45 - 3.0) * 0.14;
      ctx.save();
      ctx.translate(tailAnchor.x, tailAnchor.y);
      ctx.rotate(tailAnchor.angle + tailWhip);
      if (passMode === 'freeze') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.beginPath();
        ctx.ellipse(-tailW * 0.48, 0, tailW * 0.46, tailH * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.drawImage(tailImg, -tailW * 0.90, -tailH * 0.5, tailW, tailH);
      }
      ctx.restore();
    }

    // 4. Sculpted 4-Talon Golden Rowing Claws underneath shoulders (#4) and hips (#17)
    if (passMode !== 'freeze') {
      if (segs[17]) drawDragonClawPair(ctx, segs[17].x, segs[17].y, segs[17].angle, scale, phase, false, frozen);
      if (segs[4]) drawDragonClawPair(ctx, segs[4].x, segs[4].y, segs[4].angle, scale, phase, true, frozen);
    }

    // 5. Continuous Golden-Bronze Under-Spine Core seals curves from edge to edge
    if (passMode === 'base') {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      traceSpinePath(0, 0);
      ctx.strokeStyle = frozen ? '#0284C7' : '#78350F';
      ctx.lineWidth = 22 * scale;
      ctx.stroke();
      ctx.strokeStyle = frozen ? '#38BDF8' : '#D97706';
      ctx.lineWidth = 17.5 * scale;
      ctx.stroke();
      ctx.restore();
    } else if (passMode === 'freeze') {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      traceSpinePath(0, 0);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
      ctx.lineWidth = 23 * scale;
      ctx.stroke();
      ctx.restore();
      ctx.restore();
      return;
    }

    // 6. Dense Seamless Cropped Golden Scale Slices drawn tail → neck (ZERO dark end-seams!)
    for (let i = segs.length - 1; i >= 0; i--) {
      const s = segs[i];
      const u = i / Math.max(1, segs.length - 1);
      // Natural muscular chest tapering gracefully into a slender tail stalk
      const taper = u < 0.22
        ? 0.96 + (u / 0.22) * 0.14
        : 1.10 - Math.pow((u - 0.22) / 0.78, 1.05) * 0.62;
      const rollTwist = 1 + Math.sin(phase * 1.1 - i * 0.34) * 0.032;
      const sliceLen = 14.5 * scale * Math.max(0.75, taper);
      const sliceWid = 26.5 * scale * taper * rollTwist;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.drawImage(
        segImg,
        srcSegX,
        0,
        srcSegW,
        srcSegH,
        -sliceLen * 0.5,
        -sliceWid * 0.5,
        sliceLen,
        sliceWid
      );

      // Subtle liquid-gold shimmer gliding down the dorsal ridge
      if (passMode === 'base' && !frozen) {
        const waveGlow = Math.max(0, Math.sin(timeSec * 3.6 - i * 0.32));
        if (waveGlow > 0.5) {
          ctx.fillStyle = `rgba(254, 249, 195, ${(waveGlow - 0.5) * 0.38})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, sliceLen * 0.45, sliceWid * 0.15, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 7. Continuous crimson-and-gold dorsal flame crest tying neck → tail into one living creature
    if (passMode === 'base') {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(segs[0].x, segs[0].y);
      for (let i = 1; i < segs.length; i++) {
        ctx.lineTo(segs[i].x, segs[i].y);
      }
      ctx.strokeStyle = frozen ? 'rgba(186, 230, 253, 0.5)' : 'rgba(153, 27, 27, 0.72)';
      ctx.lineWidth = 4.2 * scale;
      ctx.stroke();
      ctx.strokeStyle = frozen ? 'rgba(224, 242, 254, 0.6)' : 'rgba(254, 240, 138, 0.38)';
      ctx.lineWidth = 1.6 * scale;
      ctx.stroke();
      ctx.restore();
    }

    // 8. Majestic Overhead Dragon Head (using built-in ornate whiskers — no duplicate painted lines!)
    ctx.save();
    ctx.translate(headX, headY);
    const bobYaw = Math.sin(phase * 0.8) * 0.04;
    ctx.rotate(headAngle + bobYaw);
    ctx.drawImage(headImg, -headW * 0.62, -headH * 0.5, headW, headH);

    if (passMode === 'base') {
      const gleam = 0.5 + 0.5 * Math.sin(timeSec * 4.8);
      ctx.fillStyle = frozen
        ? `rgba(224, 242, 254, ${0.32 + gleam * 0.38})`
        : `rgba(255, 241, 242, ${0.26 + gleam * 0.42})`;
      ctx.beginPath();
      ctx.arc(-headW * 0.04, 0, 2.3 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();
  };

  drawDragonBodyPass('base');
  if (frozen) {
    drawDragonBodyPass('freeze');
  }
  if (hitFlash > 0.05) {
    drawDragonBodyPass('hit');
  }
  return true;
}

export function drawArticulatedFish(
  ctx: CanvasRenderingContext2D,
  type: FishSpeciesKey,
  x: number,
  y: number,
  angleRad: number,
  scale: number,
  phase: number,
  hitFlash: number,
  frozen: boolean,
  timeSec: number,
  turnBend = 0,
  spineTrail?: SpineNode[],
  cachedDragonSpine?: DragonSpineSample[]
) {
  if (type === 'GOLDEN_DRAGON_BOSS') {
    if (drawArticulatedDragon(ctx, x, y, angleRad, scale, phase, hitFlash, frozen, timeSec, spineTrail, cachedDragonSpine)) {
      return;
    }
  }
  if (type === 'PIRATE_MONKEY_BOSS') {
    if (drawPirateMonkeyBoat(ctx, x, y, angleRad, scale, phase, hitFlash, frozen, timeSec)) {
      return;
    }
  }

  const spriteImg = getLoadedImage(FISH_SPRITE_PATHS[type]);
  const meta = FISH_SPRITE_META[type];
  const normAngle = Math.atan2(Math.sin(angleRad), Math.cos(angleRad));
  const facingLeft = Math.abs(normAngle) > Math.PI / 2;

  ctx.save();
  ctx.translate(x, y);

  const animSpec = FISH_ANIM_SHEETS[type];
  const sheetImg = animSpec ? getLoadedImage(animSpec.src) : null;

  // PRIMARY: True 60fps Animated 3D Creatures (Continuous Spine Wave & Motion-Blended Multi-Frame Sheets)
  if (animSpec && sheetImg) {
    const { dw, dh } = drawSpriteSizeFromDim(animSpec.frameW, animSpec.frameH, animSpec.refMax);
    const drawW = dw * scale;
    const drawH = dh * scale;
    const halfW = drawW * 0.5;
    const halfH = drawH * 0.5;

    // 1. Grounded Multi-Layer Seabed Contact Shadow
    const shadowBob = Math.sin(phase * 0.45) * 2;
    ctx.save();
    ctx.translate(6 + shadowBob * 0.3, 16 + shadowBob);
    ctx.rotate(normAngle);
    const shRx = drawW * 0.42 * meta.shadowScale;
    const shRy = drawH * 0.3 * meta.shadowScale;
    ctx.fillStyle = 'rgba(4, 24, 34, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(12, shRx), Math.max(7, shRy), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(4, 24, 34, 0.14)';
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(9, shRx * 0.7), Math.max(5, shRy * 0.7), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Boss & Special Creature Ambient Auras behind sprite
    if (type === 'GOLDEN_DRAGON_BOSS') {
      drawBossHalo(ctx, drawW * 0.42, timeSec, true);
    } else if (type === 'GOLDEN_OCTOPUS') {
      const octG = ctx.createRadialGradient(0, 0, drawW * 0.08, 0, 0, drawW * 0.56);
      octG.addColorStop(0, 'rgba(253, 224, 71, 0.34)');
      octG.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = octG;
      ctx.beginPath();
      ctx.arc(0, 0, drawW * 0.56, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Strictly aligned top-down heading (flips cleanly vertically when swimming left)
    let localTurnBend = turnBend;
    ctx.rotate(normAngle);
    if (facingLeft) {
      ctx.scale(1, -1);
      localTurnBend = -turnBend;
    }

    const renderAnimContent = (tCtx: CanvasRenderingContext2D, w: number, h: number) => {
      const hw = w * 0.5;
      const hh = h * 0.5;
      const overlap = 0.75;

      if (animSpec.singleFrameIdx !== undefined && animSpec.waveMode) {
        // Silky TRUE 60fps continuous traveling S-wave spine deformation on clean straight top-down frames
        const sxBase = animSpec.singleFrameIdx * animSpec.frameW;
        const isDragon = animSpec.waveMode === 'dragon';
        const slices = isDragon ? 26 : 24;
        const stiffFromU = isDragon ? 0.72 : 0.66; // keeps hammerhead/pectorals rigid while tail drives fluidly
        const maxAmp = h * (isDragon ? 0.21 : 0.23);
        const waveFreq = isDragon ? 5.6 : 4.0;
        const waveSpeed = isDragon ? 0.78 : 0.94;
        const bendStrength = Math.max(-1, Math.min(1, localTurnBend)) * h * (isDragon ? 0.24 : 0.24);

        for (let i = 0; i < slices; i++) {
          const u0 = i / slices;
          const u1 = (i + 1) / slices;
          const uMid = (u0 + u1) * 0.5;
          const tailFactor = uMid < stiffFromU ? Math.pow((stiffFromU - uMid) / stiffFromU, isDragon ? 1.25 : 1.42) : 0;
          const waveY =
            Math.sin(phase * waveSpeed - (1 - uMid) * waveFreq) * maxAmp * tailFactor +
            bendStrength * tailFactor * tailFactor;
          const headCounter = -Math.sin(phase * waveSpeed) * h * (isDragon ? 0.02 : 0.024) * Math.pow(uMid, 2);
          const breatheY = 1 + Math.cos(phase * waveSpeed - (1 - uMid) * waveFreq) * (isDragon ? 0.026 : 0.028) * tailFactor;
          const shSlice = h * breatheY;

          const sx = sxBase + u0 * animSpec.frameW;
          const sw = (u1 - u0) * animSpec.frameW;
          const dx = -hw + u0 * w - overlap * 0.5;
          const dwSlice = (u1 - u0) * w + overlap;
          tCtx.drawImage(sheetImg, sx, 0, sw, animSpec.frameH, dx, -shSlice * 0.5 + waveY + headCounter, dwSlice, shSlice);
        }
        return;
      }

      // Multi-frame 3D sheet with high-cadence motion-blended transition + continuous 60fps secondary kinematics
      const seqLen = animSpec.sequence.length;
      const rawPos = Math.abs(phase * animSpec.phaseToFrame);
      const stepA = Math.floor(rawPos) % seqLen;
      const stepB = (stepA + 1) % seqLen;
      const frac = rawPos - Math.floor(rawPos);
      const blendT = Math.max(0, Math.min(1, (frac - 0.34) / 0.66));
      const blendEase = blendT * blendT * (3 - 2 * blendT);
      const sxA = animSpec.sequence[stepA] * animSpec.frameW;
      const sxB = animSpec.sequence[stepB] * animSpec.frameW;

      tCtx.save();
      if (animSpec.motionMode === 'octopus') {
        // Elastic 60fps jet propulsion stretch/squash synchronized to physical thrust curve + subtle turn sway
        const jet = Math.pow(Math.max(0, Math.sin(phase * 0.85)), 1.9);
        const sxStretch = 1 + jet * 0.095 - 0.028;
        const sySquash = 1 - jet * 0.072 + 0.022;
        const tilt = Math.sin(phase * 0.48) * 0.068 + Math.max(-0.14, Math.min(0.14, localTurnBend * 0.1));
        tCtx.rotate(tilt);
        tCtx.scale(sxStretch, sySquash);

        // Silky 60fps trailing wave on tentacle zone (u < 0.60), ruby crown stays 100% crisp
        const slices = 14;
        const drawOctLayer = (srcX: number, alpha: number) => {
          if (alpha <= 0.01) return;
          tCtx.save();
          tCtx.globalAlpha = alpha;
          for (let i = 0; i < slices; i++) {
            const u0 = i / slices;
            const u1 = (i + 1) / slices;
            const uMid = (u0 + u1) * 0.5;
            const tentFlex = uMid < 0.6 ? Math.pow((0.6 - uMid) / 0.6, 1.32) : 0;
            const rippleY = Math.sin(phase * 1.35 - (1 - uMid) * 4.4) * h * 0.052 * tentFlex;
            tCtx.drawImage(
              sheetImg,
              srcX + u0 * animSpec.frameW,
              0,
              (u1 - u0) * animSpec.frameW,
              animSpec.frameH,
              -hw + u0 * w - overlap * 0.5,
              -hh + rippleY,
              (u1 - u0) * w + overlap,
              h
            );
          }
          tCtx.restore();
        };
        drawOctLayer(sxA, 1);
        if (stepA !== stepB && blendEase > 0.03) {
          drawOctLayer(sxB, blendEase);
        }
      } else if (animSpec.motionMode === 'crab') {
        // Snappy 60fps alternating crab scuttle rock, lateral stride & slight forward-back bob
        const stride = Math.sin(phase * 1.55);
        const tilt = stride * 0.095 + Math.max(-0.12, Math.min(0.12, localTurnBend * 0.09));
        const lateralShift = stride * 2.4 * scale;
        const forwardBob = Math.abs(Math.cos(phase * 1.55)) * 1.5 * scale;
        const breathe = 1 + Math.sin(phase * 0.85) * 0.028;
        tCtx.translate(forwardBob, lateralShift);
        tCtx.rotate(tilt);
        tCtx.scale(breathe, 2 - breathe);
        tCtx.drawImage(sheetImg, sxA, 0, animSpec.frameW, animSpec.frameH, -hw, -hh, w, h);
        if (stepA !== stepB && blendEase > 0.03) {
          tCtx.globalAlpha = blendEase;
          tCtx.drawImage(sheetImg, sxB, 0, animSpec.frameW, animSpec.frameH, -hw, -hh, w, h);
        }
      } else {
        tCtx.drawImage(sheetImg, sxA, 0, animSpec.frameW, animSpec.frameH, -hw, -hh, w, h);
        if (stepA !== stepB && blendEase > 0.03) {
          tCtx.globalAlpha = blendEase;
          tCtx.drawImage(sheetImg, sxB, 0, animSpec.frameW, animSpec.frameH, -hw, -hh, w, h);
        }
      }
      tCtx.restore();
    };

    // 4. Pixel-Clean Hit Flash / Freeze Overlay on the EXACT current 60fps animated pose
    const needsTintOverlay = hitFlash > 0.05 || frozen;
    const scratch = needsTintOverlay ? getFishEffectScratchContext() : null;
    if (scratch) {
      const sw = scratch.canvas.width;
      const sh = scratch.canvas.height;
      const dctx = scratch.ctx;
      const zoom = Math.min(1.45, Math.max(1.0, Math.min((sw * 0.84) / Math.max(1, drawW), (sh * 0.84) / Math.max(1, drawH))));
      dctx.save();
      dctx.globalCompositeOperation = 'source-over';
      dctx.imageSmoothingEnabled = true;
      dctx.imageSmoothingQuality = 'high';
      dctx.clearRect(0, 0, sw, sh);
      dctx.translate(sw * 0.5, sh * 0.5);
      renderAnimContent(dctx, drawW * zoom, drawH * zoom);
      dctx.setTransform(1, 0, 0, 1, 0, 0);
      dctx.globalCompositeOperation = 'source-atop';
      if (hitFlash > 0.05) {
        dctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.72, hitFlash * 0.72)})`;
      } else {
        dctx.fillStyle = 'rgba(56, 189, 248, 0.36)';
      }
      dctx.fillRect(0, 0, sw, sh);
      dctx.restore();
      const inv = 1 / zoom;
      ctx.drawImage(scratch.canvas, -sw * 0.5 * inv, -sh * 0.5 * inv, sw * inv, sh * inv);
    } else {
      renderAnimContent(ctx, drawW, drawH);
    }

    // 5. Live Electric Thunder Arcs crackling on the Bomb Crab's centered cyan orb
    if (type === 'BOMB_CRAB') {
      drawCrabElectricOverlay(ctx, Math.min(halfW * 2, halfH * 2) * 0.85, timeSec);
    }

    ctx.restore();
    return;
  }

  if (spriteImg) {
    const srcW = spriteImg.naturalWidth;
    const srcH = spriteImg.naturalHeight;
    const { dw, dh } = drawSpriteSizeFromDim(srcW, srcH, meta.refMax);
    const drawW = dw * scale;
    const drawH = dh * scale;

    // 1. Realistic Soft Multi-Layer Seabed Contact Shadow (Manta wings pulse shadow width)
    const shadowBob = Math.sin(phase * 0.4) * 2.5;
    const mantaShadowPulse = type === 'MANTA_RAY' ? 1 - Math.abs(Math.sin(phase * 0.68)) * 0.18 : 1;
    ctx.save();
    ctx.translate(6 + shadowBob * 0.4, 17 + shadowBob);
    if (!meta.keepUpright) ctx.rotate(normAngle);
    const shRx = drawW * 0.44 * meta.shadowScale;
    const shRy = (meta.keepUpright ? drawH * 0.28 : drawH * 0.34) * meta.shadowScale * mantaShadowPulse;
    ctx.fillStyle = 'rgba(4, 24, 34, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(12, shRx), Math.max(7, shRy), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(4, 24, 34, 0.14)';
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(9, shRx * 0.7), Math.max(5, shRy * 0.7), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Boss & Special Creature Ambient Auras behind sprite
    if (type === 'PIRATE_MONKEY_BOSS' || type === 'GOLDEN_DRAGON_BOSS') {
      drawBossHalo(ctx, Math.max(drawW, drawH) * 0.56, timeSec, type === 'GOLDEN_DRAGON_BOSS');
    } else if (type === 'GOLDEN_OCTOPUS') {
      const octG = ctx.createRadialGradient(0, 0, drawW * 0.1, 0, 0, drawW * 0.62);
      octG.addColorStop(0, 'rgba(253, 224, 71, 0.36)');
      octG.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = octG;
      ctx.beginPath();
      ctx.arc(0, 0, drawW * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Natural Orientation
    let localTurnBend = turnBend;
    if (meta.keepUpright) {
      const pitch = facingLeft
        ? Math.max(-0.12, Math.min(0.12, Math.sin(normAngle) * -0.12))
        : Math.max(-0.12, Math.min(0.12, Math.sin(normAngle) * 0.12));
      const gentleRoll = Math.sin(phase * 0.34) * 0.05;
      const swayScale = 1 + Math.sin(phase * 0.42) * 0.02;
      ctx.rotate(pitch + gentleRoll);
      ctx.scale(swayScale, swayScale);
      if (facingLeft) {
        ctx.scale(-1, 1);
        localTurnBend = -turnBend;
      }
    } else {
      ctx.rotate(normAngle);
      if (facingLeft) {
        ctx.scale(1, -1);
        localTurnBend = -turnBend;
      }
      ctx.rotate(meta.rotOffset);
    }

    // 4. Pixel-Clean Hit Flash / Freeze Overlay using source-atop offscreen scratch buffer
    const needsTintOverlay = hitFlash > 0.05 || frozen;
    const scratch = needsTintOverlay ? getFishEffectScratchContext() : null;
    if (scratch) {
      const sw = scratch.canvas.width;
      const sh = scratch.canvas.height;
      const dctx = scratch.ctx;
      const zoom = Math.min(1.85, Math.max(1.0, Math.min((sw * 0.84) / Math.max(1, drawW), (sh * 0.84) / Math.max(1, drawH))));
      dctx.save();
      dctx.globalCompositeOperation = 'source-over';
      dctx.imageSmoothingEnabled = true;
      dctx.imageSmoothingQuality = 'high';
      dctx.clearRect(0, 0, sw, sh);
      dctx.translate(sw * 0.5, sh * 0.5);
      drawDeformedFishSprite(
        dctx,
        spriteImg,
        srcW,
        srcH,
        drawW * zoom,
        drawH * zoom,
        type,
        phase,
        localTurnBend,
        timeSec
      );
      dctx.setTransform(1, 0, 0, 1, 0, 0);
      dctx.globalCompositeOperation = 'source-atop';
      if (hitFlash > 0.05) {
        dctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.72, hitFlash * 0.72)})`;
      } else {
        dctx.fillStyle = 'rgba(56, 189, 248, 0.36)';
      }
      dctx.fillRect(0, 0, sw, sh);
      dctx.restore();
      const inv = 1 / zoom;
      ctx.drawImage(scratch.canvas, -sw * 0.5 * inv, -sh * 0.5 * inv, sw * inv, sh * inv);
    } else {
      drawDeformedFishSprite(ctx, spriteImg, srcW, srcH, drawW, drawH, type, phase, localTurnBend, timeSec);
    }

    // 5. Live Electric Thunder Arcs dancing over the Bomb Crab's orb!
    if (type === 'BOMB_CRAB') {
      drawCrabElectricOverlay(ctx, Math.min(drawW, drawH), timeSec);
    }

    ctx.restore();
    return;
  }

  // Fallback to procedural shapes only during the brief initial decode frame
  ctx.save();
  ctx.translate(6, 17);
  ctx.rotate(angleRad);
  ctx.scale(scale, scale);
  const shR = type.includes('BOSS') || type === 'GOLDEN_OCTOPUS' ? 40 : 26;
  ctx.fillStyle = 'rgba(12, 28, 22, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 0, shR * 1.12, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.rotate(normAngle);
  if (facingLeft) {
    ctx.scale(1, -1);
  }
  ctx.scale(scale, scale);

  const tailWag = Math.sin(phase) * 0.44;
  const finFlutter = Math.sin(phase * 1.15) * 0.3;
  const bodyFlex = Math.sin(phase * 0.5) * 0.04;

  const needsTintOverlay = hitFlash > 0.05 || frozen;
  const scratch = needsTintOverlay ? getFishEffectScratchContext() : null;
  const drawCtx = scratch ? scratch.ctx : ctx;

  if (scratch && drawCtx) {
    drawCtx.save();
    drawCtx.globalCompositeOperation = 'source-over';
    drawCtx.clearRect(0, 0, scratch.canvas.width, scratch.canvas.height);
    drawCtx.translate(240, 180);
    drawCtx.scale(2, 2);
  }

  if (drawCtx) {
    draw3DFishBody(drawCtx, type, phase, tailWag, finFlutter, bodyFlex, timeSec);
  }

  if (scratch && drawCtx) {
    if (hitFlash > 0.05) {
      drawCtx.globalCompositeOperation = 'source-atop';
      drawCtx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.75, hitFlash * 0.75)})`;
      drawCtx.fillRect(-120, -90, 240, 180);
    } else if (frozen) {
      drawCtx.globalCompositeOperation = 'source-atop';
      drawCtx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      drawCtx.fillRect(-120, -90, 240, 180);
    }
    drawCtx.restore();
    ctx.drawImage(scratch.canvas, -120, -90, 240, 180);
  }

  ctx.restore();
}

function draw3DFishBody(
  ctx: CanvasRenderingContext2D,
  type: FishSpeciesKey,
  phase: number,
  tailWag: number,
  finFlutter: number,
  bodyFlex: number,
  timeSec: number
) {
  if (type === 'ZEBRA_FISH') {
    // 3D Sculpted Dorsal Crest + Striated Tail
    draw3DSwingingTail(ctx, -18, 0, tailWag, 16, 13.5, '#1E293B', '#64748B', '#E2E8F0');

    // Dorsal ridge
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(6, -11);
    ctx.quadraticCurveTo(-5, -20, -14, -14);
    ctx.lineTo(-10, -8);
    ctx.closePath();
    ctx.fill();

    // 3D Volumetric Body Sphere
    const g = ctx.createRadialGradient(5, -5, 2, 0, 0, 23);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.55, '#E2E8F0');
    g.addColorStop(0.88, '#94A3B8');
    g.addColorStop(1, '#475569');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 13.5, bodyFlex, 0, Math.PI * 2);
    ctx.fill();

    // Curved 3D Wrapping Zebra Stripes
    ctx.save();
    ctx.clip();
    for (const bx of [-14, -7, 0, 7]) {
      const sg = ctx.createLinearGradient(bx, -14, bx, 14);
      sg.addColorStop(0, '#0F172A');
      sg.addColorStop(0.5, '#334155');
      sg.addColorStop(1, '#090D16');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(bx, 0, 2.4, 15, 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
    // Wet 3D dorsal sheen
    drawWetDorsalSpecular(ctx, 2, -6.5, 14, 4, -0.05, 0.55);
    ctx.restore();

    ctx.strokeStyle = 'rgba(30, 41, 59, 0.72)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 13.5, bodyFlex, 0, Math.PI * 2);
    ctx.stroke();

    draw3DPectoralFin(ctx, 2, 5, finFlutter, 10, 6.5, '#CBD5E1', '#64748B', 1);
    draw3DEye(ctx, 13.5, -3.5, 4.1, '#F59E0B');
  } else if (type === 'EMERALD_FISH') {
    draw3DSwingingTail(ctx, -18, 0, tailWag, 18, 13.5, '#047857', '#10B981', '#D1FAE5');

    // Dorsal crest
    ctx.fillStyle = '#059669';
    ctx.beginPath();
    ctx.moveTo(5, -10);
    ctx.quadraticCurveTo(-5, -20, -15, -12);
    ctx.lineTo(-9, -6);
    ctx.closePath();
    ctx.fill();

    // 3D Iridescent Emerald Body
    const g = ctx.createRadialGradient(4, -5, 2, 0, 0, 23);
    g.addColorStop(0, '#D1FAE5');
    g.addColorStop(0.42, '#34D399');
    g.addColorStop(0.8, '#059669');
    g.addColorStop(1, '#064E3B');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(22.5, 0);
    ctx.quadraticCurveTo(6, -14.5, -19.5, -4);
    ctx.lineTo(-19.5, 4);
    ctx.quadraticCurveTo(6, 14.5, 22.5, 0);
    ctx.closePath();
    ctx.fill();

    // Subtle iridescent scale shimmer & dorsal specular highlight
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(236, 253, 245, 0.25)';
    ctx.lineWidth = 1;
    for (let sx = -10; sx <= 8; sx += 5) {
      for (let sy = -6; sy <= 6; sy += 6) {
        ctx.beginPath();
        ctx.arc(sx, sy, 4, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.stroke();
      }
    }
    drawWetDorsalSpecular(ctx, 3, -6, 13, 3.6, -0.05, 0.5);
    ctx.restore();

    ctx.strokeStyle = 'rgba(167, 243, 208, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    draw3DPectoralFin(ctx, 2, 4.5, finFlutter, 11, 6.5, '#6EE7B7', '#059669', 1);
    draw3DEye(ctx, 13, -3, 4.1, '#38BDF8');
  } else if (type === 'PUFFER_FISH') {
    const breath = 1 + Math.sin(phase * 0.8) * 0.05;
    ctx.save();
    ctx.scale(breath, breath);
    draw3DSwingingTail(ctx, -19, 0, tailWag, 15.5, 13.5, '#B45309', '#F59E0B', '#FEF08A');

    // 3D Volumetric Spherical Body
    const g = ctx.createRadialGradient(5, 4, 2, 0, 0, 22);
    g.addColorStop(0, '#FEF9C3');
    g.addColorStop(0.5, '#FACC15');
    g.addColorStop(0.88, '#D97706');
    g.addColorStop(1, '#92400E');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, 21.5, 17.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cobalt-blue sculpted upper dome
    ctx.save();
    ctx.clip();
    const bg = ctx.createRadialGradient(2, -10, 2, -1, -6, 22);
    bg.addColorStop(0, '#60A5FA');
    bg.addColorStop(0.5, '#2563EB');
    bg.addColorStop(1, '#1E3A8A');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(-1, -7, 23, 12.5, -0.1, 0, Math.PI * 2);
    ctx.fill();

    drawWetDorsalSpecular(ctx, 2, -10, 12, 4, -0.1, 0.52);
    ctx.restore();

    ctx.strokeStyle = 'rgba(30, 58, 138, 0.72)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 21.5, 17.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Cute 3D pursed mouth
    ctx.fillStyle = '#EA580C';
    ctx.beginPath();
    ctx.ellipse(21, 1.5, 2.4, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    draw3DPectoralFin(ctx, 0, 5.5, finFlutter, 11, 7, '#FEF08A', '#D97706', 1);
    draw3DEye(ctx, 12, -4.5, 4.9, '#60A5FA');
    ctx.restore();
  } else if (type === 'MANTA_RAY') {
    const flap = Math.sin(phase * 0.85) * 13;

    // 3D Whip Tail
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.quadraticCurveTo(-38, Math.sin(phase) * 9, -56, Math.cos(phase * 0.8) * 10);
    ctx.stroke();
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Volumetric Golden-Amber Wing Shading
    const g = ctx.createRadialGradient(4, -6, 4, 0, 0, 48);
    g.addColorStop(0, '#FEF9C3');
    g.addColorStop(0.38, '#FBBF24');
    g.addColorStop(0.78, '#D97706');
    g.addColorStop(1, '#78350F');
    ctx.fillStyle = g;

    ctx.beginPath();
    ctx.moveTo(28, 0);
    ctx.quadraticCurveTo(18, -14, 6, -15);
    ctx.quadraticCurveTo(-2, -48 + flap, -17, -42 + flap * 0.75);
    ctx.quadraticCurveTo(-18, -18, -26, 0);
    ctx.quadraticCurveTo(-18, 18, -17, 42 - flap * 0.75);
    ctx.quadraticCurveTo(-2, 48 - flap, 6, 15);
    ctx.quadraticCurveTo(18, 14, 28, 0);
    ctx.closePath();
    ctx.fill();

    // Muscular Central 3D Spine Ridge & Wing Fold Shading
    ctx.save();
    ctx.clip();
    const spineG = ctx.createLinearGradient(0, -10, 0, 10);
    spineG.addColorStop(0, 'rgba(180, 83, 9, 0.35)');
    spineG.addColorStop(0.5, 'rgba(255, 251, 235, 0.45)');
    spineG.addColorStop(1, 'rgba(120, 53, 15, 0.42)');
    ctx.fillStyle = spineG;
    ctx.beginPath();
    ctx.ellipse(2, 0, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Glossy 3D Wing Spots
    for (const [sx, sy, sr] of [
      [-4, -14 + flap * 0.25, 3.2],
      [-9, -23 + flap * 0.42, 2.6],
      [-4, 14 - flap * 0.25, 3.2],
      [-9, 23 - flap * 0.42, 2.6],
      [4, 0, 3.4],
    ]) {
      const sg = ctx.createRadialGradient(sx - 0.8, sy - 0.8, 0.3, sx, sy, sr);
      sg.addColorStop(0, '#FFFFFF');
      sg.addColorStop(1, '#FDE68A');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    draw3DEye(ctx, 18, -6.5, 3.6, '#F59E0B');
    draw3DEye(ctx, 18, 6.5, 3.6, '#F59E0B');
  } else if (type === 'PURPLE_SHARK') {
    draw3DSwingingTail(ctx, -34, 0, tailWag * 0.9, 25, 21, '#6B21A8', '#A855F7', '#FDE047');

    // 3D Sculpted Dorsal Fin
    const dfG = ctx.createLinearGradient(-4, -10, -20, -30);
    dfG.addColorStop(0, '#7E22CE');
    dfG.addColorStop(0.6, '#A855F7');
    dfG.addColorStop(1, '#FDE047');
    ctx.fillStyle = dfG;
    ctx.beginPath();
    ctx.moveTo(-4, -13);
    ctx.quadraticCurveTo(-12, -33, -21, -29);
    ctx.quadraticCurveTo(-16, -16, -19, -10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#F3E8FF';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Yellow-Tipped 3D Pectoral Fins
    for (const side of [-1, 1]) {
      draw3DPectoralFin(ctx, 4, side * 10, finFlutter * 0.55, 19, 14, '#7E22CE', '#FDE047', side);
    }

    // 3D Sculpted Cylindrical Violet-Purple Body with Warm Gold Belly
    const g = ctx.createLinearGradient(0, -17, 0, 17);
    g.addColorStop(0, '#581C87');
    g.addColorStop(0.28, '#9333EA');
    g.addColorStop(0.55, '#C084FC');
    g.addColorStop(0.8, '#FEF08A');
    g.addColorStop(1, '#CA8A04');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.quadraticCurveTo(16, -17.5, -35, -5.5);
    ctx.lineTo(-35, 5.5);
    ctx.quadraticCurveTo(16, 17.5, 32, 0);
    ctx.closePath();
    ctx.fill();

    // 3D Wet Sheen & Gill Slits
    ctx.save();
    ctx.clip();
    drawWetDorsalSpecular(ctx, 2, -8, 22, 4, -0.08, 0.42);
    ctx.strokeStyle = 'rgba(59, 7, 100, 0.55)';
    ctx.lineWidth = 1.5;
    for (const gx of [12, 15.5, 19]) {
      ctx.beginPath();
      ctx.arc(gx, -7, 4.5, 0.2, Math.PI * 0.7);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = '#E9D5FF';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.quadraticCurveTo(16, -17.5, -35, -5.5);
    ctx.lineTo(-35, 5.5);
    ctx.quadraticCurveTo(16, 17.5, 32, 0);
    ctx.closePath();
    ctx.stroke();

    // 3D Sculpted Hammerhead Cephalofoil
    const hg = ctx.createLinearGradient(24, -22, 37, 22);
    hg.addColorStop(0, '#6B21A8');
    hg.addColorStop(0.5, '#D8B4FE');
    hg.addColorStop(1, '#6B21A8');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.roundRect(24, -21, 12.5, 42, 6);
    ctx.fill();
    ctx.strokeStyle = '#F3E8FF';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    draw3DEye(ctx, 31, -17, 3.8, '#FACC15');
    draw3DEye(ctx, 31, 17, 3.8, '#FACC15');
  } else if (type === 'BOMB_CRAB') {
    const scuttle = Math.sin(phase * 1.4) * 0.25;
    for (const side of [-1, 1]) {
      for (let l = 0; l < 3; l++) {
        const lx = -10 + l * 9;
        const wiggle = (l % 2 === 0 ? scuttle : -scuttle) * 6;
        ctx.strokeStyle = '#9A3412';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(lx, side * 14);
        ctx.lineTo(lx - 4 + wiggle, side * 26);
        ctx.lineTo(lx - 8 + wiggle, side * 33);
        ctx.stroke();

        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
    }
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(18, side * 15);
      ctx.rotate(side * (0.2 + Math.sin(phase) * 0.22));
      const clG = ctx.createRadialGradient(5, -2, 1, 7, 0, 11);
      clG.addColorStop(0, '#FDA4AF');
      clG.addColorStop(0.6, '#E11D48');
      clG.addColorStop(1, '#881337');
      ctx.fillStyle = clG;
      ctx.beginPath();
      ctx.ellipse(7, 0, 10.5, 6.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // 3D Armored Crab Carapace
    const cg = ctx.createRadialGradient(4, -6, 3, 0, 0, 24);
    cg.addColorStop(0, '#FDA4AF');
    cg.addColorStop(0.55, '#E11D48');
    cg.addColorStop(1, '#881337');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(0, 0, 21, 23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Glowing 3D Energy Core
    const pulseR = 9 + Math.sin(timeSec * 8) * 1.8;
    const og = ctx.createRadialGradient(-2, -2, 1, 0, 0, pulseR + 4);
    og.addColorStop(0, '#FFFFFF');
    og.addColorStop(0.45, '#FDE047');
    og.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(0, 0, pulseR + 4, 0, Math.PI * 2);
    ctx.fill();

    draw3DEye(ctx, 16, -7, 3.8, '#FDE047');
    draw3DEye(ctx, 16, 7, 3.8, '#FDE047');
  } else if (type === 'GOLDEN_OCTOPUS') {
    // 8 3D Volumetric Tentacles with Suction Cups
    for (let t = 0; t < 8; t++) {
      const baseAngle = ((t - 3.5) / 4) * 1.15;
      const sway = Math.sin(phase * 0.9 + t * 0.8) * 10;
      const cp1x = -24;
      const cp1y = baseAngle * 22 + sway;
      const cp2x = -38;
      const cp2y = baseAngle * 34 - sway * 0.8;
      const ex = -48;
      const ey = baseAngle * 36 + sway * 0.5;

      // Shadow outline
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 7.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, baseAngle * 10);
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, ex, ey);
      ctx.stroke();

      // Golden 3D tube
      ctx.strokeStyle = t % 2 === 0 ? '#FBBF24' : '#F59E0B';
      ctx.lineWidth = 5;
      ctx.stroke();

      // Specular highlight along tentacle
      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // 3D Bulbous Sculpted Mantle Head
    const hg = ctx.createRadialGradient(11, -6, 3, 6, 0, 26);
    hg.addColorStop(0, '#FFFBEB');
    hg.addColorStop(0.35, '#FDE047');
    hg.addColorStop(0.75, '#F59E0B');
    hg.addColorStop(1, '#92400E');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(6, 0, 22.5, 19.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Wet specular highlight
    drawWetDorsalSpecular(ctx, 8, -9, 10, 4.5, -0.2, 0.55);

    // 3D Royal Crown Jewel Crest
    const jg = ctx.createRadialGradient(9, -1, 1, 10, 0, 5);
    jg.addColorStop(0, '#ECFEFF');
    jg.addColorStop(0.5, '#06B6D4');
    jg.addColorStop(1, '#164E63');
    ctx.fillStyle = jg;
    ctx.beginPath();
    ctx.arc(10, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FEF9C3';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    draw3DEye(ctx, 19, -7.5, 4.9, '#F59E0B');
    draw3DEye(ctx, 19, 7.5, 4.9, '#F59E0B');
  } else if (type === 'PIRATE_MONKEY_BOSS') {
    // 3D Minted Spinning Coin Ring with Electric Sparks
    ctx.save();
    ctx.rotate(timeSec * 1.6);

    const rg = ctx.createLinearGradient(-34, -34, 34, 34);
    rg.addColorStop(0, '#FDE047');
    rg.addColorStop(0.35, '#EC4899');
    rg.addColorStop(0.7, '#22D3EE');
    rg.addColorStop(1, '#FACC15');
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = rg;
    ctx.lineWidth = 4.6;
    ctx.stroke();

    // 4 Beveled 3D Gold Coins on Ring
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const cx = Math.cos(a) * 32;
      const cy = Math.sin(a) * 32;
      const cg = ctx.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, 6.5);
      cg.addColorStop(0, '#FFFBEB');
      cg.addColorStop(0.5, '#FACC15');
      cg.addColorStop(1, '#B45309');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Electric Sparks
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.8;
    for (let s = 0; s < 4; s++) {
      const sa = timeSec * 4.5 + s * 1.57;
      const sx = Math.cos(sa) * 36;
      const sy = Math.sin(sa) * 36;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(sa + 0.5) * 9, sy + Math.sin(sa + 0.5) * 9);
      ctx.stroke();
    }
    ctx.restore();

    // 3D Monkey Tail
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 5.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, 4);
    ctx.bezierCurveTo(-28, 18, -32, -8, -22, -16);
    ctx.stroke();
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // 3D Purple Pirate Vest Body
    const vg = ctx.createRadialGradient(2, 0, 2, -2, 4, 16);
    vg.addColorStop(0, '#C084FC');
    vg.addColorStop(0.6, '#7E22CE');
    vg.addColorStop(1, '#3B0764');
    ctx.fillStyle = vg;
    ctx.beginPath();
    ctx.ellipse(-2, 4, 15.5, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Monkey Ears & Head with 3D Fur Shading
    ctx.fillStyle = '#92400E';
    ctx.beginPath();
    ctx.arc(6, -11, 5.4, 0, Math.PI * 2);
    ctx.arc(6, 11, 5.4, 0, Math.PI * 2);
    ctx.fill();

    const hg = ctx.createRadialGradient(10, -4, 2, 8, 0, 13);
    hg.addColorStop(0, '#B45309');
    hg.addColorStop(0.6, '#78350F');
    hg.addColorStop(1, '#451A03');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(8, 0, 13, 0, Math.PI * 2);
    ctx.fill();

    // 3D Tan Muzzle
    const fg = ctx.createRadialGradient(14, -2, 2, 12, 0, 11);
    fg.addColorStop(0, '#FFFBEB');
    fg.addColorStop(0.65, '#FDE68A');
    fg.addColorStop(1, '#D97706');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(12, 0, 9.5, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Red 3D Pirate Bandana
    const bg = ctx.createLinearGradient(-4, -10, 12, 10);
    bg.addColorStop(0, '#F87171');
    bg.addColorStop(0.5, '#DC2626');
    bg.addColorStop(1, '#7F1D1D');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(5, 0, 13, Math.PI * 0.55, Math.PI * 1.45);
    ctx.closePath();
    ctx.fill();

    // Eye Patch + 3D Golden Eye
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(13, -4.5, 3.8, 0, Math.PI * 2);
    ctx.fill();
    draw3DEye(ctx, 13, 4.5, 3.9, '#F59E0B');
  } else {
    // GOLDEN_DRAGON_BOSS — 3D Articulated Serpentine Imperial Dragon
    for (let s = 9; s >= 1; s--) {
      const sx = 12 - s * 10;
      const sy = Math.sin(phase * 0.9 - s * 0.65) * (3 + s * 1.4);
      const r = Math.max(5.5, 20 - s * 1.5);

      const dg = ctx.createRadialGradient(sx + r * 0.25, sy - r * 0.35, 2, sx, sy, r);
      dg.addColorStop(0, '#FFFBEB');
      dg.addColorStop(0.42, '#FACC15');
      dg.addColorStop(0.82, '#D97706');
      dg.addColorStop(1, '#78350F');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Ruby Dorsal Spine Fin
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.moveTo(sx + r * 0.35, sy - r * 0.8);
      ctx.lineTo(sx - r * 0.45, sy - r * 1.65);
      ctx.lineTo(sx - r * 0.55, sy - r * 0.65);
      ctx.closePath();
      ctx.fill();
    }

    // Flowing Golden Whiskers
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(34, -8);
    ctx.quadraticCurveTo(46, -20 + Math.sin(phase) * 5, 56, -14);
    ctx.moveTo(34, 8);
    ctx.quadraticCurveTo(46, 20 - Math.sin(phase) * 5, 56, 14);
    ctx.stroke();

    // 3D Sculpted Dragon Head
    const hg = ctx.createRadialGradient(24, -5, 3, 20, 0, 22);
    hg.addColorStop(0, '#FFFBEB');
    hg.addColorStop(0.45, '#FDE047');
    hg.addColorStop(0.85, '#D97706');
    hg.addColorStop(1, '#78350F');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(20, 0, 21.5, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Crimson Horns
    ctx.fillStyle = '#E11D48';
    ctx.beginPath();
    ctx.moveTo(12, -12);
    ctx.lineTo(-5, -28);
    ctx.lineTo(6, -10);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(12, 12);
    ctx.lineTo(-5, 28);
    ctx.lineTo(6, 10);
    ctx.closePath();
    ctx.fill();

    draw3DEye(ctx, 25.5, -7, 5.4, '#EF4444');
    draw3DEye(ctx, 25.5, 7, 5.4, '#EF4444');
  }
}

// ============================================================================
// 3D STUDIO-RENDERED ARMORED CANNON TURRET & NAUTICAL PEDESTAL
// ============================================================================
export function drawArcadeCannon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  aimRad: number,
  tier: CannonTierPalette,
  recoilPx: number,
  muzzleFlashAlpha: number,
  timeSec: number
) {
  const baseImg = getLoadedImage(CANNON_BASE_PATH);
  const turretImg = getLoadedImage(CANNON_SPRITE_PATHS[tier.wingStyle]);
  const meta = CANNON_SPRITE_META[tier.wingStyle];
  const tierScale =
    tier.cost >= 4000000
      ? 1.12
      : tier.cost >= 2000000
        ? 1.08
        : tier.cost >= 1000000
          ? 1.06
          : tier.cost >= 100000
            ? 1.04
            : tier.cost >= 50000
              ? 1.02
              : 1.0;

  ctx.save();
  ctx.translate(cx, cy);

  // 1. Grounded contact shadow under pedestal
  ctx.fillStyle = 'rgba(2, 16, 26, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 48 * tierScale, 36 * tierScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Pulsing energy aura tuned to active cannon tier
  const auraPulse = 0.88 + Math.sin(timeSec * 3.8) * 0.12;
  const auraR = 54 * tierScale * auraPulse;
  const aura = ctx.createRadialGradient(0, 0, 18, 0, 0, auraR);
  aura.addColorStop(0, `${tier.glowHex}66`);
  aura.addColorStop(0.55, `${tier.glowHex}28`);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, auraR, 0, Math.PI * 2);
  ctx.fill();

  // 3. Ornate 3D Nautical Pedestal Base Ring
  if (baseImg) {
    const baseSize = (tier.wingStyle === 'imperial' ? 92 : 82) * tierScale;
    ctx.drawImage(baseImg, -baseSize * 0.5, -baseSize * 0.5, baseSize, baseSize);

    // Subtle tier accent glow ring seated right inside the brass compass track
    ctx.save();
    ctx.strokeStyle = `${tier.glowHex}88`;
    ctx.lineWidth = tier.cost >= 2000000 ? 2.6 : 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, baseSize * 0.365, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.strokeStyle = tier.glowHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 4. Rotating 3D Armored Turret Assembly
  ctx.rotate(aimRad + Math.PI / 2);

  if (turretImg) {
    const drawH = meta.refHeight * tierScale;
    const drawW = drawH * (turretImg.naturalWidth / Math.max(1, turretImg.naturalHeight));
    const pivotOffsetX = drawW * meta.pivotX;
    const pivotOffsetY = drawH * meta.pivotY;

    // Slight dynamic turret drop-shadow offset down-right
    ctx.save();
    ctx.translate(0, recoilPx);

    // Soft turret recoil shadow cast onto the brass pedestal
    ctx.fillStyle = 'rgba(2, 12, 20, 0.36)';
    ctx.beginPath();
    ctx.ellipse(2, 4, drawW * 0.38, drawH * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    // Main 3D studio-rendered cannon turret sprite
    ctx.drawImage(turretImg, -pivotOffsetX, -pivotOffsetY, drawW, drawH);

    // Subtle living core energy pulse matching the exact crystal gem center
    const corePulse = 0.72 + Math.sin(timeSec * 5.2) * 0.28;
    const coreR = (tier.wingStyle === 'imperial' ? 14 : 11) * tierScale;
    const coreG = ctx.createRadialGradient(0, 0, 1, 0, 0, coreR);
    coreG.addColorStop(0, `rgba(255, 255, 255, ${0.42 * corePulse})`);
    coreG.addColorStop(0.45, `${tier.glowHex}55`);
    coreG.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = coreG;
    ctx.beginPath();
    ctx.arc(0, 0, coreR, 0, Math.PI * 2);
    ctx.fill();

    // Multi-Barrel 3D Muzzle Flashes aligned precisely to every barrel tip!
    if (muzzleFlashAlpha > 0.02) {
      const muzzleY = -pivotOffsetY + drawH * 0.015;
      const flashScale = tier.wingStyle === 'imperial' ? 22 : tier.wingStyle === 'emerald' ? 18 : 16;

      // Subtle expanding muzzle shock ring
      ctx.strokeStyle = `rgba(255, 251, 235, ${muzzleFlashAlpha * 0.65})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, muzzleY - 4, drawW * 0.36, 9, 0, 0, Math.PI * 2);
      ctx.stroke();

      for (const oxFrac of meta.muzzleOffsetsX) {
        const mx = oxFrac * drawW;
        const fg = ctx.createRadialGradient(mx, muzzleY - 6, 1.5, mx, muzzleY - 6, flashScale);
        fg.addColorStop(0, `rgba(255, 255, 255, ${muzzleFlashAlpha})`);
        fg.addColorStop(0.38, `rgba(253, 224, 71, ${muzzleFlashAlpha * 0.9})`);
        fg.addColorStop(0.75, `${tier.glowHex}88`);
        fg.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(mx, muzzleY - 6, flashScale, 0, Math.PI * 2);
        ctx.fill();

        // Crisp 4-point starburst streak at each barrel muzzle
        ctx.fillStyle = `rgba(255, 255, 255, ${muzzleFlashAlpha * 0.95})`;
        ctx.beginPath();
        ctx.moveTo(mx, muzzleY - 22);
        ctx.lineTo(mx + 4.5, muzzleY - 6);
        ctx.lineTo(mx, muzzleY + 3);
        ctx.lineTo(mx - 4.5, muzzleY - 6);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.restore();
    ctx.restore();
    return;
  }

  // Fallback procedural turret only during initial frame decode
  ctx.save();
  ctx.translate(0, recoilPx);
  const offsets =
    tier.barrelCount === 2
      ? [-8.5, 8.5]
      : tier.barrelCount === 3
        ? [-12.5, 0, 12.5]
        : [-15.5, -5.5, 5.5, 15.5];
  offsets.forEach((ox) => {
    ctx.fillStyle = tier.metalLight;
    ctx.beginPath();
    ctx.roundRect(ox - 4.5, -40, 9, 40, 3);
    ctx.fill();
  });
  ctx.restore();

  const domeG = ctx.createRadialGradient(-5, -6, 2, 0, 0, 21);
  domeG.addColorStop(0, '#FFFFFF');
  domeG.addColorStop(0.48, tier.metalLight);
  domeG.addColorStop(1, tier.metalDark);
  ctx.fillStyle = domeG;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawEnergyBullet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  vx: number,
  vy: number,
  glowHex: string,
  power: number
) {
  const angle = Math.atan2(vy, vx);
  const scale = power >= 10000 ? 1.24 : power >= 1000 ? 1.12 : 1.0;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 14);
  halo.addColorStop(0, '#FFFFFF');
  halo.addColorStop(0.42, glowHex);
  halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.quadraticCurveTo(2, -5, -8.5, -2.8);
  ctx.lineTo(-5.5, 0);
  ctx.lineTo(-8.5, 2.8);
  ctx.quadraticCurveTo(2, 5, 11, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = glowHex;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}

export function drawAimLaser(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  glowHex: string,
  timeSec: number
) {
  ctx.save();
  ctx.strokeStyle = `${glowHex}80`;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 7]);
  ctx.lineDashOffset = -timeSec * 38;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

export function drawLaserBeam(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.45)';
  ctx.lineWidth = 24 * alpha + 6;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.strokeStyle = '#22C55E';
  ctx.lineWidth = 11 * alpha + 3;
  ctx.stroke();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4.5 * alpha + 1.5;
  ctx.stroke();
  ctx.restore();
}

export function drawGrappleHook(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  hx: number,
  hy: number,
  angle: number
) {
  ctx.save();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.translate(hx, hy);
  ctx.rotate(angle);
  ctx.strokeStyle = '#84CC16';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, 10, -Math.PI * 0.75, Math.PI * 0.75);
  ctx.stroke();

  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(-4, -7);
  ctx.lineTo(0, 0);
  ctx.lineTo(-4, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawWovenNet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  colorHex: string,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);

  const ng = ctx.createRadialGradient(0, 0, radius * 0.15, 0, 0, radius);
  ng.addColorStop(0, 'rgba(255, 255, 255, 0.04)');
  ng.addColorStop(0.7, 'rgba(255, 255, 255, 0.16)');
  ng.addColorStop(1, `${colorHex}44`);

  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = ng;
  ctx.fill();
  ctx.save();
  ctx.clip();

  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 1.8;
  const step = Math.max(8, radius * 0.27);
  for (let i = -radius * 2; i <= radius * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, -radius);
    ctx.lineTo(i + radius * 1.4, radius);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, radius);
    ctx.lineTo(i + radius * 1.4, -radius);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.96, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#FEF08A';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * radius, Math.sin(a) * radius, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawSpinningCoin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  spinPhase: number
) {
  const sx = Math.max(0.24, Math.abs(Math.cos(spinPhase)));
  ctx.save();
  ctx.translate(x, y);

  // Subtle soft golden glow aura
  const halo = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.45);
  halo.addColorStop(0, 'rgba(254, 240, 138, 0.48)');
  halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(sx, 1);

  const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 1, 0, 0, r);
  g.addColorStop(0, '#FFFBEB');
  g.addColorStop(0.38, '#FDE047');
  g.addColorStop(0.82, '#F59E0B');
  g.addColorStop(1, '#92400E');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FEF9C3';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  if (sx > 0.42) {
    ctx.strokeStyle = 'rgba(146, 64, 14, 0.52)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#78350F';
    ctx.font = `900 ${Math.round(r * 1.05)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('L', 0, 0.8);
  }
  ctx.restore();
}

export function drawLockReticle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, timeSec: number) {
  const pulse = 1 + Math.sin(timeSec * 6.5) * 0.07;
  const pr = r * pulse;
  ctx.save();
  ctx.translate(x, y);

  // Subtle ambient lock halo
  ctx.strokeStyle = 'rgba(163, 230, 53, 0.25)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, pr * 0.92, 0, Math.PI * 2);
  ctx.stroke();

  // Outer rotating segmented arcade ring
  ctx.save();
  ctx.rotate(timeSec * 2.1);
  ctx.strokeStyle = '#BEF264';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const start = i * (Math.PI / 2) + 0.26;
    const end = (i + 1) * (Math.PI / 2) - 0.26;
    ctx.beginPath();
    ctx.arc(0, 0, pr, start, end);
    ctx.stroke();
  }
  ctx.restore();

  // Counter-rotating inner golden sight ring
  ctx.save();
  ctx.rotate(-timeSec * 1.4);
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, pr * 0.64, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Crisp crosshair ticks & pulsing bullseye core
  ctx.strokeStyle = '#84CC16';
  ctx.lineWidth = 2.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -pr * 1.24);
  ctx.lineTo(0, -pr * 0.72);
  ctx.moveTo(0, pr * 0.72);
  ctx.lineTo(0, pr * 1.24);
  ctx.moveTo(-pr * 1.24, 0);
  ctx.lineTo(-pr * 0.72, 0);
  ctx.moveTo(pr * 0.72, 0);
  ctx.lineTo(pr * 1.24, 0);
  ctx.stroke();

  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
