import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Sparkles } from 'lucide-react';
import bearFeastBg from '../assets/images/bear_feast_bright_1795043646908.jpg';
import fruit77StageBg from '../assets/images/fruit77_stage_clean_1795043660307.jpg';
import exactAquariumBg from '../assets/images/exact_aquarium_seabed_1788377912589.jpg';
import slotsStageBg from '../assets/images/slots_carnival_stage_1797274696536.jpg';
import skyThroneCover from '../assets/images/sky_throne_cover_1798505154064.jpg';
import slotsSpinCover from '../assets/images/slots_spin_cover_1798505155741.jpg';
import fruitGridCover from '../assets/images/fruit_grid_cover_1798505154954.jpg';
import bearFeastCover from '../assets/images/bear_feast_cover_1798505156150.jpg';
import fruit77Cover from '../assets/images/fruit77_cover_1798505155544.jpg';
import fishingCover from '../assets/images/fishing_game_cover_1798505156866.jpg';
import { FOOD_IMAGE_MAP } from './GameArtwork.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

export type SupportedGameId = 'sky_throne' | 'slots_spin' | 'fruit_grid' | 'bear_feast' | 'fruit77' | 'fishing' | string;

interface GameThemeConfig {
  title: string;
  subtitle: string;
  cardBg: string;
  borderClass: string;
  glowColor: string;
  barGradient: string;
  badgeBg: string;
  badgeText: string;
  accentIcon: React.ReactNode;
}

function preloadImageUrl(src: string): Promise<void> {
  return new Promise((resolve) => {
    if (!src) {
      resolve();
      return;
    }
    const img = new Image();
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {}).finally(resolve);
      } else {
        resolve();
      }
    };
    img.onerror = () => resolve();
    img.src = src;
  });
}

