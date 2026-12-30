import React, { useState, useEffect, useMemo, useRef, lazy, Suspense, startTransition } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';
import {
  Search,
  Headphones,
  Trophy,
  Users,
  Heart,
  X,
  Crown,
  Flame,
  Gamepad2,
  Music,
  Star,
  Clock,
  Trash2,
  MessageSquare,
  FileText,
  Pencil,
  CheckSquare,
  Bell
} from 'lucide-react';
import { Room, User, Banner, Family, UserRelationship } from '../types';
import { CoinEmblem3D } from './CoinEmblem3D.tsx';
import { LevelBadgeChip } from './LevelBadgeChip.tsx';
import { StaffRoleBadge } from './StaffRoleBadge.tsx';
import { IdBadgeChip } from './IdBadgeChip.tsx';
import { CountryFlagBadge, isSyriaCountryValue, resolveCountryCode } from './CountryFlagDisplay.tsx';
const CpRankingModal = lazy(() => import('./CpRankingModal.tsx').then((m) => ({ default: m.CpRankingModal })));
import { getUserWealthInfo } from '../utils/levels.ts';
import {
  PalaceTopCanopy,
  GoldenThroneFeatureCard,
  TopRoomWingedFrame,
} from './RoyalPalaceDecor.tsx';
import { HomeHeroBanner } from './HomeHeroBanner.tsx';
import { resolveFamilyImageSrc } from '../utils/familyImages.ts';
import { useAppI18n } from '../utils/i18n.tsx';
import skyThroneCover from '../assets/images/sky_throne_cover_1798505154064.jpg';
import slotsSpinCover from '../assets/images/slots_spin_cover_1798505155741.jpg';
import fruitGridCover from '../assets/images/fruit_grid_cover_1798505154954.jpg';
import bearFeastCover from '../assets/images/bear_feast_cover_1798505156150.jpg';
import fruit77Cover from '../assets/images/fruit77_cover_1798505155544.jpg';
import fishingCover from '../assets/images/fishing_game_cover_1798505156866.jpg';

interface HomeScreenProps {
  banners?: Banner[];
  rooms: Room[];
  currentUser: User;
  onSelectRoom: (room: Room) => void;
  onOpenSearch: () => void;
  onOpenMessages: () => void;
  onOpenProfile: () => void;
  onOpenMySpace?: () => void;
  onOpenGame?: (gameId: string) => void;
  followedRoomIds: number[];
  onToggleFollowRoom: (e: React.MouseEvent, roomId: number) => void;
  activeTab?: 'popular' | 'myspace';
  onTabChange?: (tab: 'popular' | 'myspace') => void;
  userOwnedRoom?: Room | null;
  recentVisitedRooms?: Room[];
  onClearRecentRooms?: () => void;
  followedUserIds?: number[];
  registeredUsers?: any[];
  mockSeatUsers?: any;
  liveRoomCounts?: Record<string, number>;
  onOpenCreateRoom?: () => void;
  onOpenChatWithUser?: (userId: number) => void;
  onToggleFollowUser?: (userId: number) => void;
  onOpenDailyTasks?: () => void;
  onOpenUserProfile?: (user: any) => void;
  onOpenFamily?: () => void;
  onOpenFamilyRanking?: () => void;
  onOpenFamilyTarget?: (family?: Family | null, mode?: 'detail' | 'create') => void;
  onOpenRelationship?: () => void;
  onOpenSupportChat?: () => void;
  relationships?: UserRelationship[];
  families?: Family[];
  isTabActive?: boolean;
  onRefresh?: () => Promise<void> | void;
  unreadNotificationsCount?: number;
  onOpenNotifications?: () => void;
}

const PULL_REFRESH_THRESHOLD = 62;
const PULL_REFRESH_MAX = 96;
const PTR_ARC_CIRCUMFERENCE = 2 * Math.PI * 9;

const PullToRefreshIndicator: React.FC<{
  pullDistance: number;
  isRefreshing: boolean;
  justRefreshed: boolean;
}> = ({ pullDistance, isRefreshing, justRefreshed }) => {
  const isPulling = pullDistance > 2 && !isRefreshing && !justRefreshed;
  const active = isPulling || isRefreshing || justRefreshed;
  const progress = Math.min(1, pullDistance / PULL_REFRESH_THRESHOLD);
  const isReady = pullDistance >= PULL_REFRESH_THRESHOLD;
  // Floating circular badge drops cleanly from above the list edge like Android SwipeRefreshLayout
  const translateY = isRefreshing || justRefreshed
    ? 14
    : Math.max(-52, -46 + pullDistance * 0.78);
  const scale = justRefreshed
    ? 0.94
    : isRefreshing
      ? 1
      : 0.72 + progress * 0.28;
  const opacity = isRefreshing
    ? 1
    : justRefreshed
      ? 0.95
      : Math.min(1, Math.max(0, (pullDistance - 6) / 30));
  const arcOffset = PTR_ARC_CIRCUMFERENCE * (1 - progress * 0.82);

  return (
    <div
      aria-live="polite"
      aria-hidden={!active}
      className="pointer-events-none select-none absolute top-0 inset-x-0 z-30 flex justify-center"
      style={{
        transform: `translate3d(0, ${translateY}px, 0) scale(${scale})`,
        opacity: active ? opacity : 0,
        willChange: 'transform, opacity',
        transition: isPulling
          ? 'none'
          : 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease',
      }}
    >
      <div
        className={`w-10 h-10 rounded-full flex items-center justify-center border shadow-[0_6px_18px_rgba(91,33,182,0.22),0_2px_6px_rgba(0,0,0,0.08)] transition-colors duration-200 ${
          justRefreshed
            ? 'bg-emerald-500 border-emerald-300 text-white'
            : 'bg-white border-[#E5DEFA] text-[#7C3AED]'
        }`}
      >
        {justRefreshed ? (
          <svg
            viewBox="0 0 24 24"
            className="w-5 h-5 ptr-check-pop"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        ) : isRefreshing ? (
          <svg
            viewBox="0 0 24 24"
            className="w-5 h-5 ptr-material-spin"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="12"
              cy="12"
              r="9"
              stroke="rgba(124,58,237,0.16)"
              strokeWidth="2.6"
            />
            <circle
              cx="12"
              cy="12"
              r="9"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeDasharray={PTR_ARC_CIRCUMFERENCE}
              strokeDashoffset={PTR_ARC_CIRCUMFERENCE * 0.28}
            />
          </svg>
        ) : (
          <svg
            viewBox="0 0 24 24"
            className="w-5 h-5"
            fill="none"
            style={{
              transform: `rotate(${Math.round(progress * 260)}deg)`,
            }}
            aria-hidden="true"
          >
            <circle
              cx="12"
              cy="12"
              r="9"
              stroke="rgba(124,58,237,0.14)"
              strokeWidth="2.5"
            />
            <circle
              cx="12"
              cy="12"
              r="9"
              stroke={isReady ? '#6D28D9' : '#7C3AED'}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={PTR_ARC_CIRCUMFERENCE}
              strokeDashoffset={arcOffset}
              transform="rotate(-90 12 12)"
            />
            <path
              d="M12 7.8v6.2m0 0l-2.3-2.3m2.3 2.3l2.3-2.3"
              stroke={isReady ? '#6D28D9' : '#7C3AED'}
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={isReady ? 0.95 : 0.72}
            />
          </svg>
        )}
      </div>
    </div>
  );
};

const CuteEmptyBoxIllustration = () => (
  <div className="relative w-44 h-40 flex items-center justify-center select-none pointer-events-none mb-1">
    <svg viewBox="0 0 200 180" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="100" cy="155" rx="65" ry="14" fill="#E8E2D8" opacity="0.65" />
      <polygon points="45,100 100,75 155,100 100,125" fill="#C8CDD8" />

      <g>
        <ellipse cx="82" cy="98" rx="16" ry="5" fill="#A5ACB9" opacity="0.3" />
        <circle cx="82" cy="85" r="18" fill="url(#spiritGrad)" />
        <circle cx="77" cy="84" r="2.2" fill="#4A4540" />
        <circle cx="85" cy="84" r="2.2" fill="#4A4540" />
        <circle cx="76.2" cy="83.2" r="0.8" fill="#FFFFFF" />
        <circle cx="84.2" cy="83.2" r="0.8" fill="#FFFFFF" />
        <circle cx="73" cy="88" r="2.5" fill="#FFB7B2" opacity="0.6" />
        <circle cx="89" cy="88" r="2.5" fill="#FFB7B2" opacity="0.6" />
      </g>

      <g>
        <path d="M 115 54 C 112 45 106 44 104 46 C 104 52 110 55 115 55 Z" fill="#75C065" />
        <path d="M 115 54 C 118 46 125 45 127 48 C 126 53 120 55 115 55 Z" fill="#93DA80" />
        <path d="M 115 54 L 115 62" stroke="#5DAA4C" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="115" cy="80" r="24" fill="url(#spiritGrad)" />
        <circle cx="108" cy="78" r="2.5" fill="#3D3833" />
        <circle cx="120" cy="78" r="2.5" fill="#3D3833" />
        <circle cx="107" cy="77" r="0.9" fill="#FFFFFF" />
        <circle cx="119" cy="77" r="0.9" fill="#FFFFFF" />
        <path d="M 112 84 Q 114 86 116 84" stroke="#4A4540" strokeWidth="1.2" strokeLinecap="round" fill="none" />
        <circle cx="103" cy="83" r="3" fill="#FFAAA6" opacity="0.6" />
        <circle cx="125" cy="83" r="3" fill="#FFAAA6" opacity="0.6" />
      </g>

      <polygon points="45,100 100,125 100,152 45,127" fill="#E4E7ED" />
      <polygon points="100,125 155,100 155,127 100,152" fill="#D3D8E2" />
      <polygon points="45,100 15,90 28,110 45,100" fill="#F0F2F6" />
      <polygon points="155,100 185,90 172,110 155,100" fill="#C5CBD6" />
      <polygon points="45,100 100,125 90,140 40,115" fill="#DFE3EB" />
      <polygon points="100,125 155,100 160,115 110,140" fill="#BEC4D2" />

      <defs>
        <radialGradient id="spiritGrad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="75%" stopColor="#F8F9FA" />
          <stop offset="100%" stopColor="#E2E6EC" />
        </radialGradient>
      </defs>
    </svg>
  </div>
);

