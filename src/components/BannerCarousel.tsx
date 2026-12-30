import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, Sparkles, Gift } from 'lucide-react';
import { Banner } from '../types.ts';
import { useAppI18n } from '../utils/i18n.tsx';

interface BannerCarouselProps {
  banners: Banner[];
  onCreateRoom: () => void;
  onBannerClick?: (banner: Banner) => void;
}

const slideVariants = {
  enter: (direction: number) => ({
    x: direction > 0 ? '100%' : '-100%',
    opacity: 0.4,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (direction: number) => ({
    x: direction < 0 ? '100%' : '-100%',
    opacity: 0.4,
  }),
};

export default function BannerCarousel({ banners, onCreateRoom, onBannerClick }: BannerCarouselProps) {
  const { dir } = useAppI18n();
  const [[index, direction], setPage] = useState([0, 0]);

  const paginate = (newDirection: number) => {
    if (banners.length <= 1) return;
    setPage(([prevIndex]) => {
      let nextIndex = prevIndex + newDirection;
      if (nextIndex < 0) nextIndex = banners.length - 1;
      if (nextIndex >= banners.length) nextIndex = 0;
      return [nextIndex, newDirection];
    });
  };

  // Auto-play interval
  useEffect(() => {
    if (banners.length <= 1) return;
    const interval = setInterval(() => {
      paginate(1);
    }, 4500);
    return () => clearInterval(interval);
  }, [banners.length, index]);

  const handleDragEnd = (_: any, info: { offset: { x: number }; velocity: { x: number } }) => {
    const swipeThreshold = 30;
    const velocityThreshold = 200;

    if (info.offset.x < -swipeThreshold || info.velocity.x < -velocityThreshold) {
      paginate(1);
    } else if (info.offset.x > swipeThreshold || info.velocity.x > velocityThreshold) {
      paginate(-1);
    }
  };

  if (!banners || banners.length === 0) {
    return (
      <div className="relative shrink-0 w-full" dir={dir}>
        <div className="bg-gradient-to-r from-purple-600 via-indigo-600 to-pink-500 rounded-2xl p-4 shadow-md flex justify-between items-center text-white min-h-[110px] relative overflow-hidden">
          <div className="flex flex-col justify-center z-10">
            <span className="font-black text-sm flex items-center gap-1.5">
              <span>Lion Chat</span>
              <span className="text-yellow-300">👑</span>
            </span>
            <span className="text-white/80 text-[11px] mt-1 leading-relaxed font-medium">
              تواصل مع أصدقائك وشارك في فعاليات الغرف الصوتية الراقية
            </span>
          </div>
          <button 
            onClick={onCreateRoom}
            className="z-10 bg-white text-purple-700 px-3.5 py-1.5 rounded-full font-black text-xs shadow-md hover:bg-white/90 active:scale-95 transition-all flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Plus size={14} strokeWidth={2.5} />
            <span>إنشاء غرفة</span>
          </button>
        </div>
      </div>
    );
  }

  const currentBanner = banners[index] || banners[0];

  return (
    <div className="relative shrink-0 w-full select-none" dir={dir}>
      {/* Banner Container with modern rounded card */}
      <div className="relative w-full h-32 sm:h-36 rounded-2xl overflow-hidden bg-slate-900 shadow-[0_4px_16px_rgba(0,0,0,0.08)] border border-slate-100 touch-pan-y cursor-grab active:cursor-grabbing">
        
        {/* Banner Slider */}
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <motion.div
            key={currentBanner.id || index}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{
              x: { type: 'spring', stiffness: 350, damping: 32 },
              opacity: { duration: 0.25 },
            }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.6}
            onDragEnd={handleDragEnd}
            onClick={() => onBannerClick?.(currentBanner)}
            className="absolute inset-0 w-full h-full flex items-center justify-center bg-slate-950"
          >
            <img 
              src={currentBanner.image} 
              alt={currentBanner.title || ''} 
              decoding="async"
              className="w-full h-full object-cover pointer-events-none select-none"
              referrerPolicy="no-referrer"
            />
            {/* Subtle Gradient Scrim at bottom */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10 pointer-events-none" />

            {/* Banner Title Badge if provided */}
            {currentBanner.title && (
              <div className="absolute bottom-3 right-3 left-12 pointer-events-none">
                <span className="text-white text-xs font-black drop-shadow-md line-clamp-1">
                  {currentBanner.title}
                </span>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Floating Quick Gift / Event Badge on Left Side */}
        <div className="absolute top-2.5 left-2.5 z-30 pointer-events-auto">
          <div className="bg-white/95 rounded-full px-2 py-1 shadow-md border border-white/60 flex items-center gap-1 text-[10px] font-black text-purple-700">
            <Gift size={12} className="text-pink-500" />
            <span>فعاليات حية</span>
          </div>
        </div>

        {/* Dot Indicators */}
        {banners.length > 1 && (
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 pointer-events-auto px-2 py-0.5 rounded-full bg-black/60">
            {banners.map((_, i) => (
              <button
                key={i}
                onClick={() => setPage([i, i > index ? 1 : -1])}
                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                  i === index 
                    ? 'w-4 bg-gradient-to-r from-purple-400 to-pink-400 shadow-sm' 
                    : 'w-1.5 bg-white/50 hover:bg-white/80'
                }`}
                aria-label={`Go to slide ${i + 1}`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
