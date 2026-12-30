import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight, Plus, Star } from 'lucide-react';
import type { User } from '../types';
import {
  evaluateUserHonorMedals,
  getMedalTierArtwork,
  HONOR_MEDALS_CATALOG,
  type HonorMedalTabGroup,
  type MedalProgressResult,
} from '../data/honorMedalsCatalog.ts';
import { HonorMedalEmblem } from './HonorMedalEmblem.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

export interface HonorMedalsModalProps {
  user: User;
  hasOwnedRoom?: boolean;
  hasFamily?: boolean;
  isLowPerformanceMode?: boolean;
  onClose: () => void;
}

type MedalMainTab = 'all' | HonorMedalTabGroup;

const formatSlashDate = (ts?: number): string | null => {
  if (!ts || !Number.isFinite(ts)) return null;
  try {
    const d = new Date(ts);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  } catch {
    return null;
  }
};

const formatMedalNumber = (n: number): string => {
  const safe = Math.max(0, Math.floor(Number(n) || 0));
  if (safe >= 1_000_000_000) {
    const val = safe / 1_000_000_000;
    return `${Number.isInteger(val) ? val : val.toFixed(1)}B`;
  }
  if (safe >= 1_000_000) {
    const val = safe / 1_000_000;
    return `${Number.isInteger(val) ? val : val.toFixed(1)}M`;
  }
  return safe.toLocaleString('en-US');
};

const StarRow: React.FC<{ count: number; locked?: boolean; size?: number }> = ({
  count,
  locked = false,
  size = 13,
}) => {
  const safeCount = Math.max(1, Math.min(6, count));
  return (
    <div className="inline-flex items-center justify-center gap-0.5" aria-hidden="true">
      {Array.from({ length: safeCount }).map((_, idx) => (
        <Star
          key={idx}
          size={size}
          className={
            locked
              ? 'text-[#64748B] fill-[#64748B]/60'
              : 'text-[#FACC15] fill-[#FACC15] drop-shadow-[0_0_5px_rgba(250,204,21,0.55)]'
          }
        />
      ))}
    </div>
  );
};