const SafeCircleAvatar: React.FC<{
  label: string;
  src?: string;
  alt?: string;
  gradient: string;
  borderClass?: string;
  sizeClass?: string;
}> = React.memo(({ label, src, alt, gradient, borderClass = 'border-white', sizeClass = 'w-7 h-7' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  if (src && !imgFailed) {
    return (
      <img
        src={src}
        alt={alt || label}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-full object-cover border ${borderClass} shadow-sm shrink-0 bg-black/25`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-gradient-to-tr ${gradient} border ${borderClass} flex items-center justify-center text-white font-black text-[10px] shadow-sm shrink-0`}
    >
      {(label || '؟').slice(0, 1)}
    </div>
  );
});

const COUNTRIES = [
  { name: 'سوريا', flag: '🇸🇾' },
  { name: 'السعودية', flag: '🇸🇦' },
  { name: 'الأردن', flag: '🇯🇴' },
  { name: 'مصر', flag: '🇪🇬' },
  { name: 'العراق', flag: '🇮🇶' },
  { name: 'الإمارات', flag: '🇦🇪' },
  { name: 'الكويت', flag: '🇰🇼' },
  { name: 'قطر', flag: '🇶🇦' },
  { name: 'عمان', flag: '🇴🇲' },
  { name: 'البحرين', flag: '🇧🇭' },
  { name: 'لبنان', flag: '🇱🇧' },
  { name: 'فلسطين', flag: '🇵🇸' },
  { name: 'اليمن', flag: '🇾🇪' },
  { name: 'المغرب', flag: '🇲🇦' },
  { name: 'الجزائر', flag: '🇩🇿' },
  { name: 'تونس', flag: '🇹🇳' },
  { name: 'ليبيا', flag: '🇱🇾' },
  { name: 'السودان', flag: '🇸🇩' },
  { name: 'الصومال', flag: '🇸🇴' },
  { name: 'تركيا', flag: '🇹🇷' },
  { name: 'باكستان', flag: '🇵🇰' },
  { name: 'الهند', flag: '🇮🇳' },
  { name: 'بنغلادش', flag: '🇧🇩' },
  { name: 'إندونيسيا', flag: '🇮🇩' },
  { name: 'الفلبين', flag: '🇵🇭' },
  { name: 'ماليزيا', flag: '🇲🇾' },
  { name: 'إيران', flag: '🇮🇷' },
  { name: 'ألمانيا', flag: '🇩🇪' },
  { name: 'أمريكا', flag: '🇺🇸' },
];

export const HomeScreen: React.FC<HomeScreenProps> = React.memo(({
  banners = [],
  rooms,
  currentUser,
  onSelectRoom,
  onOpenSearch,
  onOpenMessages,
  onOpenProfile,
  onOpenGame,
  followedRoomIds,
  onToggleFollowRoom,
  activeTab = 'popular',
  onTabChange,
  userOwnedRoom = null,
  recentVisitedRooms = [],
  onClearRecentRooms,
  followedUserIds = [],
  registeredUsers = [],
  mockSeatUsers = {},
  liveRoomCounts = {},
  onOpenCreateRoom,
  onOpenChatWithUser,
  onToggleFollowUser,
  onOpenDailyTasks,
  onOpenUserProfile,
  onOpenFamily,
  onOpenFamilyRanking: _onOpenFamilyRanking,
  onOpenFamilyTarget,
  onOpenRelationship,
  onOpenSupportChat,
  relationships = [],
  families = [],
  isTabActive = true,
  onRefresh,
  unreadNotificationsCount = 0,
  onOpenNotifications,
}) => {
  const { dir, countryName } = useAppI18n();
  const [activeHeaderTab, setActiveHeaderTab] = useState<'popular' | 'myspace'>(activeTab);
  const [myspaceMounted, setMyspaceMounted] = useState<boolean>(activeTab === 'myspace');
  const [mySpaceSubTab, setMySpaceSubTab] = useState<'recent' | 'rooms' | 'users'>('rooms');
  const [usersFollowMode, setUsersFollowMode] = useState<'following' | 'followers'>('following');

  // Pull-to-refresh state & refs
  const popularScrollRef = useRef<HTMLElement | null>(null);
  const myspaceScrollRef = useRef<HTMLElement | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [justRefreshed, setJustRefreshed] = useState(false);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;
  const pullDistanceRef = useRef(0);
  pullDistanceRef.current = pullDistance;
  const isRefreshingRef = useRef(false);
  isRefreshingRef.current = isRefreshing;
  const isTabActiveRef = useRef(isTabActive);
  isTabActiveRef.current = isTabActive;
  const refreshGenRef = useRef(0);
  const justFinishedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (myspaceMounted) return;
    const timer = window.setTimeout(() => {
      startTransition(() => setMyspaceMounted(true));
    }, 1600);
    return () => window.clearTimeout(timer);
  }, [myspaceMounted]);

  useEffect(() => {
    if (activeTab === 'myspace') {
      setMyspaceMounted(true);
    }
    if (activeTab && activeTab !== activeHeaderTab) {
      setActiveHeaderTab(activeTab);
    }
  }, [activeTab]);

  const handleTabSwitch = (tab: 'popular' | 'myspace') => {
    if (tab === 'myspace' && !myspaceMounted) {
      setMyspaceMounted(true);
    }
    startTransition(() => {
      setActiveHeaderTab(tab);
    });
    if (onTabChange) {
      onTabChange(tab);
    }
  };

  // Native 1:1 finger-tracking horizontal swipe between Popular (مشهور) and My Space (الخاص بي)
  const bodySwipeRef = useRef<HTMLDivElement | null>(null);
  const popularPaneRef = useRef<HTMLDivElement | null>(null);
  const myspacePaneRef = useRef<HTMLDivElement | null>(null);
  const swipeCleanupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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
  const activeHeaderTabRef = useRef(activeHeaderTab);
  activeHeaderTabRef.current = activeHeaderTab;
  const dirRef = useRef(dir);
  dirRef.current = dir;
  const handleTabSwitchRef = useRef(handleTabSwitch);
  handleTabSwitchRef.current = handleTabSwitch;

  const prevHeaderTabRef = useRef<'popular' | 'myspace'>(activeHeaderTab);
  const isFirstSyncRef = useRef(true);

  // Solid state-driven subtab pane positioning & visibility synchronization:
  // Smoothly slides between "مشهور" and "الخاص بي" when tapped or swiped,
  // and guarantees active pane is centered at (0,0,0) without abrupt jumps!
  useEffect(() => {
    const pEl = popularPaneRef.current;
    const mEl = myspacePaneRef.current;
    if (!pEl || !mEl) return;
    const isRtl = dir === 'rtl';

    if (swipeCleanupTimerRef.current) {
      clearTimeout(swipeCleanupTimerRef.current);
      swipeCleanupTimerRef.current = null;
    }

    const wasTabSwitch = !isFirstSyncRef.current && isTabActive && prevHeaderTabRef.current !== activeHeaderTab;
    prevHeaderTabRef.current = activeHeaderTab;
    isFirstSyncRef.current = false;

    const animDuration = wasTabSwitch ? 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none';

    if (activeHeaderTab === 'popular') {
      pEl.style.transition = animDuration;
      pEl.style.transform = 'translate3d(0, 0, 0)';
      pEl.style.visibility = 'visible';
      pEl.style.opacity = '1';
      pEl.style.pointerEvents = 'auto';
      pEl.style.zIndex = '10';

      mEl.style.transition = animDuration;
      mEl.style.transform = isRtl ? 'translate3d(-100%, 0, 0)' : 'translate3d(100%, 0, 0)';
      mEl.style.visibility = 'visible';
      mEl.style.opacity = '1';
      mEl.style.pointerEvents = 'none';
      mEl.style.zIndex = '0';

      if (wasTabSwitch) {
        swipeCleanupTimerRef.current = setTimeout(() => {
          swipeCleanupTimerRef.current = null;
          if (activeHeaderTabRef.current === 'popular' && mEl) {
            mEl.style.visibility = 'hidden';
            mEl.style.opacity = '0';
            pEl.style.transition = '';
            mEl.style.transition = '';
          }
        }, 340);
      } else {
        mEl.style.visibility = 'hidden';
        mEl.style.opacity = '0';
      }
    } else {
      mEl.style.transition = animDuration;
      mEl.style.transform = 'translate3d(0, 0, 0)';
      mEl.style.visibility = 'visible';
      mEl.style.opacity = '1';
      mEl.style.pointerEvents = 'auto';
      mEl.style.zIndex = '10';

      pEl.style.transition = animDuration;
      pEl.style.transform = isRtl ? 'translate3d(100%, 0, 0)' : 'translate3d(-100%, 0, 0)';
      pEl.style.visibility = 'visible';
      pEl.style.opacity = '1';
      pEl.style.pointerEvents = 'none';
      pEl.style.zIndex = '0';

      if (wasTabSwitch) {
        swipeCleanupTimerRef.current = setTimeout(() => {
          swipeCleanupTimerRef.current = null;
          if (activeHeaderTabRef.current === 'myspace' && pEl) {
            pEl.style.visibility = 'hidden';
            pEl.style.opacity = '0';
            pEl.style.transition = '';
            mEl.style.transition = '';
          }
        }, 340);
      } else {
        pEl.style.visibility = 'hidden';
        pEl.style.opacity = '0';
      }
    }
  }, [activeHeaderTab, isTabActive, dir]);

  useEffect(() => {
    const el = bodySwipeRef.current;
    if (!el || !isTabActive) return;

    const clearInlinePaneStyles = () => {
      const pEl = popularPaneRef.current;
      const mEl = myspacePaneRef.current;
      if (pEl) {
        pEl.style.transition = '';
        pEl.style.willChange = '';
      }
      if (mEl) {
        mEl.style.transition = '';
        mEl.style.willChange = '';
      }
    };

    const applyPanePositions = (popularPx: number, myspacePx: number, withTransition: boolean) => {
      const pEl = popularPaneRef.current;
      const mEl = myspacePaneRef.current;
      if (!pEl || !mEl) return;

      const trans = withTransition
        ? 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)'
        : 'none';
      pEl.style.transition = trans;
      mEl.style.transition = trans;
      pEl.style.visibility = 'visible';
      mEl.style.visibility = 'visible';
      pEl.style.opacity = '1';
      mEl.style.opacity = '1';
      pEl.style.pointerEvents = 'auto';
      mEl.style.pointerEvents = 'auto';
      pEl.style.willChange = 'transform';
      mEl.style.willChange = 'transform';
      pEl.style.transform = `translate3d(${popularPx.toFixed(1)}px, 0, 0)`;
      mEl.style.transform = `translate3d(${myspacePx.toFixed(1)}px, 0, 0)`;
    };

    const hasHorizontalScrollAncestor = (target: EventTarget | null): boolean => {
      let node = target as HTMLElement | null;
      while (node && node !== el) {
        if (node.dataset?.noTabSwipe === 'true') return true;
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
      if (hasHorizontalScrollAncestor(e.target)) {
        swipeStateRef.current = null;
        return;
      }
      if (swipeCleanupTimerRef.current) {
        clearTimeout(swipeCleanupTimerRef.current);
        swipeCleanupTimerRef.current = null;
      }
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
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        if (Math.abs(dy) > Math.abs(dx) * 1.1) {
          s.lock = 'vertical';
          return;
        }
        s.lock = 'horizontal';
      }

      if (s.lock !== 'horizontal') return;

      if (e.cancelable) e.preventDefault();
      s.dragged = true;

      const now = performance.now();
      const dt = Math.max(1, now - s.lastTime);
      s.vx = (t.clientX - s.lastX) / dt;
      s.lastX = t.clientX;
      s.lastTime = now;

      const w = s.width || 360;
      const isRtl = dirRef.current === 'rtl';
      const cur = activeHeaderTabRef.current;

      // Direction sign: pulling toward the other tab
      // In RTL: مشهور is right (0), الخاص بي is left (-w). Swipe right (dx > 0) reveals الخاص بي.
      // In LTR: مشهور is left (0), الخاص بي is right (+w). Swipe left (dx < 0) reveals الخاص بي.
      let clampedDx = dx;
      const draggingOutOfBounds =
        cur === 'popular'
          ? isRtl
            ? dx < 0
            : dx > 0
          : isRtl
            ? dx > 0
            : dx < 0;
      if (draggingOutOfBounds) {
        // Gentle native rubber-band resistance at the outer edge
        clampedDx = dx * 0.22;
      } else {
        clampedDx = Math.max(-w, Math.min(w, dx));
      }

      let popularPx = 0;
      let myspacePx = 0;
      if (isRtl) {
        if (cur === 'popular') {
          popularPx = clampedDx;
          myspacePx = clampedDx - w;
        } else {
          popularPx = w + clampedDx;
          myspacePx = clampedDx;
        }
      } else {
        if (cur === 'popular') {
          popularPx = clampedDx;
          myspacePx = w + clampedDx;
        } else {
          popularPx = -w + clampedDx;
          myspacePx = clampedDx;
        }
      }

      applyPanePositions(popularPx, myspacePx, false);
    };

    const finishSwipe = (cancelled: boolean, endClientX?: number) => {
      const s = swipeStateRef.current;
      swipeStateRef.current = null;
      if (!s || s.lock !== 'horizontal' || !s.dragged) return;

      const w = s.width || 360;
      const isRtl = dirRef.current === 'rtl';
      const cur = activeHeaderTabRef.current;
      const dx = endClientX !== undefined ? endClientX - s.startX : s.lastX - s.startX;

      let nextTab: 'popular' | 'myspace' = cur;
      if (!cancelled) {
        const pullTowardMySpace = isRtl ? dx > 0 : dx < 0;
        const velTowardMySpace = isRtl ? s.vx > 0.35 : s.vx < -0.35;
        const velTowardPopular = isRtl ? s.vx < -0.35 : s.vx > 0.35;
        const passedDist = Math.abs(dx) >= w * 0.22;

        if (cur === 'popular' && ((pullTowardMySpace && passedDist) || (dx !== 0 && velTowardMySpace && Math.abs(dx) > 22))) {
          nextTab = 'myspace';
        } else if (cur === 'myspace' && ((!pullTowardMySpace && passedDist) || (dx !== 0 && velTowardPopular && Math.abs(dx) > 22))) {
          nextTab = 'popular';
        }
      }

      const targetPopularPx = nextTab === 'popular' ? 0 : isRtl ? w : -w;
      const targetMyspacePx = nextTab === 'myspace' ? 0 : isRtl ? -w : w;

      applyPanePositions(targetPopularPx, targetMyspacePx, true);

      if (nextTab !== cur) {
        handleTabSwitchRef.current(nextTab);
      }

      // Restore clean class-driven styles after snap finishes
      swipeCleanupTimerRef.current = setTimeout(() => {
        swipeCleanupTimerRef.current = null;
        clearInlinePaneStyles();
        const pEl = popularPaneRef.current;
        const mEl = myspacePaneRef.current;
        const activeNow = activeHeaderTabRef.current;
        const rtlNow = dirRef.current === 'rtl';
        if (activeNow === 'popular') {
          if (pEl) {
            pEl.style.transform = 'translate3d(0, 0, 0)';
            pEl.style.visibility = 'visible';
            pEl.style.opacity = '1';
            pEl.style.pointerEvents = 'auto';
            pEl.style.zIndex = '10';
          }
          if (mEl) {
            mEl.style.transform = rtlNow ? 'translate3d(-100%, 0, 0)' : 'translate3d(100%, 0, 0)';
            mEl.style.visibility = 'hidden';
            mEl.style.opacity = '0';
            mEl.style.pointerEvents = 'none';
            mEl.style.zIndex = '0';
          }
        } else {
          if (mEl) {
            mEl.style.transform = 'translate3d(0, 0, 0)';
            mEl.style.visibility = 'visible';
            mEl.style.opacity = '1';
            mEl.style.pointerEvents = 'auto';
            mEl.style.zIndex = '10';
          }
          if (pEl) {
            pEl.style.transform = rtlNow ? 'translate3d(100%, 0, 0)' : 'translate3d(-100%, 0, 0)';
            pEl.style.visibility = 'hidden';
            pEl.style.opacity = '0';
            pEl.style.pointerEvents = 'none';
            pEl.style.zIndex = '0';
          }
        }
      }, 340);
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
      if (swipeCleanupTimerRef.current) {
        clearTimeout(swipeCleanupTimerRef.current);
        swipeCleanupTimerRef.current = null;
      }
      clearInlinePaneStyles();
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchCancel);
    };
  }, [isTabActive]);

  const portalTarget =
    typeof document !== 'undefined'
      ? document.querySelector('.app-container') || document.body
      : null;

  const [activeCategory, setActiveCategory] = useState<'trending' | 'games' | 'music' | 'country'>('trending');
  const [selectedCountry, setSelectedCountry] = useState<{ name: string; flag: string }>({ name: 'سوريا', flag: '🇸🇾' });

  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [rankingSection, setRankingSection] = useState<'rooms' | 'charm' | 'family' | null>(null);
  const [rankingModalMounted, setRankingModalMounted] = useState(false);
  useEffect(() => {
    if (rankingSection !== null) setRankingModalMounted(true);
  }, [rankingSection]);
  const [homePeriods, setHomePeriods] = useState<{
    dayKey: string;
    weekKey: string;
    monthKey: string;
    rooms: Record<string, { day: number; week: number; month: number }>;
    couples: Record<string, { day: number; week: number; month: number }>;
    families: Record<string, { day: number; week: number; month: number }>;
  } | null>(null);

  const liveRankingSignature = useMemo(() => {
    const roomsSig = Array.isArray(rooms) ? rooms.length : 0;
    const famSig = (Array.isArray(families) ? families : []).reduce(
      (acc, f) => acc + Number(f?.supportCoins || 0) + Number(f?.weeklySupportCoins || 0),
      0
    );
    const relSig = (Array.isArray(relationships) ? relationships : []).reduce(
      (acc, r) => acc + (r?.type === 'cp' ? Number(r?.affinityPoints || 0) : 0),
      0
    );
    return `${roomsSig}:${famSig}:${relSig}`;
  }, [rooms, families, relationships]);

  useEffect(() => {
    if (!isTabActive) return;
    let cancelled = false;
    const loadTopPeriods = async () => {
      try {
        const res = await fetch('/api/rankings/periods', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && data && data.status === 'ok') {
          setHomePeriods({
            dayKey: String(data.dayKey || ''),
            weekKey: String(data.weekKey || ''),
            monthKey: String(data.monthKey || ''),
            rooms: data.rooms && typeof data.rooms === 'object' ? data.rooms : {},
            couples: data.couples && typeof data.couples === 'object' ? data.couples : {},
            families: data.families && typeof data.families === 'object' ? data.families : {},
          });
        }
      } catch {
        // Keep live prop-based ranking order when offline
      }
    };
    const debounceTimer = window.setTimeout(loadTopPeriods, 250);
    const pollTimer = window.setInterval(loadTopPeriods, 15000);
    const onFocus = () => loadTopPeriods();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      cancelled = true;
      window.clearTimeout(debounceTimer);
      window.clearInterval(pollTimer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [isTabActive, rankingSection, liveRankingSignature]);
  const [showCustomerServiceModal, setShowCustomerServiceModal] = useState(false);

  const backStateRef = useRef({
    showCustomerServiceModal,
    rankingSection,
    showCountryPicker,
    activeCategory,
    activeHeaderTab,
  });
  backStateRef.current = {
    showCustomerServiceModal,
    rankingSection,
    showCountryPicker,
    activeCategory,
    activeHeaderTab,
  };

  useEffect(() => {
    const onHardwareBack = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      if (detail.isRoomOpen || detail.hasTopOverlay || !isTabActiveRef.current) return;
      const s = backStateRef.current;
      if (s.showCustomerServiceModal) {
        e.preventDefault();
        setShowCustomerServiceModal(false);
        return;
      }
      if (s.rankingSection !== null) {
        e.preventDefault();
        setRankingSection(null);
        return;
      }
      if (s.showCountryPicker) {
        e.preventDefault();
        setShowCountryPicker(false);
        return;
      }
      if (s.activeCategory !== 'trending') {
        e.preventDefault();
        setActiveCategory('trending');
      }
    };
    window.addEventListener('app-hardware-back', onHardwareBack);
    return () => window.removeEventListener('app-hardware-back', onHardwareBack);
  }, []);

  // Native smooth Pull-to-Refresh for both Popular & My Space scroll containers
  useEffect(() => {
    const resetPtrState = () => {
      if (justFinishedTimerRef.current !== null) {
        window.clearTimeout(justFinishedTimerRef.current);
        justFinishedTimerRef.current = null;
      }
      refreshGenRef.current += 1;
      isRefreshingRef.current = false;
      pullDistanceRef.current = 0;
      setIsRefreshing(false);
      setJustRefreshed(false);
      setPullDistance(0);
    };

    if (!isTabActive) {
      resetPtrState();
      return;
    }
    const scrollEl = activeHeaderTab === 'popular' ? popularScrollRef.current : myspaceScrollRef.current;
    if (!scrollEl) return;

    let startY: number | null = null;
    let startX: number | null = null;
    let direction: 'pending' | 'vertical' | 'cancelled' = 'pending';
    let isMouseDown = false;
    let suppressNextClick = false;

    const hasModalOpen = () => {
      const s = backStateRef.current;
      return s.showCustomerServiceModal || s.rankingSection !== null || s.showCountryPicker;
    };

    const triggerRefresh = async () => {
      if (isRefreshingRef.current || !isTabActiveRef.current) return;
      const myGen = ++refreshGenRef.current;
      if (justFinishedTimerRef.current !== null) {
        window.clearTimeout(justFinishedTimerRef.current);
        justFinishedTimerRef.current = null;
      }
      isRefreshingRef.current = true;
      setIsRefreshing(true);
      setJustRefreshed(false);
      pullDistanceRef.current = 0;
      setPullDistance(0);
      let timeoutId: number | null = null;
      try {
        const refreshTask = Promise.resolve(onRefreshRef.current?.()).catch(() => {});
        const safetyTimeout = new Promise<void>((resolve) => {
          timeoutId = window.setTimeout(resolve, 5000);
        });
        await Promise.race([refreshTask, safetyTimeout]);
      } finally {
        if (timeoutId !== null) {
          window.clearTimeout(timeoutId);
          timeoutId = null;
        }
        // If user switched tabs or started another refresh while awaiting, never mutate stale UI
        if (refreshGenRef.current !== myGen || !isTabActiveRef.current) {
          return;
        }
        isRefreshingRef.current = false;
        setIsRefreshing(false);
        setJustRefreshed(true);
        justFinishedTimerRef.current = window.setTimeout(() => {
          justFinishedTimerRef.current = null;
          if (refreshGenRef.current === myGen) {
            setJustRefreshed(false);
          }
        }, 550);
      }
    };

    const startGesture = (clientX: number, clientY: number) => {
      if (!isTabActiveRef.current || isRefreshingRef.current || hasModalOpen()) return;
      if (scrollEl.scrollTop > 1) return;
      startX = clientX;
      startY = clientY;
      direction = 'pending';
    };

    const moveGesture = (clientX: number, clientY: number, preventDefault?: () => void) => {
      if (!isTabActiveRef.current || startY === null || startX === null || direction === 'cancelled' || isRefreshingRef.current) return;

      const dx = Math.abs(clientX - startX);
      const dy = clientY - startY;

      if (direction === 'pending') {
        if (dx < 7 && Math.abs(dy) < 7) return;
        if (dx > Math.abs(dy) || dy <= 0 || scrollEl.scrollTop > 1) {
          direction = 'cancelled';
          pullDistanceRef.current = 0;
          setPullDistance(0);
          return;
        }
        direction = 'vertical';
      }

      if (direction === 'vertical') {
        if (dy <= 0) {
          if (pullDistanceRef.current !== 0) {
            pullDistanceRef.current = 0;
            setPullDistance(0);
          }
          return;
        }
        if (scrollEl.scrollTop <= 1) {
          preventDefault?.();
          const damped = Math.min(PULL_REFRESH_MAX, Math.round(dy * 0.45));
          if (isMouseDown && damped > 8) {
            suppressNextClick = true;
          }
          if (Math.abs(damped - pullDistanceRef.current) >= 2 || damped === 0 || damped === PULL_REFRESH_MAX) {
            pullDistanceRef.current = damped;
            setPullDistance(damped);
          }
        }
      }
    };

    const endGesture = () => {
      if (startY === null) return;
      const pulled = pullDistanceRef.current;
      startY = null;
      startX = null;
      direction = 'pending';
      isMouseDown = false;
      if (isTabActiveRef.current && pulled >= PULL_REFRESH_THRESHOLD && !isRefreshingRef.current) {
        void triggerRefresh();
      } else {
        pullDistanceRef.current = 0;
        setPullDistance(0);
      }
      if (suppressNextClick) {
        window.setTimeout(() => {
          suppressNextClick = false;
        }, 0);
      }
    };

    const onClickCapture = (e: MouseEvent) => {
      if (suppressNextClick) {
        e.preventDefault();
        e.stopPropagation();
        suppressNextClick = false;
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      startGesture(e.touches[0].clientX, e.touches[0].clientY);
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      moveGesture(e.touches[0].clientX, e.touches[0].clientY, () => {
        if (e.cancelable) e.preventDefault();
      });
    };
    const onTouchEnd = () => endGesture();

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('[data-no-ptr="true"]')) return;
      isMouseDown = true;
      suppressNextClick = false;
      startGesture(e.clientX, e.clientY);
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!isMouseDown) return;
      moveGesture(e.clientX, e.clientY);
    };
    const onMouseUp = () => {
      if (!isMouseDown) return;
      endGesture();
    };

    scrollEl.addEventListener('click', onClickCapture, true);
    scrollEl.addEventListener('touchstart', onTouchStart, { passive: true });
    scrollEl.addEventListener('touchmove', onTouchMove, { passive: false });
    scrollEl.addEventListener('touchend', onTouchEnd, { passive: true });
    scrollEl.addEventListener('touchcancel', onTouchEnd, { passive: true });
    scrollEl.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    return () => {
      startY = null;
      startX = null;
      direction = 'pending';
      isMouseDown = false;
      suppressNextClick = false;
      resetPtrState();
      scrollEl.removeEventListener('click', onClickCapture, true);
      scrollEl.removeEventListener('touchstart', onTouchStart);
      scrollEl.removeEventListener('touchmove', onTouchMove);
      scrollEl.removeEventListener('touchend', onTouchEnd);
      scrollEl.removeEventListener('touchcancel', onTouchEnd);
      scrollEl.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [activeHeaderTab, isTabActive]);

  const displayRooms = React.useMemo(() => {
    const ownerCountryById = new Map<string, string>();
    if (currentUser?.id && currentUser?.country) {
      ownerCountryById.set(String(currentUser.id), currentUser.country);
    }
    (Array.isArray(registeredUsers) ? registeredUsers : []).forEach((entry: any) => {
      const u = entry?.user;
      if (u?.id && typeof u.country === 'string' && u.country.trim()) {
        ownerCountryById.set(String(u.id), u.country.trim());
      }
    });

    const activeList = rooms
      .map((r) => {
        const listenersCount = Math.max(0, Number(liveRoomCounts[String(r.id)] ?? 0));
        const isPk = r.mode === 'PK';
        const ownerCountry = r.ownerId ? ownerCountryById.get(String(r.ownerId)) : undefined;
        const countryFlag =
          (typeof r.country === 'string' && r.country.trim()) ||
          ownerCountry ||
          '🌍';
        return {
          ...r,
          listenersCount,
          isPk,
          countryFlag,
        };
      })
      // Trending Room Rule: Show only rooms with at least 1 person inside
      .filter((r) => r.listenersCount > 0)
      // Sort strictly descending by active people inside (most populated rooms lead at the top)
      .sort((a, b) => {
        if (b.listenersCount !== a.listenersCount) {
          return b.listenersCount - a.listenersCount;
        }
        return (Number(b.id) || 0) - (Number(a.id) || 0);
      });

    if (activeCategory === 'games') {
      return activeList.filter(
        r => r.mode === 'ألعاب' || (r.description && r.description.includes('ألعاب')) || r.name.includes('ألعاب')
      );
    }
    if (activeCategory === 'music') {
      return activeList.filter(
        r => r.mode === 'حفلة' || (r.description && r.description.includes('طرب')) || r.name.includes('طرب')
      );
    }
    if (activeCategory === 'country') {
      const targetCode = resolveCountryCode(selectedCountry.flag || selectedCountry.name);
      return activeList.filter(r => {
        const raw = (r.countryFlag || '').trim();
        if (!raw) return false;
        if (targetCode) {
          const roomCode = resolveCountryCode(raw);
          if (roomCode) return roomCode === targetCode;
        }
        if (selectedCountry.flag === '🇸🇾') return isSyriaCountryValue(raw);
        return (
          raw === selectedCountry.flag ||
          raw.includes(selectedCountry.flag) ||
          raw.includes(selectedCountry.name)
        );
      });
    }
    return activeList;
  }, [rooms, activeCategory, selectedCountry, liveRoomCounts, currentUser?.id, currentUser?.country, registeredUsers]);

  const displayedFollowedRooms = useMemo(() => {
    return rooms
      .filter(r => followedRoomIds.includes(r.id))
      .sort((a, b) => (liveRoomCounts[String(b.id)] ?? 0) - (liveRoomCounts[String(a.id)] ?? 0));
  }, [rooms, followedRoomIds, liveRoomCounts]);

  const resolvedFollowerIds = useMemo(() => {
    const selfId = Number(currentUser?.id || 0);
    const set = new Set<number>(
      (Array.isArray(currentUser?.followerIds) ? currentUser.followerIds : [])
        .map((id) => Number(id))
        .filter((id) => Number.isFinite(id) && id > 0 && id !== selfId)
    );
    (Array.isArray(registeredUsers) ? registeredUsers : []).forEach((entry: any) => {
      const u = entry?.user;
      if (!u) return;
      const uid = Number(u.id);
      if (uid > 0 && uid !== selfId && Array.isArray(u.followingIds) && u.followingIds.map(Number).includes(selfId)) {
        set.add(uid);
      }
    });
    return Array.from(set);
  }, [currentUser?.id, currentUser?.followerIds, registeredUsers]);

  const topFeaturedRooms = displayRooms.slice(0, 2);
  const listRooms = displayRooms.slice(2);

  const homeUserMap = useMemo(() => {
    const map = new Map<number, User>();
    if (currentUser?.id) map.set(Number(currentUser.id), currentUser);
    (Array.isArray(registeredUsers) ? registeredUsers : []).forEach((entry: any) => {
      const u = entry?.user;
      if (u && Number(u.id) > 0) map.set(Number(u.id), u);
    });
    return map;
  }, [currentUser, registeredUsers]);

  const homeSeatUserByIdMap = useMemo(() => {
    const map = new Map<number, any>();
    (Object.values(mockSeatUsers || {}) as any[]).forEach((u) => {
      const uid = Number(u?.id);
      if (uid > 0) map.set(uid, u);
    });
    return map;
  }, [mockSeatUsers]);

  const { top1Room, top2Room, top3Room } = useMemo(() => {
    const topRooms = (Array.isArray(rooms) ? [...rooms] : [])
      .map((r) => {
        const owner = homeUserMap.get(Number(r.ownerId));
        const srv = homePeriods?.rooms?.[String(r.id)];
        const dayScore = srv ? Number(srv.day || 0) : 0;
        const weekScore = srv ? Number(srv.week || 0) : 0;
        const monthScore = srv ? Number(srv.month || 0) : 0;
        const listeners = Math.max(0, Number(liveRoomCounts[String(r.id)] ?? 0));
        return {
          id: r.id,
          name: r.name || owner?.name || 'غرفة',
          img: r.image || owner?.avatar || '',
          dayScore,
          weekScore,
          monthScore,
          listeners,
        };
      })
      .sort((a, b) => {
        if (b.dayScore !== a.dayScore) return b.dayScore - a.dayScore;
        if (b.weekScore !== a.weekScore) return b.weekScore - a.weekScore;
        if (b.monthScore !== a.monthScore) return b.monthScore - a.monthScore;
        if (b.listeners !== a.listeners) return b.listeners - a.listeners;
        return Number(a.id) - Number(b.id);
      })
      .slice(0, 3);
    return {
      top1Room: topRooms[0] || null,
      top2Room: topRooms[1] || null,
      top3Room: topRooms[2] || null,
    };
  }, [rooms, homeUserMap, homePeriods?.rooms, liveRoomCounts]);

  const topCouple = useMemo(() => {
    return (
      (Array.isArray(relationships) ? relationships : [])
        .filter((rel) => rel && rel.type === 'cp')
        .map((rel) => {
          const liveA = homeUserMap.get(Number(rel.userA?.userId));
          const liveB = homeUserMap.get(Number(rel.userB?.userId));
          const srv = homePeriods?.couples?.[String(rel.id)];
          const dayScore = srv ? Number(srv.day || 0) : 0;
          const weekScore = srv ? Number(srv.week || 0) : 0;
          const monthScore = srv ? Number(srv.month || 0) : 0;
          const totalScore = Math.max(0, Number(rel.affinityPoints || 0));
          return {
            id: rel.id,
            nameA: liveA?.name || rel.userA?.name || 'شريك',
            avatarA: liveA?.avatar || rel.userA?.avatar || '',
            nameB: liveB?.name || rel.userB?.name || 'شريك',
            avatarB: liveB?.avatar || rel.userB?.avatar || '',
            dayScore,
            weekScore,
            monthScore,
            totalScore,
            createdAt: rel.createdAt || 0,
          };
        })
        .sort((a, b) => {
          if (b.dayScore !== a.dayScore) return b.dayScore - a.dayScore;
          if (b.weekScore !== a.weekScore) return b.weekScore - a.weekScore;
          if (b.monthScore !== a.monthScore) return b.monthScore - a.monthScore;
          if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
          return a.createdAt - b.createdAt;
        })[0] || null
    );
  }, [relationships, homeUserMap, homePeriods?.couples]);

  const { top1Fam, top2Fam, top3Fam } = useMemo(() => {
    const topFamilies = (Array.isArray(families) ? [...families] : [])
      .map((fam) => {
        const srv = homePeriods?.families?.[String(fam.id)];
        const monthScore = srv ? Number(srv.month || 0) : 0;
        const weekScore = srv ? Number(srv.week || 0) : 0;
        const dayScore = srv ? Number(srv.day || 0) : 0;
        const totalScore = Math.max(0, Number(fam.supportCoins || 0));
        return {
          id: fam.id,
          name: fam.name || 'عائلة',
          img: resolveFamilyImageSrc(fam.image),
          monthScore,
          weekScore,
          dayScore,
          totalScore,
          createdAt: fam.createdAt || 0,
        };
      })
      .sort((a, b) => {
        if (b.monthScore !== a.monthScore) return b.monthScore - a.monthScore;
        if (b.weekScore !== a.weekScore) return b.weekScore - a.weekScore;
        if (b.dayScore !== a.dayScore) return b.dayScore - a.dayScore;
        if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
        return a.createdAt - b.createdAt;
      })
      .slice(0, 3);
    return {
      top1Fam: topFamilies[0] || null,
      top2Fam: topFamilies[1] || null,
      top3Fam: topFamilies[2] || null,
    };
  }, [families, homePeriods?.families]);

  return (
    <div className="w-full h-full bg-[#F7F6FB] text-[#1B1333] flex flex-col font-sans select-none overflow-hidden relative" dir={dir}>
      {/* Royal Purple Palace Arch & Lanterns Canopy */}
      <PalaceTopCanopy heightClass="h-28" idSuffix="home" />

      {/* 1. TOP HEADER */}
      <header
        style={{ paddingTop: 'calc(0.75rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
        className="px-4 pb-2 flex items-center justify-between shrink-0 z-20 relative"
      >
        {/* Right side: Tabs (مشهور | الخاص بي) inside Frosted Glass Cards */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleTabSwitch('popular')}
            className={`relative flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl transition-all duration-200 cursor-pointer active:scale-95 ${
              activeHeaderTab === 'popular'
                ? 'bg-white/95 backdrop-blur-md text-[#1E1135] font-black border border-white shadow-[0_4px_14px_rgba(91,33,182,0.14),inset_0_1px_1px_#ffffff]'
                : 'bg-white/50 backdrop-blur-sm text-[#4A3E63] font-bold border border-white/60 hover:bg-white/75 hover:text-[#1E1135] shadow-[0_2px_6px_rgba(91,33,182,0.05)]'
            }`}
          >
            <span className="text-[15px] leading-none">مشهور</span>
            {activeHeaderTab === 'popular' && (
              <span className="w-1.5 h-1.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#D97706] shadow-[0_0_6px_rgba(245,158,11,0.6)]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => handleTabSwitch('myspace')}
            className={`relative flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl transition-all duration-200 cursor-pointer active:scale-95 ${
              activeHeaderTab === 'myspace'
                ? 'bg-white/95 backdrop-blur-md text-[#1E1135] font-black border border-white shadow-[0_4px_14px_rgba(91,33,182,0.14),inset_0_1px_1px_#ffffff]'
                : 'bg-white/50 backdrop-blur-sm text-[#4A3E63] font-bold border border-white/60 hover:bg-white/75 hover:text-[#1E1135] shadow-[0_2px_6px_rgba(91,33,182,0.05)]'
            }`}
          >
            <span className="text-[15px] leading-none">الخاص بي</span>
            {activeHeaderTab === 'myspace' && (
              <span className="w-1.5 h-1.5 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#D97706] shadow-[0_0_6px_rgba(245,158,11,0.6)]" />
            )}
          </button>
        </div>

        {/* Left side: Action Buttons (Tasks, Search) styled in Sculpted 24K Gold Hardware */}
        <div className="flex items-center gap-2 shrink-0">
          {onOpenDailyTasks && (
            <button
              type="button"
              onClick={onOpenDailyTasks}
              className="relative w-8 h-8 rounded-xl bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] text-[#451A03] border border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/35 border-b-[3px] border-b-[#78350F] shadow-[0_2.5px_0_rgba(120,53,15,0.38),0_4px_10px_rgba(217,119,6,0.28),inset_0_1px_0_rgba(255,255,255,0.8)] flex items-center justify-center active:translate-y-[1.5px] transition-transform cursor-pointer overflow-hidden"
              title="المهام اليومية"
            >
              <span className="pointer-events-none absolute top-[1.5px] inset-x-1 h-[38%] rounded-t-[7px] bg-gradient-to-b from-white/75 to-white/10" />
              <CheckSquare size={15} className="relative z-10 stroke-[2.5]" />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSearch}
            className="relative w-8 h-8 rounded-full bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] text-[#451A03] border border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/35 border-b-[3px] border-b-[#78350F] shadow-[0_2.5px_0_rgba(120,53,15,0.38),0_4px_10px_rgba(217,119,6,0.28),inset_0_1px_0_rgba(255,255,255,0.8)] flex items-center justify-center active:translate-y-[1.5px] transition-transform cursor-pointer overflow-hidden"
            title="البحث عن روم أو مستخدم"
          >
            <span className="pointer-events-none absolute top-[1.5px] inset-x-1 h-[38%] rounded-full bg-gradient-to-b from-white/75 to-white/10" />
            <Search size={15} className="relative z-10 stroke-[2.6]" />
          </button>
        </div>
      </header>

      {/* 2. BODY CONTENT */}
      <div ref={bodySwipeRef} className="flex-1 relative overflow-hidden min-h-0 z-10">
        {/* Panel 1: مشهور */}
        <div
          ref={popularPaneRef}
          aria-hidden={activeHeaderTab !== 'popular'}
          data-subtab-active={activeHeaderTab === 'popular' ? 'true' : 'false'}
          className="absolute inset-0 subtab-pane-layer flex flex-col z-10 overflow-hidden"
        >
          <PullToRefreshIndicator
            pullDistance={activeHeaderTab === 'popular' ? pullDistance : 0}
            isRefreshing={activeHeaderTab === 'popular' && isRefreshing}
            justRefreshed={activeHeaderTab === 'popular' && justRefreshed}
          />
          <main
            ref={popularScrollRef}
            style={{
              paddingBottom: 'calc(6.75rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))',
            }}
            className={`w-full h-full overflow-y-auto overscroll-y-contain px-3.5 pt-1 space-y-3.5 scrollbar-none ${
              activeHeaderTab === 'popular' && justRefreshed ? 'ptr-rooms-refresh' : ''
            }`}
          >
            {/* HERO BANNER CAROUSEL IN ORNATE GOLDEN FRAME */}
            <div data-no-tab-swipe="true">
              <HomeHeroBanner
                banners={banners}
                isTabActive={isTabActive && activeHeaderTab === 'popular'}
                userOwnedRoom={userOwnedRoom}
                onSelectRoom={onSelectRoom}
                onOpenCreateRoom={onOpenCreateRoom}
              />
            </div>

            {/* 3. ORNATE GOLDEN THRONE FEATURE CARDS (القائمة | السي بي | العائلة) */}
                <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                  {/* Card 1: القائمة (Top 3 Real Rooms - Dynamic) */}
                  <GoldenThroneFeatureCard
                    title="القائمة"
                    ribbonGradient="from-[#B91C1C] to-[#DC2626]"
                    stageGradient="from-[#7F1D1D] via-[#B91C1C] to-[#991B1B]"
                    onClick={() => setRankingSection('rooms')}
                  >
                    <div className="flex items-end justify-center gap-1 pb-0.5">
                      <SafeCircleAvatar
                        key={`room-2-${top2Room?.id || 'none'}-${top2Room?.img || ''}`}
                        label={top2Room?.name || '2'}
                        src={top2Room?.img}
                        alt={top2Room?.name}
                        gradient="from-sky-400 to-blue-600"
                        borderClass="border-sky-200"
                        sizeClass="w-5 h-5"
                      />
                      <div className="-translate-y-1 relative">
                        <SafeCircleAvatar
                          key={`room-1-${top1Room?.id || 'none'}-${top1Room?.img || ''}`}
                          label={top1Room?.name || '1'}
                          src={top1Room?.img}
                          alt={top1Room?.name}
                          gradient="from-amber-400 to-orange-500"
                          borderClass="border-2 border-[#FFE47A]"
                          sizeClass="w-7 h-7"
                        />
                        <Crown size={9} className="absolute -top-2 left-1/2 -translate-x-1/2 text-[#FFE47A] fill-[#FFE47A]" />
                      </div>
                      <SafeCircleAvatar
                        key={`room-3-${top3Room?.id || 'none'}-${top3Room?.img || ''}`}
                        label={top3Room?.name || '3'}
                        src={top3Room?.img}
                        alt={top3Room?.name}
                        gradient="from-pink-500 to-rose-600"
                        borderClass="border-orange-200"
                        sizeClass="w-5 h-5"
                      />
                    </div>
                  </GoldenThroneFeatureCard>

                  {/* Card 2: السي بي (Top 1 Real CP Couple - Original Two Avatars + Heart Between Them) */}
                  <GoldenThroneFeatureCard
                    title="السي بي"
                    ribbonGradient="from-[#9333EA] to-[#DB2777]"
                    stageGradient="from-[#581C87] via-[#7E22CE] to-[#6B21A8]"
                    onClick={() => setRankingSection('charm')}
                  >
                    <div className="flex items-center justify-center pb-1" dir="ltr">
                      <SafeCircleAvatar
                        key={`cp-b-${topCouple?.id || 'none'}-${topCouple?.avatarB || ''}`}
                        label={topCouple?.nameB || 'ر'}
                        src={topCouple?.avatarB}
                        alt={topCouple?.nameB}
                        gradient="from-rose-400 to-pink-600"
                        borderClass="border-[#FFE47A] -mr-1"
                        sizeClass="w-6 h-6"
                      />
                      <div className="w-5 h-5 rounded-full bg-white flex items-center justify-center text-pink-600 shadow-sm z-10 shrink-0">
                        <Heart size={10} className="fill-pink-600" />
                      </div>
                      <SafeCircleAvatar
                        key={`cp-a-${topCouple?.id || 'none'}-${topCouple?.avatarA || ''}`}
                        label={topCouple?.nameA || 'م'}
                        src={topCouple?.avatarA}
                        alt={topCouple?.nameA}
                        gradient="from-indigo-400 to-purple-600"
                        borderClass="border-[#FFE47A] -ml-1"
                        sizeClass="w-6 h-6"
                      />
                    </div>
                  </GoldenThroneFeatureCard>

                  {/* Card 3: العائلة (Top 3 Real Families - Dynamic) */}
                  <GoldenThroneFeatureCard
                    title="العائلة"
                    ribbonGradient="from-[#5B21B6] to-[#7C3AED]"
                    stageGradient="from-[#3B0764] via-[#5B21B6] to-[#4C1D95]"
                    onClick={() => setRankingSection('family')}
                  >
                    <div className="flex items-end justify-center gap-1 pb-0.5">
                      <SafeCircleAvatar
                        key={`fam-2-${top2Fam?.id || 'none'}-${top2Fam?.img || ''}`}
                        label={top2Fam?.name || '2'}
                        src={top2Fam?.img}
                        alt={top2Fam?.name}
                        gradient="from-sky-400 to-indigo-600"
                        borderClass="border-[#BFDBFE]"
                        sizeClass="w-5 h-5"
                      />
                      <div className="-translate-y-1 relative">
                        <SafeCircleAvatar
                          key={`fam-1-${top1Fam?.id || 'none'}-${top1Fam?.img || ''}`}
                          label={top1Fam?.name || '1'}
                          src={top1Fam?.img}
                          alt={top1Fam?.name}
                          gradient="from-yellow-400 to-amber-600"
                          borderClass="border-2 border-[#FFE47A] z-10"
                          sizeClass="w-7 h-7"
                        />
                        <Crown size={9} className="absolute -top-2 left-1/2 -translate-x-1/2 text-[#FFE47A] fill-[#FFE47A]" />
                      </div>
                      <SafeCircleAvatar
                        key={`fam-3-${top3Fam?.id || 'none'}-${top3Fam?.img || ''}`}
                        label={top3Fam?.name || '3'}
                        src={top3Fam?.img}
                        alt={top3Fam?.name}
                        gradient="from-[#A78BFA] to-[#6D28D9]"
                        borderClass="border-[#DDD6FE]"
                        sizeClass="w-5 h-5"
                      />
                    </div>
                  </GoldenThroneFeatureCard>
                </div>

            {/* 4. 3D SCULPTED CATEGORY FILTER KEYCAPS (24K Gold Active / Porcelain Royal Inactive) */}
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-none py-1">
              {/* شائع 🔥 */}
              <button
                type="button"
                onClick={() => setActiveCategory('trending')}
                className={`relative overflow-hidden px-4 py-1.5 rounded-full text-xs font-black transition-all shrink-0 active:translate-y-[1.5px] flex items-center gap-1.5 border border-b-[3px] cursor-pointer whitespace-nowrap ${
                  activeCategory === 'trending'
                    ? 'bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] text-[#451A03] border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/30 border-b-[#78350F] shadow-[0_2.5px_0_rgba(120,53,15,0.3),0_4px_10px_rgba(217,119,6,0.26),inset_0_1px_0_rgba(255,255,255,0.85)]'
                    : 'bg-gradient-to-b from-[#FFFFFF] via-[#F8F5FF] to-[#EDE7FE] text-[#4C1D95] border-[#FFFDF7] border-b-[#B9A7F5] shadow-[0_2px_0_rgba(124,58,237,0.14),0_2px_6px_rgba(91,33,182,0.08)] hover:to-[#E4DBFD]'
                }`}
              >
                {activeCategory === 'trending' && (
                  <span className="pointer-events-none absolute top-[1.5px] inset-x-1.5 h-[38%] rounded-full bg-gradient-to-b from-white/75 to-white/10" />
                )}
                <Flame size={13} className={`relative z-10 ${activeCategory === 'trending' ? 'text-[#9A3412] fill-[#9A3412]' : 'text-[#7C3AED]'}`} />
                <span className="relative z-10">شائع</span>
              </button>

              {/* ألعاب 🎮 */}
              <button
                type="button"
                onClick={() => setActiveCategory('games')}
                className={`relative overflow-hidden px-3.5 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 active:translate-y-[1.5px] flex items-center gap-1 border border-b-[3px] cursor-pointer whitespace-nowrap ${
                  activeCategory === 'games'
                    ? 'bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] text-[#451A03] border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/30 border-b-[#78350F] font-black shadow-[0_2.5px_0_rgba(120,53,15,0.3),0_4px_10px_rgba(217,119,6,0.26),inset_0_1px_0_rgba(255,255,255,0.85)]'
                    : 'bg-gradient-to-b from-[#FFFFFF] via-[#F8F5FF] to-[#EDE7FE] text-[#4C1D95] border-[#FFFDF7] border-b-[#B9A7F5] shadow-[0_2px_0_rgba(124,58,237,0.14),0_2px_6px_rgba(91,33,182,0.08)] hover:to-[#E4DBFD]'
                }`}
              >
                {activeCategory === 'games' && (
                  <span className="pointer-events-none absolute top-[1.5px] inset-x-1.5 h-[38%] rounded-full bg-gradient-to-b from-white/75 to-white/10" />
                )}
                <Gamepad2 size={13} className="relative z-10" />
                <span className="relative z-10">ألعاب</span>
              </button>

              {/* فيديو/موسيقى 🎵 */}
              <button
                type="button"
                onClick={() => setActiveCategory('music')}
                className={`relative overflow-hidden px-3.5 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 active:translate-y-[1.5px] flex items-center gap-1 border border-b-[3px] cursor-pointer whitespace-nowrap ${
                  activeCategory === 'music'
                    ? 'bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] text-[#451A03] border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/30 border-b-[#78350F] font-black shadow-[0_2.5px_0_rgba(120,53,15,0.3),0_4px_10px_rgba(217,119,6,0.26),inset_0_1px_0_rgba(255,255,255,0.85)]'
                    : 'bg-gradient-to-b from-[#FFFFFF] via-[#F8F5FF] to-[#EDE7FE] text-[#4C1D95] border-[#FFFDF7] border-b-[#B9A7F5] shadow-[0_2px_0_rgba(124,58,237,0.14),0_2px_6px_rgba(91,33,182,0.08)] hover:to-[#E4DBFD]'
                }`}
              >
                {activeCategory === 'music' && (
                  <span className="pointer-events-none absolute top-[1.5px] inset-x-1.5 h-[38%] rounded-full bg-gradient-to-b from-white/75 to-white/10" />
                )}
                <Music size={13} className="relative z-10" />
                <span className="relative z-10">فيديو/موسيقى</span>
              </button>

              {/* الدولة */}
              <button
                type="button"
                onClick={() => setShowCountryPicker(true)}
                className={`relative overflow-hidden px-3.5 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 active:translate-y-[1.5px] flex items-center gap-1 border border-b-[3px] cursor-pointer whitespace-nowrap ${
                  activeCategory === 'country'
                    ? 'bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] text-[#451A03] border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/30 border-b-[#78350F] font-black shadow-[0_2.5px_0_rgba(120,53,15,0.3),0_4px_10px_rgba(217,119,6,0.26),inset_0_1px_0_rgba(255,255,255,0.85)]'
                    : 'bg-gradient-to-b from-[#FFFFFF] via-[#F8F5FF] to-[#EDE7FE] text-[#4C1D95] border-[#FFFDF7] border-b-[#B9A7F5] shadow-[0_2px_0_rgba(124,58,237,0.14),0_2px_6px_rgba(91,33,182,0.08)] hover:to-[#E4DBFD]'
                }`}
              >
                {activeCategory === 'country' && (
                  <span className="pointer-events-none absolute top-[1.5px] inset-x-1.5 h-[38%] rounded-full bg-gradient-to-b from-white/75 to-white/10" />
                )}
                <CountryFlagBadge value={selectedCountry.flag} flagOnly />
                <span className="relative z-10">{countryName(selectedCountry.name)}</span>
              </button>
            </div>

            {/* Optional Quick Games Strip when Games Tab is active */}
            {activeCategory === 'games' && onOpenGame && (
              <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {[
                  { id: 'sky_throne', name: 'عرش السماء ⚡', emoji: '👑', image: skyThroneCover, gradient: 'from-[#581C87] to-[#1E0738]' },
                  { id: 'slots_spin', name: 'سبين SLOTS 🎰', emoji: '🎰', image: slotsSpinCover, gradient: 'from-[#4C12A8] to-[#120438]' },
                  { id: 'fruit_grid', name: 'Fruit 🍓', emoji: '🍓', image: fruitGridCover, gradient: 'from-[#6B21D6] to-[#26075C]' },
                  { id: 'bear_feast', name: 'وليمة الدب 🐻', emoji: '🐻', image: bearFeastCover, gradient: 'from-[#5B0F2D] to-[#17020B]' },
                  { id: 'fruit77', name: 'Fruit77 🎰', emoji: '🎰', image: fruit77Cover, gradient: 'from-[#4A0A77] to-[#120224]' },
                  { id: 'fishing', name: 'صيد السمك ⚓', emoji: '🎣', image: fishingCover, gradient: 'from-[#063A63] to-[#021020]' },
                ].map((game) => (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => onOpenGame(game.id)}
                    className="w-24 shrink-0 bg-gradient-to-b from-[#FFFFFF] to-[#F6F2FF] border border-[#DDD6FE] border-b-[3px] border-b-[#B45309]/50 rounded-2xl p-2 flex flex-col items-center gap-1.5 shadow-[0_3px_10px_rgba(124,58,237,0.1)] active:translate-y-[1.5px] transition-all cursor-pointer hover:border-[#F59E0B]"
                  >
                    <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${game.gradient} border-[1.5px] border-[#FDE047]/80 shadow-[0_3px_8px_rgba(76,29,149,0.24),inset_0_1px_0_rgba(255,255,255,0.35)] flex items-center justify-center text-2xl overflow-hidden`}>
                      {game.image ? (
                        <img src={game.image} alt={game.name} referrerPolicy="no-referrer" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                      ) : (
                        <span>{game.emoji}</span>
                      )}
                    </div>
                    <span className="font-black text-[11px] text-[#2E1065] truncate w-full text-center">
                      {game.name}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* 5. TOP 2 FEATURED ROYAL ROOMS (Golden #1 Frame & Sapphire #2 Frame) */}
            {topFeaturedRooms.length > 0 && (
              <div className="grid grid-cols-2 gap-3.5 pt-3 pb-1">
                {topFeaturedRooms.map((room, idx) => (
                  <div
                    key={room.id}
                    onClick={() => onSelectRoom(room)}
                    className="bg-white rounded-[22px] p-2 border border-[#E9E4F5] shadow-[0_4px_14px_rgba(91,33,182,0.08)] flex flex-col gap-2 cursor-pointer group active:scale-[0.98] transition-all hover:border-[#7C3AED] hover:shadow-md"
                  >
                    <TopRoomWingedFrame rank={idx === 0 ? 1 : 2}>
                      <div className="relative aspect-square w-full">
                        <img
                          src={room.image}
                          alt={room.name}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent pointer-events-none" />

                        {/* Favorite Star */}
                        <button
                          type="button"
                          onClick={(e) => onToggleFollowRoom(e, room.id)}
                          className="absolute top-2 right-2 z-10 w-7 h-7 rounded-full bg-black/68 flex items-center justify-center text-yellow-300 hover:scale-110 active:scale-90 transition-transform cursor-pointer"
                          title="إضافة للمفضلة"
                        >
                          <Star
                            size={13}
                            className={followedRoomIds.includes(room.id) ? 'fill-yellow-400 text-yellow-400' : 'text-white'}
                          />
                        </button>

                        {/* Bottom-Left: Listeners Equalizer / PK */}
                        <div className="absolute bottom-2 left-2 z-10 flex items-center gap-1">
                          {room.isPk ? (
                            <div className="flex items-center gap-1 bg-black/78 px-2 py-0.5 rounded-full border border-pink-400/50 text-[10px] font-black text-white tabular-nums">
                              <span className="text-pink-300">{room.listenersCount}</span>
                              <span className="bg-gradient-to-r from-pink-500 to-rose-600 text-white px-1 rounded text-[8px]">
                                PK
                              </span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 bg-black/78 px-2 py-0.5 rounded-full border border-white/20 text-[10px] font-bold text-white tabular-nums">
                              <span>{room.listenersCount}</span>
                              <span className="text-amber-300 tracking-tighter font-mono">ılı</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </TopRoomWingedFrame>

                    <div className="flex items-center justify-between gap-1 px-1">
                      <h3 data-no-translate="true" className="font-black text-[#1B1333] text-xs sm:text-sm truncate flex-1">
                        {room.name}
                      </h3>
                      <span className="text-sm shrink-0 inline-flex items-center" title="الدولة">
                        <CountryFlagBadge value={room.countryFlag} flagOnly />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 6. REMAINING ROOMS AS CLEAN HORIZONTAL VIP CARDS */}
            {listRooms.length > 0 && (
              <div className="flex flex-col gap-2.5 pt-1">
                {listRooms.map((room) => (
                  <div
                    key={room.id}
                    onClick={() => onSelectRoom(room)}
                    className="bg-white rounded-2xl p-2.5 border border-[#E9E4F5] shadow-[0_2px_10px_rgba(91,33,182,0.06)] flex items-center justify-between gap-3 cursor-pointer hover:border-[#7C3AED] hover:shadow-[0_4px_16px_rgba(91,33,182,0.12)] active:scale-[0.99] transition-all group scroll-card"
                  >
                    {/* Start side details */}
                    <div className="flex-1 min-w-0 flex flex-col gap-1.5 ps-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black text-[#FEF3C7] bg-gradient-to-b from-[#7C3AED] to-[#4C1D95] border border-[#DDD6FE]/40 shadow-xs shrink-0">
                          {room.mode || 'صوتية'}
                        </span>
                        <h3 data-no-translate="true" className="font-black text-[#1B1333] text-sm truncate">
                          {room.name}
                        </h3>
                        <span className="text-sm shrink-0 inline-flex items-center">
                          <CountryFlagBadge value={room.countryFlag} flagOnly />
                        </span>
                      </div>

                      <p
                        data-no-translate={room.description ? 'true' : undefined}
                        className="text-[11px] text-[#5B507A] truncate font-medium"
                      >
                        {room.description || 'غرفة دردشة صوتية حية'}
                      </p>

                      <div className="flex items-center gap-2 pt-0.5">
                        <span className="bg-[#F5F3FF] border border-[#E5E0F3] text-[#5B21B6] text-[10px] font-black px-2 py-0.5 rounded-full inline-flex items-center gap-1 tabular-nums">
                          <span>{room.listenersCount}</span>
                          <span className="text-[#D97706] font-mono">ılı</span>
                        </span>
                        <button
                          type="button"
                          onClick={(e) => onToggleFollowRoom(e, room.id)}
                          className="p-1 rounded-full hover:bg-[#F5F3FF] text-[#7C3AED] cursor-pointer"
                          title="إضافة للمفضلة"
                        >
                          <Star
                            size={14}
                            className={followedRoomIds.includes(room.id) ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#7E729F]'}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Room cover thumbnail with clean smooth border */}
                    <div className="relative w-20 h-20 rounded-2xl overflow-hidden border border-[#E5E0F3] shadow-sm shrink-0 bg-[#0D0A18]">
                      <img
                        src={room.image}
                        alt={room.name}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Empty State when no active rooms exist */}
            {displayRooms.length === 0 && (
              <div className="bg-white rounded-2xl p-6 border border-[#E0D8F5] border-b-[3px] border-b-[#C4B5FD] shadow-[0_4px_14px_rgba(124,58,237,0.06)] text-center flex flex-col items-center gap-2.5 mt-2">
                <div className="w-12 h-12 rounded-full bg-gradient-to-b from-[#FFFBEB] to-[#EDE9FE] border border-[#FDE68A] border-b-[3px] border-b-[#B45309] text-[#B45309] flex items-center justify-center shadow-sm">
                  <Crown size={22} />
                </div>
                <h3 className="text-sm font-black text-[#1B1333]">
                  {activeCategory === 'trending'
                    ? 'لا توجد غرف نشطة حالياً'
                    : 'لا توجد غرف نشطة في هذا القسم حالياً'}
                </h3>
                <p className="text-xs text-[#5B507A] font-medium max-w-xs leading-relaxed">
                  {activeCategory === 'trending'
                    ? 'تظهر الغرف هنا تلقائياً فور دخول الأعضاء إليها، وتتصدر الغرف الأكثر تواجداً في الأعلى.'
                    : 'تظهر الغرف هنا عند وجود أعضاء بداخلها.'}
                </p>
                <div className="flex items-center gap-2 flex-wrap justify-center mt-1">
                  {activeCategory !== 'trending' && (
                    <button
                      type="button"
                      onClick={() => setActiveCategory('trending')}
                      className="bg-gradient-to-b from-white to-[#EDE9FE] border border-white border-b-[3px] border-b-[#B9A7F5] text-[#4C1D95] font-black text-xs px-4 py-2.5 rounded-full shadow-xs active:translate-y-[1.5px] transition-all cursor-pointer"
                    >
                      عرض كل الغرف النشطة
                    </button>
                  )}
                  {onOpenCreateRoom && (
                    <button
                      type="button"
                      onClick={onOpenCreateRoom}
                      className="relative overflow-hidden bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] border border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/30 border-b-[3px] border-b-[#78350F] text-[#451A03] font-black text-xs px-5 py-2.5 rounded-full shadow-[0_3px_0_rgba(120,53,15,0.3),0_4px_10px_rgba(217,119,6,0.26)] active:translate-y-[1.5px] transition-all cursor-pointer"
                    >
                      <span className="pointer-events-none absolute top-[1.5px] inset-x-1.5 h-[38%] rounded-full bg-gradient-to-b from-white/75 to-white/10" />
                      <span className="relative z-10">إنشاء غرفة صوتية</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </main>
        </div>

        {/* Panel 2: الخاص بي (My Space Feed) */}
        <div
          ref={myspacePaneRef}
          aria-hidden={activeHeaderTab !== 'myspace'}
          data-subtab-active={activeHeaderTab === 'myspace' ? 'true' : 'false'}
          className="absolute inset-0 subtab-pane-layer flex flex-col z-10 overflow-hidden"
        >
          {myspaceMounted && (
          <>
          <PullToRefreshIndicator
            pullDistance={activeHeaderTab === 'myspace' ? pullDistance : 0}
            isRefreshing={activeHeaderTab === 'myspace' && isRefreshing}
            justRefreshed={activeHeaderTab === 'myspace' && justRefreshed}
          />
          <main
            ref={myspaceScrollRef}
            style={{ paddingBottom: 'calc(6.75rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
            className={`w-full h-full overflow-y-auto overscroll-y-contain px-4 pt-1.5 space-y-3.5 scrollbar-none relative ${
              activeHeaderTab === 'myspace' && justRefreshed ? 'ptr-rooms-refresh' : ''
            }`}
          >
            {/* USER OWNED ROOM CARD */}
            <div
              onClick={() => {
                if (userOwnedRoom) {
                  onSelectRoom(userOwnedRoom);
                } else if (onOpenCreateRoom) {
                  onOpenCreateRoom();
                }
              }}
              className="bg-white rounded-2xl shadow-[0_2px_12px_rgba(124,58,237,0.08)] border border-[#E5E0F3] p-3 flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition-all hover:border-[#7C3AED] group"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="relative shrink-0">
                  {userOwnedRoom?.image || currentUser.avatar ? (
                    <img
                      src={userOwnedRoom?.image || currentUser.avatar}
                      loading="lazy"
                      decoding="async"
                      className="w-14 h-14 rounded-xl object-cover shadow-xs border-2 border-[#D97706]/60 group-hover:scale-105 transition-transform"
                      alt=""
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-gradient-to-tr from-[#7C3AED] to-[#8B5CF6] flex items-center justify-center text-white font-black text-lg">
                      {currentUser.name?.slice(0, 1) || 'غ'}
                    </div>
                  )}
                  {userOwnedRoom && (
                    <div className="absolute -bottom-1 -right-1 bg-gradient-to-r from-[#D97706] to-[#F59E0B] text-white rounded px-1 text-[7.5px] font-black shadow-xs border border-[#FDE68A]/70">
                      👑
                    </div>
                  )}
                </div>

                <div className="flex flex-col min-w-0 flex-1 ps-0.5">
                  <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                    <h3
                      data-no-translate={userOwnedRoom?.name ? 'true' : undefined}
                      className="font-black text-[#1B1333] text-sm truncate max-w-[130px]"
                    >
                      {userOwnedRoom?.name || 'غرفتي الصوتية'}
                    </h3>
                    <span className="bg-gradient-to-tr from-[#D97706] to-[#F59E0B] text-white text-[9px] font-black px-1.5 py-0.2 rounded flex items-center gap-0.5 border border-[#FDE68A]/60 shadow-xs">
                      <span>🛡️</span>
                      <span>1</span>
                    </span>
                    <span className="text-sm select-none inline-flex items-center">
                      <CountryFlagBadge value={userOwnedRoom?.country || currentUser.country || '🇸🇾'} flagOnly />
                    </span>
                  </div>
                  <p
                    data-no-translate={userOwnedRoom?.description ? 'true' : undefined}
                    className="text-[11px] text-[#5B507A] truncate font-medium"
                  >
                    {userOwnedRoom?.description || 'مرحباً بك في غرفتي، دعنا ندردش معاً...'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 text-xs font-bold text-[#D97706] pe-1 tabular-nums">
                <span className="font-mono text-xs">
                  {userOwnedRoom ? (liveRoomCounts[String(userOwnedRoom.id)] || 0) : 0}
                </span>
                <div className="flex items-end gap-0.5 h-3.5">
                  <span className="w-1 h-2 bg-[#F59E0B] rounded-full animate-pulse" />
                  <span className="w-1 h-3 bg-[#F59E0B] rounded-full animate-pulse" style={{ animationDelay: '150ms' }} />
                  <span className="w-1 h-3.5 bg-[#F59E0B] rounded-full animate-pulse" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>

            {/* 3D SUB-FILTER KEYCAPS */}
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-none py-1">
              <button
                type="button"
                onClick={() => setMySpaceSubTab('recent')}
                className={`relative overflow-hidden px-4 py-1.5 rounded-full text-xs font-bold transition-all active:translate-y-[1.5px] cursor-pointer whitespace-nowrap border border-b-[3px] ${
                  mySpaceSubTab === 'recent'
                    ? 'bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] text-[#451A03] border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/30 border-b-[#78350F] font-black shadow-[0_2.5px_0_rgba(120,53,15,0.3),0_4px_10px_rgba(217,119,6,0.26),inset_0_1px_0_rgba(255,255,255,0.85)]'
                    : 'bg-gradient-to-b from-[#FFFFFF] via-[#F8F5FF] to-[#EDE7FE] text-[#4C1D95] border-[#FFFDF7] border-b-[#B9A7F5] shadow-[0_2px_0_rgba(124,58,237,0.14),0_2px_6px_rgba(91,33,182,0.08)]'
                }`}
              >
                {mySpaceSubTab === 'recent' && (
                  <span className="pointer-events-none absolute top-[1.5px] inset-x-1.5 h-[38%] rounded-full bg-gradient-to-b from-white/75 to-white/10" />
                )}
                <span className="relative z-10">حديث</span>
              </button>

              <button
                type="button"
                onClick={() => setMySpaceSubTab('rooms')}
                className={`relative overflow-hidden px-4 py-1.5 rounded-full text-xs font-bold transition-all active:translate-y-[1.5px] cursor-pointer whitespace-nowrap border border-b-[3px] ${
                  mySpaceSubTab === 'rooms'
                    ? 'bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] text-[#451A03] border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/30 border-b-[#78350F] font-black shadow-[0_2.5px_0_rgba(120,53,15,0.3),0_4px_10px_rgba(217,119,6,0.26),inset_0_1px_0_rgba(255,255,255,0.85)]'
                    : 'bg-gradient-to-b from-[#FFFFFF] via-[#F8F5FF] to-[#EDE7FE] text-[#4C1D95] border-[#FFFDF7] border-b-[#B9A7F5] shadow-[0_2px_0_rgba(124,58,237,0.14),0_2px_6px_rgba(91,33,182,0.08)]'
                }`}
              >
                {mySpaceSubTab === 'rooms' && (
                  <span className="pointer-events-none absolute top-[1.5px] inset-x-1.5 h-[38%] rounded-full bg-gradient-to-b from-white/75 to-white/10" />
                )}
                <span className="relative z-10">الغرف المتابعة</span>
              </button>

              <button
                type="button"
                onClick={() => setMySpaceSubTab('users')}
                className={`relative overflow-hidden px-4 py-1.5 rounded-full text-xs font-bold transition-all active:translate-y-[1.5px] cursor-pointer whitespace-nowrap border border-b-[3px] ${
                  mySpaceSubTab === 'users'
                    ? 'bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] text-[#451A03] border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/30 border-b-[#78350F] font-black shadow-[0_2.5px_0_rgba(120,53,15,0.3),0_4px_10px_rgba(217,119,6,0.26),inset_0_1px_0_rgba(255,255,255,0.85)]'
                    : 'bg-gradient-to-b from-[#FFFFFF] via-[#F8F5FF] to-[#EDE7FE] text-[#4C1D95] border-[#FFFDF7] border-b-[#B9A7F5] shadow-[0_2px_0_rgba(124,58,237,0.14),0_2px_6px_rgba(91,33,182,0.08)]'
                }`}
              >
                {mySpaceSubTab === 'users' && (
                  <span className="pointer-events-none absolute top-[1.5px] inset-x-1.5 h-[38%] rounded-full bg-gradient-to-b from-white/75 to-white/10" />
                )}
                <span className="relative z-10">المستخدمون المتابعون</span>
              </button>
            </div>

            {/* TAB CONTENT 1: الغرف المتابعة */}
            {mySpaceSubTab === 'rooms' && (
              <div className="flex flex-col gap-3 pt-2">
                {displayedFollowedRooms.length === 0 ? (
                  <div className="flex flex-col items-center justify-center text-center py-12 px-4 select-none">
                    <CuteEmptyBoxIllustration />
                    <h4 className="font-black text-[#1B1333] text-sm mt-3 mb-1">
                      لم تتابع أي غرفة بعد
                    </h4>
                    <p className="text-xs text-[#5B507A] max-w-xs mb-4">
                      تابع غرف أصدقائك المفضلة لتصل إليها وتتواصل معهم بضغطة واحدة!
                    </p>
                    <button
                      type="button"
                      onClick={() => handleTabSwitch('popular')}
                      className="relative overflow-hidden bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] border border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/30 border-b-[3px] border-b-[#78350F] active:translate-y-[1.5px] text-[#451A03] font-black text-xs px-8 py-2.5 rounded-full shadow-[0_3px_0_rgba(120,53,15,0.28),0_4px_10px_rgba(217,119,6,0.25)] transition-all cursor-pointer"
                    >
                      <span className="pointer-events-none absolute top-[1.5px] inset-x-2 h-[38%] rounded-full bg-gradient-to-b from-white/75 to-white/10" />
                      <span className="relative z-10">استكشف الغرف المشهورة</span>
                    </button>
                  </div>
                ) : (
                  displayedFollowedRooms.map(room => (
                    <div
                      key={room.id}
                      onClick={() => onSelectRoom(room)}
                      className="bg-white rounded-2xl p-3 border border-[#E5E0F3] shadow-xs flex items-center justify-between gap-3 cursor-pointer transition-all hover:border-[#7C3AED] group"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="relative shrink-0">
                          <img src={room.image} loading="lazy" decoding="async" className="w-13 h-13 rounded-xl border-2 border-[#D97706]/50 object-cover shadow-xs" alt="" referrerPolicy="no-referrer" />
                          <div className="absolute -bottom-1 -right-1 bg-gradient-to-r from-[#D97706] to-[#F59E0B] text-white rounded px-1 text-[7.5px] font-black shadow-xs">LIVE</div>
                        </div>
                        <div className="flex flex-col min-w-0">
                          <h4 data-no-translate="true" className="font-black text-[#1B1333] text-xs truncate mb-0.5">{room.name}</h4>
                          <p
                            data-no-translate={room.description ? 'true' : undefined}
                            className="text-[10px] text-[#5B507A] line-clamp-1 font-medium"
                          >
                            {room.description || 'غرفة صوتية'}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[9px] font-bold bg-[#F5F3FF] text-[#5B21B6] px-1.5 py-0.2 rounded border border-[#DDD6FE]">
                              {room.mode}
                            </span>
                            <span className="text-[9px] text-emerald-600 font-bold flex items-center gap-0.5 tabular-nums">
                              <span>●</span> {liveRoomCounts[String(room.id)] || 0} متصل
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => onToggleFollowRoom(e, room.id)}
                        className="p-2 rounded-xl transition-all text-[#F59E0B] hover:bg-[#F5F3FF] shrink-0 cursor-pointer"
                        title="إلغاء من المفضلة"
                      >
                        <Star size={18} className="fill-[#F59E0B]" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* TAB CONTENT 2: حديث */}
            {mySpaceSubTab === 'recent' && (
              <div className="flex flex-col gap-3 pt-2">
                {recentVisitedRooms.length > 0 && (
                  <div className="flex items-center justify-between px-1 text-xs text-[#5B507A] font-bold">
                    <span className="flex items-center gap-1 text-[#6D28D9]">
                      <Clock size={12} />
                      <span>آخر 10 رومات زرتها</span>
                    </span>
                    {onClearRecentRooms && (
                      <button
                        type="button"
                        onClick={onClearRecentRooms}
                        className="text-red-500 hover:text-red-600 text-[11px] flex items-center gap-1 cursor-pointer font-bold"
                      >
                        <Trash2 size={11} />
                        <span>مسح السجل</span>
                      </button>
                    )}
                  </div>
                )}

                {recentVisitedRooms.length === 0 ? (
                  <div className="flex flex-col items-center justify-center text-center py-12 px-4 select-none">
                    <CuteEmptyBoxIllustration />
                    <h4 className="font-black text-[#1B1333] text-sm mt-3 mb-1">
                      سجل الزيارات فارغ
                    </h4>
                    <p className="text-xs text-[#5B507A] max-w-xs mb-4">
                      لم تقم بزيارة أي غرفة صوتية مؤخراً. انضم الآن إلى إحدى الغرف!
                    </p>
                    <button
                      type="button"
                      onClick={() => handleTabSwitch('popular')}
                      className="relative overflow-hidden bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] border border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/30 border-b-[3px] border-b-[#78350F] active:translate-y-[1.5px] text-[#451A03] font-black text-xs px-8 py-2.5 rounded-full shadow-[0_3px_0_rgba(120,53,15,0.28),0_4px_10px_rgba(217,119,6,0.25)] transition-all cursor-pointer"
                    >
                      <span className="pointer-events-none absolute top-[1.5px] inset-x-2 h-[38%] rounded-full bg-gradient-to-b from-white/75 to-white/10" />
                      <span className="relative z-10">تصفح الغرف الآن</span>
                    </button>
                  </div>
                ) : (
                  recentVisitedRooms.map(room => (
                    <div
                      key={room.id}
                      onClick={() => onSelectRoom(room)}
                      className="bg-white rounded-2xl p-3 border border-[#E5E0F3] shadow-xs flex items-center justify-between gap-3 cursor-pointer transition-all hover:border-[#7C3AED] group"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <img src={room.image} loading="lazy" decoding="async" className="w-13 h-13 rounded-xl border-2 border-[#D97706]/50 object-cover shadow-xs shrink-0" alt="" referrerPolicy="no-referrer" />
                        <div className="flex flex-col min-w-0">
                          <h4 data-no-translate="true" className="font-black text-[#1B1333] text-xs truncate mb-0.5">{room.name}</h4>
                          <p
                            data-no-translate={room.description ? 'true' : undefined}
                            className="text-[10px] text-[#5B507A] line-clamp-1 font-medium"
                          >
                            {room.description || 'غرفة صوتية'}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-[9px] font-bold bg-[#F5F3FF] text-[#5B21B6] px-1.5 py-0.2 rounded border border-[#DDD6FE]">
                              {room.mode}
                            </span>
                            <span className="text-[9px] text-emerald-600 font-bold flex items-center gap-0.5 tabular-nums">
                              <span>●</span> {liveRoomCounts[String(room.id)] || 0} متصل
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => onToggleFollowRoom(e, room.id)}
                        className={`p-2 rounded-xl transition-all cursor-pointer ${
                          followedRoomIds.includes(room.id)
                            ? 'text-[#F59E0B] hover:bg-[#F5F3FF]'
                            : 'text-gray-400 hover:text-[#F59E0B] hover:bg-[#F5F3FF]'
                        }`}
                      >
                        <Star size={18} className={followedRoomIds.includes(room.id) ? 'fill-[#F59E0B]' : ''} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* TAB CONTENT 3: المستخدمون المتابعون والمتابِعون */}
            {mySpaceSubTab === 'users' && (
              <div className="flex flex-col gap-3 pt-2">
                <div className="grid grid-cols-2 gap-1.5 bg-[#F5F3FF] p-1 rounded-2xl border border-[#DDD6FE]">
                  <button
                    type="button"
                    onClick={() => setUsersFollowMode('following')}
                    className={`py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer tabular-nums ${
                      usersFollowMode === 'following'
                        ? 'bg-white text-[#5B21B6] shadow-xs border border-[#DDD6FE]'
                        : 'text-[#5B507A] hover:text-[#1B1333]'
                    }`}
                  >
                    أتابعهم ({followedUserIds.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setUsersFollowMode('followers')}
                    className={`py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer tabular-nums ${
                      usersFollowMode === 'followers'
                        ? 'bg-white text-[#5B21B6] shadow-xs border border-[#DDD6FE]'
                        : 'text-[#5B507A] hover:text-[#1B1333]'
                    }`}
                  >
                    يتابعونني ({resolvedFollowerIds.length})
                  </button>
                </div>

                {(() => {
                  const activeUserIds = usersFollowMode === 'following' ? followedUserIds : resolvedFollowerIds;
                  if (activeUserIds.length === 0) {
                    return (
                      <div className="flex flex-col items-center justify-center text-center py-10 px-4 select-none">
                        <CuteEmptyBoxIllustration />
                        <h4 className="font-black text-[#1B1333] text-sm mt-3 mb-1">
                          {usersFollowMode === 'following' ? 'لا تتابع أي مستخدم بعد' : 'لا يوجد متابعون لك بعد'}
                        </h4>
                        <p className="text-xs text-[#5B507A] max-w-xs mb-4">
                          {usersFollowMode === 'following'
                            ? 'تابع المبدعين والأصدقاء لتصل لملفاتهم وتتواصل معهم في أي وقت!'
                            : 'تفاعل في الغرف الصوتية وشارك غرفتك ليتابعك الأصدقاء!'}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleTabSwitch('popular')}
                          className="relative overflow-hidden bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] border border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/30 border-b-[3px] border-b-[#78350F] active:translate-y-[1.5px] text-[#451A03] font-black text-xs px-8 py-2.5 rounded-full shadow-[0_3px_0_rgba(120,53,15,0.28),0_4px_10px_rgba(217,119,6,0.25)] transition-all cursor-pointer"
                        >
                          <span className="pointer-events-none absolute top-[1.5px] inset-x-2 h-[38%] rounded-full bg-gradient-to-b from-white/75 to-white/10" />
                          <span className="relative z-10">استكشف الأصدقاء في الغرف</span>
                        </button>
                      </div>
                    );
                  }

                  return activeUserIds.map(targetUid => {
                    const targetNum = Number(targetUid);
                    const regUser = homeUserMap.get(targetNum);
                    const mockUser = !regUser ? homeSeatUserByIdMap.get(targetNum) : undefined;
                    const displayedUser = regUser || mockUser || {
                      id: targetUid,
                      name: `مستخدم #${targetUid}`,
                      avatar: '',
                      level: 1,
                    };
                    const isAlsoFollowing = followedUserIds.includes(Number(targetUid));
                    const isFollowerOfMe = resolvedFollowerIds.includes(Number(targetUid));
                    const isMutual = isAlsoFollowing && isFollowerOfMe;

                    return (
                      <div
                        key={targetUid}
                        className="bg-white rounded-2xl p-3 border border-[#E0D8F5] border-b-[3px] border-b-[#C4B5FD] shadow-xs flex items-center justify-between gap-3 transition-all hover:border-[#F59E0B]"
                      >
                        <div
                          onClick={() => {
                            if (onOpenUserProfile) {
                              onOpenUserProfile(displayedUser);
                            } else if (onOpenProfile) {
                              onOpenProfile();
                            }
                          }}
                          className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1"
                        >
                          <div className="relative shrink-0">
                            {displayedUser.avatar ? (
                              <img src={displayedUser.avatar} loading="lazy" decoding="async" className="w-12 h-12 rounded-xl border-2 border-[#C4B5FD] object-cover shadow-xs" alt="" referrerPolicy="no-referrer" />
                            ) : (
                              <SafeCircleAvatar
                                label={displayedUser.name || 'م'}
                                gradient="from-[#7C3AED] to-[#6D28D9]"
                                borderClass="border-2 border-[#C4B5FD]"
                                sizeClass="w-12 h-12 rounded-xl"
                              />
                            )}
                            <div className="absolute -bottom-1.5 -right-1 z-10">
                              <LevelBadgeChip
                                level={getUserWealthInfo(displayedUser).level || displayedUser.level || 1}
                                kind="wealth"
                                size="xs"
                              />
                            </div>
                          </div>
                          <div className="flex flex-col min-w-0 ps-0.5">
                            <div className="flex items-center gap-1.5">
                              <h4 data-no-translate="true" className="font-black text-[#1B1333] text-xs truncate max-w-[115px]">{displayedUser.name}</h4>
                              {isMutual && (
                                <span className="text-[9px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.2 rounded-md shrink-0">
                                  صديق
                                </span>
                              )}
                            </div>
                            <span
                              data-no-translate={displayedUser.bio ? 'true' : undefined}
                              className="text-[10px] text-[#5B507A] line-clamp-1 font-medium mt-0.5"
                            >
                              {displayedUser.bio || `ID: ${displayedUser.id}`}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {onOpenChatWithUser && (
                            <button
                              type="button"
                              onClick={() => onOpenChatWithUser(displayedUser.id)}
                              className="relative overflow-hidden bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] text-[#451A03] border border-[#FFFBEB] border-b-[2.5px] border-b-[#78350F] px-3 py-1.5 rounded-xl text-[10px] font-black transition-all active:translate-y-[1px] flex items-center gap-1 cursor-pointer"
                            >
                              <span className="pointer-events-none absolute top-[1px] inset-x-1 h-[38%] rounded-t-md bg-gradient-to-b from-white/70 to-white/10" />
                              <MessageSquare size={11} className="relative z-10" />
                              <span className="relative z-10">محادثة</span>
                            </button>
                          )}

                          {onToggleFollowUser && (
                            <button
                              type="button"
                              onClick={() => onToggleFollowUser(displayedUser.id)}
                              className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold transition-all active:scale-95 cursor-pointer ${
                                isAlsoFollowing
                                  ? 'bg-[#F5F3FF] hover:bg-red-50 hover:text-red-600 text-[#5B21B6]'
                                  : 'bg-[#7C3AED] hover:bg-[#6D28D9] text-white'
                              }`}
                            >
                              {isAlsoFollowing ? 'إلغاء' : 'رد المتابعة'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            )}

            {/* Floating Sculpted 24K Gold Tasks Medallion Button */}
            {onOpenDailyTasks && (
              <button
                type="button"
                onClick={onOpenDailyTasks}
                className="absolute bottom-20 end-4 z-30 w-12 h-12 rounded-2xl bg-gradient-to-b from-[#FFFBEB] via-[#FDE047] via-[#F59E0B] to-[#B45309] shadow-[0_4px_0_#78350F,0_8px_18px_rgba(180,83,9,0.34)] flex items-center justify-center text-[#451A03] active:translate-y-[1.5px] transition-all cursor-pointer border-[2px] border-[#FFFBEB] ring-1 ring-inset ring-[#92400E]/35 overflow-hidden"
                title="المهام اليومية وتسجيل الدخول"
              >
                <span className="pointer-events-none absolute top-[2px] inset-x-1 h-[36%] rounded-t-xl bg-gradient-to-b from-white/75 to-white/10" />
                <div className="relative z-10 flex items-center justify-center">
                  <FileText size={22} className="drop-shadow-xs" />
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-white text-[#92400E] rounded-full flex items-center justify-center text-[8px] font-black shadow-xs">
                    ✓
                  </span>
                  <Pencil size={11} className="absolute -bottom-1 -left-1 text-[#78350F]" />
                </div>
              </button>
            )}
          </main>
          </>
          )}
        </div>
      </div>

      {/* UNIFIED FULL-SCREEN RANKING HUB (القائمة · السي بي · العائلة) */}
      {rankingModalMounted && (
        <Suspense fallback={null}>
          <CpRankingModal
            isOpen={rankingSection !== null}
            initialSection={rankingSection || 'rooms'}
            onClose={() => setRankingSection(null)}
            currentUser={currentUser}
            rooms={rooms}
            liveRoomCounts={liveRoomCounts}
            userOwnedRoom={userOwnedRoom}
            relationships={relationships}
            families={families}
            registeredUsers={registeredUsers}
            onSelectRoom={onSelectRoom}
            onOpenCreateRoom={onOpenCreateRoom}
            onOpenUserProfile={onOpenUserProfile}
            onOpenRelationship={onOpenRelationship}
            onOpenFamily={onOpenFamily}
            onOpenFamilyTarget={onOpenFamilyTarget}
          />
        </Suspense>
      )}

      {/* MODAL: COUNTRY PICKER */}
      {portalTarget && createPortal(
        <AnimatePresence>
          {showCountryPicker && (
            <SwipeBottomSheet
              isOpen={showCountryPicker}
              onClose={() => setShowCountryPicker(false)}
              showHandle
              overlayClassName="fixed inset-0 z-[125] flex items-end sm:items-center justify-center p-0 sm:p-4"
              backdropClassName="fixed inset-0 bg-black/65"
              sheetStyle={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
              sheetClassName="relative z-10 bg-white w-full max-w-sm rounded-t-3xl sm:rounded-3xl p-5 pt-2 max-h-[80vh] flex flex-col gap-4 text-start border-t-2 border-[#7C3AED]"
            >
                <div className="flex items-center justify-between border-b border-[#E5E0F3] pb-3">
                  <h3 className="font-black text-base text-[#1B1333]">اختر الدولة أو المنطقة 🌍</h3>
                  <button onClick={() => setShowCountryPicker(false)} className="p-1 rounded-full hover:bg-[#F5F3FF] text-[#5B507A] cursor-pointer">
                    <X size={18} />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 flex-1 overflow-y-auto">
                  {COUNTRIES.map(c => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => {
                        setSelectedCountry(c);
                        setActiveCategory('country');
                        setShowCountryPicker(false);
                      }}
                      className={`p-3 rounded-xl border flex items-center justify-between transition-all active:scale-95 cursor-pointer ${
                        selectedCountry.name === c.name
                          ? 'bg-[#F5F3FF] border-[#7C3AED] text-[#5B21B6] font-black'
                          : 'bg-[#F7F6FB] border-[#E5E0F3] text-[#1B1333] hover:bg-[#F5F3FF] font-bold'
                      }`}
                    >
                      <span>{countryName(c.name)}</span>
                      <span className="text-xl inline-flex items-center">
                        <CountryFlagBadge value={c.flag} flagOnly />
                      </span>
                    </button>
                  ))}
                </div>
            </SwipeBottomSheet>
          )}
        </AnimatePresence>,
        portalTarget
      )}

      {/* MODAL: CUSTOMER SERVICE */}
      {portalTarget && createPortal(
        <AnimatePresence>
          {showCustomerServiceModal && (
            <SwipeBottomSheet
              isOpen={showCustomerServiceModal}
              onClose={() => setShowCustomerServiceModal(false)}
              showHandle
              overlayClassName="fixed inset-0 z-[125] flex items-end sm:items-center justify-center p-0 sm:p-4"
              backdropClassName="fixed inset-0 bg-black/65"
              sheetStyle={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
              sheetClassName="relative z-10 bg-white w-full max-w-sm rounded-t-3xl sm:rounded-3xl p-5 pt-2 flex flex-col gap-3 text-start border-t-2 border-[#7C3AED]"
            >
                <div className="flex items-center justify-between border-b border-[#E5E0F3] pb-3">
                  <div className="flex items-center gap-2">
                    <Headphones size={20} className="text-[#7C3AED]" />
                    <h3 className="font-black text-base text-[#1B1333]">مركز الدعم والمساعدة 🎧</h3>
                  </div>
                  <button onClick={() => setShowCustomerServiceModal(false)} className="p-1 rounded-full hover:bg-[#F5F3FF] text-[#5B507A] cursor-pointer">
                    <X size={18} />
                  </button>
                </div>

                <p className="text-xs text-[#5B507A] leading-relaxed font-medium">
                  مرحباً بك في مركز خدمة عملاء Lion Chat! يسعدنا تلقي استفساراتك واقتراحاتك حول الرومات والميزات على مدار 24 ساعة.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setShowCustomerServiceModal(false);
                    if (onOpenSupportChat) {
                      onOpenSupportChat();
                    } else {
                      onOpenMessages();
                    }
                  }}
                  className="w-full bg-gradient-to-b from-[#F59E0B] to-[#D97706] border border-[#FDE68A]/70 text-white font-bold py-2.5 rounded-xl transition-all shadow-md active:scale-95 text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>محادثة الدعم المباشر</span>
                </button>
            </SwipeBottomSheet>
          )}
        </AnimatePresence>,
        portalTarget
      )}
    </div>
  );
});
HomeScreen.displayName = 'HomeScreen';
