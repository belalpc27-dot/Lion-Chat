import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Zap,
  ZapOff,
  Volume2,
  VolumeX,
  Music,
  Lock,
  Unlock,
  MessageCircle,
  Shield,
  Trash2,
  Gem,
  Hand,
  Settings,
  Upload,
  Play,
  Pause,
  Square,
  Gift,
  LogIn,
  Loader2,
} from 'lucide-react';
import { RoomPkBattle, RoomMusicState, RoomMusicTrack } from '../types.ts';
import { LuckyBagArtwork } from './LuckyBagArtwork.tsx';
import { useAppI18n } from '../utils/i18n.tsx';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';

type ActiveSubMenu = 'pk' | 'effects' | 'music' | 'welcome' | 'lock' | null;

interface RoomToolsModalProps {
  isOpen: boolean;
  onClose: () => void;
  canManage: boolean;
  isOwner: boolean;
  pkBattle: RoomPkBattle | null;
  allEmptySeatsLocked: boolean;
  micRequestsCount: number;
  isSpeakerMuted: boolean;
  disableEntranceEffects: boolean;
  disableGiftEffects: boolean;
  roomMusicState: RoomMusicState | null;
  roomMusicPlaylist: RoomMusicTrack[];
  isMusicUploading: boolean;
  localMusicMuted: boolean;
  hasRequestedMic: boolean;
  isOnSeat: boolean;
  onToggleSpeakerMute: () => void;
  onToggleEntranceEffects: () => void;
  onToggleGiftEffects: () => void;
  onUploadRoomMusic: (file: File) => void;
  onControlRoomMusic: (
    action: 'play' | 'pause' | 'seek' | 'select' | 'volume' | 'stop' | 'remove',
    opts?: { trackId?: string; positionSec?: number; volume?: number }
  ) => void;
  onToggleLocalMusicMute: () => void;
  isFloatingMusicDiscVisible?: boolean;
  onOpenMusicDisc?: () => void;
  onClearChat: () => void;
  onTriggerActivity: (type: 'dice' | 'wheel' | 'topic') => void;
  onStartPk: (durationSec: number) => void;
  onStopPk: () => void;
  onToggleLockAllSeats: () => void;
  onResetCharms: () => void;
  onOpenMicRequests: () => void;
  onRequestOrCancelMic: () => void;
  onSendWelcome: () => void;
  onOpenRoomProfile: () => void;
  onOpenEditRoom: () => void;
  onOpenLuckyBag: () => void;
}

