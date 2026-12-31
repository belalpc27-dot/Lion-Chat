import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Dices, HelpCircle, Play, RotateCw, Trophy, Users, X, Sparkles, Crown, Zap } from 'lucide-react';
import { RoomGroupGameKind, RoomGroupGameState, User } from '../types.ts';
import { useAppI18n } from '../utils/i18n.tsx';
import { useBottomSheetSwipe } from '../hooks/useBottomSheetSwipe.ts';
import { getAuthHeaders } from '../utils/authToken.ts';

interface RoomGroupGamesModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: number;
  currentUser: User;
  game: RoomGroupGameState | null;
  onGameUpdated: (next: RoomGroupGameState | null) => void;
  onToast?: (msg: string, type?: 'info' | 'error' | 'success') => void;
}

export const RoomGroupGamesModal: React.FC<RoomGroupGamesModalProps> = ({
  isOpen,
  onClose,
  roomId,
  currentUser,
  game,
  onGameUpdated,
  onToast,
}) => {
  const { dir } = useAppI18n();
  const [busy, setBusy] = useState(false);
  const handleRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const { sheetRef, backdropRef } = useBottomSheetSwipe({
    isOpen,
    onClose,
    handleRef,
    scrollContainerRef: scrollRef,
  });

  const sendGameAction = async (
    action: string,
    extra?: { kind?: RoomGroupGameKind; answerIndex?: number }
  ) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/rooms/${roomId}/group-game`, {
        method: 'POST',
        credentials: 'include',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          action,
          userId: currentUser.id,
          userName: currentUser.name,
          userAvatar: currentUser.avatar,
          ...extra,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onToast?.(data?.error || 'تعذر تنفيذ الإجراء', 'error');
        return;
      }
      if ('game' in data) {
        onGameUpdated(data.game);
      }
    } catch {
      onToast?.('تعذر الاتصال بالخادم', 'error');
    } finally {
      setBusy(false);
    }
  };

  const isPlayerJoined = Boolean(
    game?.players?.some((p) => Number(p.userId) === Number(currentUser.id))
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4 font-sans select-none"
          dir={dir}
        >
          <motion.div
            ref={backdropRef}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            onClick={onClose}
            className="fixed inset-0 bg-black/72"
          />
          <motion.div
            ref={sheetRef}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'tween', duration: 0.21, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            style={{ transform: 'translate3d(0, 0, 0)', willChange: 'transform', contain: 'layout paint style' }}
            className="relative z-10 w-full max-w-md bg-gradient-to-b from-[#2A1158] via-[#1C0B3B] to-[#110626] rounded-t-[28px] sm:rounded-[28px] border-t-2 sm:border-2 border-[#FDE047]/45 overflow-hidden flex flex-col max-h-[85dvh] text-white overscroll-contain"
          >
            {/* Header — Royal Velvet & 24K Gold Trim */}
            <div ref={handleRef} data-sheet-handle="true" className="relative bg-gradient-to-r from-[#3B157A] via-[#2B0E5C] to-[#3B157A] px-4 py-3.5 border-b border-[#FDE047]/28 flex items-center justify-between shrink-0 overflow-hidden touch-none">
              <div className="pointer-events-none absolute inset-x-8 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#FEF08A]/75 to-transparent" />
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#B45309] p-[1.5px] shadow-[0_3px_10px_rgba(245,158,11,0.45)]">
                  <div className="w-full h-full rounded-[10px] bg-gradient-to-br from-[#F59E0B] to-[#92400E] text-white flex items-center justify-center">
                    <Dices size={19} />
                  </div>
                </div>
                <div>
                  <h3 className="text-sm font-black text-[#FEF08A] [text-shadow:0_1.5px_3px_rgba(0,0,0,0.75)]">
                    ألعاب الغرفة التفاعلية
                  </h3>
                  <p className="text-[11px] font-bold text-purple-200/80">
                    لعب جماعي متزامن لكل أعضاء الروم
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {game && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => sendGameAction('close')}
                    className="h-8 px-2.5 rounded-xl bg-rose-500/20 border border-rose-400/45 text-rose-200 hover:bg-rose-500/35 text-[11px] font-black cursor-pointer transition-colors"
                  >
                    إنهاء
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="إغلاق"
                  className="w-9 h-9 rounded-full bg-[#150630]/85 border border-[#FDE047]/30 text-amber-100 hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Body */}
            <div ref={scrollRef} className="p-4 overflow-y-auto overscroll-y-contain space-y-4">
              {!game || game.kind === 'ludo' ? (
                <div className="space-y-3">
                  {game?.kind === 'ludo' && (
                    <div className="rounded-xl bg-amber-500/15 border border-[#FDE047]/45 px-3 py-2 text-[11px] font-bold text-amber-200">
                      ملاحظة: اختيار مسابقة أو عجلة التحدي سيستبدل جولة اللودو الحالية.
                    </div>
                  )}
                  <p className="text-xs font-bold text-purple-100/85">
                    اختر لعبة جماعية لبدء جولة جديدة مع الحاضرين:
                  </p>
                  {[
                    {
                      kind: 'quiz' as RoomGroupGameKind,
                      title: 'مسابقة الثقافة والسرعة',
                      desc: '5 جولات أسئلة مباشرة ونقاط أعلى للإجابة الصحيحة الأسرع',
                      icon: <HelpCircle size={22} />,
                      tag: 'تحدي سريع',
                      cardBg: 'from-[#441C85]/95 via-[#2F1261]/95 to-[#1E0A42]/95 border-[#FDE047]/40 border-b-[#92400E]/80',
                      accent: 'from-[#FEF08A] via-[#F59E0B] to-[#B45309]',
                      badgeBg: 'bg-amber-400/20 text-[#FDE047] border-[#FDE047]/40',
                    },
                    {
                      kind: 'wheel' as RoomGroupGameKind,
                      title: 'عجلة الأحكام والتحديات',
                      desc: 'تدوير العجلة لاختيار أحد المشاركين مع تحدٍ مرح على المايك',
                      icon: <RotateCw size={22} />,
                      tag: 'حماس المايك',
                      cardBg: 'from-[#5A186F]/95 via-[#3B0F4D]/95 to-[#220731]/95 border-fuchsia-300/40 border-b-[#701A75]/90',
                      accent: 'from-[#F9A8D4] via-[#EC4899] to-[#9D174D]',
                      badgeBg: 'bg-pink-400/20 text-pink-200 border-pink-300/40',
                    },
                  ].map((item) => (
                    <button
                      key={item.kind}
                      type="button"
                      disabled={busy}
                      onClick={() => sendGameAction('create', { kind: item.kind })}
                      className={`group relative w-full p-3.5 rounded-2xl bg-gradient-to-b ${item.cardBg} border border-b-[4px] flex items-center gap-3 text-start hover:brightness-110 active:translate-y-[2px] transition-all cursor-pointer shadow-[0_6px_18px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.18)] overflow-hidden`}
                    >
                      <span className="pointer-events-none absolute inset-x-4 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-white/35 to-transparent" />
                      <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${item.accent} p-[1.5px] shrink-0 shadow-[0_4px_12px_rgba(0,0,0,0.45)] group-hover:scale-105 transition-transform`}>
                        <div className="w-full h-full rounded-[14px] bg-black/15 text-white flex items-center justify-center">
                          {item.icon}
                        </div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-black text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.75)]">
                            {item.title}
                          </span>
                          <span className={`text-[9.5px] font-black px-1.5 py-0.5 rounded-md border ${item.badgeBg} leading-none`}>
                            {item.tag}
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-purple-100/80 mt-1 leading-snug">
                          {item.desc}
                        </div>
                      </div>
                      <div className="w-8 h-8 rounded-full bg-white/10 border border-white/20 flex items-center justify-center shrink-0 text-[#FDE047] group-hover:bg-[#FDE047] group-hover:text-[#23094A] transition-colors">
                        <Play size={14} className="fill-current" />
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Players Bar */}
                  <div className="bg-[#180834]/92 rounded-2xl border border-[#FDE047]/28 p-3 space-y-2.5 shadow-[inset_0_2px_10px_rgba(0,0,0,0.45)]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-[#FEF08A] flex items-center gap-1.5">
                        <Users size={14} className="text-[#FACC15]" />
                        <span>المشاركون ({game.players.length})</span>
                      </span>
                      {!isPlayerJoined && game.status === 'lobby' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => sendGameAction('join')}
                          className="h-8 px-3.5 rounded-xl bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#D97706] text-[#280861] text-[11px] font-black shadow-[0_2px_0_#78350F] active:translate-y-[1px] cursor-pointer"
                        >
                          انضمام للجولة
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {game.players.map((p) => (
                        <div
                          key={p.userId}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs bg-[#2C115A]/90 border-white/15 font-bold text-white shadow-sm"
                        >
                          <span className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-white/40" style={{ backgroundColor: p.color }} />
                          <span className="truncate max-w-[90px]" data-no-translate="true">{p.name}</span>
                          <span className="text-[10px] font-black text-[#FDE047] tabular-nums">
                            {p.score} ن
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Winner Banner */}
                  {game.status === 'finished' && (
                    <div className="relative rounded-2xl bg-gradient-to-br from-[#6D28D9] via-[#9333EA] to-[#D97706] p-4 border-2 border-[#FEF08A]/80 text-white text-center space-y-2.5 shadow-[0_8px_24px_rgba(245,158,11,0.38)] overflow-hidden">
                      <Crown size={28} className="mx-auto text-[#FEF08A]" />
                      <div className="flex items-center justify-center gap-1.5 text-sm font-black [text-shadow:0_1.5px_3px_rgba(0,0,0,0.6)]">
                        <Trophy size={16} className="text-[#FDE047]" />
                        <span>الفائز بالجولة: </span>
                        <span data-no-translate="true">{game.winnerName || 'أبطال الغرفة'}</span>
                        <span> 🎉</span>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => sendGameAction('start')}
                        className="h-10 px-6 rounded-xl bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#D97706] text-[#280861] font-black text-xs shadow-[0_3px_0_#78350F] active:translate-y-[1px] cursor-pointer"
                      >
                        جولة جديدة
                      </button>
                    </div>
                  )}

                  {/* Lobby Start CTA */}
                  {game.status === 'lobby' && (
                    <div className="bg-[#230E48]/95 rounded-2xl border border-[#FDE047]/30 p-5 text-center space-y-3 shadow-[0_6px_18px_rgba(0,0,0,0.4)]">
                      <p className="text-xs font-bold text-purple-100/90">
                        الجميع جاهز! اضغط ابدأ اللعب الآن
                      </p>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => sendGameAction(game.kind === 'wheel' ? 'spin' : 'start')}
                        className="w-full min-h-[44px] rounded-xl bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#D97706] disabled:opacity-50 text-[#280861] font-black text-xs flex items-center justify-center gap-1.5 shadow-[0_3px_0_#78350F,0_8px_18px_rgba(245,158,11,0.3)] active:translate-y-[1px] cursor-pointer"
                      >
                        <Play size={15} className="fill-current" />
                        <span>{game.kind === 'wheel' ? 'تدوير العجلة الآن' : 'ابدأ الجولة الآن'}</span>
                      </button>
                    </div>
                  )}

                  {/* TRIVIA QUIZ BOARD */}
                  {game.kind === 'quiz' && game.status === 'playing' && game.quizQuestion && (
                    <div className="bg-[#230E48]/95 rounded-2xl border border-[#FDE047]/32 p-4 space-y-3 shadow-[0_8px_22px_rgba(0,0,0,0.45)]">
                      <div className="flex items-center justify-between text-[11px] font-black">
                        <span className="text-[#FDE047]">
                          سؤال {game.quizQuestion.round} من {game.quizQuestion.totalRounds}
                        </span>
                        <span className="flex items-center gap-1 text-amber-200">
                          <Zap size={12} className="fill-current" />
                          <span>الأسرع يفوز بأعلى نقاط</span>
                        </span>
                      </div>
                      <p className="text-sm font-black text-white leading-relaxed bg-[#140530]/85 border border-white/10 rounded-xl p-3">
                        {game.quizQuestion.prompt}
                      </p>
                      <div className="space-y-2">
                        {game.quizQuestion.options.map((opt, idx) => {
                          const myAns = game.quizQuestion?.answeredBy?.[String(currentUser.id)];
                          const hasAnswered = myAns !== undefined;
                          const isCorrect = idx === game.quizQuestion?.correctIndex;
                          return (
                            <button
                              key={idx}
                              type="button"
                              disabled={busy || hasAnswered || !isPlayerJoined}
                              onClick={() => sendGameAction('answer', { answerIndex: idx })}
                              className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-b-[3px] text-start text-xs font-black transition-colors cursor-pointer ${
                                (hasAnswered || game.quizQuestion?.revealed) && isCorrect
                                  ? 'bg-emerald-500/22 border-emerald-400 border-b-emerald-600 text-emerald-100'
                                  : hasAnswered && myAns === idx && !isCorrect
                                  ? 'bg-rose-500/22 border-rose-400 border-b-rose-600 text-rose-100'
                                  : 'bg-[#321566]/90 border-white/15 border-b-[#170538] text-white hover:border-[#FDE047]/65'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => sendGameAction('next_question')}
                        className="w-full h-10 rounded-xl bg-gradient-to-b from-[#A855F7] to-[#6D28D9] border border-purple-300/40 text-white font-black text-xs shadow-[0_3px_0_#3B0764] active:translate-y-[1px] cursor-pointer"
                      >
                        السؤال التالي
                      </button>
                    </div>
                  )}

                  {/* CHALLENGE WHEEL */}
                  {game.kind === 'wheel' && game.status === 'playing' && (
                    <div className="bg-[#230E48]/95 rounded-2xl border border-fuchsia-300/35 p-5 text-center space-y-4 shadow-[0_8px_22px_rgba(0,0,0,0.45)]">
                      <div className="relative w-36 h-36 mx-auto flex items-center justify-center">
                        <div className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-10 w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-t-[14px] border-t-[#FEF08A]" />
                        <div
                          className="w-32 h-32 rounded-full border-[5px] border-[#FDE047] bg-[conic-gradient(from_0deg,#7C3AED_0deg_60deg,#EC4899_60deg_120deg,#F59E0B_120deg_180deg,#5B21B6_180deg_240deg,#DB2777_240deg_300deg,#D97706_300deg_360deg)] flex items-center justify-center shadow-[0_0_24px_rgba(250,204,21,0.45),inset_0_0_16px_rgba(0,0,0,0.45)] transition-transform duration-1000 ease-out will-change-transform"
                          style={{ transform: `rotate(${game.wheelResult?.spinAngle || 0}deg)` }}
                        >
                          <div className="w-12 h-12 rounded-full bg-gradient-to-b from-[#3B157A] to-[#170538] border-2 border-[#FEF08A] flex items-center justify-center shadow-inner">
                            <Sparkles size={22} className="text-[#FDE047]" />
                          </div>
                        </div>
                      </div>
                      {game.wheelResult && (
                        <div className="rounded-2xl bg-[#140530]/90 border border-[#FDE047]/35 p-3.5 space-y-1">
                          <div className="text-xs font-black text-[#FDE047]">
                            <span>الدور على: </span>
                            <span data-no-translate="true">{game.wheelResult.targetName}</span>
                          </div>
                          <p className="text-sm font-black text-white leading-relaxed">
                            {game.wheelResult.challenge}
                          </p>
                        </div>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => sendGameAction('spin')}
                        className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-[#EC4899] via-[#A855F7] to-[#7C3AED] border border-pink-200/40 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-[0_3px_0_#581C87] active:translate-y-[1px] cursor-pointer"
                      >
                        <RotateCw size={15} />
                        <span>تدوير مرة أخرى</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
