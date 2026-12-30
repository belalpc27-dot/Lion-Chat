import React from 'react';
import {
  SKY_THRONE_SYMBOLS,
  SKY_THRONE_ASSETS,
  SCATTER_PAYOUTS,
  FREE_SPINS_AWARD,
  FREE_SPINS_RETRIGGER,
  BUY_FREE_SPINS_MULT,
  formatExactNum,
} from './SkyThroneConfig.ts';

export type SkyThroneInfoTab = 'paytable' | 'rules' | 'probabilities';

interface SkyThroneInfoModalProps {
  isOpen: boolean;
  tab: SkyThroneInfoTab;
  onChangeTab: (tab: SkyThroneInfoTab) => void;
  onClose: () => void;
  baseBet: number;
}

export const SkyThroneInfoModal: React.FC<SkyThroneInfoModalProps> = ({
  isOpen,
  onClose,
  baseBet,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[210] flex items-center justify-center bg-black/82 p-3"
      onClick={onClose}
    >
      {/* Ornate Carved 24K Gold Frame matching the royal blue rules modal style */}
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[390px] h-[78dvh] max-h-[680px] rounded-[14px] p-[5px] shadow-[0_24px_60px_rgba(0,0,0,0.9),0_0_28px_rgba(250,204,21,0.3)] flex flex-col"
        style={{
          background:
            'linear-gradient(145deg, #FEF08A 0%, #D97706 20%, #FDE047 50%, #92400E 80%, #FACC15 100%)',
        }}
      >
        {/* Decorative Gold Corner Caps */}
        <div className="pointer-events-none absolute -top-1.5 -left-1.5 w-5 h-5 rounded-tl-[8px] border-t-4 border-l-4 border-[#FEF08A]" />
        <div className="pointer-events-none absolute -top-1.5 -right-1.5 w-5 h-5 rounded-tr-[8px] border-t-4 border-r-4 border-[#FEF08A]" />
        <div className="pointer-events-none absolute -bottom-1.5 -left-1.5 w-5 h-5 rounded-bl-[8px] border-b-4 border-l-4 border-[#FEF08A]" />
        <div className="pointer-events-none absolute -bottom-1.5 -right-1.5 w-5 h-5 rounded-br-[8px] border-b-4 border-r-4 border-[#FEF08A]" />

        {/* Royal Sapphire Blue Inner Surface */}
        <div
          className="relative w-full h-full rounded-[10px] overflow-hidden flex flex-col border border-[#451A03]/70"
          style={{
            background:
              'linear-gradient(180deg, #102B8A 0%, #0D2370 52%, #0A1B57 100%)',
          }}
        >
          {/* Scrollable Complete Rules Body */}
          <div className="flex-1 overflow-y-auto px-3.5 pt-4 pb-20 space-y-5 text-white">
            {/* Title */}
            <div className="text-center">
              <h3 className="text-[17px] font-black text-[#FEF08A] drop-shadow">
                1. الرموز والعوائد
              </h3>
              <p className="text-[11px] font-bold text-blue-100/80 mt-0.5 tabular-nums">
                الرهان الأساسي الحالي: {formatExactNum(baseBet)}
              </p>
            </div>

            {/* Centered Scatter Showcase Card */}
            <div className="flex justify-center">
              <div className="w-[148px] rounded-xl bg-white/[0.06] border border-white/10 px-3 py-2.5 flex flex-col items-center">
                <img
                  src={SKY_THRONE_ASSETS.scatter}
                  alt="بوابة العرش SCATTER"
                  className="w-20 h-20 object-contain drop-shadow-[0_4px_12px_rgba(253,224,71,0.65)]"
                />
                <span className="text-[12px] font-black tracking-wide text-[#FEF08A] mt-0.5">
                  SCATTER
                </span>
                <div
                  dir="ltr"
                  className="w-full mt-1.5 space-y-0.5 text-[12px] font-black tabular-nums px-2"
                >
                  <div className="flex items-center justify-between text-white">
                    <span>≥6</span>
                    <span className="text-[#FDE047]">x {SCATTER_PAYOUTS[6]}</span>
                  </div>
                  <div className="flex items-center justify-between text-white">
                    <span>5</span>
                    <span className="text-[#FDE047]">x {SCATTER_PAYOUTS[5]}</span>
                  </div>
                  <div className="flex items-center justify-between text-white">
                    <span>4</span>
                    <span className="text-[#FDE047]">x {SCATTER_PAYOUTS[4]}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 3x3 Paytable Grid matching exact screenshot numbers */}
            <div className="grid grid-cols-3 gap-2">
              {SKY_THRONE_SYMBOLS.map((sym) => (
                <div
                  key={sym.id}
                  className="rounded-xl bg-white/[0.06] border border-white/10 px-2 py-2.5 flex flex-col items-center"
                >
                  <img
                    src={sym.sprite}
                    alt={sym.nameAr}
                    className="w-14 h-14 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)]"
                  />
                  <div
                    dir="ltr"
                    className="w-full mt-2 space-y-0.5 text-[10.5px] font-black tabular-nums"
                  >
                    <div className="flex items-center justify-between text-white">
                      <span className="text-blue-100/90">12-30</span>
                      <span className="text-[#FDE047]">x {sym.payouts[2]}</span>
                    </div>
                    <div className="flex items-center justify-between text-white">
                      <span className="text-blue-100/90">10-11</span>
                      <span className="text-[#FDE047]">x {sym.payouts[1]}</span>
                    </div>
                    <div className="flex items-center justify-between text-white">
                      <span className="text-blue-100/90">8-9</span>
                      <span className="text-[#FDE047]">x {sym.payouts[0]}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="text-center text-[13px] font-bold text-blue-50/95 space-y-2 leading-relaxed">
              <p>تظهر رموز SCATTER على جميع البكرات.</p>
              <p>تمنح رموز SCATTER الجوائز في أي موضع على الشاشة.</p>
            </div>

            {/* Section 2: Tumble */}
            <section className="space-y-2 pt-2 border-t border-white/15">
              <h4 className="text-[16px] font-black text-[#FEF08A] text-center">
                2. ميزة التتابع
              </h4>
              <p className="text-[13px] font-bold text-blue-50/95 leading-relaxed text-center">
                بعد كل تدوير، تُزال جميع الرموز الفائزة وفقاً لجدول العوائد. تسقط الرموز المتبقية إلى أسفل الشاشة، وتُستبدل المواضع الفارغة برموز جديدة تسقط من الأعلى.
              </p>
              <p className="text-[13px] font-bold text-blue-50/95 leading-relaxed text-center">
                يستمر التتابع بعد كل تصفية، حتى لا تظهر أي مجموعات فائزة أخرى. لا يوجد حد لعدد التتابعات.
              </p>
              <p className="text-[13px] font-bold text-blue-50/95 leading-relaxed text-center">
                عند توقف ظهور الرموز الفائزة، يُمنح اللاعب إجمالي الأرباح المحققة.
              </p>
            </section>

            {/* Section 3: Multiplier Orbs */}
            <section className="space-y-3 pt-2 border-t border-white/15">
              <h4 className="text-[16px] font-black text-[#FEF08A] text-center">
                3. رموز المضاعف
              </h4>
              <div className="grid grid-cols-4 gap-1.5 items-center justify-items-center py-1">
                {(['green', 'blue', 'purple', 'gold'] as const).map((tier) => (
                  <img
                    key={tier}
                    src={SKY_THRONE_ASSETS.orbs[tier]}
                    alt={`كرة مضاعف ${tier}`}
                    className="w-full max-w-[74px] h-12 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)]"
                  />
                ))}
              </div>
              <p className="text-[13px] font-bold text-blue-50/95 leading-relaxed text-center">
                تظهر على جميع البكرات وقد تظهر بشكل عشوائي أثناء الدورات والتتابعات في اللعبة الأساسية والدورات المجانية.
              </p>
              <p className="text-[13px] font-bold text-blue-50/95 leading-relaxed text-center" dir="rtl">
                في كل مرة يظهر فيها رمز المضاعف، تتراوح قيمته عشوائياً بين{' '}
                <span dir="ltr" className="text-[#FDE047] font-black tabular-nums">
                  x2, x3, x4, x5, x6, x8, x10, x12, x15, x20, x25, x50, x100, x250, x500
                </span>
                .
              </p>
              <p className="text-[13px] font-bold text-blue-50/95 leading-relaxed text-center">
                في نهاية الدوران، وفي حال الفوز، تُجمع قيم جميع رموز المضاعف على الشاشة، وتُضرب إجمالي أرباح هذا الدوران بالقيمة النهائية.
              </p>
              <p className="text-[13px] font-bold text-blue-50/95 leading-relaxed text-center">
                أثناء وضع الدورات المجانية، وفي حال الفوز، تُجمع قيم جميع رموز المضاعف على الشاشة إلى المضاعف الإجمالي، وتُضرب الأرباح بالقيمة النهائية حتى انتهاء الدورات المجانية.
              </p>
            </section>

            {/* Section 4: Free Spins Rules */}
            <section className="space-y-2 pt-2 border-t border-white/15">
              <h4 className="text-[16px] font-black text-[#FEF08A] text-center">
                4. قواعد الدورات المجانية
              </h4>
              <p className="text-[13px] font-bold text-blue-50/95 leading-relaxed text-center">
                عند ظهور 4 رموز SCATTER أو أكثر في أي مكان على الشاشة، تُفعّل ميزة الدورات المجانية وتمنحك {FREE_SPINS_AWARD} دورة مجانية.
              </p>
              <p className="text-[13px] font-bold text-blue-50/95 leading-relaxed text-center">
                أثناء الدورات المجانية، في كل مرة يظهر فيها رمز المضاعف ويتم ربح جائزة، ستتم إضافة قيمة المضاعف إلى إجمالي المضاعف.
              </p>
              <p className="text-[13px] font-bold text-blue-50/95 leading-relaxed text-center">
                طوال الجولة، في كل مرة يظهر فيها رمز مضاعف جديد ويحدث فوز، يُستخدم إجمالي المضاعف لمضاعفة الأرباح.
              </p>
              <p className="text-[13px] font-bold text-blue-50/95 leading-relaxed text-center">
                أثناء الدورات المجانية، تمنحك 3 رموز SCATTER أو أكثر ما مجمله {FREE_SPINS_RETRIGGER} دورات مجانية إضافية.
              </p>
            </section>

            {/* Section 5: Ante Bet */}
            <section className="space-y-2 pt-2 border-t border-white/15">
              <h4 className="text-[16px] font-black text-[#FEF08A] text-center">
                5. الرهان المسبق
              </h4>
              <p className="text-[13px] font-bold text-blue-50/95 leading-relaxed text-center">
                يمكن للاعبين اختيار مضاعف الرهان. ويختلف أداء اللعبة تبعاً للرهان المختار.
              </p>
              <p className="text-[13px] font-bold text-blue-50/95 leading-relaxed text-center">
                مضاعف الرهان <span dir="ltr" className="text-[#FDE047] font-black">1.25x</span> ← تتضاعف فرصة الحصول على الدورات المجانية تلقائياً بفضل ظهور المزيد من رموز SCATTER على البكرات. سيتم تعطيل ميزة شراء الدورات المجانية، ولن يتغير مبلغ الرهان الأساسي في هذا الوقت.
              </p>
            </section>

            {/* Section 6: Buy Free Spins */}
            <section className="space-y-2 pt-2 border-t border-white/15">
              <h4 className="text-[16px] font-black text-[#FEF08A] text-center">
                6. شراء دورات مجانية
              </h4>
              <p className="text-[13px] font-bold text-blue-50/95 leading-relaxed text-center">
                ميزة شراء الدورات المجانية ← مضاعف الرهان <span dir="ltr" className="text-[#FDE047] font-black">{BUY_FREE_SPINS_MULT}x</span>. ادفع ما يعادل {BUY_FREE_SPINS_MULT} ضعف إجمالي الرهان الأساسي لشراء جولة الدورات المجانية. وسيتم تعطيل ميزة زيادة فرصة الدورات المجانية في هذه الأثناء.
              </p>
            </section>

            {/* Section 7: General Game Rules */}
            <section className="space-y-2 pt-2 border-t border-white/15 text-[12.5px] font-bold text-blue-50/95 leading-relaxed">
              <h4 className="text-[16px] font-black text-[#FEF08A] text-center mb-2">
                7. قواعد اللعبة
              </h4>
              <p>1. تمنح الرموز الأرباح عند ظهورها في أي موضع على الشاشة بعد إزالتها.</p>
              <p>2. تُضرب جميع الأرباح في الرهان الأساسي. أي أن زيادة فرصة الدورات المجانية ترفع مبلغ الرهان، لكن الأرباح تُحسب بناءً على (الرهان الأساسي × العوائد)، وعند شراء الدورات المجانية تُحسب الأرباح أيضاً بناءً على (الرهان الأساسي × العوائد).</p>
              <p>3. عند تحقق أرباح من رموز متعددة، تُضاف جميع الأرباح إلى إجمالي الأرباح.</p>
              <p>4. تُمنح أرباح الدورات المجانية للاعب بعد انتهاء الجولة.</p>
              <p>5. يتضمن إجمالي الأرباح في سجل الدورات المجانية جميع الأرباح المحققة خلال تلك الجولة.</p>
              <p>6. تحتفظ المنصة بحق التفسير النهائي لهذه اللعبة.</p>
            </section>
          </div>

          {/* Sticky Bottom Gradient + Glossy Emerald "العودة إلى اللعبة" Button */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#09184D] via-[#09184D]/92 to-transparent flex items-end justify-center pb-3.5 px-4">
            <button
              type="button"
              onClick={onClose}
              className="pointer-events-auto relative px-10 py-2 rounded-full border-2 border-[#FEF08A] bg-gradient-to-b from-[#4ADE80] via-[#16A34A] to-[#14532D] shadow-[0_4px_0_#052E16,0_8px_20px_rgba(0,0,0,0.6),inset_0_2px_0_rgba(255,255,255,0.65)] text-[15px] font-black text-white cursor-pointer active:translate-y-[1.5px] transition-all"
              style={{ textShadow: '0 2px 3px rgba(0,0,0,0.55)' }}
            >
              العودة إلى اللعبة
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
