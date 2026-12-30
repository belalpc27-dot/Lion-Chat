import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { getAuthHeaders, setAuthToken } from '../utils/authToken.ts';
import fruitGridCover from '../assets/images/fruit_grid_cover_1798505154954.jpg';
import bearFeastCover from '../assets/images/bear_feast_cover_1798505156150.jpg';
import slotsSpinCover from '../assets/images/slots_spin_cover_1798505155741.jpg';
import skyThroneCover from '../assets/images/sky_throne_cover_1798505154064.jpg';
import fishingCover from '../assets/images/fishing_game_cover_1798505156866.jpg';
import fruit77Cover from '../assets/images/fruit77_cover_1798505155544.jpg';
import {
  Crown,
  Shield,
  Ban,
  Lock,
  Unlock,
  Users,
  Edit,
  Trash2,
  X,
  Plus,
  Search,
  Radio,
  Sparkles,
  Check,
  AlertTriangle,
  Smartphone,
  Eye,
  Award,
  Image as ImageIcon,
  Palette,
  Coins,
  ArrowUp,
  Upload,
  RefreshCw,
  Film,
  Wand2,
  Sliders,
  Volume2,
  VolumeX,
  Play,
  Menu,
  LayoutDashboard,
  Gamepad2,
  Smile,
  ChevronLeft,
  Store,
  Wallet,
  Send,
  History,
  Flag,
} from 'lucide-react';
import { User, Room, Banner, StaffRole, AdminPermissions, AppReport } from '../types.ts';
import { compressImage } from '../App.tsx';
import { getUnifiedBalance, syncUnifiedBalance, purgeLegacyGameStorage } from '../utils/wallet.ts';
import { SvgEmojiDisplay } from './SvgEmojiDisplay.tsx';
import { CoinEmblem3D } from './CoinEmblem3D.tsx';
import {
  STORE_ENTRANCES,
  StoreEntranceItem,
  StoreTier,
  VideoBgKeyMode,
  VideoEffectConfig,
} from '../data/storeCatalog.ts';
import {
  EntranceVideoCanvas,
  DEFAULT_VIDEO_EFFECT,
  captureCleanVideoThumbnail,
} from './EntranceVideoCanvas.tsx';
import { RoomEntranceOverlay } from './RoomEntranceOverlay.tsx';
import { dispatchAppToast } from './AppToast.tsx';
import {
  PERMISSION_DEFINITIONS,
  DEFAULT_ADMIN_PERMISSIONS,
  DEFAULT_SUPER_ADMIN_PERMISSIONS,
  getUserStaffRole,
  getStaffRoleLabel,
  hasStaffPermission,
  resolveEffectivePermissions,
  canCallerActOnTarget,
} from '../utils/staffPermissions.ts';
import { ADMIN_STAFF_FRAMES, ADMIN_STAFF_BADGES } from '../data/adminCosmeticsCatalog.ts';
import { analyzeSpecialId } from '../utils/specialId.ts';
import { AvatarWithFrame } from './AvatarWithFrame.tsx';
import { StaffRoleBadge } from './StaffRoleBadge.tsx';
import { IdBadgeChip } from './IdBadgeChip.tsx';
import {
  LEVEL_THRESHOLDS,
  MAX_LEVEL,
  getUserWealthInfo,
  getUserCharismaInfo,
  getLevelTierMeta,
} from '../utils/levels.ts';
import {
  auth,
  isFirebaseAdminEmail,
  linkFirebaseCloudGoogle,
  hasNativeGoogleAuthBridge,
  hasNativeGoogleSheetBridge,
  isNativeAndroidWebView,
  signInWithNativeGoogleSheet,
  startNativeBrowserGoogleAuth,
  signOutFirebaseGoogle,
  subscribeFirebaseAuth,
} from '../firebase.ts';
import { useAppI18n } from '../utils/i18n.tsx';

interface RegisteredUserEntry {
  email: string;
  password?: string;
  user: User;
  updatedAt?: number;
}

interface OwnerDashboardProps {
  onClose: () => void;
  registeredUsers: RegisteredUserEntry[];
  setRegisteredUsers: (users: RegisteredUserEntry[]) => void;
  onSyncLocalUsers?: (users: RegisteredUserEntry[]) => void;
  rooms: Room[];
  setRooms: (rooms: Room[]) => void;
  lockedRoomIds: number[];
  setLockedRoomIds: (ids: number[]) => void;
  currentUser: User;
  setCurrentUser: (user: User) => void;
  sendBroadcast: (message: string) => void;
  broadcastMessage?: string;
  banners: Banner[];
  setBanners: (banners: Banner[]) => void;
  customButtons: any[];
  setCustomButtons: React.Dispatch<React.SetStateAction<any[]>>;
  customEmojis: any[];
  setCustomEmojis: React.Dispatch<React.SetStateAction<any[]>>;
  customEntrances?: StoreEntranceItem[];
  onCustomEntrancesUpdated?: (items: StoreEntranceItem[]) => void;
  activeTheme?: string;
  onSetTheme?: (theme: string) => void;
  onBackupCloudState?: () => Promise<{ ok: boolean; reason?: string }>;
}

type DashboardSectionId =
  | 'overview'
  | 'staff'
  | 'users'
  | 'recharge'
  | 'recharge_agency'
  | 'ledger'
  | 'bans'
  | 'reports'
  | 'rooms'
  | 'broadcast'
  | 'entrances'
  | 'banners'
  | 'buttons'
  | 'themes'
  | 'emojis';

interface NavMenuItem {
  id: DashboardSectionId;
  group: 'عام' | 'الإدارة والأعضاء' | 'الأمان والغرف' | 'المتجر والمظهر';
  label: string;
  description: string;
  icon: React.ComponentType<any>;
  count?: string | number;
  visible: boolean;
}

