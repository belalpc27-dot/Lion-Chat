import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Banner, Room } from '../types.ts';
import { RoyalVoiceLoungeBanner } from './RoyalPalaceDecor.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

interface HomeHeroBannerProps {
  banners?: Banner[];
  isTabActive?: boolean;
  userOwnedRoom?: Room | null;
  onSelectRoom?: (room: Room) => void;
  onOpenCreateRoom?: () => void;
}

export const HomeHeroBanner: React.FC<HomeHeroBannerProps> = ({
  banners = [],
  isTabActive = true,
  userOwnedRoom,
  onSelectRoom,
  onOpenCreateRoom,
}) => {
  const { dir } = useAppI18n();
  const [activeBannerIndex, setActiveBannerIndex] = useState(0);
  const [isBannerPaused, setIsBannerPaused] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragOffsetRef = useRef(0);
  const dragRafRef = useRef<number | null>(null);
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef<number | null>(null);
  const dragStartYRef = useRef<number | null>(null);
  const isDraggingActiveRef = useRef(false);
  const isHorizontalSwipeRef = useRef<boolean | null>(null);

  const applyTrackTransform = (offsetPx: number, disableTransition: boolean) => {
    const track = trackRef.current;
    if (!track) return;
    track.style.transition = disableTransition
      ? 'none'
      : 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1)';
    track.style.transform = `translate3d(calc(-${activeBannerIndex * 100}% + ${offsetPx}px), 0, 0)`;
  };

  useEffect(() => {
    return () => {
      if (dragRafRef.current !== null) {
        window.cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = null;
      }
    };
  }, []);

  const allBanners = useMemo(() => {
    if (!Array.isArray(banners)) return [];
    return banners.filter(
      (b) => b && b.id !== 'b1' && b.id !== 'b2' && b.id !== 'b3' && b.id !== 'pk_king_banner'
    );
  }, [banners]);

  useEffect(() => {
    if (activeBannerIndex >= allBanners.length && allBanners.length > 0) {
      setActiveBannerIndex(0);
    }
  }, [allBanners.length, activeBannerIndex]);

  useEffect(() => {
    if (!isTabActive || allBanners.length <= 1 || isBannerPaused || isDragging) return;
    const timer = setInterval(() => {
      setActiveBannerIndex((prev) => (prev + 1) % allBanners.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [isTabActive, allBanners.length, isBannerPaused, isDragging]);

  const handleDragStart = (clientX: number, clientY?: number) => {
    if (allBanners.length <= 1) return;
    dragStartXRef.current = clientX;
    dragStartYRef.current = clientY ?? null;
    isDraggingActiveRef.current = true;
    isHorizontalSwipeRef.current = null;
    setIsBannerPaused(true);
  };

  const handleDragMove = (clientX: number, clientY?: number) => {
    if (!isDraggingActiveRef.current || dragStartXRef.current === null) return;
    const deltaX = clientX - dragStartXRef.current;

    if (isHorizontalSwipeRef.current === null && clientY !== undefined && dragStartYRef.current !== null) {
      const deltaY = Math.abs(clientY - dragStartYRef.current);
      if (Math.abs(deltaX) > 8 || deltaY > 8) {
        isHorizontalSwipeRef.current = Math.abs(deltaX) > deltaY;
      }
    }

    if (isHorizontalSwipeRef.current === false) return;

    dragOffsetRef.current = deltaX;
    if (!isDraggingRef.current) {
      isDraggingRef.current = true;
      setIsDragging(true);
    }
    if (dragRafRef.current === null) {
      dragRafRef.current = window.requestAnimationFrame(() => {
        dragRafRef.current = null;
        applyTrackTransform(dragOffsetRef.current, true);
      });
    }
  };

  const handleDragEnd = () => {
    if (!isDraggingActiveRef.current) return;
    isDraggingActiveRef.current = false;
    setIsBannerPaused(false);
    if (dragRafRef.current !== null) {
      window.cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }

    const finalOffset = dragOffsetRef.current;
    if (isDraggingRef.current) {
      isDraggingRef.current = false;
      setIsDragging(false);
      const threshold = 35;
      if (finalOffset < -threshold) {
        setActiveBannerIndex((prev) => (prev + 1) % allBanners.length);
      } else if (finalOffset > threshold) {
        setActiveBannerIndex((prev) => (prev - 1 + allBanners.length) % allBanners.length);
      } else {
        applyTrackTransform(0, false);
      }
    }

    dragOffsetRef.current = 0;
    dragStartXRef.current = null;
    dragStartYRef.current = null;
    isHorizontalSwipeRef.current = null;
  };

  if (allBanners.length === 0) {
    return (
      <div className="-mx-1.5">
        <RoyalVoiceLoungeBanner
          title="الكثير من الكونزات والفعاليات 👑"
          subtitle="مجالس صوتية حية · تحديات PK · جوائز يومية في Lion Chat"
          onAction={
            onOpenCreateRoom
              ? () => (userOwnedRoom && onSelectRoom ? onSelectRoom(userOwnedRoom) : onOpenCreateRoom())
              : undefined
          }
          actionLabel={userOwnedRoom ? 'غرفتي' : 'افتح غرفة'}
        />
      </div>
    );
  }

  return (
    <div
      dir="ltr"
      data-no-ptr="true"
      data-no-tab-swipe={allBanners.length > 1 ? 'true' : undefined}
      className="-mx-1.5 relative rounded-2xl p-[2px] border border-[#FFFBEB]/80 border-b-[3.5px] border-b-[#92400E] shadow-[0_4px_0_rgba(146,64,14,0.24),0_8px_18px_rgba(91,33,182,0.16),inset_0_1px_0_rgba(255,255,255,0.8)] cursor-grab active:cursor-grabbing touch-pan-y select-none"
      style={{
        background: 'linear-gradient(155deg, #FFFBEB 0%, #FDE047 28%, #D97706 72%, #92400E 100%)',
      }}
    >
      <div
        className="relative rounded-[14px] overflow-hidden h-[94px] sm:h-[106px] bg-[#0D0A18]"
        onMouseEnter={() => setIsBannerPaused(true)}
        onMouseLeave={() => {
          if (isDraggingActiveRef.current) handleDragEnd();
          setIsBannerPaused(false);
        }}
        onTouchStart={(e) => handleDragStart(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchMove={(e) => handleDragMove(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchEnd={handleDragEnd}
        onTouchCancel={handleDragEnd}
        onMouseDown={(e) => {
          e.preventDefault();
          handleDragStart(e.clientX);
        }}
        onMouseMove={(e) => handleDragMove(e.clientX)}
        onMouseUp={handleDragEnd}
      >
        <div
          ref={trackRef}
          className="flex flex-row w-full h-full will-change-transform"
          style={{
            transform: `translate3d(-${activeBannerIndex * 100}%, 0, 0)`,
            transition: isDragging ? 'none' : 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {allBanners.map((banner, idx) => (
            <div key={banner.id || idx} className="min-w-full w-full h-full relative shrink-0 overflow-hidden">
              {banner.image ? (
                <img
                  src={banner.image}
                  alt={banner.title || 'بنر Lion Chat'}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover select-none pointer-events-none"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-r from-[#4C1D95] via-[#7C3AED] to-[#D97706] flex items-center justify-center p-3">
                  <span className="text-white font-bold text-sm">{banner.title}</span>
                </div>
              )}

              {banner.title && (
                <div className={`absolute bottom-2 ${dir === 'rtl' ? 'right-2.5' : 'left-2.5'} z-10 pointer-events-none`} dir={dir}>
                  <div className="bg-[#0D0A18]/85 px-2.5 py-0.5 rounded-full text-[#FEF3C7] text-[10.5px] sm:text-xs font-bold shadow-md flex items-center gap-1.5 border border-[#F59E0B]/50">
                    <Sparkles size={11} className="text-amber-300 shrink-0" />
                    <span className="truncate max-w-[190px]">{banner.title}</span>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {allBanners.length > 1 && (
          <div className="absolute bottom-1.5 left-0 right-0 flex items-center justify-center gap-1.5 z-20 pointer-events-auto">
            {allBanners.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveBannerIndex(idx);
                }}
                className={`transition-all duration-300 cursor-pointer ${
                  activeBannerIndex === idx
                    ? 'w-5 h-1.5 rounded-full bg-[#FDE68A] shadow-sm'
                    : 'w-1.5 h-1.5 rounded-full bg-white/50 hover:bg-white/80'
                }`}
                title={`انتقال للبانر ${idx + 1}`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
