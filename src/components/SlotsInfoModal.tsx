import React from 'react';
import { PAYTABLE_ENTRIES, SlotSymbol3D } from './SlotsSymbols3D.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

export type SlotsInfoTab = 'paytable' | 'probabilities' | 'rules';

interface SlotsInfoModalProps {
  isOpen: boolean;
  activeTab: SlotsInfoTab;
  onChangeTab: (tab: SlotsInfoTab) => void;
  onClose: () => void;
}

const CornerFiligree: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 48 48"
    className={`w-9 h-9 pointer-events-none select-none ${className}`}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="slots-corner-gold" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFF7B2" />
        <stop offset="45%" stopColor="#FACC15" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
    </defs>
    <path
      d="M4 4 H30 C23 4, 19 8, 19 14 C19 18, 22 20, 25 19 C23 23, 18 24, 14 21 C11 19, 10 23, 12 27 C8 25, 4 29, 4 35 Z"
      fill="url(#slots-corner-gold)"
      stroke="#78350F"
      strokeWidth="1.2"
    />
    <circle cx="11" cy="11" r="3" fill="#FFFBEB" />
    <circle cx="24" cy="10" r="2" fill="#FDE047" />
    <circle cx="10" cy="24" r="2" fill="#FDE047" />
  </svg>
);