export default function OwnerDashboard({
  onClose,
  registeredUsers,
  setRegisteredUsers,
  rooms,
  setRooms,
  lockedRoomIds,
  setLockedRoomIds,
  currentUser,
  setCurrentUser,
  sendBroadcast,
  broadcastMessage = '',
  banners,
  setBanners,
  customButtons,
  setCustomButtons,
  customEmojis,
  setCustomEmojis,
  customEntrances = [],
  onCustomEntrancesUpdated,
  activeTheme = 'standard',
  onSetTheme,
  onSyncLocalUsers,
  onBackupCloudState,
}: OwnerDashboardProps) {
  const { dir, lang } = useAppI18n();
  const callerRole = getUserStaffRole(currentUser);
  const isCallerOwner = callerRole === 'owner';
  const [cloudAdminLinked, setCloudAdminLinked] = useState<boolean>(() =>
    Boolean(auth.currentUser?.emailVerified && isFirebaseAdminEmail(auth.currentUser.email))
  );
  const [isLinkingCloud, setIsLinkingCloud] = useState(false);

  useEffect(() => {
    return subscribeFirebaseAuth((fbUser) => {
      setCloudAdminLinked(Boolean(fbUser?.emailVerified && isFirebaseAdminEmail(fbUser.email)));
    });
  }, []);

  const handleLinkCloudAccount = async () => {
    if (isLinkingCloud) return;
    setIsLinkingCloud(true);
    try {
      let linkedEmail = '';
      if (hasNativeGoogleSheetBridge()) {
        try {
          const res = await signInWithNativeGoogleSheet();
          linkedEmail = String(res.email || auth.currentUser?.email || '').trim().toLowerCase();
        } catch (nativeErr: any) {
          const nativeCode = String(nativeErr?.code || '');
          if (nativeCode === 'auth/popup-closed-by-user' || nativeCode === 'auth/cancelled-popup-request') {
            throw nativeErr;
          }
          if (nativeCode !== 'auth/native-sheet-fallback') {
            throw nativeErr;
          }
          // Fall through to in-app Custom Tab Google auth sheet if native picker is unavailable
        }
      }
      if (!linkedEmail && hasNativeGoogleAuthBridge()) {
        const outcome = await startNativeBrowserGoogleAuth(
          String(currentUser?.deviceId || 'owner-device')
        );
        linkedEmail = String(auth.currentUser?.email || outcome?.user?.email || '').trim().toLowerCase();
      } else if (!linkedEmail && isNativeAndroidWebView()) {
        dispatchAppToast('يرجى تحديث نسخة التطبيق المثبتة على الجوال لتفعيل ربط حساب جوجل مباشرة، أو الربط من متصفح الجوال', 'error');
        return;
      } else if (!linkedEmail) {
        const res = await linkFirebaseCloudGoogle();
        linkedEmail = String(res.email || auth.currentUser?.email || '').trim().toLowerCase();
      }

      if (!auth.currentUser?.emailVerified) {
        dispatchAppToast('لم يكتمل توثيق جلسة Google السحابية داخل التطبيق، يرجى المحاولة مجدداً', 'error');
        return;
      }
      const verifiedEmail = String(auth.currentUser.email || linkedEmail).trim().toLowerCase();
      if (!isFirebaseAdminEmail(verifiedEmail)) {
        dispatchAppToast('يرجى اختيار بريد المالك المصرح به لحفظ البيانات سحابياً', 'error');
        return;
      }

      setCloudAdminLinked(true);
      if (onBackupCloudState) {
        const backupRes = await onBackupCloudState();
        if (backupRes && backupRes.ok === false) {
          if (backupRes.reason === 'not_signed_in') {
            dispatchAppToast('تم فتح نافذة الدخول لكن جلسة Google السحابية غير مكتملة، أعد المحاولة', 'error');
          } else {
            dispatchAppToast('تم ربط الحساب ولكن لم يكتمل النسخ الاحتياطي السحابي الآن، حاول مجدداً', 'error');
          }
          return;
        }
        if (backupRes?.reason?.startsWith('partial:')) {
          dispatchAppToast('تم ربط الحفظ السحابي بنجاح (تعذرت مزامنة بعض العناصر حالياً)', 'success');
          return;
        }
      }
      dispatchAppToast('تم ربط الحفظ السحابي الدائم بنجاح', 'success');
    } catch (err: any) {
      const code = String(err?.code || '');
      const rawMsg = String(err?.message || '');
      let parsedMsg = rawMsg;
      if (rawMsg.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(rawMsg);
          if (parsed?.error) parsedMsg = String(parsed.error);
        } catch {
          parsedMsg = '';
        }
      }
      const lowerMsg = parsedMsg.toLowerCase();
      if (code === 'auth/webview-not-supported') {
        dispatchAppToast('يرجى تحديث نسخة التطبيق على الجوال أو ربط الحساب من المتصفح', 'error');
      } else if (code === 'auth/popup-blocked') {
        dispatchAppToast('تم حظر نافذة تسجيل الدخول المنبثقة، اسمح بالنوافذ المنبثقة وحاول مجدداً', 'error');
      } else if (code === 'auth/unauthorized-domain') {
        dispatchAppToast('هذا النطاق غير مصرح به في إعدادات Firebase Auth', 'error');
      } else if (code === 'auth/network-request-failed') {
        dispatchAppToast('تعذر الاتصال بخدمة Google، تحقق من الإنترنت وحاول مجدداً', 'error');
      } else if (code === 'permission-denied' || lowerMsg.includes('permission')) {
        dispatchAppToast('تم الربط لكن صلاحية الكتابة في قاعدة البيانات مرفوضة لهذا الحساب', 'error');
      } else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        console.warn('[OwnerCloudLink Error]:', err);
        const safeToast = parsedMsg && !parsedMsg.trim().startsWith('{') && parsedMsg.length <= 120
          ? parsedMsg
          : 'تعذر ربط الحساب السحابي، حاول مجدداً';
        dispatchAppToast(safeToast, 'error');
      }
    } finally {
      setIsLinkingCloud(false);
    }
  };
  const canViewStaff = isCallerOwner || hasStaffPermission(currentUser, 'canManageAdmins');
  const canEditUsersPerm = isCallerOwner || hasStaffPermission(currentUser, 'canEditUsers');
  const canBanUsersPerm = isCallerOwner || hasStaffPermission(currentUser, 'canBanUsers');
  const canBanDevicesPerm = isCallerOwner || hasStaffPermission(currentUser, 'canBanDevices');
  const canViewRecharge = isCallerOwner || hasStaffPermission(currentUser, 'canRechargeCoins');
  const canViewUsers = canEditUsersPerm || canBanUsersPerm || canBanDevicesPerm || canViewRecharge;
  const canViewBans = canBanUsersPerm || canBanDevicesPerm;
  const canViewRooms = isCallerOwner || hasStaffPermission(currentUser, 'canManageRooms');
  const canViewBroadcast = isCallerOwner || hasStaffPermission(currentUser, 'canBroadcast');
  const canViewMedia = isCallerOwner || hasStaffPermission(currentUser, 'canManageMedia');

  const [bannedUsersList, setBannedUsersList] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem('banned_users') || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [bannedDevicesList, setBannedDevicesList] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem('banned_devices') || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const staffCount = registeredUsers.filter((u) => {
    const r = getUserStaffRole(u?.user);
    return r === 'admin' || r === 'super_admin';
  }).length;

  const [reportsList, setReportsList] = useState<AppReport[]>([]);
  const [reportsFilter, setReportsFilter] = useState<'pending' | 'resolved' | 'dismissed' | 'all'>('pending');
  const [reportsLoading, setReportsLoading] = useState(false);

  const fetchOwnerReports = async () => {
    if (!currentUser?.id) return;
    setReportsLoading(true);
    try {
      const res = await fetch(`/api/reports?actorUserId=${currentUser.id}`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.reports)) {
        setReportsList(data.reports);
      }
    } catch {
    } finally {
      setReportsLoading(false);
    }
  };

  const handleResolveOwnerReport = async (
    reportId: string,
    status: 'resolved' | 'dismissed',
    resolutionNote?: string
  ) => {
    try {
      const res = await fetch(`/api/reports/${encodeURIComponent(reportId)}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorUserId: currentUser.id,
          status,
          resolutionNote: resolutionNote || (status === 'resolved' ? 'تمت المعالجة الإدارية' : 'تم تجاهل البلاغ'),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.report) {
        setReportsList((prev) => prev.map((r) => (r.id === reportId ? data.report : r)));
        dispatchAppToast('تم تحديث البلاغ', 'success');
      }
    } catch {
      dispatchAppToast('تعذر تحديث حالة البلاغ', 'error');
    }
  };

  useEffect(() => {
    fetchOwnerReports();
  }, [currentUser?.id]);

  const navItems: NavMenuItem[] = [
    {
      id: 'overview',
      group: 'عام',
      label: 'الرئيسية والإحصائيات',
      description: 'ملخص الأرقام السريعة والوصول لكل الأقسام',
      icon: LayoutDashboard,
      visible: true,
    },
    {
      id: 'staff',
      group: 'الإدارة والأعضاء',
      label: 'المشرفون والشارات',
      description: 'تعيين الأدمن والسوبر أدمن والإطارات والشارات',
      icon: Shield,
      count: staffCount,
      visible: canViewStaff,
    },
    {
      id: 'users',
      group: 'الإدارة والأعضاء',
      label: 'الأعضاء والهويات',
      description: 'تعديل الاسم والآيدي والمستوى والرصيد والحظر',
      icon: Users,
      count: registeredUsers.length,
      visible: canViewUsers,
    },
    {
      id: 'recharge',
      group: 'الإدارة والأعضاء',
      label: 'شحن الكوينز',
      description: 'إضافة رصيد كوينز فوري لأي آيدي',
      icon: Coins,
      visible: canViewRecharge,
    },
    {
      id: 'recharge_agency',
      group: 'الإدارة والأعضاء',
      label: 'وكالة الشحن',
      description: 'تفعيل الوكلاء وإنزال كوينز لوكالات الشحن المعتمدة',
      icon: Store,
      count: registeredUsers.filter((u) => Boolean(u?.user?.isRechargeAgent)).length,
      visible: isCallerOwner,
    },
    {
      id: 'ledger',
      group: 'الإدارة والأعضاء',
      label: 'السجل المالي',
      description: 'مراجعة كل حركات الكوينز والألماس غير القابلة للتعديل',
      icon: History,
      visible: isCallerOwner || canViewRecharge,
    },
    {
      id: 'bans',
      group: 'الأمان والغرف',
      label: 'الحظر والباندفون',
      description: 'إدارة الحسابات المحظورة وحظر بصمة الجهاز',
      icon: Ban,
      count: bannedUsersList.length + bannedDevicesList.length,
      visible: canViewBans,
    },
    {
      id: 'reports',
      group: 'الأمان والغرف',
      label: 'البلاغات والرقابة',
      description: 'مراجعة بلاغات المستخدمين والغرف والرسائل',
      icon: Flag,
      count: reportsList.filter((r) => r.status === 'pending').length || undefined,
      visible: canViewBans || canViewRooms || isCallerOwner,
    },
    {
      id: 'rooms',
      group: 'الأمان والغرف',
      label: 'إدارة الغرف',
      description: 'تعديل بيانات الغرف وقفلها أو حذفها',
      icon: Lock,
      count: rooms.length,
      visible: canViewRooms,
    },
    {
      id: 'broadcast',
      group: 'الأمان والغرف',
      label: 'التعميم الملكي',
      description: 'إرسال إشعار مباشر لجميع المتصلين بالتطبيق',
      icon: Radio,
      count: broadcastMessage?.trim() ? 'نشط' : undefined,
      visible: canViewBroadcast,
    },
    {
      id: 'entrances',
      group: 'المتجر والمظهر',
      label: 'دخوليات المتجر',
      description: 'رفع دخوليات فيديو مع عزل الخلفية والمعاينة',
      icon: Film,
      count: customEntrances.length,
      visible: canViewMedia,
    },
    {
      id: 'banners',
      group: 'المتجر والمظهر',
      label: 'بنرات الرئيسية',
      description: 'إضافة وإدارة صور البنرات في الصفحة الرئيسية',
      icon: ImageIcon,
      count: banners.length,
      visible: canViewMedia,
    },
    {
      id: 'buttons',
      group: 'المتجر والمظهر',
      label: 'الألعاب وأزرار الروم',
      description: 'تخصيص صور وأسماء الألعاب داخل الغرف',
      icon: Gamepad2,
      count: customButtons.length,
      visible: canViewMedia,
    },
    {
      id: 'themes',
      group: 'المتجر والمظهر',
      label: 'ثيمات التطبيق',
      description: 'تغيير المظهر الموسمي والرسمي للتطبيق',
      icon: Palette,
      count: 4,
      visible: canViewMedia,
    },
    {
      id: 'emojis',
      group: 'المتجر والمظهر',
      label: 'الإيموجيات المخصصة',
      description: 'رفع وإدارة تفاعلات SVG الصوتية داخل الغرف',
      icon: Smile,
      count: customEmojis.length,
      visible: canViewMedia,
    },
  ];

  const visibleNavItems = navItems.filter((item) => item.visible);
  const drawerGroups: Array<NavMenuItem['group']> = ['عام', 'الإدارة والأعضاء', 'الأمان والغرف', 'المتجر والمظهر'];

  const [activeSection, setActiveSection] = useState<DashboardSectionId>('overview');
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [staffSubTab, setStaffSubTab] = useState<'permissions' | 'frames' | 'badges' | 'special_ids'>('permissions');

  useEffect(() => {
    if (visibleNavItems.length > 0 && !visibleNavItems.some((t) => t.id === activeSection)) {
      setActiveSection(visibleNavItems[0].id);
    }
  }, [canViewStaff, canViewUsers, canViewBans, canViewRooms, canViewBroadcast, canViewMedia]);

  const activeNavMeta = visibleNavItems.find((i) => i.id === activeSection) || visibleNavItems[0];

  const mainScrollRef = useRef<HTMLDivElement>(null);
  const [showScrollTopBtn, setShowScrollTopBtn] = useState(false);

  const handleSelectSection = (id: DashboardSectionId) => {
    setActiveSection(id);
    setIsDrawerOpen(false);
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  };

  const [isRefreshingUsers, setIsRefreshingUsers] = useState(false);
  const [lastRefreshAt, setLastRefreshAt] = useState<number | null>(null);
  const [refreshStatusMsg, setRefreshStatusMsg] = useState<string | null>(null);

  // Staff & Cosmetics Management State
  const [staffSearchText, setStaffSearchText] = useState('');
  const [staffFilterMode, setStaffFilterMode] = useState<'all' | 'staff' | 'super_admin' | 'admin'>('all');
  const [selectedStaffUserId, setSelectedStaffUserId] = useState<number | null>(null);
  const [draftStaffRole, setDraftStaffRole] = useState<StaffRole>('admin');
  const [draftStaffPerms, setDraftStaffPerms] = useState<AdminPermissions>({ ...DEFAULT_ADMIN_PERMISSIONS });
  const [isSavingStaff, setIsSavingStaff] = useState(false);
  const [staffFeedbackMsg, setStaffFeedbackMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const getOwnerHeaders = (): Record<string, string> =>
    getAuthHeaders({ 'Content-Type': 'application/json' });

  const getEntryRealCoins = (entry: RegisteredUserEntry): number => {
    const isSelf = currentUser && String(entry.user.id) === String(currentUser.id);
    if (isSelf) {
      const entryUpdated = Number((entry as any)?.updatedAt || (entry.user as any)?.updatedAt || 0);
      const selfUpdated = Number((currentUser as any)?.updatedAt || 0);
      return selfUpdated >= entryUpdated ? getUnifiedBalance(currentUser) : getUnifiedBalance(entry.user);
    }
    return getUnifiedBalance(entry.user);
  };

  const handleRefreshBalances = async (isManual = true) => {
    if (isRefreshingUsers) return;
    setIsRefreshingUsers(true);
    if (isManual) setRefreshStatusMsg(null);
    try {
      const serverRes = await fetch('/api/users/refresh', { method: 'POST', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);

      let serverList: any[] | null = Array.isArray(serverRes?.registeredUsers) ? serverRes.registeredUsers : null;
      if (!serverList) {
        const fallbackState = await fetch('/api/state', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
        if (Array.isArray(fallbackState?.registeredUsers)) {
          serverList = fallbackState.registeredUsers;
        }
      }

      const mergedMap = new Map<string, RegisteredUserEntry>();
      const upsert = (list: any[] | null | undefined, sourceRank: number) => {
        if (!Array.isArray(list)) return;
        for (const raw of list) {
          if (!raw || !raw.user || !raw.user.id) continue;
          const idStr = String(raw.user.id);
          if (idStr === '53502' || raw.email?.toLowerCase() === 'owner2@arabvoice.com') continue;
          const bal = getUnifiedBalance(raw.user);
          const updatedAt = Number((raw as any)?.updatedAt || (raw.user as any)?.updatedAt || 0);
          const normalized: RegisteredUserEntry = {
            ...raw,
            ...(updatedAt > 0 ? { updatedAt } : {}),
            user: {
              ...syncUnifiedBalance(raw.user, bal),
              ...(updatedAt > 0 ? { updatedAt } : {}),
            },
          };

          const existing = mergedMap.get(idStr);
          if (!existing) {
            mergedMap.set(idStr, normalized);
          } else {
            const exUpdated = Number((existing as any)?.updatedAt || (existing.user as any)?.updatedAt || 0);
            if (updatedAt > exUpdated || (updatedAt === exUpdated && sourceRank > 0)) {
              mergedMap.set(idStr, normalized);
            }
          }
        }
      };

      upsert(serverList, 1);

      if (currentUser?.id) {
        const selfIdStr = String(currentUser.id);
        const selfEntry = mergedMap.get(selfIdStr);
        const selfUpdated = Number((currentUser as any)?.updatedAt || 0);
        if (selfEntry) {
          const entryUpdated = Number((selfEntry as any)?.updatedAt || (selfEntry.user as any)?.updatedAt || 0);
          const entryBal = getUnifiedBalance(selfEntry.user);
          const selfBal = getUnifiedBalance(currentUser);
          if (entryUpdated > selfUpdated) {
            const syncedSelf = { ...syncUnifiedBalance(selfEntry.user, entryBal), updatedAt: entryUpdated };
            setCurrentUser(syncedSelf);
            try {
              localStorage.setItem('current_user', JSON.stringify(syncedSelf));
            } catch (_) {}
          } else if (selfUpdated > entryUpdated && selfBal !== entryBal) {
            mergedMap.set(selfIdStr, {
              ...selfEntry,
              updatedAt: selfUpdated,
              user: { ...syncUnifiedBalance(currentUser, selfBal), updatedAt: selfUpdated },
            });
          }
        }
      }

      const finalUsers = Array.from(mergedMap.values());
      if (finalUsers.length > 0) {
        if (onSyncLocalUsers) {
          onSyncLocalUsers(finalUsers);
        } else {
          setRegisteredUsers(finalUsers);
          try {
            localStorage.setItem('registered_users', JSON.stringify(finalUsers));
          } catch (_) {}
        }
      }

      setLastRefreshAt(Date.now());
      if (isManual) {
        setRefreshStatusMsg(`تم تحديث أرصدة ${finalUsers.length || registeredUsers.length} حساب بنجاح`);
        setTimeout(() => setRefreshStatusMsg(null), 3500);
      }
    } catch (err) {
      console.error('[OwnerDashboard] Refresh failed:', err);
      if (isManual) {
        setRefreshStatusMsg('تعذر الاتصال بالخادم، حاول مجدداً');
        setTimeout(() => setRefreshStatusMsg(null), 3000);
      }
    } finally {
      setIsRefreshingUsers(false);
    }
  };

  const lastEntranceMutationAtRef = useRef<number>(0);

  useEffect(() => {
    handleRefreshBalances(false);
  }, []);

  useEffect(() => {
    if (!onCustomEntrancesUpdated) return;
    let cancelled = false;
    const startedAt = Date.now();
    fetch('/api/store/entrances', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data || !Array.isArray(data.customEntrances)) return;
        if (startedAt >= lastEntranceMutationAtRef.current) {
          onCustomEntrancesUpdated(data.customEntrances);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeSection]);

  const [confirmDialog, setConfirmDialog] = useState<{
    message: string;
    onConfirm: () => void;
  } | null>(null);

  // Recharge State
  const [rechargeUserId, setRechargeUserId] = useState('');
  const [rechargeAmount, setRechargeAmount] = useState('');
  const [rechargeSuccessMsg, setRechargeSuccessMsg] = useState<string | null>(null);
  const [rechargeErrorMsg, setRechargeErrorMsg] = useState<string | null>(null);

  // Recharge Agency Management State (Owner only)
  const [agencyTargetUserId, setAgencyTargetUserId] = useState('');
  const [agencyTargetNote, setAgencyTargetNote] = useState('');
  const [agencyTopupUserId, setAgencyTopupUserId] = useState('');
  const [agencyTopupAmount, setAgencyTopupAmount] = useState('');
  const [agencyTopupMode, setAgencyTopupMode] = useState<'add' | 'deduct' | 'set'>('add');
  const [agencyTopupNote, setAgencyTopupNote] = useState('');
  const [agencySaving, setAgencySaving] = useState(false);
  const [agencyStatusMsg, setAgencyStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [agencySearchText, setAgencySearchText] = useState('');
  const [ownerAgencyEntries, setOwnerAgencyEntries] = useState<RegisteredUserEntry[]>([]);

  const refreshOwnerAgencyAgents = async () => {
    if (!isCallerOwner) return;
    try {
      const res = await fetch('/api/owner/recharge-agency/agents', {
        headers: getOwnerHeaders(),
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.agents)) {
        setOwnerAgencyEntries(data.agents);
      }
    } catch (_) {}
  };

  useEffect(() => {
    if (isCallerOwner && (activeSection === 'recharge_agency' || activeSection === 'overview')) {
      refreshOwnerAgencyAgents();
    }
  }, [activeSection, isCallerOwner]);

  // Financial Ledger state (read-only audit log from SQLite economy engine)
  const [ledgerEntries, setLedgerEntries] = useState<
    Array<{
      id: number;
      createdAt: number;
      userId: number;
      currency: 'coins' | 'diamonds';
      delta: number;
      balanceAfter: number;
      versionAfter: number;
      reason: string;
      refType: string | null;
      refId: string | null;
      actorUserId: number | null;
      idempotencyKey: string | null;
      meta: Record<string, any> | null;
    }>
  >([]);
  const [ledgerSummary, setLedgerSummary] = useState<{
    totalWallets: number;
    totalCoinsInCirculation: number;
    totalDiamondsInCirculation: number;
    totalEntries: number;
    totalCoinsAdded: number;
    totalCoinsSpent: number;
  } | null>(null);
  const [ledgerTotal, setLedgerTotal] = useState(0);
  const [ledgerOffset, setLedgerOffset] = useState(0);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerError, setLedgerError] = useState<string | null>(null);
  const [ledgerUserFilter, setLedgerUserFilter] = useState('');
  const [ledgerReasonFilter, setLedgerReasonFilter] = useState('');

  const fetchOwnerLedger = async (opts?: { userId?: string; reason?: string; offset?: number }) => {
    if (!isCallerOwner && !canViewRecharge) return;
    const rawUser = (opts?.userId ?? ledgerUserFilter).trim();
    const rawReason = (opts?.reason ?? ledgerReasonFilter).trim();
    const nextOffset = Math.max(0, opts?.offset ?? ledgerOffset);
    setLedgerLoading(true);
    setLedgerError(null);
    try {
      const qs = new URLSearchParams();
      qs.set('limit', '80');
      qs.set('offset', String(nextOffset));
      if (rawUser && !isNaN(Number(rawUser)) && Number(rawUser) > 0) {
        qs.set('userId', String(Math.floor(Number(rawUser))));
      }
      if (rawReason) {
        qs.set('reason', rawReason);
      }
      const res = await fetch(`/api/owner/ledger?${qs.toString()}`, {
        headers: getOwnerHeaders(),
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLedgerError(data?.error || 'تعذر تحميل السجل المالي');
        return;
      }
      setLedgerSummary(data?.summary || null);
      setLedgerTotal(Number(data?.total || 0));
      setLedgerEntries(Array.isArray(data?.entries) ? data.entries : []);
      setLedgerOffset(nextOffset);
    } catch {
      setLedgerError('تعذر الاتصال بالخادم لتحميل السجل المالي');
    } finally {
      setLedgerLoading(false);
    }
  };

  useEffect(() => {
    if (activeSection === 'ledger' && (isCallerOwner || canViewRecharge)) {
      fetchOwnerLedger({ offset: 0 });
    }
  }, [activeSection, isCallerOwner, canViewRecharge]);

  const syncUsersLocally = (list: RegisteredUserEntry[]) => {
    if (onSyncLocalUsers) {
      onSyncLocalUsers(list);
    } else {
      setRegisteredUsers(list);
      try {
        localStorage.setItem('registered_users', JSON.stringify(list));
      } catch (_) {}
    }
  };

  const applyServerUsersSnapshot = (data: any) => {
    if (Array.isArray(data?.registeredUsers)) {
      syncUsersLocally(data.registeredUsers);
    }
    if (data?.user && currentUser && String(data.user.id) === String(currentUser.id)) {
      setCurrentUser(data.user);
      try {
        localStorage.setItem('current_user', JSON.stringify(data.user));
      } catch (_) {}
    }
  };

  const handleManageAgencyStatus = async (targetIdRaw: string, shouldActivate: boolean, customNote?: string) => {
    const cleanId = String(targetIdRaw || '').trim();
    if (!cleanId || isNaN(Number(cleanId)) || Number(cleanId) <= 0) {
      setAgencyStatusMsg({ type: 'err', text: 'يرجى إدخال آيدي عضو صحيح' });
      return;
    }
    setAgencySaving(true);
    setAgencyStatusMsg(null);
    try {
      const res = await fetch('/api/owner/recharge-agency/manage', {
        method: 'POST',
        headers: getOwnerHeaders(),
        body: JSON.stringify({
          targetUserId: Number(cleanId),
          active: shouldActivate,
          ...(customNote !== undefined ? { note: customNote } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAgencyStatusMsg({ type: 'err', text: data?.error || 'تعذر تحديث حالة وكالة الشحن' });
        return;
      }
      applyServerUsersSnapshot(data);
      await refreshOwnerAgencyAgents();
      if (shouldActivate && !agencyTopupUserId) {
        setAgencyTopupUserId(cleanId);
      }
      setAgencyStatusMsg({
        type: 'ok',
        text: shouldActivate
          ? `تم تفعيل وكالة الشحن للعضو #${cleanId} بنجاح (${data?.user?.name || ''})`
          : `تم إيقاف وكالة الشحن للعضو #${cleanId}`,
      });
    } catch {
      setAgencyStatusMsg({ type: 'err', text: 'تعذر الاتصال بالخادم، حاول مجدداً' });
    } finally {
      setAgencySaving(false);
    }
  };

  const handleTopupAgencySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = String(agencyTopupUserId || '').trim();
    const amountNum = Number(agencyTopupAmount);
    if (!cleanId || isNaN(Number(cleanId)) || Number(cleanId) <= 0) {
      setAgencyStatusMsg({ type: 'err', text: 'يرجى اختيار الوكيل أو إدخال الآيدي الصحيح' });
      return;
    }
    if (!Number.isFinite(amountNum) || (agencyTopupMode === 'set' ? amountNum < 0 : amountNum <= 0)) {
      setAgencyStatusMsg({ type: 'err', text: 'يرجى إدخال كمية كوينز صالحة' });
      return;
    }
    setAgencySaving(true);
    setAgencyStatusMsg(null);
    try {
      const res = await fetch('/api/owner/recharge-agency/topup', {
        method: 'POST',
        headers: getOwnerHeaders(),
        body: JSON.stringify({
          targetUserId: Number(cleanId),
          amount: Math.floor(amountNum),
          mode: agencyTopupMode,
          note: agencyTopupNote.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAgencyStatusMsg({ type: 'err', text: data?.error || 'تعذر تحديث رصيد وكالة الشحن' });
        return;
      }
      applyServerUsersSnapshot(data);
      await refreshOwnerAgencyAgents();
      setAgencyTopupAmount('');
      setAgencyTopupNote('');
      const newStock = Number(data?.agencyBalance ?? data?.user?.rechargeAgencyBalance ?? 0);
      setAgencyStatusMsg({
        type: 'ok',
        text: `تم تحديث رصيد وكالة #${cleanId} بنجاح · رصيد الوكالة الحالي: ${newStock.toLocaleString('en-US')} كوينز`,
      });
    } catch {
      setAgencyStatusMsg({ type: 'err', text: 'تعذر الاتصال بالخادم، حاول مجدداً' });
    } finally {
      setAgencySaving(false);
    }
  };

  // Search State
  const [userSearchText, setUserSearchText] = useState('');
  const [roomSearchText, setRoomSearchText] = useState('');

  // Edit User State
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [editFormName, setEditFormName] = useState('');
  const [editFormNewId, setEditFormNewId] = useState<string>('');
  const [editFormLevel, setEditFormLevel] = useState<number>(1);
  const [editFormCharismaLevel, setEditFormCharismaLevel] = useState<number>(1);
  const [editFormGifts, setEditFormGifts] = useState<number>(0);
  const [editFormFollowers, setEditFormFollowers] = useState<number>(0);
  const [editFormError, setEditFormError] = useState('');
  const [showPasswordMap, setShowPasswordMap] = useState<Record<string, boolean>>({});

  // Edit Room State
  const [editingRoomId, setEditingRoomId] = useState<number | null>(null);
  const [editRoomName, setEditRoomName] = useState('');
  const [editRoomDesc, setEditRoomDesc] = useState('');
  const [editRoomLockReason, setEditRoomLockReason] = useState('');

  // Bans Inputs
  const [banInputIdOrEmail, setBanInputIdOrEmail] = useState('');
  const [banInputDevice, setBanInputDevice] = useState('');

  // Broadcast State
  const [broadcastInput, setBroadcastInput] = useState('');
  const [broadcastSuccess, setBroadcastSuccess] = useState(false);
  const [broadcastRemoveSuccess, setBroadcastRemoveSuccess] = useState(false);

  // Banners State
  const [newBannerTitle, setNewBannerTitle] = useState('');
  const [newBannerImage, setNewBannerImage] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Custom Buttons State
  const [newButtonName, setNewButtonName] = useState('');
  const [newButtonUrl, setNewButtonUrl] = useState('');
  const [newButtonImage, setNewButtonImage] = useState('');
  const [editingButtonId, setEditingButtonId] = useState<string | null>(null);
  const [buttonSaveMsg, setButtonSaveMsg] = useState<string | null>(null);
  const buttonFileInputRef = useRef<HTMLInputElement>(null);
  const buttonsFormRef = useRef<HTMLDivElement>(null);

  // Emojis State
  const [newEmojiName, setNewEmojiName] = useState('');
  const [newEmojiSvg, setNewEmojiSvg] = useState('');
  const [editingEmojiId, setEditingEmojiId] = useState<string | null>(null);

  // Copied State
  const [copiedPillId, setCopiedPillId] = useState<number | null>(null);

  // Store Video Entrances Builder State
  const [editingEntranceId, setEditingEntranceId] = useState<string | null>(null);
  const [entranceName, setEntranceName] = useState('');
  const [entranceBannerPhrase, setEntranceBannerPhrase] = useState('');
  const [entranceSubtitle, setEntranceSubtitle] = useState('');
  const [entrancePrice, setEntrancePrice] = useState('49999');
  const [entranceDays, setEntranceDays] = useState('7');
  const [entranceTier, setEntranceTier] = useState<StoreTier>('legendary');
  const [entranceFile, setEntranceFile] = useState<File | null>(null);
  const [entranceObjectUrl, setEntranceObjectUrl] = useState('');
  const [entranceRemoteUrl, setEntranceRemoteUrl] = useState('');
  const [entranceVideoEffect, setEntranceVideoEffect] = useState<VideoEffectConfig>({ ...DEFAULT_VIDEO_EFFECT });
  const [entrancePreviewImage, setEntrancePreviewImage] = useState('');
  const [entranceDurationMs, setEntranceDurationMs] = useState<number>(5500);
  const [entranceDetectedMode, setEntranceDetectedMode] = useState<VideoBgKeyMode>('auto');
  const [isCapturingThumb, setIsCapturingThumb] = useState(false);
  const [isSavingEntrance, setIsSavingEntrance] = useState(false);
  const [entranceDragActive, setEntranceDragActive] = useState(false);
  const [entranceStatusMsg, setEntranceStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [fullScreenPreviewItem, setFullScreenPreviewItem] = useState<StoreEntranceItem | null>(null);
  const entranceVideoFileInputRef = useRef<HTMLInputElement>(null);

  const activeDraftVideoUrl = entranceObjectUrl || entranceRemoteUrl.trim();

  useEffect(() => {
    return () => {
      if (entranceObjectUrl && entranceObjectUrl.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(entranceObjectUrl);
        } catch {}
      }
    };
  }, [entranceObjectUrl]);

  const runCleanThumbnailCapture = async (srcUrl: string, effectToUse: VideoEffectConfig) => {
    if (!srcUrl) return;
    setIsCapturingThumb(true);
    try {
      const res = await captureCleanVideoThumbnail(srcUrl, effectToUse);
      if (res.thumbnailDataUrl) setEntrancePreviewImage(res.thumbnailDataUrl);
      if (res.durationMs) setEntranceDurationMs(res.durationMs);
      if (res.detectedMode) setEntranceDetectedMode(res.detectedMode);
    } catch {
      // Ignore capture failure
    } finally {
      setIsCapturingThumb(false);
    }
  };

  useEffect(() => {
    if (!activeDraftVideoUrl) return;
    const timer = setTimeout(() => {
      runCleanThumbnailCapture(activeDraftVideoUrl, entranceVideoEffect);
    }, 280);
    return () => clearTimeout(timer);
  }, [
    activeDraftVideoUrl,
    entranceVideoEffect.removeBg,
    entranceVideoEffect.bgKeyMode,
    entranceVideoEffect.keyThreshold,
    entranceVideoEffect.keySmoothness,
    entranceVideoEffect.edgeFeather,
  ]);

  const handleSelectEntranceVideoFile = (file: File | null | undefined) => {
    if (!file) return;
    const lowerName = (file.name || '').toLowerCase();
    const isAllowedExt = /\.(mp4|webm|mov|m4v)$/.test(lowerName);
    const isAllowedMime = !file.type || /^video\/(mp4|webm|quicktime|x-m4v)$/i.test(file.type);
    if (!isAllowedExt && !isAllowedMime) {
      setEntranceStatusMsg({ type: 'error', text: 'يرجى اختيار ملف فيديو بصيغة MP4 أو WebM أو MOV فقط' });
      return;
    }
    if (file.size > 44 * 1024 * 1024) {
      setEntranceStatusMsg({ type: 'error', text: 'حجم الفيديو كبير جداً (الحد الأقصى 44 ميجابايت)' });
      return;
    }

    if (entranceObjectUrl && entranceObjectUrl.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(entranceObjectUrl);
      } catch {}
    }

    const nextBlobUrl = URL.createObjectURL(file);
    setEntranceFile(file);
    setEntranceObjectUrl(nextBlobUrl);
    setEntranceRemoteUrl('');
    setEntranceStatusMsg(null);
    if (!entranceName.trim()) {
      const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      if (baseName) setEntranceName(baseName.slice(0, 48));
    }
  };

  const resetEntranceBuilder = () => {
    setEditingEntranceId(null);
    setEntranceName('');
    setEntranceBannerPhrase('');
    setEntranceSubtitle('');
    setEntrancePrice('49999');
    setEntranceDays('7');
    setEntranceTier('legendary');
    setEntranceFile(null);
    if (entranceObjectUrl && entranceObjectUrl.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(entranceObjectUrl);
      } catch {}
    }
    setEntranceObjectUrl('');
    setEntranceRemoteUrl('');
    setEntranceVideoEffect({ ...DEFAULT_VIDEO_EFFECT });
    setEntrancePreviewImage('');
    setEntranceDurationMs(5500);
    setEntranceDetectedMode('auto');
    if (entranceVideoFileInputRef.current) {
      entranceVideoFileInputRef.current.value = '';
    }
  };

  const buildDraftEntranceItem = (overrideVideoUrl?: string): StoreEntranceItem => {
    const tierGradient =
      entranceTier === 'royal'
        ? 'from-amber-400 via-yellow-300 to-amber-500'
        : entranceTier === 'epic'
          ? 'from-sky-400 via-cyan-300 to-indigo-500'
          : 'from-fuchsia-400 via-amber-300 to-rose-500';
    return {
      id: editingEntranceId || `draft_ent_${Date.now()}`,
      name: entranceName.trim() || 'دخولية فيديو ملكية',
      subtitle:
        entranceSubtitle.trim() ||
        'دخولية فيديو خاصة مع عزل خلفية تلقائي وتمويه الحواف داخل الغرفة',
      tier: entranceTier,
      price: Math.max(100, Number(entrancePrice) || 49999),
      durationDays: Math.max(1, Number(entranceDays) || 7),
      isAnimated: true,
      isCustomVideo: true,
      videoUrl: overrideVideoUrl || activeDraftVideoUrl,
      videoEffect: { ...entranceVideoEffect },
      durationMs: entranceDurationMs || 5500,
      previewImage: entrancePreviewImage || '',
      soundScene: 'kingset_svga',
      bannerPhrase: entranceBannerPhrase.trim() || 'وصل بظهور أسطوري مهيب 👑✨',
      accentGradient: tierGradient,
      stageTone: entranceTier === 'royal' ? 'gold' : entranceTier === 'epic' ? 'sky' : 'crimson',
    };
  };

  const handlePublishCustomEntrance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingEntrance) return;

    const cleanName = entranceName.trim();
    if (!cleanName) {
      setEntranceStatusMsg({ type: 'error', text: 'يرجى كتابة اسم الدخولية أولاً' });
      return;
    }
    if (!entranceFile && !entranceRemoteUrl.trim()) {
      setEntranceStatusMsg({ type: 'error', text: 'يرجى رفع ملف فيديو أو وضع رابط فيديو للدخولية' });
      return;
    }

    setIsSavingEntrance(true);
    setEntranceStatusMsg(null);

    try {
      let finalVideoUrl = entranceRemoteUrl.trim();

      if (entranceFile) {
        const extMatch = (entranceFile.name || '').toLowerCase().match(/\.(mp4|webm|mov|m4v)$/);
        const ext = extMatch ? `.${extMatch[1]}` : '.mp4';
        const uploadRes = await fetch('/api/owner/entrances/upload-video', {
          method: 'POST',
          headers: getAuthHeaders({
            'Content-Type': entranceFile.type || 'video/mp4',
            'x-file-ext': ext,
          }),
          body: entranceFile,
        });
        const uploadData = await uploadRes.json().catch(() => ({}));
        if (!uploadRes.ok || !uploadData.videoUrl) {
          throw new Error(uploadData.error || 'فشل رفع ملف الفيديو إلى الخادم');
        }
        finalVideoUrl = uploadData.videoUrl;
      }

      let finalThumb = entrancePreviewImage;
      let finalDurationMs = entranceDurationMs;
      if (!finalThumb && finalVideoUrl) {
        const captured = await captureCleanVideoThumbnail(finalVideoUrl, entranceVideoEffect);
        if (captured.thumbnailDataUrl) finalThumb = captured.thumbnailDataUrl;
        if (captured.durationMs) finalDurationMs = captured.durationMs;
      }

      const payload = {
        ...buildDraftEntranceItem(finalVideoUrl),
        id: editingEntranceId || undefined,
        previewImage: finalThumb,
        durationMs: finalDurationMs,
        ownerId: currentUser.id,
      };

      const saveRes = await fetch('/api/owner/entrances', {
        method: 'POST',
        headers: getAuthHeaders({
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify(payload),
      });
      const saveData = await saveRes.json().catch(() => ({}));
      if (!saveRes.ok || (!saveData.success && saveData.status !== 'ok')) {
        throw new Error(saveData.error || 'تعذر حفظ الدخولية في المتجر');
      }

      if (Array.isArray(saveData.customEntrances)) {
        lastEntranceMutationAtRef.current = Date.now();
        onCustomEntrancesUpdated?.(saveData.customEntrances);
      }
      setEntranceStatusMsg({
        type: 'success',
        text: editingEntranceId
          ? 'تم تحديث الدخولية في المتجر بنجاح'
          : 'تم نشر الدخولية بالمتجر بنجاح وأصبحت جاهزة لجميع الأعضاء',
      });
      resetEntranceBuilder();
    } catch (err: any) {
      setEntranceStatusMsg({
        type: 'error',
        text: err?.message || 'حدث خطأ أثناء نشر الدخولية',
      });
    } finally {
      setIsSavingEntrance(false);
    }
  };

  const handleEditExistingCustomEntrance = (item: StoreEntranceItem) => {
    setEditingEntranceId(item.id);
    setEntranceName(item.name || '');
    setEntranceBannerPhrase(item.bannerPhrase || '');
    setEntranceSubtitle(item.subtitle || '');
    setEntrancePrice(String(item.price || 49999));
    setEntranceDays(String(item.durationDays || 7));
    setEntranceTier(item.tier || 'legendary');
    setEntranceFile(null);
    if (entranceObjectUrl && entranceObjectUrl.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(entranceObjectUrl);
      } catch {}
    }
    setEntranceObjectUrl('');
    setEntranceRemoteUrl(item.videoUrl || '');
    setEntranceVideoEffect(
      item.videoEffect ? { ...DEFAULT_VIDEO_EFFECT, ...item.videoEffect } : { ...DEFAULT_VIDEO_EFFECT }
    );
    setEntrancePreviewImage(item.previewImage || '');
    setEntranceDurationMs(item.durationMs || 5500);
    setEntranceStatusMsg(null);
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteCustomEntrance = (item: StoreEntranceItem) => {
    setConfirmDialog({
      message: `هل تريد حذف دخولية "${item.name}" من المتجر نهائياً؟`,
      onConfirm: async () => {
        setConfirmDialog(null);
        try {
          const res = await fetch(`/api/owner/entrances/${encodeURIComponent(item.id)}`, {
            method: 'DELETE',
            headers: getAuthHeaders(),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || (!data.success && data.status !== 'ok')) {
            throw new Error(data.error || 'تعذر حذف الدخولية');
          }
          if (Array.isArray(data.customEntrances)) {
            lastEntranceMutationAtRef.current = Date.now();
            onCustomEntrancesUpdated?.(data.customEntrances);
          }
          if (editingEntranceId === item.id) {
            resetEntranceBuilder();
          }
          setEntranceStatusMsg({ type: 'success', text: `تم حذف "${item.name}" من المتجر` });
        } catch (err: any) {
          setEntranceStatusMsg({ type: 'error', text: err?.message || 'فشل حذف الدخولية' });
        }
      },
    });
  };

  const handleMainScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const top = e.currentTarget.scrollTop;
    if (top > 160 && !showScrollTopBtn) setShowScrollTopBtn(true);
    else if (top <= 160 && showScrollTopBtn) setShowScrollTopBtn(false);
  };

  const handleScrollToTop = () => {
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopyUserId = (id: number) => {
    navigator.clipboard.writeText(String(id));
    setCopiedPillId(id);
    setTimeout(() => setCopiedPillId(null), 1800);
  };

  // --- RECHARGE HANDLERS ---
  const [isRecharging, setIsRecharging] = useState(false);

  const handleRechargeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isRecharging) return;
    setRechargeSuccessMsg(null);
    setRechargeErrorMsg(null);

    const targetIdStr = rechargeUserId.trim();
    const targetIdNum = Number(targetIdStr);
    if (!targetIdStr || isNaN(targetIdNum) || targetIdNum <= 0) {
      setRechargeErrorMsg('يرجى إدخال آيدي رقمي صحيح!');
      return;
    }

    const amountNum = Number(rechargeAmount.trim());
    if (!rechargeAmount.trim() || isNaN(amountNum) || amountNum <= 0) {
      setRechargeErrorMsg('يرجى إدخال قيمة شحن صالحة أكبر من صفر!');
      return;
    }

    setIsRecharging(true);

    try {
      const res = await fetch('/api/users/recharge', {
        method: 'POST',
        headers: getOwnerHeaders(),
        body: JSON.stringify({ userId: targetIdNum, amount: amountNum }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        setRechargeErrorMsg(data.error || 'تعذر إتمام عملية الشحن، يرجى التحقق من الآيدي');
        return;
      }

      if (data.registeredUsers && Array.isArray(data.registeredUsers)) {
        syncUsersLocally(data.registeredUsers);
      }

      if (data.user) {
        if (currentUser && String(currentUser.id) === String(targetIdNum)) {
          setCurrentUser(data.user);
          try {
            localStorage.setItem('current_user', JSON.stringify(data.user));
          } catch (_) {}
          purgeLegacyGameStorage();
        }
        setRechargeSuccessMsg(
          `تم شحن +${amountNum.toLocaleString()} كوينز للعضو [${data.user.name}] (ID: ${data.user.id}) — الرصيد الحالي: ${Number(data.balance).toLocaleString()}`
        );
      } else {
        setRechargeSuccessMsg(`تم شحن +${amountNum.toLocaleString()} كوينز للآيدي #${targetIdNum}`);
      }

      setRechargeAmount('');
    } catch (err) {
      console.error('Recharge request failed:', err);
      setRechargeErrorMsg('حدث خطأ في الاتصال أثناء الشحن');
    } finally {
      setIsRecharging(false);
    }
  };

  // --- USER EDIT HANDLERS ---
  const handleStartEditUser = (entry: RegisteredUserEntry) => {
    const wealthInfo = getUserWealthInfo(entry.user);
    const charismaInfo = getUserCharismaInfo(entry.user);
    setEditingUserId(entry.user.id);
    setEditFormName(entry.user.name || '');
    setEditFormNewId(String(entry.user.id));
    setEditFormLevel(wealthInfo.level || entry.user.level || 1);
    setEditFormCharismaLevel(charismaInfo.level || entry.user.charismaLevel || 1);
    setEditFormGifts(getEntryRealCoins(entry));
    setEditFormFollowers(entry.user.followers || 0);
    setEditFormError('');
  };

  const [isSavingUserEdit, setIsSavingUserEdit] = useState(false);

  const handleSaveUserEdit = async (originalId: number) => {
    if (isSavingUserEdit) return;
    setEditFormError('');
    const newIdNum = Math.floor(Number(editFormNewId.trim()));

    if (!editFormNewId.trim() || !Number.isFinite(newIdNum) || newIdNum <= 0) {
      setEditFormError('يرجى إدخال آيدي رقمي صحيح أكبر من 0!');
      return;
    }

    if (newIdNum !== originalId) {
      const isTaken = registeredUsers.some((u) => u.user && Number(u.user.id) === newIdNum);
      if (isTaken) {
        setEditFormError(`الآيدي [${newIdNum}] محجوز بالفعل لمستخدم آخر! اختر آيدي مميز آخر.`);
        return;
      }
    }

    const safeWealthLevel = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(editFormLevel) || 1)));
    const safeCharismaLevel = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(editFormCharismaLevel) || 1)));

    setIsSavingUserEdit(true);
    try {
      const res = await fetch('/api/users/update', {
        method: 'POST',
        headers: getOwnerHeaders(),
        body: JSON.stringify({
          originalId,
          newId: newIdNum,
          name: editFormName.trim(),
          level: safeWealthLevel,
          wealthLevel: safeWealthLevel,
          charismaLevel: safeCharismaLevel,
          gifts: editFormGifts,
          followers: editFormFollowers,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setEditFormError(data?.error || 'تعذر حفظ التعديلات على السيرفر');
        return;
      }

      if (data.authToken && typeof data.authToken === 'string') {
        setAuthToken(data.authToken);
      }

      if (Array.isArray(data.registeredUsers)) {
        syncUsersLocally(data.registeredUsers);
      }

      if (data.user && currentUser && (Number(currentUser.id) === Number(originalId) || Number(currentUser.id) === Number(data.user.id))) {
        setCurrentUser(data.user);
        try {
          localStorage.setItem('current_user', JSON.stringify(data.user));
        } catch (_) {}
      }

      setEditingUserId(null);
    } catch (err) {
      console.error('Sync user to server failed:', err);
      setEditFormError('تعذر الاتصال بالخادم، يرجى المحاولة مجدداً');
    } finally {
      setIsSavingUserEdit(false);
    }
  };

  const handleDeleteUser = (userId: number) => {
    const targetUser = registeredUsers.find((u) => u.user && u.user.id === userId);
    const userName = targetUser ? targetUser.user.name : 'هذا العضو';
    setConfirmDialog({
      message: `هل أنت متأكد من رغبتك في حذف حساب العضو [${userName}] نهائياً؟ لا يمكن التراجع عن هذا الإجراء.`,
      onConfirm: async () => {
        try {
          const res = await fetch('/api/users/delete', {
            method: 'POST',
            headers: getOwnerHeaders(),
            body: JSON.stringify({ userId }),
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && Array.isArray(data.registeredUsers)) {
            syncUsersLocally(data.registeredUsers);
          }
        } catch {
          // Ignore network failure on delete confirmation
        }
        setConfirmDialog(null);
      },
    });
  };

  // --- STAFF MANAGEMENT HANDLERS ---
  const selectedStaffEntry =
    registeredUsers.find((entry) => entry?.user && Number(entry.user.id) === Number(selectedStaffUserId)) || null;

  useEffect(() => {
    if (!selectedStaffUserId && registeredUsers.length > 0) {
      const preferred =
        registeredUsers.find((e) => {
          const r = getUserStaffRole(e?.user);
          return r === 'super_admin' || r === 'admin';
        }) ||
        registeredUsers.find((e) => Number(e?.user?.id) !== Number(currentUser?.id)) ||
        registeredUsers[0];
      if (preferred?.user?.id) {
        setSelectedStaffUserId(Number(preferred.user.id));
      }
    }
  }, [registeredUsers.length]);

  useEffect(() => {
    if (!selectedStaffEntry?.user) return;
    const role = getUserStaffRole(selectedStaffEntry.user);
    setDraftStaffRole(role);
    setDraftStaffPerms(resolveEffectivePermissions(selectedStaffEntry.user));
    setStaffFeedbackMsg(null);
  }, [selectedStaffUserId]);

  const applyServerStaffResult = (data: any) => {
    if (Array.isArray(data?.registeredUsers)) {
      syncUsersLocally(data.registeredUsers);
    } else if (data?.user) {
      const updated = registeredUsers.map((entry) =>
        entry?.user && Number(entry.user.id) === Number(data.user.id)
          ? { ...entry, user: data.user, updatedAt: Date.now() }
          : entry
      );
      syncUsersLocally(updated);
    }
    if (data?.user && currentUser && Number(data.user.id) === Number(currentUser.id)) {
      setCurrentUser(data.user);
      try {
        localStorage.setItem('current_user', JSON.stringify(data.user));
      } catch (_) {}
    }
  };

  const callStaffManageApi = async (payload: Record<string, any>, successMsg: string) => {
    if (isSavingStaff) return;
    setIsSavingStaff(true);
    setStaffFeedbackMsg(null);
    try {
      const res = await fetch('/api/staff/manage', {
        method: 'POST',
        headers: getOwnerHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || data?.error) {
        const errText = data?.error || 'تعذر تنفيذ التعديل الإداري';
        setStaffFeedbackMsg({ type: 'err', text: errText });
        dispatchAppToast(errText, 'error');
        return;
      }
      applyServerStaffResult(data);
      if (data?.user) {
        setDraftStaffRole(getUserStaffRole(data.user));
        setDraftStaffPerms(resolveEffectivePermissions(data.user));
      }
      setStaffFeedbackMsg({ type: 'ok', text: successMsg });
      dispatchAppToast(successMsg, 'success');
    } catch {
      setStaffFeedbackMsg({ type: 'err', text: 'حدث خطأ في الاتصال بالخادم' });
      dispatchAppToast('حدث خطأ في الاتصال بالخادم', 'error');
    } finally {
      setIsSavingStaff(false);
    }
  };

  const handleSaveStaffRoleAndPerms = () => {
    if (!selectedStaffEntry?.user) return;
    const targetUser = selectedStaffEntry.user;
    if (getUserStaffRole(targetUser) === 'owner') {
      dispatchAppToast('لا يمكن تعديل رتبة المالك العام', 'error');
      return;
    }
    callStaffManageApi(
      {
        targetUserId: targetUser.id,
        role: draftStaffRole,
        adminPermissions: draftStaffPerms,
      },
      draftStaffRole === 'user'
        ? `تم سحب الصلاحيات الإدارية وإرجاع [${targetUser.name}] إلى عضو عادي`
        : `تم حفظ رتبة (${getStaffRoleLabel(draftStaffRole)}) وصلاحيات [${targetUser.name}] بنجاح`
    );
  };

  const handleToggleStaffFrame = (frameId: string, mode: 'grant_and_equip' | 'grant' | 'revoke') => {
    if (!selectedStaffEntry?.user) return;
    const targetUser = selectedStaffEntry.user;
    const targetRole = getUserStaffRole(targetUser);
    if (targetRole === 'user') {
      dispatchAppToast('قم بتعيين هذا الحساب كـ أدمن أو سوبر أدمن أولاً لتفعيل إطارات الطاقم', 'error');
      return;
    }
    const currentOwned = Array.isArray(targetUser.ownedStaffFrameIds) ? [...targetUser.ownedStaffFrameIds] : [];
    let nextOwned = currentOwned;
    let equipFrameId: string | null | undefined = undefined;

    if (mode === 'revoke') {
      nextOwned = currentOwned.filter((id) => id !== frameId);
      if (targetUser.equippedFrameId === frameId) {
        equipFrameId = null;
      }
    } else {
      if (!currentOwned.includes(frameId)) {
        nextOwned = [...currentOwned, frameId];
      }
      if (mode === 'grant_and_equip') {
        equipFrameId = frameId;
      }
    }

    callStaffManageApi(
      {
        targetUserId: targetUser.id,
        ownedStaffFrameIds: nextOwned,
        ...(equipFrameId !== undefined ? { equipFrameId } : {}),
      },
      mode === 'revoke'
        ? 'تم سحب الإطار الإداري من العضو'
        : mode === 'grant_and_equip'
          ? `تم تفعيل الإطار وتركيبه لـ [${targetUser.name}] فوراً`
          : `تمت إضافة الإطار لحقيبة [${targetUser.name}]`
    );
  };

  const handleToggleStaffBadge = (badgeId: string, activate: boolean) => {
    if (!selectedStaffEntry?.user) return;
    const targetUser = selectedStaffEntry.user;
    const targetRole = getUserStaffRole(targetUser);
    if (targetRole === 'user') {
      dispatchAppToast('قم بتعيين هذا الحساب كـ أدمن أو سوبر أدمن أولاً لتفعيل الشارة', 'error');
      return;
    }
    const currentOwned = Array.isArray(targetUser.ownedStaffBadgeIds) ? [...targetUser.ownedStaffBadgeIds] : [];
    let nextOwned = currentOwned;
    let nextActiveBadgeId: string | null = targetUser.staffBadgeId || null;

    if (activate) {
      if (!currentOwned.includes(badgeId)) nextOwned = [...currentOwned, badgeId];
      nextActiveBadgeId = badgeId;
    } else {
      nextOwned = currentOwned.filter((id) => id !== badgeId);
      if (nextActiveBadgeId === badgeId) {
        nextActiveBadgeId = nextOwned[0] || null;
      }
    }

    callStaffManageApi(
      {
        targetUserId: targetUser.id,
        ownedStaffBadgeIds: nextOwned,
        staffBadgeId: nextActiveBadgeId,
      },
      activate
        ? `تم تفعيل شارة الإدارة وعرضها لحساب [${targetUser.name}]`
        : `تم إلغاء الشارة من حساب [${targetUser.name}]`
    );
  };

  // --- BAN HANDLERS ---
  const handleAddAccountBan = async (idOrEmail: string) => {
    if (!idOrEmail.trim()) return;
    const cleanValue = idOrEmail.trim().toLowerCase();

    if (
      cleanValue === String(currentUser.id) ||
      cleanValue === currentUser.email?.toLowerCase() ||
      cleanValue === '52464' ||
      cleanValue === 'owner@arabvoice.com'
    ) {
      dispatchAppToast('لا يمكنك حظر المالك الرئيسي أو حسابك الشخصي!', 'error');
      return;
    }

    const targetEntry = registeredUsers.find(
      (e) => e?.user && (String(e.user.id).toLowerCase() === cleanValue || e.email?.toLowerCase() === cleanValue)
    );
    if (targetEntry?.user && !canCallerActOnTarget(currentUser, targetEntry.user)) {
      dispatchAppToast('لا تملك صلاحية حظر مشرف أعلى أو مساوٍ لك في الرتبة!', 'error');
      return;
    }

    if (!bannedUsersList.includes(cleanValue)) {
      const newList = [...bannedUsersList, cleanValue];
      try {
        const res = await fetch('/api/banned-users', {
          method: 'POST',
          headers: getOwnerHeaders(),
          body: JSON.stringify({ bannedUsers: newList }),
        });
        const data = await res.json();
        if (!res.ok || data?.error) {
          dispatchAppToast(data?.error || 'تعذر تنفيذ الحظر من الخادم', 'error');
          return;
        }
        const finalList = Array.isArray(data?.bannedUsers) ? data.bannedUsers : newList;
        setBannedUsersList(finalList);
        localStorage.setItem('banned_users', JSON.stringify(finalList));
      } catch (err) {
        console.error('Failed to sync banned users to Cloud:', err);
        dispatchAppToast('تعذر الاتصال بالخادم لتنفيذ الحظر', 'error');
        return;
      }
    }
    setBanInputIdOrEmail('');
  };

  const handleRemoveAccountBan = async (val: string) => {
    const newList = bannedUsersList.filter((u) => u !== val);
    try {
      const res = await fetch('/api/banned-users', {
        method: 'POST',
        headers: getOwnerHeaders(),
        body: JSON.stringify({ bannedUsers: newList }),
      });
      const data = await res.json();
      if (!res.ok || data?.error) {
        dispatchAppToast(data?.error || 'تعذر إلغاء الحظر من الخادم', 'error');
        return;
      }
      const finalList = Array.isArray(data?.bannedUsers) ? data.bannedUsers : newList;
      setBannedUsersList(finalList);
      localStorage.setItem('banned_users', JSON.stringify(finalList));
    } catch (err) {
      console.error('Failed to sync banned users to Cloud:', err);
    }
  };

  const handleBanUserFromRow = (targetUser: User) => {
    const userKey = String(targetUser.id).toLowerCase();
    if (bannedUsersList.includes(userKey)) {
      handleRemoveAccountBan(userKey);
    } else {
      handleAddAccountBan(userKey);
    }
  };

  const handleAddDeviceBan = async (deviceId: string) => {
    if (!deviceId.trim()) return;
    const cleanDevice = deviceId.trim();

    if ((currentUser.deviceId && cleanDevice === currentUser.deviceId) || cleanDevice === 'owner-device-id') {
      dispatchAppToast('عذراً، لا يمكن وضع باندفون على جهاز المالك!', 'error');
      return;
    }

    const targetEntry = registeredUsers.find((e) => e?.user?.deviceId === cleanDevice);
    if (targetEntry?.user && !canCallerActOnTarget(currentUser, targetEntry.user)) {
      dispatchAppToast('لا تملك صلاحية وضع باندفون على مشرف أعلى أو مساوٍ لك!', 'error');
      return;
    }

    if (!bannedDevicesList.includes(cleanDevice)) {
      const newList = [...bannedDevicesList, cleanDevice];
      try {
        const res = await fetch('/api/banned-devices', {
          method: 'POST',
          headers: getOwnerHeaders(),
          body: JSON.stringify({ bannedDevices: newList }),
        });
        const data = await res.json();
        if (!res.ok || data?.error) {
          dispatchAppToast(data?.error || 'تعذر تنفيذ باندفون من الخادم', 'error');
          return;
        }
        const finalList = Array.isArray(data?.bannedDevices) ? data.bannedDevices : newList;
        setBannedDevicesList(finalList);
        localStorage.setItem('banned_devices', JSON.stringify(finalList));
      } catch (err) {
        console.error('Failed to sync banned devices:', err);
        dispatchAppToast('تعذر الاتصال بالخادم لتنفيذ باندفون', 'error');
        return;
      }
    }
    setBanInputDevice('');
  };

  const handleRemoveDeviceBan = async (deviceId: string) => {
    const newList = bannedDevicesList.filter((d) => d !== deviceId);
    try {
      const res = await fetch('/api/banned-devices', {
        method: 'POST',
        headers: getOwnerHeaders(),
        body: JSON.stringify({ bannedDevices: newList }),
      });
      const data = await res.json();
      if (!res.ok || data?.error) {
        dispatchAppToast(data?.error || 'تعذر إلغاء باندفون من الخادم', 'error');
        return;
      }
      const finalList = Array.isArray(data?.bannedDevices) ? data.bannedDevices : newList;
      setBannedDevicesList(finalList);
      localStorage.setItem('banned_devices', JSON.stringify(finalList));
    } catch (err) {
      console.error('Failed to sync banned devices:', err);
    }
  };

  const handlePhoneBanFromRow = (targetUser: User) => {
    if (!targetUser.deviceId) {
      dispatchAppToast(`لم يتم التقاط بصمة جهاز للعضو [${targetUser.name}] بعد!`, 'error');
      return;
    }
    if (bannedDevicesList.includes(targetUser.deviceId)) {
      handleRemoveDeviceBan(targetUser.deviceId);
    } else {
      handleAddDeviceBan(targetUser.deviceId);
    }
  };

  // --- ROOMS HANDLERS ---
  const handleToggleRoomLock = (roomId: number) => {
    const isLocked = lockedRoomIds.includes(roomId);
    const updatedLockIds = isLocked ? lockedRoomIds.filter((id) => id !== roomId) : [...lockedRoomIds, roomId];
    setLockedRoomIds(updatedLockIds);
    localStorage.setItem('locked_room_ids', JSON.stringify(updatedLockIds));
    fetch('/api/locked-room-ids', {
      method: 'POST',
      headers: getOwnerHeaders(),
      body: JSON.stringify({ lockedRoomIds: updatedLockIds }),
    }).catch((err) => console.error('Failed to sync locked room ids:', err));
  };

  const handleDeleteRoom = (roomId: number) => {
    const targetRoom = rooms.find((r) => r.id === roomId);
    const roomName = targetRoom ? targetRoom.name : 'هذه الغرفة';
    setConfirmDialog({
      message: `هل أنت متأكد من رغبتك في حذف غرفة [${roomName}] نهائياً؟ لا يمكن التراجع عن هذا الإجراء.`,
      onConfirm: async () => {
        const updatedRooms = rooms.filter((r) => r.id !== roomId);
        setRooms(updatedRooms);
        localStorage.setItem('app_rooms', JSON.stringify(updatedRooms));
        if (lockedRoomIds.includes(roomId)) {
          const updatedLocked = lockedRoomIds.filter((id) => id !== roomId);
          setLockedRoomIds(updatedLocked);
          localStorage.setItem('locked_room_ids', JSON.stringify(updatedLocked));
        }
        try {
          await fetch('/api/rooms/sync', {
            method: 'POST',
            headers: getOwnerHeaders(),
            body: JSON.stringify({ rooms: updatedRooms }),
          });
        } catch (err) {
          console.error('Failed to sync deleted room:', err);
        }
        setConfirmDialog(null);
      },
    });
  };

  const handleStartEditRoom = (room: Room) => {
    setEditingRoomId(room.id);
    setEditRoomName(room.name);
    setEditRoomDesc(room.description);
    setEditRoomLockReason(room.lockReason || '');
  };

  const handleSaveRoomEdit = async (id: number) => {
    const updated = rooms.map((r) => {
      if (r.id === id) {
        return {
          ...r,
          name: editRoomName,
          description: editRoomDesc,
          lockReason: editRoomLockReason,
          updatedAt: Date.now(),
        };
      }
      return r;
    });
    setRooms(updated);
    localStorage.setItem('app_rooms', JSON.stringify(updated));
    setEditingRoomId(null);
    try {
      await fetch('/api/rooms/sync', {
        method: 'POST',
        headers: getOwnerHeaders(),
        body: JSON.stringify({ rooms: updated }),
      });
    } catch (err) {
      console.error('Failed to sync room edit:', err);
    }
  };

  // --- BROADCAST HANDLERS ---
  const handleTriggerBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastInput.trim()) return;
    sendBroadcast(broadcastInput.trim());
    setBroadcastInput('');
    setBroadcastSuccess(true);
    setTimeout(() => setBroadcastSuccess(false), 3000);
  };

  const handleClearBroadcast = () => {
    sendBroadcast('');
    setBroadcastRemoveSuccess(true);
    setTimeout(() => setBroadcastRemoveSuccess(false), 3500);
  };

  // --- BANNERS HANDLERS ---
  const processImageFile = (file: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      dispatchAppToast('يجب اختيار ملف صورة صالح', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = async (e) => {
      if (e.target?.result) {
        const compressed = await compressImage(e.target.result as string, 900, 450, 0.82);
        setNewBannerImage(compressed);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    else if (e.type === 'dragleave') setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processImageFile(e.dataTransfer.files[0]);
    }
  };

  const handleAddBanner = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBannerImage) return;

    const newBanner: Banner = {
      id: 'banner_' + Date.now(),
      image: newBannerImage,
      title: newBannerTitle.trim() || undefined,
    };

    const updated = [newBanner, ...banners];
    setBanners(updated);
    setNewBannerTitle('');
    setNewBannerImage('');
    fetch('/api/banners', {
      method: 'POST',
      headers: getOwnerHeaders(),
      body: JSON.stringify({ banners: updated }),
    }).catch((err) => console.error('Failed to sync banners to server:', err));
  };

  const handleDeleteBanner = (id: string) => {
    const updated = banners.filter((b) => b.id !== id);
    setBanners(updated);
    fetch('/api/banners', {
      method: 'POST',
      headers: getOwnerHeaders(),
      body: JSON.stringify({ banners: updated }),
    }).catch((err) => console.error('Failed to sync banners to server:', err));
  };

  // --- CUSTOM BUTTONS HANDLERS ---
  const processButtonImageFile = (file: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      dispatchAppToast('يرجى اختيار ملف صورة صالح (PNG / JPG / WEBP)', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = async (ev) => {
      if (ev.target?.result) {
        const compressed = await compressImage(ev.target.result as string, 320, 320, 0.84);
        setNewButtonImage(compressed);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleStartEditButton = (item: any) => {
    setEditingButtonId(item.id);
    setNewButtonName(item.name || '');
    setNewButtonUrl(item.actionUrl || '');
    setNewButtonImage(item.image || '');
    setButtonSaveMsg(null);
    buttonsFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleCancelEditButton = () => {
    setEditingButtonId(null);
    setNewButtonName('');
    setNewButtonUrl('');
    setNewButtonImage('');
  };

  const handleCreateCustomButton = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newButtonName.trim()) return;

    const rawActionUrl = newButtonUrl.trim();
    let validatedActionUrl: string | undefined;
    if (rawActionUrl) {
      try {
        const parsed = new URL(rawActionUrl);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          dispatchAppToast('يرجى إدخال رابط يبدأ بـ https:// أو http://', 'error');
          return;
        }
        validatedActionUrl = parsed.toString();
      } catch {
        dispatchAppToast('الرابط المدخل غير صالح', 'error');
        return;
      }
    }

    const wasEditing = Boolean(editingButtonId);
    const cleanedImage = newButtonImage.trim();

    let updatedButtons: any[];
    if (editingButtonId) {
      updatedButtons = customButtons.map((b) => {
        if (b.id === editingButtonId) {
          return {
            ...b,
            name: newButtonName.trim(),
            actionUrl: validatedActionUrl,
            image: cleanedImage || b.image,
          };
        }
        return b;
      });
      setEditingButtonId(null);
    } else {
      const newBtn = {
        id: 'btn_' + Date.now(),
        name: newButtonName.trim(),
        actionUrl: validatedActionUrl,
        image: cleanedImage || fruitGridCover,
      };
      updatedButtons = [newBtn, ...customButtons];
    }

    setCustomButtons(updatedButtons);
    try {
      localStorage.setItem('app_custom_room_buttons', JSON.stringify(updatedButtons));
    } catch (_) {}
    setNewButtonName('');
    setNewButtonUrl('');
    setNewButtonImage('');

    try {
      await fetch('/api/buttons', {
        method: 'POST',
        headers: getOwnerHeaders(),
        body: JSON.stringify({ buttons: updatedButtons }),
      });
      setButtonSaveMsg(wasEditing ? 'تم حفظ الصورة والتعديلات بنجاح' : 'تمت إضافة اللعبة / الزر بنجاح');
      setTimeout(() => setButtonSaveMsg(null), 3500);
    } catch (err) {
      console.error('Failed to sync buttons to server:', err);
      setButtonSaveMsg('تم الحفظ محلياً وتعذّر المزامنة اللحظية');
      setTimeout(() => setButtonSaveMsg(null), 3500);
    }
  };

  const handleDeleteCustomButton = async (id: string) => {
    const updated = customButtons.filter((b) => b.id !== id);
    if (editingButtonId === id) {
      handleCancelEditButton();
    }
    setCustomButtons(updated);
    try {
      localStorage.setItem('app_custom_room_buttons', JSON.stringify(updated));
    } catch (_) {}
    try {
      await fetch('/api/buttons', {
        method: 'POST',
        headers: getOwnerHeaders(),
        body: JSON.stringify({ buttons: updated }),
      });
    } catch (err) {
      console.error('Failed to sync buttons to server:', err);
    }
  };

  // --- EMOJIS HANDLERS ---
  const handleCreateCustomEmoji = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmojiName.trim() || !newEmojiSvg.trim()) {
      dispatchAppToast('يرجى تحديد اسم وكود الـ SVG الخاص بالايموجي!', 'error');
      return;
    }

    let updatedEmojis: any[];
    if (editingEmojiId) {
      updatedEmojis = customEmojis.map((em) => {
        if (em.id === editingEmojiId) {
          return {
            ...em,
            name: newEmojiName.trim(),
            svg: newEmojiSvg.trim(),
          };
        }
        return em;
      });
      setEditingEmojiId(null);
    } else {
      const newEmoji = {
        id: 'emoji_' + Date.now(),
        name: newEmojiName.trim(),
        svg: newEmojiSvg.trim(),
        duration: 3500,
      };
      updatedEmojis = [newEmoji, ...customEmojis];
    }

    setCustomEmojis(updatedEmojis);
    setNewEmojiName('');
    setNewEmojiSvg('');

    fetch('/api/emojis', {
      method: 'POST',
      headers: getOwnerHeaders(),
      body: JSON.stringify({ emojis: updatedEmojis }),
    }).catch((err) => console.error('Failed to sync emojis to server:', err));
  };

  const handleDeleteCustomEmoji = (id: string) => {
    const updated = customEmojis.filter((em) => em.id !== id);
    setCustomEmojis(updated);
    fetch('/api/emojis', {
      method: 'POST',
      headers: getOwnerHeaders(),
      body: JSON.stringify({ emojis: updated }),
    }).catch((err) => console.error('Failed to sync emojis to server:', err));
  };

  const handleEmojiSvgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type !== 'image/svg+xml' && !file.name.endsWith('.svg')) {
        dispatchAppToast('يجب تحميل ملف بصيغة SVG فقط!', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        if (text) {
          setNewEmojiSvg(text);
          if (!newEmojiName.trim()) {
            const cleanName = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
            setNewEmojiName(cleanName);
          }
        }
      };
      reader.readAsText(file);
    }
  };

  const filteredUsers = registeredUsers.filter((entry) => {
    if (!entry || !entry.user) return false;
    const query = userSearchText.trim().toLowerCase();
    if (!query) return true;
    const name = entry.user.name || '';
    const userIdStr = String(entry.user.id || '');
    const emailStr = entry.email || '';
    return name.toLowerCase().includes(query) || userIdStr.includes(query) || emailStr.toLowerCase().includes(query);
  });

  const filteredRooms = rooms.filter((room) => {
    const query = roomSearchText.trim().toLowerCase();
    if (!query) return true;
    return (
      room.name.toLowerCase().includes(query) ||
      String(room.id).includes(query) ||
      (room.description && room.description.toLowerCase().includes(query))
    );
  });

  const ActiveSectionIcon = activeNavMeta?.icon || LayoutDashboard;

  return (
    <div
      className="fixed inset-0 z-[999] bg-[#F1F5F9] text-[#0F172A] flex flex-col font-sans overflow-hidden"
      dir={dir}
    >
      {/* 1. CLEAN FULL-PAGE TOP HEADER BAR */}
      <header
        style={{ paddingTop: 'calc(0.55rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
        className="px-4 sm:px-6 pb-3 flex items-center justify-between gap-3 shrink-0 bg-white border-b border-[#E2E8F0] z-20"
      >
        {/* Right Zone (RTL): 3-Bar Hamburger Menu Button + Current Page Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            aria-label="فتح قائمة لوحة الأونر"
            className="w-11 h-11 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white flex items-center justify-center shrink-0 transition-transform active:scale-95 cursor-pointer shadow-xs"
            title="القائمة الجانبية"
          >
            <Menu size={22} strokeWidth={2.4} />
          </button>

          <div className="min-w-0 flex flex-col text-start">
            <div className="flex items-center gap-2 min-w-0">
              <ActiveSectionIcon size={16} className="text-[#4F46E5] shrink-0" />
              <h1 className="text-[15px] sm:text-base font-extrabold text-[#0F172A] truncate">
                {activeNavMeta?.label || 'لوحة الأونر'}
              </h1>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#64748B] truncate">
              <span>{isCallerOwner ? 'لوحة المالك العام' : getStaffRoleLabel(callerRole)}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{activeNavMeta?.description}</span>
            </div>
          </div>
        </div>

        {/* Left Zone (RTL): Refresh & Close */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleRefreshBalances(true)}
            disabled={isRefreshingUsers}
            className="h-10 px-3.5 rounded-xl bg-[#F8FAFC] hover:bg-[#EEF2FF] border border-[#CBD5E1] text-[#0F172A] font-bold text-xs flex items-center gap-1.5 transition-colors active:scale-95 cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
            title="تحديث الأرصدة والنتائج"
          >
            <RefreshCw size={14} className={`text-[#4F46E5] ${isRefreshingUsers ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{isRefreshingUsers ? 'جاري التحديث...' : 'تحديث'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-[#F8FAFC] hover:bg-red-50 border border-[#CBD5E1] hover:border-red-200 text-[#334155] hover:text-red-600 flex items-center justify-center transition-colors active:scale-95 cursor-pointer shrink-0"
            title="إغلاق والعودة للتطبيق"
          >
            <X size={19} strokeWidth={2.4} />
          </button>
        </div>
      </header>

      {/* 2. HALF-SCREEN SIDE DRAWER MENU (يفتح عند الضغط على الثلاث شحطات) */}
      <AnimatePresence>
        {isDrawerOpen && (
          <div className="fixed inset-0 z-[1010] flex" dir={dir}>
            {/* Dimmed Backdrop on remaining space */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setIsDrawerOpen(false)}
              className="fixed inset-0 bg-[#0F172A]/68"
            />

            {/* Half-Screen Dark Slate Sidebar Drawer */}
            <motion.aside
              initial={{ x: dir === 'rtl' ? '100%' : '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: dir === 'rtl' ? '100%' : '-100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              style={{ paddingTop: 'calc(0.55rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
              className="relative z-10 w-[68vw] max-w-[330px] h-full bg-[#0F172A] text-[#F8FAFC] border-e border-[#1E293B] shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Drawer Header */}
              <div className="px-4 pb-3.5 pt-1 border-b border-[#1E293B] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#4F46E5] text-white flex items-center justify-center shrink-0">
                    {isCallerOwner ? <Crown size={18} /> : <Shield size={18} />}
                  </div>
                  <div className="min-w-0 text-start">
                    <div className="text-sm font-extrabold text-white truncate">
                      {isCallerOwner ? 'لوحة الأونر' : 'لوحة الإدارة'}
                    </div>
                    <div className="text-[11px] font-medium text-[#94A3B8] truncate">
                      <span data-no-translate="true">{currentUser?.name}</span> · {getStaffRoleLabel(callerRole)}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  className="w-9 h-9 rounded-lg bg-[#1E293B] hover:bg-[#334155] text-[#CBD5E1] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                  aria-label="إغلاق القائمة"
                >
                  <X size={17} />
                </button>
              </div>

              {/* Drawer Organized Navigation Groups */}
              <nav className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-5">
                {drawerGroups.map((groupName) => {
                  const groupItems = visibleNavItems.filter((item) => item.group === groupName);
                  if (groupItems.length === 0) return null;

                  return (
                    <div key={groupName} className="space-y-1">
                      <div className="px-2.5 pb-1 text-[11px] font-bold text-[#94A3B8] tracking-wide">
                        {groupName}
                      </div>
                      {groupItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeSection === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelectSection(item.id)}
                            className={`w-full min-h-[44px] px-3 py-2.5 rounded-xl flex items-center justify-between gap-2.5 text-start transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-[#4F46E5] text-white font-bold shadow-xs'
                                : 'text-[#CBD5E1] hover:bg-[#1E293B] hover:text-white font-semibold'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Icon
                                size={17}
                                className={`shrink-0 ${isActive ? 'text-white' : 'text-[#94A3B8]'}`}
                              />
                              <span className="text-[13px] truncate">{item.label}</span>
                            </div>

                            {item.count !== undefined && (
                              <span
                                className={`text-[11px] font-bold tabular-nums px-2 py-0.5 rounded-md shrink-0 ${
                                  isActive ? 'bg-white/20 text-white' : 'bg-[#1E293B] text-[#CBD5E1]'
                                }`}
                              >
                                {item.count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </nav>

              {/* Drawer Footer */}
              <div className="p-3 border-t border-[#1E293B] shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setIsDrawerOpen(false);
                    onClose();
                  }}
                  className="w-full min-h-[44px] px-3 py-2.5 rounded-xl bg-[#1E293B] hover:bg-[#DC2626] text-[#E2E8F0] hover:text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <X size={15} />
                  <span>خروج من لوحة الأونر</span>
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* 3. FULL-PAGE CLEAN WORKSPACE CONTENT */}
      <main
        ref={mainScrollRef}
        onScroll={handleMainScroll}
        className="flex-1 min-h-0 overflow-y-auto owner-scroll px-4 sm:px-6 py-5 pb-24"
      >
        <div className="max-w-5xl mx-auto space-y-5">
          {/* Sync feedback bar when refreshed */}
          {refreshStatusMsg && (
            <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] px-4 py-2.5 text-xs font-bold flex items-center justify-between gap-2">
              <span>{refreshStatusMsg}</span>
              {lastRefreshAt && (
                <span className="font-mono tabular-nums text-[11px]">
                  {new Date(lastRefreshAt).toLocaleTimeString('en-US', { hour12: false })}
                </span>
              )}
            </div>
          )}

          {isCallerOwner && !cloudAdminLinked && (
            <div className="rounded-2xl bg-[#EEF2FF] border border-[#C7D2FE] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-[#1E1B4B] leading-relaxed">
                <span className="font-extrabold">تفعيل الحفظ السحابي الدائم: </span>
                <span>اربط حساب Google الخاص بك الآن ليتم حفظ البنرات والغرف والإعدادات في قاعدة البيانات وعدم ضياعها عند تحديث التطبيق.</span>
              </div>
              <button
                type="button"
                disabled={isLinkingCloud}
                onClick={handleLinkCloudAccount}
                className="shrink-0 px-4 py-2 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-60"
              >
                {isLinkingCloud ? 'جاري الربط...' : 'ربط حساب Google للمزامنة'}
              </button>
            </div>
          )}

          {isCallerOwner && cloudAdminLinked && (
            <div className="rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-2.5 flex items-center justify-between gap-3">
              <div className="text-xs text-[#065F46] leading-relaxed">
                <span className="font-extrabold">الحفظ السحابي مربوط ونشط: </span>
                <span className="font-mono">{auth.currentUser?.email || 'Google'}</span>
                <span className="opacity-80"> — يبقى مربوطاً حتى عند تسجيل الخروج من التطبيق.</span>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await signOutFirebaseGoogle();
                  setCloudAdminLinked(false);
                  dispatchAppToast('تم فصل الحفظ السحابي يدوياً', 'info');
                }}
                className="shrink-0 px-3 py-1.5 rounded-xl bg-white hover:bg-[#FEF2F2] text-[#065F46] hover:text-[#DC2626] border border-[#A7F3D0] hover:border-[#FECACA] text-[11px] font-bold transition-colors cursor-pointer"
              >
                فصل
              </button>
            </div>
          )}

          {/* ================= SECTION: OVERVIEW ================= */}
          {activeSection === 'overview' && (
            <div className="space-y-6">
              {/* 4 Crisp Summary Metrics */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white rounded-2xl p-4 border border-[#E2E8F0] flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[#64748B]">الأعضاء المسجلون</div>
                    <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-1">
                      {registeredUsers.length.toLocaleString()}
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                    <Users size={20} />
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-4 border border-[#E2E8F0] flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[#64748B]">الغرف الصوتية</div>
                    <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-1">
                      {rooms.length.toLocaleString()}
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center shrink-0">
                    <Lock size={20} />
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-4 border border-[#E2E8F0] flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[#64748B]">الحسابات المحظورة</div>
                    <div className="text-2xl font-extrabold text-[#DC2626] tabular-nums mt-1">
                      {bannedUsersList.length.toLocaleString()}
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0">
                    <Ban size={20} />
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-4 border border-[#E2E8F0] flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[#64748B]">أجهزة الباندفون</div>
                    <div className="text-2xl font-extrabold text-[#D97706] tabular-nums mt-1">
                      {bannedDevicesList.length.toLocaleString()}
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-[#FFFBEB] text-[#D97706] flex items-center justify-center shrink-0">
                    <Smartphone size={20} />
                  </div>
                </div>
              </div>

              {/* Quick Section Directory */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-extrabold text-[#0F172A]">جميع أقسام لوحة التحكم</h2>
                  <button
                    type="button"
                    onClick={() => setIsDrawerOpen(true)}
                    className="text-xs font-bold text-[#4F46E5] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Menu size={14} />
                    <span>فتح القائمة الجانبية</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {visibleNavItems
                    .filter((item) => item.id !== 'overview')
                    .map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectSection(item.id)}
                          className="bg-white hover:bg-[#F8FAFC] rounded-2xl p-4 border border-[#E2E8F0] hover:border-[#4F46E5]/50 flex items-center justify-between gap-3 text-start transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-xl bg-[#F1F5F9] group-hover:bg-[#EEF2FF] text-[#334155] group-hover:text-[#4F46E5] flex items-center justify-center shrink-0 transition-colors">
                              <Icon size={20} />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-extrabold text-[#0F172A] truncate">{item.label}</div>
                              <div className="text-xs text-[#64748B] truncate mt-0.5">{item.description}</div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {item.count !== undefined && (
                              <span className="text-xs font-bold tabular-nums text-[#4F46E5]">
                                {item.count}
                              </span>
                            )}
                            <ChevronLeft size={16} className="text-[#94A3B8] group-hover:text-[#4F46E5] rtl-flip" />
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>
          )}

          {/* ================= SECTION: STAFF, PERMISSIONS, FRAMES & BADGES ================= */}
          {activeSection === 'staff' &&
            canViewStaff &&
            (() => {
              const staffCandidates = registeredUsers.filter((entry) => {
                if (!entry?.user) return false;
                const r = getUserStaffRole(entry.user);
                if (staffFilterMode === 'staff' && r !== 'admin' && r !== 'super_admin' && r !== 'owner') return false;
                if (staffFilterMode === 'super_admin' && r !== 'super_admin') return false;
                if (staffFilterMode === 'admin' && r !== 'admin') return false;
                const q = staffSearchText.trim().toLowerCase();
                if (!q) return true;
                return (
                  (entry.user.name || '').toLowerCase().includes(q) ||
                  String(entry.user.id).includes(q) ||
                  (entry.email || '').toLowerCase().includes(q)
                );
              });

              const targetUser = selectedStaffEntry?.user || null;
              const targetRole = targetUser ? getUserStaffRole(targetUser) : 'user';
              const isTargetOwner = targetRole === 'owner';
              const canEditSelectedTarget = targetUser
                ? isCallerOwner
                  ? !isTargetOwner
                  : canCallerActOnTarget(currentUser, targetUser)
                : false;

              return (
                <div className="space-y-4">
                  {/* Member Picker Panel */}
                  <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] space-y-3.5">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div>
                        <h2 className="text-sm font-extrabold text-[#0F172A]">اختيار الحساب الإداري</h2>
                        <p className="text-xs text-[#64748B] mt-0.5">
                          ابحث عن أي عضو لتعديل رتبته أو إطاراته أو شاراته
                        </p>
                      </div>
                      <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-xl">
                        {[
                          { id: 'all', label: 'الكل' },
                          { id: 'staff', label: 'الطاقم' },
                          { id: 'super_admin', label: 'سوبر أدمن' },
                          { id: 'admin', label: 'أدمن' },
                        ].map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setStaffFilterMode(f.id as any)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                              staffFilterMode === f.id
                                ? 'bg-white text-[#0F172A] shadow-xs'
                                : 'text-[#64748B] hover:text-[#0F172A]'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="bg-[#F8FAFC] rounded-xl px-3.5 py-2.5 border border-[#CBD5E1] flex items-center gap-2 focus-within:border-[#4F46E5]">
                      <Search size={16} className="text-[#64748B] shrink-0" />
                      <input
                        type="text"
                        value={staffSearchText}
                        onChange={(e) => setStaffSearchText(e.target.value)}
                        placeholder="ابحث بالاسم أو الآيدي..."
                        className="bg-transparent text-xs font-semibold text-[#0F172A] placeholder:text-[#94A3B8] outline-none flex-1 text-start"
                      />
                      {staffSearchText && (
                        <button
                          type="button"
                          onClick={() => setStaffSearchText('')}
                          className="text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                        >
                          <X size={15} />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2 overflow-x-auto pb-1 owner-scroll">
                      {staffCandidates.slice(0, 30).map((entry) => {
                        const u = entry.user;
                        const r = getUserStaffRole(u);
                        const isSelected = Number(selectedStaffUserId) === Number(u.id);
                        return (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => setSelectedStaffUserId(Number(u.id))}
                            className={`shrink-0 flex items-center gap-2.5 px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#0F172A] text-white border-[#0F172A]'
                                : 'bg-[#F8FAFC] hover:bg-[#EEF2FF] text-[#0F172A] border-[#E2E8F0]'
                            }`}
                          >
                            <AvatarWithFrame
                              src={u.avatar || ''}
                              name={u.name}
                              frameId={u.equippedFrameId}
                              size={32}
                              animated={false}
                            />
                            <div className="flex flex-col items-start text-start min-w-0">
                              <span data-no-translate="true" className="text-xs font-bold truncate max-w-[100px]">{u.name}</span>
                              <span
                                className={`text-[11px] font-mono tabular-nums ${
                                  isSelected ? 'text-[#CBD5E1]' : 'text-[#64748B]'
                                }`}
                              >
                                {u.id} {r !== 'user' ? `· ${getStaffRoleLabel(r)}` : ''}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                      {staffCandidates.length === 0 && (
                        <div className="text-xs font-semibold text-[#64748B] py-3 px-2">
                          لا توجد حسابات مطابقة للبحث
                        </div>
                      )}
                    </div>
                  </div>

                  {targetUser && (
                    <>
                      {/* Selected Account Header + Sub-tabs */}
                      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3.5 min-w-0">
                            <AvatarWithFrame
                              src={targetUser.avatar || ''}
                              name={targetUser.name}
                              frameId={targetUser.equippedFrameId}
                              size={52}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 data-no-translate="true" className="font-extrabold text-sm text-[#0F172A] truncate">{targetUser.name}</h3>
                                <StaffRoleBadge user={targetUser} size="sm" showRoleFallback />
                              </div>
                              <div className="flex items-center gap-2 mt-1 text-xs text-[#64748B] flex-wrap">
                                <IdBadgeChip id={targetUser.id} size="xs" />
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{selectedStaffEntry?.email}</span>
                              </div>
                            </div>
                          </div>

                          {!isTargetOwner && canEditSelectedTarget && targetRole !== 'user' && (
                            <button
                              type="button"
                              disabled={isSavingStaff}
                              onClick={() =>
                                callStaffManageApi(
                                  { targetUserId: targetUser.id, role: 'user' },
                                  `تم سحب جميع صلاحيات وإطارات وشارات الطاقم من [${targetUser.name}]`
                                )
                              }
                              className="px-3.5 py-2 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] text-xs font-bold cursor-pointer shrink-0 whitespace-nowrap"
                            >
                              إرجاع إلى عضو عادي
                            </button>
                          )}
                        </div>

                        {/* Segmented Switcher to keep each Staff tool clean and uncluttered */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#F1F5F9] rounded-xl">
                          {[
                            { id: 'permissions', label: 'الرتبة والصلاحيات' },
                            { id: 'frames', label: `الإطارات (${ADMIN_STAFF_FRAMES.length})` },
                            { id: 'badges', label: `الشارات (${ADMIN_STAFF_BADGES.length})` },
                            { id: 'special_ids', label: 'الآيدي المميز' },
                          ].map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => setStaffSubTab(st.id as any)}
                              className={`py-2 px-3 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                                staffSubTab === st.id
                                  ? 'bg-[#0F172A] text-white shadow-xs'
                                  : 'text-[#475569] hover:text-[#0F172A]'
                              }`}
                            >
                              {st.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {staffFeedbackMsg && (
                        <div
                          className={`rounded-xl p-3 text-xs font-bold text-center border ${
                            staffFeedbackMsg.type === 'ok'
                              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                              : 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]'
                          }`}
                        >
                          {staffFeedbackMsg.text}
                        </div>
                      )}

                      {staffSubTab === 'permissions' && (
                        <>
                          {isTargetOwner ? (
                            <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-4 text-center text-xs font-bold text-[#92400E]">
                              هذا الحساب هو المالك الرئيسي للموقع ويمتلك كافة الصلاحيات بشكل دائم. يمكنك تجربة الإطارات والشارات من التبويبات المجاورة.
                            </div>
                          ) : !canEditSelectedTarget ? (
                            <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-2xl p-4 text-center text-xs font-bold text-[#DC2626]">
                              لا يمكنك تعديل صلاحيات حساب أعلى منك أو مساوٍ لك في الرتبة.
                            </div>
                          ) : (
                            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] space-y-4">
                              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3 flex-wrap gap-2">
                                <h4 className="font-extrabold text-sm text-[#0F172A] flex items-center gap-2">
                                  <Sliders size={16} className="text-[#4F46E5]" />
                                  <span>تعيين الرتبة والصلاحيات</span>
                                </h4>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setDraftStaffPerms({ ...DEFAULT_ADMIN_PERMISSIONS })}
                                    className="px-3 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-bold text-[#334155] hover:border-[#4F46E5] cursor-pointer"
                                  >
                                    افتراضي الأدمن
                                  </button>
                                  {isCallerOwner && (
                                    <button
                                      type="button"
                                      onClick={() => setDraftStaffPerms({ ...DEFAULT_SUPER_ADMIN_PERMISSIONS })}
                                      className="px-3 py-1.5 rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] text-xs font-bold text-[#4338CA] cursor-pointer"
                                    >
                                      افتراضي السوبر أدمن
                                    </button>
                                  )}
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                {[
                                  { role: 'user' as StaffRole, label: 'عضو عادي', desc: 'بدون صلاحيات إدارية', disabled: false },
                                  { role: 'admin' as StaffRole, label: 'أدمن', desc: 'إشراف وإدارة حسب تفعيلك', disabled: false },
                                  {
                                    role: 'super_admin' as StaffRole,
                                    label: 'سوبر أدمن',
                                    desc: 'صلاحيات عليا شاملة',
                                    disabled: !isCallerOwner,
                                  },
                                ].map((opt) => {
                                  const selected = draftStaffRole === opt.role;
                                  return (
                                    <button
                                      key={opt.role}
                                      type="button"
                                      disabled={opt.disabled}
                                      onClick={() => {
                                        setDraftStaffRole(opt.role);
                                        if (opt.role === 'admin' && draftStaffRole === 'user') {
                                          setDraftStaffPerms({ ...DEFAULT_ADMIN_PERMISSIONS });
                                        } else if (opt.role === 'super_admin') {
                                          setDraftStaffPerms({ ...DEFAULT_SUPER_ADMIN_PERMISSIONS });
                                        }
                                      }}
                                      className={`p-3.5 rounded-xl border text-start transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                                        selected
                                          ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                                          : 'bg-[#F8FAFC] hover:bg-[#EEF2FF] text-[#0F172A] border-[#E2E8F0]'
                                      }`}
                                    >
                                      <div className="text-xs font-extrabold">{opt.label}</div>
                                      <div
                                        className={`text-[11px] font-medium mt-0.5 ${
                                          selected ? 'text-white/85' : 'text-[#64748B]'
                                        }`}
                                      >
                                        {opt.disabled ? 'حصري للأونر' : opt.desc}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>

                              {draftStaffRole !== 'user' && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  {PERMISSION_DEFINITIONS.map((perm) => {
                                    const isOwnerExclusivePerm =
                                      perm.key === 'canManageAdmins' || perm.key === 'canRechargeCoins';
                                    const lockedForCaller = Boolean(isOwnerExclusivePerm && !isCallerOwner);
                                    const enabled = Boolean(draftStaffPerms[perm.key]) && !lockedForCaller;
                                    return (
                                      <button
                                        key={perm.key}
                                        type="button"
                                        disabled={lockedForCaller}
                                        onClick={() =>
                                          setDraftStaffPerms((prev) => ({
                                            ...prev,
                                            [perm.key]: !prev[perm.key],
                                          }))
                                        }
                                        className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 text-start transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                                          enabled
                                            ? 'bg-[#EEF2FF] border-[#4F46E5]'
                                            : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#94A3B8]'
                                        }`}
                                      >
                                        <div className="min-w-0 flex-1">
                                          <div className="flex items-center gap-2 flex-wrap">
                                            <span className="text-xs font-extrabold text-[#0F172A]">{perm.label}</span>
                                            {isOwnerExclusivePerm && (
                                              <span className="text-[10px] font-bold text-[#B45309]">· صلاحية عليا</span>
                                            )}
                                          </div>
                                          <p className="text-[11px] text-[#64748B] mt-0.5 leading-snug">
                                            {perm.description}
                                          </p>
                                        </div>
                                        <div
                                          className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                                            enabled
                                              ? 'bg-[#4F46E5] border-[#4F46E5] text-white'
                                              : 'bg-white border-[#CBD5E1] text-transparent'
                                          }`}
                                        >
                                          <Check size={14} strokeWidth={3} />
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}

                              <button
                                type="button"
                                disabled={isSavingStaff}
                                onClick={handleSaveStaffRoleAndPerms}
                                className="w-full py-3 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white font-bold text-xs cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
                              >
                                <Check size={16} />
                                <span>{isSavingStaff ? 'جاري الحفظ...' : 'حفظ الرتبة والصلاحيات'}</span>
                              </button>
                            </div>
                          )}
                        </>
                      )}

                      {staffSubTab === 'frames' && (
                        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] space-y-4">
                          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3 flex-wrap gap-2">
                            <div>
                              <h4 className="font-extrabold text-sm text-[#0F172A]">
                                إطارات الأدمن والسوبر أدمن ({ADMIN_STAFF_FRAMES.length})
                              </h4>
                              <p className="text-xs text-[#64748B] mt-0.5">
                                إطارات الطاقم الحصرية الجاهزة للتفعيل والتركيب
                              </p>
                            </div>
                            {targetRole === 'user' && (
                              <span className="text-xs font-bold text-[#B45309]">
                                عيّن الحساب أدمن أو سوبر أدمن أولاً
                              </span>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {ADMIN_STAFF_FRAMES.map((frame) => {
                              const isOwned =
                                Array.isArray(targetUser.ownedStaffFrameIds) &&
                                targetUser.ownedStaffFrameIds.includes(frame.id);
                              const isEquipped = targetUser.equippedFrameId === frame.id;
                              const actionsDisabled =
                                isSavingStaff || targetRole === 'user' || (!isCallerOwner && !canEditSelectedTarget);

                              return (
                                <div
                                  key={frame.id}
                                  className={`rounded-xl p-3.5 border flex flex-col gap-3 ${
                                    isEquipped
                                      ? 'bg-[#EEF2FF] border-[#4F46E5]'
                                      : 'bg-[#F8FAFC] border-[#E2E8F0]'
                                  }`}
                                >
                                  <div className="flex items-center gap-3">
                                    <div className="w-[74px] h-[74px] rounded-xl bg-[#0F172A] flex items-center justify-center shrink-0 overflow-visible">
                                      <AvatarWithFrame
                                        src={targetUser.avatar || ''}
                                        name={targetUser.name}
                                        frameId={frame.id}
                                        size={40}
                                      />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <div className="text-xs font-extrabold text-[#0F172A]">{frame.name}</div>
                                      <div className="text-[11px] font-semibold text-[#4F46E5] mt-0.5">
                                        {frame.tagLabel}
                                      </div>
                                      <p className="text-[11px] text-[#64748B] mt-0.5 line-clamp-2">{frame.subtitle}</p>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 mt-auto">
                                    <button
                                      type="button"
                                      disabled={actionsDisabled || isEquipped}
                                      onClick={() => handleToggleStaffFrame(frame.id, 'grant_and_equip')}
                                      className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                                        isEquipped
                                          ? 'bg-[#059669] text-white'
                                          : 'bg-[#0F172A] hover:bg-[#1E293B] text-white'
                                      }`}
                                    >
                                      {isEquipped ? 'مركّب حالياً' : 'تفعيل وتركيب'}
                                    </button>
                                    {!isOwned ? (
                                      <button
                                        type="button"
                                        disabled={actionsDisabled}
                                        onClick={() => handleToggleStaffFrame(frame.id, 'grant')}
                                        className="py-2 px-3 rounded-lg bg-white border border-[#CBD5E1] text-[#0F172A] text-xs font-bold cursor-pointer disabled:opacity-45"
                                      >
                                        منح
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={actionsDisabled}
                                        onClick={() => handleToggleStaffFrame(frame.id, 'revoke')}
                                        className="py-2 px-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-xs font-bold cursor-pointer disabled:opacity-45"
                                      >
                                        إلغاء
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {staffSubTab === 'badges' && (
                        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] space-y-4">
                          <div className="border-b border-[#E2E8F0] pb-3">
                            <h4 className="font-extrabold text-sm text-[#0F172A]">
                              شارات الأدمن والسوبر أدمن ({ADMIN_STAFF_BADGES.length})
                            </h4>
                            <p className="text-xs text-[#64748B] mt-0.5">
                              تظهر الشارة المفعّلة بجانب اسم المشرف في الغرف والملف الشخصي
                            </p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {ADMIN_STAFF_BADGES.map((badge) => {
                              const isActiveBadge = targetUser.staffBadgeId === badge.id;
                              const actionsDisabled =
                                isSavingStaff || targetRole === 'user' || (!isCallerOwner && !canEditSelectedTarget);

                              return (
                                <div
                                  key={badge.id}
                                  className={`rounded-xl p-3.5 border flex flex-col gap-3 ${
                                    isActiveBadge
                                      ? 'bg-[#EEF2FF] border-[#4F46E5]'
                                      : 'bg-[#F8FAFC] border-[#E2E8F0]'
                                  }`}
                                >
                                  <div className="rounded-lg bg-[#0F172A] px-3 py-2 flex items-center justify-between gap-2 min-h-[46px]">
                                    <StaffRoleBadge badgeId={badge.id} size="md" />
                                    <span className="text-[11px] font-semibold text-[#CBD5E1] shrink-0">
                                      {badge.staffRoleTarget === 'super_admin' ? 'سوبر أدمن' : 'أدمن'}
                                    </span>
                                  </div>

                                  <div>
                                    <div className="text-xs font-extrabold text-[#0F172A]">{badge.name}</div>
                                    <p className="text-[11px] text-[#64748B] mt-0.5">{badge.subtitle}</p>
                                  </div>

                                  <div className="mt-auto">
                                    {isActiveBadge ? (
                                      <button
                                        type="button"
                                        disabled={actionsDisabled}
                                        onClick={() => handleToggleStaffBadge(badge.id, false)}
                                        className="w-full py-2 px-3 rounded-lg bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] text-xs font-bold cursor-pointer disabled:opacity-45"
                                      >
                                        إلغاء الشارة من الحساب
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={actionsDisabled}
                                        onClick={() => handleToggleStaffBadge(badge.id, true)}
                                        className="w-full py-2 px-3 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-bold cursor-pointer disabled:opacity-45"
                                      >
                                        تفعيل الشارة للشخص
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {staffSubTab === 'special_ids' && (
                        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] space-y-4">
                          <div className="border-b border-[#E2E8F0] pb-3">
                            <h4 className="font-extrabold text-sm text-[#0F172A]">
                              مستويات شارات الآيدي المميز التلقائية
                            </h4>
                            <p className="text-xs text-[#64748B] mt-0.5">
                              الآيدي المميز يُعرض تلقائياً بشارة متدرجة حسب قوة الرقم عند تعديله من صفحة الأعضاء
                            </p>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                            {[
                              { sampleId: 849201, label: 'آيدي عادي', desc: 'أرقام عشوائية' },
                              { sampleId: 10555, label: 'المستوى 1 · سداسي وردي', desc: 'ثلاثي متطابق' },
                              { sampleId: 121212, label: 'المستوى 2 · فضي مجنّح', desc: 'إيقاع متكرر' },
                              { sampleId: 77777, label: 'المستوى 3 · بلوري جليدي', desc: 'خماسي موحّد' },
                              { sampleId: 9999, label: 'المستوى 4 · بنفسجي ملكي', desc: 'رباعي ملكي' },
                              { sampleId: 777, label: 'المستوى 5 · كريستال ذهبي', desc: 'ثلاثي أسطوري' },
                            ].map((tierEx) => (
                              <div
                                key={tierEx.sampleId}
                                className="rounded-xl bg-[#0F172A] p-3 flex flex-col items-center justify-center gap-1.5 text-center"
                              >
                                <IdBadgeChip id={tierEx.sampleId} size="sm" variant="dark" />
                                <div className="text-[11px] font-bold text-white">{tierEx.label}</div>
                                <div className="text-[10px] text-[#94A3B8]">{tierEx.desc}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })()}

          {/* ================= SECTION: USERS ================= */}
          {activeSection === 'users' && canViewUsers && (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="flex-1 bg-white rounded-xl px-3.5 py-2.5 border border-[#CBD5E1] flex items-center gap-2.5 focus-within:border-[#4F46E5]">
                  <Search size={17} className="text-[#64748B] shrink-0" />
                  <input
                    type="text"
                    value={userSearchText}
                    onChange={(e) => setUserSearchText(e.target.value)}
                    placeholder="ابحث عن عضو بالاسم، الآيدي، أو البريد..."
                    className="bg-transparent text-[#0F172A] placeholder:text-[#94A3B8] text-xs font-semibold outline-none flex-1 text-start"
                  />
                  {userSearchText && (
                    <button
                      type="button"
                      onClick={() => setUserSearchText('')}
                      className="text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleRefreshBalances(true)}
                  disabled={isRefreshingUsers}
                  className="bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#0F172A] font-bold px-3.5 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60 whitespace-nowrap"
                >
                  <RefreshCw size={14} className={`text-[#4F46E5] ${isRefreshingUsers ? 'animate-spin' : ''}`} />
                  <span>تحديث الأرصدة</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {filteredUsers.map((entry) => {
                  const isBanned = bannedUsersList.includes(String(entry.user.id));
                  const isPhoneBanned = Boolean(
                    entry.user.deviceId && bannedDevicesList.includes(entry.user.deviceId)
                  );
                  const isSelf = String(entry.user.id) === String(currentUser.id);
                  const targetRole = getUserStaffRole(entry.user);
                  const canActOnRow = !isSelf && canCallerActOnTarget(currentUser, entry.user);

                  return (
                    <div
                      key={entry.user.id}
                      className="bg-white rounded-2xl p-4 border border-[#E2E8F0] space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-3 min-w-0">
                          <AvatarWithFrame
                            src={entry.user.avatar || ''}
                            name={entry.user.name}
                            frameId={entry.user.equippedFrameId}
                            size={44}
                            animated={false}
                            avatarClassName="border border-[#CBD5E1]"
                          />

                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 data-no-translate="true" className="font-extrabold text-sm text-[#0F172A] truncate">{entry.user.name}</h4>
                              <StaffRoleBadge user={entry.user} size="xs" showRoleFallback />
                              {isBanned && (
                                <span className="text-[11px] font-bold text-[#DC2626]">· حساب محظور</span>
                              )}
                              {isPhoneBanned && (
                                <span className="text-[11px] font-bold text-[#D97706]">· باندفون</span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 text-xs text-[#64748B] mt-1 flex-wrap">
                              <IdBadgeChip
                                id={entry.user.id}
                                size="xs"
                                copyable
                                copied={copiedPillId === entry.user.id}
                                onCopy={() => handleCopyUserId(entry.user.id)}
                              />
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums font-semibold">LV.{entry.user.level || 1}</span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-bold text-[#0F172A] tabular-nums">
                                <CoinEmblem3D className="w-3.5 h-3.5 shrink-0" />
                                <span>{getEntryRealCoins(entry).toLocaleString()}</span>
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{entry.email}</span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setShowPasswordMap((p) => ({ ...p, [entry.user.id]: !p[entry.user.id] }))}
                          className="px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-semibold text-[#475569] flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Eye size={13} />
                          <span>{showPasswordMap[entry.user.id] ? '•••••••• (مشفّر)' : 'حماية الحساب'}</span>
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#F1F5F9] flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap">
                          {canEditUsersPerm && (isCallerOwner || isSelf || canActOnRow) && (
                            <button
                              type="button"
                              onClick={() => handleStartEditUser(entry)}
                              className="bg-[#EEF2FF] hover:bg-[#E0E7FF] text-[#4338CA] font-bold px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
                            >
                              <Edit size={13} />
                              <span>تعديل الآيدي والهوية</span>
                            </button>
                          )}

                          {canViewStaff && targetRole !== 'owner' && (isCallerOwner || canActOnRow) && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedStaffUserId(Number(entry.user.id));
                                handleSelectSection('staff');
                              }}
                              className="bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[#0F172A] font-bold px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
                            >
                              <Shield size={13} />
                              <span>رتبة / شارة</span>
                            </button>
                          )}

                          {canBanUsersPerm && (
                            <button
                              type="button"
                              onClick={() => handleBanUserFromRow(entry.user)}
                              disabled={!canActOnRow}
                              className={`font-bold px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${
                                isBanned
                                  ? 'bg-[#ECFDF5] text-[#059669] hover:bg-[#D1FAE5]'
                                  : 'bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2]'
                              }`}
                            >
                              <Ban size={13} />
                              <span>{isBanned ? 'إلغاء حظر الحساب' : 'حظر الحساب'}</span>
                            </button>
                          )}

                          {canBanDevicesPerm && (
                            <button
                              type="button"
                              onClick={() => handlePhoneBanFromRow(entry.user)}
                              disabled={!canActOnRow}
                              className={`font-bold px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${
                                isPhoneBanned
                                  ? 'bg-[#FEF3C7] text-[#92400E]'
                                  : 'bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7]'
                              }`}
                            >
                              <Smartphone size={13} />
                              <span>{isPhoneBanned ? 'إلغاء باندفون' : 'باندفون'}</span>
                            </button>
                          )}
                        </div>

                        {isCallerOwner && !isSelf && (
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(entry.user.id)}
                            className="p-2 rounded-lg bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] cursor-pointer"
                            title="حذف الحساب نهائياً"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {filteredUsers.length === 0 && (
                  <div className="bg-white rounded-2xl p-10 border border-[#E2E8F0] text-center text-[#64748B] text-xs font-bold">
                    لم يتم العثور على أعضاء يطابقون بحثك
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= SECTION: RECHARGE ================= */}
          {activeSection === 'recharge' && canViewRecharge && (
            <div className="max-w-2xl mx-auto bg-white rounded-2xl p-5 sm:p-6 border border-[#E2E8F0] space-y-4">
              <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                  <CoinEmblem3D className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="font-extrabold text-sm text-[#0F172A]">شحن رصيد الكوينز الموحد</h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    إضافة كوينز فورية للألعاب والهدايا الصوتية عبر آيدي العضو
                  </p>
                </div>
              </div>

              {rechargeSuccessMsg && (
                <div className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-3 text-[#065F46] text-xs font-bold flex items-center gap-2">
                  <Check size={16} className="shrink-0" />
                  <span>{rechargeSuccessMsg}</span>
                </div>
              )}

              {rechargeErrorMsg && (
                <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3 text-[#DC2626] text-xs font-bold flex items-center gap-2">
                  <AlertTriangle size={16} className="shrink-0" />
                  <span>{rechargeErrorMsg}</span>
                </div>
              )}

              <form onSubmit={handleRechargeSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#0F172A] block">آيدي العضو (User ID)</label>
                  <input
                    type="text"
                    required
                    value={rechargeUserId}
                    onChange={(e) => setRechargeUserId(e.target.value)}
                    placeholder="مثال: 52464"
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#4F46E5] rounded-xl px-3.5 py-2.5 text-xs font-bold text-start outline-none text-[#0F172A]"
                  />

                  {registeredUsers.length > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 owner-scroll pt-1">
                      {registeredUsers.slice(0, 12).map((entry) => (
                        <button
                          key={entry.user.id}
                          type="button"
                          onClick={() => setRechargeUserId(String(entry.user.id))}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border shrink-0 flex items-center gap-1.5 cursor-pointer transition-colors ${
                            String(rechargeUserId) === String(entry.user.id)
                              ? 'bg-[#0F172A] text-white border-[#0F172A]'
                              : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#334155] hover:border-[#4F46E5]'
                          }`}
                        >
                          <span data-no-translate="true" className="truncate max-w-[85px]">{entry.user.name}</span>
                          <span className="font-mono text-[11px] opacity-75 tabular-nums">#{entry.user.id}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                    <span>قيمة الشحن المطلوبة</span>
                    <CoinEmblem3D className="w-4 h-4 shrink-0" />
                  </label>
                  <input
                    type="number"
                    required
                    value={rechargeAmount}
                    onChange={(e) => setRechargeAmount(e.target.value)}
                    placeholder="أدخل عدد الكوينز..."
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#4F46E5] rounded-xl px-3.5 py-2.5 text-xs font-bold text-start outline-none text-[#0F172A] tabular-nums"
                  />

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    {[5000, 25000, 100000, 500000, 1000000, 5000000, 10000000, 50000000].map((qty) => (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => setRechargeAmount(String(qty))}
                        className="py-2 rounded-lg border border-[#E2E8F0] hover:border-[#4F46E5] bg-[#F8FAFC] hover:bg-[#EEF2FF] text-[#4338CA] text-xs font-bold tabular-nums cursor-pointer"
                      >
                        +{qty.toLocaleString()}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isRecharging}
                  className="w-full bg-[#4F46E5] hover:bg-[#4338CA] text-white font-bold py-3 rounded-xl text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <CoinEmblem3D className={`w-4 h-4 shrink-0 ${isRecharging ? 'animate-spin' : ''}`} />
                  <span>{isRecharging ? 'جاري شحن الكوينز...' : 'تأكيد شحن الكوينز للآيدي'}</span>
                </button>
              </form>
            </div>
          )}

          {/* ================= SECTION: FINANCIAL LEDGER (OWNER / RECHARGE STAFF) ================= */}
          {activeSection === 'ledger' && (isCallerOwner || canViewRecharge) && (() => {
            const formatLedgerReason = (reason: string): string => {
              if (!reason) return 'عملية';
              if (reason === 'initial_seed') return 'رصيد افتتاحي';
              if (reason === 'owner_recharge') return 'شحن المالك';
              if (reason === 'staff_recharge') return 'شحن إداري';
              if (reason === 'owner_balance_set') return 'تعديل رصيد من المالك';
              if (reason === 'agency_recharge') return 'شحن من وكالة';
              if (reason === 'gift_send') return 'إرسال هدية';
              if (reason === 'lucky_gift_send') return 'إرسال هدية حظ';
              if (reason === 'lucky_gift_win') return 'فوز هدية حظ';
              if (reason === 'gift_receive_diamonds') return 'استلام ألماس هدية';
              if (reason === 'diamond_exchange_spend') return 'تحويل ألماس إلى كوينز';
              if (reason === 'diamond_exchange_credit') return 'إضافة كوينز من الألماس';
              if (reason.startsWith('store_purchase:')) return 'شراء من المتجر';
              if (reason.startsWith('store_gift:')) return 'إهداء من المتجر';
              if (reason.startsWith('vip_purchase:')) return 'تفعيل عضوية مميزة';
              if (reason === 'weekly_checkin_reward') return 'مكافأة الدخول الأسبوعي';
              if (reason === 'room_trophy_weekly_claim') return 'مكافأة كأس الغرفة';
              if (reason === 'room_lucky_bag_send') return 'إرسال صندوق حظ بالغرفة';
              if (reason === 'room_lucky_bag_claim') return 'فتح صندوق حظ بالغرفة';
              if (reason === 'private_lucky_bag_send') return 'إرسال صندوق حظ خاص';
              if (reason === 'private_lucky_bag_claim') return 'فتح صندوق حظ خاص';
              if (reason === 'family_mission_reward') return 'مكافأة مهمة عائلة';
              if (reason === 'family_milestone_reward') return 'مكافأة إنجاز عائلة';
              if (reason === 'family_treasury_claim') return 'سحب خزينة العائلة';
              if (reason === 'referral_claimer_bonus') return 'مكافأة دعوة للمدعو';
              if (reason === 'referral_referrer_bonus') return 'مكافأة دعوة للداعي';
              if (reason === 'user_spend') return 'صرف رصيد';
              if (reason.startsWith('game_bet:')) return 'خصم جولة لعبة';
              if (reason.startsWith('game_win:')) return 'ربح جولة لعبة';
              return reason;
            };
            const ledgerPageSize = 80;
            const hasPrev = ledgerOffset > 0;
            const hasNext = ledgerOffset + ledgerEntries.length < ledgerTotal;

            return (
              <div className="space-y-4">
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                      <History size={20} />
                    </div>
                    <div>
                      <h2 className="font-extrabold text-sm text-[#0F172A]">السجل المالي الموحد</h2>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        سجل دائم لكل حركة زيادة أو خصم في الكوينز والألماس، لا يمكن تعديله أو حذفه
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => fetchOwnerLedger({ offset: 0 })}
                    disabled={ledgerLoading}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw size={14} className={ledgerLoading ? 'animate-spin' : ''} />
                    <span>{ledgerLoading ? 'جاري التحديث...' : 'تحديث السجل'}</span>
                  </button>
                </div>

                {/* Summary Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                  <div className="bg-white rounded-2xl p-3.5 border border-[#E2E8F0]">
                    <p className="text-[11px] font-bold text-[#64748B]">إجمالي المحافظ</p>
                    <p className="text-lg font-extrabold text-[#0F172A] mt-1 tabular-nums">
                      {(ledgerSummary?.totalWallets ?? 0).toLocaleString('en-US')}
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl p-3.5 border border-[#E2E8F0]">
                    <p className="text-[11px] font-bold text-[#64748B]">الكوينز المتداولة</p>
                    <p className="text-lg font-extrabold text-[#D97706] mt-1 tabular-nums">
                      {(ledgerSummary?.totalCoinsInCirculation ?? 0).toLocaleString('en-US')}
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl p-3.5 border border-[#E2E8F0]">
                    <p className="text-[11px] font-bold text-[#64748B]">الألماس المتداول</p>
                    <p className="text-lg font-extrabold text-[#2563EB] mt-1 tabular-nums">
                      {(ledgerSummary?.totalDiamondsInCirculation ?? 0).toLocaleString('en-US')}
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl p-3.5 border border-[#E2E8F0]">
                    <p className="text-[11px] font-bold text-[#64748B]">إجمالي المضاف</p>
                    <p className="text-lg font-extrabold text-[#059669] mt-1 tabular-nums">
                      +{(ledgerSummary?.totalCoinsAdded ?? 0).toLocaleString('en-US')}
                    </p>
                  </div>
                  <div className="bg-white rounded-2xl p-3.5 border border-[#E2E8F0] col-span-2 lg:col-span-1">
                    <p className="text-[11px] font-bold text-[#64748B]">إجمالي المصروف</p>
                    <p className="text-lg font-extrabold text-[#DC2626] mt-1 tabular-nums">
                      -{(ledgerSummary?.totalCoinsSpent ?? 0).toLocaleString('en-US')}
                    </p>
                  </div>
                </div>

                {/* Filters */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    fetchOwnerLedger({ offset: 0 });
                  }}
                  className="bg-white rounded-2xl p-4 border border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
                >
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#475569] block">تصفية برقم العضو</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={ledgerUserFilter}
                      onChange={(e) => setLedgerUserFilter(e.target.value)}
                      placeholder="مثال: 52464"
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#4F46E5]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#475569] block">نوع الحركة</label>
                    <select
                      value={ledgerReasonFilter}
                      onChange={(e) => {
                        setLedgerReasonFilter(e.target.value);
                        fetchOwnerLedger({ reason: e.target.value, offset: 0 });
                      }}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#4F46E5]"
                    >
                      <option value="">كل الحركات</option>
                      <option value="owner_">شحن وتعديلات المالك</option>
                      <option value="staff_recharge">شحن إداري</option>
                      <option value="agency_recharge">شحن الوكالات</option>
                      <option value="gift_send">إرسال هدايا</option>
                      <option value="lucky_gift">هدايا الحظ</option>
                      <option value="gift_receive_diamonds">استلام ألماس</option>
                      <option value="diamond_exchange">تحويل الألماس</option>
                      <option value="store_">مشتريات المتجر</option>
                      <option value="vip_purchase">العضويات المميزة</option>
                      <option value="game_">الألعاب</option>
                      <option value="room_lucky_bag">صناديق حظ الغرف</option>
                      <option value="private_lucky_bag">صناديق حظ خاص</option>
                      <option value="family_">العائلات</option>
                      <option value="referral_">الدعوات</option>
                      <option value="weekly_checkin_reward">الدخول الأسبوعي</option>
                      <option value="room_trophy_weekly_claim">كأس الغرفة</option>
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-bold py-2 px-4 rounded-xl transition-colors cursor-pointer"
                    >
                      تطبيق
                    </button>
                    {(ledgerUserFilter || ledgerReasonFilter) && (
                      <button
                        type="button"
                        onClick={() => {
                          setLedgerUserFilter('');
                          setLedgerReasonFilter('');
                          fetchOwnerLedger({ userId: '', reason: '', offset: 0 });
                        }}
                        className="bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#334155] text-xs font-bold py-2 px-3 rounded-xl transition-colors cursor-pointer"
                      >
                        مسح
                      </button>
                    )}
                  </div>
                </form>

                {ledgerError && (
                  <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3 text-[#DC2626] text-xs font-bold flex items-center gap-2">
                    <AlertTriangle size={16} className="shrink-0" />
                    <span>{ledgerError}</span>
                  </div>
                )}

                {/* Immutable Ledger Table */}
                <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between text-xs">
                    <span className="font-bold text-[#0F172A]">
                      إجمالي النتائج: <span className="tabular-nums">{ledgerTotal.toLocaleString('en-US')}</span>
                    </span>
                    <span className="text-[#64748B] font-semibold">
                      {ledgerSummary?.totalEntries
                        ? `إجمالي السجل الكلي: ${ledgerSummary.totalEntries.toLocaleString('en-US')}`
                        : ''}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs min-w-[680px]">
                      <thead className="bg-[#F8FAFC] text-[#475569] border-b border-[#E2E8F0]">
                        <tr>
                          <th className="py-2.5 px-3 font-bold">#</th>
                          <th className="py-2.5 px-3 font-bold">الوقت</th>
                          <th className="py-2.5 px-3 font-bold">رقم العضو</th>
                          <th className="py-2.5 px-3 font-bold">السبب</th>
                          <th className="py-2.5 px-3 font-bold">العملة</th>
                          <th className="py-2.5 px-3 font-bold">التغيير</th>
                          <th className="py-2.5 px-3 font-bold">الرصيد بعد</th>
                          <th className="py-2.5 px-3 font-bold">بواسطة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {ledgerEntries.map((entry) => {
                          const isPositive = entry.delta > 0;
                          const isCoins = entry.currency === 'coins';
                          return (
                            <tr key={entry.id} className="hover:bg-[#F8FAFC] transition-colors">
                              <td className="py-2.5 px-3 text-[#64748B] tabular-nums">{entry.id}</td>
                              <td className="py-2.5 px-3 text-[#334155] whitespace-nowrap">
                                {new Date(entry.createdAt).toLocaleString('ar-EG', {
                                  month: '2-digit',
                                  day: '2-digit',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </td>
                              <td className="py-2.5 px-3 font-bold text-[#0F172A] tabular-nums">{entry.userId}</td>
                              <td className="py-2.5 px-3 font-semibold text-[#334155]">
                                {formatLedgerReason(entry.reason)}
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    isCoins ? 'bg-[#FEF3C7] text-[#92400E]' : 'bg-[#DBEAFE] text-[#1E40AF]'
                                  }`}
                                >
                                  {isCoins ? 'كوينز' : 'ألماس'}
                                </span>
                              </td>
                              <td
                                className={`py-2.5 px-3 font-extrabold tabular-nums ${
                                  isPositive ? 'text-[#059669]' : 'text-[#DC2626]'
                                }`}
                              >
                                {isPositive ? '+' : ''}
                                {entry.delta.toLocaleString('en-US')}
                              </td>
                              <td className="py-2.5 px-3 font-bold text-[#0F172A] tabular-nums">
                                {entry.balanceAfter.toLocaleString('en-US')}
                              </td>
                              <td className="py-2.5 px-3 text-[#64748B] tabular-nums">
                                {entry.actorUserId ?? 'النظام'}
                              </td>
                            </tr>
                          );
                        })}
                        {!ledgerLoading && ledgerEntries.length === 0 && (
                          <tr>
                            <td colSpan={8} className="py-10 text-center text-[#64748B] font-bold">
                              لا توجد حركات مالية مطابقة حالياً
                            </td>
                          </tr>
                        )}
                        {ledgerLoading && ledgerEntries.length === 0 && (
                          <tr>
                            <td colSpan={8} className="py-10 text-center text-[#64748B] font-bold">
                              جاري تحميل السجل المالي...
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  {(hasPrev || hasNext) && (
                    <div className="px-4 py-3 border-t border-[#E2E8F0] flex items-center justify-between text-xs">
                      <button
                        type="button"
                        disabled={!hasPrev || ledgerLoading}
                        onClick={() => fetchOwnerLedger({ offset: Math.max(0, ledgerOffset - ledgerPageSize) })}
                        className="px-3 py-1.5 rounded-lg bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#0F172A] font-bold disabled:opacity-40 cursor-pointer"
                      >
                        السابق
                      </button>
                      <span className="text-[#64748B] font-semibold tabular-nums">
                        {ledgerOffset + 1} - {ledgerOffset + ledgerEntries.length} من {ledgerTotal}
                      </span>
                      <button
                        type="button"
                        disabled={!hasNext || ledgerLoading}
                        onClick={() => fetchOwnerLedger({ offset: ledgerOffset + ledgerPageSize })}
                        className="px-3 py-1.5 rounded-lg bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#0F172A] font-bold disabled:opacity-40 cursor-pointer"
                      >
                        التالي
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* ================= SECTION: RECHARGE AGENCY SYSTEM (OWNER) ================= */}
          {activeSection === 'recharge_agency' &&
            isCallerOwner &&
            (() => {
              const mergedAgencyMap = new Map<string, RegisteredUserEntry>();
              for (const entry of registeredUsers) {
                if (entry?.user?.id) mergedAgencyMap.set(String(entry.user.id), entry);
              }
              for (const entry of ownerAgencyEntries) {
                if (entry?.user?.id) {
                  const prev = mergedAgencyMap.get(String(entry.user.id));
                  mergedAgencyMap.set(String(entry.user.id), {
                    ...prev,
                    ...entry,
                    user: { ...(prev?.user || {}), ...entry.user },
                  });
                }
              }
              const allKnownEntries = Array.from(mergedAgencyMap.values());
              const activeAgents = allKnownEntries.filter((e) => Boolean(e?.user?.isRechargeAgent));
              const totalAgencyStock = activeAgents.reduce(
                (acc, e) => acc + Math.max(0, Math.floor(Number(e?.user?.rechargeAgencyBalance) || 0)),
                0
              );
              const qAgency = agencySearchText.trim().toLowerCase();
              const filteredQuickUsers = registeredUsers
                .filter((e) => {
                  if (!e?.user?.id) return false;
                  if (!qAgency) return true;
                  return (
                    (e.user.name || '').toLowerCase().includes(qAgency) ||
                    String(e.user.id).includes(qAgency)
                  );
                })
                .slice(0, 18);

              const recentLogs = activeAgents
                .flatMap((a) =>
                  (Array.isArray(a.user.rechargeAgencyLogs) ? a.user.rechargeAgencyLogs : []).map((log) => ({
                    ...log,
                    agentName: a.user.name,
                    agentId: a.user.id,
                  }))
                )
                .sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0))
                .slice(0, 20);

              return (
                <div className="space-y-5">
                  {/* Top Summary Metrics */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-white rounded-2xl p-4 border border-[#E2E8F0] flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold text-[#64748B]">وكلاء الشحن المعتمدون</div>
                        <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-1">
                          {activeAgents.length.toLocaleString('en-US')}
                        </div>
                      </div>
                      <div className="w-11 h-11 rounded-xl bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0">
                        <Store size={20} />
                      </div>
                    </div>
                    <div className="bg-white rounded-2xl p-4 border border-[#E2E8F0] flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold text-[#64748B]">إجمالي أرصدة الوكالات المتاحة</div>
                        <div className="text-2xl font-extrabold text-[#0F172A] tabular-nums mt-1 flex items-center gap-1.5">
                          <span>{totalAgencyStock.toLocaleString('en-US')}</span>
                          <CoinEmblem3D className="w-5 h-5 shrink-0" />
                        </div>
                      </div>
                      <div className="w-11 h-11 rounded-xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                        <Wallet size={20} />
                      </div>
                    </div>
                  </div>

                  {agencyStatusMsg && (
                    <div
                      className={`rounded-xl p-3 text-xs font-bold flex items-center gap-2 border ${
                        agencyStatusMsg.type === 'ok'
                          ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                          : 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]'
                      }`}
                    >
                      {agencyStatusMsg.type === 'ok' ? (
                        <Check size={16} className="shrink-0" />
                      ) : (
                        <AlertTriangle size={16} className="shrink-0" />
                      )}
                      <span>{agencyStatusMsg.text}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Panel 1: Activate / Deactivate Agency */}
                    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] space-y-4">
                      <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-3">
                        <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
                          <Store size={19} />
                        </div>
                        <div>
                          <h3 className="font-extrabold text-sm text-[#0F172A]">تفعيل أو إيقاف وكالة شحن</h3>
                          <p className="text-xs text-[#64748B] mt-0.5">
                            فعّل الوكالة لأي آيدي ليظهر في المحفظة ويشحن للأعضاء
                          </p>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-[#0F172A] block">ابحث أو اختر العضو</label>
                          <div className="bg-[#F8FAFC] rounded-xl px-3 py-2 border border-[#CBD5E1] flex items-center gap-2 focus-within:border-[#4F46E5]">
                            <Search size={15} className="text-[#64748B] shrink-0" />
                            <input
                              type="text"
                              value={agencySearchText}
                              onChange={(e) => setAgencySearchText(e.target.value)}
                              placeholder="ابحث بالاسم أو الآيدي..."
                              className="bg-transparent text-xs font-semibold text-[#0F172A] outline-none flex-1 text-start"
                            />
                          </div>
                          {filteredQuickUsers.length > 0 && (
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 owner-scroll pt-1">
                              {filteredQuickUsers.map((entry) => {
                                const isSel = String(agencyTargetUserId) === String(entry.user.id);
                                return (
                                  <button
                                    key={entry.user.id}
                                    type="button"
                                    onClick={() => {
                                      setAgencyTargetUserId(String(entry.user.id));
                                      setAgencyTargetNote(entry.user.rechargeAgencyNote || '');
                                      if (entry.user.isRechargeAgent) {
                                        setAgencyTopupUserId(String(entry.user.id));
                                      }
                                    }}
                                    className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-bold border shrink-0 flex items-center gap-1.5 cursor-pointer transition-colors ${
                                      isSel
                                        ? 'bg-[#0F172A] text-white border-[#0F172A]'
                                        : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#334155] hover:border-[#4F46E5]'
                                    }`}
                                  >
                                    <span data-no-translate="true" className="truncate max-w-[90px]">{entry.user.name}</span>
                                    <span className="font-mono text-[11px] opacity-75 tabular-nums">
                                      #{entry.user.id}
                                    </span>
                                    {entry.user.isRechargeAgent && (
                                      <span className="text-[10px] text-[#F59E0B] font-extrabold">· وكيل</span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-[#0F172A] block">آيدي العضو (User ID)</label>
                          <input
                            type="text"
                            value={agencyTargetUserId}
                            onChange={(e) => setAgencyTargetUserId(e.target.value)}
                            placeholder="مثال: 52464"
                            className="w-full bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#4F46E5] rounded-xl px-3.5 py-2.5 text-xs font-bold text-start outline-none text-[#0F172A] tabular-nums"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-[#0F172A] block">
                            وصف مختصر يظهر بالمحفظة (اختياري)
                          </label>
                          <input
                            type="text"
                            value={agencyTargetNote}
                            onChange={(e) => setAgencyTargetNote(e.target.value)}
                            placeholder="مثال: شحن فوري 24 ساعة · موثوق"
                            maxLength={80}
                            className="w-full bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#4F46E5] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-start outline-none text-[#0F172A]"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            disabled={agencySaving}
                            onClick={() => handleManageAgencyStatus(agencyTargetUserId, true, agencyTargetNote)}
                            className="min-h-[42px] bg-[#059669] hover:bg-[#047857] text-white font-bold px-3 py-2.5 rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                          >
                            <Check size={15} />
                            <span>تفعيل وكالة الشحن</span>
                          </button>
                          <button
                            type="button"
                            disabled={agencySaving}
                            onClick={() => handleManageAgencyStatus(agencyTargetUserId, false)}
                            className="min-h-[42px] bg-[#F1F5F9] hover:bg-[#FEE2E2] text-[#334155] hover:text-[#DC2626] border border-[#E2E8F0] font-bold px-3 py-2.5 rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                          >
                            <X size={15} />
                            <span>إيقاف الوكالة</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Panel 2: Top-up Agent Stock */}
                    <form
                      onSubmit={handleTopupAgencySubmit}
                      className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] space-y-4"
                    >
                      <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-3">
                        <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                          <CoinEmblem3D className="w-6 h-6" />
                        </div>
                        <div>
                          <h3 className="font-extrabold text-sm text-[#0F172A]">إنزال كوينز لوكالة الشحن</h3>
                          <p className="text-xs text-[#64748B] mt-0.5">
                            رصيد مخصص للشحن للأعضاء ومنفصل عن المحفظة الشخصية
                          </p>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-[#0F172A] block">الوكيل المستلم</label>
                          <input
                            type="text"
                            required
                            value={agencyTopupUserId}
                            onChange={(e) => setAgencyTopupUserId(e.target.value)}
                            placeholder="أدخل آيدي الوكيل أو اختر من القائمة..."
                            className="w-full bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#4F46E5] rounded-xl px-3.5 py-2.5 text-xs font-bold text-start outline-none text-[#0F172A] tabular-nums"
                          />
                          {activeAgents.length > 0 && (
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 owner-scroll pt-1">
                              {activeAgents.map((ag) => (
                                <button
                                  key={ag.user.id}
                                  type="button"
                                  onClick={() => setAgencyTopupUserId(String(ag.user.id))}
                                  className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-bold border shrink-0 flex items-center gap-1.5 cursor-pointer transition-colors ${
                                    String(agencyTopupUserId) === String(ag.user.id)
                                      ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                                      : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#334155] hover:border-[#4F46E5]'
                                  }`}
                                >
                                  <span data-no-translate="true" className="truncate max-w-[85px]">{ag.user.name}</span>
                                  <span className="font-mono text-[11px] opacity-80 tabular-nums">
                                    #{ag.user.id}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F1F5F9] rounded-xl">
                          {[
                            { id: 'add', label: 'إنزال رصيد (+)' },
                            { id: 'deduct', label: 'خصم (-)' },
                            { id: 'set', label: 'تعيين المبلغ' },
                          ].map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => setAgencyTopupMode(m.id as 'add' | 'deduct' | 'set')}
                              className={`min-h-[36px] px-2 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                                agencyTopupMode === m.id
                                  ? 'bg-white text-[#0F172A] shadow-xs'
                                  : 'text-[#64748B] hover:text-[#0F172A]'
                              }`}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                            <span>كمية الكوينز</span>
                            <CoinEmblem3D className="w-4 h-4 shrink-0" />
                          </label>
                          <input
                            type="number"
                            required
                            min={agencyTopupMode === 'set' ? 0 : 1}
                            value={agencyTopupAmount}
                            onChange={(e) => setAgencyTopupAmount(e.target.value)}
                            placeholder="أدخل مبلغ الكوينز..."
                            className="w-full bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#4F46E5] rounded-xl px-3.5 py-2.5 text-xs font-bold text-start outline-none text-[#0F172A] tabular-nums"
                          />
                          <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 pt-1">
                            {[100000, 500000, 1000000, 5000000, 10000000, 25000000, 50000000, 100000000].map(
                              (qty) => (
                                <button
                                  key={qty}
                                  type="button"
                                  onClick={() => setAgencyTopupAmount(String(qty))}
                                  className="min-h-[36px] py-1.5 px-1 rounded-lg border border-[#E2E8F0] hover:border-[#4F46E5] bg-[#F8FAFC] hover:bg-[#EEF2FF] text-[#4338CA] text-[11px] font-bold tabular-nums cursor-pointer"
                                >
                                  {qty >= 1000000 ? `${qty / 1000000}M` : `${qty / 1000}K`}
                                </button>
                              )
                            )}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-[#0F172A] block">ملاحظة (اختياري)</label>
                          <input
                            type="text"
                            value={agencyTopupNote}
                            onChange={(e) => setAgencyTopupNote(e.target.value)}
                            placeholder="مثال: دفعة شحن أسبوعية"
                            maxLength={100}
                            className="w-full bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#4F46E5] rounded-xl px-3.5 py-2.5 text-xs font-semibold text-start outline-none text-[#0F172A]"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={agencySaving}
                          className="w-full min-h-[44px] bg-[#4F46E5] hover:bg-[#4338CA] text-white font-bold py-3 rounded-xl text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                        >
                          <Send size={15} />
                          <span>{agencySaving ? 'جاري التنفيذ...' : 'تنفيذ وتحديث رصيد الوكالة'}</span>
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* Panel 3: Active Agents Directory */}
                  <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] space-y-3.5">
                    <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                      <div className="flex items-center gap-2">
                        <Store size={18} className="text-[#D97706]" />
                        <h3 className="font-extrabold text-sm text-[#0F172A]">
                          الوكلاء المعتمدون حالياً ({activeAgents.length})
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={refreshOwnerAgencyAgents}
                        className="min-h-[36px] px-3 rounded-lg bg-[#F8FAFC] hover:bg-[#EEF2FF] text-[#4F46E5] border border-[#E2E8F0] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw size={13} />
                        <span>تحديث</span>
                      </button>
                    </div>

                    {activeAgents.length === 0 ? (
                      <div className="text-center py-8 text-xs font-semibold text-[#64748B]">
                        لا يوجد وكلاء شحن مفعّلون حالياً. قم بتفعيل أي آيدي من الأعلى ليظهر هنا وفي المحفظة.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {activeAgents.map((entry) => {
                          const ag = entry.user;
                          const stock = Math.max(0, Math.floor(Number(ag.rechargeAgencyBalance) || 0));
                          return (
                            <div
                              key={ag.id}
                              className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex flex-col gap-3"
                            >
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <AvatarWithFrame
                                    src={ag.avatar || ''}
                                    name={ag.name}
                                    frameId={ag.equippedFrameId}
                                    size={42}
                                    animated={false}
                                  />
                                  <div className="min-w-0">
                                    <div data-no-translate="true" className="text-sm font-extrabold text-[#0F172A] truncate">
                                      {ag.name}
                                    </div>
                                    <div className="text-xs font-semibold text-[#64748B] tabular-nums">
                                      ID: {ag.id}
                                      {ag.rechargeAgencyNote ? ` · ${ag.rechargeAgencyNote}` : ''}
                                    </div>
                                  </div>
                                </div>
                                <div className="text-end shrink-0">
                                  <div className="text-[11px] font-semibold text-[#64748B]">رصيد الوكالة</div>
                                  <div className="text-sm font-black text-[#4F46E5] tabular-nums flex items-center justify-end gap-1">
                                    <span>{stock.toLocaleString('en-US')}</span>
                                    <CoinEmblem3D className="w-4 h-4 shrink-0" />
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAgencyTopupUserId(String(ag.id));
                                    setAgencyTopupMode('add');
                                    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                                  }}
                                  className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                                >
                                  <Plus size={14} />
                                  <span>إنزال كوينز</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={agencySaving}
                                  onClick={() => handleManageAgencyStatus(String(ag.id), false)}
                                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white hover:bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] text-xs font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                                >
                                  <X size={14} />
                                  <span>إيقاف</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Panel 4: Recent Agency Operations Log */}
                  {recentLogs.length > 0 && (
                    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] space-y-3">
                      <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-2.5">
                        <History size={17} className="text-[#4F46E5]" />
                        <h3 className="font-extrabold text-sm text-[#0F172A]">آخر حركات وكالات الشحن</h3>
                      </div>
                      <div className="divide-y divide-[#F1F5F9]">
                        {recentLogs.map((log) => (
                          <div key={log.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                            <div className="min-w-0">
                              <div className="font-bold text-[#0F172A] truncate">
                                {log.type === 'agent_transfer'
                                  ? `شحن الوكيل ${log.agentName || `#${log.agentId}`} ← العضو ${log.targetUserName || ''} (#${log.targetUserId})`
                                  : log.type === 'owner_deduct'
                                  ? `خصم من وكالة ${log.targetUserName || `#${log.targetUserId}`}`
                                  : log.type === 'owner_set'
                                  ? `تعيين رصيد وكالة ${log.targetUserName || `#${log.targetUserId}`}`
                                  : `إنزال رصيد لوكالة ${log.targetUserName || `#${log.targetUserId}`}`}
                              </div>
                              <div className="text-[11px] text-[#64748B] mt-0.5">
                                {new Date(log.timestamp).toLocaleString(lang)}
                                {log.note ? ` · ${log.note}` : ''}
                              </div>
                            </div>
                            <div className="text-end shrink-0 tabular-nums">
                              <div
                                className={`font-black ${
                                  log.type === 'owner_topup' ? 'text-[#059669]' : 'text-[#4F46E5]'
                                }`}
                              >
                                {log.type === 'owner_topup' ? '+' : ''}
                                {Number(log.amount || 0).toLocaleString('en-US')}
                              </div>
                              <div className="text-[11px] text-[#64748B]">
                                المتبقي: {Number(log.balanceAfter || 0).toLocaleString('en-US')}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

          {/* ================= SECTION: BANS & PHONE BANS ================= */}
          {activeSection === 'bans' && canViewBans && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {canBanUsersPerm && (
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] space-y-4">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                    <div className="flex items-center gap-2">
                      <Ban size={18} className="text-[#DC2626]" />
                      <h3 className="font-extrabold text-sm text-[#0F172A]">حظر الحسابات</h3>
                    </div>
                    <span className="text-xs font-bold text-[#DC2626] tabular-nums">{bannedUsersList.length}</span>
                  </div>

                  <p className="text-xs text-[#64748B]">يمنع العضو من تسجيل الدخول واستخدام الحساب نهائياً.</p>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAddAccountBan(banInputIdOrEmail);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={banInputIdOrEmail}
                      onChange={(e) => setBanInputIdOrEmail(e.target.value)}
                      placeholder="أدخل الآيدي أو البريد..."
                      className="flex-1 bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#DC2626] rounded-xl px-3 py-2 text-xs font-semibold text-start outline-none text-[#0F172A]"
                    />
                    <button
                      type="submit"
                      className="bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold px-4 py-2 rounded-xl text-xs cursor-pointer shrink-0"
                    >
                      حظر
                    </button>
                  </form>

                  <div className="space-y-2 max-h-72 overflow-y-auto owner-scroll">
                    {bannedUsersList.map((item) => (
                      <div
                        key={item}
                        className="flex justify-between items-center bg-[#F8FAFC] px-3 py-2 rounded-xl text-xs border border-[#E2E8F0]"
                      >
                        <span className="font-mono font-bold text-[#0F172A] truncate">{item}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveAccountBan(item)}
                          className="text-[#059669] bg-[#ECFDF5] hover:bg-[#D1FAE5] px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer shrink-0"
                        >
                          إلغاء حظر
                        </button>
                      </div>
                    ))}
                    {bannedUsersList.length === 0 && (
                      <div className="text-center text-[#64748B] py-6 text-xs font-semibold">
                        لا توجد حسابات محظورة حالياً
                      </div>
                    )}
                  </div>
                </div>
              )}

              {canBanDevicesPerm && (
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] space-y-4">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                    <div className="flex items-center gap-2">
                      <Smartphone size={18} className="text-[#D97706]" />
                      <h3 className="font-extrabold text-sm text-[#0F172A]">حظر الهاتف (باندفون)</h3>
                    </div>
                    <span className="text-xs font-bold text-[#D97706] tabular-nums">{bannedDevicesList.length}</span>
                  </div>

                  <p className="text-xs text-[#64748B]">يمنع الجهاز من فتح التطبيق حتى عند إنشاء حسابات جديدة.</p>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAddDeviceBan(banInputDevice);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={banInputDevice}
                      onChange={(e) => setBanInputDevice(e.target.value)}
                      placeholder="أدخل بصمة DEV-..."
                      dir="ltr"
                      className="flex-1 bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#D97706] rounded-xl px-3 py-2 text-xs font-mono font-semibold text-left outline-none text-[#0F172A]"
                    />
                    <button
                      type="submit"
                      className="bg-[#D97706] hover:bg-[#B45309] text-white font-bold px-4 py-2 rounded-xl text-xs cursor-pointer shrink-0"
                    >
                      باندفون
                    </button>
                  </form>

                  <div className="space-y-2 max-h-72 overflow-y-auto owner-scroll">
                    {bannedDevicesList.map((item) => (
                      <div
                        key={item}
                        className="flex justify-between items-center bg-[#F8FAFC] px-3 py-2 rounded-xl text-xs border border-[#E2E8F0]"
                      >
                        <span className="font-mono font-bold text-[#92400E] truncate">{item}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveDeviceBan(item)}
                          className="text-[#B45309] bg-[#FFFBEB] hover:bg-[#FEF3C7] px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer shrink-0"
                        >
                          إلغاء بصمة
                        </button>
                      </div>
                    ))}
                    {bannedDevicesList.length === 0 && (
                      <div className="text-center text-[#64748B] py-6 text-xs font-semibold">
                        لا توجد أجهزة باندفون حالياً
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= SECTION: ROOMS ================= */}
          {activeSection === 'rooms' && canViewRooms && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl px-3.5 py-2.5 border border-[#CBD5E1] flex items-center gap-2.5 focus-within:border-[#4F46E5]">
                <Search size={17} className="text-[#64748B] shrink-0" />
                <input
                  type="text"
                  value={roomSearchText}
                  onChange={(e) => setRoomSearchText(e.target.value)}
                  placeholder="ابحث عن غرفة بالاسم، الآيدي، أو الوصف..."
                  className="bg-transparent text-[#0F172A] placeholder:text-[#94A3B8] text-xs font-semibold outline-none flex-1 text-start"
                />
              </div>

              <div className="space-y-2.5">
                {filteredRooms.map((room) => {
                  const isLocked = lockedRoomIds.includes(room.id);
                  return (
                    <div
                      key={room.id}
                      className="bg-white rounded-2xl p-4 border border-[#E2E8F0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0">
                          <img
                            src={room.image}
                            className="w-13 h-13 rounded-xl border border-[#CBD5E1] object-cover"
                            alt={room.name}
                            referrerPolicy="no-referrer"
                          />
                          {isLocked && (
                            <div className="absolute inset-0 bg-[#DC2626]/75 rounded-xl flex items-center justify-center text-white">
                              <Lock size={16} strokeWidth={2.5} />
                            </div>
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 data-no-translate="true" className="font-extrabold text-sm text-[#0F172A] truncate">{room.name}</h4>
                            <span className="text-xs text-[#64748B] font-mono tabular-nums">ID: {room.id}</span>
                            {isLocked && <span className="text-xs font-bold text-[#DC2626]">· مغلقة إدارياً</span>}
                          </div>
                          <p className="text-xs text-[#64748B] line-clamp-1 mt-0.5">{room.description}</p>
                          {room.lockReason && isLocked && (
                            <div className="text-xs text-[#DC2626] font-semibold mt-1">
                              السبب: {room.lockReason}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto justify-end pt-2 sm:pt-0 border-t sm:border-none border-[#F1F5F9] flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleStartEditRoom(room)}
                          className="bg-[#EEF2FF] hover:bg-[#E0E7FF] text-[#4338CA] font-bold px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit size={13} />
                          <span>تعديل</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleRoomLock(room.id)}
                          className={`font-bold px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer ${
                            isLocked
                              ? 'bg-[#ECFDF5] text-[#059669] hover:bg-[#D1FAE5]'
                              : 'bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2]'
                          }`}
                        >
                          {isLocked ? <Unlock size={13} /> : <Lock size={13} />}
                          <span>{isLocked ? 'فتح الغرفة' : 'قفل الغرفة'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteRoom(room.id)}
                          className="p-2 rounded-lg bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] cursor-pointer"
                          title="حذف الغرفة نهائياً"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= SECTION: BROADCAST ================= */}
          {activeSection === 'broadcast' && canViewBroadcast && (
            <div className="max-w-2xl mx-auto space-y-4">
              {broadcastMessage && broadcastMessage.trim() && (
                <div className="bg-white border border-[#FCD34D] rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs font-extrabold text-[#0F172A]">
                    <div className="flex items-center gap-2">
                      <Radio size={16} className="text-[#4F46E5]" />
                      <span>التعميم النشط حالياً</span>
                    </div>
                    <span className="text-xs font-bold text-[#059669]">بث مباشر</span>
                  </div>
                  <div className="bg-[#F8FAFC] p-3 rounded-xl border border-[#E2E8F0] text-xs text-[#0F172A] font-semibold leading-relaxed">
                    {broadcastMessage}
                  </div>
                  <button
                    type="button"
                    onClick={handleClearBroadcast}
                    className="w-full bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Trash2 size={14} />
                    <span>إلغاء وحذف التعميم من جميع الشاشات</span>
                  </button>
                </div>
              )}

              {broadcastRemoveSuccess && (
                <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] rounded-xl py-2.5 px-4 text-center text-xs font-bold">
                  تم حذف التعميم وإلغاؤه من شاشات المستخدمين
                </div>
              )}

              <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E2E8F0] space-y-4">
                <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                    <Radio size={20} />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm text-[#0F172A]">إرسال تعميم إداري شامل</h3>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      يظهر شريط التعميم فوق كافة القوائم للمتصلين حالياً ثم يختفي تلقائياً
                    </p>
                  </div>
                </div>

                <form onSubmit={handleTriggerBroadcast} className="space-y-3.5">
                  <textarea
                    value={broadcastInput}
                    onChange={(e) => setBroadcastInput(e.target.value)}
                    placeholder="اكتب نص التعميم المباشر هنا..."
                    required
                    rows={4}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] focus:border-[#4F46E5] rounded-xl p-3.5 text-xs font-semibold text-start outline-none text-[#0F172A] placeholder:text-[#94A3B8] leading-relaxed resize-none"
                  />

                  <button
                    type="submit"
                    className="w-full bg-[#4F46E5] hover:bg-[#4338CA] text-white font-bold py-3 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Radio size={15} />
                    <span>إرسال التعميم المباشر الآن</span>
                  </button>

                  {broadcastSuccess && (
                    <div className="bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] rounded-xl py-2.5 px-3 text-center text-xs font-bold">
                      تم بث التعميم بنجاح للمتصلين حالياً
                    </div>
                  )}
                </form>
              </div>
            </div>
          )}

          {/* ================= SECTION: STORE VIDEO ENTRANCES ================= */}
          {activeSection === 'entrances' && canViewMedia && (
            <div className="space-y-5">
              {entranceStatusMsg && (
                <div
                  className={`rounded-xl px-4 py-3 text-xs font-bold flex items-center justify-between border ${
                    entranceStatusMsg.type === 'success'
                      ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                      : 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]'
                  }`}
                >
                  <span>{entranceStatusMsg.text}</span>
                  <button
                    type="button"
                    onClick={() => setEntranceStatusMsg(null)}
                    className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <form
                  onSubmit={handlePublishCustomEntrance}
                  className="lg:col-span-7 bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center">
                        <Film size={18} />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-sm text-[#0F172A]">
                          {editingEntranceId ? 'تعديل دخولية فيديو في المتجر' : 'إضافة دخولية فيديو جديدة للمتجر'}
                        </h4>
                        <p className="text-xs text-[#64748B]">
                          رفع الفيديو والمعاينة مع عزل الخلفية وتمويه الحواف
                        </p>
                      </div>
                    </div>
                    {editingEntranceId && (
                      <button
                        type="button"
                        onClick={resetEntranceBuilder}
                        className="text-xs font-bold text-[#DC2626] bg-[#FEF2F2] px-3 py-1.5 rounded-lg cursor-pointer"
                      >
                        إلغاء التعديل
                      </button>
                    )}
                  </div>

                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setEntranceDragActive(true);
                    }}
                    onDragLeave={() => setEntranceDragActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setEntranceDragActive(false);
                      handleSelectEntranceVideoFile(e.dataTransfer.files?.[0]);
                    }}
                    onClick={() => entranceVideoFileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-xl p-4 transition-colors cursor-pointer flex flex-col items-center justify-center gap-1.5 text-center ${
                      entranceDragActive
                        ? 'border-[#4F46E5] bg-[#EEF2FF]'
                        : 'border-[#CBD5E1] hover:border-[#4F46E5] bg-[#F8FAFC]'
                    }`}
                  >
                    <input
                      ref={entranceVideoFileInputRef}
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
                      onChange={(e) => handleSelectEntranceVideoFile(e.target.files?.[0])}
                      className="hidden"
                    />
                    <Upload size={20} className="text-[#4F46E5]" />
                    <p className="text-xs font-bold text-[#0F172A]">
                      {entranceFile
                        ? `تم اختيار الفيديو: ${entranceFile.name}`
                        : activeDraftVideoUrl
                          ? 'تم تحميل الفيديو للمعاينة — اضغط لاستبداله'
                          : 'اسحب ملف الفيديو هنا أو اضغط لاختياره من جهازك'}
                    </p>
                    <span className="text-[11px] text-[#64748B]">يدعم MP4 · WebM · MOV (حتى 44 ميجابايت)</span>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#475569] block">أو رابط فيديو مباشر (HTTPS)</label>
                    <input
                      type="text"
                      value={entranceRemoteUrl}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEntranceRemoteUrl(val);
                        if (val.trim()) {
                          setEntranceFile(null);
                          if (entranceObjectUrl && entranceObjectUrl.startsWith('blob:')) {
                            try {
                              URL.revokeObjectURL(entranceObjectUrl);
                            } catch {}
                          }
                          setEntranceObjectUrl('');
                        }
                      }}
                      placeholder="https://example.com/entrance.mp4"
                      dir="ltr"
                      className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3 py-2 text-xs font-semibold text-left outline-none text-[#0F172A] focus:border-[#4F46E5]"
                    />
                  </div>

                  <div className="rounded-xl p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
                    <button
                      type="button"
                      onClick={() =>
                        setEntranceVideoEffect((prev) => ({
                          ...prev,
                          removeBg: !prev.removeBg,
                        }))
                      }
                      className={`w-full py-2.5 px-3.5 rounded-xl font-bold text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        entranceVideoEffect.removeBg
                          ? 'bg-[#0F172A] text-white'
                          : 'bg-white border border-[#CBD5E1] text-[#0F172A]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Wand2 size={15} />
                        <span>حذف الخلفية وإظهار العنصر الرئيسي فقط</span>
                      </span>
                      <span>{entranceVideoEffect.removeBg ? 'مفعّل' : 'متوقف'}</span>
                    </button>

                    {entranceVideoEffect.removeBg && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-bold text-[#64748B] ml-1">نوع الخلفية:</span>
                        {(
                          [
                            { id: 'auto', label: 'تلقائي ذكي' },
                            { id: 'black', label: 'خلفية سوداء' },
                            { id: 'green', label: 'كروما خضراء' },
                            { id: 'white', label: 'خلفية بيضاء' },
                            { id: 'blue', label: 'كروما زرقاء' },
                          ] as const
                        ).map((mode) => {
                          const isSelected = entranceVideoEffect.bgKeyMode === mode.id;
                          return (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={() =>
                                setEntranceVideoEffect((prev) => ({
                                  ...prev,
                                  bgKeyMode: mode.id,
                                }))
                              }
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                                isSelected
                                  ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                                  : 'bg-white text-[#475569] border-[#CBD5E1]'
                              }`}
                            >
                              {mode.label}
                            </button>
                          );
                        })}
                        {entranceVideoEffect.bgKeyMode === 'auto' && activeDraftVideoUrl && (
                          <span className="text-[11px] font-bold text-[#4F46E5]">
                            · المكتشف:{' '}
                            {entranceDetectedMode === 'black'
                              ? 'داكن/أسود'
                              : entranceDetectedMode === 'green'
                                ? 'كروما خضراء'
                                : entranceDetectedMode === 'white'
                                  ? 'أبيض'
                                  : entranceDetectedMode === 'blue'
                                    ? 'أزرق'
                                    : entranceDetectedMode === 'none'
                                      ? 'شفافية أصلية'
                                      : 'عزل ذكي'}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-bold">
                          <span className="text-[#0F172A]">تمويه الحواف عن الداير</span>
                          <span className="text-[#4F46E5] tabular-nums">{entranceVideoEffect.edgeFeather}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={2}
                          value={entranceVideoEffect.edgeFeather}
                          onChange={(e) =>
                            setEntranceVideoEffect((prev) => ({
                              ...prev,
                              edgeFeather: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-[#4F46E5] cursor-pointer"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-bold">
                          <span className="text-[#0F172A]">حجم الدخولية بالروم</span>
                          <span className="text-[#4F46E5] tabular-nums">
                            {Math.round((entranceVideoEffect.scale ?? 1) * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={65}
                          max={135}
                          step={5}
                          value={Math.round((entranceVideoEffect.scale ?? 1) * 100)}
                          onChange={(e) =>
                            setEntranceVideoEffect((prev) => ({
                              ...prev,
                              scale: Number(e.target.value) / 100,
                            }))
                          }
                          className="w-full accent-[#4F46E5] cursor-pointer"
                        />
                      </div>

                      {entranceVideoEffect.removeBg && (
                        <>
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-bold">
                              <span className="text-[#0F172A]">قوة إزالة الخلفية</span>
                              <span className="text-[#4F46E5] tabular-nums">
                                {Math.round(entranceVideoEffect.keyThreshold * 100)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={5}
                              max={65}
                              step={1}
                              value={Math.round(entranceVideoEffect.keyThreshold * 100)}
                              onChange={(e) =>
                                setEntranceVideoEffect((prev) => ({
                                  ...prev,
                                  keyThreshold: Number(e.target.value) / 100,
                                }))
                              }
                              className="w-full accent-[#4F46E5] cursor-pointer"
                            />
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-bold">
                              <span className="text-[#0F172A]">نعومة أطراف العنصر</span>
                              <span className="text-[#4F46E5] tabular-nums">
                                {Math.round(entranceVideoEffect.keySmoothness * 100)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={4}
                              max={45}
                              step={1}
                              value={Math.round(entranceVideoEffect.keySmoothness * 100)}
                              onChange={(e) =>
                                setEntranceVideoEffect((prev) => ({
                                  ...prev,
                                  keySmoothness: Number(e.target.value) / 100,
                                }))
                              }
                              className="w-full accent-[#4F46E5] cursor-pointer"
                            />
                          </div>
                        </>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0]">
                      <span className="text-xs font-semibold text-[#475569]">صوت الدخولية عند دخول الغرفة</span>
                      <button
                        type="button"
                        onClick={() =>
                          setEntranceVideoEffect((prev) => ({
                            ...prev,
                            muteAudio: !prev.muteAudio,
                          }))
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border cursor-pointer ${
                          !entranceVideoEffect.muteAudio
                            ? 'bg-[#EEF2FF] border-[#C7D2FE] text-[#4338CA]'
                            : 'bg-white border-[#CBD5E1] text-[#475569]'
                        }`}
                      >
                        {!entranceVideoEffect.muteAudio ? <Volume2 size={14} /> : <VolumeX size={14} />}
                        <span>{!entranceVideoEffect.muteAudio ? 'صوت الفيديو الأصلي' : 'صوت المتجر التلقائي'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#475569] block">اسم الدخولية في المتجر</label>
                      <input
                        type="text"
                        value={entranceName}
                        onChange={(e) => setEntranceName(e.target.value)}
                        placeholder="مثال: دخولية الأسد الذهبي..."
                        required
                        className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3 py-2 text-xs font-semibold text-start outline-none text-[#0F172A] focus:border-[#4F46E5]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#475569] block">العبارة داخل الروم</label>
                      <input
                        type="text"
                        value={entranceBannerPhrase}
                        onChange={(e) => setEntranceBannerPhrase(e.target.value)}
                        placeholder="مثال: حضر السلطان بهيبة ملكية"
                        className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3 py-2 text-xs font-semibold text-start outline-none text-[#0F172A] focus:border-[#4F46E5]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#475569] block">السعر (كوينز)</label>
                      <input
                        type="number"
                        min={100}
                        value={entrancePrice}
                        onChange={(e) => setEntrancePrice(e.target.value)}
                        className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3 py-2 text-xs font-semibold text-start outline-none text-[#0F172A] tabular-nums focus:border-[#4F46E5]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#475569] block">المدة (أيام)</label>
                        <input
                          type="number"
                          min={1}
                          max={365}
                          value={entranceDays}
                          onChange={(e) => setEntranceDays(e.target.value)}
                          className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3 py-2 text-xs font-semibold text-start outline-none text-[#0F172A] tabular-nums focus:border-[#4F46E5]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#475569] block">الفئة</label>
                        <select
                          value={entranceTier}
                          onChange={(e) => setEntranceTier(e.target.value as StoreTier)}
                          className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-2 py-2 text-xs font-semibold text-start outline-none text-[#0F172A]"
                        >
                          <option value="legendary">أسطوري</option>
                          <option value="royal">ملكي</option>
                          <option value="epic">نادر</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={isSavingEntrance}
                      className="flex-1 bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-60 text-white font-bold py-3 rounded-xl text-xs cursor-pointer flex items-center justify-center gap-2"
                    >
                      {isSavingEntrance ? (
                        <>
                          <RefreshCw size={15} className="animate-spin" />
                          <span>جاري الرفع والنشر...</span>
                        </>
                      ) : (
                        <>
                          <Plus size={16} />
                          <span>{editingEntranceId ? 'حفظ التعديلات في المتجر' : 'نشر الدخولية في المتجر'}</span>
                        </>
                      )}
                    </button>
                    {activeDraftVideoUrl && (
                      <button
                        type="button"
                        onClick={() => setFullScreenPreviewItem(buildDraftEntranceItem())}
                        className="px-4 py-3 rounded-xl bg-[#0F172A] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer hover:bg-[#1E293B] shrink-0"
                      >
                        <Play size={14} />
                        <span>معاينة</span>
                      </button>
                    )}
                  </div>
                </form>

                {/* Live Simulated-Room Preview */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="bg-white rounded-2xl p-4 border border-[#E2E8F0] space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-extrabold text-xs text-[#0F172A] flex items-center gap-1.5">
                        <Eye size={15} className="text-[#4F46E5]" />
                        <span>معاينة الدخولية داخل الروم</span>
                      </h4>
                      <span className="text-xs font-semibold text-[#64748B] tabular-nums">
                        {(entranceDurationMs / 1000).toFixed(1)} ثانية
                      </span>
                    </div>

                    <div
                      className="relative h-60 rounded-xl overflow-hidden border border-[#1E293B] flex flex-col items-center justify-between p-3"
                      style={{
                        background: 'radial-gradient(circle at 50% 25%, #312E81 0%, #0F172A 68%, #020617 100%)',
                      }}
                    >
                      <div className="w-full grid grid-cols-5 gap-2 pt-2 opacity-30 pointer-events-none">
                        {[1, 2, 3, 4, 5].map((seat) => (
                          <div key={seat} className="flex flex-col items-center gap-1">
                            <div className="w-8 h-8 rounded-full border border-white/25 bg-white/10" />
                            <div className="w-7 h-1.5 rounded-full bg-white/15" />
                          </div>
                        ))}
                      </div>

                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        {activeDraftVideoUrl ? (
                          <div
                            className="w-full h-full flex items-center justify-center"
                            style={{ transform: `scale(${entranceVideoEffect.scale ?? 1})` }}
                          >
                            <EntranceVideoCanvas
                              videoUrl={activeDraftVideoUrl}
                              effect={entranceVideoEffect}
                              loop
                              muted
                              onDurationDetected={(ms) => setEntranceDurationMs(ms)}
                              onDetectedModeChange={(m) => setEntranceDetectedMode(m)}
                              className="w-full h-full"
                            />
                          </div>
                        ) : (
                          <div className="text-center px-6">
                            <Film size={30} className="text-white/40 mx-auto mb-2" />
                            <p className="text-xs text-white/70">ارفع فيديو وستظهر هنا المعاينة الحية</p>
                          </div>
                        )}
                      </div>

                      <div className="relative z-10 w-full flex justify-center pointer-events-none">
                        <div className="px-3.5 py-1.5 rounded-full bg-[#0F172A]/90 border border-white/15 text-[11px] font-bold text-white truncate max-w-full">
                          {currentUser?.name || 'الأونر'} — {entranceBannerPhrase.trim() || 'وصل بظهور أسطوري مهيب'}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 flex items-center justify-between gap-3">
                      <div className="w-14 h-14 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center overflow-hidden shrink-0">
                        {entrancePreviewImage ? (
                          <img
                            src={entrancePreviewImage}
                            alt="صورة المتجر"
                            className="w-full h-full object-contain p-1"
                          />
                        ) : (
                          <ImageIcon size={20} className="text-[#94A3B8]" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0 text-start">
                        <div className="text-xs font-bold text-[#0F172A] truncate">
                          {entranceName.trim() || 'أيقونة البطاقة في المتجر'}
                        </div>
                        <p className="text-[11px] text-[#64748B] mt-0.5">
                          {isCapturingThumb
                            ? 'جاري التقاط صورة معزولة...'
                            : entrancePreviewImage
                              ? 'تم التقاط صورة صافية للمتجر'
                              : 'تُلتقط تلقائياً بعد العزل'}
                        </p>
                      </div>
                      {activeDraftVideoUrl && (
                        <button
                          type="button"
                          onClick={() => runCleanThumbnailCapture(activeDraftVideoUrl, entranceVideoEffect)}
                          disabled={isCapturingThumb}
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-[#CBD5E1] text-xs font-bold text-[#0F172A] cursor-pointer shrink-0"
                        >
                          تحديث الصورة
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl p-4 border border-[#E2E8F0] space-y-2.5">
                    <h4 className="font-extrabold text-xs text-[#0F172A]">
                      الدخوليات الأساسية المعتمدة ({STORE_ENTRANCES.length})
                    </h4>
                    <div className="grid grid-cols-2 gap-2">
                      {STORE_ENTRANCES.map((ent) => (
                        <div
                          key={ent.id}
                          className="p-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center gap-2 min-w-0"
                        >
                          <img
                            src={ent.previewImage}
                            alt={ent.name}
                            className="w-8 h-8 rounded-lg object-contain bg-white p-0.5 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-[#0F172A] truncate">{ent.name}</div>
                            <div className="text-[10px] font-semibold text-[#4F46E5] tabular-nums">
                              {ent.price.toLocaleString()}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Published Custom Video Entrances */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] space-y-3">
                <h4 className="font-extrabold text-sm text-[#0F172A]">
                  دخوليات الفيديو المضافة في المتجر ({customEntrances.length})
                </h4>

                {customEntrances.length === 0 ? (
                  <div className="rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] p-6 text-center text-xs font-semibold text-[#64748B]">
                    لم تقم بنشر أي دخولية فيديو مخصصة بعد
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {customEntrances.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 flex items-center gap-3"
                      >
                        <div className="w-14 h-14 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center overflow-hidden shrink-0">
                          {item.previewImage ? (
                            <img
                              src={item.previewImage}
                              alt={item.name}
                              className="w-full h-full object-contain p-1"
                            />
                          ) : item.videoUrl ? (
                            <EntranceVideoCanvas
                              videoUrl={item.videoUrl}
                              effect={item.videoEffect || DEFAULT_VIDEO_EFFECT}
                              loop
                              muted
                              className="w-full h-full"
                            />
                          ) : (
                            <Film size={20} className="text-[#4F46E5]" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0 text-start">
                          <div className="text-xs font-extrabold text-[#0F172A] truncate">{item.name}</div>
                          <div className="text-xs font-semibold text-[#4F46E5] mt-0.5 flex items-center gap-1 tabular-nums">
                            <CoinEmblem3D className="w-3.5 h-3.5" />
                            <span>
                              {item.price.toLocaleString()} · {item.durationDays || 7} أيام
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setFullScreenPreviewItem(item)}
                            className="p-2 rounded-lg bg-white border border-[#CBD5E1] text-[#0F172A] hover:bg-[#EEF2FF] cursor-pointer"
                            title="معاينة"
                          >
                            <Play size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditExistingCustomEntrance(item)}
                            className="p-2 rounded-lg bg-white border border-[#CBD5E1] text-[#4F46E5] hover:bg-[#EEF2FF] cursor-pointer"
                            title="تعديل"
                          >
                            <Edit size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomEntrance(item)}
                            className="p-2 rounded-lg bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                            title="حذف"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= SECTION: BANNERS ================= */}
          {activeSection === 'banners' && canViewMedia && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5 bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] space-y-3">
                <h4 className="font-extrabold text-sm text-[#0F172A]">إضافة بنر جديد للرئيسية</h4>
                <form onSubmit={handleAddBanner} className="space-y-3">
                  <div
                    onDragEnter={handleDrag}
                    onDragOver={handleDrag}
                    onDragLeave={handleDrag}
                    onDrop={handleDrop}
                    onClick={() => {
                      if (!newBannerImage) fileInputRef.current?.click();
                    }}
                    className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-colors flex flex-col items-center justify-center min-h-[140px] ${
                      dragActive ? 'border-[#4F46E5] bg-[#EEF2FF]' : 'border-[#CBD5E1] bg-[#F8FAFC]'
                    }`}
                  >
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={(e) => {
                        if (e.target.files?.[0]) processImageFile(e.target.files[0]);
                      }}
                      accept="image/*"
                      className="hidden"
                    />
                    {newBannerImage ? (
                      <div className="relative w-full aspect-video rounded-lg overflow-hidden border border-[#CBD5E1]">
                        <img src={newBannerImage} className="w-full h-full object-cover" alt="معاينة البنر" />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setNewBannerImage('');
                          }}
                          className="absolute top-1.5 right-1.5 bg-[#DC2626] text-white p-1 rounded-full shadow"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ) : (
                      <>
                        <ImageIcon size={24} className="text-[#4F46E5] mb-1.5" />
                        <span className="text-xs font-bold text-[#0F172A]">اسحب أو اضغط لرفع صورة البنر</span>
                        <span className="text-[11px] text-[#64748B]">يفضّل صورة عريضة</span>
                      </>
                    )}
                  </div>

                  <input
                    type="text"
                    value={newBannerTitle}
                    onChange={(e) => setNewBannerTitle(e.target.value)}
                    placeholder="عنوان البنر (اختياري)..."
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3 py-2 text-xs font-semibold text-start outline-none text-[#0F172A]"
                  />

                  <button
                    type="submit"
                    disabled={!newBannerImage}
                    className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                      newBannerImage
                        ? 'bg-[#4F46E5] hover:bg-[#4338CA] text-white cursor-pointer'
                        : 'bg-[#F1F5F9] text-[#94A3B8] cursor-not-allowed'
                    }`}
                  >
                    <Plus size={15} />
                    <span>تثبيت البنر الآن</span>
                  </button>
                </form>
              </div>

              <div className="md:col-span-7 bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] space-y-3">
                <h4 className="font-extrabold text-sm text-[#0F172A]">البنرات النشطة ({banners.length})</h4>
                <div className="space-y-2.5 max-h-96 overflow-y-auto owner-scroll">
                  {banners.map((item, idx) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center gap-3"
                    >
                      <img
                        src={item.image}
                        className="w-20 h-11 rounded-lg object-cover border border-[#CBD5E1] shrink-0"
                        alt={item.title || 'بنر'}
                        referrerPolicy="no-referrer"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-[11px] font-bold text-[#4F46E5]">بنر #{idx + 1}</div>
                        <p className="text-xs font-bold text-[#0F172A] truncate mt-0.5">
                          {item.title || 'بدون عنوان'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteBanner(item.id)}
                        className="p-2 rounded-lg bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                  {banners.length === 0 && (
                    <div className="text-center text-[#64748B] py-10 text-xs font-semibold">لا يوجد بنرات حالياً</div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================= SECTION: BUTTONS & GAMES ================= */}
          {activeSection === 'buttons' && canViewMedia && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div
                ref={buttonsFormRef}
                className="md:col-span-5 bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-extrabold text-sm text-[#0F172A]">
                    {editingButtonId ? 'تعديل اللعبة / الزر' : 'إضافة لعبة أو زر روم'}
                  </h4>
                  {editingButtonId && (
                    <button
                      type="button"
                      onClick={handleCancelEditButton}
                      className="text-xs font-bold text-[#DC2626] bg-[#FEF2F2] px-2.5 py-1 rounded-lg cursor-pointer"
                    >
                      إلغاء التعديل
                    </button>
                  )}
                </div>

                {buttonSaveMsg && (
                  <div className="bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1.5">
                    <Check size={14} className="shrink-0" />
                    <span>{buttonSaveMsg}</span>
                  </div>
                )}

                <form onSubmit={handleCreateCustomButton} className="space-y-3">
                  <div
                    onClick={() => buttonFileInputRef.current?.click()}
                    className="border-2 border-dashed border-[#CBD5E1] hover:border-[#4F46E5] rounded-xl p-3 bg-[#F8FAFC] cursor-pointer flex items-center gap-3"
                  >
                    <input
                      type="file"
                      ref={buttonFileInputRef}
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.[0]) processButtonImageFile(e.target.files[0]);
                        e.target.value = '';
                      }}
                    />
                    {newButtonImage ? (
                      <div className="relative w-14 h-14 rounded-xl overflow-hidden border border-[#CBD5E1] shrink-0 bg-white">
                        <img
                          src={newButtonImage}
                          alt="معاينة"
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setNewButtonImage('');
                          }}
                          className="absolute top-0.5 right-0.5 bg-[#DC2626] text-white p-0.5 rounded-full"
                        >
                          <X size={10} />
                        </button>
                      </div>
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-[#EEF2FF] flex items-center justify-center shrink-0">
                        <ImageIcon size={22} className="text-[#4F46E5]" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0 text-start">
                      <div className="text-xs font-bold text-[#0F172A]">
                        {newButtonImage ? 'اضغط لتغيير الصورة' : 'اضغط لرفع صورة اللعبة'}
                      </div>
                      <p className="text-[11px] text-[#64748B] mt-0.5">تظهر في قائمة الألعاب داخل الغرف</p>
                    </div>
                  </div>

                  {!newButtonImage.startsWith('data:') && (
                    <input
                      type="url"
                      value={newButtonImage}
                      onChange={(e) => setNewButtonImage(e.target.value)}
                      placeholder="أو رابط صورة مباشر (https://...)"
                      className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3 py-2 text-xs font-semibold text-left outline-none text-[#0F172A]"
                      dir="ltr"
                    />
                  )}

                  <input
                    type="text"
                    value={newButtonName}
                    onChange={(e) => setNewButtonName(e.target.value)}
                    placeholder="اسم اللعبة أو الزر..."
                    required
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3 py-2 text-xs font-semibold text-start outline-none text-[#0F172A]"
                  />

                  <input
                    type="url"
                    value={newButtonUrl}
                    onChange={(e) => setNewButtonUrl(e.target.value)}
                    placeholder="رابط خارجي (اختياري)..."
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3 py-2 text-xs font-semibold text-left outline-none text-[#0F172A]"
                    dir="ltr"
                  />

                  <button
                    type="submit"
                    className="w-full bg-[#4F46E5] hover:bg-[#4338CA] text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    {editingButtonId ? <Check size={14} /> : <Plus size={14} />}
                    <span>{editingButtonId ? 'حفظ التعديلات' : 'إضافة الزر'}</span>
                  </button>
                </form>
              </div>

              <div className="md:col-span-7 bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] space-y-3">
                <h4 className="font-extrabold text-sm text-[#0F172A]">
                  الألعاب والأزرار المسجلة ({customButtons.length})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-96 overflow-y-auto owner-scroll">
                  {customButtons.map((item) => {
                    const isEditingThis = editingButtonId === item.id;
                    const isBearFeastItem = item.id === 'bear_feast';
                    const isFruitGridItem = item.id === 'fruit_grid';
                    return (
                      <div
                        key={item.id}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                          isEditingThis ? 'bg-[#EEF2FF] border-[#4F46E5]' : 'bg-[#F8FAFC] border-[#E2E8F0]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={
                              item.image ||
                              (item.id === 'sky_throne'
                                ? skyThroneCover
                                : item.id === 'slots_spin'
                                  ? slotsSpinCover
                                  : isFruitGridItem
                                    ? fruitGridCover
                                    : isBearFeastItem
                                      ? bearFeastCover
                                      : item.id === 'fishing'
                                        ? fishingCover
                                        : item.id === 'fruit77'
                                          ? fruit77Cover
                                          : fruitGridCover)
                            }
                            className="w-10 h-10 rounded-lg object-cover border border-[#CBD5E1] shrink-0 bg-white"
                            alt={item.name}
                            referrerPolicy="no-referrer"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-[#0F172A] truncate">{item.name}</div>
                            {isBearFeastItem && (
                              <div className="text-[11px] font-semibold text-[#4F46E5]">وليمة الحب / الدب</div>
                            )}
                            {isFruitGridItem && (
                              <div className="text-[11px] font-semibold text-[#4F46E5]">الفواكه 3×3</div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartEditButton(item)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#EEF2FF] text-[#4338CA] text-xs font-bold cursor-pointer"
                          >
                            تعديل
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomButton(item.id)}
                            className="p-1.5 rounded-lg text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ================= SECTION: THEMES ================= */}
          {activeSection === 'themes' && canViewMedia && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {[
                { id: 'standard', title: 'الثيم الملكي الأصلي', desc: 'البنفسجي الملكي الفاخر مع الذهب' },
                { id: 'ramadan', title: 'ثيم شهر رمضان المبارك', desc: 'أجواء رمضانية بالأهلة والفوانيس المضيئة' },
                { id: 'eid-fitr', title: 'ثيم عيد الفطر السعيد', desc: 'أجواء احتفالية بالبالونات والحلويات' },
                { id: 'eid-adha', title: 'ثيم عيد الأضحى المبارك', desc: 'مجسم الكعبة المشرفة وأجواء الحج المباركة' },
              ].map((theme) => {
                const isSelected = activeTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => onSetTheme?.(theme.id)}
                    className={`p-4 rounded-2xl border text-start cursor-pointer transition-colors flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-[#EEF2FF] border-[#4F46E5]'
                        : 'bg-white border-[#E2E8F0] hover:border-[#94A3B8]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isSelected ? 'bg-[#4F46E5] text-white' : 'bg-[#F1F5F9] text-[#475569]'
                        }`}
                      >
                        <Palette size={18} />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-sm text-[#0F172A]">{theme.title}</h4>
                        <p className="text-xs text-[#64748B] mt-0.5">{theme.desc}</p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-bold px-3 py-1.5 rounded-lg shrink-0 ${
                        isSelected ? 'bg-[#4F46E5] text-white' : 'bg-[#F1F5F9] text-[#475569]'
                      }`}
                    >
                      {isSelected ? 'مفعّل' : 'تفعيل'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* ================= SECTION: EMOJIS ================= */}
          {activeSection === 'emojis' && canViewMedia && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5 bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] space-y-3">
                <h4 className="font-extrabold text-sm text-[#0F172A]">إضافة تفاعل SVG مخصص</h4>
                <form onSubmit={handleCreateCustomEmoji} className="space-y-3">
                  <input
                    type="text"
                    value={newEmojiName}
                    onChange={(e) => setNewEmojiName(e.target.value)}
                    placeholder="اسم التفاعل (مثل: تاج ذهبي)..."
                    required
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3 py-2 text-xs font-semibold text-start outline-none text-[#0F172A]"
                  />

                  <div className="relative border-2 border-dashed border-[#CBD5E1] hover:border-[#4F46E5] rounded-xl p-4 bg-[#F8FAFC] flex flex-col items-center justify-center gap-1.5 cursor-pointer">
                    <input
                      type="file"
                      accept=".svg,image/svg+xml"
                      onChange={handleEmojiSvgUpload}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                    <Upload size={18} className="text-[#4F46E5]" />
                    <span className="text-xs font-bold text-[#0F172A]">اختر ملف SVG من جهازك</span>
                  </div>

                  {newEmojiSvg && (
                    <div className="p-2.5 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] flex items-center gap-2.5">
                      <div className="w-9 h-9 flex items-center justify-center shrink-0">
                        <SvgEmojiDisplay svg={newEmojiSvg} alt={newEmojiName} />
                      </div>
                      <span className="text-xs font-bold text-[#4338CA] truncate">تم تحميل ملف SVG بنجاح</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full bg-[#4F46E5] hover:bg-[#4338CA] text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer"
                  >
                    تثبيت الإيموجي
                  </button>
                </form>
              </div>

              <div className="md:col-span-7 bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] space-y-3">
                <h4 className="font-extrabold text-sm text-[#0F172A]">
                  الإيموجيات المخصصة ({customEmojis.length})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-96 overflow-y-auto owner-scroll">
                  {customEmojis.map((emoji) => (
                    <div
                      key={emoji.id}
                      className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-[#EEF2FF] flex items-center justify-center p-1 shrink-0">
                          <SvgEmojiDisplay svg={emoji.staticSvg || emoji.svg} alt={emoji.name} />
                        </div>
                        <span className="text-xs font-bold text-[#0F172A] truncate">{emoji.name}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomEmoji(emoji.id)}
                        className="p-1.5 rounded-lg text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                  {customEmojis.length === 0 && (
                    <div className="col-span-full text-center text-[#64748B] py-10 text-xs font-semibold">
                      لا توجد إيموجيات مخصصة حالياً
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================= SECTION: REPORTS & MODERATION ================= */}
          {activeSection === 'reports' && (canViewBans || canViewRooms || isCallerOwner) && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-extrabold text-sm text-[#0F172A] flex items-center gap-2">
                    <Flag size={16} className="text-rose-500" />
                    <span>مركز البلاغات والرقابة</span>
                  </h3>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    مراجعة بلاغات المستخدمين والغرف واتخاذ الإجراء الإداري المناسب
                  </p>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { id: 'pending' as const, label: 'معلقة' },
                    { id: 'resolved' as const, label: 'تمت المعالجة' },
                    { id: 'dismissed' as const, label: 'مرفوضة' },
                    { id: 'all' as const, label: 'الكل' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setReportsFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                        reportsFilter === tab.id
                          ? 'bg-[#4F46E5] text-white'
                          : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={fetchOwnerReports}
                    className="p-2 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] cursor-pointer"
                    title="تحديث البلاغات"
                  >
                    <RefreshCw size={14} className={reportsLoading ? 'animate-spin' : ''} />
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {reportsList
                  .filter((r) => reportsFilter === 'all' || r.status === reportsFilter)
                  .map((rep) => (
                    <div
                      key={rep.id}
                      className="bg-white rounded-2xl p-4 border border-[#E2E8F0] space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-[#EEF2FF] text-[#4338CA]">
                              {rep.targetType === 'room'
                                ? 'بلاغ غرفة'
                                : rep.targetType === 'message'
                                  ? 'بلاغ رسالة'
                                  : 'بلاغ مستخدم'}
                            </span>
                            <span className="text-xs font-extrabold text-[#0F172A]">
                              السبب: {rep.reason}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                rep.status === 'pending'
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                  : rep.status === 'resolved'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {rep.status === 'pending'
                                ? 'قيد المراجعة'
                                : rep.status === 'resolved'
                                  ? 'تمت المعالجة'
                                  : 'مرفوض'}
                            </span>
                          </div>
                          <div className="text-[11px] font-semibold text-[#64748B]">
                            المبلّغ: {rep.reporterName} (ID: {rep.reporterId}) · الهدف:{' '}
                            {rep.targetName || `#${rep.targetId}`} (ID: {rep.targetId})
                          </div>
                        </div>
                        <span className="text-[10px] text-[#94A3B8] font-mono">
                          {new Date(rep.createdAt).toLocaleString(lang)}
                        </span>
                      </div>

                      {rep.details && (
                        <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#334155] font-medium">
                          {rep.details}
                        </div>
                      )}

                      {rep.status === 'pending' ? (
                        <div className="flex items-center gap-2 flex-wrap pt-1">
                          <button
                            type="button"
                            onClick={() => handleResolveOwnerReport(rep.id, 'resolved', 'تم اعتماد البلاغ واتخاذ إجراء')}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                          >
                            اعتماد ومعالجة
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResolveOwnerReport(rep.id, 'dismissed', 'لا توجد مخالفة')}
                            className="px-3 py-1.5 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#475569] text-xs font-bold cursor-pointer"
                          >
                            تجاهل البلاغ
                          </button>
                          {rep.targetType === 'user' && canBanUsersPerm && Number(rep.targetId) > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                const nextBans = Array.from(new Set([...bannedUsersList, String(rep.targetId)]));
                                setBannedUsersList(nextBans);
                                try {
                                  localStorage.setItem('banned_users', JSON.stringify(nextBans));
                                } catch {}
                                handleResolveOwnerReport(rep.id, 'resolved', `تم حظر المستخدم #${rep.targetId}`);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                            >
                              حظر المستخدم فوراً
                            </button>
                          )}
                          {rep.targetType === 'room' && canViewRooms && Number(rep.targetId) > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                if (!lockedRoomIds.includes(Number(rep.targetId))) {
                                  setLockedRoomIds([...lockedRoomIds, Number(rep.targetId)]);
                                }
                                handleResolveOwnerReport(rep.id, 'resolved', `تم قفل الغرفة #${rep.targetId}`);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                            >
                              قفل الغرفة
                            </button>
                          )}
                        </div>
                      ) : (
                        rep.resolutionNote && (
                          <div className="text-[11px] font-bold text-[#64748B]">
                            ملاحظة الإدارة: {rep.resolutionNote}
                          </div>
                        )
                      )}
                    </div>
                  ))}
                {reportsList.filter((r) => reportsFilter === 'all' || r.status === reportsFilter).length === 0 && (
                  <div className="bg-white rounded-2xl p-10 border border-[#E2E8F0] text-center text-xs font-bold text-[#64748B]">
                    لا توجد بلاغات ضمن هذا التصنيف حالياً
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* FULLSCREEN ENTRANCE PREVIEW OVERLAY */}
      {fullScreenPreviewItem && (
        <div
          className="fixed inset-0 z-[1015]"
          style={{
            background: 'radial-gradient(circle at 50% 25%, rgba(30, 41, 59, 0.96) 0%, rgba(2, 6, 23, 0.98) 100%)',
          }}
        >
          <button
            type="button"
            onClick={() => setFullScreenPreviewItem(null)}
            className="fixed top-5 left-5 z-[1030] px-4 py-2 rounded-full bg-[#0F172A] hover:bg-[#1E293B] text-white border border-white/20 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <X size={15} />
            <span>إغلاق المعاينة</span>
          </button>
          <RoomEntranceOverlay
            previewItem={fullScreenPreviewItem}
            customEntrances={customEntrances}
            zIndexClass="z-[1020]"
            entrance={{
              id: `owner-preview-${fullScreenPreviewItem.id}-${Date.now()}`,
              entranceId: fullScreenPreviewItem.id,
              userId: currentUser.id,
              userName: currentUser.name,
              userAvatar: currentUser.avatar,
              equippedFrameId: currentUser.equippedFrameId ?? null,
              userLevel: currentUser.level || 1,
            }}
          />
        </div>
      )}

      {/* EDIT USER MODAL */}
      <AnimatePresence>
        {editingUserId !== null &&
          (() => {
            const entry = registeredUsers.find((u) => u.user.id === editingUserId);
            if (!entry) return null;

            return (
              <div className="fixed inset-0 z-[1020] bg-black/65 flex items-center justify-center p-4" dir={dir}>
                <motion.div
                  initial={{ scale: 0.95, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.95, opacity: 0 }}
                  className="bg-white rounded-2xl p-5 max-w-sm w-full border border-[#E2E8F0] shadow-2xl space-y-4 text-start"
                >
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                    <h3 className="font-extrabold text-sm text-[#0F172A]">تعديل بيانات وآيدي العضو</h3>
                    <button
                      type="button"
                      onClick={() => setEditingUserId(null)}
                      className="p-1.5 rounded-lg hover:bg-[#F1F5F9] text-[#64748B] cursor-pointer"
                    >
                      <X size={17} />
                    </button>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#475569] block">الاسم</label>
                      <input
                        type="text"
                        value={editFormName}
                        onChange={(e) => setEditFormName(e.target.value)}
                        className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3 py-2 text-xs font-semibold text-start outline-none text-[#0F172A]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#475569] block">الآيدي المميز (ID)</label>
                      <input
                        type="number"
                        value={editFormNewId}
                        onChange={(e) => setEditFormNewId(e.target.value)}
                        className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3 py-2 text-xs font-extrabold text-start outline-none text-[#4F46E5] font-mono tabular-nums"
                      />
                      {(() => {
                        const analysis = analyzeSpecialId(editFormNewId);
                        if (!editFormNewId.trim()) return null;
                        return (
                          <div className="mt-1 flex items-center justify-between gap-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-2.5 py-1.5">
                            <span className="text-[11px] font-semibold text-[#475569]">
                              {analysis.isSpecial
                                ? `شارة الأيدي: ${analysis.tierName} — ${analysis.reasonLabel}`
                                : 'آيدي عادي'}
                            </span>
                            <IdBadgeChip id={editFormNewId} size="xs" />
                          </div>
                        );
                      })()}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-[#475569] block">مستوى الثروة (1-{MAX_LEVEL})</label>
                        <input
                          type="number"
                          min={1}
                          max={MAX_LEVEL}
                          value={editFormLevel}
                          onChange={(e) => setEditFormLevel(Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(e.target.value) || 1))))}
                          className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-2 py-2 text-xs font-bold text-center outline-none text-[#0F172A] tabular-nums"
                        />
                        {(() => {
                          const tier = getLevelTierMeta(Math.max(1, Math.min(MAX_LEVEL, editFormLevel || 1)), 'wealth');
                          return (
                            <div className="flex items-center justify-center">
                              <span
                                style={{ background: tier.bgGradientCss }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black text-white shadow-sm tabular-nums"
                              >
                                Lv.{Math.max(1, Math.min(MAX_LEVEL, editFormLevel || 1))} · {tier.tierName}
                              </span>
                            </div>
                          );
                        })()}
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-[#475569] block">مستوى الجاذبية (1-{MAX_LEVEL})</label>
                        <input
                          type="number"
                          min={1}
                          max={MAX_LEVEL}
                          value={editFormCharismaLevel}
                          onChange={(e) => setEditFormCharismaLevel(Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(e.target.value) || 1))))}
                          className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-2 py-2 text-xs font-bold text-center outline-none text-[#0F172A] tabular-nums"
                        />
                        {(() => {
                          const tier = getLevelTierMeta(Math.max(1, Math.min(MAX_LEVEL, editFormCharismaLevel || 1)), 'charisma');
                          return (
                            <div className="flex items-center justify-center">
                              <span
                                style={{ background: tier.bgGradientCss }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black text-white shadow-sm tabular-nums"
                              >
                                Lv.{Math.max(1, Math.min(MAX_LEVEL, editFormCharismaLevel || 1))} · {tier.tierName}
                              </span>
                            </div>
                          );
                        })()}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-[#475569] block">كونز</label>
                        <input
                          type="number"
                          value={editFormGifts}
                          onChange={(e) => setEditFormGifts(Number(e.target.value))}
                          className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-2 py-2 text-xs font-bold text-center outline-none text-[#0F172A] tabular-nums"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-[#475569] block">المتابعون</label>
                        <input
                          type="number"
                          value={editFormFollowers}
                          onChange={(e) => setEditFormFollowers(Number(e.target.value))}
                          className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-2 py-2 text-xs font-bold text-center outline-none text-[#0F172A] tabular-nums"
                        />
                      </div>
                    </div>

                    {editFormError && (
                      <div className="text-xs font-bold text-[#DC2626] bg-[#FEF2F2] p-2.5 rounded-xl text-center">
                        {editFormError}
                      </div>
                    )}

                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleSaveUserEdit(editingUserId)}
                        className="flex-1 bg-[#4F46E5] hover:bg-[#4338CA] text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer"
                      >
                        حفظ التعديلات
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingUserId(null)}
                        className="px-4 py-2.5 bg-[#F1F5F9] text-[#475569] font-bold rounded-xl text-xs cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                </motion.div>
              </div>
            );
          })()}
      </AnimatePresence>

      {/* EDIT ROOM MODAL */}
      <AnimatePresence>
        {editingRoomId !== null &&
          (() => {
            const room = rooms.find((r) => r.id === editingRoomId);
            if (!room) return null;

            return (
              <div className="fixed inset-0 z-[1020] bg-black/65 flex items-center justify-center p-4" dir={dir}>
                <motion.div
                  initial={{ scale: 0.95, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.95, opacity: 0 }}
                  className="bg-white rounded-2xl p-5 max-w-sm w-full border border-[#E2E8F0] shadow-2xl space-y-4 text-start"
                >
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                    <h3 className="font-extrabold text-sm text-[#0F172A]">تعديل بيانات الغرفة وسبب القفل</h3>
                    <button
                      type="button"
                      onClick={() => setEditingRoomId(null)}
                      className="p-1.5 rounded-lg hover:bg-[#F1F5F9] text-[#64748B] cursor-pointer"
                    >
                      <X size={17} />
                    </button>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#475569] block">اسم الغرفة</label>
                      <input
                        type="text"
                        value={editRoomName}
                        onChange={(e) => setEditRoomName(e.target.value)}
                        className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3 py-2 text-xs font-semibold text-start outline-none text-[#0F172A]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#475569] block">الوصف</label>
                      <textarea
                        value={editRoomDesc}
                        onChange={(e) => setEditRoomDesc(e.target.value)}
                        rows={2}
                        className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3 py-2 text-xs font-semibold text-start outline-none text-[#0F172A] resize-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#475569] block">سبب قفل الغرفة</label>
                      <input
                        type="text"
                        value={editRoomLockReason}
                        onChange={(e) => setEditRoomLockReason(e.target.value)}
                        placeholder="مثال: الغرفة مغلقة للصيانة الإدارية"
                        className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl px-3 py-2 text-xs font-semibold text-start outline-none text-[#0F172A]"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSaveRoomEdit(room.id)}
                      className="w-full bg-[#4F46E5] hover:bg-[#4338CA] text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer"
                    >
                      حفظ إعدادات الغرفة
                    </button>
                  </div>
                </motion.div>
              </div>
            );
          })()}
      </AnimatePresence>

      {/* CONFIRM DIALOG MODAL */}
      <AnimatePresence>
        {confirmDialog && (
          <div className="fixed inset-0 z-[1030] bg-black/65 flex items-center justify-center p-4" dir={dir}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl p-5 max-w-sm w-full border border-[#FECACA] shadow-2xl space-y-4 text-center"
            >
              <div className="w-12 h-12 rounded-xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center mx-auto">
                <AlertTriangle size={24} />
              </div>

              <div className="space-y-1">
                <h4 className="font-extrabold text-sm text-[#0F172A]">تأكيد الإجراء الإداري</h4>
                <p className="text-xs text-[#64748B] leading-relaxed font-medium">{confirmDialog.message}</p>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => confirmDialog.onConfirm()}
                  className="flex-1 bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer"
                >
                  تأكيد التنفيذ
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDialog(null)}
                  className="px-4 py-2.5 bg-[#F1F5F9] text-[#475569] font-bold rounded-xl text-xs cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* FLOATING BACK TO TOP BUTTON */}
      {showScrollTopBtn && (
        <button
          type="button"
          onClick={handleScrollToTop}
          className="fixed bottom-6 left-6 z-30 w-10 h-10 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white flex items-center justify-center shadow-lg active:scale-90 transition-transform cursor-pointer"
          title="العودة للأعلى"
        >
          <ArrowUp size={18} strokeWidth={2.5} />
        </button>
      )}
    </div>
  );
}
