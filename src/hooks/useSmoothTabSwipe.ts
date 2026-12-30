import React, { useEffect, useRef } from 'react';

interface UseSmoothTabSwipeOptions<T extends string> {
  firstTab: T;
  secondTab: T;
  activeTab: T;
  dir: 'ltr' | 'rtl' | string;
  isScreenActive?: boolean;
  onChangeTab: (nextTab: T) => void;
  onPrepareSecondTab?: () => void;
  /** Transition duration range in ms (defaults to calm 400–510ms glide) */
  minDurationMs?: number;
  maxDurationMs?: number;
}

const SMOOTH_GLIDE_EASING = 'cubic-bezier(0.2, 0.85, 0.28, 1)';

/**
 * Unified GPU-composited 1:1 finger-tracking swipe & calm glide controller for 2-pane subtabs.
 * - Avoids CSS class !important duration overrides on WebView via explicit transition handling
 *   paired with `.swipe-subtab-pane`.
 * - Prevents double-ease stutter between swipe release animation and React state sync.
 */
export function useSmoothTabSwipe<T extends string>({
  firstTab,
  secondTab,
  activeTab,
  dir,
  isScreenActive = true,
  onChangeTab,
  onPrepareSecondTab,
  minDurationMs = 400,
  maxDurationMs = 510,
}: UseSmoothTabSwipeOptions<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const firstPaneRef = useRef<HTMLDivElement | null>(null);
  const secondPaneRef = useRef<HTMLDivElement | null>(null);

  const activeTabRef = useRef<T>(activeTab);
  activeTabRef.current = activeTab;
  const dirRef = useRef(dir);
  dirRef.current = dir;
  const onChangeTabRef = useRef(onChangeTab);
  onChangeTabRef.current = onChangeTab;
  const onPrepareSecondTabRef = useRef(onPrepareSecondTab);
  onPrepareSecondTabRef.current = onPrepareSecondTab;

  const cleanupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settledBySwipeRef = useRef<{ tab: T; until: number } | null>(null);
  const prevTabRef = useRef<T>(activeTab);
  const isFirstSyncRef = useRef(true);

  const swipeStateRef = useRef<{
    startX: number;
    startY: number;
    lastX: number;
    lastTime: number;
    vx: number;
    width: number;
    lock: 'none' | 'horizontal' | 'vertical';
    dragged: boolean;
  } | null>(null);

  const clearCleanupTimer = () => {
    if (cleanupTimerRef.current) {
      clearTimeout(cleanupTimerRef.current);
      cleanupTimerRef.current = null;
    }
  };

  const applyRestingState = (currentTab: T, isRtl: boolean) => {
    const fEl = firstPaneRef.current;
    const sEl = secondPaneRef.current;
    if (!fEl || !sEl) return;

    fEl.style.transition = '';
    sEl.style.transition = '';
    fEl.style.willChange = '';
    sEl.style.willChange = '';
    fEl.dataset.swipeMoving = 'false';
    sEl.dataset.swipeMoving = 'false';

    if (currentTab === firstTab) {
      fEl.style.transform = 'translate3d(0, 0, 0)';
      fEl.style.visibility = 'visible';
      fEl.style.opacity = '1';
      fEl.style.pointerEvents = 'auto';
      fEl.style.zIndex = '10';

      sEl.style.transform = isRtl ? 'translate3d(-100%, 0, 0)' : 'translate3d(100%, 0, 0)';
      sEl.style.visibility = 'hidden';
      sEl.style.opacity = '0';
      sEl.style.pointerEvents = 'none';
      sEl.style.zIndex = '0';
    } else {
      sEl.style.transform = 'translate3d(0, 0, 0)';
      sEl.style.visibility = 'visible';
      sEl.style.opacity = '1';
      sEl.style.pointerEvents = 'auto';
      sEl.style.zIndex = '10';

      fEl.style.transform = isRtl ? 'translate3d(100%, 0, 0)' : 'translate3d(-100%, 0, 0)';
      fEl.style.visibility = 'hidden';
      fEl.style.opacity = '0';
      fEl.style.pointerEvents = 'none';
      fEl.style.zIndex = '0';
    }
  };

  // Sync pane positions on header tab button clicks or external tab state updates
  useEffect(() => {
    const fEl = firstPaneRef.current;
    const sEl = secondPaneRef.current;
    if (!fEl || !sEl) return;
    const isRtl = dir === 'rtl';

    const swipeSettling = settledBySwipeRef.current;
    if (
      swipeSettling &&
      swipeSettling.tab === activeTab &&
      performance.now() < swipeSettling.until
    ) {
      // Swipe release already launched the smooth transition to this exact tab.
      // Do NOT interrupt or restart the transition.
      settledBySwipeRef.current = null;
      prevTabRef.current = activeTab;
      isFirstSyncRef.current = false;
      return;
    }
    settledBySwipeRef.current = null;

    clearCleanupTimer();

    const wasTabSwitch =
      !isFirstSyncRef.current &&
      isScreenActive &&
      prevTabRef.current !== activeTab;
    prevTabRef.current = activeTab;
    isFirstSyncRef.current = false;

    if (!wasTabSwitch) {
      applyRestingState(activeTab, isRtl);
      return;
    }

    if (activeTab === secondTab) {
      onPrepareSecondTabRef.current?.();
    }

    const durationMs = maxDurationMs;

    // 1. Place outgoing at 0 and incoming off-screen with transition disabled and flush frame
    fEl.style.transition = 'none';
    sEl.style.transition = 'none';
    fEl.style.willChange = 'transform';
    sEl.style.willChange = 'transform';
    fEl.dataset.swipeMoving = 'true';
    sEl.dataset.swipeMoving = 'true';
    fEl.style.visibility = 'visible';
    sEl.style.visibility = 'visible';
    fEl.style.opacity = '1';
    sEl.style.opacity = '1';
    fEl.style.pointerEvents = activeTab === firstTab ? 'auto' : 'none';
    sEl.style.pointerEvents = activeTab === secondTab ? 'auto' : 'none';
    fEl.style.zIndex = activeTab === firstTab ? '10' : '5';
    sEl.style.zIndex = activeTab === secondTab ? '10' : '5';

    if (activeTab === firstTab) {
      // Coming from secondTab -> firstTab
      fEl.style.transform = isRtl ? 'translate3d(100%, 0, 0)' : 'translate3d(-100%, 0, 0)';
      sEl.style.transform = 'translate3d(0, 0, 0)';
    } else {
      // Coming from firstTab -> secondTab
      fEl.style.transform = 'translate3d(0, 0, 0)';
      sEl.style.transform = isRtl ? 'translate3d(-100%, 0, 0)' : 'translate3d(100%, 0, 0)';
    }

    // Force style commit so browser reliably animates from start offset -> 0
    void fEl.offsetWidth;

    const trans = `transform ${durationMs}ms ${SMOOTH_GLIDE_EASING}`;
    fEl.style.transition = trans;
    sEl.style.transition = trans;

    if (activeTab === firstTab) {
      fEl.style.transform = 'translate3d(0, 0, 0)';
      sEl.style.transform = isRtl ? 'translate3d(-100%, 0, 0)' : 'translate3d(100%, 0, 0)';
    } else {
      sEl.style.transform = 'translate3d(0, 0, 0)';
      fEl.style.transform = isRtl ? 'translate3d(100%, 0, 0)' : 'translate3d(-100%, 0, 0)';
    }

    cleanupTimerRef.current = setTimeout(() => {
      cleanupTimerRef.current = null;
      applyRestingState(activeTabRef.current, dirRef.current === 'rtl');
    }, durationMs + 28);
  }, [activeTab, isScreenActive, dir, firstTab, secondTab, maxDurationMs]);

  // 1:1 finger-tracking horizontal swipe gestures
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !isScreenActive) return;

    const applyPanePositions = (
      firstPx: number,
      secondPx: number,
      transitionDurationMs: number | null
    ) => {
      const fEl = firstPaneRef.current;
      const sEl = secondPaneRef.current;
      if (!fEl || !sEl) return;

      const trans =
        transitionDurationMs !== null
          ? `transform ${transitionDurationMs}ms ${SMOOTH_GLIDE_EASING}`
          : 'none';
      fEl.style.transition = trans;
      sEl.style.transition = trans;
      fEl.dataset.swipeMoving = 'true';
      sEl.dataset.swipeMoving = 'true';
      fEl.style.visibility = 'visible';
      sEl.style.visibility = 'visible';
      fEl.style.opacity = '1';
      sEl.style.opacity = '1';
      fEl.style.pointerEvents = transitionDurationMs !== null ? 'auto' : 'none';
      sEl.style.pointerEvents = transitionDurationMs !== null ? 'auto' : 'none';
      fEl.style.zIndex = '10';
      sEl.style.zIndex = '10';
      fEl.style.willChange = 'transform';
      sEl.style.willChange = 'transform';
      fEl.style.transform = `translate3d(${firstPx.toFixed(1)}px, 0, 0)`;
      sEl.style.transform = `translate3d(${secondPx.toFixed(1)}px, 0, 0)`;
    };

    const hasExcludedAncestor = (target: EventTarget | null): boolean => {
      let node = target as HTMLElement | null;
      while (node && node !== el) {
        if (node.dataset?.noTabSwipe === 'true') return true;
        const tag = node.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
        if (node.scrollWidth > node.clientWidth + 4) {
          const style = window.getComputedStyle(node);
          if (style.overflowX === 'auto' || style.overflowX === 'scroll') {
            return true;
          }
        }
        node = node.parentElement;
      }
      return false;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        swipeStateRef.current = null;
        return;
      }
      if (hasExcludedAncestor(e.target)) {
        swipeStateRef.current = null;
        return;
      }
      clearCleanupTimer();
      settledBySwipeRef.current = null;
      const t = e.touches[0];
      swipeStateRef.current = {
        startX: t.clientX,
        startY: t.clientY,
        lastX: t.clientX,
        lastTime: performance.now(),
        vx: 0,
        width: el.clientWidth || window.innerWidth || 360,
        lock: 'none',
        dragged: false,
      };
    };

    const onTouchMove = (e: TouchEvent) => {
      const s = swipeStateRef.current;
      if (!s || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - s.startX;
      const dy = t.clientY - s.startY;

      if (s.lock === 'none') {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dy) > Math.abs(dx) * 1.05) {
          s.lock = 'vertical';
          return;
        }
        s.lock = 'horizontal';
        if (activeTabRef.current === firstTab) {
          onPrepareSecondTabRef.current?.();
        }
      }

      if (s.lock !== 'horizontal') return;
      if (e.cancelable) e.preventDefault();
      s.dragged = true;

      const now = performance.now();
      const dt = now - s.lastTime;
      if (dt > 0) {
        const instantVx = (t.clientX - s.lastX) / Math.max(1, dt);
        // Smooth velocity jitter; reset if finger paused > 75ms
        s.vx = dt > 75 ? instantVx : s.vx * 0.62 + instantVx * 0.38;
      }
      s.lastX = t.clientX;
      s.lastTime = now;

      const w = s.width || 360;
      const isRtl = dirRef.current === 'rtl';
      const cur = activeTabRef.current;

      const draggingOutOfBounds =
        cur === firstTab
          ? isRtl
            ? dx < 0
            : dx > 0
          : isRtl
            ? dx > 0
            : dx < 0;

      const clampedDx = draggingOutOfBounds
        ? dx * 0.2
        : Math.max(-w, Math.min(w, dx));

      let firstPx = 0;
      let secondPx = 0;
      if (isRtl) {
        if (cur === firstTab) {
          firstPx = clampedDx;
          secondPx = clampedDx - w;
        } else {
          firstPx = w + clampedDx;
          secondPx = clampedDx;
        }
      } else {
        if (cur === firstTab) {
          firstPx = clampedDx;
          secondPx = w + clampedDx;
        } else {
          firstPx = -w + clampedDx;
          secondPx = clampedDx;
        }
      }

      applyPanePositions(firstPx, secondPx, null);
    };

    const finishSwipe = (cancelled: boolean, endClientX?: number) => {
      const s = swipeStateRef.current;
      swipeStateRef.current = null;
      if (!s || s.lock !== 'horizontal' || !s.dragged) return;

      const w = s.width || 360;
      const isRtl = dirRef.current === 'rtl';
      const cur = activeTabRef.current;
      const dx = endClientX !== undefined ? endClientX - s.startX : s.lastX - s.startX;
      const elapsedSinceMove = performance.now() - s.lastTime;
      const effectiveVx = elapsedSinceMove > 80 ? 0 : s.vx;

      let nextTab: T = cur;
      if (!cancelled) {
        const pullTowardSecond = isRtl ? dx > 0 : dx < 0;
        const velTowardSecond = isRtl ? effectiveVx > 0.42 : effectiveVx < -0.42;
        const velTowardFirst = isRtl ? effectiveVx < -0.42 : effectiveVx > 0.42;
        const passedDist = Math.abs(dx) >= w * 0.24;

        if (
          cur === firstTab &&
          ((pullTowardSecond && passedDist) ||
            (pullTowardSecond && velTowardSecond && Math.abs(dx) > 34))
        ) {
          nextTab = secondTab;
        } else if (
          cur === secondTab &&
          ((!pullTowardSecond && passedDist) ||
            (!pullTowardSecond && velTowardFirst && Math.abs(dx) > 34))
        ) {
          nextTab = firstTab;
        }
      }

      const draggingOutOfBounds =
        cur === firstTab
          ? isRtl
            ? dx < 0
            : dx > 0
          : isRtl
            ? dx > 0
            : dx < 0;
      const clampedDx = draggingOutOfBounds
        ? dx * 0.2
        : Math.max(-w, Math.min(w, dx));

      const targetFirstPx = nextTab === firstTab ? 0 : isRtl ? w : -w;
      const targetSecondPx = nextTab === secondTab ? 0 : isRtl ? -w : w;

      const currentFirstPx =
        cur === firstTab ? clampedDx : isRtl ? w + clampedDx : -w + clampedDx;
      const remainingRatio = Math.min(1, Math.max(0.18, Math.abs(targetFirstPx - currentFirstPx) / w));
      const durationMs = Math.round(minDurationMs + remainingRatio * (maxDurationMs - minDurationMs));

      applyPanePositions(targetFirstPx, targetSecondPx, durationMs);

      if (nextTab !== cur) {
        settledBySwipeRef.current = {
          tab: nextTab,
          until: performance.now() + durationMs + 120,
        };
        onChangeTabRef.current(nextTab);
      }

      cleanupTimerRef.current = setTimeout(() => {
        cleanupTimerRef.current = null;
        applyRestingState(activeTabRef.current, dirRef.current === 'rtl');
      }, durationMs + 28);
    };

    const onTouchEnd = (e: TouchEvent) => {
      const endX = e.changedTouches.length === 1 ? e.changedTouches[0].clientX : undefined;
      finishSwipe(false, endX);
    };

    const onTouchCancel = () => {
      finishSwipe(true);
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchCancel, { passive: true });

    return () => {
      clearCleanupTimer();
      swipeStateRef.current = null;
      applyRestingState(activeTabRef.current, dirRef.current === 'rtl');
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchCancel);
    };
  }, [isScreenActive, firstTab, secondTab, minDurationMs, maxDurationMs]);

  return {
    containerRef,
    firstPaneRef,
    secondPaneRef,
  } as {
    containerRef: React.RefObject<HTMLDivElement | null>;
    firstPaneRef: React.RefObject<HTMLDivElement | null>;
    secondPaneRef: React.RefObject<HTMLDivElement | null>;
  };
}