const RoomToolsModalInner: React.FC<RoomToolsModalProps> = ({
  isOpen,
  onClose,
  canManage,
  isOwner,
  pkBattle,
  allEmptySeatsLocked,
  micRequestsCount,
  isSpeakerMuted,
  disableEntranceEffects,
  disableGiftEffects,
  roomMusicState,
  roomMusicPlaylist,
  isMusicUploading,
  localMusicMuted,
  hasRequestedMic,
  isOnSeat,
  onToggleSpeakerMute,
  onToggleEntranceEffects,
  onToggleGiftEffects,
  onUploadRoomMusic,
  onControlRoomMusic,
  onToggleLocalMusicMute,
  isFloatingMusicDiscVisible,
  onOpenMusicDisc,
  onClearChat,
  onTriggerActivity,
  onStartPk,
  onStopPk,
  onToggleLockAllSeats,
  onResetCharms,
  onOpenMicRequests,
  onRequestOrCancelMic,
  onSendWelcome,
  onOpenRoomProfile,
  onOpenEditRoom,
  onOpenLuckyBag,
}) => {
  const { dir } = useAppI18n();
  const [subMenu, setSubMenu] = useState<ActiveSubMenu>(null);
  const musicInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setSubMenu(null);
    }
  }, [isOpen]);

  const toggleSubMenu = (target: Exclude<ActiveSubMenu, null>) => {
    setSubMenu((prev) => (prev === target ? null : target));
  };

  const handlePkTileClick = () => {
    if (!canManage) {
      return;
    }
    toggleSubMenu('pk');
  };

  const handleCleanTileClick = () => {
    onClearChat();
    onClose();
  };

  const handleResetSupportTileClick = () => {
    if (!canManage) {
      return;
    }
    onResetCharms();
    onClose();
  };

  const handleEffectsTileClick = () => {
    toggleSubMenu('effects');
  };

  const handleSpeakerTileClick = () => {
    onToggleSpeakerMute();
  };

  const handleBackgroundTileClick = () => {
    onClose();
    if (isOwner) {
      onOpenEditRoom();
    } else {
      onOpenRoomProfile();
    }
  };

  const handleLockTileClick = () => {
    if (!canManage) {
      return;
    }
    if (isOwner) {
      toggleSubMenu('lock');
    } else {
      onToggleLockAllSeats();
      onClose();
    }
  };

  const handleMusicFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!canManage) {
      return;
    }
    onUploadRoomMusic(file);
  };

  const anyEffectsDisabled = disableEntranceEffects || disableGiftEffects;

  return (
    <AnimatePresence>
      {isOpen && (
        <SwipeBottomSheet
          isOpen={isOpen}
          onClose={onClose}
          dir={dir}
          showHandle
          overlayClassName="fixed inset-0 z-[75] flex items-end justify-center font-sans select-none"
          backdropClassName="fixed inset-0 bg-black/55"
          sheetStyle={{ paddingBottom: 'calc(1.75rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
          sheetClassName="relative z-10 w-full max-w-md rounded-t-[28px] bg-[#F7F6FB] border-t border-[#E5E0F3] px-4 pt-1 select-none max-h-[85dvh] overflow-y-auto"
        >
            <input
              ref={musicInputRef}
              type="file"
              accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac,.flac,.webm"
              className="hidden"
              onChange={handleMusicFileSelected}
            />

            {/* 4-Column RTL Grid matching reference screenshot */}
            <div className="grid grid-cols-4 gap-y-5 gap-x-2">
              {/* Row 1, Col 1 (Rightmost): PK */}
              <button
                type="button"
                onClick={handlePkTileClick}
                className={`flex flex-col items-center justify-start gap-2 group active:scale-95 transition-transform ${
                  canManage ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'
                }`}
              >
                <div
                  className={`relative w-[54px] h-[54px] rounded-[16px] overflow-hidden flex items-center justify-center border border-white/15 border-b-[3.5px] border-b-[#0B0914] shadow-[0_4px_12px_rgba(15,23,42,0.28),inset_0_1px_0_rgba(255,255,255,0.22)] ${
                    pkBattle?.active
                      ? 'ring-2 ring-rose-500 ring-offset-2 ring-offset-[#F7F6FB]'
                      : subMenu === 'pk'
                      ? 'ring-2 ring-[#7C3AED] ring-offset-2 ring-offset-[#F7F6FB]'
                      : ''
                  }`}
                  style={{
                    backgroundColor: '#1E1B2E',
                    backgroundImage:
                      'linear-gradient(45deg, rgba(255,255,255,0.06) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.06) 75%), linear-gradient(45deg, rgba(255,255,255,0.06) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.06) 75%)',
                    backgroundSize: '18px 18px',
                    backgroundPosition: '0 0, 9px 9px',
                  }}
                >
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(circle at 22% 52%, rgba(56,189,248,0.42), transparent 55%), radial-gradient(circle at 78% 52%, rgba(244,63,94,0.44), transparent 55%)',
                    }}
                  />
                  <span className="relative z-10 font-black italic text-[19px] tracking-tight leading-none flex items-center drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
                    <span className="text-[#38BDF8]">P</span>
                    <span className="text-[#FB7185] -mr-0.5">K</span>
                  </span>
                </div>
                <span className="text-[12px] font-semibold text-[#1B1333] leading-tight">PK</span>
              </button>

              {/* Row 1, Col 2: مسح */}
              <button
                type="button"
                onClick={handleCleanTileClick}
                className="flex flex-col items-center justify-start gap-2 cursor-pointer active:scale-95 transition-transform"
              >
                <div
                  className="w-[54px] h-[54px] rounded-full bg-gradient-to-b from-white to-[#F3EFFC] border border-white border-b-[3.5px] border-b-[#D8D0EC] text-[#1B1333] flex items-center justify-center shadow-[0_4px_10px_rgba(91,33,182,0.12),inset_0_1.5px_0_rgba(255,255,255,0.95)] transition-colors"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="w-[23px] h-[23px]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.85"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M19.5 4.5 14 10" />
                    <path d="M11 7.5 16.5 13l-2.2 2.2a2 2 0 0 1-1.1.55l-5.7.95a1 1 0 0 1-1.15-1.15l.95-5.7a2 2 0 0 1 .55-1.1L11 7.5Z" />
                    <path d="M9.5 10.5 13.5 14.5" />
                    <path d="M8.5 16.5 10 14.2" />
                    <path d="M11.5 16 12.6 14.4" />
                  </svg>
                </div>
                <span className="text-[12px] font-semibold text-[#1B1333] leading-tight">مسح</span>
              </button>

              {/* Row 1, Col 3: مؤثرات */}
              <button
                type="button"
                onClick={handleEffectsTileClick}
                className="flex flex-col items-center justify-start gap-2 cursor-pointer active:scale-95 transition-transform"
              >
                <div
                  className={`w-[54px] h-[54px] rounded-full bg-gradient-to-b from-white to-[#F3EFFC] border border-white border-b-[3.5px] border-b-[#D8D0EC] flex items-center justify-center shadow-[0_4px_10px_rgba(91,33,182,0.12),inset_0_1.5px_0_rgba(255,255,255,0.95)] transition-colors ${
                    anyEffectsDisabled ? 'text-amber-600' : 'text-[#1B1333]'
                  } ${subMenu === 'effects' ? 'ring-2 ring-[#7C3AED]' : ''}`}
                >
                  {anyEffectsDisabled ? (
                    <ZapOff size={22} strokeWidth={1.85} />
                  ) : (
                    <Zap size={22} strokeWidth={1.85} />
                  )}
                </div>
                <span className="text-[12px] font-semibold text-[#1B1333] leading-tight">
                  مؤثرات
                </span>
              </button>

              {/* Row 1, Col 4 (Leftmost): الصوت */}
              <button
                type="button"
                onClick={handleSpeakerTileClick}
                className="flex flex-col items-center justify-start gap-2 cursor-pointer active:scale-95 transition-transform"
              >
                <div
                  className={`w-[54px] h-[54px] rounded-full bg-gradient-to-b from-white to-[#F3EFFC] border border-white border-b-[3.5px] border-b-[#D8D0EC] flex items-center justify-center shadow-[0_4px_10px_rgba(91,33,182,0.12),inset_0_1.5px_0_rgba(255,255,255,0.95)] transition-colors ${
                    isSpeakerMuted ? 'text-rose-500 ring-2 ring-rose-400/75' : 'text-[#1B1333]'
                  }`}
                >
                  {isSpeakerMuted ? (
                    <VolumeX size={22} strokeWidth={1.85} />
                  ) : (
                    <Volume2 size={22} strokeWidth={1.85} />
                  )}
                </div>
                <span className={`text-[12px] font-semibold leading-tight ${isSpeakerMuted ? 'text-rose-600' : 'text-[#1B1333]'}`}>
                  {isSpeakerMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
                </span>
              </button>

              {/* Row 2, Col 1 (Rightmost): تصفير الدعم (Owner & Room Mods Only) */}
              {canManage && (
                <button
                  type="button"
                  onClick={handleResetSupportTileClick}
                  className="flex flex-col items-center justify-start gap-2 cursor-pointer active:scale-95 transition-transform"
                >
                  <div className="w-[54px] h-[54px] rounded-full bg-gradient-to-b from-white to-[#F3EFFC] border border-white border-b-[3.5px] border-b-[#D8D0EC] text-rose-600 flex items-center justify-center shadow-[0_4px_10px_rgba(91,33,182,0.12),inset_0_1.5px_0_rgba(255,255,255,0.95)] transition-colors">
                    <Gem size={22} strokeWidth={1.85} />
                  </div>
                  <span className="text-[12px] font-semibold text-[#1B1333] leading-tight">تصفير الدعم</span>
                </button>
              )}

              {/* Row 2, Col 2: الخلفية (Room Owner Only) */}
              {isOwner && (
                <button
                  type="button"
                  onClick={handleBackgroundTileClick}
                  className="flex flex-col items-center justify-start gap-2 cursor-pointer active:scale-95 transition-transform"
                >
                  <div className="w-[54px] h-[54px] rounded-full bg-gradient-to-b from-white to-[#F3EFFC] border border-white border-b-[3.5px] border-b-[#D8D0EC] text-[#1B1333] flex items-center justify-center shadow-[0_4px_10px_rgba(91,33,182,0.12),inset_0_1.5px_0_rgba(255,255,255,0.95)]">
                    <svg
                      viewBox="0 0 24 24"
                      className="w-[23px] h-[23px]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.85"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M8.5 5a3.5 3.5 0 0 0 7 0l3.8 1.6 1.7 3.6-2.8 1.4-1-2V19a1.5 1.5 0 0 1-1.5 1.5H8.3A1.5 1.5 0 0 1 6.8 19V9.6l-1 2L3 10.2l1.7-3.6L8.5 5Z" />
                      <path d="M13.5 13.5v2.6" />
                      <path d="M12.2 14.8h2.6" />
                    </svg>
                  </div>
                  <span className="text-[12px] font-semibold text-[#1B1333] leading-tight">
                    الخلفية
                  </span>
                </button>
              )}

              {/* Row 2, Col 3: الموسيقى */}
              <button
                type="button"
                onClick={() => {
                  if (onOpenMusicDisc) {
                    onOpenMusicDisc();
                    onClose();
                  } else {
                    toggleSubMenu('music');
                  }
                }}
                className="flex flex-col items-center justify-start gap-2 cursor-pointer active:scale-95 transition-transform"
              >
                <div
                  className={`relative w-[54px] h-[54px] rounded-full bg-gradient-to-b from-white to-[#F3EFFC] border border-white border-b-[3.5px] border-b-[#D8D0EC] flex items-center justify-center shadow-[0_4px_10px_rgba(91,33,182,0.12),inset_0_1.5px_0_rgba(255,255,255,0.95)] transition-colors ${
                    roomMusicState?.isPlaying || isFloatingMusicDiscVisible ? 'text-[#7C3AED]' : 'text-[#1B1333]'
                  } ${subMenu === 'music' || isFloatingMusicDiscVisible ? 'ring-2 ring-[#7C3AED]' : ''}`}
                >
                  <Music size={21} strokeWidth={1.85} />
                </div>
                <span className="text-[12px] font-semibold text-[#1B1333] leading-tight">
                  الموسيقى
                </span>
              </button>

              {/* Row 2, Col 4 (Leftmost): مرحباً */}
              <button
                type="button"
                onClick={() => toggleSubMenu('welcome')}
                className="flex flex-col items-center justify-start gap-2 cursor-pointer active:scale-95 transition-transform"
              >
                <div
                  className={`relative w-[54px] h-[54px] rounded-full bg-gradient-to-b from-white to-[#F3EFFC] border border-white border-b-[3.5px] border-b-[#D8D0EC] text-[#1B1333] flex items-center justify-center shadow-[0_4px_10px_rgba(91,33,182,0.12),inset_0_1.5px_0_rgba(255,255,255,0.95)] transition-colors ${
                    subMenu === 'welcome' ? 'ring-2 ring-[#7C3AED]' : ''
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="w-[23px] h-[23px]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M18.3 12.2V7.8a1.3 1.3 0 0 0-2.6 0v3.2" />
                    <path d="M15.7 11V5.6a1.3 1.3 0 0 0-2.6 0V11" />
                    <path d="M13.1 10.6V6.4a1.3 1.3 0 0 0-2.6 0v5.8" />
                    <path d="M10.5 12.2V9.2a1.3 1.3 0 0 0-2.6 0v5.1c0 3.2 2.4 5.7 5.5 5.7 3 0 4.9-2.2 4.9-5.3v-2.5Z" />
                    <path d="M5.2 9.4a4.5 4.5 0 0 1 2.1-3" />
                    <path d="M4.2 6.8a6.8 6.8 0 0 1 2.6-3.1" />
                  </svg>
                  {canManage && micRequestsCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F59E0B] text-white text-[10px] font-black flex items-center justify-center border-2 border-[#F7F6FB] tabular-nums">
                      {micRequestsCount}
                    </span>
                  )}
                </div>
                <span className="text-[12px] font-semibold text-[#1B1333] leading-tight">
                  مرحباً
                </span>
              </button>

              {/* Row 3, Col 1 (Rightmost): قفل الغرفة (Owner & Room Mods Only) */}
              {canManage && (
                <button
                  type="button"
                  onClick={handleLockTileClick}
                  className="flex flex-col items-center justify-start gap-2 cursor-pointer active:scale-95 transition-transform"
                >
                  <div
                    className={`w-[54px] h-[54px] rounded-full bg-gradient-to-b from-white to-[#F3EFFC] border border-white border-b-[3.5px] border-b-[#D8D0EC] flex items-center justify-center shadow-[0_4px_10px_rgba(91,33,182,0.12),inset_0_1.5px_0_rgba(255,255,255,0.95)] transition-colors ${
                      allEmptySeatsLocked ? 'text-amber-600' : 'text-[#1B1333]'
                    } ${subMenu === 'lock' ? 'ring-2 ring-[#7C3AED]' : ''}`}
                  >
                    {allEmptySeatsLocked ? (
                      <Unlock size={21} strokeWidth={1.85} />
                    ) : (
                      <Lock size={21} strokeWidth={1.85} />
                    )}
                  </div>
                  <span className="text-[12px] font-semibold text-[#1B1333] leading-tight">
                    قفل الغرفة
                  </span>
                </button>
              )}

              {/* Row 3, Col 2: حقيبة الحظ */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLuckyBag();
                }}
                className="flex flex-col items-center justify-start gap-2 cursor-pointer active:scale-95 transition-transform"
              >
                <div className="w-[54px] h-[54px] rounded-[16px] bg-gradient-to-b from-white to-[#FFFBEB] flex items-center justify-center shadow-[0_4px_12px_rgba(249,115,22,0.2),inset_0_1.5px_0_rgba(255,255,255,0.95)] border border-amber-200/80 border-b-[3.5px] border-b-amber-300">
                  <LuckyBagArtwork size={46} withCoins />
                </div>
                <span className="text-[12px] font-semibold text-[#1B1333] leading-tight">
                  حقيبة الحظ
                </span>
              </button>
            </div>

            {/* Expandable Context Action Bar */}
            <AnimatePresence mode="wait">
              {subMenu && (
                <motion.div
                  key={subMenu}
                  initial={{ opacity: 0, height: 0, marginTop: 0 }}
                  animate={{ opacity: 1, height: 'auto', marginTop: 18 }}
                  exit={{ opacity: 0, height: 0, marginTop: 0 }}
                  transition={{ duration: 0.16 }}
                  className="overflow-hidden"
                >
                  <div className="rounded-2xl bg-white p-3.5 shadow-[0_2px_12px_rgba(124,58,237,0.06)] border border-[#E5E0F3]">
                    {/* Effects Sub-Menu: Exact 2 options (Entrance Effects & Gift Effects) */}
                    {subMenu === 'effects' && (
                      <div className="space-y-2.5">
                        <span className="text-xs font-bold text-[#1B1333] block">
                          إعدادات المؤثرات داخل الغرفة
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onToggleEntranceEffects();
                            }}
                            className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                              disableEntranceEffects
                                ? 'bg-rose-50 border-rose-200 text-rose-700'
                                : 'bg-[#7C3AED] border-[#7C3AED] text-white'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <LogIn size={15} />
                              <span>مؤثرات الدخوليات</span>
                            </div>
                            <span className="text-[10px] font-semibold opacity-85">
                              {disableEntranceEffects ? 'مطفأة (اضغط للتشغيل)' : 'شغّالة (اضغط للإطفاء)'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onToggleGiftEffects();
                            }}
                            className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                              disableGiftEffects
                                ? 'bg-rose-50 border-rose-200 text-rose-700'
                                : 'bg-[#7C3AED] border-[#7C3AED] text-white'
                            }`}
                          >
                            <div className="flex items-center gap-1.5">
                              <Gift size={15} />
                              <span>مؤثرات الهدايا</span>
                            </div>
                            <span className="text-[10px] font-semibold opacity-85">
                              {disableGiftEffects ? 'مطفأة (اضغط للتشغيل)' : 'شغّالة (اضغط للإطفاء)'}
                            </span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Room Music Sub-Menu: Seated users upload & broadcast, listeners view/mute */}
                    {subMenu === 'music' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Music size={15} className="text-[#1B1333]" />
                            <span className="text-xs font-bold text-[#1B1333]">
                              موسيقى الغرفة المشتركة
                            </span>
                          </div>
                          {canManage && (
                            <button
                              type="button"
                              disabled={isMusicUploading}
                              onClick={() => musicInputRef.current?.click()}
                              className="h-9 px-3 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-60 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
                            >
                              {isMusicUploading ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <Upload size={14} />
                              )}
                              <span>{isMusicUploading ? 'جاري التجهيز...' : 'اختيار من جهازك'}</span>
                            </button>
                          )}
                        </div>

                        {!canManage && (
                          <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-3 py-2.5 text-[11px] font-semibold text-amber-800">
                            تشغيل الموسيقى متاح فقط لصاحب الغرفة والمشرفين.
                          </div>
                        )}

                        {roomMusicState ? (
                          <div className="rounded-xl bg-[#F7F6FB] border border-[#E5E0F3] p-3 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-[#1B1333] truncate">
                                  {roomMusicState.title}
                                </p>
                                <p className="text-[10px] font-medium text-[#5B507A] mt-0.5">
                                  {roomMusicState.isPlaying
                                    ? `يُشغّل الآن للجميع • بواسطة ${roomMusicState.addedByName}`
                                    : `متوقف مؤقتاً • بواسطة ${roomMusicState.addedByName}`}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {canManage ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onControlRoomMusic(
                                          roomMusicState.isPlaying ? 'pause' : 'play'
                                        )
                                      }
                                      className="w-10 h-10 rounded-xl bg-[#7C3AED] text-white flex items-center justify-center hover:bg-[#6D28D9] cursor-pointer"
                                      title={roomMusicState.isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                                    >
                                      {roomMusicState.isPlaying ? (
                                        <Pause size={16} />
                                      ) : (
                                        <Play size={16} />
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onControlRoomMusic('stop')}
                                      className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center hover:bg-rose-100 cursor-pointer"
                                      title="إيقاف نهائي"
                                    >
                                      <Square size={15} />
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={onToggleLocalMusicMute}
                                    className={`h-10 px-3 rounded-xl text-[11px] font-bold flex items-center gap-1.5 cursor-pointer ${
                                      localMusicMuted
                                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                        : 'bg-[#7C3AED] text-white'
                                    }`}
                                  >
                                    {localMusicMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                                    <span>{localMusicMuted ? 'تشغيل عندي' : 'كتم عندي'}</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {canManage && (
                              <div className="flex items-center gap-2.5 pt-1">
                                <Volume2 size={14} className="text-[#5B507A] shrink-0" />
                                <input
                                  type="range"
                                  min={0.1}
                                  max={1}
                                  step={0.05}
                                  value={typeof roomMusicState.volume === 'number' ? roomMusicState.volume : 0.5}
                                  onChange={(e) =>
                                    onControlRoomMusic('volume', { volume: Number(e.target.value) })
                                  }
                                  className="w-full accent-[#7C3AED] cursor-pointer"
                                />
                              </div>
                            )}
                          </div>
                        ) : (
                          canManage && (
                            <p className="text-[11px] text-[#5B507A] text-center py-1">
                              اختر مقطعاً صوتياً من جهازك لإضافته وتشغيله في الغرفة ليسمعه الجميع بنقاء.
                            </p>
                          )
                        )}

                        {canManage && roomMusicPlaylist.length > 0 && (
                          <div className="space-y-1.5 pt-1 border-t border-[#EEEAF8]">
                            <span className="text-[11px] font-bold text-[#5B507A] block">
                              قائمة التشغيل المؤقتة
                            </span>
                            <div className="space-y-1 max-h-32 overflow-y-auto">
                              {roomMusicPlaylist.map((trk) => {
                                const isCurrent = roomMusicState?.trackId === trk.trackId;
                                return (
                                  <div
                                    key={trk.trackId}
                                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-xs ${
                                      isCurrent
                                        ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
                                        : 'bg-[#F7F6FB] text-[#1B1333] border-[#E5E0F3]'
                                    }`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onControlRoomMusic('select', { trackId: trk.trackId })
                                      }
                                      className="flex-1 text-start font-bold truncate flex items-center gap-1.5 cursor-pointer"
                                    >
                                      <Play size={12} className="shrink-0" />
                                      <span className="truncate" data-no-translate="true">{trk.title}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onControlRoomMusic('remove', { trackId: trk.trackId })
                                      }
                                      className={`p-1 rounded-lg cursor-pointer ${
                                        isCurrent
                                          ? 'text-slate-200 hover:text-white'
                                          : 'text-slate-400 hover:text-rose-600'
                                      }`}
                                      title="حذف المقطع"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {subMenu === 'pk' && (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#1B1333]">
                            {pkBattle?.active ? 'تحدي PK جاري الآن' : 'اختر مدة تحدي PK للغرفة'}
                          </span>
                          {pkBattle?.active && (
                            <button
                              type="button"
                              onClick={() => {
                                onStopPk();
                                onClose();
                              }}
                              className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-600 text-xs font-bold hover:bg-rose-100 cursor-pointer"
                            >
                              إنهاء التحدي
                            </button>
                          )}
                        </div>
                        {!pkBattle?.active && (
                          <div className="grid grid-cols-3 gap-2">
                            {[
                              { sec: 120, label: 'دقيقتان' },
                              { sec: 180, label: '3 دقائق' },
                              { sec: 300, label: '5 دقائق' },
                            ].map((opt) => (
                              <button
                                key={opt.sec}
                                type="button"
                                onClick={() => {
                                  onStartPk(opt.sec);
                                  onClose();
                                }}
                                className="h-11 rounded-xl bg-[#7C3AED] text-white text-xs font-bold hover:bg-[#6D28D9] active:scale-95 transition-transform cursor-pointer"
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}


                    {subMenu === 'welcome' && (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onSendWelcome();
                            onClose();
                          }}
                          className="h-11 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <MessageCircle size={15} />
                          <span>إرسال تحية ترحيب</span>
                        </button>
                        {canManage ? (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenMicRequests();
                            }}
                            className="h-11 rounded-xl bg-[#F5F3FF] hover:bg-[#EDE9FE] text-[#5B21B6] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Hand size={15} />
                            <span>طلبات المايك ({micRequestsCount})</span>
                          </button>
                        ) : !isOnSeat ? (
                          <button
                            type="button"
                            onClick={() => {
                              onRequestOrCancelMic();
                              onClose();
                            }}
                            className="h-11 rounded-xl bg-[#F5F3FF] hover:bg-[#EDE9FE] text-[#5B21B6] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Hand size={15} />
                            <span>{hasRequestedMic ? 'إلغاء طلب المايك' : 'طلب المايك'}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenRoomProfile();
                            }}
                            className="h-11 rounded-xl bg-[#F5F3FF] hover:bg-[#EDE9FE] text-[#1B1333] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Shield size={15} />
                            <span>الحاضرون بالغرفة</span>
                          </button>
                        )}
                      </div>
                    )}

                    {subMenu === 'lock' && (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onToggleLockAllSeats();
                            onClose();
                          }}
                          className="h-11 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          {allEmptySeatsLocked ? <Unlock size={15} /> : <Lock size={15} />}
                          <span>
                            {allEmptySeatsLocked ? 'فتح جميع المقاعد' : 'قفل المقاعد الفارغة'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenEditRoom();
                          }}
                          className="h-11 rounded-xl bg-[#F5F3FF] hover:bg-[#EDE9FE] text-[#1B1333] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Settings size={15} />
                          <span>كلمة مرور الغرفة</span>
                        </button>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
        </SwipeBottomSheet>
      )}
    </AnimatePresence>
  );
};

export const RoomToolsModal = React.memo(RoomToolsModalInner);
