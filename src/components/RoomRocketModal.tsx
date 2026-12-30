import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Sparkles, Trophy } from 'lucide-react';
import {
  ROCKET_TIERS,
  RocketLevel,
  RocketSmallReward,
  RoomRocketState,
  formatRocketCoins,
  getRocketTierConfig,
} from '../data/rocketCatalog.ts';
import { RocketCoinsPackVisual, RocketSvgArtwork } from './RocketArtwork.tsx';
import { SvgaPlayerBox, preloadSvgaEntity } from './SvgaPlayerBox.tsx';
import { AlphaVideoCanvas } from './AlphaVideoCanvas.tsx';
import { CoinEmblem3D } from './CoinEmblem3D.tsx';
import { useAppI18n } from '../utils/i18n.tsx';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';

interface RoomRocketModalProps {
  isOpen: boolean;
  onClose: () => void;
  rocketState: RoomRocketState | null;
  serverClockOffsetMs?: number;
}

interface InspectedPrizeInfo {
  title: string;
  subtitle: string;
  rankLabel: string;
  coins: number;
  svgaUrl?: string;
  alphaVideoUrl?: string;
  previewImage?: string;
  coinCount?: 2 | 3;
}

export const RoomRocketModal: React.FC<RoomRocketModalProps> = ({
  isOpen,
  onClose,
  rocketState,
  serverClockOffsetMs = 0,
}) => {
  const { dir } = useAppI18n();
  const activeLevel = (rocketState?.level || 1) as RocketLevel;
  const [selectedLevel, setSelectedLevel] = useState<RocketLevel>(activeLevel);
  const [inspectedPrize, setInspectedPrize] = useState<InspectedPrizeInfo | null>(null);
  const [countdownSecs, setCountdownSecs] = useState<number>(0);

  useEffect(() => {
    if (isOpen) {
      setSelectedLevel(activeLevel);
      setInspectedPrize(null);
      ROCKET_TIERS.forEach((t) => preloadSvgaEntity(t.svgaUrl));
    }
  }, [isOpen, activeLevel]);

  useEffect(() => {
    const endsAt = rocketState?.countdownEndsAt;
    if (!endsAt) {
      setCountdownSecs(0);
      return;
    }
    const tick = () => {
      const diff = endsAt - (Date.now() + serverClockOffsetMs);
      if (diff <= 0) {
        setCountdownSecs(0);
        return false;
      }
      setCountdownSecs(Math.max(1, Math.ceil(diff / 1000)));
      return true;
    };
    if (!tick()) return;
    const t = setInterval(() => {
      if (!tick()) clearInterval(t);
    }, 250);
    return () => clearInterval(t);
  }, [rocketState?.countdownEndsAt, serverClockOffsetMs]);

  const tier = getRocketTierConfig(selectedLevel);
  const currentTier = getRocketTierConfig(activeLevel);

  const currentCoins = Math.max(0, Math.floor(rocketState?.currentCoins || 0));
  const targetCoins = Math.max(1, currentTier.targetCoins);

  const progressRatio =
    selectedLevel < activeLevel
      ? 1
      : selectedLevel > activeLevel
      ? 0
      : countdownSecs > 0
      ? 1
      : Math.min(1, currentCoins / targetCoins);
  const progressPct = Math.round(progressRatio * 100);

  const topContributors = Object.values(rocketState?.cycleContributors || {})
    .sort((a, b) => (b.coins || 0) - (a.coins || 0))
    .slice(0, 3);

  const renderSmallRewardIcon = (item: RocketSmallReward) => {
    if (item.slot === 'gift' && item.giftPreviewUrl) {
      return (
        <div className="relative w-12 h-12 flex items-center justify-center">
          <img
            src={item.giftPreviewUrl}
            alt={item.title}
            className="w-full h-full object-contain drop-shadow-[0_2px_8px_rgba(255,255,255,0.4)]"
            referrerPolicy="no-referrer"
          />
        </div>
      );
    }
    if (item.slot === 'frame' && item.framePreviewUrl) {
      return (
        <div className="relative w-12 h-12 flex items-center justify-center">
          <img
            src={item.framePreviewUrl}
            alt={item.title}
            className="w-full h-full object-contain drop-shadow-[0_2px_8px_rgba(253,224,71,0.45)]"
            referrerPolicy="no-referrer"
          />
        </div>
      );
    }
    if (item.slot === 'coins_big') {
      return <RocketCoinsPackVisual count={3} size={48} />;
    }
    return <RocketCoinsPackVisual count={2} size={46} />;
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <SwipeBottomSheet
          isOpen={isOpen}
          onClose={onClose}
          dir={dir}
          headerDragHeight={110}
          overlayClassName="fixed inset-0 z-[110] flex flex-col justify-end"
          backdropClassName="fixed inset-0 bg-black/52"
          sheetClassName="relative z-10 w-full max-w-md mx-auto select-none"
        >
            {/* Floating Real SVGA Hero Rocket perched over the cloud bank */}
            <div className="relative z-20 flex justify-center pt-2 -mb-[56px] pointer-events-none">
              <motion.div
                key={selectedLevel}
                initial={{ scale: 0.86, opacity: 0, y: 12 }}
                animate={{ scale: 1, opacity: 1, y: [0, -5, 0] }}
                transition={{
                  scale: { duration: 0.22 },
                  opacity: { duration: 0.22 },
                  y: { duration: 2.6, repeat: Infinity, ease: 'easeInOut' },
                }}
                className="relative flex items-center justify-center"
              >
                <RocketSvgArtwork level={selectedLevel} size={156} animated />
              </motion.div>
            </div>

            {/* Fluffy Cloud Divider + Sky Blue Sheet Container */}
            <div className="relative overflow-visible">
              {/* Top Cloud Bank SVG */}
              <svg
                viewBox="0 0 400 72"
                preserveAspectRatio="none"
                className="w-full h-[64px] block -mb-[1px] pointer-events-none relative z-10"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="rocketCloudGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="68%" stopColor="#F0F7FF" />
                    <stop offset="100%" stopColor="#72A9FF" />
                  </linearGradient>
                </defs>
                <path
                  d="M0,72 L0,46 Q20,24 44,38 Q68,12 102,28 Q132,6 168,26 Q200,8 232,26 Q268,6 298,28 Q332,12 356,38 Q380,24 400,46 L400,72 Z"
                  fill="url(#rocketCloudGrad)"
                />
              </svg>

              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق نافذة الصاروخ"
                className="absolute top-5 end-3 z-30 w-8 h-8 rounded-full bg-white/80 hover:bg-white text-blue-700 flex items-center justify-center shadow-md active:scale-95 transition-transform cursor-pointer"
              >
                <X size={16} strokeWidth={2.5} />
              </button>

              {/* Main Sky Blue Body */}
              <div
                className="relative z-10 px-4 pt-1 text-white shadow-[0_-8px_36px_rgba(37,99,235,0.45)]"
                style={{
                  background:
                    'linear-gradient(180deg, #72A9FF 0%, #447BFF 34%, #2B60F0 100%)',
                  paddingBottom: 'calc(1.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))',
                }}
              >
                {/* 5-Rocket Tier Stepper with real rocket visuals */}
                <div className="relative flex items-center justify-between px-1 pt-1 pb-2">
                  <div
                    className="absolute left-8 right-8 top-1/2 -translate-y-1/2 h-[3px] rounded-full bg-[#1E3A8A]/35 pointer-events-none"
                    aria-hidden="true"
                  />
                  {ROCKET_TIERS.map((t) => {
                    const isSelected = t.level === selectedLevel;
                    const isCurrentRoomTier = t.level === activeLevel;
                    const isUnlocked = t.level <= activeLevel;
                    return (
                      <button
                        key={t.level}
                        type="button"
                        onClick={() => {
                          setSelectedLevel(t.level);
                          setInspectedPrize(null);
                        }}
                        className="relative z-10 flex flex-col items-center justify-center w-14 h-14 cursor-pointer active:scale-95 transition-transform"
                        title={`${t.name} (${formatRocketCoins(t.targetCoins)})`}
                      >
                        <RocketSvgArtwork
                          level={t.level}
                          size={isSelected ? 50 : 42}
                          animated={false}
                          className={`relative z-10 transition-transform duration-200 ${
                            isSelected
                              ? 'scale-110'
                              : isUnlocked
                              ? 'opacity-95'
                              : 'opacity-80'
                          }`}
                        />
                        {isCurrentRoomTier && (
                          <span className="absolute -bottom-1 px-1.5 py-[1px] rounded-full bg-amber-400 text-[#1E1B4B] text-[8px] font-black leading-none shadow">
                            الحالي
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Prompt & Progress Header */}
                <div className="flex items-center justify-between gap-2 mt-1 mb-2 px-1">
                  <span className="text-[11px] font-bold text-white/95 tabular-nums inline-flex items-center gap-1">
                    <CoinEmblem3D className="w-3.5 h-3.5" />
                    {selectedLevel === activeLevel
                      ? `${formatRocketCoins(Math.min(currentCoins, targetCoins))} / ${formatRocketCoins(targetCoins)}`
                      : selectedLevel < activeLevel
                      ? 'تم الإطلاق ✓'
                      : `الهدف: ${formatRocketCoins(tier.targetCoins)}`}
                  </span>
                  <p className="text-[12px] sm:text-[13px] font-black text-white drop-shadow-sm text-end tabular-nums">
                    {countdownSecs > 0
                      ? `🚀 سينفجر الصاروخ خلال ${countdownSecs} ثانية!`
                      : 'إرسال الهدايا للسماح للصاروخ بالانفجار!'}
                  </p>
                </div>

                {/* Progress Bar Capsule */}
                <div className="relative h-6 rounded-full bg-[#3A68E8]/85 border-2 border-[#A4C8FF]/70 p-0.5 shadow-inner overflow-hidden mb-3.5">
                  <div
                    className="h-full rounded-full transition-all duration-300 relative flex items-center justify-end"
                    style={{
                      width: `${Math.max(progressPct > 0 ? 6 : 0, progressPct)}%`,
                      background: tier.progressGradient,
                      boxShadow: `0 0 12px ${tier.glowRgba}`,
                    }}
                  >
                    {progressPct > 0 && (
                      <span className="w-2 h-2 rounded-full bg-white shadow-[0_0_8px_#fff] ms-1" />
                    )}
                  </div>
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span className="text-[10.5px] font-black text-white drop-shadow tabular-nums">
                      {progressPct}%
                    </span>
                  </div>
                  <Sparkles
                    size={16}
                    className="absolute -end-0.5 top-1/2 -translate-y-1/2 text-white/90 drop-shadow-[0_0_6px_#fff] pointer-events-none"
                  />
                </div>

                {/* Reward Cards Grid (Large Featured Entrance + 4 Small Rewards) */}
                <div className="grid grid-cols-4 gap-2.5 max-w-[340px] mx-auto">
                  {/* Grand Featured SVGA Entrance (#1) */}
                  <button
                    type="button"
                    onClick={() =>
                      setInspectedPrize({
                        title: tier.featuredReward.title,
                        subtitle: tier.featuredReward.subtitle,
                        rankLabel: 'جائزة المركز #1 (الأكثر دعماً)',
                        coins: tier.featuredReward.coins,
                        svgaUrl: tier.featuredReward.svgaUrl,
                        previewImage: tier.featuredReward.imageUrl,
                      })
                    }
                    className="col-span-2 row-span-2 aspect-square rounded-[22px] bg-[#1E40AF]/60 border-2 border-[#8FB7FF]/80 shadow-[0_6px_18px_rgba(15,23,42,0.28)] overflow-hidden relative group cursor-pointer active:scale-[0.98] transition-transform"
                  >
                    <div
                      className="absolute inset-0 opacity-75"
                      style={{
                        background:
                          'radial-gradient(circle at 50% 45%, rgba(147,197,253,0.45) 0%, rgba(30,58,138,0.85) 100%)',
                      }}
                    />
                    <img
                      src={tier.featuredReward.imageUrl}
                      alt={tier.featuredReward.title}
                      className="relative z-10 w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-300"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute z-20 inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-2 py-1.5 text-start">
                      <span className="block text-[10px] font-black text-amber-300 leading-tight truncate">
                        👑 #1 {tier.featuredReward.title}
                      </span>
                    </div>
                  </button>

                  {/* 4 Small Reward Cards */}
                  {tier.smallRewards.map((item) => (
                    <button
                      key={item.slot}
                      type="button"
                      onClick={() =>
                        setInspectedPrize({
                          title: item.title,
                          subtitle: item.subtitle,
                          rankLabel:
                            item.rankAssigned <= 4
                              ? `جائزة المركز #${item.rankAssigned}`
                              : 'مكافأة الحضور بالروم',
                          coins: item.coins,
                          svgaUrl: item.giftSvgaUrl || item.frameSvgaUrl,
                          alphaVideoUrl: item.frameAlphaVideoUrl,
                          previewImage: item.giftPreviewUrl || item.framePreviewUrl,
                          coinCount:
                            item.slot === 'coins_big'
                              ? 3
                              : item.slot === 'coins_small'
                              ? 2
                              : undefined,
                        })
                      }
                      className="col-span-1 row-span-1 aspect-square rounded-[18px] bg-[#3C71FF]/95 hover:bg-[#497DFF] border-2 border-[#95BCFF]/70 shadow-[0_4px_12px_rgba(15,23,42,0.2)] flex flex-col items-center justify-center p-1.5 relative cursor-pointer active:scale-95 transition-transform overflow-hidden"
                    >
                      {renderSmallRewardIcon(item)}
                      <span className="mt-0.5 text-[8.5px] font-black text-amber-200 leading-none tabular-nums">
                        {formatRocketCoins(item.coins)}
                      </span>
                    </button>
                  ))}
                </div>

                  {(inspectedPrize || topContributors.length > 0) && (
                    <div className="mt-3 max-w-[340px] mx-auto space-y-2">
                      {inspectedPrize ? (
                        <div className="rounded-2xl bg-blue-950/60 border border-white/25 px-3 py-2 flex items-center gap-2.5 text-start">
                          <div className="w-14 h-14 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0 overflow-hidden">
                            {inspectedPrize.svgaUrl ? (
                              <SvgaPlayerBox
                                svgaUrl={inspectedPrize.svgaUrl}
                                fallbackImage={inspectedPrize.previewImage}
                                alt={inspectedPrize.title}
                                loops={0}
                                className="w-full h-full"
                              />
                            ) : inspectedPrize.alphaVideoUrl ? (
                              <AlphaVideoCanvas
                                videoUrl={inspectedPrize.alphaVideoUrl}
                                posterUrl={inspectedPrize.previewImage}
                                alt={inspectedPrize.title}
                                loop
                                className="w-full h-full"
                              />
                            ) : inspectedPrize.coinCount ? (
                              <RocketCoinsPackVisual count={inspectedPrize.coinCount} size={46} />
                            ) : (
                              <CoinEmblem3D className="w-9 h-9" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-black text-amber-300">
                              <span className="truncate">{inspectedPrize.title}</span>
                              <span className="text-[9.5px] text-sky-200 shrink-0">
                                {inspectedPrize.rankLabel}
                              </span>
                            </div>
                            <p className="text-[10px] text-white/90 mt-0.5 font-medium leading-snug">
                              {inspectedPrize.subtitle}
                            </p>
                            <div className="inline-flex items-center gap-1 mt-1 text-[10px] font-black text-amber-200 tabular-nums">
                              <CoinEmblem3D className="w-3.5 h-3.5" />
                              <span>+{formatRocketCoins(inspectedPrize.coins)} كوينز</span>
                            </div>
                          </div>
                        </div>
                      ) : topContributors.length > 0 ? (
                        <div className="rounded-xl bg-blue-950/40 border border-white/15 px-2.5 py-1.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1 text-[10px] font-black text-amber-200 shrink-0">
                            <Trophy size={12} className="text-amber-300" />
                            <span>المتصدرون</span>
                          </div>
                          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                            {topContributors.map((c, idx) => (
                              <div
                                key={String(c.userId)}
                                className="flex items-center gap-1 shrink-0 text-[10px]"
                              >
                                <span className="font-black text-amber-300">#{idx + 1}</span>
                                <span className="font-bold text-white truncate max-w-[64px]" data-no-translate="true">
                                  {c.name}
                                </span>
                                <span className="text-sky-200 font-bold tabular-nums">
                                  ({formatRocketCoins(c.coins)})
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  )}

                {/* Daily Reset Footer */}
                <p className="text-center text-[11px] font-bold text-white/90 mt-3 tracking-tight">
                  إعادة التعيين كل يوم في الساعة 23:00 مساءً (3 + GMT)
                </p>
                </div>
            </div>
        </SwipeBottomSheet>
      )}
    </AnimatePresence>
  );
};
