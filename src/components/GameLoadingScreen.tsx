import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import bearFeastBg from '../assets/images/bear_feast_bright_1795043646908.jpg';
import fruit77StageBg from '../assets/images/fruit77_stage_clean_1795043660307.jpg';
import exactAquariumBg from '../assets/images/exact_aquarium_seabed_1788377912589.jpg';
import slotsStageBg from '../assets/images/slots_carnival_stage_1797274696536.jpg';
import skyThroneCover from '../assets/images/sky_throne_cover_1798505154064.jpg';
import slotsSpinCover from '../assets/images/slots_spin_cover_1798505155741.jpg';
import { FOOD_IMAGE_MAP } from './GameArtwork.tsx';
import { useAppI18n } from '../utils/i18n.tsx';
import { preloadFruitBgmBytes } from '../utils/fruitBgmPlayer.ts';

export type SupportedGameId = 'sky_throne' | 'slots_spin' | 'fruit_grid' | 'bear_feast' | 'fruit77' | 'fishing' | string;

interface GameThemeConfig {
  title: string;
  sheetClass: string;
  sheetStyle?: React.CSSProperties;
  accentTextClass: string;
  spinnerClass: string;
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

function getGameTheme(gameId: string, fallbackName?: string): GameThemeConfig {
  switch (gameId) {
    case 'sky_throne':
      return {
        title: fallbackName || 'عرش السماء ⚡',
        sheetClass:
          'w-full rounded-t-[26px] border-t-[3px] border-[#FEF08A] shadow-[0_-18px_50px_rgba(0,0,0,0.85)]',
        sheetStyle: {
          height: 'calc(min(76dvh, 780px) + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))',
          minHeight: 'calc(530px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))',
        },
        accentTextClass: 'text-amber-300',
        spinnerClass: 'border-amber-400/30 border-t-amber-400',
      };

    case 'slots_spin':
      return {
        title: fallbackName || 'سبين SLOTS 🎰',
        sheetClass:
          'w-full max-w-[440px] h-[70dvh] rounded-t-[28px] border-t-2 border-x border-amber-400/50 shadow-[0_-16px_55px_rgba(250,204,21,0.22)]',
        accentTextClass: 'text-amber-300',
        spinnerClass: 'border-amber-400/30 border-t-amber-400',
      };

    case 'fruit_grid':
      return {
        title: fallbackName || 'Fruit 🍓',
        sheetClass:
          'w-full max-w-[410px] h-[80vh] max-h-[680px] min-h-[515px] rounded-t-[30px] border-t-2 border-x border-[#FACC15]/60 shadow-[0_-16px_55px_rgba(250,204,21,0.22)]',
        accentTextClass: 'text-amber-300',
        spinnerClass: 'border-amber-400/30 border-t-amber-400',
      };

    case 'bear_feast':
      return {
        title: fallbackName || 'وليمة الدب 🐻',
        sheetClass:
          'w-full max-w-[410px] h-[80vh] max-h-[675px] min-h-[505px] rounded-t-[30px] border-t-2 border-x border-amber-300/80 shadow-[0_-16px_55px_rgba(245,158,11,0.24)]',
        accentTextClass: 'text-amber-300',
        spinnerClass: 'border-amber-400/30 border-t-amber-400',
      };

    case 'fruit77':
      return {
        title: fallbackName || 'عجلة Fruit 77',
        sheetClass:
          'w-full max-w-[410px] h-[82vh] max-h-[675px] min-h-[515px] rounded-t-[30px] border-t-2 border-x border-amber-300/80 shadow-[0_-16px_55px_rgba(236,72,153,0.24)]',
        accentTextClass: 'text-amber-300',
        spinnerClass: 'border-fuchsia-400/30 border-t-fuchsia-400',
      };

    case 'fishing':
      return {
        title: fallbackName || 'صيد السمك ⚓',
        sheetClass:
          'w-full max-w-2xl h-[66dvh] sm:h-[68dvh] rounded-t-[24px] border-t-[3px] border-[#67E8F9]/85 shadow-[0_-16px_55px_rgba(0,232,255,0.25)]',
        accentTextClass: 'text-cyan-300',
        spinnerClass: 'border-cyan-400/30 border-t-cyan-400',
      };

    default:
      return {
        title: fallbackName || 'جاري فتح اللعبة',
        sheetClass:
          'w-full max-w-[420px] h-[74dvh] max-h-[675px] min-h-[510px] rounded-t-[28px] border-t-2 border-x border-cyan-400/70 shadow-[0_-16px_55px_rgba(0,232,255,0.28)]',
        accentTextClass: 'text-cyan-300',
        spinnerClass: 'border-cyan-400/30 border-t-cyan-400',
      };
  }
}

async function preloadResourcesForGame(
  gameId: string,
  preloadModule?: () => Promise<unknown>
): Promise<void> {
  const assetTasks: Promise<unknown>[] = [];

  if (gameId === 'fruit_grid') {
    assetTasks.push(preloadFruitBgmBytes());
    assetTasks.push(fetch('/api/games/fruit-grid/leaderboard').catch(() => {}));
  } else if (gameId === 'bear_feast') {
    assetTasks.push(preloadImageUrl(bearFeastBg));
    assetTasks.push(preloadFruitBgmBytes());
    const imgs = Object.values(FOOD_IMAGE_MAP);
    imgs.forEach((item) => {
      if (item?.src) assetTasks.push(preloadImageUrl(item.src));
    });
  } else if (gameId === 'fruit77') {
    assetTasks.push(preloadImageUrl(fruit77StageBg));
    assetTasks.push(preloadFruitBgmBytes());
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
  preloadModule,
  onCancel,
  children,
}) => {
  const { dir } = useAppI18n();
  const [mountGame, setMountGame] = useState<boolean>(false);
  const [showLoader, setShowLoader] = useState<boolean>(true);
  const cancelledRef = useRef<boolean>(false);

  const theme = getGameTheme(gameId, gameName);

  useEffect(() => {
    cancelledRef.current = false;
    setMountGame(false);
    setShowLoader(true);

    let handoffTimer: ReturnType<typeof setTimeout> | null = null;
    let hideTimer: ReturnType<typeof setTimeout> | null = null;

    preloadResourcesForGame(gameId, preloadModule).finally(() => {
      if (cancelledRef.current) return;
      setMountGame(true);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (cancelledRef.current) return;
          handoffTimer = setTimeout(() => {
            if (cancelledRef.current) return;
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
      if (handoffTimer) clearTimeout(handoffTimer);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, [gameId, preloadModule]);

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
            onClick={onCancel}
            className="fixed inset-0 z-[160] bg-black/55 flex flex-col items-center justify-end select-none overflow-hidden"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`relative ${theme.sheetClass} bg-[#0b0a18] flex flex-col overflow-hidden pointer-events-auto`}
              style={{
                paddingBottom: 'var(--safe-bottom, 0px)',
                ...theme.sheetStyle,
              }}
            >
              {/* Slim header bar matching Crash / Coinflip / Keno */}
              <div className="relative h-[36px] shrink-0 px-3 flex items-center justify-between bg-[#0f0c24] border-b border-white/10">
                <button
                  type="button"
                  onClick={onCancel}
                  aria-label={`إغلاق ${theme.title}`}
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white flex items-center justify-center active:scale-90 transition-transform cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>

                <span className="absolute left-1/2 -translate-x-1/2 top-1.5 w-9 h-1 rounded-full bg-white/25 pointer-events-none" />

                <span className={`text-xs font-black tracking-wide truncate max-w-[200px] ${theme.accentTextClass}`}>
                  {theme.title}
                </span>
              </div>

              {/* Minimal dark loading viewport matching Crash / Coinflip / Keno */}
              <div className="relative flex-1 min-h-0 w-full bg-[#0b0a18] flex flex-col items-center justify-center gap-3 pointer-events-none">
                <div className={`w-9 h-9 rounded-full border-2 ${theme.spinnerClass} animate-spin`} />
                <span className="text-xs font-bold text-white/80">{theme.title}</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

