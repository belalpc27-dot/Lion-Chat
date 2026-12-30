import React, { useEffect, useState } from 'react';
import { Swords, X, Crown } from 'lucide-react';
import { RoomPkBattle } from '../types.ts';
import { useAppI18n } from '../utils/i18n.tsx';

interface RoomPkBannerProps {
  pkBattle: RoomPkBattle | null;
  maxSeats: number;
  canManage: boolean;
  onStopPk: () => void;
}

export const RoomPkBanner: React.FC<RoomPkBannerProps> = ({
  pkBattle,
  maxSeats,
  canManage,
  onStopPk,
}) => {
  const { dir } = useAppI18n();
  const [remainingSec, setRemainingSec] = useState(0);

  useEffect(() => {
    if (!pkBattle?.active || !pkBattle.endsAt) {
      setRemainingSec(0);
      return;
    }
    const update = () => {
      const diff = Math.max(0, Math.ceil((pkBattle.endsAt - Date.now()) / 1000));
      setRemainingSec(diff);
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [pkBattle?.active, pkBattle?.endsAt]);

  if (!pkBattle?.active || remainingSec <= 0) return null;

  const red = Math.max(0, Number(pkBattle.redScore) || 0);
  const blue = Math.max(0, Number(pkBattle.blueScore) || 0);
  const total = red + blue;
  const redPct = total === 0 ? 50 : Math.min(92, Math.max(8, Math.round((red / total) * 100)));
  const halfSeats = Math.ceil((maxSeats || 10) / 2);

  const mins = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const secs = String(remainingSec % 60).padStart(2, '0');

  return (
    <div
      className="mx-3 mt-1.5 mb-0.5 rounded-2xl bg-black/88 border border-amber-400/35 px-3 py-2 shadow-lg relative z-10"
      dir={dir}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="inline-flex items-center gap-1 text-[10px] font-black text-rose-300">
            {red > blue && <Crown size={11} className="text-amber-300" />}
            <span>الأحمر (1-{halfSeats})</span>
          </span>
          <span className="text-xs font-black text-white tabular-nums">
            {red.toLocaleString('en-US')}
          </span>
        </div>

        <div className="flex items-center gap-1.5 bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 rounded-full shrink-0">
          <Swords size={11} className="text-amber-300" />
          <span className="text-[10px] font-black text-amber-200 font-mono tabular-nums">
            {mins}:{secs}
          </span>
          {canManage && (
            <button
              type="button"
              onClick={onStopPk}
              title="إنهاء التحدي"
              className="text-red-300 hover:text-white cursor-pointer ms-0.5"
            >
              <X size={11} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-xs font-black text-white tabular-nums">
            {blue.toLocaleString('en-US')}
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-black text-sky-300">
            <span>الأزرق ({halfSeats + 1}-{maxSeats || 10})</span>
            {blue > red && <Crown size={11} className="text-amber-300" />}
          </span>
        </div>
      </div>

      <div className="w-full h-2.5 rounded-full overflow-hidden bg-sky-600/80 border border-white/15 relative flex">
        <div
          className="h-full bg-gradient-to-l from-rose-500 via-red-500 to-amber-500 transition-all duration-500"
          style={{ width: `${redPct}%` }}
        />
        <div
          className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_8px_#fff] transition-all duration-500"
          style={{ right: `calc(${redPct}% - 5px)` }}
        />
      </div>
    </div>
  );
};
