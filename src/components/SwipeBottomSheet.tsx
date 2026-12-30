import React, { type ReactNode, type RefObject } from 'react';
import { motion } from 'motion/react';
import { useBottomSheetSwipe } from '../hooks/useBottomSheetSwipe.ts';

interface SwipeBottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  /** Wrapper class for the fixed overlay container (z-index, alignment, font). */
  overlayClassName?: string;
  /** Backdrop scrim class. Defaults to a crisp GPU-friendly dark scrim without backdrop-blur. */
  backdropClassName?: string;
  /** Panel container class. */
  sheetClassName?: string;
  /** Optional inline styles for the panel container. */
  sheetStyle?: React.CSSProperties;
  /** Optional ref to an inner scrollable container for scroll-top handoff. */
  scrollContainerRef?: RefObject<HTMLElement | null>;
  /** Optional ref to a dedicated top handle area that always initiates dragging. */
  handleRef?: RefObject<HTMLElement | null>;
  /** Height from top of sheet (px) that always drags the sheet. */
  headerDragHeight?: number;
  /** Stop click propagation inside the sheet. Default true. */
  stopPropagation?: boolean;
  /** Disable swipe gesture temporarily. */
  disabled?: boolean;
  /** Optional dir attribute on the overlay. */
  dir?: 'rtl' | 'ltr' | string;
  /** Render a built-in subtle drag handle pill at top. Default false. */
  showHandle?: boolean;
  children: ReactNode;
}

/**
 * Lightweight, compositor-only bottom sheet with native 1:1 finger-tracking swipe-down dismiss.
 * Uses pure transform/opacity transitions and zero backdrop-blur filters.
 */
export const SwipeBottomSheet: React.FC<SwipeBottomSheetProps> = ({
  isOpen,
  onClose,
  overlayClassName = 'fixed inset-0 z-[70] flex flex-col justify-end',
  backdropClassName = 'fixed inset-0 bg-black/70',
  sheetClassName = 'relative z-10 w-full max-w-md mx-auto rounded-t-[28px] overflow-hidden flex flex-col',
  sheetStyle,
  scrollContainerRef,
  handleRef,
  headerDragHeight = 84,
  stopPropagation = true,
  disabled = false,
  dir,
  showHandle = false,
  children,
}) => {
  const { sheetRef, backdropRef } = useBottomSheetSwipe({
    isOpen,
    onClose,
    scrollContainerRef,
    handleRef,
    headerDragHeight,
    disabled,
  });

  return (
    <div className={overlayClassName} dir={dir}>
      <motion.div
        ref={backdropRef}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.26, ease: 'easeOut' }}
        onClick={onClose}
        className={backdropClassName}
      />
      <motion.div
        ref={sheetRef}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'tween', duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
        onClick={stopPropagation ? (e) => e.stopPropagation() : undefined}
        style={{
          transform: 'translate3d(0, 0, 0)',
          willChange: 'transform',
          contain: 'layout paint style',
          ...sheetStyle,
        }}
        className={`${sheetClassName} overscroll-contain`}
      >
        {showHandle && (
          <div data-sheet-handle="true" className="pt-2.5 pb-1 flex justify-center shrink-0 touch-none cursor-grab active:cursor-grabbing">
            <div className="w-11 h-1 rounded-full bg-white/30" />
          </div>
        )}
        {children}
      </motion.div>
    </div>
  );
};
