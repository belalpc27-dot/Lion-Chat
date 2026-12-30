import React, { useState, useEffect, useMemo } from 'react';
import { AnimatePresence } from 'motion/react';
import { ChevronRight, ChevronLeft, X, CheckCircle2, AlertCircle, Store, MessageCircle, Copy, Check } from 'lucide-react';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';
import { User } from '../types';
import { getUnifiedBalance, syncUnifiedBalance } from '../utils/wallet';
import { OWNER_USER_ID } from '../utils/staffPermissions';
import { CoinEmblem3D } from './CoinEmblem3D.tsx';
import { AvatarWithFrame } from './AvatarWithFrame.tsx';
import { useAppI18n } from '../utils/i18n.tsx';
import { getAuthHeaders } from '../utils/authToken.ts';

interface PublicRechargeAgent {
  id: number;
  name: string;
  avatar: string;
  level?: number;
  country?: string;
  vipLevel?: number;
  equippedFrameId?: string | null;
  rechargeAgencyNote?: string;
}

interface WalletBalanceModalProps {
  user: User;
  initialTab?: 'coins' | 'diamonds';
  registeredUsers?: any[];
  onClose: () => void;
  onUpdateUser: (updatedUser: User) => void;
  onContactAgent?: (agent: PublicRechargeAgent) => void;
  onOpenRechargeAgency?: () => void;
}

interface RechargePack {
  coins: number;
  priceLabel: string;
  bonusCoins?: number;
}

interface DiamondExchangePack {
  coins: number;
  diamonds: number;
}

interface WalletHistoryItem {
  id: string;
  type: 'recharge' | 'exchange' | 'promo';
  title: string;
  coinsDelta: number;
  diamondsDelta?: number;
  subtitle: string;
  timestamp: number;
}

const RECHARGE_PACKS: RechargePack[] = [
  { coins: 1000000, priceLabel: 'TRY 54.99' },
  { coins: 2000000, priceLabel: 'TRY 109.99' },
  { coins: 5000000, priceLabel: 'TRY 274.99' },
  { coins: 10000000, priceLabel: 'TRY 549.99' },
  { coins: 15000000, priceLabel: 'TRY 819.99' },
  { coins: 20000000, priceLabel: 'TRY 1,099.99' },
  { coins: 30000000, priceLabel: 'TRY 1,649.99' },
  { coins: 50000000, priceLabel: 'TRY 2,739.99' },
  { coins: 100000000, priceLabel: 'TRY 5,479.99' },
];

const DIAMOND_EXCHANGE_PACKS: DiamondExchangePack[] = [
  { coins: 16500, diamonds: 50000 },
  { coins: 33000, diamonds: 100000 },
  { coins: 330000, diamonds: 1000000 },
  { coins: 660000, diamonds: 2000000 },
  { coins: 1650000, diamonds: 5000000 },
  { coins: 3300000, diamonds: 10000000 },
  { coins: 6600000, diamonds: 20000000 },
  { coins: 16500000, diamonds: 50000000 },
  { coins: 33000000, diamonds: 100000000 },
];

const WEEKLY_MILESTONES = [
  { reward: '8,000,000', target: '100M' },
  { reward: '6,500,000', target: '80M' },
  { reward: '6,000,000', target: '65M' },
  { reward: '4,500,000', target: '50M' },
  { reward: '4,500,000', target: '40M' },
];

