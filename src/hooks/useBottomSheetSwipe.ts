import { useEffect, useRef, useCallback, type RefObject } from 'react';

export interface UseBottomSheetSwipeOptions {
  /** Whether the sheet is currently open/mounted. */
  isOpen: boolean;
  /** Callback fired once the swipe-down dismiss animation completes. */
  onClose: () => void;
  /** Optional ref to the inner scrollable container inside the sheet. */
  scrollContainerRef?: RefObject<HTMLElement | null>;
  /** Optional external sheet container ref (otherwise use the returned sheetRef). */
  sheetRef?: RefObject<HTMLDivElement | null>;
  /** Optional external backdrop ref (otherwise use the returned backdropRef). */
  backdropRef?: RefObject<HTMLDivElement | null>;
  /** Optional ref to a dedicated top drag handle / header region that always drags the sheet. */
  handleRef?: RefObject<HTMLElement | null>;
  /** Fraction of sheet height required to dismiss on release. Default 0.22. */
  thresholdRatio?: number;
  /** Downward flick velocity (px/ms) required to dismiss on release. Default 0.45. */
  velocityThreshold?: number;
  /** Disable gesture handling while true (e.g., during nested modal input). */
  disabled?: boolean;
  /** Allow mouse pointer dragging from the handle or top area for desktop testing. Default true. */
  enableMouseDrag?: boolean;
  /** Height (px) from top of sheet that counts as drag header even without handleRef. Default 84. */
  headerDragHeight?: number;
  /** Optional callback triggered when dismiss animation finishes or snaps back. */
  onDismissStart?: () => void;
}

type DragLock = 'undecided' | 'dismiss' | 'scroll' | 'horizontal';

const SNAP_BACK_TRANSITION = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
const DISMISS_TRANSITION = 'transform 190ms cubic-bezier(0.32, 0.72, 0, 1)';
const BACKDROP_FADE_BACK = 'opacity 220ms ease-out';
const BACKDROP_FADE_OUT = 'opacity 180ms ease-out';

/**
 * Checks whether an element (or any ancestor up to `stopAt`) is currently scrolled down
 * vertically, so pulling down scrolls inner content instead of prematurely closing the sheet.
 */