function getGameTheme(gameId: string, fallbackName?: string, fallbackImage?: string): GameThemeConfig {
  switch (gameId) {
    case 'sky_throne':
      return {
        title: 'عرش السماء',
        subtitle: 'بوابة الشمس والمضاعفات الأسطورية 6×5',
        cardBg: 'bg-gradient-to-b from-[#4C1D95] via-[#2B0C4B] to-[#120422]',
        borderClass: 'border-[#FDE047]/75',
        glowColor: 'rgba(250, 204, 21, 0.45)',
        barGradient: 'from-[#FEF08A] via-[#F59E0B] to-[#4ADE80]',
        badgeBg: 'bg-[#1D0849]/90 border-[#FDE047]/70',
        badgeText: 'text-[#FDE047]',
        accentIcon: (
          <div className="relative w-20 h-20 rounded-[24px] bg-[#160442] border-2 border-[#FDE047]/85 shadow-[0_10px_28px_rgba(250,204,21,0.45)] overflow-hidden">
            <img src={skyThroneCover} alt="عرش السماء" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          </div>
        ),
      };

    case 'slots_spin':
      return {
        title: 'سبين SLOTS',
        subtitle: 'Bonus Pile Up! — بكرات الحظ الملكية 3D',
        cardBg: 'bg-gradient-to-b from-[#3B0CA3] via-[#24056D] to-[#0D0336]',
        borderClass: 'border-[#FACC15]/70',
        glowColor: 'rgba(250, 204, 21, 0.42)',
        barGradient: 'from-[#FEF08A] via-[#FACC15] to-[#EC4899]',
        badgeBg: 'bg-[#17054C]/90 border-[#FDE047]/65',
        badgeText: 'text-[#FDE047]',
        accentIcon: (
          <div className="relative w-20 h-20 rounded-[24px] bg-[#160442] border-2 border-[#FDE047]/80 shadow-[0_10px_28px_rgba(250,204,21,0.4)] overflow-hidden">
            <img src={slotsSpinCover} alt="سبين SLOTS" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          </div>
        ),
      };

    case 'fruit_grid':
      return {
        title: 'Fruit',
        subtitle: 'عجلة الفواكه والمضاعفات الملكية',
        cardBg: 'bg-gradient-to-b from-[#4C12A8] via-[#2B0C68] to-[#16053A]',
        borderClass: 'border-[#FACC15]/55',
        glowColor: 'rgba(250, 204, 21, 0.35)',
        barGradient: 'from-[#FEF08A] via-[#FACC15] to-[#EA580C]',
        badgeBg: 'bg-[#1D0849]/90 border-[#FDE047]/60',
        badgeText: 'text-[#FACC15]',
        accentIcon: (
          <div className="relative w-20 h-20 rounded-[24px] bg-[#140534] border-2 border-[#FDE047]/70 shadow-[0_10px_28px_rgba(250,204,21,0.35)] overflow-hidden">
            <img src={fruitGridCover} alt="Fruit" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          </div>
        ),
      };

    case 'bear_feast':
      return {
        title: 'وليمة الدب',
        subtitle: 'عجلة المأكولات والمضاعفات الملكية',
        cardBg: 'bg-gradient-to-b from-[#5B0F2D] via-[#35071B] to-[#17020B]',
        borderClass: 'border-amber-400/55',
        glowColor: 'rgba(245, 158, 11, 0.35)',
        barGradient: 'from-[#FEF08A] via-[#F59E0B] to-[#DC2626]',
        badgeBg: 'bg-[#2B0616]/90 border-amber-400/60',
        badgeText: 'text-amber-300',
        accentIcon: (
          <div className="relative w-20 h-20 rounded-[24px] bg-[#240512] border-2 border-amber-300/70 shadow-[0_10px_28px_rgba(245,158,11,0.35)] overflow-hidden">
            <img src={bearFeastCover} alt="وليمة الدب" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          </div>
        ),
      };

    case 'fruit77':
      return {
        title: 'عجلة Fruit 77',
        subtitle: 'عجلة الحظ الذهبية والجوائز الكبرى',
        cardBg: 'bg-gradient-to-b from-[#4A0A77] via-[#2A0549] to-[#120224]',
        borderClass: 'border-amber-300/60',
        glowColor: 'rgba(236, 72, 153, 0.35)',
        barGradient: 'from-[#FEF08A] via-[#F43F5E] to-[#F59E0B]',
        badgeBg: 'bg-[#22043C]/90 border-amber-300/60',
        badgeText: 'text-amber-300',
        accentIcon: (
          <div className="relative w-20 h-20 rounded-[24px] bg-[#1C0331] border-2 border-amber-300/75 shadow-[0_10px_28px_rgba(236,72,153,0.35)] overflow-hidden">
            <img src={fruit77Cover} alt="عجلة Fruit 77" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          </div>
        ),
      };

    case 'fishing':
      return {
        title: 'صيد الأسماك',
        subtitle: 'عالم الأعماق وصيد الكنوز الذهبية',
        cardBg: 'bg-gradient-to-b from-[#063A63] via-[#04233E] to-[#021020]',
        borderClass: 'border-cyan-400/55',
        glowColor: 'rgba(34, 211, 238, 0.35)',
        barGradient: 'from-[#A5F3FC] via-[#22D3EE] to-[#0284C7]',
        badgeBg: 'bg-[#021B31]/90 border-cyan-400/55',
        badgeText: 'text-cyan-300',
        accentIcon: (
          <div className="relative w-20 h-20 rounded-[24px] bg-[#021324] border-2 border-cyan-300/70 shadow-[0_10px_28px_rgba(34,211,238,0.35)] overflow-hidden">
            <img src={fishingCover} alt="صيد الأسماك" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          </div>
        ),
      };

    default: {
      return {
        title: fallbackName || 'جاري فتح اللعبة',
        subtitle: 'تجهيز تجربة اللعب الممتعة',
        cardBg: 'bg-gradient-to-b from-[#1F1638] via-[#130D24] to-[#090612]',
        borderClass: 'border-amber-400/50',
        glowColor: 'rgba(250, 204, 21, 0.3)',
        barGradient: 'from-[#FEF08A] via-[#FACC15] to-[#D97706]',
        badgeBg: 'bg-black/60 border-amber-400/50',
        badgeText: 'text-amber-300',
        accentIcon: (
          <div className="relative w-20 h-20 rounded-[24px] bg-black/50 border-2 border-amber-400/60 shadow-xl flex items-center justify-center overflow-hidden">
            {fallbackImage ? (
              <img src={fallbackImage} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            ) : (
              <Sparkles className="w-10 h-10 text-amber-300" />
            )}
          </div>
        ),
      };
    }
  }
}