export const SlotsInfoModal: React.FC<SlotsInfoModalProps> = ({
  isOpen,
  activeTab,
  onChangeTab,
  onClose,
}) => {
  const { dir } = useAppI18n();
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center p-3.5 bg-black/68"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[392px] rounded-xl p-[5px] shadow-[0_24px_65px_rgba(0,0,0,0.85),0_0_32px_rgba(250,204,21,0.28)]"
        style={{
          background:
            'linear-gradient(135deg, #FEF08A 0%, #F59E0B 26%, #B45309 50%, #FDE047 76%, #CA8A04 100%)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Ornate 4 corner gold flourishes matching screenshots */}
        <CornerFiligree className="absolute -top-2 -left-2 z-20" />
        <CornerFiligree className="absolute -top-2 -right-2 z-20 scale-x-[-1]" />
        <CornerFiligree className="absolute -bottom-2 -left-2 z-20 scale-y-[-1]" />
        <CornerFiligree className="absolute -bottom-2 -right-2 z-20 scale-[-1]" />

        {/* Inner navy-indigo carved modal body */}
        <div
          className="relative rounded-[9px] border-2 border-[#92400E]/80 px-3 pt-3 pb-3.5 flex flex-col justify-between overflow-hidden"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, #241098 0%, #100B6B 52%, #06043A 100%)',
          }}
        >
          {/* Top navigation tabs for switching between the 3 exact modal screens */}
          <div
            dir={dir}
            className="grid grid-cols-3 gap-1.5 mb-2.5 p-1 rounded-lg bg-[#05032B]/75 border border-[#FACC15]/30"
          >
            <button
              type="button"
              onClick={() => onChangeTab('paytable')}
              className={`py-1.5 px-2 rounded-md text-[11px] font-black whitespace-nowrap transition-all cursor-pointer ${
                activeTab === 'paytable'
                  ? 'bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#1A0838] shadow-[0_2px_8px_rgba(250,204,21,0.4)]'
                  : 'text-indigo-200 hover:text-white hover:bg-white/10'
              }`}
            >
              جدول المضاعفات
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('probabilities')}
              className={`py-1.5 px-2 rounded-md text-[11px] font-black whitespace-nowrap transition-all cursor-pointer ${
                activeTab === 'probabilities'
                  ? 'bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#1A0838] shadow-[0_2px_8px_rgba(250,204,21,0.4)]'
                  : 'text-indigo-200 hover:text-white hover:bg-white/10'
              }`}
            >
              الاحتمالات
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('rules')}
              className={`py-1.5 px-2 rounded-md text-[11px] font-black whitespace-nowrap transition-all cursor-pointer ${
                activeTab === 'rules'
                  ? 'bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#1A0838] shadow-[0_2px_8px_rgba(250,204,21,0.4)]'
                  : 'text-indigo-200 hover:text-white hover:bg-white/10'
              }`}
            >
              كيفية اللعب
            </button>
          </div>

          {/* Content Area */}
          {activeTab === 'paytable' && (
            <div
              dir="ltr"
              className="grid grid-cols-2 rounded-md border border-indigo-400/15 bg-[#080545]/55 overflow-hidden"
            >
              {PAYTABLE_ENTRIES.map((entry, idx) => (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between px-2.5 py-[6px] border-b border-indigo-400/15 ${
                    idx % 2 === 0 ? 'border-r border-indigo-400/15' : ''
                  }`}
                >
                  <div className="flex items-center gap-0.5 shrink-0">
                    {entry.symbols.map((sym, sIdx) => (
                      <SlotSymbol3D key={`${entry.id}-${sIdx}`} symbol={sym} className="w-[24px] h-[24px]" />
                    ))}
                  </div>
                  <span className="font-black text-[15px] tracking-tight text-[#FDE047] tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                    x{entry.multiplier}
                  </span>
                </div>
              ))}
              {/* Empty 18th cell to keep the 9x2 table symmetrical */}
              <div className="border-b border-indigo-400/15" />
            </div>
          )}

          {activeTab === 'probabilities' && (
            <div
              dir="ltr"
              className="grid grid-cols-2 rounded-md border border-indigo-400/15 bg-[#080545]/55 overflow-hidden"
            >
              {PAYTABLE_ENTRIES.map((entry, idx) => (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between px-2 py-[6.5px] border-b border-indigo-400/15 ${
                    idx % 2 === 0 ? 'border-r border-indigo-400/15' : ''
                  }`}
                >
                  <div className="flex items-center gap-[1px] shrink-0">
                    {entry.symbols.map((sym, sIdx) => (
                      <SlotSymbol3D key={`${entry.id}-prob-${sIdx}`} symbol={sym} className="w-[21px] h-[21px]" />
                    ))}
                  </div>
                  <span className="font-bold text-[11px] text-[#FEF3C7] tabular-nums whitespace-nowrap">
                    {entry.probabilityText}
                  </span>
                </div>
              ))}
              <div className="border-b border-indigo-400/15" />
            </div>
          )}

          {activeTab === 'rules' && (
            <div
              dir={dir}
              className="px-2.5 py-3 text-start space-y-4 text-indigo-100/95 leading-[1.7] max-h-[385px] overflow-y-auto"
            >
              <h3 className="text-[18px] font-black text-[#FDE047]">كيفية اللعب</h3>

              <p className="text-[14.5px] font-medium">
                باستثناء الظروف الخاصة، إذا قمت بتوصيل خطين أو أكثر من اليسار إلى اليمين، فسوف تفوز.
              </p>

              <p className="text-[14.5px] font-medium">
                إذا انقطع الخط من اليسار إلى اليمين، فلن تفوز.
              </p>

              <p className="text-[14.5px] font-medium">
                عندما تفوز بجائزة، انظر أولاً إلى جدول المضاعفات، وستجد مضاعفًا فائزًا مطابقًا.
              </p>

              <p className="text-[14.5px] font-bold text-[#FEF08A]">
                صيغة الحساب المحددة هي: الرهان * المضاعف = مبلغ الربح
              </p>

              <p className="text-[13.5px] font-medium text-indigo-200/85 pt-2 border-t border-indigo-400/20">
                ملاحظة: قد يتقلب الاحتمال الفعلي في اللعبة تبعًا لعوامل مختلفة. وكلما زاد عدد الجولات،
                اقترب الاحتمال من هذه الصيغة.
              </p>
            </div>
          )}

          {/* Glossy 3D Pink Pill Button + 2.3.6 Version */}
          <div className="relative mt-4 mb-1 flex items-center justify-center">
            <button
              type="button"
              onClick={onClose}
              className="relative px-10 py-2.5 rounded-full border-[2.5px] border-[#FDE047] shadow-[0_6px_18px_rgba(219,39,119,0.5),inset_0_2px_0_rgba(255,255,255,0.65)] active:translate-y-[1.5px] transition-transform cursor-pointer overflow-hidden"
              style={{
                background: 'linear-gradient(180deg, #F472B6 0%, #DB2777 52%, #9D174D 100%)',
              }}
            >
              {/* Top glossy highlight reflection */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-3 top-[3px] h-[42%] rounded-full bg-gradient-to-b from-white/55 to-white/5"
              />
              <span className="relative z-10 text-white font-black text-[18px] drop-shadow-[0_1.5px_2px_rgba(80,7,36,0.75)]">
                العودة إلى اللعبة
              </span>
            </button>

            <span
              dir="ltr"
              className="absolute bottom-0 right-1 text-[11px] font-bold text-white/80 tabular-nums"
            >
              2.3.6
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