export const HonorMedalsModal: React.FC<HonorMedalsModalProps> = ({
  user,
  hasOwnedRoom = false,
  hasFamily = false,
  isLowPerformanceMode = false,
  onClose,
}) => {
  const { dir } = useAppI18n();
  const [activeTab, setActiveTab] = useState<MedalMainTab>('all');
  const [onlyEarned, setOnlyEarned] = useState(false);
  const [selectedMedalId, setSelectedMedalId] = useState<string | null>(null);
  const [selectedTierLevel, setSelectedTierLevel] = useState<number>(1);

  const evaluation = useMemo(
    () =>
      evaluateUserHonorMedals(user, {
        hasOwnedRoom,
        hasFamily: hasFamily || Boolean(user.familyId && Number(user.familyId) > 0),
      }),
    [user, hasOwnedRoom, hasFamily]
  );

  const unlockedList = useMemo(
    () => evaluation.progressList.filter((m) => m.unlocked),
    [evaluation.progressList]
  );
  const unlockedCount = unlockedList.length;

  const filteredMedals = useMemo(() => {
    return evaluation.progressList.filter((item) => {
      if (onlyEarned && !item.unlocked) return false;
      if (activeTab !== 'all' && item.medal.tabGroup !== activeTab) return false;
      return true;
    });
  }, [evaluation.progressList, activeTab, onlyEarned]);

  const selectedMedalProgress: MedalProgressResult | null = useMemo(() => {
    if (!selectedMedalId) return null;
    return evaluation.progressList.find((m) => m.medal.id === selectedMedalId) || null;
  }, [evaluation.progressList, selectedMedalId]);

  const openMedalDetail = (item: MedalProgressResult) => {
    const initialTier = Math.max(1, item.tierLevel || 1);
    setSelectedTierLevel(initialTier);
    setSelectedMedalId(item.medal.id);
  };

  // 10-slot showcase pedestal (2 rows x 5 cols)
  const showcaseSlots = useMemo(() => {
    return Array.from({ length: 10 }).map((_, idx) => unlockedList[idx] || null);
  }, [unlockedList]);

  const selectedTier = useMemo(() => {
    if (!selectedMedalProgress) return null;
    const tiers = selectedMedalProgress.medal.tiers;
    return tiers.find((t) => t.level === selectedTierLevel) || tiers[0] || null;
  }, [selectedMedalProgress, selectedTierLevel]);

  return (
    <motion.div
      key="honor-medals-main-screen"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ type: 'tween', duration: 0.14, ease: 'easeOut' }}
      className="fixed inset-0 z-[130] bg-gradient-to-b from-[#071033] via-[#0B1745] to-[#050B24] text-white flex flex-col font-sans select-none overflow-hidden gpu-layer"
      dir={dir}
    >
      {/* Subtle Top Radial Spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[520px] h-[340px] bg-[radial-gradient(circle_at_top,rgba(37,99,235,0.22),transparent_70%)]"
      />

      {/* Top Navigation Bar */}
      <header
        style={{ paddingTop: 'calc(0.55rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
        className="relative z-20 px-3 pb-2 flex items-center justify-between shrink-0"
      >
        <button
          type="button"
          onClick={onClose}
          className="w-11 h-11 rounded-full flex items-center justify-center text-white/90 hover:bg-white/10 active:scale-95 transition-all cursor-pointer shrink-0"
          aria-label="رجوع"
        >
          <ChevronRight size={24} className="stroke-[2.2] rtl-flip" />
        </button>

        <h1 className="text-lg font-black tracking-wide text-white text-center truncate">
          ميداليات الشرف
        </h1>

        <div className="w-11 shrink-0" aria-hidden="true" />
      </header>

      {/* Main Scrollable Content */}
      <div
        style={{ paddingBottom: 'calc(2rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
        className="relative z-10 flex-1 overflow-y-auto scrollbar-none max-w-2xl mx-auto w-full"
      >
        {/* Top Showcase Pedestal ("الميدالية الحالية") */}
        <section className="px-4 pt-1 pb-3">
          {/* Section Divider Header */}
          <div className="flex items-center justify-center gap-3 mb-3">
            <span className="h-px w-16 bg-gradient-to-l from-[#60A5FA]/50 to-transparent" />
            <span className="text-xs font-bold text-[#DBEAFE] tracking-wide">
              الميدالية الحالية
            </span>
            <span className="h-px w-16 bg-gradient-to-r from-[#60A5FA]/50 to-transparent" />
          </div>

          {/* 3D Sapphire Stage Container */}
          <div className="relative pb-4">
            {/* 2x5 Showcase Grid */}
            <div className="relative z-10 grid grid-cols-5 gap-2.5 sm:gap-3 px-1">
              {showcaseSlots.map((slotItem, idx) => {
                if (slotItem) {
                  const { tier: activeTier } = getMedalTierArtwork(
                    slotItem.medal,
                    slotItem.tierLevel
                  );
                  return (
                    <button
                      key={`${slotItem.medal.id}-slot`}
                      type="button"
                      onClick={() => openMedalDetail(slotItem)}
                      className="aspect-square flex items-center justify-center relative group active:scale-95 transition-transform cursor-pointer"
                      title={activeTier?.title || slotItem.medal.name}
                    >
                      <div className="w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center">
                        <HonorMedalEmblem
                          medalId={slotItem.medal.id}
                          tierLevel={slotItem.tierLevel}
                          unlocked
                          size={56}
                          animated={!isLowPerformanceMode}
                        />
                      </div>
                    </button>
                  );
                }

                return (
                  <button
                    key={`empty-slot-${idx}`}
                    type="button"
                    onClick={() => {
                      setOnlyEarned(false);
                      setActiveTab('all');
                    }}
                    className="aspect-square rounded-xl bg-[#101E52]/75 border border-[#243D85]/70 flex items-center justify-center text-[#7A90CB] hover:border-[#3B5BB5] hover:text-[#B9CAFA] active:scale-95 transition-all cursor-pointer"
                    aria-label="خانة ميدالية فارغة"
                  >
                    <Plus size={18} className="stroke-[2]" />
                  </button>
                );
              })}
            </div>

            {/* 3D Blue Stage Platform Lip Underneath Slots */}
            <div
              aria-hidden="true"
              className="mx-1 -mt-2 h-6 rounded-b-2xl bg-gradient-to-b from-[#1D4ED8]/45 via-[#173387]/65 to-[#0C1B4E]/90 border-b-2 border-[#3B82F6]/45 shadow-[0_12px_28px_rgba(37,99,235,0.28)]"
            />
          </div>

          {/* Earned Counter Trigger ("الميداليات المُكتسبة: X تحقق >") */}
          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => setOnlyEarned((prev) => !prev)}
              className="min-h-[40px] px-4 inline-flex items-center gap-1.5 text-sm font-bold text-white/95 hover:text-[#FDE68A] active:scale-95 transition-all cursor-pointer"
            >
              <span className="tabular-nums">
                الميداليات المُكتسبة: {unlockedCount}
              </span>
              <span className="text-[#93C5FD] inline-flex items-center gap-0.5">
                {onlyEarned ? 'عرض الكل' : 'تحقق'}
                <ChevronLeft size={16} className="rtl-flip" />
              </span>
            </button>
          </div>
        </section>

        {/* Category Tabs Bar */}
        <nav
          aria-label="تصنيفات الميداليات"
          className="px-4 pt-2 pb-1 flex items-center justify-around border-b border-white/10"
        >
          {(
            [
              { id: 'all', label: 'الكل' },
              { id: 'achievement', label: 'إنجاز' },
              { id: 'gift', label: 'هدية' },
              { id: 'activity', label: 'نشاط' },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative min-h-[44px] px-3 flex flex-col items-center justify-center text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-[#8FA2D9] hover:text-white/85'
                }`}
              >
                <span>{tab.label}</span>
                {active && (
                  <span className="absolute bottom-1 w-5 h-[3px] rounded-full bg-[#FACC15]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Clean 2-Column Floating Medal Grid */}
        {filteredMedals.length === 0 ? (
          <div className="px-6 py-16 text-center space-y-3">
            <p className="text-base font-bold text-white">
              {onlyEarned
                ? 'لم تكتسب ميداليات في هذا القسم بعد'
                : 'لا توجد ميداليات في هذا القسم'}
            </p>
            <p className="text-xs text-[#8FA2D9]">
              تُفتح الميداليات تلقائياً عند تحقيق أهدافها وتظهر هنا فوراً.
            </p>
            {onlyEarned && (
              <button
                type="button"
                onClick={() => setOnlyEarned(false)}
                className="min-h-[44px] px-5 rounded-full bg-gradient-to-r from-[#FACC15] to-[#D97706] text-[#1C1200] text-xs font-black cursor-pointer"
              >
                عرض جميع الميداليات ({HONOR_MEDALS_CATALOG.length})
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3.5 gap-y-6 px-4 pt-5 pb-10">
            {filteredMedals.map((item) => {
              const { medal, unlocked, tierLevel, percent } = item;
              const { tier: highestTier } = getMedalTierArtwork(
                medal,
                unlocked ? tierLevel : 1
              );
              const displayStars = unlocked ? highestTier?.stars || 1 : 1;

              return (
                <button
                  key={medal.id}
                  type="button"
                  onClick={() => openMedalDetail(item)}
                  className={`flex flex-col items-center text-center group cursor-pointer active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] rounded-2xl px-2 py-2.5 border ${
                    unlocked
                      ? 'bg-[#0F205C]/55 border-[#FACC15]/25 hover:border-[#FACC15]/50 shadow-[0_6px_18px_rgba(7,16,51,0.38)]'
                      : 'bg-[#0A1644]/40 border-[#243D85]/35 hover:border-[#3B5BB5]/55'
                  }`}
                >
                  {/* Floating Medal Artwork */}
                  <div className="relative w-28 h-28 sm:w-30 sm:h-30 flex items-center justify-center">
                    {unlocked && (
                      <div
                        aria-hidden="true"
                        className={`absolute inset-2 rounded-full bg-gradient-to-b ${
                          highestTier?.glowClass || 'from-amber-400/30 to-transparent'
                        } blur-xl pointer-events-none`}
                      />
                    )}

                    <div className="relative w-28 h-28 flex items-center justify-center">
                      <HonorMedalEmblem
                        medalId={medal.id}
                        tierLevel={unlocked ? tierLevel : 1}
                        unlocked={unlocked}
                        size={108}
                        animated={unlocked && !isLowPerformanceMode}
                      />
                    </div>
                  </div>

                  {/* Gold Stars Indicator */}
                  <div className="mt-1">
                    <StarRow count={displayStars} locked={!unlocked} size={13} />
                  </div>

                  {/* Clean Medal Title */}
                  <h3 className="mt-1 text-sm font-bold text-white leading-snug line-clamp-1 px-0.5">
                    {medal.name}
                  </h3>

                  {/* Concise Level / Progress Status */}
                  <span
                    className={`mt-0.5 text-[11px] font-bold tabular-nums ${
                      unlocked ? 'text-[#FDE68A]' : 'text-[#8FA2D9]'
                    }`}
                  >
                    {unlocked
                      ? `المستوى ${Math.max(1, tierLevel)} / ${medal.tiers.length}`
                      : `${medal.tiers.length} مستويات · ${percent}%`}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Full-Screen Multi-Level Medal Detail View */}
      <AnimatePresence>
        {selectedMedalProgress && selectedTier && (
          <motion.div
            key={`medal-detail-${selectedMedalProgress.medal.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'tween', duration: 0.14, ease: 'easeOut' }}
            className="fixed inset-0 z-[140] bg-gradient-to-b from-[#081138] via-[#0B184B] to-[#040920] text-white flex flex-col font-sans select-none overflow-hidden gpu-layer"
            dir={dir}
          >
            {/* Radial Sunburst Light Beams Behind Hero Medal */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 w-[540px] h-[540px] rounded-full opacity-35 bg-[repeating-conic-gradient(from_0deg,rgba(96,165,250,0.16)_0deg_12deg,transparent_12deg_28deg)] [mask-image:radial-gradient(circle,black_20%,transparent_68%)]"
            />

            {/* Top Detail Header */}
            <header
              style={{ paddingTop: 'calc(0.55rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
              className="relative z-20 px-3 pb-2 flex items-center justify-between shrink-0"
            >
              <button
                type="button"
                onClick={() => setSelectedMedalId(null)}
                className="w-11 h-11 rounded-full flex items-center justify-center text-white/95 hover:bg-white/10 active:scale-95 transition-all cursor-pointer shrink-0"
                aria-label="عودة للميداليات"
              >
                <ChevronRight size={25} className="stroke-[2.2] rtl-flip" />
              </button>

              <h2 className="text-xl sm:text-2xl font-black text-[#FDE68A] drop-shadow-[0_2px_10px_rgba(250,204,21,0.3)] text-center truncate px-2">
                {selectedTier.title}
              </h2>

              <div className="w-11 shrink-0" aria-hidden="true" />
            </header>

            {/* Detail Body */}
            <div
              style={{ paddingBottom: 'calc(1.5rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
              className="relative z-10 flex-1 overflow-y-auto scrollbar-none flex flex-col justify-between max-w-xl mx-auto w-full px-4"
            >
              {/* Center Hero Emblem + 3D Blue Draped Podium */}
              {(() => {
                const { medal, rawMetric, unlockedAt } = selectedMedalProgress;
                const tierUnlocked =
                  selectedMedalProgress.unlocked && rawMetric >= selectedTier.target;
                const tierCurrent = tierUnlocked
                  ? selectedTier.target
                  : Math.min(rawMetric, selectedTier.target);
                const tierPercent = tierUnlocked
                  ? 100
                  : Math.max(
                      0,
                      Math.min(
                        99,
                        Math.round((tierCurrent / Math.max(1, selectedTier.target)) * 100)
                      )
                    );
                const remaining = Math.max(0, selectedTier.target - tierCurrent);
                const formattedDate = formatSlashDate(unlockedAt);

                return (
                  <div className="flex flex-col items-center pt-2">
                    {/* Hero Emblem */}
                    <div className="relative w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center z-10">
                      <div
                        aria-hidden="true"
                        className={`absolute inset-4 rounded-full bg-gradient-to-b ${
                          tierUnlocked
                            ? selectedTier.glowClass
                            : 'from-slate-400/20 to-transparent'
                        } blur-2xl`}
                      />
                      <div className="relative w-52 h-52 sm:w-56 sm:h-56 flex items-center justify-center">
                        <HonorMedalEmblem
                          medalId={medal.id}
                          tierLevel={selectedTier.level}
                          unlocked={tierUnlocked}
                          size={200}
                          animated={tierUnlocked && !isLowPerformanceMode}
                        />
                      </div>
                    </div>

                    {/* 3D Ceremonial Draped Blue Podium */}
                    <div className="relative w-full max-w-sm -mt-6 pt-8 pb-6 px-5 rounded-t-[40px] bg-gradient-to-b from-[#17358A]/90 via-[#102566]/90 to-transparent border-t border-[#4B7BFF]/45 shadow-[0_-10px_35px_rgba(29,78,216,0.28)] flex flex-col items-center text-center gap-2.5">
                      <StarRow
                        count={selectedTier.stars}
                        locked={!tierUnlocked}
                        size={16}
                      />

                      <p className="text-sm sm:text-base font-bold text-white leading-snug">
                        {selectedTier.conditionText}
                      </p>

                      {/* Golden Progress Bar with Numbers */}
                      <div className="w-full max-w-[270px] flex items-center gap-2.5 pt-0.5">
                        <span className="text-xs font-bold text-white tabular-nums shrink-0">
                          {formatMedalNumber(tierCurrent)}
                        </span>
                        <div className="flex-1 h-2 rounded-full bg-[#1C2F72] overflow-hidden border border-white/10">
                          <div
                            className="h-full rounded-full transition-all duration-300 bg-gradient-to-r from-[#F59E0B] via-[#FACC15] to-[#FEF08A]"
                            style={{ width: `${Math.max(tierUnlocked ? 100 : 4, tierPercent)}%` }}
                          />
                        </div>
                        <span className="text-xs font-bold text-white tabular-nums shrink-0">
                          {formatMedalNumber(selectedTier.target)}
                        </span>
                      </div>

                      {/* Unlock Date or Remaining Metric */}
                      <p className="text-xs sm:text-sm font-medium text-[#DBEAFE] tabular-nums">
                        {tierUnlocked
                          ? formattedDate
                            ? `تمّ الحصول عليها في: ${formattedDate}`
                            : 'تمّ فتح هذا المستوى بنجاح ✓'
                          : `متبقي ${formatMedalNumber(remaining)} ${medal.unitLabel} لإلغاء القفل`}
                      </p>
                    </div>
                  </div>
                );
              })()}

              {/* Multi-Level Tier Selector Shelf (المستوى 1, المستوى 2, المستوى 3, ...) */}
              <section className="pt-2 pb-3">
                <div
                  className={
                    selectedMedalProgress.medal.tiers.length <= 3
                      ? 'grid grid-cols-3 gap-2.5 items-end justify-items-center'
                      : 'flex items-end gap-3 overflow-x-auto pb-2 px-1 scrollbar-none snap-x'
                  }
                >
                  {selectedMedalProgress.medal.tiers.map((tier) => {
                    const isSelected = tier.level === selectedTier.level;
                    const tierEarned =
                      selectedMedalProgress.unlocked &&
                      selectedMedalProgress.rawMetric >= tier.target;

                    return (
                      <button
                        key={tier.level}
                        type="button"
                        onClick={() => setSelectedTierLevel(tier.level)}
                        className={`flex flex-col items-center text-center cursor-pointer active:scale-95 transition-transform snap-center ${
                          selectedMedalProgress.medal.tiers.length > 3
                            ? 'w-[31%] min-w-[104px] shrink-0'
                            : 'w-full'
                        }`}
                      >
                        {/* Tier Miniature Emblem */}
                        <div
                          className={`w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center transition-all rounded-2xl ${
                            isSelected
                              ? 'scale-105 bg-[#FACC15]/10 ring-1 ring-[#FACC15]/45 shadow-[0_0_20px_rgba(250,204,21,0.2)]'
                              : 'opacity-85 hover:opacity-100'
                          }`}
                        >
                          <HonorMedalEmblem
                            medalId={selectedMedalProgress.medal.id}
                            tierLevel={tier.level}
                            unlocked={tierEarned}
                            size={88}
                          />
                        </div>

                        {/* Gold Tier Selector Pill */}
                        <span
                          className={`mt-1.5 w-full max-w-[112px] min-h-[32px] px-2.5 rounded-full flex items-center justify-center text-xs transition-all whitespace-nowrap ${
                            isSelected
                              ? 'bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#D97706] text-[#1C1200] font-black shadow-[0_0_16px_rgba(250,204,21,0.4)]'
                              : 'bg-[#7A6427]/55 text-[#FDE68A] border border-[#C69F38]/35 font-bold hover:bg-[#8E742D]/70'
                          }`}
                        >
                          {tier.label}
                        </span>

                        {/* Tier Target Goal Label */}
                        <span className="mt-1 text-[10px] font-bold text-[#93C5FD]/90 tabular-nums">
                          {tier.shortGoalLabel}
                        </span>

                        {/* Tier Stars */}
                        <div className="mt-1">
                          <StarRow count={tier.stars} locked={!tierEarned} size={11} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