async function preloadResourcesForGame(
  gameId: string,
  preloadModule?: () => Promise<unknown>
): Promise<void> {
  const assetTasks: Promise<unknown>[] = [];

  if (gameId === 'fruit_grid') {
    assetTasks.push(fetch('/audio/fruit_bgm.mp3').then((r) => r.arrayBuffer()).catch(() => {}));
    assetTasks.push(fetch('/api/games/fruit-grid/leaderboard').catch(() => {}));
  } else if (gameId === 'bear_feast') {
    assetTasks.push(preloadImageUrl(bearFeastBg));
    assetTasks.push(fetch('/audio/fruit_bgm.mp3').then((r) => r.arrayBuffer()).catch(() => {}));
    const imgs = Object.values(FOOD_IMAGE_MAP);
    imgs.forEach((item) => {
      if (item?.src) assetTasks.push(preloadImageUrl(item.src));
    });
  } else if (gameId === 'fruit77') {
    assetTasks.push(preloadImageUrl(fruit77StageBg));
    assetTasks.push(fetch('/audio/fruit_bgm.mp3').then((r) => r.arrayBuffer()).catch(() => {}));
    if (FOOD_IMAGE_MAP.watermelon?.src) assetTasks.push(preloadImageUrl(FOOD_IMAGE_MAP.watermelon.src));
    if (FOOD_IMAGE_MAP.mango?.src) assetTasks.push(preloadImageUrl(FOOD_IMAGE_MAP.mango.src));
    if (FOOD_IMAGE_MAP['77']?.src) assetTasks.push(preloadImageUrl(FOOD_IMAGE_MAP['77'].src));
  } else if (gameId === 'fishing') {
    assetTasks.push(preloadImageUrl(exactAquariumBg));
  } else if (gameId === 'slots_spin') {
    assetTasks.push(preloadImageUrl(slotsStageBg));
    assetTasks.push(preloadImageUrl(slotsSpinCover));
    assetTasks.push(preloadImageUrl('/assets/games/slots3d/grapes.png'));
    assetTasks.push(preloadImageUrl('/assets/games/slots3d/cherry.png'));
    assetTasks.push(preloadImageUrl('/assets/games/slots3d/orange.png'));
    assetTasks.push(preloadImageUrl('/assets/games/slots3d/bell.png'));
  } else if (gameId === 'sky_throne') {
    assetTasks.push(preloadImageUrl('/assets/games/sky_throne/bg_temple.jpg'));
    assetTasks.push(preloadImageUrl(skyThroneCover));
    assetTasks.push(preloadImageUrl('/assets/games/sky_throne/guardian.png'));
    assetTasks.push(preloadImageUrl('/assets/games/sky_throne/sym_crown.png'));
    assetTasks.push(preloadImageUrl('/assets/games/sky_throne/sym_compass.png'));
    assetTasks.push(preloadImageUrl('/assets/games/sky_throne/sym_ring.png'));
    assetTasks.push(preloadImageUrl('/assets/games/sky_throne/sym_lantern.png'));
    assetTasks.push(preloadImageUrl('/assets/games/sky_throne/sym_scatter.png'));
    assetTasks.push(preloadImageUrl('/assets/games/sky_throne/orb_green.png'));
    assetTasks.push(preloadImageUrl('/assets/games/sky_throne/orb_gold.png'));
  }

  const maxAssetWait = new Promise<void>((resolve) => setTimeout(resolve, 1400));
  const modulePromise = preloadModule ? preloadModule().catch(() => {}) : Promise.resolve();
  await Promise.all([
    modulePromise,
    Promise.race([Promise.allSettled(assetTasks).then(() => undefined), maxAssetWait]),
  ]);
}

interface GameLaunchShellProps {
  gameId: string;
  gameName?: string;
  gameImage?: string;
  preloadModule?: () => Promise<unknown>;
  onCancel: () => void;
  children: React.ReactNode;
}

