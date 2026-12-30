import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronRight,
  Heart,
  Search,
  Check,
  X,
  MessageSquare,
  Trash2,
  Loader2,
  Bell,
  Plus,
  Users,
} from 'lucide-react';
import type {
  User,
  RelationshipType,
  UserRelationship,
  RelationshipRequest,
  RelationshipUserSnapshot,
} from '../types';
import { SvgaPlayerBox, preloadSvgaEntity } from './SvgaPlayerBox.tsx';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';
import {
  CpGenderFramedAvatar,
  RelationshipRingArt,
  HeartRingBoxShowcase,
  CpCupidHeroBackdrop,
  CpSweetheartMedalArt,
  RELATIONSHIP_RING_SVGA_MAP,
  RELATIONSHIP_PERK_SVGA_MAP,
  RING_CATALOG_BY_TYPE,
  RELATIONSHIP_ENVELOPE_SVGA_URL,
  RELATIONSHIP_ENVELOPE_REVEAL_SVGA_URL,
  type RingCatalogOption,
} from './RelationshipVisuals.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

export interface RelationshipModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User;
  relationships: UserRelationship[];
  relationshipRequests: RelationshipRequest[];
  registeredUsers: Array<{ user?: User }>;
  followedUserIds?: number[];
  onRelationshipsUpdated: (
    relationships: UserRelationship[],
    requests: RelationshipRequest[]
  ) => void;
  onInviteEnvelopeDelivered?: (payload: { chatUser: any; message: any }) => void;
  onInviteStatusUpdated?: (update: {
    requestId: string;
    status: 'accepted' | 'rejected' | 'cancelled';
    otherUserId: number;
  }) => void;
  onOpenUserProfile?: (user: any) => void;
  onOpenChatWithUser?: (userId: number) => void;
}

const RELATIONSHIP_RING_META: Record<
  RelationshipType,
  {
    ringName: string;
    label: string;
    shortLabel: string;
    sheetTitle: string;
    sheetSubtitle: string;
    ringSheetSubtitle: string;
    celebrationSvga: string;
    accentColor: string;
  }
> = {
  cp: {
    ringName: 'خاتم السي بي',
    label: 'ثنائي الحب (CP)',
    shortLabel: 'سي بي (CP)',
    sheetTitle: 'دعوة',
    sheetSubtitle: 'يمكن دعوة أصدقاء متابعين وعزاب',
    ringSheetSubtitle: 'القبول خلال 24 ساعة لتصبح CP',
    celebrationSvga: RELATIONSHIP_RING_SVGA_MAP.cp.celebrationUrl,
    accentColor: '#BE185D',
  },
  bestie: {
    ringName: 'خاتم الصداقة',
    label: 'صديق مقرب',
    shortLabel: 'صداقة',
    sheetTitle: 'دعوة صداقة',
    sheetSubtitle: 'يمكن دعوة أصدقاء متابعين لبعضهم البعض — خاتم الصداقة',
    ringSheetSubtitle: 'القبول خلال 24 ساعة لتصبح صديقاً مقرباً',
    celebrationSvga: RELATIONSHIP_RING_SVGA_MAP.bestie.celebrationUrl,
    accentColor: '#0284C7',
  },
  sisterhood: {
    ringName: 'خاتم الأخوة',
    label: 'الأخوة والوفاء',
    shortLabel: 'أخوة',
    sheetTitle: 'دعوة أخوة',
    sheetSubtitle: 'يمكن دعوة أصدقاء متابعين لبعضهم البعض — خاتم الأخوة',
    ringSheetSubtitle: 'القبول خلال 24 ساعة لتوثيق رابطة الأخوة',
    celebrationSvga: RELATIONSHIP_RING_SVGA_MAP.sisterhood.celebrationUrl,
    accentColor: '#7C3AED',
  },
};

interface ExclusivePerkItem {
  id: 'ring' | 'avatarFrame' | 'nameplate' | 'medal';
  title: string;
  shortTitle: string;
  description: string;
  svgaUrl: string;
}

const EXCLUSIVE_PERKS: ExclusivePerkItem[] = [
  {
    id: 'ring',
    title: 'خاتم',
    shortTitle: 'خاتم',
    description: 'خاتم CP ماسي متحرك يوثّق ارتباطكما ويظهر في الدعوة والملف الشخصي.',
    svgaUrl: RELATIONSHIP_PERK_SVGA_MAP.ring,
  },
  {
    id: 'avatarFrame',
    title: 'الصورة الرمزية',
    shortTitle: 'الصورة الرم...',
    description: 'إطار CP مميز وخالٍ من النصوص لثنائي الـ CP في الغرف والملفات.',
    svgaUrl: RELATIONSHIP_PERK_SVGA_MAP.avatarFrame,
  },
  {
    id: 'nameplate',
    title: 'شريط الـ CP',
    shortTitle: 'شريط الـ CP',
    description: 'شريط دعم CP يظهر في أعلى الغرفة الصوتية عند إرسال هدية قوية لشريكك.',
    svgaUrl: RELATIONSHIP_PERK_SVGA_MAP.nameplate,
  },
  {
    id: 'medal',
    title: 'ميدالية',
    shortTitle: 'ميدالية',
    description: 'ميدالية شرف خاصة وميدالية قلب مضيئة تظهر بين مقعديكما عند الجلوس معاً في الغرفة الصوتية.',
    svgaUrl: RELATIONSHIP_PERK_SVGA_MAP.medal,
  },
];

const AFFINITY_LEVEL_THRESHOLDS = [
  0, 300, 1000, 3000, 8000, 20000, 50000, 120000, 300000, 750000,
];

const AFFINITY_LEVEL_TITLES = [
  'بداية المودة',
  'ألفة قريبة',
  'رباط الصدق',
  'مودة راسخة',
  'عهد الوفاء',
  'توأم الروح',
  'نور القصر',
  'رفقة ذهبية',
  'ميثاق الملوك',
  'عهد الخلود',
];

function computeAffinityLevel(points: number) {
  const safePts = Math.max(0, Math.floor(points || 0));
  let level = 1;
  for (let i = 0; i < AFFINITY_LEVEL_THRESHOLDS.length; i++) {
    if (safePts >= AFFINITY_LEVEL_THRESHOLDS[i]) {
      level = i + 1;
    }
  }
  const currentMin = AFFINITY_LEVEL_THRESHOLDS[level - 1] ?? 0;
  const nextThreshold =
    level < AFFINITY_LEVEL_THRESHOLDS.length
      ? AFFINITY_LEVEL_THRESHOLDS[level]
      : null;
  const progressPercent =
    nextThreshold === null
      ? 100
      : Math.min(
          100,
          Math.max(
            4,
            Math.round(
              ((safePts - currentMin) / Math.max(1, nextThreshold - currentMin)) * 100
            )
          )
        );
  const title = AFFINITY_LEVEL_TITLES[level - 1] || AFFINITY_LEVEL_TITLES[0];
  return { level, title, points: safePts, nextThreshold, progressPercent };
}

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatRelativeTimeAr(timestamp?: number): string {
  if (!timestamp || !Number.isFinite(timestamp)) return 'حديثاً';
  const diffMs = Math.max(0, Date.now() - timestamp);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'الآن';
  if (mins < 60) return `منذ ${mins} د`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `منذ ${hours} س`;
  const days = Math.floor(hours / 24);
  return `منذ ${days} يوم`;
}