const DiamondEmblem3D: React.FC<{ className?: string }> = React.memo(({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="diaTop" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#DDD6FE" />
        <stop offset="55%" stopColor="#A78BFA" />
        <stop offset="100%" stopColor="#7C3AED" />
      </linearGradient>
      <linearGradient id="diaLeft" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#8B5CF6" />
        <stop offset="100%" stopColor="#4C1D95" />
      </linearGradient>
      <linearGradient id="diaRight" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#EDE9FE" />
        <stop offset="100%" stopColor="#6D28D9" />
      </linearGradient>
    </defs>
    <polygon points="13,10 35,10 43,20 24,41 5,20" fill="#4C1D95" opacity="0.28" transform="translate(0, 1.5)" />
    <polygon points="13,9 35,9 43,19 24,40 5,19" fill="url(#diaTop)" />
    <polygon points="13,9 24,9 18,19 5,19" fill="#F5F3FF" opacity="0.85" />
    <polygon points="24,9 35,9 43,19 30,19" fill="#DDD6FE" opacity="0.6" />
    <polygon points="18,19 30,19 24,9" fill="#FFFFFF" opacity="0.6" />
    <polygon points="5,19 18,19 24,40" fill="url(#diaLeft)" />
    <polygon points="18,19 30,19 24,40" fill="#7C3AED" />
    <polygon points="30,19 43,19 24,40" fill="url(#diaRight)" />
    <polygon points="18,19 24,25 30,19" fill="#EDE9FE" opacity="0.45" />
    <circle cx="15" cy="14" r="1.4" fill="#FFFFFF" />
  </svg>
));
DiamondEmblem3D.displayName = 'DiamondEmblem3D';

const PromoGiftBox3D: React.FC<{ className?: string }> = React.memo(({ className = 'w-20 h-16' }) => (
  <svg viewBox="0 0 110 86" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="giftBoxBody" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#A78BFA" />
        <stop offset="50%" stopColor="#7C3AED" />
        <stop offset="100%" stopColor="#4C1D95" />
      </linearGradient>
      <linearGradient id="giftBoxLid" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#DDD6FE" />
        <stop offset="100%" stopColor="#8B5CF6" />
      </linearGradient>
      <linearGradient id="giftRibbon" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FDE68A" />
        <stop offset="50%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
      <linearGradient id="cyanRing" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.95" />
        <stop offset="50%" stopColor="#FBBF24" stopOpacity="0.45" />
        <stop offset="100%" stopColor="#FEF3C7" stopOpacity="0.95" />
      </linearGradient>
    </defs>
    {/* Back orbital glow ring */}
    <ellipse cx="55" cy="48" rx="44" ry="15" transform="rotate(-18 55 48)" fill="none" stroke="url(#cyanRing)" strokeWidth="4" opacity="0.65" />
    {/* Gift base */}
    <rect x="30" y="34" width="48" height="34" rx="7" fill="url(#giftBoxBody)" />
    <rect x="49" y="34" width="10" height="34" fill="url(#giftRibbon)" />
    {/* Gift lid */}
    <rect x="26" y="24" width="56" height="14" rx="5" fill="url(#giftBoxLid)" />
    <rect x="49" y="24" width="10" height="14" fill="url(#giftRibbon)" />
    {/* Gold Bow */}
    <path d="M54 24 C45 11, 32 14, 38 23 C42 26, 50 25, 54 24 Z" fill="url(#giftRibbon)" />
    <path d="M54 24 C63 11, 76 14, 70 23 C66 26, 58 25, 54 24 Z" fill="url(#giftRibbon)" />
    <circle cx="54" cy="24" r="4" fill="#FDE68A" />
    {/* Front orbital gold ring */}
    <path d="M14 60 C24 72, 82 54, 96 34" fill="none" stroke="#FDE68A" strokeWidth="4.2" strokeLinecap="round" opacity="0.9" />
    {/* Floating sparkles */}
    <polygon points="20,66 22,71 27,73 22,75 20,80 18,75 13,73 18,71" fill="#FDE047" />
    <circle cx="88" cy="20" r="2.8" fill="#FDE047" />
    <circle cx="24" cy="24" r="2.2" fill="#DDD6FE" />
  </svg>
));
PromoGiftBox3D.displayName = 'PromoGiftBox3D';

const GooglePlayLogo: React.FC<{ className?: string }> = React.memo(({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </svg>
));
GooglePlayLogo.displayName = 'GooglePlayLogo';

const HistoryListClockIcon: React.FC<{ className?: string }> = React.memo(({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M4 6h14" />
    <path d="M4 11h8" />
    <path d="M4 16h6" />
    <circle cx="16.5" cy="15.5" r="4.5" />
    <path d="M16.5 13.5v2l1.3 1" />
  </svg>
));
HistoryListClockIcon.displayName = 'HistoryListClockIcon';

export const WalletBalanceModal: React.FC<WalletBalanceModalProps> = ({
  user,
  initialTab = 'coins',
  registeredUsers = [],
  onClose,
  onUpdateUser,
  onContactAgent,
  onOpenRechargeAgency,
}) => {
  const [activeTab, setActiveTab] = useState<'coins' | 'diamonds'>(initialTab);
  const [remoteAgents, setRemoteAgents] = useState<PublicRechargeAgent[] | null>(null);
  const [copiedAgentId, setCopiedAgentId] = useState<number | null>(null);
  const [selectedRecharge, setSelectedRecharge] = useState<RechargePack | null>(null);
  const [selectedExchange, setSelectedExchange] = useState<DiamondExchangePack | null>(null);
  const [showPromoModal, setShowPromoModal] = useState(false);
  const [showWeeklyInfo, setShowWeeklyInfo] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  const walletBackRef = React.useRef({
    showHistoryModal,
    showPromoModal,
    selectedExchange,
    selectedRecharge,
    showWeeklyInfo,
  });
  walletBackRef.current = {
    showHistoryModal,
    showPromoModal,
    selectedExchange,
    selectedRecharge,
    showWeeklyInfo,
  };

  useEffect(() => {
    const onHardwareBack = (e: Event) => {
      const s = walletBackRef.current;
      if (s.showHistoryModal) {
        e.preventDefault();
        setShowHistoryModal(false);
        return;
      }
      if (s.showPromoModal) {
        e.preventDefault();
        setShowPromoModal(false);
        return;
      }
      if (s.selectedExchange) {
        e.preventDefault();
        setSelectedExchange(null);
        return;
      }
      if (s.selectedRecharge) {
        e.preventDefault();
        setSelectedRecharge(null);
        return;
      }
      if (s.showWeeklyInfo) {
        e.preventDefault();
        setShowWeeklyInfo(false);
      }
    };
    window.addEventListener('app-hardware-back', onHardwareBack);
    return () => window.removeEventListener('app-hardware-back', onHardwareBack);
  }, []);
  const [isProcessing, setIsProcessing] = useState(false);
  const [feedbackToast, setFeedbackToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Live weekly countdown state initialized to match 06d : 00h : 12m : 42s rhythm
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => 6 * 86400 + 12 * 60 + 42);

  const historyStorageKey = `wallet_history_${user.id}`;
  const [history, setHistory] = useState<WalletHistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem(historyStorageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 7 * 86400));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!feedbackToast) return;
    const t = window.setTimeout(() => setFeedbackToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [feedbackToast]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/agency/agents', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.agents)) {
          setRemoteAgents(data.agents);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [registeredUsers.length]);

  const authorizedAgents = useMemo<PublicRechargeAgent[]>(() => {
    if (Array.isArray(remoteAgents)) {
      return remoteAgents;
    }
    return (Array.isArray(registeredUsers) ? registeredUsers : [])
      .filter((entry: any) => Boolean(entry?.user?.isRechargeAgent && !entry?.user?.isBanned))
      .map((entry: any) => ({
        id: Number(entry.user.id),
        name: String(entry.user.name || `وكيل #${entry.user.id}`),
        avatar: String(entry.user.avatar || ''),
        level: Number(entry.user.level || 1),
        country: String(entry.user.country || ''),
        vipLevel: Number(entry.user.vipLevel || 0),
        equippedFrameId: entry.user.equippedFrameId ?? null,
        rechargeAgencyNote: typeof entry.user.rechargeAgencyNote === 'string' ? entry.user.rechargeAgencyNote : '',
      }));
  }, [remoteAgents, registeredUsers]);

  const handleCopyAgentId = (agentId: number) => {
    try {
      navigator.clipboard?.writeText(String(agentId));
    } catch (_) {}
    setCopiedAgentId(agentId);
    window.setTimeout(() => {
      setCopiedAgentId((prev) => (prev === agentId ? null : prev));
    }, 1800);
  };

  const countdownParts = useMemo(() => {
    const d = Math.floor(remainingSeconds / 86400);
    const h = Math.floor((remainingSeconds % 86400) / 3600);
    const m = Math.floor((remainingSeconds % 3600) / 60);
    const s = remainingSeconds % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return [pad(d), pad(h), pad(m), pad(s)];
  }, [remainingSeconds]);

  const currentCoins = getUnifiedBalance(user);
  const currentDiamonds = typeof user.diamonds === 'number' && !isNaN(user.diamonds) ? Math.max(0, Math.floor(user.diamonds)) : 0;

  const appendHistory = (item: Omit<WalletHistoryItem, 'id' | 'timestamp'>) => {
    const entry: WalletHistoryItem = {
      ...item,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: Date.now(),
    };
    setHistory((prev) => {
      const next = [entry, ...prev].slice(0, 30);
      try {
        localStorage.setItem(historyStorageKey, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const isPrimaryOwner = Number(user.id) === OWNER_USER_ID || user.role === 'owner';

  const handleConfirmRecharge = async (pack: RechargePack) => {
    if (!isPrimaryOwner) {
      setSelectedRecharge(null);
      setShowPromoModal(false);
      setFeedbackToast({
        type: 'error',
        text: 'غير متوفر حالياً',
      });
      return;
    }
    if (isProcessing) return;
    setIsProcessing(true);
    const totalAdded = pack.coins + (pack.bonusCoins || 0);
    try {
      const res = await fetch('/api/users/recharge', {
        method: 'POST',
        headers: getAuthHeaders({
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify({ userId: user.id, amount: totalAdded }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedbackToast({
          type: 'error',
          text: data?.error || 'غير متوفر حالياً',
        });
        return;
      }
      const updatedBal = data?.balance !== undefined ? Number(data.balance) : currentCoins + totalAdded;
      const medalPatch = data?.user
        ? {
            totalRechargedCoins: data.user.totalRechargedCoins ?? ((user.totalRechargedCoins || 0) + totalAdded),
            ...(Array.isArray(data.user.unlockedMedalIds) ? { unlockedMedalIds: data.user.unlockedMedalIds } : {}),
            ...(data.user.medalUnlockedAt ? { medalUnlockedAt: data.user.medalUnlockedAt } : {}),
          }
        : { totalRechargedCoins: (user.totalRechargedCoins || 0) + totalAdded };
      onUpdateUser(syncUnifiedBalance({ ...user, ...medalPatch }, updatedBal));
      appendHistory({
        type: pack.bonusCoins ? 'promo' : 'recharge',
        title: pack.bonusCoins ? 'شحن باقة العرض الترويجي' : 'شحن عبر Google Play',
        coinsDelta: totalAdded,
        subtitle: pack.priceLabel,
      });
      setFeedbackToast({
        type: 'success',
        text: `تم شحن ${totalAdded.toLocaleString('en-US')} عملة بنجاح`,
      });
    } catch {
      setFeedbackToast({
        type: 'error',
        text: 'تعذر إتمام عملية الشحن حالياً',
      });
    } finally {
      setIsProcessing(false);
      setSelectedRecharge(null);
      setShowPromoModal(false);
    }
  };

  const executeDiamondExchange = async (diamondsCost: number, coinsGain: number) => {
    if (isProcessing) return;
    if (diamondsCost < 3 || coinsGain <= 0) {
      setFeedbackToast({
        type: 'error',
        text: 'الحد الأدنى لتفكيك الألماس هو 3 ألماسات',
      });
      return;
    }
    if (currentDiamonds < diamondsCost) {
      setSelectedExchange(null);
      setFeedbackToast({
        type: 'error',
        text: `رصيد الألماس غير كافٍ (المطلوب ${diamondsCost.toLocaleString('en-US')} ألماسة)`,
      });
      return;
    }

    setIsProcessing(true);
    let finalDiamonds = currentDiamonds;
    let finalCoins = currentCoins;
    try {
      const res = await fetch('/api/users/exchange-diamonds', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          diamondsToSpend: diamondsCost,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || typeof data?.balance !== 'number' || typeof data?.diamonds !== 'number') {
        setFeedbackToast({ type: 'error', text: data?.error || 'تعذر تحويل الألماس حالياً' });
        setIsProcessing(false);
        return;
      }
      finalCoins = data.balance;
      finalDiamonds = data.diamonds;
    } catch {
      setFeedbackToast({ type: 'error', text: 'تعذر الاتصال بالخادم، حاول مجدداً' });
      setIsProcessing(false);
      return;
    }

    const nextUser: User = {
      ...syncUnifiedBalance(user, finalCoins),
      diamonds: finalDiamonds,
    };
    onUpdateUser(nextUser);

    appendHistory({
      type: 'exchange',
      title: 'تفكيك وتحويل الألماس إلى عملات',
      coinsDelta: coinsGain,
      diamondsDelta: -diamondsCost,
      subtitle: `مقابل ${diamondsCost.toLocaleString('en-US')} الألماس`,
    });

    setIsProcessing(false);
    setSelectedExchange(null);
    setFeedbackToast({
      type: 'success',
      text: `تم تحويل ${diamondsCost.toLocaleString('en-US')} ألماس إلى ${coinsGain.toLocaleString('en-US')} كوينز`,
    });
  };

  const handleConfirmExchange = (pack: DiamondExchangePack) => {
    void executeDiamondExchange(pack.diamonds, pack.coins);
  };

  const { dir, lang } = useAppI18n();

  return (
    <div
      className="fixed inset-0 z-[140] flex flex-col bg-gradient-to-b from-[#F7F6FB] via-[#F7F6FB] to-[#FFFFFF] text-[#1B1333] font-sans select-none overflow-hidden"
      dir={dir}
    >
      {/* Subtle Top Diagonal Light Sheen */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-56 opacity-70"
        style={{
          background:
            'linear-gradient(125deg, rgba(255,255,255,0.9) 0%, rgba(237,233,254,0.5) 45%, rgba(255,255,255,0.85) 100%)',
        }}
      />

      {/* Top Navigation Bar */}
      <header
        style={{ paddingTop: 'calc(0.55rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
        className="relative z-10 px-3 pb-2.5 flex items-center justify-between shrink-0"
      >
        <button
          type="button"
          onClick={onClose}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#1B1333] hover:bg-[#F5F3FF]/80 active:scale-90 transition-transform cursor-pointer"
          aria-label="رجوع"
        >
          <ChevronRight size={24} className="stroke-[2.2] rtl-flip" />
        </button>

        <h1 className="text-[18px] font-black text-[#1B1333] tracking-tight">الرصيد</h1>

        <button
          type="button"
          onClick={() => setShowHistoryModal(true)}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#1B1333] hover:bg-[#F5F3FF]/80 active:scale-90 transition-transform cursor-pointer"
          aria-label="سجل المعاملات"
        >
          <HistoryListClockIcon className="w-[23px] h-[23px]" />
        </button>
      </header>

      {/* Segmented Tab Bar */}
      <div className="relative z-10 px-4 pb-3 shrink-0">
        <div className="w-full h-[44px] rounded-full bg-[#F5F3FF] border border-[#DDD6FE]/80 grid grid-cols-2 p-0.5">
          <button
            type="button"
            onClick={() => setActiveTab('coins')}
            className={`rounded-full text-[15px] font-bold transition-all cursor-pointer flex items-center justify-center whitespace-nowrap ${
              activeTab === 'coins'
                ? 'bg-[#7C3AED] text-white shadow-xs'
                : 'text-[#5B507A] hover:text-[#1B1333]'
            }`}
          >
            العملات
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('diamonds')}
            className={`rounded-full text-[15px] font-bold transition-all cursor-pointer flex items-center justify-center whitespace-nowrap ${
              activeTab === 'diamonds'
                ? 'bg-[#7C3AED] text-white shadow-xs'
                : 'text-[#5B507A] hover:text-[#1B1333]'
            }`}
          >
            الألماس
          </button>
        </div>
      </div>

      {/* Floating Feedback Toast */}
      {feedbackToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 bottom-8 z-[110] max-w-[90vw] px-4 py-2.5 rounded-2xl flex items-center gap-2 text-xs font-black shadow-xl border bg-[#1B1333]/95 border-white/15 text-white pointer-events-none"
        >
          {feedbackToast.type === 'success' ? (
            <CheckCircle2 size={16} className="text-[#A78BFA] shrink-0" />
          ) : (
            <AlertCircle size={16} className="text-rose-400 shrink-0" />
          )}
          <span className="truncate">{feedbackToast.text}</span>
        </div>
      )}

      {/* Main Scrollable Content */}
      <main className="relative z-10 flex-1 overflow-y-auto px-4 pb-8 space-y-3 scrollbar-none">
        {activeTab === 'coins' ? (
          <>
            {/* 1. Gold Coins Balance Card */}
            <div
              className="relative w-full rounded-[20px] px-5 py-5 overflow-hidden shadow-[0_6px_20px_rgba(245,158,11,0.18)]"
              style={{
                background: 'linear-gradient(105deg, #FFA726 0%, #FFB020 55%, #FFC038 100%)',
              }}
            >
              {/* Soft End Coin Watermark Emblem */}
              <div className="pointer-events-none absolute -end-3 -bottom-5 w-32 h-32 opacity-[0.16] rotate-[-12deg]">
                <svg viewBox="0 0 100 100" className="w-full h-full" aria-hidden="true">
                  <circle cx="50" cy="50" r="44" fill="none" stroke="#8A4B00" strokeWidth="8" />
                  <path
                    d="M38 30H47V61H65V70H38Z"
                    fill="#8A4B00"
                    stroke="#8A4B00"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <div className="relative z-10 flex flex-col items-start text-start">
                <span className="text-white/95 text-[15px] font-bold mb-1">رصيد العملات</span>
                <div className="flex items-center gap-2.5">
                  <CoinEmblem3D className="w-7 h-7 shrink-0 drop-shadow-xs" />
                  <span className="text-white text-[31px] leading-none font-black tabular-nums tracking-tight">
                    {currentCoins.toLocaleString('en-US')}
                  </span>
                </div>
              </div>
            </div>

            {/* 2. Promotional Gift Banner */}
            <button
              type="button"
              onClick={() => {
                if (!isPrimaryOwner) {
                  setFeedbackToast({ type: 'error', text: 'غير متوفر حالياً' });
                  return;
                }
                setShowPromoModal(true);
              }}
              className="relative w-full rounded-[20px] px-4 py-3.5 overflow-hidden flex items-center justify-between text-start shadow-[0_6px_18px_rgba(124,58,237,0.22)] active:scale-[0.99] transition-transform cursor-pointer border border-[#FDE68A]/40"
              style={{
                background: 'linear-gradient(105deg, #4C1D95 0%, #7C3AED 55%, #8B5CF6 100%)',
              }}
            >
              {/* Subtle geometric pattern */}
              <div
                className="pointer-events-none absolute inset-0 opacity-[0.12]"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 20% 50%, #ffffff 1px, transparent 1px), radial-gradient(circle at 75% 30%, #ffffff 1px, transparent 1px)',
                  backgroundSize: '26px 26px',
                }}
              />
              <div className="relative z-10 flex flex-col items-start text-start pe-1 max-w-[65%]">
                <span className="text-[#FDE68A] text-[15px] font-black leading-snug">
                  اشحن 1$ واحصل على مكافآت بقيمة 30$
                </span>
              </div>
              <div className="relative z-10 shrink-0 -my-2">
                <PromoGiftBox3D className="w-[84px] h-[68px]" />
              </div>
            </button>

            {/* 3. Weekly Recharge Banner */}
            <div
              className="relative w-full rounded-[20px] p-3 overflow-hidden shadow-[0_6px_20px_rgba(234,88,12,0.18)]"
              style={{
                background: 'linear-gradient(135deg, #F5820A 0%, #FBA71A 52%, #FFCE4E 100%)',
              }}
            >
              {/* Subtle sunburst sheen */}
              <div
                className="pointer-events-none absolute inset-0 opacity-25"
                style={{
                  background:
                    'repeating-conic-gradient(from 15deg at 55% 15%, rgba(255,255,255,0.4) 0deg 14deg, transparent 14deg 28deg)',
                }}
              />

              {/* Top Header & Countdown */}
              <div className="relative z-10 flex items-center justify-between gap-2 mb-2.5 px-0.5">
                <button
                  type="button"
                  onClick={() => setShowWeeklyInfo((prev) => !prev)}
                  className="flex items-center gap-1 text-white font-black text-[16px] cursor-pointer active:scale-95 transition-transform"
                  style={{ textShadow: '0 1px 2px rgba(180, 60, 0, 0.55)' }}
                >
                  <span>الشحن الأسبوعي</span>
                  <ChevronLeft size={17} className="stroke-[2.5] rtl-flip" />
                </button>

                <div className="flex items-center gap-1" dir="ltr">
                  {countdownParts.map((part, idx) => (
                    <React.Fragment key={idx}>
                      <span className="w-[24px] h-[24px] rounded-full bg-black/28 text-white text-[11px] font-bold tabular-nums flex items-center justify-center">
                        {part}
                      </span>
                      {idx < countdownParts.length - 1 && (
                        <span className="text-white font-black text-[11px] leading-none">:</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              {showWeeklyInfo && (
                <div className="relative z-10 mb-2 rounded-xl bg-white/90 px-3 py-2 text-[11px] font-bold text-[#7C2D12] text-start">
                  اشحن عملات خلال الأسبوع للوصول إلى الأهداف والحصول على مكافآت إضافية مجانية.
                </div>
              )}

              {/* Inner Cream Container for 5 Weekly Milestones */}
              <div className="relative z-10 bg-[#FFF9ED]/95 rounded-[14px] px-2 pt-2.5 pb-2 shadow-inner">
                <div className="grid grid-cols-5 gap-1.5" dir="ltr">
                  {WEEKLY_MILESTONES.map((item) => (
                    <div
                      key={item.target}
                      className="bg-white rounded-[10px] py-2 px-1 flex flex-col items-center justify-center shadow-[0_1px_4px_rgba(0,0,0,0.04)] border border-amber-100/70"
                    >
                      <CoinEmblem3D className="w-7 h-7 mb-1" />
                      <span className="text-[10px] sm:text-[11px] font-black text-[#EA7A08] tabular-nums tracking-tight whitespace-nowrap">
                        {item.reward}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Progress Track Line with Dots & Thresholds */}
                <div className="relative mt-2.5 mb-1 px-4" dir="ltr">
                  <div className="h-[2px] w-full bg-[#F3DFC1]" />
                  <div className="grid grid-cols-5 -mt-[5px]" style={{ marginLeft: '-16px', marginRight: '-16px' }}>
                    {WEEKLY_MILESTONES.map((item) => (
                      <div key={item.target} className="flex flex-col items-center">
                        <span className="w-2 h-2 rounded-full bg-[#FFEAD0] border border-[#E5B87A] mb-1" />
                        <span className="text-[11px] font-extrabold text-[#5C3A16] tabular-nums">
                          {item.target}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Coin Recharge Section (Google Play Packs) */}
            <section className="bg-white rounded-[24px] p-4 border border-[#E5E0F3] shadow-[0_2px_16px_rgba(27,19,51,0.04)]">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-[16px] font-black text-[#1B1333]">شحن العملات</h2>
              </div>

              {/* Google Play Row aligned left matching reference */}
              <div className="flex items-center justify-end mb-3">
                <div className="flex items-center gap-2" dir="ltr">
                  <GooglePlayLogo className="w-[21px] h-[21px]" />
                  <span className="text-[14px] font-bold text-[#1B1333]">Google Play</span>
                </div>
              </div>

              {/* 3-Column Coin Packages Grid */}
              <div className="grid grid-cols-3 gap-2.5">
                {RECHARGE_PACKS.map((pack) => (
                  <button
                    key={pack.coins}
                    type="button"
                    onClick={() => {
                      if (!isPrimaryOwner) {
                        setFeedbackToast({ type: 'error', text: 'غير متوفر حالياً' });
                        return;
                      }
                      setSelectedRecharge(pack);
                    }}
                    className="bg-[#F7F6FB] hover:bg-[#F5F3FF] active:scale-[0.97] transition-all rounded-[14px] py-3.5 px-1.5 flex flex-col items-center justify-center gap-1 border border-[#E5E0F3]/80 hover:border-[#DDD6FE] cursor-pointer min-h-[72px]"
                  >
                    <div className="flex items-center justify-center gap-1" dir="ltr">
                      <span className="text-[13.5px] sm:text-[15px] font-black text-[#1B1333] tabular-nums tracking-tight">
                        {pack.coins}
                      </span>
                      <CoinEmblem3D className="w-[18px] h-[18px] shrink-0" />
                    </div>
                    <span className="text-[12px] font-semibold text-[#5B507A] tabular-nums" dir="ltr">
                      {pack.priceLabel}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* 5. Verified Recharge Agents Directory (Directly under Google Play Packs) */}
            <section className="bg-white rounded-[24px] p-4 border border-[#E5E0F3] shadow-[0_2px_16px_rgba(27,19,51,0.04)] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
                    <Store size={17} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[15px] font-black text-[#1B1333] truncate">وكلاء الشحن المعتمدون</h2>
                    <p className="text-[11px] font-semibold text-[#6B5F8A] truncate">
                      تواصل مباشرة مع أي وكيل معتمد للشحن عبر الآيدي
                    </p>
                  </div>
                </div>
                {authorizedAgents.length > 0 && (
                  <span className="text-xs font-extrabold text-[#6D28D9] tabular-nums shrink-0">
                    {authorizedAgents.length}
                  </span>
                )}
              </div>

              {authorizedAgents.length === 0 ? (
                <div className="rounded-[16px] bg-[#F7F6FB] border border-[#E5E0F3] py-5 px-3 text-center text-xs font-semibold text-[#6B5F8A]">
                  لا يوجد وكلاء شحن معتمدون متاحون حالياً
                </div>
              ) : (
                <div className="space-y-2.5">
                  {authorizedAgents.map((agent) => {
                    const isSelfAgent = Number(agent.id) === Number(user.id);
                    const isCopied = copiedAgentId === agent.id;
                    return (
                      <div
                        key={agent.id}
                        className="rounded-[16px] bg-[#F7F6FB] border border-[#E5E0F3] p-3 flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <AvatarWithFrame
                            src={agent.avatar}
                            name={agent.name}
                            frameId={agent.equippedFrameId}
                            size={44}
                            animated={false}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-[13.5px] font-black text-[#1B1333] truncate">
                              {agent.name}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 text-[11.5px] font-bold text-[#5B507A]">
                              <span className="tabular-nums">ID: {agent.id}</span>
                              <button
                                type="button"
                                onClick={() => handleCopyAgentId(agent.id)}
                                className="inline-flex items-center gap-1 text-[#7C3AED] hover:text-[#5B21B6] cursor-pointer px-1.5 py-0.5 rounded-md hover:bg-[#EDE9FE]/70 transition-colors"
                                aria-label={`نسخ آيدي ${agent.name}`}
                              >
                                {isCopied ? <Check size={12} /> : <Copy size={12} />}
                                <span className="text-[10.5px]">{isCopied ? 'تم النسخ' : 'نسخ'}</span>
                              </button>
                            </div>
                            {agent.rechargeAgencyNote && (
                              <div className="text-[11px] font-semibold text-[#7C7199] truncate mt-0.5">
                                {agent.rechargeAgencyNote}
                              </div>
                            )}
                          </div>
                        </div>

                        {isSelfAgent && onOpenRechargeAgency ? (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenRechargeAgency();
                            }}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] hover:from-[#D97706] hover:to-[#B45309] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
                          >
                            <Store size={14} />
                            <span>وكالتي</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onContactAgent?.(agent)}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#5B21B6] hover:from-[#6D28D9] hover:to-[#4C1D95] text-white text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
                          >
                            <MessageCircle size={14} />
                            <span>تواصل معه</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        ) : (
          <>
            {/* 1. Royal Amethyst Diamond Balance Card */}
            <div
              className="relative w-full rounded-[20px] px-5 py-5 overflow-hidden shadow-[0_6px_22px_rgba(124,58,237,0.22)] border border-[#C4B5FD]/35"
              style={{
                background: 'linear-gradient(125deg, #8B5CF6 0%, #7C3AED 52%, #4C1D95 100%)',
              }}
            >
              <div className="relative z-10 flex flex-col items-start text-start">
                <span className="text-white/95 text-[15px] font-bold mb-1.5">رصيد الألماس</span>
                <div className="flex items-center gap-2">
                  <span className="text-white text-[31px] leading-none font-black tabular-nums tracking-tight">
                    {currentDiamonds.toLocaleString('en-US')}
                  </span>
                  <DiamondEmblem3D className="w-8 h-8 shrink-0" />
                </div>
              </div>
            </div>

            {/* 2. Diamond-to-Coins Conversion Card */}
            <section className="bg-white rounded-[24px] p-4 border border-[#E5E0F3] shadow-[0_2px_16px_rgba(27,19,51,0.04)]">
              <div className="flex items-center justify-between mb-3.5">
                <h2 className="text-[16px] font-black text-[#1B1333]">تحويل العملات</h2>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {DIAMOND_EXCHANGE_PACKS.map((pack) => (
                  <button
                    key={pack.diamonds}
                    type="button"
                    onClick={() => setSelectedExchange(pack)}
                    className="bg-[#F7F6FB] hover:bg-[#F5F3FF] active:scale-[0.97] transition-all rounded-[14px] py-3 px-1.5 flex flex-col items-center justify-center gap-1 border border-[#E5E0F3]/80 hover:border-[#DDD6FE] cursor-pointer min-h-[82px]"
                  >
                    <div className="flex items-center justify-center gap-1" dir="ltr">
                      <span className="text-[14px] sm:text-[15px] font-black text-[#1B1333] tabular-nums tracking-tight">
                        {pack.coins}
                      </span>
                      <CoinEmblem3D className="w-[18px] h-[18px] shrink-0" />
                    </div>
                    <div className="flex flex-col items-center leading-tight text-[#5B507A] text-[12px] font-semibold">
                      <span className="tabular-nums">{pack.diamonds}</span>
                      <span>الألماس</span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}
      </main>

      {/* Confirm Recharge Bottom Sheet */}
      <AnimatePresence>
      {selectedRecharge && (
        <SwipeBottomSheet
          isOpen={Boolean(selectedRecharge)}
          onClose={() => !isProcessing && setSelectedRecharge(null)}
          showHandle
          overlayClassName="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4"
          backdropClassName="fixed inset-0 bg-black/52"
          sheetStyle={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
          sheetClassName="relative z-10 bg-white w-full max-w-sm rounded-t-3xl sm:rounded-3xl px-5 pt-2 sm:!pb-5 flex flex-col gap-4"
        >
            <div className="flex items-center justify-between border-b border-[#E5E0F3] pb-3">
              <div className="flex items-center gap-2">
                <GooglePlayLogo className="w-5 h-5" />
                <h3 className="font-black text-base text-[#1B1333]">تأكيد شحن العملات</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecharge(null)}
                className="w-9 h-9 rounded-full hover:bg-[#F5F3FF] flex items-center justify-center text-[#5B507A] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="bg-[#F7F6FB] border border-[#E5E0F3] rounded-2xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CoinEmblem3D className="w-8 h-8" />
                <div className="text-start">
                  <div className="font-black text-lg text-[#1B1333] tabular-nums">
                    {selectedRecharge.coins.toLocaleString('en-US')}
                  </div>
                  <div className="text-xs text-[#5B507A] font-semibold">عملات ذهبية</div>
                </div>
              </div>
              <span className="text-sm font-black text-[#1B1333] tabular-nums" dir="ltr">
                {selectedRecharge.priceLabel}
              </span>
            </div>

            <button
              type="button"
              disabled={isProcessing}
              onClick={() => handleConfirmRecharge(selectedRecharge)}
              className="w-full h-12 rounded-2xl bg-gradient-to-l from-[#D97706] to-[#F59E0B] hover:opacity-95 text-white font-black text-sm flex items-center justify-center active:scale-[0.98] transition-all shadow-md cursor-pointer disabled:opacity-60"
            >
              {isProcessing ? 'جاري الشحن...' : 'تأكيد الشحن الفوري'}
            </button>
        </SwipeBottomSheet>
      )}
      </AnimatePresence>

      {/* Confirm Diamond Conversion Bottom Sheet */}
      <AnimatePresence>
      {selectedExchange && (
        <SwipeBottomSheet
          isOpen={Boolean(selectedExchange)}
          onClose={() => !isProcessing && setSelectedExchange(null)}
          showHandle
          overlayClassName="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4"
          backdropClassName="fixed inset-0 bg-black/52"
          sheetStyle={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
          sheetClassName="relative z-10 bg-white w-full max-w-sm rounded-t-3xl sm:rounded-3xl px-5 pt-2 sm:!pb-5 flex flex-col gap-4"
        >
            <div className="flex items-center justify-between border-b border-[#E5E0F3] pb-3">
              <h3 className="font-black text-base text-[#1B1333]">تأكيد تحويل الألماس</h3>
              <button
                type="button"
                onClick={() => setSelectedExchange(null)}
                className="w-9 h-9 rounded-full hover:bg-[#F5F3FF] flex items-center justify-center text-[#5B507A] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="bg-[#F7F6FB] border border-[#E5E0F3] rounded-2xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <DiamondEmblem3D className="w-7 h-7" />
                <div className="text-start">
                  <div className="font-black text-sm text-[#1B1333] tabular-nums">
                    {selectedExchange.diamonds.toLocaleString('en-US')}
                  </div>
                  <div className="text-[11px] text-[#5B507A] font-semibold">الألماس المطلوب</div>
                </div>
              </div>

              <span className="text-[#5B507A] font-black text-lg inline-block rtl-flip">←</span>

              <div className="flex items-center gap-2">
                <CoinEmblem3D className="w-7 h-7" />
                <div className="text-start">
                  <div className="font-black text-sm text-[#EA7A08] tabular-nums">
                    +{selectedExchange.coins.toLocaleString('en-US')}
                  </div>
                  <div className="text-[11px] text-[#5B507A] font-semibold">عملات تحصل عليها</div>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={isProcessing}
              onClick={() => handleConfirmExchange(selectedExchange)}
              className="w-full h-12 rounded-2xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-black text-sm flex items-center justify-center active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
            >
              {isProcessing ? 'جاري التحويل...' : 'تحويل الآن'}
            </button>
        </SwipeBottomSheet>
      )}
      </AnimatePresence>

      {/* Promotional $1 Bonus Sheet */}
      <AnimatePresence>
      {showPromoModal && (
        <SwipeBottomSheet
          isOpen={showPromoModal}
          onClose={() => !isProcessing && setShowPromoModal(false)}
          showHandle
          overlayClassName="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4"
          backdropClassName="fixed inset-0 bg-black/52"
          sheetStyle={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
          sheetClassName="relative z-10 bg-white w-full max-w-sm rounded-t-3xl sm:rounded-3xl px-5 pt-2 sm:!pb-5 flex flex-col gap-4"
        >
            <div className="flex items-center justify-between border-b border-[#E5E0F3] pb-3">
              <h3 className="font-black text-base text-[#1B1333]">عرض الشحن الأول</h3>
              <button
                type="button"
                onClick={() => setShowPromoModal(false)}
                className="w-9 h-9 rounded-full hover:bg-[#F5F3FF] flex items-center justify-center text-[#5B507A] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div
              className="rounded-2xl p-4 text-white flex items-center justify-between border border-[#FDE68A]/40"
              style={{ background: 'linear-gradient(105deg, #4C1D95 0%, #7C3AED 60%, #8B5CF6 100%)' }}
            >
              <div className="text-start">
                <div className="font-black text-base text-[#FDE68A]">مكافأة بقيمة 30$</div>
                <div className="text-xs text-white/90 font-semibold mt-1">
                  اشحن باقة 1,000,000 عملة واحصل على 500,000 عملة إضافية هدية
                </div>
              </div>
              <PromoGiftBox3D className="w-16 h-14 shrink-0" />
            </div>

            <button
              type="button"
              disabled={isProcessing}
              onClick={() =>
                handleConfirmRecharge({
                  coins: 1000000,
                  bonusCoins: 500000,
                  priceLabel: 'عرض 1$',
                })
              }
              className="w-full h-12 rounded-2xl bg-gradient-to-l from-[#D97706] to-[#F59E0B] hover:brightness-105 text-white font-black text-sm flex items-center justify-center active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
            >
              {isProcessing ? 'جاري التفعيل...' : 'استفد من العرض الآن'}
            </button>
        </SwipeBottomSheet>
      )}
      </AnimatePresence>

      {/* Transaction History Modal */}
      <AnimatePresence>
      {showHistoryModal && (
        <SwipeBottomSheet
          isOpen={showHistoryModal}
          onClose={() => setShowHistoryModal(false)}
          showHandle
          overlayClassName="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4"
          backdropClassName="fixed inset-0 bg-black/52"
          sheetStyle={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
          sheetClassName="relative z-10 bg-white w-full max-w-sm rounded-t-3xl sm:rounded-3xl px-5 pt-2 sm:!pb-5 flex flex-col gap-3 max-h-[78dvh]"
        >
            <div className="flex items-center justify-between border-b border-[#E5E0F3] pb-3 shrink-0">
              <h3 className="font-black text-base text-[#1B1333]">سجل المعاملات</h3>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="w-9 h-9 rounded-full hover:bg-[#F5F3FF] flex items-center justify-center text-[#5B507A] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 py-1">
              {history.length === 0 ? (
                <div className="py-10 text-center text-xs font-bold text-[#5B507A]">
                  لا توجد عمليات شحن أو تحويل مسجلة حتى الآن
                </div>
              ) : (
                history.map((item) => (
                  <div
                    key={item.id}
                    className="bg-[#F7F6FB] border border-[#E5E0F3]/80 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="text-start min-w-0">
                      <div className="text-xs font-black text-[#1B1333] truncate">{item.title}</div>
                      <div className="text-[11px] text-[#5B507A] font-medium truncate">
                        {item.subtitle} · {new Date(item.timestamp).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0" dir="ltr">
                      <span className="text-xs font-black text-[#D97706] tabular-nums">
                        +{item.coinsDelta.toLocaleString('en-US')}
                      </span>
                      <CoinEmblem3D className="w-4 h-4" />
                    </div>
                  </div>
                ))
              )}
            </div>
        </SwipeBottomSheet>
      )}
      </AnimatePresence>
    </div>
  );
};