function findScrolledAncestor(target: EventTarget | null, stopAt: HTMLElement | null): HTMLElement | null {
  if (!(target instanceof Node) || !stopAt) return null;
  let el: HTMLElement | null = target instanceof HTMLElement ? target : target.parentElement;
  while (el && el !== stopAt) {
    const style = window.getComputedStyle(el);
    const overflowY = style.overflowY;
    const isScrollable = (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay')
      && el.scrollHeight > el.clientHeight + 2;
    if (isScrollable && el.scrollTop > 2) {
      return el;
    }
    el = el.parentElement;
  }
  return null;
}

/**
 * High-performance 1:1 finger-tracking swipe-down-to-dismiss hook for bottom sheets.
 * Drives GPU `translate3d` and backdrop `opacity` directly on DOM nodes with zero React
 * re-renders per frame, supports velocity flicks, scroll-top handoff, and cleans up
 * inline styles cleanly across Framer Motion enter/exit cycles.
 */
export function useBottomSheetSwipe({
  isOpen,
  onClose,
  scrollContainerRef,
  sheetRef: externalSheetRef,
  backdropRef: externalBackdropRef,
  handleRef,
  thresholdRatio = 0.22,
  velocityThreshold = 0.45,
  disabled = false,
  enableMouseDrag = true,
  headerDragHeight = 84,
  onDismissStart,
}: UseBottomSheetSwipeOptions) {
  const internalSheetRef = useRef<HTMLDivElement | null>(null);
  const internalBackdropRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = externalSheetRef ?? internalSheetRef;
  const backdropRef = externalBackdropRef ?? internalBackdropRef;

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onDismissStartRef = useRef(onDismissStart);
  onDismissStartRef.current = onDismissStart;

  const isDismissingRef = useRef(false);
  const hasInlineDragStylesRef = useRef(false);
  const resetTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const resetStyles = useCallback((force = false) => {
    if (!force && !hasInlineDragStylesRef.current) {
      return;
    }
    hasInlineDragStylesRef.current = false;
    const sheet = sheetRef.current;
    const backdrop = backdropRef.current;
    if (sheet) {
      sheet.style.transition = '';
      sheet.style.transform = '';
      sheet.style.willChange = '';
    }
    if (backdrop) {
      backdrop.style.transition = '';
      backdrop.style.opacity = '';
      backdrop.style.willChange = '';
    }
  }, [sheetRef, backdropRef]);

  useEffect(() => {
    if (isOpen) {
      isDismissingRef.current = false;
      clearTimers();
      // Only clear inline styles if a previous swipe/dismiss left overrides on a persistent node.
      resetStyles(false);
    } else {
      hasInlineDragStylesRef.current = false;
    }
    return () => {
      clearTimers();
    };
  }, [isOpen, clearTimers, resetStyles]);

  useEffect(() => {
    if (!isOpen || disabled) return;
    const sheet = sheetRef.current;
    if (!sheet) return;

    let active = false;
    let isMouse = false;
    let startX = 0;
    let startY = 0;
    let lastY = 0;
    let lastTime = 0;
    let velocityY = 0;
    let currentDy = 0;
    let lock: DragLock = 'undecided';
    let startedInHandle = false;
    let startedInInteractiveInput = false;
    let activeScrolledContainer: HTMLElement | null = null;
    let sheetHeight = 480;

    const isInteractiveTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element)) return false;
      return Boolean(target.closest('input, textarea, select, [data-no-sheet-drag="true"]'));
    };

    const isHandleTarget = (target: EventTarget | null, clientY: number): boolean => {
      if (!(target instanceof Node)) return false;
      const handleEl = handleRef?.current;
      if (handleEl && handleEl.contains(target)) return true;
      if (target instanceof Element && target.closest('[data-sheet-handle="true"]')) return true;
      const rect = sheet.getBoundingClientRect();
      return clientY - rect.top <= headerDragHeight;
    };

    const applyProgress = (dy: number) => {
      const clamped = dy >= 0 ? dy : dy * 0.14;
      hasInlineDragStylesRef.current = true;
      sheet.style.transition = 'none';
      sheet.style.willChange = 'transform';
      sheet.style.transform = `translate3d(0, ${clamped.toFixed(1)}px, 0)`;

      const backdrop = backdropRef.current;
      if (backdrop) {
        const progress = Math.min(1, Math.max(0, clamped / Math.max(sheetHeight * 0.9, 240)));
        backdrop.style.transition = 'none';
        backdrop.style.willChange = 'opacity';
        backdrop.style.opacity = `${(1 - progress * 0.85).toFixed(3)}`;
      }
    };

    const snapBack = () => {
      const backdrop = backdropRef.current;
      hasInlineDragStylesRef.current = true;
      sheet.style.transition = SNAP_BACK_TRANSITION;
      sheet.style.transform = 'translate3d(0, 0, 0)';
      if (backdrop) {
        backdrop.style.transition = BACKDROP_FADE_BACK;
        backdrop.style.opacity = '1';
      }
      clearTimers();
      resetTimerRef.current = window.setTimeout(() => {
        if (!isDismissingRef.current) {
          resetStyles(true);
        }
      }, 240);
    };

    const dismiss = () => {
      if (isDismissingRef.current) return;
      isDismissingRef.current = true;
      hasInlineDragStylesRef.current = true;
      onDismissStartRef.current?.();

      const backdrop = backdropRef.current;
      const exitY = Math.max(sheetHeight + 36, window.innerHeight * 0.65);
      sheet.style.transition = DISMISS_TRANSITION;
      sheet.style.transform = `translate3d(0, ${exitY.toFixed(0)}px, 0)`;
      if (backdrop) {
        backdrop.style.transition = BACKDROP_FADE_OUT;
        backdrop.style.opacity = '0';
      }
      clearTimers();
      closeTimerRef.current = window.setTimeout(() => {
        onCloseRef.current();
      }, 175);
    };

    const beginDrag = (clientX: number, clientY: number, target: EventTarget | null, mouseMode: boolean) => {
      if (isDismissingRef.current) return;
      if (isInteractiveTarget(target)) {
        startedInInteractiveInput = true;
        return;
      }
      startedInInteractiveInput = false;
      active = true;
      isMouse = mouseMode;
      startX = clientX;
      startY = clientY;
      lastY = clientY;
      lastTime = performance.now();
      velocityY = 0;
      currentDy = 0;
      lock = 'undecided';
      sheetHeight = sheet.offsetHeight || 480;
      startedInHandle = isHandleTarget(target, clientY);

      if (mouseMode && !startedInHandle) {
        active = false;
        return;
      }

      const explicitScroll = scrollContainerRef?.current;
      if (explicitScroll && explicitScroll.contains(target as Node) && explicitScroll.scrollTop > 2) {
        activeScrolledContainer = explicitScroll;
      } else {
        activeScrolledContainer = findScrolledAncestor(target, sheet);
      }
    };

    const moveDrag = (clientX: number, clientY: number, e: Event) => {
      if (!active || startedInInteractiveInput || isDismissingRef.current) return;
      const dx = clientX - startX;
      const dy = clientY - startY;

      if (lock === 'undecided') {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.15) {
          lock = 'horizontal';
          active = false;
          return;
        }
        if (dy < 0) {
          // Upward drag: let content scroll naturally unless user grabs the top handle directly
          if (!startedInHandle) {
            lock = 'scroll';
            active = false;
            return;
          }
          // Subtle rubber-band pull on handle only
          lock = 'dismiss';
        } else {
          // Downward drag
          if (!startedInHandle && activeScrolledContainer && activeScrolledContainer.scrollTop > 2) {
            lock = 'scroll';
            active = false;
            return;
          }
          // Double check scrollContainerRef live in case scrollTop changed
          const explicitScroll = scrollContainerRef?.current;
          if (!startedInHandle && explicitScroll && explicitScroll.contains(e.target as Node) && explicitScroll.scrollTop > 2) {
            lock = 'scroll';
            active = false;
            return;
          }
          lock = 'dismiss';
          // Anchor start point cleanly so sheet doesn't jump by initial threshold
          startY = clientY;
          lastY = clientY;
          lastTime = performance.now();
          currentDy = 0;
        }
      }

      if (lock !== 'dismiss') return;

      if (e.cancelable) {
        e.preventDefault();
      }
      e.stopPropagation();

      const now = performance.now();
      const dt = Math.max(now - lastTime, 1);
      const instantVy = (clientY - lastY) / dt;
      velocityY = velocityY * 0.45 + instantVy * 0.55;
      lastY = clientY;
      lastTime = now;
      currentDy = dy;

      applyProgress(dy);
    };

    const endDrag = () => {
      if (!active) return;
      const wasDismissLock = lock === 'dismiss';
      active = false;
      isMouse = false;
      lock = 'undecided';
      activeScrolledContainer = null;

      if (!wasDismissLock) return;

      const dismissByDistance = currentDy >= sheetHeight * thresholdRatio;
      const dismissByVelocity = currentDy >= 30 && velocityY >= velocityThreshold;

      if (dismissByDistance || dismissByVelocity) {
        dismiss();
      } else {
        snapBack();
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      beginDrag(t.clientX, t.clientY, e.target, false);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (isMouse || e.touches.length !== 1) return;
      const t = e.touches[0];
      moveDrag(t.clientX, t.clientY, e);
    };

    const onTouchEnd = () => {
      if (isMouse) return;
      endDrag();
    };

    const onMouseDown = (e: MouseEvent) => {
      if (!enableMouseDrag || e.button !== 0) return;
      beginDrag(e.clientX, e.clientY, e.target, true);
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isMouse || !active) return;
      moveDrag(e.clientX, e.clientY, e);
    };

    const onMouseUp = () => {
      if (!isMouse) return;
      endDrag();
    };

    sheet.addEventListener('touchstart', onTouchStart, { passive: true });
    sheet.addEventListener('touchmove', onTouchMove, { passive: false });
    sheet.addEventListener('touchend', onTouchEnd, { passive: true });
    sheet.addEventListener('touchcancel', onTouchEnd, { passive: true });

    if (enableMouseDrag) {
      sheet.addEventListener('mousedown', onMouseDown, { passive: true });
      window.addEventListener('mousemove', onMouseMove, { passive: false });
      window.addEventListener('mouseup', onMouseUp, { passive: true });
    }

    return () => {
      sheet.removeEventListener('touchstart', onTouchStart);
      sheet.removeEventListener('touchmove', onTouchMove);
      sheet.removeEventListener('touchend', onTouchEnd);
      sheet.removeEventListener('touchcancel', onTouchEnd);
      if (enableMouseDrag) {
        sheet.removeEventListener('mousedown', onMouseDown);
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
      }
      clearTimers();
    };
  }, [
    isOpen,
    disabled,
    sheetRef,
    backdropRef,
    scrollContainerRef,
    handleRef,
    thresholdRatio,
    velocityThreshold,
    enableMouseDrag,
    headerDragHeight,
    clearTimers,
    resetStyles,
  ]);

  return {
    sheetRef,
    backdropRef,
    resetStyles,
  };
}
