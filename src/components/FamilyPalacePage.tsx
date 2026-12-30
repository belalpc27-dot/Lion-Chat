import React, { useState, useMemo, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';
import { getAuthHeaders } from '../utils/authToken.ts';
import {
  Castle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Coins,
  Copy,
  Crown,
  Edit,
  Gift,
  HelpCircle,
  Lock,
  LogOut,
  MessageCircle,
  Plus,
  Radio,
  Search,
  Send,
  Settings,
  Trash2,
  Trophy,
  Upload,
  UserCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { Family, FamilyMomentPost, Room, User } from '../types.ts';
import { dispatchAppToast } from './AppToast.tsx';
import { IdBadgeChip } from './IdBadgeChip.tsx';
import { CountryFlagBadge } from './CountryFlagDisplay.tsx';
import {
  FAMILY_CREATE_COST,
  FAMILY_PALACE_TIERS,
  FAMILY_SUPPORT_MILESTONES,
  getFamilyPalaceTier,
  getNextFamilyPalaceTier,
} from '../data/familyCatalog.ts';
import { getStoreFrameById, getStoreEntranceById } from '../data/storeCatalog.ts';
import {
  FAMILY_PRESET_CRESTS,
  resolveFamilyImageSrc,
  compressFamilyImageFile,
} from '../utils/familyImages.ts';
import { formatRoomSupportCompact } from './RoomTrophyModal.tsx';
import {
  FamilyAvatarBevelFrame,
  FamilyDamaskPattern,
  FamilyHeroPalaceArch,
  FamilyLevelTrophyShield,
  FamilyTagRibbonBadge,
  FloatingEmeraldPlusButton,
  GoldCoinMedal3D,
  TopStarMemberCard,
  TreasuryChest3DArt,
  WeeklyFamilyRewardsBannerCard,
} from './FamilyPalaceArtwork.tsx';
import { FamilyWeeklyRewardsView } from './FamilyWeeklyRewardsView.tsx';
import { FamilyRankingView } from './FamilyRankingView.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

interface FamilyPalacePageProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User;
  families: Family[];
  rooms?: Room[];
  registeredUsers?: Array<{ user?: User }>;
  onEnterRoom?: (room: Room) => void;
  initialFocusFamily?: Family | null;
  initialOpenRanking?: boolean;
  initialCreateMode?: boolean;
  onFamiliesUpdated: (families: Family[]) => void;
  onUserUpdated: (updatedUser: User) => void;
}

type PageViewMode = 'home' | 'create' | 'detail';
type PalaceMainTab = 'home' | 'missions' | 'moments';

function formatMomentTimestamp(ts: number): string {
  const d = new Date(ts || Date.now());
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `نشر ${hh}:${mm} ${y}-${m}-${day}`;
}

export const FamilyPalacePage: React.FC<FamilyPalacePageProps> = ({
  isOpen,
  onClose,
  currentUser,
  families,
  rooms = [],
  registeredUsers = [],
  onEnterRoom,
  initialFocusFamily = null,
  initialOpenRanking = false,
  initialCreateMode = false,
  onFamiliesUpdated,
  onUserUpdated,
}) => {
  const { dir } = useAppI18n();
  const [viewMode, setViewMode] = useState<PageViewMode>('home');
  const [palaceTab, setPalaceTab] = useState<PalaceMainTab>('home');
  const [selectedFamilyId, setSelectedFamilyId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  // Overlays & Sheets
  const [showWeeklyRewards, setShowWeeklyRewards] = useState(false);
  const [showMonthlyRankModal, setShowMonthlyRankModal] = useState(false);
  const [openedDirectlyToRanking, setOpenedDirectlyToRanking] = useState(false);
  const startedFromRankingRef = useRef(false);
  const wasOpenRef = useRef(false);
  const lastFocusFamilyIdRef = useRef<number | null>(null);
  const [showMembersSheet, setShowMembersSheet] = useState(false);
  const [showEditFamilySheet, setShowEditFamilySheet] = useState(false);
  const [showAnnouncementSheet, setShowAnnouncementSheet] = useState(false);
  const [showTreasurySheet, setShowTreasurySheet] = useState(false);
  const [showPostMomentSheet, setShowPostMomentSheet] = useState(false);
  const [activeCommentMomentId, setActiveCommentMomentId] = useState<string | null>(null);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);

  // Create Family Form State
  const [createName, setCreateName] = useState('');
  const [createBadge, setCreateBadge] = useState('PALACE');
  const [createMotto, setCreateMotto] = useState('');
  const [createImage, setCreateImage] = useState<string>('preset:royal');
  const [createJoinMode, setCreateJoinMode] = useState<'open' | 'approval'>('open');
  const createFileInputRef = useRef<HTMLInputElement>(null);

  // Treasury Withdraw Modal State
  const [treasuryTargetMode, setTreasuryTargetMode] = useState<'self' | 'member'>('self');
  const [treasuryRecipientId, setTreasuryRecipientId] = useState('');
  const [treasuryAmountInput, setTreasuryAmountInput] = useState('');

  // Edit Family State
  const [editName, setEditName] = useState('');
  const [editBadge, setEditBadge] = useState('');
  const [editMotto, setEditMotto] = useState('');
  const [editAnnouncement, setEditAnnouncement] = useState('');
  const [editJoinMode, setEditJoinMode] = useState<'open' | 'approval'>('open');
  const [editImage, setEditImage] = useState('');
  const editFileInputRef = useRef<HTMLInputElement>(null);

  // Moments Inputs
  const [newMomentText, setNewMomentText] = useState('');
  const [newCommentText, setNewCommentText] = useState('');

  const userCoins = useMemo(() => {
    return Math.max(
      0,
      Math.floor(
        typeof currentUser.gifts === 'number'
          ? currentUser.gifts
          : (currentUser.coins ?? 0)
      )
    );
  }, [currentUser]);

  const userOwnFamily = useMemo(() => {
    if (currentUser.familyId) {
      const byActive = families.find((f) => Number(f.id) === Number(currentUser.familyId));
      if (byActive) return byActive;
    }
    const uid = Number(currentUser.id);
    return (
      families.find(
        (f) =>
          Number(f.ownerId) === uid ||
          (Array.isArray(f.members) && f.members.some((m) => Number(m.userId) === uid))
      ) || null
    );
  }, [families, currentUser.familyId, currentUser.id]);

  // Smart Entry: initialFocusFamily -> initialOpenRanking -> User's own family -> Directory
  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      lastFocusFamilyIdRef.current = null;
      startedFromRankingRef.current = false;
      setOpenedDirectlyToRanking(false);
      setShowTreasurySheet(false);
      setShowWeeklyRewards(false);
      setShowMembersSheet(false);
      setShowMonthlyRankModal(false);
      setShowEditFamilySheet(false);
      setShowAnnouncementSheet(false);
      setShowPostMomentSheet(false);
      setActiveCommentMomentId(null);
      setShowMoreMenu(false);
      setShowHelpModal(false);
      return;
    }
    const focusId = initialFocusFamily?.id ? Number(initialFocusFamily.id) : null;
    if (wasOpenRef.current && lastFocusFamilyIdRef.current === focusId) {
      return;
    }
    wasOpenRef.current = true;
    lastFocusFamilyIdRef.current = focusId;

    if (focusId) {
      startedFromRankingRef.current = false;
      setOpenedDirectlyToRanking(false);
      setShowMonthlyRankModal(false);
      setSelectedFamilyId(focusId);
      setViewMode('detail');
      setPalaceTab('home');
    } else if (initialCreateMode) {
      startedFromRankingRef.current = false;
      setOpenedDirectlyToRanking(false);
      setShowMonthlyRankModal(false);
      setViewMode('create');
    } else if (initialOpenRanking) {
      startedFromRankingRef.current = true;
      setOpenedDirectlyToRanking(true);
      setShowMonthlyRankModal(true);
      if (userOwnFamily?.id) {
        setSelectedFamilyId(Number(userOwnFamily.id));
        setViewMode('detail');
      } else {
        setViewMode('home');
      }
      setPalaceTab('home');
    } else if (userOwnFamily?.id) {
      startedFromRankingRef.current = false;
      setOpenedDirectlyToRanking(false);
      setShowMonthlyRankModal(false);
      setSelectedFamilyId(Number(userOwnFamily.id));
      setViewMode('detail');
      setPalaceTab('home');
    } else {
      startedFromRankingRef.current = false;
      setOpenedDirectlyToRanking(false);
      setShowMonthlyRankModal(false);
      setViewMode('home');
    }
  }, [isOpen, initialFocusFamily?.id, initialOpenRanking, initialCreateMode, userOwnFamily?.id]);

  // Refresh families from backend on open
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    fetch('/api/families', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json && Array.isArray(json.families)) {
          onFamiliesUpdated(json.families);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOpen]);

  const selectedFamily = useMemo(() => {
    if (!selectedFamilyId) return null;
    return families.find((f) => Number(f.id) === Number(selectedFamilyId)) || null;
  }, [families, selectedFamilyId]);

  useEffect(() => {
    if (selectedFamily) {
      setEditName(selectedFamily.name || '');
      setEditBadge(selectedFamily.badge || 'PALACE');
      setEditMotto(selectedFamily.motto || '');
      setEditAnnouncement(selectedFamily.announcement || '');
      setEditJoinMode(selectedFamily.joinMode === 'approval' ? 'approval' : 'open');
      setEditImage('');
    }
  }, [selectedFamily?.id, selectedFamily?.announcement, selectedFamily?.motto]);

  const allSortedFamilies = useMemo(() => {
    return [...families].sort((a, b) => {
      if ((b.supportCoins || 0) !== (a.supportCoins || 0)) {
        return (b.supportCoins || 0) - (a.supportCoins || 0);
      }
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }, [families]);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const filteredFamilies = useMemo(() => {
    if (!trimmedQuery) return allSortedFamilies;
    const isNumeric = /^\d+$/.test(trimmedQuery);
    return allSortedFamilies
      .filter((f) => {
        const idStr = String(f.id);
        const name = (f.name || '').toLowerCase();
        const badge = (f.badge || '').toLowerCase();
        if (isNumeric) return idStr.includes(trimmedQuery);
        return idStr.includes(trimmedQuery) || name.includes(trimmedQuery) || badge.includes(trimmedQuery);
      })
      .sort((a, b) => {
        if (String(a.id) === trimmedQuery) return -1;
        if (String(b.id) === trimmedQuery) return 1;
        return 0;
      });
  }, [trimmedQuery, allSortedFamilies]);

  const handleCopyId = (e: React.MouseEvent, famId: number) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(String(famId));
    setCopiedId(famId);
    dispatchAppToast(`تم نسخ معرف العائلة (${famId})`, 'success');
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handlePickImageFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'create' | 'edit'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      dispatchAppToast('يرجى اختيار ملف صورة صالح (JPG / PNG / WebP)', 'error');
      return;
    }
    try {
      const compressed = await compressFamilyImageFile(file);
      if (target === 'create') setCreateImage(compressed);
      else setEditImage(compressed);
    } catch {
      dispatchAppToast('تعذر تحميل الصورة المختارة', 'error');
    }
  };

  const handleCreateFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyAction) return;
    const cleanName = createName.trim();
    if (cleanName.length < 2) {
      dispatchAppToast('يرجى كتابة اسم العائلة (حرفان على الأقل)', 'error');
      return;
    }
    if (userCoins < FAMILY_CREATE_COST) {
      dispatchAppToast(
        `تأسيس العائلة يتطلب ${FAMILY_CREATE_COST.toLocaleString('en-US')} كوينز`,
        'error'
      );
      return;
    }

    setBusyAction(true);
    try {
      const res = await fetch('/api/families', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          name: cleanName,
          badge: createBadge.trim() || 'PALACE',
          motto: createMotto.trim(),
          imageData: createImage,
          joinMode: createJoinMode,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.family) {
        dispatchAppToast(json?.error || 'تعذر تأسيس العائلة الآن', 'error');
        return;
      }
      if (Array.isArray(json.families)) onFamiliesUpdated(json.families);
      if (json.user) onUserUpdated(json.user);

      setCreateName('');
      setCreateMotto('');
      setCreateBadge('PALACE');
      setCreateImage('preset:royal');
      setSelectedFamilyId(Number(json.family.id));
      setPalaceTab('home');
      setViewMode('detail');
      dispatchAppToast(
        `مبروك! تم تأسيس "${json.family.name}" بمعرف ID: ${json.family.id}`,
        'success'
      );
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم، حاول مجدداً', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleJoinFamily = async (fam: Family) => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      const res = await fetch(`/api/families/${fam.id}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        dispatchAppToast(json?.error || 'تعذر الانضمام للعائلة', 'error');
        return;
      }
      if (Array.isArray(json.families)) onFamiliesUpdated(json.families);
      if (json.user) onUserUpdated(json.user);
      if (json.mode === 'requested') {
        dispatchAppToast(`تم إرسال طلب انضمامك إلى ${fam.name}`, 'info');
      } else {
        dispatchAppToast(`انضممت بنجاح إلى ${fam.name}`, 'success');
      }
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleLeaveFamily = async (fam: Family) => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      const res = await fetch(`/api/families/${fam.id}/leave`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        dispatchAppToast(json?.error || 'تعذر مغادرة العائلة', 'error');
        return;
      }
      if (Array.isArray(json.families)) onFamiliesUpdated(json.families);
      if (json.user) onUserUpdated(json.user);
      setShowMoreMenu(false);
      setViewMode('home');
      dispatchAppToast(`تمت مغادرة ${fam.name}`, 'info');
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleActivateFamily = async (fam: Family) => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      const res = await fetch(`/api/families/${fam.id}/activate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        dispatchAppToast(json?.error || 'تعذر تفعيل شارة العائلة', 'error');
        return;
      }
      if (json.user) onUserUpdated(json.user);
      setShowMoreMenu(false);
      dispatchAppToast(`تم تعيين "${fam.name}" كعائلتك النشطة في الملف الشخصي`, 'success');
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleClaimMilestone = async (milestoneId: string) => {
    if (!selectedFamily || busyAction) return;
    setBusyAction(true);
    try {
      const res = await fetch(`/api/families/${selectedFamily.id}/claim-milestone`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          userId: currentUser.id,
          milestoneId,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        dispatchAppToast(json?.error || 'تعذر استلام الهدية', 'error');
        return;
      }
      if (Array.isArray(json.families)) onFamiliesUpdated(json.families);
      if (json.user) onUserUpdated(json.user);
      dispatchAppToast(
        `مبروك! استلمت هدية الدعم: ${json.milestone?.rewardSummary || 'تمت الإضافة لحسابك'}`,
        'success'
      );
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleClaimMission = async (missionKey: string) => {
    if (!selectedFamily || busyAction) return;
    setBusyAction(true);
    try {
      const res = await fetch(`/api/families/${selectedFamily.id}/claim-mission`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          userId: currentUser.id,
          missionKey,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        dispatchAppToast(json?.error || 'تعذر استلام مكافأة المهمة', 'error');
        return;
      }
      if (Array.isArray(json.families)) onFamiliesUpdated(json.families);
      if (json.user) onUserUpdated(json.user);
      dispatchAppToast(`مبروك! تمت إضافة ${(json.rewardCoins || 5400).toLocaleString('en-US')} كوينز إلى محفظتك`, 'success');
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleClaimTreasury = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFamily || busyAction) return;
    const amt = Math.floor(Number(treasuryAmountInput));
    const available = Math.max(
      0,
      (selectedFamily.treasuryBonusCoins || 0) - (selectedFamily.claimedTreasuryCoins || 0)
    );
    if (isNaN(amt) || amt <= 0 || amt > available) {
      dispatchAppToast(`أدخل كمية صحيحة بحد أقصى ${available.toLocaleString('en-US')} كوينز`, 'error');
      return;
    }
    const targetId =
      treasuryTargetMode === 'member' ? treasuryRecipientId.trim() : String(currentUser.id);
    if (treasuryTargetMode === 'member' && !targetId) {
      dispatchAppToast('يرجى اختيار العضو أو إدخال رقم الآيدي', 'error');
      return;
    }

    setBusyAction(true);
    try {
      const res = await fetch(`/api/families/${selectedFamily.id}/claim-treasury`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          actorUserId: currentUser.id,
          amount: amt,
          targetUserId: targetId,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        dispatchAppToast(json?.error || 'تعذر السحب من الخزينة', 'error');
        return;
      }
      if (Array.isArray(json.families)) onFamiliesUpdated(json.families);
      if (json.user) onUserUpdated(json.user);
      setShowTreasurySheet(false);
      dispatchAppToast(
        `تم صرف ${amt.toLocaleString('en-US')} كوينز إلى ${json.recipientName || 'المستلم'} بنجاح`,
        'success'
      );
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRespondJoinRequest = async (targetUserId: number, action: 'approve' | 'reject') => {
    if (!selectedFamily || busyAction) return;
    setBusyAction(true);
    try {
      const res = await fetch(`/api/families/${selectedFamily.id}/requests/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorUserId: currentUser.id,
          targetUserId,
          action,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        dispatchAppToast(json?.error || 'تعذر تنفيذ الطلب', 'error');
        return;
      }
      if (Array.isArray(json.families)) onFamiliesUpdated(json.families);
      dispatchAppToast(action === 'approve' ? 'تم قبول العضو في العائلة' : 'تم رفض الطلب', 'info');
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRemoveMember = async (targetUserId: number) => {
    if (!selectedFamily || busyAction) return;
    setBusyAction(true);
    try {
      const res = await fetch(`/api/families/${selectedFamily.id}/members/remove`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorUserId: currentUser.id,
          targetUserId,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        dispatchAppToast(json?.error || 'تعذر إزالة العضو', 'error');
        return;
      }
      if (Array.isArray(json.families)) onFamiliesUpdated(json.families);
      dispatchAppToast('تم إخراج العضو من العائلة', 'info');
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveFamilyUpdates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFamily || busyAction) return;
    setBusyAction(true);
    try {
      const res = await fetch(`/api/families/${selectedFamily.id}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorUserId: currentUser.id,
          name: editName.trim(),
          badge: editBadge.trim(),
          motto: editMotto.trim(),
          announcement: editAnnouncement.trim(),
          joinMode: editJoinMode,
          ...(editImage ? { imageData: editImage } : {}),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        dispatchAppToast(json?.error || 'تعذر حفظ التعديلات', 'error');
        return;
      }
      if (Array.isArray(json.families)) onFamiliesUpdated(json.families);
      setEditImage('');
      setShowEditFamilySheet(false);
      setShowAnnouncementSheet(false);
      dispatchAppToast('تم تحديث بيانات العائلة بنجاح', 'success');
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveAnnouncementOnly = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFamily || busyAction) return;
    setBusyAction(true);
    try {
      const res = await fetch(`/api/families/${selectedFamily.id}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorUserId: currentUser.id,
          announcement: editAnnouncement.trim(),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        dispatchAppToast(json?.error || 'تعذر حفظ الإعلان', 'error');
        return;
      }
      if (Array.isArray(json.families)) onFamiliesUpdated(json.families);
      setShowAnnouncementSheet(false);
      dispatchAppToast('تم تحديث إعلان العائلة', 'success');
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handlePostMoment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFamily || busyAction) return;
    const text = newMomentText.trim();
    if (!text) {
      dispatchAppToast('اكتب نص الحالة أولاً', 'error');
      return;
    }
    setBusyAction(true);
    try {
      const res = await fetch(`/api/families/${selectedFamily.id}/moments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          text,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        dispatchAppToast(json?.error || 'تعذر نشر الحالة', 'error');
        return;
      }
      if (Array.isArray(json.families)) onFamiliesUpdated(json.families);
      setNewMomentText('');
      setShowPostMomentSheet(false);
      setPalaceTab('moments');
      dispatchAppToast('تم نشر الحالة في ساحة العائلة', 'success');
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleMomentLike = async (momentId: string) => {
    if (!selectedFamily) return;
    try {
      const res = await fetch(`/api/families/${selectedFamily.id}/moments/${momentId}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && Array.isArray(json?.families)) {
        onFamiliesUpdated(json.families);
      }
    } catch {
      // silent fallback
    }
  };

  const handleAddMomentComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFamily || !activeCommentMomentId || busyAction) return;
    const text = newCommentText.trim();
    if (!text) return;
    setBusyAction(true);
    try {
      const res = await fetch(
        `/api/families/${selectedFamily.id}/moments/${activeCommentMomentId}/comment`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: currentUser.id, text }),
        }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        dispatchAppToast(json?.error || 'تعذر إضافة التعليق', 'error');
        return;
      }
      if (Array.isArray(json.families)) onFamiliesUpdated(json.families);
      setNewCommentText('');
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteMoment = async (momentId: string) => {
    if (!selectedFamily || busyAction) return;
    setBusyAction(true);
    try {
      const res = await fetch(`/api/families/${selectedFamily.id}/moments/${momentId}/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && Array.isArray(json?.families)) {
        onFamiliesUpdated(json.families);
        dispatchAppToast('تم حذف الحالة', 'info');
      }
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم', 'error');
    } finally {
      setBusyAction(false);
    }
  };

  const handleHeaderBack = () => {
    if (startedFromRankingRef.current && (viewMode === 'create' || viewMode === 'detail')) {
      setShowTreasurySheet(false);
      setOpenedDirectlyToRanking(true);
      setShowMonthlyRankModal(true);
      return;
    }
    if (viewMode === 'create') {
      if (initialCreateMode) {
        onClose();
        return;
      }
      if (userOwnFamily) {
        setSelectedFamilyId(Number(userOwnFamily.id));
        setViewMode('detail');
      } else {
        setViewMode('home');
      }
      return;
    }
    if (viewMode === 'detail' && !userOwnFamily) {
      setViewMode('home');
      setShowTreasurySheet(false);
      return;
    }
    onClose();
  };

  const hideUnderlyingPalace = openedDirectlyToRanking && showMonthlyRankModal;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="family-palace-full-page"
          initial={initialOpenRanking ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ type: 'tween', duration: 0.14, ease: 'easeOut' }}
          className={`fixed inset-0 z-[120] gpu-layer ${
            hideUnderlyingPalace ? 'bg-[#161006]' : 'bg-[#171206]'
          } text-white flex flex-col font-sans select-none overflow-hidden`}
          dir={dir}
        >
          {/* Ambient Dark Obsidian-Gold Damask Texture */}
          {!hideUnderlyingPalace && (
            <FamilyDamaskPattern idSuffix="palace-main" className="fixed inset-0 opacity-95" />
          )}

          {/* ===================== VIEW 1: FAMILY DIRECTORY (DARK GOLD LUXURY) ===================== */}
          {!hideUnderlyingPalace && viewMode === 'home' && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden relative z-10">
              <header
                style={{ paddingTop: 'calc(0.55rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
                className="px-4 pb-3 flex items-center justify-between gap-3 bg-gradient-to-b from-[#291D09] to-[#171206]/90 border-b border-[#CA8A04]/30 shrink-0"
              >
                <button
                  type="button"
                  onClick={handleHeaderBack}
                  aria-label="رجوع"
                  className="w-10 h-10 rounded-full bg-white/10 border border-[#FDE047]/30 text-white flex items-center justify-center hover:bg-white/15 active:scale-95 transition-all cursor-pointer"
                >
                  <ChevronRight size={22} className="stroke-[2.5] rtl-flip" />
                </button>

                <div className="text-center min-w-0 flex-1">
                  <h1 className="text-base font-black text-[#FEF3C7] truncate">
                    دليل العائلات والقصور
                  </h1>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowMonthlyRankModal(true)}
                    aria-label="ترتيب العائلات"
                    title="ترتيب العائلات"
                    className="w-10 h-10 rounded-full bg-[#2B200B] border border-[#FACC15]/60 text-[#FDE047] flex items-center justify-center hover:bg-[#3B2C10] active:scale-95 transition-all cursor-pointer shrink-0"
                  >
                    <Trophy size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('create')}
                    className="h-10 px-3.5 rounded-full bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#D97706] border border-[#FFFBEB] text-[#451A03] font-black text-xs flex items-center gap-1 shadow-[0_3px_12px_rgba(250,204,21,0.3)] active:scale-95 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus size={14} className="stroke-[2.8]" />
                    <span>تأسيس عائلة</span>
                  </button>
                </div>
              </header>

              {/* Search Toolbar */}
              <div className="px-4 pt-3 pb-2.5 shrink-0">
                <div className="bg-[#251C0B] rounded-2xl h-11 px-3.5 flex items-center border border-[#926B28]/70 focus-within:border-[#FACC15] transition-colors shadow-inner">
                  <Search size={17} className="text-[#FACC15] shrink-0 ml-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث عن عائلة برقم المعرف (ID) أو الاسم..."
                    className="w-full text-xs sm:text-sm font-semibold text-white placeholder-[#B8A682] bg-transparent outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="مسح البحث"
                      className="w-7 h-7 rounded-full bg-white/10 text-[#FDE68A] flex items-center justify-center cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              </div>

              {/* Directory List */}
              <main className="flex-1 min-h-0 overflow-y-auto px-4 pb-8 space-y-2.5 scrollbar-none">
                {filteredFamilies.length === 0 && (
                  <div className="py-14 text-center bg-[#251C0B]/90 rounded-3xl border border-[#926B28]/55 px-5">
                    <div className="w-14 h-14 rounded-2xl bg-[#3D2C0F] border border-[#FACC15]/45 text-[#FACC15] flex items-center justify-center mx-auto mb-3">
                      <Castle size={26} />
                    </div>
                    <p className="text-sm font-black text-white">
                      {trimmedQuery ? 'لم يتم العثور على عائلة مطابقة' : 'لا توجد عائلات مسجلة بعد'}
                    </p>
                    <p className="text-xs text-[#D6C39A] mt-1 font-medium">
                      {trimmedQuery
                        ? 'تحقق من رقم معرف العائلة (ID) أو الاسم وحاول مرة أخرى'
                        : 'كن أول من يؤسس عائلة ملكية ويحصل على قصر خاص'}
                    </p>
                  </div>
                )}

                {filteredFamilies.map((fam, idx) => {
                  const tier = getFamilyPalaceTier(fam.supportCoins || 0);
                  const isOwner = Number(fam.ownerId) === Number(currentUser.id);
                  const isActive = Number(currentUser.familyId) === Number(fam.id);
                  const isMember =
                    isOwner ||
                    (Array.isArray(fam.members) &&
                      fam.members.some((m) => Number(m.userId) === Number(currentUser.id)));

                  return (
                    <div
                      key={fam.id}
                      onClick={() => {
                        setSelectedFamilyId(fam.id);
                        setPalaceTab('home');
                        setViewMode('detail');
                      }}
                      className="bg-gradient-to-l from-[#2B200B] to-[#211808] rounded-2xl p-3 border border-[#926B28]/65 hover:border-[#FACC15] transition-all cursor-pointer active:scale-[0.99] shadow-[0_6px_16px_rgba(0,0,0,0.4)]"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="relative shrink-0">
                            <img
                              src={resolveFamilyImageSrc(fam.image)}
                              alt={fam.name}
                              referrerPolicy="no-referrer"
                              className="w-14 h-14 rounded-xl object-cover border-2 border-[#FACC15]/75 bg-[#171206]"
                            />
                            <span className="absolute -bottom-1 -end-1 w-5 h-5 rounded-full bg-[#7C2D12] border border-[#FDE047] text-[9px] font-black text-[#FFFBEB] flex items-center justify-center tabular-nums">
                              {idx + 1}
                            </span>
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <h3 data-no-translate="true" className="text-sm font-black text-white truncate">
                                {fam.name}
                              </h3>
                              <FamilyTagRibbonBadge badge={fam.badge} level={tier.level} />
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#D6C39A] font-semibold mt-1 tabular-nums">
                              <span>{tier.title}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {fam.members?.length || 1}/{tier.maxMembers} عضو
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#FACC15] font-black">
                                {formatRoomSupportCompact(fam.supportCoins || 0)} EXP
                              </span>
                            </div>

                            <div className="flex items-center gap-2 mt-1 text-[11px]">
                              <button
                                type="button"
                                onClick={(e) => handleCopyId(e, fam.id)}
                                className="inline-flex items-center gap-1 text-[#5EEAD4] font-bold hover:text-white cursor-pointer tabular-nums"
                              >
                                <span>ID: {fam.id}</span>
                                {copiedId === fam.id ? <Check size={12} /> : <Copy size={12} />}
                              </button>
                              {(isOwner || isActive || isMember) && (
                                <span className="text-[#34D399] font-black">
                                  · {isOwner ? 'القائد' : isActive ? 'عائلتك' : 'عضو'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedFamilyId(fam.id);
                            setPalaceTab('home');
                            setViewMode('detail');
                          }}
                          className="h-9 px-3.5 rounded-xl bg-gradient-to-b from-[#14B8A6] to-[#0F766E] border border-[#99F6E4]/60 text-white font-black text-xs whitespace-nowrap shrink-0 shadow cursor-pointer"
                        >
                          دخول
                        </button>
                      </div>
                    </div>
                  );
                })}
              </main>
            </div>
          )}

          {/* ===================== VIEW 2: CREATE FAMILY (DARK GOLD LUXURY) ===================== */}
          {!hideUnderlyingPalace && viewMode === 'create' && (
            <form
              onSubmit={handleCreateFamily}
              className="flex-1 min-h-0 flex flex-col overflow-hidden relative z-10"
            >
              <header
                style={{ paddingTop: 'calc(0.55rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
                className="px-4 pb-3 flex items-center justify-between gap-3 bg-gradient-to-b from-[#291D09] to-[#171206]/90 border-b border-[#CA8A04]/30 shrink-0"
              >
                <button
                  type="button"
                  onClick={handleHeaderBack}
                  aria-label="رجوع"
                  className="w-10 h-10 rounded-full bg-white/10 border border-[#FDE047]/30 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight size={22} className="stroke-[2.5] rtl-flip" />
                </button>
                <h1 className="text-base font-black text-[#FEF3C7]">تأسيس عائلة وقصر جديد</h1>
                <div className="h-9 px-3 rounded-full bg-[#291E09] border border-[#CA8A04]/60 text-[#FACC15] font-black text-xs flex items-center gap-1.5 tabular-nums">
                  <Coins size={14} />
                  <span>{formatRoomSupportCompact(userCoins)}</span>
                </div>
              </header>

              <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-3 pb-24 space-y-3.5 scrollbar-none">
                <section className="bg-[#251C0B] rounded-2xl p-4 border border-[#926B28]/70 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#D6C39A]">تكلفة تأسيس العائلة</div>
                    <div className="text-lg font-black text-[#FACC15] tabular-nums mt-0.5 flex items-center gap-1.5">
                      <Coins size={18} />
                      <span>{FAMILY_CREATE_COST.toLocaleString('en-US')} كوينز</span>
                    </div>
                  </div>
                  <div className="text-end">
                    <div className="text-xs font-bold text-[#D6C39A]">رصيدك المتاح</div>
                    <div
                      className={`text-sm font-black tabular-nums mt-0.5 ${
                        userCoins >= FAMILY_CREATE_COST ? 'text-[#34D399]' : 'text-[#F87171]'
                      }`}
                    >
                      {userCoins.toLocaleString('en-US')} كوينز
                    </div>
                  </div>
                </section>

                <section className="bg-[#251C0B] rounded-2xl p-4 border border-[#926B28]/70 space-y-3.5">
                  <div className="text-xs font-black text-[#FDE68A]">صورة وشعار العائلة</div>
                  <div className="flex items-center gap-4">
                    <FamilyAvatarBevelFrame
                      src={resolveFamilyImageSrc(createImage)}
                      alt="معاينة صورة العائلة"
                      sizeClass="w-20 h-20"
                    />
                    <div className="flex-1 space-y-2">
                      <button
                        type="button"
                        onClick={() => createFileInputRef.current?.click()}
                        className="w-full h-11 px-4 rounded-xl bg-[#3D2C0F] border border-[#CA8A04]/70 text-[#FDE68A] font-black text-xs flex items-center justify-center gap-2 hover:brightness-110 cursor-pointer"
                      >
                        <Upload size={15} />
                        <span>رفع صورة من الجهاز</span>
                      </button>
                      <input
                        ref={createFileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handlePickImageFile(e, 'create')}
                      />
                      <p className="text-[11px] text-[#B8A682] font-medium">
                        أو اختر أحد الشعارات الملكية الجاهزة أدناه
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    {FAMILY_PRESET_CRESTS.map((preset) => {
                      const active = createImage === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setCreateImage(preset.id)}
                          className={`p-2 rounded-xl border flex items-center gap-2.5 text-start transition-all cursor-pointer ${
                            active
                              ? 'border-[#FACC15] bg-[#3D2C0F]'
                              : 'border-[#785925]/60 bg-[#1B1408]'
                          }`}
                        >
                          <img
                            src={preset.src}
                            alt={preset.label}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-xl object-cover shrink-0"
                          />
                          <span className="text-xs font-bold text-white truncate">
                            {preset.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="bg-[#251C0B] rounded-2xl p-4 border border-[#926B28]/70 space-y-3.5">
                  <div>
                    <label className="block text-xs font-black text-[#FDE68A] mb-1.5">
                      اسم العائلة <span className="text-[#F87171]">*</span>
                    </label>
                    <input
                      type="text"
                      value={createName}
                      onChange={(e) => setCreateName(e.target.value)}
                      maxLength={32}
                      required
                      placeholder="مثال: ملوك سوريا، صقور الشرق..."
                      className="w-full h-11 px-3.5 rounded-xl bg-[#171206] border border-[#785925]/70 text-sm font-bold text-white outline-none focus:border-[#FACC15]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-black text-[#FDE68A] mb-1.5">
                        شارة العائلة (مثال SY1)
                      </label>
                      <input
                        type="text"
                        value={createBadge}
                        onChange={(e) => setCreateBadge(e.target.value)}
                        maxLength={12}
                        placeholder="SY1"
                        className="w-full h-11 px-3.5 rounded-xl bg-[#171206] border border-[#785925]/70 text-xs font-black text-[#5EEAD4] outline-none focus:border-[#FACC15]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-black text-[#FDE68A] mb-1.5">
                        سياسة الانضمام
                      </label>
                      <select
                        value={createJoinMode}
                        onChange={(e) =>
                          setCreateJoinMode(e.target.value === 'approval' ? 'approval' : 'open')
                        }
                        className="w-full h-11 px-3 rounded-xl bg-[#171206] border border-[#785925]/70 text-xs font-bold text-white outline-none focus:border-[#FACC15]"
                      >
                        <option value="open">انضمام مباشر</option>
                        <option value="approval">بموافقة القائد</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-black text-[#FDE68A] mb-1.5">
                      وصف العائلة (اختياري)
                    </label>
                    <textarea
                      value={createMotto}
                      onChange={(e) => setCreateMotto(e.target.value)}
                      maxLength={160}
                      rows={2}
                      placeholder="عائلة الأحرار منورين ✨💚"
                      className="w-full p-3 rounded-xl bg-[#171206] border border-[#785925]/70 text-xs font-semibold text-white outline-none focus:border-[#FACC15] resize-none"
                    />
                  </div>
                </section>
              </div>

              <div className="p-4 bg-[#1D1607] border-t border-[#CA8A04]/40 shrink-0">
                <button
                  type="submit"
                  disabled={busyAction || userCoins < FAMILY_CREATE_COST}
                  className={`w-full h-12 rounded-xl font-black text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    userCoins >= FAMILY_CREATE_COST
                      ? 'bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#D97706] text-[#451A03] shadow-lg active:scale-[0.98]'
                      : 'bg-[#2C210C] text-[#8B7753] cursor-not-allowed'
                  }`}
                >
                  <Castle size={18} />
                  <span>
                    {busyAction
                      ? 'جاري تأسيس العائلة...'
                      : userCoins >= FAMILY_CREATE_COST
                      ? 'تأسيس العائلة ودفع 5,000,000 كوينز'
                      : 'رصيد الكوينز أقل من 5,000,000'}
                  </span>
                </button>
              </div>
            </form>
          )}

          {/* ===================== VIEW 3: ROYAL FAMILY PALACE DETAIL (MATCHES SCREENSHOTS 1–4) ===================== */}
          {!hideUnderlyingPalace && viewMode === 'detail' && selectedFamily && (() => {
            const uid = Number(currentUser.id);
            const isOwner = Number(selectedFamily.ownerId) === uid;
            const isMember =
              isOwner ||
              (Array.isArray(selectedFamily.members) &&
                selectedFamily.members.some((m) => Number(m.userId) === uid));
            const isActive = Number(currentUser.familyId) === Number(selectedFamily.id);
            const hasPendingRequest = (selectedFamily.joinRequests || []).some(
              (r) => Number(r.userId) === uid
            );

            const totalSupport = selectedFamily.supportCoins || 0;
            const tier = getFamilyPalaceTier(totalSupport);
            const nextTier = getNextFamilyPalaceTier(totalSupport);
            const targetExp = nextTier ? nextTier.minSupportCoins : Math.max(totalSupport, 150_000_000);
            const tierProgressPct = nextTier
              ? Math.min(
                  100,
                  Math.max(
                    4,
                    Math.round((totalSupport / Math.max(1, targetExp)) * 100)
                  )
                )
              : 100;

            const monthlyRankIndex = allSortedFamilies.findIndex(
              (f) => Number(f.id) === Number(selectedFamily.id)
            );
            const monthlyRankNumber = monthlyRankIndex >= 0 ? monthlyRankIndex + 1 : 1;

            const memberRecord = (selectedFamily.members || []).find(
              (m) => Number(m.userId) === uid
            );
            const mySupportTotal = Math.max(
              Number(memberRecord?.supportCoins || 0),
              Number(selectedFamily.supportersByUserId?.[String(uid)] || 0)
            );
            const myClaimedMilestones =
              selectedFamily.claimedMilestonesByUser?.[String(uid)] || [];

            const todayKey = new Date().toISOString().slice(0, 10);
            const myClaimedMissions =
              selectedFamily.claimedMissionsByUser?.[String(uid)] || [];
            const checkedInToday = myClaimedMissions.includes(`${todayKey}:checkin`);

            const treasuryTotal = selectedFamily.treasuryBonusCoins || 0;
            const treasuryClaimed = selectedFamily.claimedTreasuryCoins || 0;
            const treasuryAvailable = Math.max(0, treasuryTotal - treasuryClaimed);

            const sortedMembers = [...(selectedFamily.members || [])].sort((a, b) => {
              if (a.role === 'owner' && b.role !== 'owner') return -1;
              if (b.role === 'owner' && a.role !== 'owner') return 1;
              return (b.supportCoins || 0) - (a.supportCoins || 0);
            });

            // Top 3 Stars (Charisma, Wealth, Active)
            const topWealthMember = sortedMembers[0];
            const topCharismaMember = sortedMembers[1] || sortedMembers[0];
            const topActiveMember = sortedMembers[2] || sortedMembers[0];

            // Linked Family Voice Room (founder's live room if any)
            const ownerRoom =
              rooms.find((r) => Number(r.ownerId) === Number(selectedFamily.ownerId)) || null;
            const familyRoomThumb = ownerRoom?.image || resolveFamilyImageSrc(selectedFamily.image);
            const familyRoomTitle =
              ownerRoom?.name || `غرفة ${selectedFamily.name}`;
            const familyRoomListeners = ownerRoom?.listenersCount ?? 0;

            // Moments list (fallback founding moment if none yet)
            const displayMoments: FamilyMomentPost[] =
              selectedFamily.moments && selectedFamily.moments.length > 0
                ? selectedFamily.moments
                : [
                    {
                      id: `founding_${selectedFamily.id}`,
                      authorId: selectedFamily.ownerId,
                      authorName: selectedFamily.ownerName || 'القائد',
                      authorAvatar:
                        selectedFamily.ownerAvatar ||
                        resolveFamilyImageSrc(selectedFamily.image),
                      text: 'لقد ولدت!',
                      ts: selectedFamily.createdAt || Date.now(),
                      likes: [],
                      comments: [],
                    },
                  ];

            const activeCommentMoment = activeCommentMomentId
              ? displayMoments.find((m) => m.id === activeCommentMomentId) || null
              : null;

            return (
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden relative z-10">
                {/* Floating Top Overlay Bar matching Screenshot 2 */}
                <header
                  style={{ paddingTop: 'calc(0.55rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
                  className="absolute top-0 inset-x-0 z-30 px-4 pb-2 flex items-center justify-between pointer-events-none"
                >
                  <button
                    type="button"
                    onClick={handleHeaderBack}
                    aria-label="رجوع"
                    className="pointer-events-auto w-10 h-10 rounded-full bg-black/45 border border-white/15 text-white flex items-center justify-center hover:bg-black/45 active:scale-95 transition-all cursor-pointer"
                  >
                    <ChevronRight size={22} className="stroke-[2.5] rtl-flip" />
                  </button>

                  <div className="pointer-events-auto flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowHelpModal(true)}
                      aria-label="تعليمات العائلة"
                      className="w-10 h-10 rounded-full bg-black/45 border border-white/15 text-white flex items-center justify-center hover:bg-black/45 active:scale-95 transition-all cursor-pointer"
                    >
                      <HelpCircle size={20} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowMoreMenu(true)}
                      aria-label="خيارات العائلة"
                      className="relative w-10 h-10 rounded-full bg-black/45 border border-white/15 text-white flex items-center justify-center hover:bg-black/45 active:scale-95 transition-all cursor-pointer"
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <circle cx="12" cy="5" r="2" />
                        <circle cx="12" cy="12" r="2" />
                        <circle cx="12" cy="19" r="2" />
                      </svg>
                      {isOwner && (selectedFamily.joinRequests?.length || 0) > 0 && (
                        <span className="absolute -top-0.5 -end-0.5 w-4 h-4 rounded-full bg-[#EF4444] text-[9px] font-black text-white flex items-center justify-center">
                          {selectedFamily.joinRequests?.length}
                        </span>
                      )}
                    </button>
                  </div>
                </header>

                {/* Scrollable Full Palace Body */}
                <div className="flex-1 min-h-0 overflow-y-auto pb-24 scrollbar-none">
                  {/* -------- HERO PALACE GATE ARCH + FAMILY IDENTITY -------- */}
                  <section className="relative pt-14 pb-4 px-4 flex flex-col items-center text-center overflow-hidden">
                    <FamilyHeroPalaceArch />

                    <div className="relative z-10 flex flex-col items-center w-full max-w-md">
                      <FamilyAvatarBevelFrame
                        src={resolveFamilyImageSrc(selectedFamily.image)}
                        alt={selectedFamily.name}
                        sizeClass="w-24 h-24"
                      />

                      <h1 data-no-translate="true" className="mt-3 text-xl sm:text-2xl font-black text-white tracking-wide drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
                        {selectedFamily.name}
                      </h1>

                      <button
                        type="button"
                        onClick={(e) => handleCopyId(e, selectedFamily.id)}
                        className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold text-[#E2E8F0] hover:text-[#5EEAD4] cursor-pointer tabular-nums"
                      >
                        <span>ID:{selectedFamily.id}</span>
                        {copiedId === selectedFamily.id ? (
                          <Check size={12} className="text-[#34D399]" />
                        ) : (
                          <Copy size={12} className="opacity-75" />
                        )}
                      </button>

                      {/* Motto / Bio + Edit Affordance */}
                      <div className="mt-1 flex items-center justify-center gap-2 text-xs text-[#E2E8F0]/90 font-semibold max-w-xs">
                        <span data-no-translate={selectedFamily.motto ? 'true' : undefined} className="truncate">
                          {selectedFamily.motto || 'عائلة الأحرار منورين ✨💚'}
                        </span>
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => setShowEditFamilySheet(true)}
                            aria-label="تعديل بيانات العائلة"
                            className="text-[#CBD5E1] hover:text-[#FACC15] p-1 cursor-pointer shrink-0"
                          >
                            <Edit size={14} />
                          </button>
                        )}
                      </div>

                      {/* Visitor Join / Activate Bar when not active member */}
                      {(!isMember || !isActive) && (
                        <div className="mt-3 flex items-center justify-center gap-2">
                          {!isMember ? (
                            <button
                              type="button"
                              disabled={hasPendingRequest || busyAction}
                              onClick={() => handleJoinFamily(selectedFamily)}
                              className={`h-9 px-5 rounded-full font-black text-xs shadow-lg cursor-pointer transition-all ${
                                hasPendingRequest
                                  ? 'bg-[#251C0B] border border-[#CA8A04]/60 text-[#FDE68A]'
                                  : 'bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#D97706] text-[#451A03] border border-[#FFFBEB]'
                              }`}
                            >
                              {hasPendingRequest
                                ? 'تم إرسال طلب الانضمام'
                                : selectedFamily.joinMode === 'approval'
                                ? 'طلب الانضمام للعائلة'
                                : 'انضمام للعائلة'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => handleActivateFamily(selectedFamily)}
                              className="h-9 px-5 rounded-full bg-gradient-to-b from-[#2DD4BF] to-[#0F766E] border border-[#99F6E4]/70 text-white font-black text-xs shadow-lg cursor-pointer"
                            >
                              تفعيل كعائلتي النشطة
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </section>

                  {/* -------- JADE-TEAL ORNATE FAMILY LEVEL & EXP CARD -------- */}
                  <section className="px-3.5 relative z-10">
                    <div
                      className="relative rounded-2xl p-3.5 border-2 border-[#5EEAD4]/60 shadow-[0_12px_28px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(204,251,241,0.45)] overflow-hidden"
                      style={{
                        background:
                          'linear-gradient(135deg, #134E4A 0%, #0D9488 44%, #115E59 100%)',
                      }}
                    >
                      {/* Top Center Ornamental Crest */}
                      <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-24 h-2 bg-gradient-to-r from-transparent via-[#99F6E4]/80 to-transparent rounded-b-full" />
                      {/* Corner Metal Flourishes */}
                      <span className="pointer-events-none absolute top-1 right-1 w-3 h-3 border-t-2 border-r-2 border-[#CCFBF1]/80 rounded-tr-sm" />
                      <span className="pointer-events-none absolute top-1 left-1 w-3 h-3 border-t-2 border-l-2 border-[#CCFBF1]/80 rounded-tl-sm" />
                      <span className="pointer-events-none absolute bottom-1 right-1 w-3 h-3 border-b-2 border-r-2 border-[#CCFBF1]/80 rounded-br-sm" />
                      <span className="pointer-events-none absolute bottom-1 left-1 w-3 h-3 border-b-2 border-l-2 border-[#CCFBF1]/80 rounded-bl-sm" />

                      <div className="flex items-center gap-2.5">
                        {/* Right: 3D Trophy Shield LV.X */}
                        <FamilyLevelTrophyShield
                          level={tier.level}
                          className="w-[78px] h-[78px] shrink-0 drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
                        />

                        {/* Left Info & Progress */}
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs sm:text-sm font-black text-white">
                              تجربة عائلية كاملة
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowMonthlyRankModal(true)}
                              className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#CCFBF1] hover:text-white cursor-pointer whitespace-nowrap"
                            >
                              <span>الترتيب هذا الشهر</span>
                              <ChevronLeft size={14} className="rtl-flip" />
                            </button>
                          </div>

                          {/* EXP Progress Row */}
                          <div className="flex items-center gap-2">
                            <span className="px-1.5 py-0.5 rounded bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#451A03] text-[9px] font-black shadow-xs shrink-0">
                              EXP
                            </span>

                            <div className="flex-1 h-4 rounded-full bg-[#3A270B]/90 border border-[#CA8A04]/70 relative overflow-hidden flex items-center justify-center shadow-inner">
                              <div
                                className="absolute start-0 top-0 bottom-0 rounded-full transition-all duration-500"
                                style={{
                                  width: `${tierProgressPct}%`,
                                  background:
                                    'linear-gradient(90deg, #FDE047 0%, #F59E0B 65%, #D97706 100%)',
                                }}
                              />
                              <span
                                dir="ltr"
                                className="relative z-10 text-[10px] font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] tabular-nums"
                              >
                                {totalSupport.toLocaleString('en-US')}/{targetExp.toLocaleString('en-US')}
                              </span>
                            </div>

                            <span className="text-[11px] font-black text-white tabular-nums shrink-0">
                              Lv.{tier.level}
                            </span>

                            {/* Hex Rank Badge */}
                            <button
                              type="button"
                              onClick={() => setShowMonthlyRankModal(true)}
                              title="الترتيب الشهري"
                              className="w-8 h-8 rounded-xl bg-gradient-to-b from-[#99F6E4] to-[#0F766E] border border-white/75 text-[#042F2E] font-black text-[11px] flex items-center justify-center shadow cursor-pointer tabular-nums shrink-0"
                            >
                              {monthlyRankNumber}
                            </button>
                          </div>

                          {/* User's Own Contribution */}
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#ECFEFF] tabular-nums">
                            <ClipboardList size={13} className="text-[#99F6E4] shrink-0" />
                            <span className="truncate">
                              نقاط الخبرة التي ساهمت بها:{' '}
                              <span className="text-[#FEF08A] font-black">
                                {mySupportTotal.toLocaleString('en-US')}
                              </span>
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* -------- 3-TAB BAR (الصفحة الرئيسية | مهمّة | الحالات) -------- */}
                  <nav className="mt-3 px-4 border-b border-[#3F2E12] flex items-center justify-around">
                    {(
                      [
                        { id: 'home', label: 'الصفحة الرئيسية' },
                        { id: 'missions', label: 'مهمة' },
                        { id: 'moments', label: 'الحالات' },
                      ] as const
                    ).map((t) => {
                      const active = palaceTab === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setPalaceTab(t.id)}
                          className={`relative py-3 px-3 text-sm font-black transition-colors cursor-pointer whitespace-nowrap ${
                            active ? 'text-[#FACC15]' : 'text-[#A8A29E] hover:text-[#E7D8B6]'
                          }`}
                        >
                          <span>{t.label}</span>
                          {active && (
                            <motion.span
                              layoutId="family-palace-tab-underline"
                              className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-[3px] rounded-full bg-[#FACC15] shadow-[0_0_8px_rgba(250,204,21,0.7)]"
                            />
                          )}
                        </button>
                      );
                    })}
                  </nav>

                  {/* ================= TAB 1: الصفحة الرئيسية ================= */}
                  {palaceTab === 'home' && (
                    <div className="px-3.5 pt-3.5 space-y-4">
                      {/* 1. Weekly Family Rewards Winged Banner */}
                      <WeeklyFamilyRewardsBannerCard
                        onClick={() => setShowWeeklyRewards(true)}
                      />

                      {/* 2. إعلان العائلة */}
                      <section className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h2 className="text-sm font-black text-white">إعلان العائلة</h2>
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditAnnouncement(selectedFamily.announcement || '');
                                setShowAnnouncementSheet(true);
                              }}
                              aria-label="تعديل إعلان العائلة"
                              className="p-1.5 rounded-lg text-[#B8A682] hover:text-[#FACC15] hover:bg-white/5 cursor-pointer"
                            >
                              <Edit size={16} />
                            </button>
                          )}
                        </div>
                        <div className="rounded-xl bg-[#241C0C]/95 border border-[#4A3716] px-4 py-3 text-xs font-semibold text-[#D6C39A]">
                          {selectedFamily.announcement || 'لا يوجد إعلان حتى الآن'}
                        </div>
                      </section>

                      {/* 3. توب أعضاء العائلة */}
                      <section className="space-y-2.5">
                        <h2 className="text-sm font-black text-white">توب أعضاء العائلة</h2>
                        <div className="grid grid-cols-3 gap-2.5">
                          <TopStarMemberCard
                            title="نجم كاريزما"
                            variant="charisma"
                            avatar={topCharismaMember?.avatar}
                            name={topCharismaMember?.name}
                            onClick={() => setShowMembersSheet(true)}
                          />
                          <TopStarMemberCard
                            title="نجم الثروة"
                            variant="wealth"
                            avatar={topWealthMember?.avatar}
                            name={topWealthMember?.name}
                            onClick={() => setShowMembersSheet(true)}
                          />
                          <TopStarMemberCard
                            title="نجم النشط"
                            variant="active"
                            avatar={topActiveMember?.avatar}
                            name={topActiveMember?.name}
                            onClick={() => setShowMembersSheet(true)}
                          />
                        </div>
                      </section>

                      {/* 4. قائمة الأعضاء */}
                      <section className="space-y-2.5">
                        <button
                          type="button"
                          onClick={() => setShowMembersSheet(true)}
                          className="w-full flex items-center justify-between cursor-pointer group"
                        >
                          <div className="flex items-center gap-2">
                            <h2 className="text-sm font-black text-white tabular-nums">
                              قائمة الأعضاء({sortedMembers.length}/{tier.maxMembers})
                            </h2>
                            <FamilyTagRibbonBadge
                              badge={selectedFamily.badge}
                              level={tier.level}
                            />
                          </div>
                          <ChevronLeft
                            size={18}
                            className="text-[#B8A682] group-hover:text-[#FACC15] transition-colors rtl-flip"
                          />
                        </button>

                        <div className="flex items-center gap-2.5 overflow-x-auto pb-1 scrollbar-none">
                          {sortedMembers.slice(0, 10).map((mem) => (
                            <button
                              key={mem.userId}
                              type="button"
                              onClick={() => setShowMembersSheet(true)}
                              className="relative shrink-0 cursor-pointer group"
                            >
                              <img
                                src={mem.avatar || resolveFamilyImageSrc(selectedFamily.image)}
                                alt={mem.name}
                                referrerPolicy="no-referrer"
                                className="w-12 h-12 rounded-full object-cover border-2 border-[#FACC15]/80 group-hover:scale-105 transition-transform bg-[#251C0B]"
                              />
                              {mem.role === 'owner' && (
                                <span className="absolute -bottom-0.5 -end-0.5 w-4 h-4 rounded-full bg-[#FACC15] text-[#451A03] flex items-center justify-center shadow">
                                  <Crown size={9} />
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      </section>

                      {/* 5. غرفة العائلة */}
                      <section className="space-y-2.5 pt-1">
                        <h2 className="text-sm font-black text-white">غرفة العائلة</h2>
                        <button
                          type="button"
                          onClick={() => {
                            if (ownerRoom && onEnterRoom) {
                              onEnterRoom(ownerRoom);
                            } else {
                              dispatchAppToast(
                                `غرفة مؤسس العائلة (${selectedFamily.ownerName || 'القائد'}) غير نشطة الآن`,
                                'info'
                              );
                            }
                          }}
                          className="w-full rounded-2xl bg-[#241C0C]/90 border border-[#5B441C]/80 hover:border-[#FACC15]/80 p-3 flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition-all text-start"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={familyRoomThumb}
                              alt={familyRoomTitle}
                              referrerPolicy="no-referrer"
                              className="w-14 h-14 rounded-xl object-cover border border-[#CA8A04]/70 shrink-0 bg-[#171206]"
                            />
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-1.5 text-sm font-black text-white truncate">
                                <span data-no-translate="true" className="truncate">{familyRoomTitle}</span>
                                <span className="text-xs shrink-0 inline-flex items-center">
                                  {ownerRoom?.country ? (
                                    <CountryFlagBadge value={ownerRoom.country} flagOnly />
                                  ) : (
                                    '👑'
                                  )}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px] text-[#D6C39A] font-semibold">
                                <img
                                  src={
                                    selectedFamily.ownerAvatar ||
                                    resolveFamilyImageSrc(selectedFamily.image)
                                  }
                                  alt={selectedFamily.ownerName || 'القائد'}
                                  referrerPolicy="no-referrer"
                                  className="w-4 h-4 rounded-full object-cover border border-[#FACC15]/70"
                                />
                                <span data-no-translate={selectedFamily.ownerName ? 'true' : undefined} className="truncate">
                                  {selectedFamily.ownerName || 'مؤسس العائلة'}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 text-xs font-black text-[#FACC15] shrink-0 tabular-nums">
                            <span>{Math.max(1, familyRoomListeners)}</span>
                            <Radio size={14} className="text-[#FACC15]" />
                          </div>
                        </button>
                      </section>
                    </div>
                  )}

                  {/* ================= TAB 2: مهمة & خزينة العائلة ================= */}
                  {palaceTab === 'missions' && (
                    <div className="px-3.5 pt-3.5 space-y-4">
                      {/* 1. خزينة العائلة */}
                      <section
                        onClick={() => {
                          if (isOwner) {
                            setTreasuryTargetMode('self');
                            setTreasuryRecipientId('');
                            setTreasuryAmountInput(String(treasuryAvailable));
                            setShowTreasurySheet(true);
                          } else {
                            dispatchAppToast(
                              `خزينة العائلة تجمع ${tier.treasuryCashbackPct}% من هدايا القصر ويقوم القائد بتوزيعها`,
                              'info'
                            );
                          }
                        }}
                        className="relative rounded-2xl p-3.5 bg-gradient-to-l from-[#2A1F0B] via-[#241B09] to-[#1D1507] border-2 border-[#CA8A04]/80 shadow-[0_8px_22px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(254,240,138,0.2)] flex items-center justify-between gap-3 cursor-pointer hover:border-[#FACC15] transition-all"
                      >
                        {/* Top Center Gem Flourish */}
                        <span className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#451A03] border border-[#FACC15] text-[10px] text-[#EF4444] shadow">
                          ♦
                        </span>

                        <div className="flex items-center gap-3.5 min-w-0">
                          <TreasuryChest3DArt className="w-16 h-16 shrink-0" />
                          <div className="min-w-0">
                            <h3 className="text-sm font-black text-[#FEF3C7]">خزينة العائلة</h3>
                            <div className="flex items-center gap-1.5 text-xs font-bold text-[#E7D8B6] mt-1 tabular-nums">
                              <span>الرصيد الحالي :</span>
                              <GoldCoinMedal3D className="w-4 h-4 shrink-0" />
                              <span className="text-sm font-black text-[#FACC15]">
                                {treasuryAvailable.toLocaleString('en-US')}
                              </span>
                            </div>
                            <div className="text-[10px] text-[#B8A682] mt-0.5">
                              {isOwner
                                ? `اضغط لصرف أو إهداء مكافآت الخزينة (${tier.treasuryCashbackPct}%)`
                                : `عائد خزينة مستوى ${tier.level}: ${tier.treasuryCashbackPct}%`}
                            </div>
                          </div>
                        </div>

                        <ChevronLeft size={18} className="text-[#FACC15] shrink-0 rtl-flip" />
                      </section>

                      {/* 2. Missions Ornate Box */}
                      <section className="relative rounded-2xl p-4 pt-5 bg-[#221909]/95 border-2 border-[#CA8A04]/75 shadow-[0_10px_28px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(254,240,138,0.16)] space-y-4">
                        <span className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-[#451A03] border border-[#FACC15] text-[10px] text-[#EF4444] shadow">
                          ♦
                        </span>

                        {/* Mission 1: Daily Family Check-In */}
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p
                              className={`text-xs font-bold ${
                                checkedInToday
                                  ? 'line-through text-[#8B7753]'
                                  : 'text-[#FEF3C7]'
                              }`}
                            >
                              تسجيل الدخول على الصفحة الرئيسية للعائلة ({checkedInToday ? '1/1' : '0/1'})
                            </p>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                            <span className="inline-flex items-center gap-1 text-xs font-black text-[#FACC15]">
                              <span className="px-1 py-0.5 rounded bg-[#9A3412] text-[#FDE047] text-[9px]">
                                EXP
                              </span>
                              <span>270000</span>
                            </span>
                            {isMember && !checkedInToday ? (
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => handleClaimMission('checkin')}
                                className="h-7 px-2.5 rounded-full bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#451A03] text-[11px] font-black inline-flex items-center gap-1 cursor-pointer shadow"
                              >
                                <GoldCoinMedal3D className="w-3.5 h-3.5" />
                                <span>5400</span>
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-black text-[#E7D8B6]">
                                <GoldCoinMedal3D className="w-4 h-4" />
                                <span>5400</span>
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Mission 2 */}
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-xs font-bold text-[#FEF3C7] leading-snug">
                            أدخل أي غرفة عائلية لمدة 20 دقيقة (0/20)
                          </p>
                          <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                            <span className="inline-flex items-center gap-1 text-xs font-black text-[#FACC15]">
                              <span className="px-1 py-0.5 rounded bg-[#9A3412] text-[#FDE047] text-[9px]">
                                EXP
                              </span>
                              <span>810000</span>
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs font-black text-[#E7D8B6]">
                              <GoldCoinMedal3D className="w-4 h-4" />
                              <span>5400</span>
                            </span>
                          </div>
                        </div>

                        {/* Mission 3 */}
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-xs font-bold text-[#FEF3C7] leading-snug">
                            دخول أي غرفة عائلية وقم بتشغيل الميك لمدة 10 دقيقة (0/10)
                          </p>
                          <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                            <span className="inline-flex items-center gap-1 text-xs font-black text-[#FACC15]">
                              <span className="px-1 py-0.5 rounded bg-[#9A3412] text-[#FDE047] text-[9px]">
                                EXP
                              </span>
                              <span>1350000</span>
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs font-black text-[#E7D8B6]">
                              <GoldCoinMedal3D className="w-4 h-4" />
                              <span>5400</span>
                            </span>
                          </div>
                        </div>

                        {/* Mission 4 */}
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-xs font-bold text-[#FEF3C7] leading-snug">
                            تقديم الهدية: عملة ذهبية واحدة = نقطة خبرة واحدة (تجربة الهدية العائلية * 2)
                          </p>
                          <span className="text-[11px] font-bold text-[#B8A682] shrink-0">
                            غير محدود
                          </span>
                        </div>

                        {/* Mission 5 */}
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-xs font-bold text-[#FEF3C7] leading-snug">
                            الحصول على هدية 1 عملة ذهبية = 1 نقطة خبرة (تجربة الهدية العائلية * 2)
                          </p>
                          <span className="text-[11px] font-bold text-[#B8A682] shrink-0">
                            غير محدود
                          </span>
                        </div>

                        {/* Mission 6 */}
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-xs font-bold text-[#FEF3C7] leading-snug">
                            العب اللعبة 100 قطعة ذهبية = نقطة خبرة واحدة
                          </p>
                          <span className="text-[11px] font-bold text-[#B8A682] shrink-0">
                            غير محدود
                          </span>
                        </div>
                      </section>

                      {/* 3. Personal Support Milestones (Interactive Claimable Rewards) */}
                      <section className="rounded-2xl p-4 bg-[#221909]/95 border border-[#CA8A04]/55 space-y-3">
                        <div className="flex items-center justify-between border-b border-[#4A3716] pb-2.5">
                          <div>
                            <h3 className="text-sm font-black text-[#FDE68A]">هدايا على الدعم الفردي</h3>
                            <p className="text-[11px] text-[#B8A682] mt-0.5">
                              يزداد دعمك عند إرسال الهدايا داخل غرفة مؤسس العائلة
                            </p>
                          </div>
                          <div className="text-end tabular-nums shrink-0">
                            <div className="text-sm font-black text-[#5EEAD4]">
                              {mySupportTotal.toLocaleString('en-US')}
                            </div>
                            <div className="text-[10px] text-[#B8A682]">دعمك الحالي</div>
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          {FAMILY_SUPPORT_MILESTONES.map((ms) => {
                            const unlocked = mySupportTotal >= ms.requiredSupportCoins;
                            const claimed = myClaimedMilestones.includes(ms.id);
                            const pct = Math.min(
                              100,
                              Math.round((mySupportTotal / ms.requiredSupportCoins) * 100)
                            );
                            const frameItem = ms.frameId ? getStoreFrameById(ms.frameId) : null;
                            const entranceItem = ms.entranceId
                              ? getStoreEntranceById(ms.entranceId)
                              : null;
                            const previewArt = frameItem?.previewUrl || entranceItem?.previewImage;

                            return (
                              <div
                                key={ms.id}
                                className="p-3 rounded-xl bg-[#171206] border border-[#5B441C]/70 space-y-2"
                              >
                                <div className="flex items-center justify-between gap-3">
                                  <div className="flex items-center gap-3 min-w-0">
                                    {previewArt ? (
                                      <img
                                        src={previewArt}
                                        alt={ms.title}
                                        referrerPolicy="no-referrer"
                                        className="w-11 h-11 rounded-xl object-cover border border-[#CA8A04]/70 shrink-0"
                                      />
                                    ) : (
                                      <div className="w-11 h-11 rounded-xl bg-[#3D2C0F] border border-[#FACC15]/50 text-[#FACC15] flex items-center justify-center shrink-0">
                                        <Gift size={20} />
                                      </div>
                                    )}
                                    <div className="min-w-0">
                                      <div className="text-xs font-black text-white truncate">
                                        {ms.title}
                                      </div>
                                      <div className="text-[11px] font-bold text-[#FACC15] mt-0.5">
                                        {ms.rewardSummary}
                                      </div>
                                      <div className="text-[10px] text-[#B8A682] mt-0.5 tabular-nums">
                                        {ms.subtitle} ({pct}%)
                                      </div>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    disabled={!unlocked || claimed || busyAction}
                                    onClick={() => handleClaimMilestone(ms.id)}
                                    className={`h-9 px-3 rounded-xl font-black text-xs whitespace-nowrap shrink-0 cursor-pointer ${
                                      claimed
                                        ? 'bg-[#064E3B] text-[#6EE7B7] cursor-default'
                                        : unlocked
                                        ? 'bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#451A03]'
                                        : 'bg-[#2C210C] text-[#8B7753] cursor-not-allowed'
                                    }`}
                                  >
                                    {claimed ? 'تم الاستلام ✓' : unlocked ? 'استلام' : 'مقفل'}
                                  </button>
                                </div>
                                <div className="w-full h-1.5 rounded-full bg-[#2C210C] overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      claimed || unlocked ? 'bg-[#10B981]' : 'bg-[#FACC15]'
                                    }`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>

                      {/* 4. Palace Level Tiers Overview */}
                      <section className="rounded-2xl p-4 bg-[#221909]/95 border border-[#CA8A04]/55 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-black text-[#FDE68A] flex items-center gap-1.5">
                            <Crown size={15} className="text-[#FACC15]" />
                            <span>امتيازات مستويات العائلة</span>
                          </h3>
                          <span className="text-xs font-black text-[#5EEAD4] tabular-nums">
                            Lv.{tier.level} / 5
                          </span>
                        </div>
                        <div className="divide-y divide-[#3F2E12]">
                          {FAMILY_PALACE_TIERS.map((t) => {
                            const unlocked = totalSupport >= t.minSupportCoins;
                            const isCurrent = tier.level === t.level;
                            return (
                              <div key={t.level} className="py-2.5 first:pt-1 last:pb-1 space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span
                                      className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs ${
                                        unlocked
                                          ? 'bg-[#0F766E] text-[#99F6E4]'
                                          : 'bg-[#2C210C] text-[#8B7753]'
                                      }`}
                                    >
                                      {unlocked ? <CheckCircle2 size={13} /> : <Lock size={12} />}
                                    </span>
                                    <span className="text-xs font-black text-white">
                                      {t.level}. {t.title} · سعة {t.maxMembers} · عائد {t.treasuryCashbackPct}%
                                    </span>
                                  </div>
                                  <span
                                    className={`text-[10px] font-black ${
                                      isCurrent
                                        ? 'text-[#FACC15]'
                                        : unlocked
                                        ? 'text-[#34D399]'
                                        : 'text-[#8B7753]'
                                    }`}
                                  >
                                    {isCurrent ? 'الحالي' : unlocked ? 'مفتوح' : 'مقفل'}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    </div>
                  )}

                  {/* ================= TAB 3: الحالات (MOMENTS FEED MATCHING SCREENSHOT 4) ================= */}
                  {palaceTab === 'moments' && (
                    <div className="pt-1">
                      <div className="divide-y divide-[#3A2B12]">
                        {displayMoments.map((post) => {
                          const liked = Array.isArray(post.likes) && post.likes.includes(uid);
                          const canDelete =
                            Number(post.authorId) === uid || isOwner;
                          return (
                            <article key={post.id} className="px-4 py-4 space-y-3">
                              {/* Top Metadata Row */}
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-xs font-bold text-[#E7D8B6] tabular-nums">
                                    {formatMomentTimestamp(post.ts)}
                                  </span>
                                  {post.authorName && (
                                    <span data-no-translate="true" className="text-[11px] font-bold text-[#B8A682] truncate">
                                      · {post.authorName}
                                    </span>
                                  )}
                                </div>
                                {canDelete && !post.id.startsWith('founding_') && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMoment(post.id)}
                                    aria-label="حذف الحالة"
                                    className="w-8 h-8 rounded-full text-[#B8A682] hover:text-[#F87171] hover:bg-white/5 flex items-center justify-center cursor-pointer"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                )}
                              </div>

                              {/* Post Body */}
                              <p data-no-translate="true" className="text-sm font-bold text-white leading-relaxed text-start">
                                {post.text}
                              </p>

                              {/* Bottom Action Bar: Like (Right), Comment (Mid-Right), Gift (Left) */}
                              <div className="flex items-center justify-between pt-1">
                                <div className="flex items-center gap-6">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleMomentLike(post.id)}
                                    className={`inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer transition-colors ${
                                      liked ? 'text-[#FACC15]' : 'text-[#A8A29E] hover:text-white'
                                    }`}
                                  >
                                    <svg
                                      width="17"
                                      height="17"
                                      viewBox="0 0 24 24"
                                      fill={liked ? 'currentColor' : 'none'}
                                      stroke="currentColor"
                                      strokeWidth="2"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      aria-hidden="true"
                                    >
                                      <path d="M7 10v12" />
                                      <path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" />
                                    </svg>
                                    {(post.likes?.length || 0) > 0 && (
                                      <span className="tabular-nums">{post.likes.length}</span>
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => setActiveCommentMomentId(post.id)}
                                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A8A29E] hover:text-white cursor-pointer"
                                  >
                                    <MessageCircle size={17} />
                                    {(post.comments?.length || 0) > 0 && (
                                      <span className="tabular-nums">{post.comments.length}</span>
                                    )}
                                  </button>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => {
                                    if (ownerRoom && onEnterRoom) {
                                      onEnterRoom(ownerRoom);
                                    } else {
                                      setPalaceTab('missions');
                                    }
                                  }}
                                  aria-label="إرسال هدية"
                                  className="p-1.5 rounded-lg text-[#FACC15] hover:bg-white/5 cursor-pointer"
                                >
                                  <Gift size={18} />
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>

                      <div className="py-6 text-center text-xs font-semibold text-[#8B7753]">
                        تم تحميل جميع المحتويات
                      </div>
                    </div>
                  )}
                </div>

                {/* Floating Emerald Quatrefoil + Button (Bottom Left matching Screenshots 1 & 2) */}
                {(palaceTab === 'home' || palaceTab === 'moments') && (
                  <div className="fixed bottom-6 end-4 z-40">
                    <FloatingEmeraldPlusButton
                      onClick={() => {
                        if (isMember) {
                          setShowPostMomentSheet(true);
                        } else {
                          handleJoinFamily(selectedFamily);
                        }
                      }}
                    />
                  </div>
                )}

                {/* -------- SUB-SCREEN: مكافآت العائلية الأسبوعية -------- */}
                <FamilyWeeklyRewardsView
                  isOpen={showWeeklyRewards}
                  onClose={() => setShowWeeklyRewards(false)}
                  family={selectedFamily}
                  families={families}
                  currentUser={currentUser}
                />

                {/* Family Ranking full-screen view is mounted at the top level below */}

                {/* -------- MODAL: MEMBERS & JOIN REQUESTS SHEET -------- */}
                <AnimatePresence>
                  {showMembersSheet && (
                    <SwipeBottomSheet
                      isOpen={showMembersSheet}
                      onClose={() => setShowMembersSheet(false)}
                      showHandle
                      overlayClassName="fixed inset-0 z-[150] flex items-end sm:items-center justify-center p-0 sm:p-4"
                      backdropClassName="fixed inset-0 bg-black/78"
                      sheetClassName="relative z-10 w-full max-w-md max-h-[85vh] bg-[#1F1708] border border-[#CA8A04]/70 rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden"
                    >
                        <div className="px-4 py-3.5 border-b border-[#4A3716] flex items-center justify-between">
                          <h3 className="text-sm font-black text-[#FDE047] flex items-center gap-2">
                            <Users size={16} />
                            <span>
                              أعضاء العائلة ({sortedMembers.length}/{tier.maxMembers})
                            </span>
                          </h3>
                          <button
                            type="button"
                            onClick={() => setShowMembersSheet(false)}
                            className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"
                          >
                            <X size={16} />
                          </button>
                        </div>

                        <div
                          style={{ paddingBottom: 'calc(1rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                          className="flex-1 overflow-y-auto p-4 sm:!pb-4 space-y-4 scrollbar-none"
                        >
                          {/* Pending Join Requests (Owner Only) */}
                          {isOwner && (selectedFamily.joinRequests?.length || 0) > 0 && (
                            <div className="space-y-2 pb-3 border-b border-[#4A3716]">
                              <div className="text-xs font-black text-[#5EEAD4] flex items-center gap-1.5">
                                <UserCheck size={14} />
                                <span>طلبات الانضمام المعلقة ({selectedFamily.joinRequests?.length})</span>
                              </div>
                              {selectedFamily.joinRequests!.map((reqItem) => (
                                <div
                                  key={reqItem.userId}
                                  className="p-2.5 rounded-xl bg-[#291E09] border border-[#926B28]/60 flex items-center justify-between gap-2"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <img
                                      src={reqItem.avatar}
                                      alt={reqItem.name}
                                      referrerPolicy="no-referrer"
                                      className="w-9 h-9 rounded-full object-cover border border-[#FACC15]/60"
                                    />
                                    <div className="min-w-0">
                                      <div className="text-xs font-black text-white truncate">
                                        {reqItem.name}
                                      </div>
                                      <div className="mt-0.5">
                                        <IdBadgeChip id={reqItem.userId} size="xs" variant="dark" />
                                      </div>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      disabled={busyAction}
                                      onClick={() =>
                                        handleRespondJoinRequest(reqItem.userId, 'approve')
                                      }
                                      className="h-8 px-2.5 rounded-lg bg-[#059669] text-white font-black text-[11px] cursor-pointer"
                                    >
                                      قبول
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyAction}
                                      onClick={() =>
                                        handleRespondJoinRequest(reqItem.userId, 'reject')
                                      }
                                      className="h-8 px-2.5 rounded-lg bg-[#3A2B12] text-[#D6C39A] font-black text-[11px] cursor-pointer"
                                    >
                                      رفض
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Members List */}
                          <div className="divide-y divide-[#3A2B12]">
                            {sortedMembers.map((mem, idx) => (
                              <div
                                key={mem.userId}
                                className="py-2.5 flex items-center justify-between gap-3"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <span className="w-5 text-center text-xs font-black text-[#FACC15] tabular-nums shrink-0">
                                    {idx + 1}
                                  </span>
                                  <img
                                    src={mem.avatar || resolveFamilyImageSrc(selectedFamily.image)}
                                    alt={mem.name}
                                    referrerPolicy="no-referrer"
                                    className="w-11 h-11 rounded-full object-cover border border-[#FACC15]/70 shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <div className="text-xs font-black text-white truncate flex items-center gap-1.5">
                                      <span className="truncate">{mem.name}</span>
                                      {mem.role === 'owner' && (
                                        <span className="text-[10px] text-[#FACC15]">· رئيس العائلة</span>
                                      )}
                                    </div>
                                    <div className="text-[11px] text-[#B8A682] font-semibold mt-0.5 tabular-nums">
                                      المساهمة: {(mem.supportCoins || 0).toLocaleString('en-US')} EXP
                                    </div>
                                  </div>
                                </div>

                                {isOwner && mem.userId !== uid && (
                                  <button
                                    type="button"
                                    disabled={busyAction}
                                    onClick={() => handleRemoveMember(mem.userId)}
                                    className="h-8 px-2.5 rounded-lg bg-red-950/70 border border-red-500/40 text-red-300 font-bold text-[11px] flex items-center gap-1 shrink-0 cursor-pointer"
                                  >
                                    <UserMinus size={12} />
                                    <span>إزالة</span>
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                    </SwipeBottomSheet>
                  )}
                </AnimatePresence>

                {/* -------- MODAL: QUICK EDIT ANNOUNCEMENT (OWNER) -------- */}
                <AnimatePresence>
                  {showAnnouncementSheet && isOwner && (
                    <div
                      className="fixed inset-0 z-[150] bg-black/78 flex items-end sm:items-center justify-center p-0 sm:p-4"
                      onClick={() => setShowAnnouncementSheet(false)}
                    >
                      <motion.form
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        transition={{ type: 'spring', damping: 28, stiffness: 320 }}
                        onSubmit={handleSaveAnnouncementOnly}
                        onClick={(e) => e.stopPropagation()}
                        style={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                        className="w-full max-w-md bg-[#1F1708] border border-[#CA8A04]/75 rounded-t-3xl sm:rounded-3xl p-5 sm:!pb-5 space-y-3.5 text-start shadow-2xl"
                      >
                        <div className="flex items-center justify-between border-b border-[#4A3716] pb-2.5">
                          <h3 className="text-sm font-black text-[#FDE047]">تحديث إعلان العائلة</h3>
                          <button
                            type="button"
                            onClick={() => setShowAnnouncementSheet(false)}
                            className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"
                          >
                            <X size={16} />
                          </button>
                        </div>
                        <textarea
                          value={editAnnouncement}
                          onChange={(e) => setEditAnnouncement(e.target.value)}
                          maxLength={260}
                          rows={3}
                          placeholder="اكتب إعلان العائلة لأعضائك..."
                          className="w-full p-3 rounded-xl bg-[#171206] border border-[#785925]/70 text-xs font-semibold text-white outline-none focus:border-[#FACC15] resize-none"
                        />
                        <button
                          type="submit"
                          disabled={busyAction}
                          className="w-full h-11 rounded-xl bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#451A03] font-black text-xs cursor-pointer"
                        >
                          {busyAction ? 'جاري الحفظ...' : 'حفظ الإعلان'}
                        </button>
                      </motion.form>
                    </div>
                  )}
                </AnimatePresence>

                {/* -------- MODAL: EDIT FULL FAMILY DETAILS (OWNER) -------- */}
                <AnimatePresence>
                  {showEditFamilySheet && isOwner && (
                    <div
                      className="fixed inset-0 z-[150] bg-black/78 flex items-end sm:items-center justify-center p-0 sm:p-4"
                      onClick={() => setShowEditFamilySheet(false)}
                    >
                      <motion.form
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        transition={{ type: 'spring', damping: 28, stiffness: 320 }}
                        onSubmit={handleSaveFamilyUpdates}
                        onClick={(e) => e.stopPropagation()}
                        style={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                        className="w-full max-w-md max-h-[88dvh] overflow-y-auto bg-[#1F1708] border border-[#CA8A04]/75 rounded-t-3xl sm:rounded-3xl p-5 sm:!pb-5 space-y-3.5 text-start shadow-2xl scrollbar-none"
                      >
                        <div className="flex items-center justify-between border-b border-[#4A3716] pb-2.5">
                          <h3 className="text-sm font-black text-[#FDE047] flex items-center gap-1.5">
                            <Settings size={16} />
                            <span>إعدادات وتعديل بيانات العائلة</span>
                          </h3>
                          <button
                            type="button"
                            onClick={() => setShowEditFamilySheet(false)}
                            className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"
                          >
                            <X size={16} />
                          </button>
                        </div>

                        <div className="flex items-center gap-3">
                          <img
                            src={resolveFamilyImageSrc(editImage || selectedFamily.image)}
                            alt={selectedFamily.name}
                            referrerPolicy="no-referrer"
                            className="w-16 h-16 rounded-2xl object-cover border-2 border-[#FACC15] shrink-0"
                          />
                          <button
                            type="button"
                            onClick={() => editFileInputRef.current?.click()}
                            className="h-10 px-4 rounded-xl bg-[#3D2C0F] border border-[#CA8A04]/70 text-[#FDE68A] font-black text-xs flex items-center gap-1.5 cursor-pointer"
                          >
                            <Upload size={14} />
                            <span>تغيير صورة العائلة</span>
                          </button>
                          <input
                            ref={editFileInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handlePickImageFile(e, 'edit')}
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#FDE68A] mb-1">
                            اسم العائلة
                          </label>
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            maxLength={32}
                            className="w-full h-11 px-3 rounded-xl bg-[#171206] border border-[#785925]/70 text-xs font-bold text-white outline-none focus:border-[#FACC15]"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-xs font-bold text-[#FDE68A] mb-1">
                              شارة العائلة
                            </label>
                            <input
                              type="text"
                              value={editBadge}
                              onChange={(e) => setEditBadge(e.target.value)}
                              maxLength={12}
                              className="w-full h-11 px-3 rounded-xl bg-[#171206] border border-[#785925]/70 text-xs font-black text-[#5EEAD4] outline-none focus:border-[#FACC15]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-[#FDE68A] mb-1">
                              سياسة الانضمام
                            </label>
                            <select
                              value={editJoinMode}
                              onChange={(e) =>
                                setEditJoinMode(
                                  e.target.value === 'approval' ? 'approval' : 'open'
                                )
                              }
                              className="w-full h-11 px-3 rounded-xl bg-[#171206] border border-[#785925]/70 text-xs font-bold text-white outline-none focus:border-[#FACC15]"
                            >
                              <option value="open">انضمام مباشر</option>
                              <option value="approval">بموافقة القائد</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#FDE68A] mb-1">
                            وصف العائلة (تحت الاسم)
                          </label>
                          <input
                            type="text"
                            value={editMotto}
                            onChange={(e) => setEditMotto(e.target.value)}
                            maxLength={160}
                            className="w-full h-11 px-3 rounded-xl bg-[#171206] border border-[#785925]/70 text-xs font-semibold text-white outline-none focus:border-[#FACC15]"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#FDE68A] mb-1">
                            إعلان العائلة
                          </label>
                          <textarea
                            value={editAnnouncement}
                            onChange={(e) => setEditAnnouncement(e.target.value)}
                            maxLength={260}
                            rows={2}
                            className="w-full p-3 rounded-xl bg-[#171206] border border-[#785925]/70 text-xs font-semibold text-white outline-none focus:border-[#FACC15] resize-none"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={busyAction}
                          className="w-full h-11 rounded-xl bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#451A03] font-black text-xs cursor-pointer"
                        >
                          {busyAction ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                        </button>
                      </motion.form>
                    </div>
                  )}
                </AnimatePresence>

                {/* -------- MODAL: NEW STATUS MOMENT COMPOSER (+ BUTTON) -------- */}
                <AnimatePresence>
                  {showPostMomentSheet && (
                    <div
                      className="fixed inset-0 z-[150] bg-black/78 flex items-end sm:items-center justify-center p-0 sm:p-4"
                      onClick={() => setShowPostMomentSheet(false)}
                    >
                      <motion.form
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        transition={{ type: 'spring', damping: 28, stiffness: 320 }}
                        onSubmit={handlePostMoment}
                        onClick={(e) => e.stopPropagation()}
                        style={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                        className="w-full max-w-md bg-[#1F1708] border border-[#CA8A04]/75 rounded-t-3xl sm:rounded-3xl p-5 sm:!pb-5 space-y-3.5 text-start shadow-2xl"
                      >
                        <div className="flex items-center justify-between border-b border-[#4A3716] pb-2.5">
                          <h3 className="text-sm font-black text-[#FDE047]">نشر حالة جديدة في العائلة</h3>
                          <button
                            type="button"
                            onClick={() => setShowPostMomentSheet(false)}
                            className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"
                          >
                            <X size={16} />
                          </button>
                        </div>
                        <textarea
                          value={newMomentText}
                          onChange={(e) => setNewMomentText(e.target.value)}
                          maxLength={320}
                          rows={3}
                          placeholder="شارك لحظة أو رسالة مع أفراد العائلة..."
                          className="w-full p-3 rounded-xl bg-[#171206] border border-[#785925]/70 text-xs font-semibold text-white outline-none focus:border-[#FACC15] resize-none"
                        />
                        <button
                          type="submit"
                          disabled={busyAction}
                          className="w-full h-11 rounded-xl bg-gradient-to-b from-[#34D399] to-[#059669] border border-[#FEF08A]/70 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Send size={14} />
                          <span>{busyAction ? 'جاري النشر...' : 'نشر الحالة'}</span>
                        </button>
                      </motion.form>
                    </div>
                  )}
                </AnimatePresence>

                {/* -------- MODAL: MOMENT COMMENTS SHEET -------- */}
                <AnimatePresence>
                  {activeCommentMoment && (
                    <div
                      className="fixed inset-0 z-[150] bg-black/78 flex items-end sm:items-center justify-center p-0 sm:p-4"
                      onClick={() => setActiveCommentMomentId(null)}
                    >
                      <motion.div
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        transition={{ type: 'spring', damping: 28, stiffness: 320 }}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md max-h-[75vh] bg-[#1F1708] border border-[#CA8A04]/75 rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
                      >
                        <div className="px-4 py-3 border-b border-[#4A3716] flex items-center justify-between">
                          <h3 className="text-sm font-black text-[#FDE047]">
                            التعليقات ({activeCommentMoment.comments?.length || 0})
                          </h3>
                          <button
                            type="button"
                            onClick={() => setActiveCommentMomentId(null)}
                            className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"
                          >
                            <X size={16} />
                          </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 scrollbar-none">
                          {(!activeCommentMoment.comments ||
                            activeCommentMoment.comments.length === 0) ? (
                            <p className="text-center text-xs text-[#8B7753] py-6">
                              لا توجد تعليقات حتى الآن. كن أول من يعلق!
                            </p>
                          ) : (
                            activeCommentMoment.comments.map((c) => (
                              <div
                                key={c.id}
                                className="p-2.5 rounded-xl bg-[#171206] border border-[#4A3716] space-y-1"
                              >
                                <div data-no-translate="true" className="text-[11px] font-black text-[#FACC15]">
                                  {c.userName}
                                </div>
                                <div data-no-translate="true" className="text-xs text-white font-semibold">{c.text}</div>
                              </div>
                            ))
                          )}
                        </div>

                        <form
                          onSubmit={handleAddMomentComment}
                          style={{ paddingBottom: 'calc(0.75rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                          className="p-3 sm:!pb-3 border-t border-[#4A3716] flex items-center gap-2 bg-[#171206]"
                        >
                          <input
                            type="text"
                            value={newCommentText}
                            onChange={(e) => setNewCommentText(e.target.value)}
                            maxLength={180}
                            placeholder="اكتب تعليقاً..."
                            className="flex-1 h-10 px-3 rounded-xl bg-[#251C0B] border border-[#785925]/70 text-xs text-white outline-none focus:border-[#FACC15]"
                          />
                          <button
                            type="submit"
                            disabled={busyAction || !newCommentText.trim()}
                            className="h-10 px-4 rounded-xl bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#451A03] font-black text-xs cursor-pointer"
                          >
                            إرسال
                          </button>
                        </form>
                      </motion.div>
                    </div>
                  )}
                </AnimatePresence>

                {/* -------- MODAL: TREASURY WITHDRAW SHEET (OWNER ONLY) -------- */}
                <AnimatePresence>
                  {showTreasurySheet && isOwner && (
                    <div
                      className="fixed inset-0 z-[150] bg-black/78 flex items-end sm:items-center justify-center p-0 sm:p-4"
                      onClick={() => setShowTreasurySheet(false)}
                    >
                      <motion.form
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        transition={{ type: 'spring', damping: 28, stiffness: 320 }}
                        onSubmit={handleClaimTreasury}
                        onClick={(e) => e.stopPropagation()}
                        style={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                        className="bg-[#1F1708] border border-[#CA8A04]/80 w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 sm:!pb-5 space-y-4 text-start shadow-2xl"
                      >
                        <div className="flex items-center justify-between border-b border-[#4A3716] pb-3">
                          <h3 className="text-sm font-black text-[#FDE047]">
                            صرف من خزينة العائلة
                          </h3>
                          <button
                            type="button"
                            onClick={() => setShowTreasurySheet(false)}
                            className="w-9 h-9 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"
                          >
                            <X size={16} />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setTreasuryTargetMode('self')}
                            className={`h-10 rounded-xl text-xs font-black cursor-pointer ${
                              treasuryTargetMode === 'self'
                                ? 'bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#451A03]'
                                : 'bg-[#291E09] text-[#D6C39A]'
                            }`}
                          >
                            لحسابي الشخصي
                          </button>
                          <button
                            type="button"
                            onClick={() => setTreasuryTargetMode('member')}
                            className={`h-10 rounded-xl text-xs font-black cursor-pointer ${
                              treasuryTargetMode === 'member'
                                ? 'bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#451A03]'
                                : 'bg-[#291E09] text-[#D6C39A]'
                            }`}
                          >
                            إهداء لعضو (ID)
                          </button>
                        </div>

                        {treasuryTargetMode === 'member' && (
                          <div>
                            <label className="block text-xs font-bold text-[#FDE68A] mb-1">
                              معرف العضو المستلم (User ID)
                            </label>
                            <input
                              type="text"
                              value={treasuryRecipientId}
                              onChange={(e) => setTreasuryRecipientId(e.target.value)}
                              placeholder="أدخل رقم آيدي العضو..."
                              className="w-full h-11 px-3 rounded-xl bg-[#171206] border border-[#785925]/70 text-xs font-bold text-white tabular-nums outline-none focus:border-[#FACC15]"
                            />
                          </div>
                        )}

                        <div>
                          <label className="block text-xs font-bold text-[#FDE68A] mb-1">
                            الكمية (المتاح: {treasuryAvailable.toLocaleString('en-US')})
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={treasuryAvailable}
                            value={treasuryAmountInput}
                            onChange={(e) => setTreasuryAmountInput(e.target.value)}
                            className="w-full h-11 px-3 rounded-xl bg-[#171206] border border-[#785925]/70 text-sm font-black text-[#FACC15] tabular-nums outline-none focus:border-[#FACC15]"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={busyAction || treasuryAvailable <= 0}
                          className="w-full h-12 rounded-xl bg-gradient-to-b from-[#FEF08A] to-[#D97706] text-[#451A03] font-black text-sm cursor-pointer disabled:opacity-50"
                        >
                          {busyAction ? 'جاري الصرف...' : 'تأكيد الصرف'}
                        </button>
                      </motion.form>
                    </div>
                  )}
                </AnimatePresence>

                {/* -------- MODAL: ⋮ OPTIONS MENU SHEET -------- */}
                <AnimatePresence>
                  {showMoreMenu && (
                    <SwipeBottomSheet
                      isOpen={showMoreMenu}
                      onClose={() => setShowMoreMenu(false)}
                      showHandle
                      overlayClassName="fixed inset-0 z-[150] flex items-end sm:items-center justify-center p-0 sm:p-4"
                      backdropClassName="fixed inset-0 bg-black/78"
                      sheetStyle={{ paddingBottom: 'calc(1rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                      sheetClassName="relative z-10 w-full max-w-md bg-[#1F1708] border border-[#CA8A04]/75 rounded-t-3xl sm:rounded-3xl px-4 pt-2 sm:!pb-4 space-y-2 text-start max-h-[85dvh] overflow-y-auto"
                    >
                        <div className="text-center text-xs font-black text-[#B8A682] pb-2 border-b border-[#4A3716]">
                          خيارات {selectedFamily.name}
                        </div>

                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowMoreMenu(false);
                              setShowEditFamilySheet(true);
                            }}
                            className="w-full h-11 px-3.5 rounded-xl bg-[#291E09] text-white font-bold text-xs flex items-center justify-between cursor-pointer"
                          >
                            <span>تعديل بيانات وإعدادات العائلة</span>
                            <Settings size={16} className="text-[#FACC15]" />
                          </button>
                        )}

                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowMoreMenu(false);
                              setShowMembersSheet(true);
                            }}
                            className="w-full h-11 px-3.5 rounded-xl bg-[#291E09] text-white font-bold text-xs flex items-center justify-between cursor-pointer"
                          >
                            <span>
                              إدارة الأعضاء وطلبات الانضمام ({selectedFamily.joinRequests?.length || 0})
                            </span>
                            <UserCheck size={16} className="text-[#5EEAD4]" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setShowMoreMenu(false);
                            setShowMonthlyRankModal(true);
                          }}
                          className="w-full h-11 px-3.5 rounded-xl bg-[#291E09] text-white font-bold text-xs flex items-center justify-between cursor-pointer"
                        >
                          <span>ترتيب وتصنيف العائلات</span>
                          <Trophy size={16} className="text-[#FACC15]" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setShowMoreMenu(false);
                            setViewMode('home');
                          }}
                          className="w-full h-11 px-3.5 rounded-xl bg-[#291E09] text-white font-bold text-xs flex items-center justify-between cursor-pointer"
                        >
                          <span>استكشاف جميع العائلات والقصور</span>
                          <Search size={16} className="text-[#FACC15]" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setShowMoreMenu(false);
                            setViewMode('create');
                          }}
                          className="w-full h-11 px-3.5 rounded-xl bg-[#291E09] text-white font-bold text-xs flex items-center justify-between cursor-pointer"
                        >
                          <span>تأسيس عائلة جديدة</span>
                          <Plus size={16} className="text-[#34D399]" />
                        </button>

                        {isMember && !isActive && (
                          <button
                            type="button"
                            onClick={() => handleActivateFamily(selectedFamily)}
                            className="w-full h-11 px-3.5 rounded-xl bg-[#0F766E]/40 border border-[#5EEAD4]/50 text-[#99F6E4] font-black text-xs flex items-center justify-between cursor-pointer"
                          >
                            <span>تفعيل كعائلتي النشطة في البروفايل</span>
                            <Check size={16} />
                          </button>
                        )}

                        {isMember && !isOwner && (
                          <button
                            type="button"
                            onClick={() => handleLeaveFamily(selectedFamily)}
                            className="w-full h-11 px-3.5 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 font-black text-xs flex items-center justify-between cursor-pointer"
                          >
                            <span>مغادرة العائلة</span>
                            <LogOut size={16} />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setShowMoreMenu(false)}
                          className="w-full h-11 rounded-xl bg-[#171206] text-[#B8A682] font-bold text-xs cursor-pointer"
                        >
                          إلغاء
                        </button>
                    </SwipeBottomSheet>
                  )}
                </AnimatePresence>

                {/* -------- MODAL: ? HELP RULES -------- */}
                <AnimatePresence>
                  {showHelpModal && (
                    <div
                      className="fixed inset-0 z-[150] bg-black/78 flex items-center justify-center p-4"
                      onClick={() => setShowHelpModal(false)}
                    >
                      <motion.div
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 16 }}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-sm rounded-3xl bg-[#1F1708] border border-[#CA8A04]/75 p-5 space-y-3 text-start shadow-2xl"
                      >
                        <div className="flex items-center justify-between border-b border-[#4A3716] pb-2.5">
                          <h3 className="text-sm font-black text-[#FDE047]">دليل نظام العائلة</h3>
                          <button
                            type="button"
                            onClick={() => setShowHelpModal(false)}
                            className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"
                          >
                            <X size={16} />
                          </button>
                        </div>
                        <ul className="space-y-2 text-xs text-[#E7D8B6] leading-relaxed">
                          <li>· تزداد نقاط الخبرة العائلية (EXP) تلقائياً عند إرسال الهدايا داخل غرفة مؤسس العائلة أو إتمام المهام اليومية.</li>
                          <li>· ترتقي العائلة عبر 5 مستويات لزيادة سعة الأعضاء حتى 400 عضو ورفع عائد خزينة العائلة حتى 12%.</li>
                          <li>· تشارك العائلة في سباق «مكافآت العائلية الأسبوعية» للفوز بالأوسمة والكوينز والإطارات الحصرية.</li>
                        </ul>
                      </motion.div>
                    </div>
                  )}
                </AnimatePresence>
              </div>
            );
          })()}

          {/* -------- FULL-SCREEN: ترتيب العائلات (شهر | أسبوع | مستوى) -------- */}
          <FamilyRankingView
            isOpen={showMonthlyRankModal}
            onClose={() => {
              if (openedDirectlyToRanking) {
                setShowMonthlyRankModal(false);
                setOpenedDirectlyToRanking(false);
                onClose();
              } else {
                setShowMonthlyRankModal(false);
              }
            }}
            families={families}
            currentUser={currentUser}
            rooms={rooms}
            registeredUsers={registeredUsers}
            onSelectFamily={(famId) => {
              setSelectedFamilyId(famId);
              setPalaceTab('home');
              setViewMode('detail');
              setOpenedDirectlyToRanking(false);
              setShowMonthlyRankModal(false);
            }}
            onCreateFamily={() => {
              setOpenedDirectlyToRanking(false);
              setShowMonthlyRankModal(false);
              setViewMode('create');
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
};