export const RelationshipModal: React.FC<RelationshipModalProps> = ({
  isOpen,
  onClose,
  user,
  relationships,
  relationshipRequests,
  registeredUsers,
  followedUserIds = [],
  onRelationshipsUpdated,
  onInviteEnvelopeDelivered,
  onInviteStatusUpdated,
  onOpenUserProfile,
  onOpenChatWithUser,
}) => {
  const { dir } = useAppI18n();
  const selfId = Number(user.id || 0);
  const selfGender: 'ذكر' | 'أنثى' = user.gender === 'أنثى' ? 'أنثى' : 'ذكر';

  const [showInviteSheet, setShowInviteSheet] = useState(false);
  const [inviteFlowType, setInviteFlowType] = useState<RelationshipType>('cp');
  const [selectedTargetUser, setSelectedTargetUser] = useState<User | null>(null);
  const [selectedRingOption, setSelectedRingOption] = useState<RingCatalogOption>(
    RING_CATALOG_BY_TYPE.cp[2]
  );

  const [showRequestsSheet, setShowRequestsSheet] = useState(false);
  const [showBondsSheet, setShowBondsSheet] = useState(false);
  const [perkPreview, setPerkPreview] = useState<ExclusivePerkItem | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirmDissolveId, setConfirmDissolveId] = useState<string | null>(null);
  const [celebrationEffect, setCelebrationEffect] = useState<{
    key: number;
    svgaUrl: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; kind: 'ok' | 'err' } | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setShowInviteSheet(false);
      setSelectedTargetUser(null);
      setShowRequestsSheet(false);
      setShowBondsSheet(false);
      setPerkPreview(null);
      return;
    }
    preloadSvgaEntity(RELATIONSHIP_PERK_SVGA_MAP.cupidAura);
    preloadSvgaEntity(RELATIONSHIP_PERK_SVGA_MAP.ring);
    preloadSvgaEntity(RELATIONSHIP_PERK_SVGA_MAP.avatarFrame);
    preloadSvgaEntity(RELATIONSHIP_PERK_SVGA_MAP.nameplate);
    preloadSvgaEntity(RELATIONSHIP_ENVELOPE_SVGA_URL);
    preloadSvgaEntity(RELATIONSHIP_ENVELOPE_REVEAL_SVGA_URL);
    preloadSvgaEntity(RELATIONSHIP_RING_SVGA_MAP.cp.celebrationUrl);
    RING_CATALOG_BY_TYPE.cp.forEach((r) => preloadSvgaEntity(r.svgaUrl));
    RING_CATALOG_BY_TYPE.bestie.forEach((r) => preloadSvgaEntity(r.svgaUrl));
    RING_CATALOG_BY_TYPE.sisterhood.forEach((r) => preloadSvgaEntity(r.svgaUrl));
  }, [isOpen]);

  const openInviteFlow = (type: RelationshipType) => {
    setInviteFlowType(type);
    const catalog = RING_CATALOG_BY_TYPE[type] || RING_CATALOG_BY_TYPE.cp;
    setSelectedRingOption(type === 'cp' ? catalog[catalog.length - 1] : catalog[0]);
    setSelectedTargetUser(null);
    setShowRequestsSheet(false);
    setShowBondsSheet(false);
    setSearchQuery('');
    setNoteInput('');
    setShowInviteSheet(true);
  };

  const openSendRingForTarget = (target: User) => {
    const catalog = RING_CATALOG_BY_TYPE[inviteFlowType] || RING_CATALOG_BY_TYPE.cp;
    setSelectedRingOption(inviteFlowType === 'cp' ? catalog[catalog.length - 1] : catalog[0]);
    setSelectedTargetUser(target);
    setNoteInput('');
  };

  const triggerCelebration = (type: RelationshipType) => {
    setCelebrationEffect({
      key: Date.now(),
      svgaUrl:
        RELATIONSHIP_RING_META[type]?.celebrationSvga ||
        RELATIONSHIP_RING_SVGA_MAP.cp.celebrationUrl,
    });
  };

  const showNotice = (text: string, kind: 'ok' | 'err') => {
    setFeedback({ text, kind });
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  };

  const myRelationships = useMemo(() => {
    return (Array.isArray(relationships) ? relationships : []).filter(
      (r) =>
        Number(r?.userA?.userId) === selfId || Number(r?.userB?.userId) === selfId
    );
  }, [relationships, selfId]);

  const cpRelationship = useMemo(
    () => myRelationships.find((r) => r.type === 'cp') || null,
    [myRelationships]
  );

  const otherRelationships = useMemo(
    () => myRelationships.filter((r) => r.type !== 'cp'),
    [myRelationships]
  );

  const cpHolderUserIds = useMemo(() => {
    const set = new Set<number>();
    (Array.isArray(relationships) ? relationships : []).forEach((r) => {
      if (r.type === 'cp') {
        const a = Number(r.userA?.userId);
        const b = Number(r.userB?.userId);
        if (a) set.add(a);
        if (b) set.add(b);
      }
    });
    return set;
  }, [relationships]);

  const incomingRequests = useMemo(() => {
    return (Array.isArray(relationshipRequests) ? relationshipRequests : []).filter(
      (req) => req.status === 'pending' && Number(req.toUser?.userId) === selfId
    );
  }, [relationshipRequests, selfId]);

  const outgoingRequests = useMemo(() => {
    return (Array.isArray(relationshipRequests) ? relationshipRequests : []).filter(
      (req) => req.status === 'pending' && Number(req.fromUser?.userId) === selfId
    );
  }, [relationshipRequests, selfId]);

  const totalPendingCount = incomingRequests.length + outgoingRequests.length;

  const bondedUserIds = useMemo(() => {
    const set = new Set<number>();
    myRelationships.forEach((rel) => {
      const a = Number(rel.userA?.userId);
      const b = Number(rel.userB?.userId);
      if (a && a !== selfId) set.add(a);
      if (b && b !== selfId) set.add(b);
    });
    return set;
  }, [myRelationships, selfId]);

  const pendingUserIds = useMemo(() => {
    const set = new Set<number>();
    incomingRequests.forEach((req) => set.add(Number(req.fromUser?.userId)));
    outgoingRequests.forEach((req) => set.add(Number(req.toUser?.userId)));
    return set;
  }, [incomingRequests, outgoingRequests]);

  const resolveSnapshotGender = (
    userId: number,
    fallbackGender?: 'ذكر' | 'أنثى'
  ): 'ذكر' | 'أنثى' => {
    const liveUser = registeredUsers.find(
      (entry) => Number(entry?.user?.id) === Number(userId)
    )?.user;
    if (liveUser?.gender === 'أنثى' || liveUser?.gender === 'ذكر') {
      return liveUser.gender;
    }
    if (fallbackGender === 'أنثى' || fallbackGender === 'ذكر') {
      return fallbackGender;
    }
    return 'ذكر';
  };

  const resolvePartnerSnapshot = (rel: UserRelationship): RelationshipUserSnapshot => {
    const raw = Number(rel.userA?.userId) === selfId ? rel.userB : rel.userA;
    const liveUser = registeredUsers.find(
      (entry) => Number(entry?.user?.id) === Number(raw.userId)
    )?.user;
    if (!liveUser) {
      return {
        ...raw,
        gender: resolveSnapshotGender(raw.userId, raw.gender),
      };
    }
    return {
      userId: Number(liveUser.id),
      name: liveUser.name || raw.name,
      avatar: liveUser.avatar || raw.avatar,
      level: liveUser.wealthLevel || liveUser.level || raw.level,
      vipLevel: liveUser.vipLevel || raw.vipLevel || 0,
      equippedFrameId: liveUser.equippedFrameId ?? raw.equippedFrameId ?? null,
      gender: resolveSnapshotGender(Number(liveUser.id), liveUser.gender || raw.gender),
    };
  };

  const mutualFriends = useMemo(() => {
    const followingSet = new Set<number>(
      [
        ...(Array.isArray(followedUserIds) ? followedUserIds : []),
        ...(Array.isArray(user.followingIds) ? user.followingIds : []),
      ]
        .map(Number)
        .filter((id) => Number.isFinite(id) && id > 0 && id !== selfId)
    );
    const followerSet = new Set<number>(
      (Array.isArray(user.followerIds) ? user.followerIds : [])
        .map(Number)
        .filter((id) => Number.isFinite(id) && id > 0 && id !== selfId)
    );
    (Array.isArray(registeredUsers) ? registeredUsers : []).forEach((entry) => {
      const u = entry?.user;
      if (!u) return;
      const uid = Number(u.id);
      if (
        uid > 0 &&
        uid !== selfId &&
        Array.isArray(u.followingIds) &&
        u.followingIds.map(Number).includes(selfId)
      ) {
        followerSet.add(uid);
      }
    });

    const mutualIds = new Set<number>();
    followingSet.forEach((uid) => {
      if (followerSet.has(uid)) mutualIds.add(uid);
    });

    return (Array.isArray(registeredUsers) ? registeredUsers : [])
      .map((e) => e?.user)
      .filter((u): u is User => Boolean(u && Number(u.id) > 0 && mutualIds.has(Number(u.id))))
      .sort(
        (a, b) =>
          Number(b.wealthLevel || b.level || 1) - Number(a.wealthLevel || a.level || 1)
      );
  }, [registeredUsers, selfId, followedUserIds, user.followingIds, user.followerIds]);

  const candidateFriends = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list =
      inviteFlowType === 'cp'
        ? mutualFriends.filter((u) => !cpHolderUserIds.has(Number(u.id)))
        : mutualFriends;
    if (!q) return list;
    return list.filter(
      (u) =>
        String(u.id).includes(q) ||
        String(u.name || '').toLowerCase().includes(q)
    );
  }, [mutualFriends, searchQuery, inviteFlowType, cpHolderUserIds]);

  const handleConfirmSendRing = async () => {
    if (!selectedTargetUser || busyKey) return;
    const targetUser = selectedTargetUser;
    setBusyKey(`req-${targetUser.id}`);
    try {
      const res = await fetch('/api/relationships/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fromUserId: selfId,
          toUserId: Number(targetUser.id),
          type: inviteFlowType,
          note: noteInput.trim(),
          ringName: selectedRingOption.subtitle || RELATIONSHIP_RING_META[inviteFlowType].ringName,
          ringSvgaUrl: selectedRingOption.svgaUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice(data.error || 'تعذر إرسال ظرف الدعوة', 'err');
        return;
      }
      if (Array.isArray(data.relationships) && Array.isArray(data.relationshipRequests)) {
        onRelationshipsUpdated(data.relationships, data.relationshipRequests);
      }
      if (data.inviteMessage && data.otherUser && onInviteEnvelopeDelivered) {
        onInviteEnvelopeDelivered({
          chatUser: data.otherUser,
          message: data.inviteMessage,
        });
      }
      setNoteInput('');
      setSelectedTargetUser(null);
      setShowInviteSheet(false);
      triggerCelebration(inviteFlowType);
      showNotice(
        `تم إرسال ${selectedRingOption.subtitle || RELATIONSHIP_RING_META[inviteFlowType].ringName} إلى ${targetUser.name} في ظرف على الخاص`,
        'ok'
      );
    } catch {
      showNotice('تعذر الاتصال بالخادم', 'err');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRespondRequest = async (
    requestId: string,
    action: 'accept' | 'reject' | 'cancel',
    reqType: RelationshipType = 'cp'
  ) => {
    if (busyKey) return;
    setBusyKey(`resp-${requestId}`);
    try {
      const res = await fetch('/api/relationships/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId,
          userId: selfId,
          action,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice(data.error || 'تعذر تنفيذ الإجراء', 'err');
        return;
      }
      if (Array.isArray(data.relationships) && Array.isArray(data.relationshipRequests)) {
        onRelationshipsUpdated(data.relationships, data.relationshipRequests);
      }
      if (data.inviteStatusUpdate && onInviteStatusUpdated) {
        onInviteStatusUpdated(data.inviteStatusUpdate);
      }
      if (action === 'accept') {
        setShowRequestsSheet(false);
        triggerCelebration(reqType);
        showNotice('تم توثيق العلاقة بالخاتم بنجاح', 'ok');
      } else if (action === 'reject') {
        showNotice('تم رفض الدعوة', 'ok');
      } else {
        showNotice('تم سحب الدعوة', 'ok');
      }
    } catch {
      showNotice('تعذر الاتصال بالخادم', 'err');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDailyGreet = async (rel: UserRelationship) => {
    if (busyKey) return;
    setBusyKey(`greet-${rel.id}`);
    try {
      const res = await fetch('/api/relationships/greet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          relationshipId: rel.id,
          userId: selfId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice(data.error || 'تعذر تسجيل التحية اليومية', 'err');
        return;
      }
      if (Array.isArray(data.relationships)) {
        onRelationshipsUpdated(data.relationships, relationshipRequests);
      }
      triggerCelebration(rel.type);
      showNotice('تم تسجيل تحية المودة اليومية (+100 نقطة)', 'ok');
    } catch {
      showNotice('تعذر الاتصال بالخادم', 'err');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDissolve = async (relationshipId: string) => {
    if (busyKey) return;
    setBusyKey(`dissolve-${relationshipId}`);
    try {
      const res = await fetch('/api/relationships/dissolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          relationshipId,
          userId: selfId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotice(data.error || 'تعذر إنهاء العلاقة', 'err');
        return;
      }
      if (Array.isArray(data.relationships) && Array.isArray(data.relationshipRequests)) {
        onRelationshipsUpdated(data.relationships, data.relationshipRequests);
      }
      setConfirmDissolveId(null);
      showNotice('تم إنهاء العلاقة', 'ok');
    } catch {
      showNotice('تعذر الاتصال بالخادم', 'err');
    } finally {
      setBusyKey(null);
    }
  };

  const openPartnerProfile = (partnerId: number, snapshot: RelationshipUserSnapshot) => {
    if (!onOpenUserProfile) return;
    const found = registeredUsers.find(
      (e) => Number(e?.user?.id) === Number(partnerId)
    )?.user;
    onClose();
    onOpenUserProfile(
      found || {
        id: partnerId,
        name: snapshot.name,
        avatar: snapshot.avatar,
        level: snapshot.level,
        vipLevel: snapshot.vipLevel || 0,
        equippedFrameId: snapshot.equippedFrameId || null,
      }
    );
  };

  if (!isOpen) return null;

  const todayKey = getTodayDateKey();
  const activeFlowMeta = RELATIONSHIP_RING_META[inviteFlowType];
  const activeFlowCatalog = RING_CATALOG_BY_TYPE[inviteFlowType] || RING_CATALOG_BY_TYPE.cp;

  return (
    <AnimatePresence>
      <motion.div
        key="relationship-full-modal"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ type: 'tween', duration: 0.14, ease: 'easeOut' }}
        className="fixed inset-0 z-[130] flex flex-col font-sans select-none overflow-hidden gpu-layer"
        style={{
          background:
            'linear-gradient(180deg, #F592D0 0%, #FBAFE1 40%, #FDCDEE 74%, #FFE5F5 100%)',
        }}
        dir={dir}
      >
        {/* Subtle Halftone Dot Matrix across Upper Backdrop (matches Reference Screenshot 1) */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[56%] pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle, rgba(255,255,255,0.22) 3.5px, transparent 4px)',
            backgroundSize: '15px 15px',
            WebkitMaskImage:
              'linear-gradient(180deg, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.5) 65%, transparent 100%)',
            maskImage:
              'linear-gradient(180deg, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.5) 65%, transparent 100%)',
          }}
        />

        {/* Celebration SVGA Overlay */}
        {celebrationEffect && (
          <div className="fixed inset-0 z-[190] pointer-events-none flex items-center justify-center">
            <SvgaPlayerBox
              key={celebrationEffect.key}
              svgaUrl={celebrationEffect.svgaUrl}
              loops={1}
              clearsAfterStop={true}
              onFinished={() => setCelebrationEffect(null)}
              className="w-72 h-72 sm:w-80 sm:h-80"
            />
          </div>
        )}

        {/* TOP BAR ("بداية الصفحة"): Back Arrow + Small Compact Friendship / Brotherhood / Requests Dock */}
        <header
          style={{ paddingTop: 'calc(0.55rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
          className="relative z-20 px-4 pb-1 flex items-center justify-between gap-2 shrink-0"
        >
          <button
            type="button"
            onClick={onClose}
            className="w-11 h-11 -ms-2 rounded-full flex items-center justify-center text-[#3D0628] hover:bg-white/25 active:scale-95 transition-all cursor-pointer shrink-0"
            aria-label="رجوع"
          >
            <ChevronRight size={24} className="stroke-[2.4] rtl-flip" />
          </button>

          {/* Compact Start-of-Page Controls for Friendship Ring, Brotherhood Ring, & Inbox */}
          <div className="flex items-center gap-1 bg-white/75 border border-white/80 rounded-full p-1 shadow-[0_4px_14px_rgba(122,24,87,0.08)]">
            <button
              type="button"
              onClick={() => openInviteFlow('bestie')}
              className="min-h-[36px] px-2.5 rounded-full hover:bg-white/75 active:scale-95 transition-all cursor-pointer inline-flex items-center gap-1.5 text-[#58103D] text-[11px] font-black whitespace-nowrap"
              title="دعوة شارة الصداقة"
            >
              <RelationshipRingArt variant="bestie" size={24} />
              <span>صداقة</span>
            </button>

            <span className="w-[1px] h-4 bg-[#831843]/15" aria-hidden="true" />

            <button
              type="button"
              onClick={() => openInviteFlow('sisterhood')}
              className="min-h-[36px] px-2.5 rounded-full hover:bg-white/75 active:scale-95 transition-all cursor-pointer inline-flex items-center gap-1.5 text-[#58103D] text-[11px] font-black whitespace-nowrap"
              title="دعوة شارة الأخوة"
            >
              <RelationshipRingArt variant="sisterhood" size={24} />
              <span>أخوة</span>
            </button>

            {otherRelationships.length > 0 && (
              <>
                <span className="w-[1px] h-4 bg-[#831843]/15" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => setShowBondsSheet(true)}
                  className="min-h-[36px] px-2.5 rounded-full hover:bg-white/75 active:scale-95 transition-all cursor-pointer inline-flex items-center gap-1 text-[#58103D] text-[11px] font-black whitespace-nowrap tabular-nums"
                  title="روابط الصداقة والأخوة"
                >
                  <Users size={13} />
                  <span>{otherRelationships.length}</span>
                </button>
              </>
            )}

            <span className="w-[1px] h-4 bg-[#831843]/15" aria-hidden="true" />

            <button
              type="button"
              onClick={() => setShowRequestsSheet(true)}
              className="relative w-9 h-9 rounded-full hover:bg-white/75 active:scale-95 transition-all cursor-pointer flex items-center justify-center text-[#58103D]"
              aria-label="الطلبات"
              title="الطلبات"
            >
              <Bell size={15} className="stroke-[2.3]" />
              {totalPendingCount > 0 && (
                <span className="absolute -top-0.5 -left-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-600 border border-white text-white text-[9px] font-black flex items-center justify-center tabular-nums">
                  {totalPendingCount > 99 ? '99+' : totalPendingCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Inline Feedback Toast */}
        {feedback && (
          <div className="relative z-20 px-4 pt-1 max-w-md mx-auto w-full shrink-0">
            <div
              role="status"
              className={`px-3.5 py-2.5 rounded-2xl text-xs font-bold flex items-center justify-between gap-2 border shadow-sm ${
                feedback.kind === 'ok'
                  ? 'bg-white/90 border-emerald-200 text-emerald-800'
                  : 'bg-white/95 border-rose-200 text-rose-700'
              }`}
            >
              <span className="leading-snug">{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="w-7 h-7 rounded-full flex items-center justify-center text-current opacity-75 hover:opacity-100 cursor-pointer shrink-0"
                aria-label="إغلاق التنبيه"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        )}

        {/* MAIN CP STAGE */}
        <main
          style={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
          className="relative z-10 flex-1 flex flex-col justify-between px-5 pt-2 pb-5 max-w-md mx-auto w-full overflow-y-auto no-scrollbar"
        >
          {!cpRelationship ? (
            /* STATE A: إنشاء CP (Matches Reference Screenshot 1) */
            <>
              <div className="text-center pt-1 shrink-0">
                <h1 className="text-[32px] font-black text-[#690546] tracking-tight leading-tight">
                  إنشاء CP
                </h1>
                <p className="text-[15px] font-semibold text-[#7A1857] mt-1">
                  كوّن CP لتحصل على مزايا حصرية
                </p>
              </div>

              {/* Center SVGA Cupid Hero */}
              <div className="my-auto py-2 flex items-center justify-center">
                <CpCupidHeroBackdrop />
              </div>

              {/* Exclusive Perks + Primary CTA */}
              <div className="space-y-5 shrink-0">
                <div className="space-y-3">
                  {/* Divider: —— مزايا حصرية —— */}
                  <div className="flex items-center gap-3 px-6">
                    <span className="h-[1px] flex-1 bg-[#B84C8B]/30" />
                    <span className="text-sm font-bold text-[#7A1857] whitespace-nowrap">
                      مزايا حصرية
                    </span>
                    <span className="h-[1px] flex-1 bg-[#B84C8B]/30" />
                  </div>

                  {/* 4 Exclusive Perks SVGA Cards */}
                  <div className="grid grid-cols-4 gap-2">
                    {EXCLUSIVE_PERKS.map((perk) => (
                      <button
                        key={perk.id}
                        type="button"
                        onClick={() => setPerkPreview(perk)}
                        className="rounded-2xl bg-white/30 hover:bg-white/48 border border-white/40 px-1.5 py-2.5 flex flex-col items-center justify-between gap-1.5 min-h-[104px] transition-all active:scale-95 cursor-pointer"
                      >
                        <div
                          className={`${
                            perk.id === 'nameplate' ? 'w-full h-14' : 'w-14 h-14'
                          } flex items-center justify-center overflow-hidden`}
                        >
                          {perk.id === 'medal' ? (
                            <CpSweetheartMedalArt size={52} />
                          ) : (
                            <SvgaPlayerBox
                              svgaUrl={perk.svgaUrl}
                              loops={0}
                              className={perk.id === 'nameplate' ? 'w-full h-12' : 'w-14 h-14'}
                            />
                          )}
                        </div>
                        <span className="text-[11px] font-bold text-[#690546] truncate w-full text-center">
                          {perk.shortTitle}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Bottom Black Pill CTA: دعوة CP + (+ Avatar) */}
                <button
                  type="button"
                  onClick={() => openInviteFlow('cp')}
                  className="w-full h-[54px] rounded-full bg-[#09090C] hover:bg-[#16161C] text-white shadow-[0_12px_28px_rgba(9,9,12,0.24)] flex items-center justify-center gap-3 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <span className="text-[16px] font-black tracking-tight">دعوة CP</span>
                  <span className="relative flex items-center" dir="ltr">
                    <span className="w-8 h-8 rounded-full bg-white/25 border border-white/35 flex items-center justify-center z-10">
                      <Plus size={16} className="text-white stroke-[2.5]" />
                    </span>
                    <img
                      src={user.avatar}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full object-cover border border-white/45 -ml-2.5 bg-[#261128]"
                    />
                  </span>
                </button>
              </div>
            </>
          ) : (
            /* STATE B: Active CP Couple Stage (in cohesive Pink Halftone Theme + Blue/Pink Text-Free Frames) */
            (() => {
              const partner = resolvePartnerSnapshot(cpRelationship);
              const affinity = computeAffinityLevel(cpRelationship.affinityPoints);
              const daysTogether = Math.max(
                1,
                Math.floor(
                  (Date.now() - cpRelationship.createdAt) / (24 * 60 * 60 * 1000)
                ) + 1
              );
              const greetedToday =
                cpRelationship.lastGreetByUserId?.[String(selfId)] === todayKey;

              return (
                <div className="space-y-5 py-2 flex-1 flex flex-col justify-center">
                  <div className="text-center">
                    <h1 className="text-[28px] font-black text-[#690546] tracking-tight">
                      ثنائي الحب (CP)
                    </h1>
                    <p className="text-xs font-bold text-[#7A1857] mt-0.5 tabular-nums">
                      LV.{affinity.level} · {affinity.title} · منذ {daysTogether} يوم
                    </p>
                  </div>

                  {/* Active Couple Glass Stage */}
                  <section className="rounded-3xl bg-white/80 border border-white/85 p-4 shadow-[0_14px_34px_rgba(122,24,87,0.14)] space-y-4">
                    <div className="flex items-center justify-between gap-1 py-2">
                      <div className="flex flex-col items-center min-w-0 flex-1">
                        <CpGenderFramedAvatar
                          src={user.avatar}
                          name={user.name}
                          gender={selfGender}
                          size={58}
                        />
                        <span className="text-xs font-black text-[#58103D] mt-1 truncate max-w-full">
                          {user.name}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => triggerCelebration('cp')}
                        className="flex flex-col items-center shrink-0 px-1 cursor-pointer active:scale-95 transition-transform"
                        title="عرض بريق الخاتم"
                      >
                        <RelationshipRingArt variant="cp" size={56} />
                        <span className="text-xs font-black text-[#9D174D] mt-1 tabular-nums">
                          {affinity.points.toLocaleString('en-US')}
                        </span>
                        <span className="text-[10px] font-bold text-[#7A1857]">
                          نقطة مودة
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openPartnerProfile(partner.userId, partner)}
                        className="flex flex-col items-center min-w-0 flex-1 cursor-pointer active:scale-95 transition-transform"
                      >
                        <CpGenderFramedAvatar
                          src={partner.avatar}
                          name={partner.name}
                          gender={partner.gender}
                          size={58}
                        />
                        <span className="text-xs font-black text-[#58103D] mt-1 truncate max-w-full">
                          {partner.name}
                        </span>
                      </button>
                    </div>

                    <div className="space-y-1.5 bg-white/55 rounded-2xl p-3 border border-white/70">
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#690546] tabular-nums">
                        <span>مقياس المودة المشترك</span>
                        <span>
                          {affinity.nextThreshold !== null
                            ? `${affinity.points.toLocaleString('en-US')} / ${affinity.nextThreshold.toLocaleString('en-US')}`
                            : 'أسمى مراتب الحب'}
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-[#FBCFE8] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#DB2777] via-[#F43F5E] to-[#F59E0B] transition-all duration-300"
                          style={{ width: `${affinity.progressPercent}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={greetedToday || busyKey === `greet-${cpRelationship.id}`}
                        onClick={() => handleDailyGreet(cpRelationship)}
                        className={`flex-1 min-h-[46px] px-3 rounded-full text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                          greetedToday
                            ? 'bg-white/60 text-[#7A1857]/70 cursor-default'
                            : 'bg-[#09090C] text-white hover:bg-[#18181F] active:scale-95 shadow-md'
                        }`}
                      >
                        {busyKey === `greet-${cpRelationship.id}` ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Heart size={14} className="fill-current" />
                        )}
                        <span>{greetedToday ? 'تمت تحية اليوم' : 'تحية مودة +100'}</span>
                      </button>

                      {onOpenChatWithUser && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenChatWithUser(partner.userId);
                          }}
                          className="min-h-[46px] px-4 rounded-full bg-white/80 hover:bg-white text-[#690546] text-xs font-black flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <MessageSquare size={14} />
                          <span>محادثة</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDissolveId((prev) =>
                            prev === cpRelationship.id ? null : cpRelationship.id
                          )
                        }
                        className="w-11 h-11 rounded-full bg-white/65 hover:bg-rose-100 text-rose-700 flex items-center justify-center active:scale-95 transition-all cursor-pointer shrink-0"
                        aria-label="إنهاء علاقة الـ CP"
                        title="إنهاء العلاقة"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>

                    {confirmDissolveId === cpRelationship.id && (
                      <div className="p-3 rounded-2xl bg-white/90 border border-rose-200 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#690546]">
                          تأكيد إنهاء علاقة الـ CP؟
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleDissolve(cpRelationship.id)}
                            disabled={busyKey === `dissolve-${cpRelationship.id}`}
                            className="min-h-[38px] px-3 rounded-full bg-rose-600 text-white text-xs font-black cursor-pointer whitespace-nowrap"
                          >
                            تأكيد
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDissolveId(null)}
                            className="min-h-[38px] px-3 rounded-full bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer whitespace-nowrap"
                          >
                            تراجع
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                </div>
              );
            })()
          )}
        </main>

        {/* SHEET 1: MUTUAL FRIENDS INVITE SHEET ("دعوة" — Matches Reference Screenshot 2) */}
        <AnimatePresence>
          {showInviteSheet && !selectedTargetUser && (
            <SwipeBottomSheet
              isOpen={showInviteSheet && !selectedTargetUser}
              onClose={() => setShowInviteSheet(false)}
              showHandle
              headerDragHeight={72}
              overlayClassName="fixed inset-0 z-[150] flex items-end justify-center"
              backdropClassName="fixed inset-0 bg-black/50"
              sheetClassName="relative z-10 w-full max-w-md bg-white rounded-t-[28px] max-h-[76dvh] flex flex-col overflow-hidden"
            >
                {/* Sheet Header: Close + Centered Title */}
                <div className="px-5 pt-4 pb-2 flex items-center justify-between shrink-0">
                  <div className="w-10" aria-hidden="true" />
                  <h2 className="text-[17px] font-black text-[#111827]">
                    {activeFlowMeta.sheetTitle}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowInviteSheet(false)}
                    className="w-10 h-10 rounded-full bg-[#F3F4F6] hover:bg-[#E5E7EB] flex items-center justify-center text-[#111827] cursor-pointer active:scale-95 transition-transform"
                    aria-label="إغلاق"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Subtitle matching Reference Screenshot 2 */}
                <div className="px-5 pb-3 text-start shrink-0 space-y-2.5">
                  <p className="text-[13px] font-medium text-[#71717A]">
                    {activeFlowMeta.sheetSubtitle}
                  </p>

                  {mutualFriends.length > 6 && (
                    <div className="relative">
                      <Search
                        size={14}
                        className="absolute start-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] pointer-events-none"
                      />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="ابحث بالاسم أو رقم الـ ID..."
                        className="w-full h-10 ps-9 pe-8 rounded-full bg-[#F3F4F6] text-xs font-bold text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-pink-300"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="w-7 h-7 rounded-full absolute end-1.5 top-1/2 -translate-y-1/2 flex items-center justify-center text-[#9CA3AF] hover:text-[#111827] cursor-pointer"
                          aria-label="مسح البحث"
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Mutual Followers Rows */}
                <div
                  style={{ paddingBottom: 'calc(1.5rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                  className="flex-1 overflow-y-auto px-5 divide-y divide-[#F1F1F5] no-scrollbar"
                >
                  {candidateFriends.length === 0 ? (
                    <div className="py-10 text-center space-y-2">
                      <div className="w-12 h-12 mx-auto rounded-full bg-pink-50 flex items-center justify-center text-pink-500">
                        <Heart size={22} />
                      </div>
                      <div className="text-sm font-black text-[#111827]">
                        {mutualFriends.length === 0
                          ? 'لا يوجد أصدقاء متابعون لبعضهم بعد'
                          : 'لا يوجد أصدقاء متاحون مطابقون الآن'}
                      </div>
                      <p className="text-xs text-[#71717A] max-w-xs mx-auto leading-relaxed">
                        عندما تتابع صديقاً ويتابعك بالمقابل سيظهر هنا تلقائياً لتتمكن من إرسال الدعوة له.
                      </p>
                    </div>
                  ) : (
                    candidateFriends.map((candidate) => {
                      const uid = Number(candidate.id);
                      const isBonded = bondedUserIds.has(uid);
                      const isPending = pendingUserIds.has(uid);

                      return (
                        <div
                          key={uid}
                          className="py-3.5 flex items-center justify-between gap-3"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              openPartnerProfile(uid, {
                                userId: uid,
                                name: candidate.name,
                                avatar: candidate.avatar,
                                level: candidate.wealthLevel || candidate.level || 1,
                                vipLevel: candidate.vipLevel || 0,
                                equippedFrameId: candidate.equippedFrameId || null,
                                gender: candidate.gender,
                              })
                            }
                            className="flex items-center gap-3 min-w-0 flex-1 text-start cursor-pointer"
                          >
                            <img
                              src={candidate.avatar}
                              alt={candidate.name}
                              referrerPolicy="no-referrer"
                              className="w-12 h-12 rounded-full object-cover border border-[#EFEFF4] shrink-0 bg-slate-100"
                            />
                            <div className="min-w-0">
                              <div data-no-translate="true" className="text-[15px] font-bold text-[#111827] truncate">
                                {candidate.name}
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            disabled={isBonded || isPending}
                            onClick={() => openSendRingForTarget(candidate)}
                            className={`min-h-[40px] px-5 rounded-full text-xs font-bold transition-all shrink-0 whitespace-nowrap ${
                              isBonded
                                ? 'bg-[#F3F4F6] text-[#9CA3AF] cursor-default'
                                : isPending
                                ? 'bg-amber-50 text-amber-700 cursor-default'
                                : 'bg-[#F3F4F6] hover:bg-pink-100 text-[#111827] hover:text-[#690546] active:scale-95 cursor-pointer'
                            }`}
                          >
                            {isBonded ? 'مرتبط' : isPending ? 'معلق' : 'دعوة'}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
            </SwipeBottomSheet>
          )}
        </AnimatePresence>

        {/* SHEET 2: SEND RING SHEET ("إرسال خاتم" — Matches Reference Screenshot 3) */}
        <AnimatePresence>
          {showInviteSheet && selectedTargetUser && (
            <SwipeBottomSheet
              isOpen={Boolean(showInviteSheet && selectedTargetUser)}
              onClose={() => setSelectedTargetUser(null)}
              headerDragHeight={150}
              overlayClassName="fixed inset-0 z-[165] flex items-end justify-center"
              backdropClassName="fixed inset-0 bg-black/80"
              sheetClassName="relative z-10 w-full max-w-md pt-20"
            >
                {/* Protruding Top Center Heart Ring Box + Animated SVGA Ring */}
                <div className="absolute left-1/2 top-0 -translate-x-1/2 z-30 pointer-events-none">
                  <HeartRingBoxShowcase
                    ringSvgaUrl={selectedRingOption.svgaUrl}
                    variant={inviteFlowType}
                  />
                </div>

                {/* Pink Scalloped-Arch Card */}
                <div
                  style={{
                    background:
                      'linear-gradient(180deg, #FF8AD0 0%, #FFB0DF 48%, #FFD6EF 100%)',
                    paddingBottom: 'calc(1.5rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))',
                  }}
                  className="relative rounded-t-[44px] border-t-[3px] border-[#FDE68A] shadow-[0_-12px_40px_rgba(255,138,208,0.35)] px-5 pt-20 pb-6 overflow-hidden"
                >
                  {/* Halftone Dots inside Pink Ring Sheet */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-56 pointer-events-none"
                    style={{
                      backgroundImage:
                        'radial-gradient(circle, rgba(255,255,255,0.22) 3.5px, transparent 4px)',
                      backgroundSize: '15px 15px',
                      WebkitMaskImage:
                        'linear-gradient(180deg, rgba(0,0,0,0.85) 0%, transparent 100%)',
                      maskImage:
                        'linear-gradient(180deg, rgba(0,0,0,0.85) 0%, transparent 100%)',
                    }}
                  />

                  {/* Close X Button */}
                  <button
                    type="button"
                    onClick={() => setSelectedTargetUser(null)}
                    className="absolute top-5 left-5 z-20 w-9 h-9 rounded-full bg-black/15 hover:bg-black/25 text-white flex items-center justify-center cursor-pointer active:scale-95 transition-all"
                    aria-label="إغلاق إرسال الخاتم"
                  >
                    <X size={18} />
                  </button>

                  {/* Title & Subtitle */}
                  <div className="relative z-10 text-center space-y-1.5">
                    <h2 className="text-[26px] font-black text-[#690546] leading-tight">
                      إرسال خاتم
                    </h2>
                    <p className="text-[14px] font-bold text-[#7A1857]">
                      {activeFlowMeta.ringSheetSubtitle}
                    </p>
                    <div className="text-xs font-bold text-[#831843]/85">
                      إلى: {selectedTargetUser.name}
                    </div>
                  </div>

                  {/* 3 SVGA Ring Cards Side by Side */}
                  <div className="relative z-10 grid grid-cols-3 gap-2.5 mt-5">
                    {activeFlowCatalog.map((ring) => {
                      const isSelected = selectedRingOption.id === ring.id;
                      return (
                        <button
                          key={ring.id}
                          type="button"
                          onClick={() => setSelectedRingOption(ring)}
                          className={`rounded-2xl p-2.5 flex flex-col items-center justify-between gap-2 transition-all cursor-pointer active:scale-95 ${
                            isSelected
                              ? 'bg-white/35 border-2 border-[#FDE047] shadow-[0_8px_20px_rgba(250,204,21,0.28)]'
                              : 'bg-white/22 border border-white/40 hover:bg-white/30'
                          }`}
                        >
                          <div className="w-16 h-16 flex items-center justify-center">
                            <RelationshipRingArt
                              variant={inviteFlowType}
                              svgaUrlOverride={ring.svgaUrl}
                              size={62}
                            />
                          </div>
                          <div className="text-center w-full space-y-1">
                            <div className="text-xs font-black text-[#690546] truncate">
                              {ring.title}
                            </div>
                            <div className="mx-auto px-2 py-0.5 rounded-full bg-white/45 text-[10px] font-bold text-[#7A1857] truncate">
                              {ring.badgeText}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Optional Envelope Message */}
                  <div className="relative z-10 mt-4">
                    <input
                      type="text"
                      maxLength={100}
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="رسالة لطيفة داخل الظرف (اختياري)..."
                      className="w-full h-11 px-4 rounded-full bg-white/60 border border-white/75 text-xs font-bold text-[#58103D] placeholder:text-[#831843]/60 focus:outline-none focus:bg-white/80"
                    />
                  </div>

                  {/* Bottom Full-Width Black Send Button */}
                  <button
                    type="button"
                    disabled={busyKey === `req-${selectedTargetUser.id}`}
                    onClick={handleConfirmSendRing}
                    className="relative z-10 w-full mt-4 h-[52px] rounded-full bg-[#09090C] hover:bg-[#17171E] text-white text-[16px] font-black flex items-center justify-center gap-2 shadow-[0_10px_24px_rgba(9,9,12,0.28)] active:scale-[0.98] transition-all cursor-pointer"
                  >
                    {busyKey === `req-${selectedTargetUser.id}` ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <span>إرسال</span>
                    )}
                  </button>
                </div>
            </SwipeBottomSheet>
          )}
        </AnimatePresence>

        {/* PERK PREVIEW MODAL (Tapping any of the 4 Exclusive Perks SVGA Cards) */}
        <AnimatePresence>
          {perkPreview && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => setPerkPreview(null)}
              className="fixed inset-0 z-[175] bg-black/68 flex items-center justify-center p-5"
            >
              <motion.div
                initial={{ scale: 0.94, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.94, opacity: 0 }}
                transition={{ duration: 0.16 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-xs rounded-3xl bg-gradient-to-b from-[#FF9BD6] to-[#FFE5F4] border-2 border-[#FDE68A] p-5 text-center space-y-3 shadow-2xl relative"
              >
                <button
                  type="button"
                  onClick={() => setPerkPreview(null)}
                  className="w-9 h-9 rounded-full bg-white/50 text-[#690546] flex items-center justify-center absolute top-3 left-3 cursor-pointer"
                  aria-label="إغلاق المعاينة"
                >
                  <X size={16} />
                </button>
                <div
                  className={`${
                    perkPreview.id === 'nameplate' ? 'w-64 h-24' : 'w-28 h-28'
                  } mx-auto rounded-2xl bg-white/40 border border-white/60 flex items-center justify-center p-2`}
                >
                  {perkPreview.id === 'medal' ? (
                    <CpSweetheartMedalArt size={92} />
                  ) : (
                    <SvgaPlayerBox
                      svgaUrl={perkPreview.svgaUrl}
                      loops={0}
                      className={perkPreview.id === 'nameplate' ? 'w-full h-20' : 'w-24 h-24'}
                    />
                  )}
                </div>
                <h3 className="text-lg font-black text-[#690546]">{perkPreview.title}</h3>
                <p className="text-xs font-bold text-[#7A1857] leading-relaxed">
                  {perkPreview.description}
                </p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* REQUESTS INBOX SHEET (From Top Bell Icon) */}
        <AnimatePresence>
          {showRequestsSheet && (
            <SwipeBottomSheet
              isOpen={showRequestsSheet}
              onClose={() => setShowRequestsSheet(false)}
              showHandle
              headerDragHeight={72}
              overlayClassName="fixed inset-0 z-[155] flex items-end justify-center"
              backdropClassName="fixed inset-0 bg-black/50"
              sheetClassName="relative z-10 w-full max-w-md bg-white rounded-t-[28px] max-h-[82dvh] flex flex-col overflow-hidden"
            >
                <div className="px-5 pt-4 pb-3 border-b border-[#F1F1F5] flex items-center justify-between shrink-0">
                  <div className="w-10" aria-hidden="true" />
                  <h2 className="text-base font-black text-[#111827]">
                    طلبات الخواتم ({totalPendingCount})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowRequestsSheet(false)}
                    className="w-10 h-10 rounded-full bg-[#F3F4F6] flex items-center justify-center text-[#111827] cursor-pointer"
                    aria-label="إغلاق الطلبات"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div
                  style={{ paddingBottom: 'calc(1.5rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                  className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar"
                >
                  <section className="space-y-2">
                    <h3 className="text-xs font-black text-[#6B7280]">
                      طلبات واردة ({incomingRequests.length})
                    </h3>
                    {incomingRequests.length === 0 ? (
                      <div className="rounded-2xl bg-[#F9FAFB] p-5 text-center text-xs font-bold text-[#6B7280]">
                        لا توجد طلبات واردة حالياً — عند وصول دعوة ستصلك أيضاً في ظرف على الخاص.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {incomingRequests.map((req) => {
                          const meta =
                            RELATIONSHIP_RING_META[req.type] || RELATIONSHIP_RING_META.cp;
                          const senderGender = resolveSnapshotGender(
                            req.fromUser.userId,
                            req.fromUser.gender
                          );
                          return (
                            <div
                              key={req.id}
                              className="rounded-2xl border border-[#F3E8FF] bg-[#FFF8FC] p-3.5 space-y-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    openPartnerProfile(req.fromUser.userId, req.fromUser)
                                  }
                                  className="flex items-center gap-2.5 min-w-0 flex-1 text-start cursor-pointer"
                                >
                                  <CpGenderFramedAvatar
                                    src={req.fromUser.avatar}
                                    name={req.fromUser.name}
                                    gender={senderGender}
                                    size={40}
                                  />
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <RelationshipRingArt variant={req.type} size={22} />
                                      <span data-no-translate="true" className="text-sm font-black text-[#111827] truncate">
                                        {req.fromUser.name}
                                      </span>
                                    </div>
                                    <div className="text-[11px] font-bold text-[#7A1857] truncate mt-0.5 tabular-nums">
                                      {meta.ringName} · {formatRelativeTimeAr(req.createdAt)}
                                    </div>
                                  </div>
                                </button>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    disabled={busyKey === `resp-${req.id}`}
                                    onClick={() =>
                                      handleRespondRequest(req.id, 'accept', req.type)
                                    }
                                    className="min-h-[40px] px-3 rounded-full bg-[#09090C] text-white text-xs font-black inline-flex items-center gap-1 cursor-pointer active:scale-95"
                                  >
                                    {busyKey === `resp-${req.id}` ? (
                                      <Loader2 size={13} className="animate-spin" />
                                    ) : (
                                      <Check size={13} />
                                    )}
                                    <span>قبول</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyKey === `resp-${req.id}`}
                                    onClick={() =>
                                      handleRespondRequest(req.id, 'reject', req.type)
                                    }
                                    className="min-h-[40px] px-3 rounded-full bg-[#F3F4F6] text-[#374151] text-xs font-bold cursor-pointer active:scale-95"
                                  >
                                    رفض
                                  </button>
                                </div>
                              </div>

                              {req.note && (
                                <p className="text-xs text-[#690546] bg-white rounded-xl px-3 py-2 border border-pink-100">
                                  «{req.note}»
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  <section className="space-y-2">
                    <h3 className="text-xs font-black text-[#6B7280]">
                      طلبات مرسلة ({outgoingRequests.length})
                    </h3>
                    {outgoingRequests.length === 0 ? (
                      <div className="rounded-2xl bg-[#F9FAFB] p-4 text-center text-xs font-bold text-[#6B7280]">
                        لا توجد طلبات مرسلة معلقة حالياً.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {outgoingRequests.map((req) => {
                          const meta =
                            RELATIONSHIP_RING_META[req.type] || RELATIONSHIP_RING_META.cp;
                          const targetGender = resolveSnapshotGender(
                            req.toUser.userId,
                            req.toUser.gender
                          );
                          return (
                            <div
                              key={req.id}
                              className="rounded-2xl border border-[#F1F1F5] bg-[#FAFAFC] p-3 flex items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <CpGenderFramedAvatar
                                  src={req.toUser.avatar}
                                  name={req.toUser.name}
                                  gender={targetGender}
                                  size={38}
                                />
                                <div className="min-w-0">
                                  <div className="text-sm font-black text-[#111827] truncate">
                                    {req.toUser.name}
                                  </div>
                                  <div className="text-[11px] font-bold text-[#6B7280] truncate">
                                    {meta.ringName} · بانتظار الرد
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={busyKey === `resp-${req.id}`}
                                onClick={() =>
                                  handleRespondRequest(req.id, 'cancel', req.type)
                                }
                                className="min-h-[38px] px-3 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer shrink-0"
                              >
                                سحب
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>
            </SwipeBottomSheet>
          )}
        </AnimatePresence>

        {/* ACTIVE FRIENDSHIP & BROTHERHOOD BONDS SHEET (From Compact Top Bar Counter) */}
        <AnimatePresence>
          {showBondsSheet && (
            <SwipeBottomSheet
              isOpen={showBondsSheet}
              onClose={() => setShowBondsSheet(false)}
              showHandle
              headerDragHeight={72}
              overlayClassName="fixed inset-0 z-[155] flex items-end justify-center"
              backdropClassName="fixed inset-0 bg-black/50"
              sheetClassName="relative z-10 w-full max-w-md bg-white rounded-t-[28px] max-h-[80dvh] flex flex-col overflow-hidden"
            >
                <div className="px-5 pt-4 pb-3 border-b border-[#F1F1F5] flex items-center justify-between shrink-0">
                  <div className="w-10" aria-hidden="true" />
                  <h2 className="text-base font-black text-[#111827]">
                    روابط الصداقة والأخوة ({otherRelationships.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowBondsSheet(false)}
                    className="w-10 h-10 rounded-full bg-[#F3F4F6] flex items-center justify-center text-[#111827] cursor-pointer"
                    aria-label="إغلاق"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div
                  style={{ paddingBottom: 'calc(1.5rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                  className="flex-1 overflow-y-auto p-4 space-y-3 no-scrollbar"
                >
                  {otherRelationships.map((rel) => {
                    const partner = resolvePartnerSnapshot(rel);
                    const meta =
                      RELATIONSHIP_RING_META[rel.type] || RELATIONSHIP_RING_META.bestie;
                    const affinity = computeAffinityLevel(rel.affinityPoints);
                    const greetedToday =
                      rel.lastGreetByUserId?.[String(selfId)] === todayKey;

                    return (
                      <div
                        key={rel.id}
                        className="rounded-2xl border border-[#F1F1F5] bg-[#FAFAFC] p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => openPartnerProfile(partner.userId, partner)}
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-start cursor-pointer"
                          >
                            <CpGenderFramedAvatar
                              src={partner.avatar}
                              name={partner.name}
                              gender={partner.gender}
                              size={42}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <RelationshipRingArt variant={rel.type} size={22} />
                                <span data-no-translate="true" className="text-sm font-black text-[#111827] truncate">
                                  {partner.name}
                                </span>
                              </div>
                              <div className="text-[11px] font-bold text-[#6B7280] tabular-nums mt-0.5">
                                {meta.ringName} · LV.{affinity.level} ·{' '}
                                {affinity.points.toLocaleString('en-US')} نقطة
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={greetedToday || busyKey === `greet-${rel.id}`}
                              onClick={() => handleDailyGreet(rel)}
                              className={`min-h-[38px] px-3 rounded-full text-xs font-black cursor-pointer ${
                                greetedToday
                                  ? 'bg-slate-200 text-slate-500 cursor-default'
                                  : 'bg-[#09090C] text-white active:scale-95'
                              }`}
                            >
                              {greetedToday ? 'تم اليوم' : '+100'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDissolveId((prev) =>
                                  prev === rel.id ? null : rel.id
                                )
                              }
                              className="w-9 h-9 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center cursor-pointer"
                              aria-label="إنهاء الرابطة"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        {confirmDissolveId === rel.id && (
                          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-rose-700">
                              تأكيد إنهاء العلاقة؟
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDissolve(rel.id)}
                                className="min-h-[34px] px-3 rounded-full bg-rose-600 text-white text-xs font-black cursor-pointer"
                              >
                                تأكيد
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDissolveId(null)}
                                className="min-h-[34px] px-3 rounded-full bg-white text-slate-600 text-xs font-bold cursor-pointer"
                              >
                                إلغاء
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
            </SwipeBottomSheet>
          )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>
  );
};