export const GameLaunchShell: React.FC<GameLaunchShellProps> = ({
  gameId,
  gameName,
  gameImage,
  preloadModule,
  onCancel,
  children,
}) => {
  const { dir } = useAppI18n();
  const [progress, setProgress] = useState<number>(8);
  const [mountGame, setMountGame] = useState<boolean>(false);
  const [showLoader, setShowLoader] = useState<boolean>(true);
  const cancelledRef = useRef<boolean>(false);

  const theme = getGameTheme(gameId, gameName, gameImage);

  useEffect(() => {
    cancelledRef.current = false;
    setProgress(22);
    setMountGame(false);
    setShowLoader(true);

    let handoffTimer: ReturnType<typeof setTimeout> | null = null;
    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    const t1 = setTimeout(() => {
      if (!cancelledRef.current) setProgress((p) => (p < 58 ? 58 : p));
    }, 90);
    const t2 = setTimeout(() => {
      if (!cancelledRef.current) setProgress((p) => (p < 82 ? 82 : p));
    }, 220);

    preloadResourcesForGame(gameId, preloadModule).finally(() => {
      if (cancelledRef.current) return;
      setProgress(96);
      setMountGame(true);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (cancelledRef.current) return;
          handoffTimer = setTimeout(() => {
            if (cancelledRef.current) return;
            setProgress(100);
            hideTimer = setTimeout(() => {
              if (cancelledRef.current) return;
              setShowLoader(false);
            }, 90);
          }, 90);
        });
      });
    });

    return () => {
      cancelledRef.current = true;
      clearTimeout(t1);
      clearTimeout(t2);
      if (handoffTimer) clearTimeout(handoffTimer);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, [gameId]);

  const statusText =
    progress < 38
      ? 'جاري تهيئة بيئة اللعبة...'
      : progress < 78
      ? 'جاري تحميل الرسوميات والأصوات...'
      : progress < 98
      ? 'جاري مزامنة الجولة الحالية...'
      : 'جاهز للعب!';

  return (
    <>
      {mountGame && children}

      <AnimatePresence>
        {showLoader && (
          <motion.div
            key={`loader-${gameId}`}
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            dir={dir}
            className="fixed inset-0 z-[160] bg-[#0D0A18] flex items-center justify-center p-4 select-none"
          >
            <div
              className={`relative w-full max-w-[335px] rounded-[28px] ${theme.cardBg} border-2 ${theme.borderClass} p-6 flex flex-col items-center text-center gap-4 overflow-hidden`}
            >
              {/* Subtle top ambient sheen */}
              <div className="pointer-events-none absolute -top-16 inset-x-0 h-32 bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.16)_0%,transparent_70%)]" />

              {/* Cancel / Close button */}
              <button
                type="button"
                onClick={onCancel}
                title="إلغاء"
                className="absolute top-3.5 end-3.5 w-8 h-8 rounded-full bg-black/35 border border-white/15 flex items-center justify-center text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer active:scale-95 z-10"
              >
                <X size={15} />
              </button>

              {/* Static Game Emblem */}
              <div className="mt-2 relative">
                {theme.accentIcon}
              </div>

              {/* Game Title & Subtitle */}
              <div className="space-y-1">
                <div className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full border text-[10px] font-black mb-1 ${theme.badgeBg} ${theme.badgeText}`}>
                  <Sparkles size={11} />
                  <span>جاري التحضير</span>
                </div>
                <h3 className="text-xl font-black text-white tracking-tight">
                  {theme.title}
                </h3>
                <p className="text-xs font-medium text-white/75 leading-relaxed">
                  {theme.subtitle}
                </p>
              </div>

              {/* Sleek GPU-only Progress Bar */}
              <div className="w-full space-y-2 mt-1">
                <div className="flex items-center justify-between text-[11px] font-bold px-0.5">
                  <span className="text-white/85">{statusText}</span>
                  <span dir="ltr" className={`font-mono font-black tabular-nums ${theme.badgeText}`}>
                    {progress}%
                  </span>
                </div>

                <div
                  dir="ltr"
                  className="w-full h-3.5 rounded-full bg-black/45 border border-white/15 p-0.5 overflow-hidden"
                >
                  <div
                    className={`h-full w-full rounded-full bg-gradient-to-r ${theme.barGradient} relative origin-left transition-transform duration-150 ease-out`}
                    style={{ transform: `scaleX(${Math.max(0.05, Math.min(1, progress / 100))})` }}
                  >
                    <div className="absolute inset-x-1 top-0.5 h-1 rounded-full bg-white/40" />
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
