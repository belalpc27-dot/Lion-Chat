import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mic, MicOff, Phone, PhoneOff } from 'lucide-react';
import { useAppI18n } from '../utils/i18n.tsx';

export interface ActivePrivateCallState {
  peerId: number;
  peerName: string;
  peerAvatar: string;
  status: 'outgoing' | 'incoming' | 'connected';
  startedAt?: number;
  isMuted: boolean;
  elapsedSec: number;
}

interface PrivateVoiceCallOverlayProps {
  call: ActivePrivateCallState | null;
  onAccept: () => void;
  onRejectOrEnd: () => void;
  onToggleMute: () => void;
}

export const PrivateVoiceCallOverlay: React.FC<PrivateVoiceCallOverlayProps> = ({
  call,
  onAccept,
  onRejectOrEnd,
  onToggleMute,
}) => {
  const { dir } = useAppI18n();
  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <AnimatePresence>
      {call && (
        <motion.div
          initial={{ opacity: 0, y: -24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -24 }}
          className="fixed top-3 inset-x-3 max-w-md mx-auto z-[160] select-none font-sans"
          dir={dir}
        >
          <div className="rounded-3xl bg-[#140F26] border border-[#8B5CF6]/55 p-3.5 shadow-[0_14px_38px_rgba(13,10,24,0.65)] flex items-center justify-between gap-3 text-white">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                <img
                  src={call.peerAvatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'}
                  alt={call.peerName}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-2xl object-cover border-2 border-[#A78BFA]"
                />
                {call.status !== 'connected' && (
                  <span className="absolute -top-1 -end-1 w-3.5 h-3.5 rounded-full bg-emerald-400 animate-ping" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-black truncate" data-no-translate="true">{call.peerName}</div>
                <div className="text-[11px] font-bold text-[#DDD6FE] tabular-nums">
                  {call.status === 'incoming'
                    ? 'مكالمة صوتية واردة...'
                    : call.status === 'outgoing'
                    ? 'جاري الاتصال...'
                    : `متصل · ${formatTime(call.elapsedSec)}`}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {call.status === 'incoming' ? (
                <>
                  <button
                    type="button"
                    onClick={onAccept}
                    className="w-11 h-11 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center shadow-md cursor-pointer active:scale-95 transition-transform"
                    title="رد"
                  >
                    <Phone size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={onRejectOrEnd}
                    className="w-11 h-11 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-md cursor-pointer active:scale-95 transition-transform"
                    title="رفض"
                  >
                    <PhoneOff size={18} />
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onToggleMute}
                    className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                      call.isMuted ? 'bg-amber-500 text-white' : 'bg-white/15 text-white hover:bg-white/25'
                    }`}
                    title={call.isMuted ? 'إلغاء الكتم' : 'كتم المايك'}
                  >
                    {call.isMuted ? <MicOff size={17} /> : <Mic size={17} />}
                  </button>
                  <button
                    type="button"
                    onClick={onRejectOrEnd}
                    className="w-11 h-11 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-md cursor-pointer active:scale-95 transition-transform"
                    title="إنهاء المكالمة"
                  >
                    <PhoneOff size={18} />
                  </button>
                </>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
