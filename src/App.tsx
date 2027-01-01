/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Component, ReactNode, ErrorInfo, useState, useEffect, useRef, useMemo, useCallback, FormEvent, ChangeEvent, lazy, Suspense, memo, MutableRefObject, startTransition } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Home, 
  MessageSquare, 
  User as UserIcon, 
  Plus, 
  Search, 
  Settings, 
  Mic, 
  MicOff, 
  Volume2,
  VolumeX, 
  Gamepad2, 
  Gift, 
  Coins,
  X, 
  ChevronLeft,
  Crown,
  Lock,
  Unlock,
  Ban,
  Radio,
  Smartphone,
  AlertTriangle,
  Mail,
  Calendar,
  UserCheck,
  LogOut,
  Sparkles,
  Upload,
  Eye,
  EyeOff,
  Send,
  Trash2,
  Loader2,
  Zap,
  Star,
  Clock,
  History,
  Users,
  ChevronRight,
  Headphones,
  FileText,
  Pencil,
  CheckCircle2,
  ArrowRight,
  ImagePlus,
  Flame,
  Gem,
  Hand,
  Shield,
  ShieldAlert,
  UserX,
  Swords,
  Trophy,
  Power,
  Share2,
  Heart,
  Bell,
  Phone,
  Flag,
  Check,
  CheckCheck,
  Image as ImageIcon
} from 'lucide-react';
import { User, Room, Family, Message, Banner, RoomPkBattle, RoomMicRequest, RoomMusicState, RoomMusicTrack, RoomLuckyBag, GlobalLuckyBagBannerEvent, UserRelationship, RelationshipRequest, RelationshipInvitePayload, PrivateLuckyBagPayload, MomentPost, AppNotification, RoomGroupGameState, LudoGameConfig, PrivateMessageItem } from './types.ts';
const OwnerDashboard = lazy(() => import('./components/OwnerDashboard.tsx'));
import BannerCarousel from './components/BannerCarousel.tsx';
import { WelcomeSplashOverlay } from './components/WelcomeSplashOverlay.tsx';
import { GameLaunchShell } from './components/GameLoadingScreen.tsx';
import { CountryFlagBadge } from './components/CountryFlagDisplay.tsx';
import { useAppI18n, getAppDirection } from './utils/i18n.tsx';
import FRUIT_GRID_COVER from './assets/images/fruit_grid_cover_1798505154954.jpg';
import BEAR_FEAST_COVER from './assets/images/bear_feast_cover_1798505156150.jpg';
import SLOTS_SPIN_COVER from './assets/images/slots_spin_cover_1798505155741.jpg';
import SKY_THRONE_COVER from './assets/images/sky_throne_cover_1798505154064.jpg';
import FISHING_COVER from './assets/images/fishing_game_cover_1798505156866.jpg';
import FRUIT77_COVER from './assets/images/fruit77_cover_1798505155544.jpg';

const loadFruit77Module = () => import('./components/Fruit77.tsx');
const loadFruitGridModule = () => import('./components/FruitGridGame.tsx');
const loadFishingModule = () => import('./components/FishingGame.tsx');
const loadBearFeastModule = () => import('./components/BearFeastWheel.tsx');
const loadSlotsSpinModule = () => import('./components/SlotsSpinGame.tsx');
const loadSkyThroneModule = () => import('./components/SkyThroneGame.tsx');
const loadRsgMiniGameModule = () => import('./components/RsgMiniGameModal.tsx');

const Fruit77 = lazy(() => loadFruit77Module().then((m) => ({ default: m.Fruit77 })));
const FruitGridGame = lazy(() => loadFruitGridModule().then((m) => ({ default: m.FruitGridGame })));
const FishingGame = lazy(() => loadFishingModule().then((m) => ({ default: m.FishingGame })));
const BearFeastWheel = lazy(() => loadBearFeastModule().then((m) => ({ default: m.BearFeastWheel })));
const SlotsSpinGame = lazy(() => loadSlotsSpinModule().then((m) => ({ default: m.SlotsSpinGame })));
const SkyThroneGame = lazy(() => loadSkyThroneModule().then((m) => ({ default: m.SkyThroneGame })));
const RsgMiniGameModal = lazy(() => loadRsgMiniGameModule().then((m) => ({ default: m.RsgMiniGameModal })));

const RSG_CRASH_COVER = '/rsg-games/crash_icon.png';
const RSG_COINFLIP_COVER = '/rsg-games/coinflip_icon.png';
const RSG_KENO_COVER = '/rsg-games/keno_icon.png';
const REMOVED_EXTERNAL_GAME_IDS = new Set([
  'dragon_tiger', 'rocket_rush', 'party_roulette', 'teen_patti', 'lucky_drop',
  'ludo', 'fortune_choice', 'camel_racing', 'horse_racing', 'car_racing',
  'greedy_dragon', 'greedy', 'crazy_fruit', 'greedy_sweets', 'greedy_love',
  'greedy_snacks', 'greedy_gifts', 'thunder_temple', 'lucky777', 'lucky_gem',
  'jackpot_slots', 'jungle_crown', 'pyramid_moon',
]);
const DEFAULT_ORIGINAL_BUTTONS = [
  { id: 'sky_throne', name: 'عرش السماء ⚡', image: SKY_THRONE_COVER },
  { id: 'slots_spin', name: 'سبين SLOTS 🎰', image: SLOTS_SPIN_COVER },
  { id: 'fruit_grid', name: 'Fruit 🍓', image: FRUIT_GRID_COVER },
  { id: 'bear_feast', name: 'وليمة الدب 🐻', image: BEAR_FEAST_COVER },
  { id: 'fishing', name: 'صيد السمك ⚓', image: FISHING_COVER },
  { id: 'fruit77', name: 'عجلة Fruit77 🎰', image: FRUIT77_COVER },
  { id: 'rsg_crash', name: 'Crash 🚀', image: RSG_CRASH_COVER },
  { id: 'rsg_coinflip', name: 'Coinflip 🪙', image: RSG_COINFLIP_COVER },
  { id: 'rsg_keno', name: 'Keno 🎱', image: RSG_KENO_COVER },
];
function getSafeExternalHttpUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function sanitizeCustomButtonsList(list: any[]): any[] {
  const cleaned = list
    .filter((b) => b && b.id && !REMOVED_EXTERNAL_GAME_IDS.has(b.id))
    .map((b) => {
      const rawImg = typeof b.image === 'string' ? b.image.trim() : '';
      let nextImage = rawImg;
      if (
        b.id === 'fruit_grid' &&
        (!rawImg ||
          rawImg.startsWith('/games/covers/') ||
          rawImg === '/assets/games/fruit_cover.webp' ||
          rawImg === '/assets/aistudio/image_eff9e186.png')
      ) {
        nextImage = FRUIT_GRID_COVER;
      } else if (
        b.id === 'bear_feast' &&
        (!rawImg ||
          rawImg.startsWith('/games/covers/') ||
          rawImg === '/assets/games/bear_feast_cover.webp' ||
          rawImg === '/assets/aistudio/image_c3b38ad4.png' ||
          rawImg.includes('unsplash.com/photo-1589656966895'))
      ) {
        nextImage = BEAR_FEAST_COVER;
      } else if (
        b.id === 'slots_spin' &&
        (!rawImg || rawImg.startsWith('/games/covers/') || rawImg === '/assets/games/slots_spin_cover.jpg')
      ) {
        nextImage = SLOTS_SPIN_COVER;
      } else if (
        b.id === 'sky_throne' &&
        (!rawImg || rawImg.startsWith('/games/covers/') || rawImg === '/assets/games/sky_throne/cover.jpg')
      ) {
        nextImage = SKY_THRONE_COVER;
      } else if (b.id === 'fishing' && (!rawImg || rawImg.startsWith('/games/covers/'))) {
        nextImage = FISHING_COVER;
      } else if (b.id === 'fruit77' && (!rawImg || rawImg.startsWith('/games/covers/'))) {
        nextImage = FRUIT77_COVER;
      } else if (b.id === 'rsg_crash' && !rawImg) {
        nextImage = RSG_CRASH_COVER;
      } else if (b.id === 'rsg_coinflip' && !rawImg) {
        nextImage = RSG_COINFLIP_COVER;
      } else if (b.id === 'rsg_keno' && !rawImg) {
        nextImage = RSG_KENO_COVER;
      } else if (rawImg.startsWith('/games/covers/')) {
        nextImage = '';
      }
      const safeActionUrl = getSafeExternalHttpUrl(b.actionUrl) || undefined;
      return {
        ...b,
        image: nextImage,
        ...(safeActionUrl ? { actionUrl: safeActionUrl } : { actionUrl: undefined }),
      };
    });
  if (cleaned.length > 0 && !cleaned.some((b) => b.id === 'slots_spin')) {
    cleaned.unshift({ id: 'slots_spin', name: 'سبين SLOTS 🎰', image: SLOTS_SPIN_COVER });
  }
  if (cleaned.length > 0 && !cleaned.some((b) => b.id === 'sky_throne')) {
    cleaned.unshift({ id: 'sky_throne', name: 'عرش السماء ⚡', image: SKY_THRONE_COVER });
  }
  if (cleaned.length > 0 && !cleaned.some((b) => b.id === 'rsg_crash')) {
    cleaned.push({ id: 'rsg_crash', name: 'Crash 🚀', image: RSG_CRASH_COVER });
  }
  if (cleaned.length > 0 && !cleaned.some((b) => b.id === 'rsg_coinflip')) {
    cleaned.push({ id: 'rsg_coinflip', name: 'Coinflip 🪙', image: RSG_COINFLIP_COVER });
  }
  if (cleaned.length > 0 && !cleaned.some((b) => b.id === 'rsg_keno')) {
    cleaned.push({ id: 'rsg_keno', name: 'Keno 🎱', image: RSG_KENO_COVER });
  }
  return cleaned.length > 0 ? cleaned : DEFAULT_ORIGINAL_BUTTONS;
}
const DEFAULT_ROOM_BACKGROUND = '/assets/aistudio/image_d579b94b.webp';
const loadSearchModalModule = () => import('./components/SearchModal.tsx');
const loadMessagesScreenModule = () => import('./components/MessagesScreen.tsx');
const loadProfileScreenModule = () => import('./components/ProfileScreen.tsx');
const loadWalletBalanceModalModule = () => import('./components/WalletBalanceModal.tsx');
const loadGiftSheetModule = () => import('./components/GiftSheet.tsx');
const loadUserProfileViewModule = () => import('./components/UserProfileView.tsx');
const loadStoreModalModule = () => import('./components/StoreModal.tsx');
const loadRelationshipModalModule = () => import('./components/RelationshipModal.tsx');
const loadRoomEntranceOverlayModule = () => import('./components/RoomEntranceOverlay.tsx');
const loadFamilyPalacePageModule = () => import('./components/FamilyPalacePage.tsx');
const loadVipCenterModalModule = () => import('./components/VipCenterModal.tsx');
const loadRoomProfileSheetModule = () => import('./components/RoomProfileSheet.tsx');
const loadRoomToolsModalModule = () => import('./components/RoomToolsModal.tsx');
const loadRoomMusicModalModule = () => import('./components/RoomMusicModal.tsx');
const loadRoomTrophyModalModule = () => import('./components/RoomTrophyModal.tsx');
const loadLuckyBagModalModule = () => import('./components/LuckyBagModal.tsx');
const loadShareRoomModalModule = () => import('./components/ShareRoomModal.tsx');
const loadEditProfileScreenModule = () => import('./components/EditProfileScreen.tsx');
const loadMomentsScreenModule = () => import('./components/MomentsScreen.tsx');
const loadNotificationsModalModule = () => import('./components/NotificationsModal.tsx');

const CORE_IDLE_CHUNK_PRELOADERS: Array<() => Promise<unknown>> = [
  loadMessagesScreenModule,
  loadProfileScreenModule,
  loadMomentsScreenModule,
  loadStoreModalModule,
  loadGiftSheetModule,
  loadWalletBalanceModalModule,
  loadSearchModalModule,
  loadRelationshipModalModule,
  loadVipCenterModalModule,
  loadRoomProfileSheetModule,
  loadRoomEntranceOverlayModule,
  loadEditProfileScreenModule,
  loadNotificationsModalModule,
  loadUserProfileViewModule,
  loadFamilyPalacePageModule,
  loadRoomToolsModalModule,
  loadRoomMusicModalModule,
  loadRoomTrophyModalModule,
  loadShareRoomModalModule,
  loadLuckyBagModalModule,
];

const SearchModal = lazy(() => loadSearchModalModule().then((m) => ({ default: m.SearchModal })));
import { HomeScreen } from './components/HomeScreen.tsx';
const MessagesScreen = lazy(() => loadMessagesScreenModule().then((m) => ({ default: m.MessagesScreen })));
const ProfileScreen = lazy(() => loadProfileScreenModule().then((m) => ({ default: m.ProfileScreen })));
const LoginScreen = lazy(() => import('./components/LoginScreen.tsx').then((m) => ({ default: m.LoginScreen })));
import { RoomAudioSfuClient, detectOpusWebCodecsSupport } from './utils/roomAudioSfu.ts';
import { CloudflareRoomAudioClient, type SfuPublisherInfo } from './utils/cloudflareRoomAudio.ts';
import { useRoomKeepAwake, syncNativeVoiceMicActive } from './hooks/useRoomKeepAwake.ts';
import {
  setAuthToken,
  clearAuthToken,
  getAuthToken,
  getAuthHeaders,
  registerSessionRehydrator,
  ensureSessionRecovered,
} from './utils/authToken.ts';
import { resolveServerMediaUrl } from './utils/capacitorOrigin.ts';
import {
  DiscoveredDeviceTrack,
  loadCachedDeviceTracks,
  readAudioDurationQuick,
  stopNativeAndroidMusic,
  streamDeviceTrackChunks,
} from './utils/deviceMusicScanner.ts';
import {
  auth,
  signInWithGooglePopup,
  signOutFirebaseGoogle,
  subscribeFirebaseAuth,
  hasNativeGoogleAuthBridge,
  hasNativeGoogleSheetBridge,
  signInWithNativeGoogleSheet,
  isNativeAndroidWebView,
  startNativeBrowserGoogleAuth,
  promptGoogleOneTapInPlace,
  loadCloudSnapshotOnce,
  syncThemeToFirestore,
  syncBannersToFirestore,
  syncCustomButtonsToFirestore,
  syncCustomEmojisToFirestore,
  syncCustomEntrancesToFirestore,
  syncRoomCreateToFirestore,
  syncRoomsDiffToFirestore,
  syncUserProfileToFirestore,
  loadUserProfileFromFirestore,
  backupAllStateToFirestore,
  isFirebaseAdminEmail,
  GooglePopupAuthResult,
} from './firebase.ts';
import { BottomNavMedallion } from './components/RoyalPalaceDecor.tsx';
const WalletBalanceModal = lazy(() => loadWalletBalanceModalModule().then((m) => ({ default: m.WalletBalanceModal })));
const RechargeAgencyModal = lazy(() => import('./components/RechargeAgencyModal.tsx').then((m) => ({ default: m.RechargeAgencyModal })));
const GiftSheet = lazy(() => loadGiftSheetModule().then((m) => ({ default: m.GiftSheet })));
import { GiftItem, RoomParticipant, GIFTS_CATALOG } from './data/giftsCatalog.ts';
import { GiftSvgArt, GiftImpactEffectSvg, GiftEffectType, preloadLuckyVisualAssets } from './components/GiftSvgArt.tsx';
import type { ActiveGiftShowcase } from './components/GiftFullScreenShowcase.tsx';
const GiftFullScreenShowcase = lazy(() => import('./components/GiftFullScreenShowcase.tsx').then((m) => ({ default: m.GiftFullScreenShowcase })));
import { CoinEmblem3D } from './components/CoinEmblem3D.tsx';
const UserProfileView = lazy(() => loadUserProfileViewModule().then((m) => ({ default: m.UserProfileView })));
import { SvgEmojiDisplay } from './components/SvgEmojiDisplay.tsx';
import {
  DEFAULT_UNIFIED_FLUENT_EMOJIS,
  SEAT_EMOJI_CATEGORIES,
  isLegacyDefaultEmojiId,
  type SeatEmojiCategoryMeta,
} from './data/defaultSeatEmojis.ts';
import { getUnifiedBalance, syncUnifiedBalance, purgeLegacyGameStorage } from './utils/wallet.ts';
import { calculateLevelFromXp, getUserWealthInfo, getUserCharismaInfo } from './utils/levels.ts';
import { unlockGiftAudio, playAudioEffectUrl } from './utils/giftSounds.ts';
import {
  ActiveLuckyComboState,
  LuckyJackpotNotice
} from './components/LuckyComboOverlay.tsx';
import {
  RoomGiftHudLayer,
  getRoomLuckyComboHud,
  upsertRoomGiftBannerHud,
  creditRoomGiftBannerLuckyWinHud,
  setRoomLuckyComboHud,
  pushRoomLuckyPopupHud,
  setRoomJackpotNoticeHud,
  pushRoomFlyingGiftHud,
  pushRoomFlyingGiftsBatchHud,
  clearRoomGiftHud,
} from './components/RoomGiftHudLayer.tsx';
const StoreModal = lazy(() => loadStoreModalModule().then((m) => ({ default: m.StoreModal })));
const RelationshipModal = lazy(() => loadRelationshipModalModule().then((m) => ({ default: m.RelationshipModal })));
import {
  RelationshipEnvelopeArt,
  RelationshipRingArt,
  CpGenderFramedAvatar,
  RELATIONSHIP_ENVELOPE_SVGA_URL,
  RELATIONSHIP_ENVELOPE_REVEAL_SVGA_URL,
  RELATIONSHIP_RING_SVGA_MAP,
  RELATIONSHIP_PERK_SVGA_MAP,
} from './components/RelationshipVisuals.tsx';
import { ChatBubbleArtwork } from './components/ChatBubbleArtwork.tsx';
import { RoomChatMessageRow, ResolvedChatBadge, ResolvedChatFamily } from './components/RoomChatMessageRow.tsx';
import { FrameOverlay, AvatarWithFrame } from './components/AvatarWithFrame.tsx';
import type { ActiveRoomEntrance } from './components/RoomEntranceOverlay.tsx';
const RoomEntranceOverlay = lazy(() => loadRoomEntranceOverlayModule().then((m) => ({ default: m.RoomEntranceOverlay })));
const RoomPrivateChatSheet = lazy(() => import('./components/RoomPrivateChatSheet.tsx').then((m) => ({ default: m.RoomPrivateChatSheet })));
import { getStoreEntranceById, getStoreBackgroundById, getStoreFrameById, StoreEntranceItem } from './data/storeCatalog.ts';
const FamilyPalacePage = lazy(() => loadFamilyPalacePageModule().then((m) => ({ default: m.FamilyPalacePage })));
const VipCenterModal = lazy(() => loadVipCenterModalModule().then((m) => ({ default: m.VipCenterModal })));
import { VipBadgeChip } from './components/VipBadgeChip.tsx';
import { VipMicRing } from './components/VipMicRing.tsx';
import { LevelBadgeChip } from './components/LevelBadgeChip.tsx';
import { StaffRoleBadge } from './components/StaffRoleBadge.tsx';
import { IdBadgeChip } from './components/IdBadgeChip.tsx';
import { OWNER_USER_ID, hasStaffPermission, canAccessStaffDashboard, canCallerActOnTarget } from './utils/staffPermissions.ts';
import { getEffectiveVipLevel, getVipTierByLevel } from './data/vipCatalog.ts';
import { AlphaVideoCanvas, preloadAlphaVideo, preloadGiftShowcaseAsset } from './components/AlphaVideoCanvas.tsx';
import { setGlobalMediaPaused, notifyVisibilityLayersChanged } from './utils/perfPause.ts';
import { setUserVoiceLevel, clearUserVoiceLevel } from './utils/voiceLevelStore.ts';
import { getWebSocketServerUrl } from './utils/capacitorOrigin.ts';
import type { RoomProfileTab } from './components/RoomProfileSheet.tsx';
import { SwipeBottomSheet } from './components/SwipeBottomSheet.tsx';
const RoomProfileSheet = lazy(() => loadRoomProfileSheetModule().then((m) => ({ default: m.RoomProfileSheet })));
const RoomToolsModal = lazy(() => loadRoomToolsModalModule().then((m) => ({ default: m.RoomToolsModal })));
const FloatingMusicDisc = lazy(() => loadRoomMusicModalModule().then((m) => ({ default: m.FloatingMusicDisc })));
const RoomMusicModal = lazy(() => loadRoomMusicModalModule().then((m) => ({ default: m.RoomMusicModal })));
const RoomTrophyModal = lazy(() => loadRoomTrophyModalModule().then((m) => ({ default: m.RoomTrophyModal })));
import { RoomPkBanner } from './components/RoomPkBanner.tsx';
const RoomRocketModal = lazy(() => import('./components/RoomRocketModal.tsx').then((m) => ({ default: m.RoomRocketModal })));
const RoomRocketExplosionOverlay = lazy(() => import('./components/RoomRocketExplosionOverlay.tsx').then((m) => ({ default: m.RoomRocketExplosionOverlay })));
import { GlobalRocketBanner } from './components/GlobalRocketBanner.tsx';
import { RocketSvgArtwork } from './components/RocketArtwork.tsx';
import { SvgaPlayerBox, preloadSvgaEntity } from './components/SvgaPlayerBox.tsx';
import {
  RoomRocketState,
  RoomRocketExplosionEvent,
  GlobalRocketBannerEvent,
  getRocketTierConfig,
} from './data/rocketCatalog.ts';
import { LuckyBagArtwork } from './components/LuckyBagArtwork.tsx';
import { GlobalLuckyBagBanner } from './components/GlobalLuckyBagBanner.tsx';
const LuckyBagSendModal = lazy(() => loadLuckyBagModalModule().then((m) => ({ default: m.LuckyBagSendModal })));
const LuckyBagClaimModal = lazy(() => loadLuckyBagModalModule().then((m) => ({ default: m.LuckyBagClaimModal })));
import { PrivateLuckyBagMessageCard, PrivateLuckyBagSendModal, PrivateLuckyBagOpenModal } from './components/PrivateLuckyBagModals.tsx';
import type { ShareFriendEntry } from './components/ShareRoomModal.tsx';
const ShareRoomModal = lazy(() => loadShareRoomModalModule().then((m) => ({ default: m.ShareRoomModal })));
import { resolveFamilyImageSrc } from './utils/familyImages.ts';
import { evaluateUserHonorMedals, getMedalTierArtwork, HONOR_MEDALS_CATALOG } from './data/honorMedalsCatalog.ts';
import { HonorMedalEmblem } from './components/HonorMedalEmblem.tsx';
const EditProfileScreen = lazy(() => loadEditProfileScreenModule().then((m) => ({ default: m.EditProfileScreen })));
const MomentsScreen = lazy(() => loadMomentsScreenModule().then((m) => ({ default: m.MomentsScreen })));
const NotificationsModal = lazy(() => loadNotificationsModalModule().then((m) => ({ default: m.NotificationsModal })));
const ReportModal = lazy(() => import('./components/ReportModal.tsx').then((m) => ({ default: m.ReportModal })));
const ReferralModal = lazy(() => import('./components/ReferralModal.tsx').then((m) => ({ default: m.ReferralModal })));
const RoomGroupGamesModal = lazy(() => import('./components/RoomGroupGamesModal.tsx').then((m) => ({ default: m.RoomGroupGamesModal })));
const LudoSetupModal = lazy(() => import('./components/LudoSetupModal.tsx').then((m) => ({ default: m.LudoSetupModal })));
const RoomLudoArena = lazy(() => import('./components/RoomLudoArena.tsx').then((m) => ({ default: m.RoomLudoArena })));
import { LudoLogo3D } from './components/LudoArtwork.tsx';
import type { ActivePrivateCallState } from './components/PrivateVoiceCallOverlay.tsx';
const PrivateVoiceCallOverlay = lazy(() => import('./components/PrivateVoiceCallOverlay.tsx').then((m) => ({ default: m.PrivateVoiceCallOverlay })));
import { startRingtoneLoop } from './utils/soundEffects.ts';

function formatRoomSupportCompact(rawAmount: number): string {
  const n = Math.max(0, Math.floor(Number(rawAmount) || 0));
  if (n < 1000) return String(n);
  if (n < 1_000_000) return `${Math.floor((n / 1000) * 10) / 10}K`;
  if (n < 1_000_000_000) return `${Math.floor((n / 1_000_000) * 10) / 10}M`;
  return `${Math.floor((n / 1_000_000_000) * 10) / 10}B`;
}

const RoomTrophyPillIcon = memo(({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 36 32" fill="none" className={`inline-block shrink-0 ${className}`} aria-hidden="true">
    <defs>
      <linearGradient id="pillTrophyCup" x1="18" y1="5" x2="18" y2="23" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFF08A" />
        <stop offset="48%" stopColor="#FBBF24" />
        <stop offset="100%" stopColor="#D97706" />
      </linearGradient>
      <linearGradient id="pillTrophyWing" x1="0" y1="6" x2="0" y2="18" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="100%" stopColor="#F59E0B" />
      </linearGradient>
    </defs>
    <path d="M11 8.5L3.2 7.2C2.4 7.1 2 8 2.6 8.6L5 10.7L4.2 11.4C3.7 11.8 4 12.7 4.7 12.8L7.4 13.1L6.9 14C6.5 14.6 7 15.4 7.7 15.4L11.5 15.3Z" fill="url(#pillTrophyWing)" />
    <path d="M25 8.5L32.8 7.2C33.6 7.1 34 8 33.4 8.6L31 10.7L31.8 11.4C32.3 11.8 32 12.7 31.3 12.8L28.6 13.1L29.1 14C29.5 14.6 29 15.4 28.3 15.4L24.5 15.3Z" fill="url(#pillTrophyWing)" />
    <rect x="9.5" y="4.8" width="17" height="3.2" rx="1.6" fill="#FEF08A" />
    <path d="M10.5 7.5H25.5L24.6 15.1C24.2 19 21.3 21.6 18 21.6C14.7 21.6 11.8 19 11.4 15.1L10.5 7.5Z" fill="url(#pillTrophyCup)" />
    <path d="M18 9.9L19.25 12.5L22.1 12.9L20.02 14.9L20.52 17.7L18 16.36L15.48 17.7L15.98 14.9L13.9 12.9L16.75 12.5L18 9.9Z" fill="#FFFDF5" />
    <path d="M15.8 21.1H20.2V24.6H15.8V21.1Z" fill="url(#pillTrophyCup)" />
    <rect x="11.5" y="24.2" width="13" height="3.4" rx="1.7" fill="url(#pillTrophyCup)" />
  </svg>
));

function useLazyMounted(shouldBeOpen: boolean): boolean {
  const [mounted, setMounted] = useState(shouldBeOpen);
  useEffect(() => {
    if (shouldBeOpen) setMounted(true);
  }, [shouldBeOpen]);
  return mounted;
}

const SYSTEM_CHAT_SENDERS = new Set([
  'المنسق الملكي',
  'مرسال الهدايا',
  'إدارة الغرفة 🏆',
  'إدارة الغرفة 🛡️',
  'إدارة الغرفة 💎',
  'تحدي PK الغرفة ⚔️',
  'موسيقى الغرفة 🎵',
]);

const RoyalSofaIcon = ({ className = 'w-7 h-7' }: { className?: string }) => (
  <svg
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Crown crest peak */}
    <path
      d="M16.5 9.5L18.2 7L20 9.2L21.8 7L23.5 9.5H16.5Z"
      fill="#FCD34D"
      stroke="#B45309"
      strokeWidth="0.6"
      strokeLinejoin="round"
    />
    {/* Carved Gold Frame Backrest */}
    <path
      d="M9.5 18.5C9.5 13 13.8 9.2 20 9.2C26.2 9.2 30.5 13 30.5 18.5V22.5H9.5V18.5Z"
      fill="url(#royalSofaGold)"
    />
    {/* Royal Tufted Velvet Back Cushion */}
    <path
      d="M11.3 18.7C11.3 14.3 14.8 11.1 20 11.1C25.2 11.1 28.7 14.3 28.7 18.7V22.2H11.3V18.7Z"
      fill="url(#royalSofaVelvet)"
    />
    {/* Tufted diamond stitches */}
    <circle cx="16.2" cy="15.8" r="0.85" fill="#FDE68A" fillOpacity="0.85" />
    <circle cx="20" cy="14.6" r="0.95" fill="#FDE68A" fillOpacity="0.9" />
    <circle cx="23.8" cy="15.8" r="0.85" fill="#FDE68A" fillOpacity="0.85" />
    <circle cx="18" cy="18.6" r="0.8" fill="#FDE68A" fillOpacity="0.7" />
    <circle cx="22" cy="18.6" r="0.8" fill="#FDE68A" fillOpacity="0.7" />
    {/* Rolled Royal Armrests */}
    <rect x="6" y="18.2" width="5.2" height="10.2" rx="2.6" fill="url(#royalSofaVelvet)" stroke="#FBBF24" strokeWidth="1.15" />
    <rect x="28.8" y="18.2" width="5.2" height="10.2" rx="2.6" fill="url(#royalSofaVelvet)" stroke="#FBBF24" strokeWidth="1.15" />
    {/* Plush Seat Cushion */}
    <rect x="10.2" y="21.5" width="19.6" height="6.2" rx="2.4" fill="url(#royalSofaCushion)" stroke="#FCD34D" strokeWidth="0.95" />
    {/* Carved Gold Apron Base */}
    <rect x="8.2" y="27.2" width="23.6" height="2.6" rx="1.3" fill="url(#royalSofaGold)" />
    {/* Cabriole Gold Legs */}
    <path d="M10.5 29.8L9.6 33.2H12L12.6 29.8H10.5Z" fill="#D97706" />
    <path d="M27.4 29.8L28 33.2H30.4L29.5 29.8H27.4Z" fill="#D97706" />
    <defs>
      <linearGradient id="royalSofaGold" x1="8" y1="7" x2="32" y2="30" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="50%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
      <linearGradient id="royalSofaVelvet" x1="11" y1="11" x2="29" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#8B5CF6" />
        <stop offset="55%" stopColor="#6D28D9" />
        <stop offset="100%" stopColor="#4C1D95" />
      </linearGradient>
      <linearGradient id="royalSofaCushion" x1="10" y1="21" x2="30" y2="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#A78BFA" />
        <stop offset="45%" stopColor="#7C3AED" />
        <stop offset="100%" stopColor="#5B21B6" />
      </linearGradient>
    </defs>
  </svg>
);
import { AppToastContainer, dispatchAppToast } from './components/AppToast.tsx';
import { WeeklyCheckInModal, WeeklyCheckInStatusPayload } from './components/WeeklyCheckInModal.tsx';
import { useConnectivityStatus } from './hooks/useOnlineStatus.ts';
import { OfflineBlockerScreen } from './components/OfflineBlockerScreen.tsx';

const isBrowserOffline = (): boolean =>
  typeof navigator !== 'undefined' && navigator.onLine === false;

function safeParseLocalArray<T = any>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function isAbortLikeError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const anyErr = err as { name?: string; message?: string };
  if (anyErr.name === 'AbortError' || anyErr.name === 'TimeoutError') return true;
  const msg = typeof anyErr.message === 'string' ? anyErr.message.toLowerCase() : '';
  return msg.includes('aborted') || msg.includes('abort');
}

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = 15000
): Promise<Response> {
  if (isBrowserOffline()) {
    throw new Error('offline');
  }
  const externalSignal = init.signal;
  if (externalSignal?.aborted) {
    throw externalSignal.reason instanceof Error
      ? externalSignal.reason
      : new DOMException('Aborted', 'AbortError');
  }
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const onExternalAbort = () => {
    controller?.abort(externalSignal?.reason);
  };
  if (externalSignal && controller) {
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timer = controller
    ? setTimeout(() => {
        controller.abort(new DOMException('Request timeout', 'TimeoutError'));
      }, timeoutMs)
    : null;
  try {
    return await fetch(input, {
      ...init,
      signal: controller ? controller.signal : externalSignal,
    });
  } finally {
    if (timer) clearTimeout(timer);
    if (externalSignal && controller) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

class LazyChunkErrorBoundary extends Component<
  { children: ReactNode; onClose?: () => void; title?: string },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode; onClose?: () => void; title?: string }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn('[LazyChunkErrorBoundary]', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="fixed inset-0 z-[200] bg-black/80 flex items-center justify-center p-5 font-sans text-white"
          dir={getAppDirection()}
        >
          <div className="w-full max-w-xs rounded-3xl bg-[#140F26] border border-[#8B5CF6]/45 p-6 text-center shadow-2xl space-y-4">
            <div className="text-3xl">📡</div>
            <h3 className="text-sm font-black text-[#FDE68A]">
              {this.props.title || 'تعذر فتح هذه النافذة'}
            </h3>
            <p className="text-xs text-[#DDD6FE] leading-relaxed font-medium">
              {isBrowserOffline()
                ? 'أنت غير متصل بالإنترنت حالياً وهذه الميزة غير محفوظة في الذاكرة المؤقتة.'
                : 'حدث خطأ أثناء تحميل المكونات. حاول مرة أخرى.'}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false })}
                className="flex-1 py-2.5 rounded-xl bg-[#7C3AED] text-white text-xs font-black cursor-pointer"
              >
                إعادة المحاولة
              </button>
              {this.props.onClose && (
                <button
                  type="button"
                  onClick={this.props.onClose}
                  className="px-4 py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold cursor-pointer"
                >
                  إغلاق
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// --- Image Compression Utility (Smart WebP-first with JPEG fallback & byte budget) ---
export const compressImage = (
  base64Str: string,
  maxWidth: number,
  maxHeight: number,
  quality: number = 0.76,
  maxDataUrlChars?: number
): Promise<string> => {
  return new Promise((resolve) => {
    if (!base64Str || typeof base64Str !== 'string' || !base64Str.startsWith('data:image/')) {
      resolve(base64Str);
      return;
    }
    // Never rasterize/alter SVG data URLs via canvas compression
    if (base64Str.startsWith('data:image/svg')) {
      resolve(base64Str);
      return;
    }
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      const encodeAt = (w: number, h: number, q: number): string => {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w));
        canvas.height = Math.max(1, Math.round(h));
        const ctx = canvas.getContext('2d');
        if (!ctx) return base64Str;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const clampedQ = Math.min(0.92, Math.max(0.38, q));
        const jpegOut = canvas.toDataURL('image/jpeg', clampedQ);
        let bestOut = jpegOut;
        try {
          const webpOut = canvas.toDataURL('image/webp', clampedQ);
          if (webpOut && webpOut.startsWith('data:image/webp') && webpOut.length < bestOut.length) {
            bestOut = webpOut;
          }
        } catch {
          // Fallback to JPEG if browser lacks WebP encoding
        }
        return bestOut;
      };

      let width = img.width;
      let height = img.height;
      if (width > maxWidth || height > maxHeight) {
        if (width / height > maxWidth / maxHeight) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        } else {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
      }

      let best = encodeAt(width, height, quality);
      if (maxDataUrlChars && best.length > maxDataUrlChars) {
        const attempts: Array<{ scale: number; q: number }> = [
          { scale: 1, q: quality - 0.14 },
          { scale: 0.82, q: 0.60 },
          { scale: 0.68, q: 0.52 },
          { scale: 0.54, q: 0.44 },
        ];
        for (const step of attempts) {
          const candidate = encodeAt(width * step.scale, height * step.scale, step.q);
          if (candidate.length < best.length) best = candidate;
          if (best.length <= maxDataUrlChars) break;
        }
      }

      resolve(best);
    };
    img.onerror = () => {
      resolve(base64Str);
    };
  });
};

export const compressImageFile = (
  file: File,
  maxDim: number = 880,
  quality: number = 0.74,
  maxDataUrlChars: number = 160_000
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = async () => {
      const raw = String(reader.result || '');
      if (!raw) {
        reject(new Error('Empty image'));
        return;
      }
      const compressed = await compressImage(raw, maxDim, maxDim, quality, maxDataUrlChars);
      resolve(compressed);
    };
    reader.readAsDataURL(file);
  });
};

const isAnimatedImageDataUrl = (dataUrl?: string | null): boolean => {
  if (!dataUrl || typeof dataUrl !== 'string') return false;
  const trimmed = dataUrl.trim();
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('data:image/gif;')) return true;
  if (lower.startsWith('data:image/apng;')) return true;
  if (lower.startsWith('data:image/webp;base64,')) {
    try {
      const b64 = trimmed.slice(trimmed.indexOf(',') + 1, trimmed.indexOf(',') + 256);
      const bin = atob(b64);
      if (bin.includes('ANIM')) return true;
      const vp8xIdx = bin.indexOf('VP8X');
      if (vp8xIdx !== -1 && vp8xIdx + 8 < bin.length) {
        const flags = bin.charCodeAt(vp8xIdx + 8);
        if ((flags & 0x02) !== 0) return true;
      }
    } catch {}
  }
  return false;
};

// --- Banners Initialization ---
const INITIAL_BANNERS: Banner[] = [];

// --- Mock Data Initialization ---
const INITIAL_USER: User = {
  id: 0,
  name: 'مستخدم جديد',
  avatar: '',
  level: 1,
  gifts: 0,
  followers: 0,
  hasCompletedProfile: false,
};

const saveActiveTabSession = (loggedIn: boolean, userObj: User | null) => {
  try {
    if (loggedIn && userObj && Number(userObj.id) > 0) {
      sessionStorage.setItem('tab_is_logged_in', 'true');
      sessionStorage.setItem('tab_current_user', JSON.stringify(userObj));
      localStorage.setItem('is_logged_in', 'true');
      localStorage.setItem('current_user', JSON.stringify(userObj));
    } else {
      sessionStorage.setItem('tab_is_logged_in', 'false');
      sessionStorage.removeItem('tab_current_user');
      localStorage.removeItem('is_logged_in');
      localStorage.removeItem('current_user');
    }
  } catch (_) {}
};

const ACTIVE_ROOM_SESSION_STORAGE_KEY = 'lion_active_room_session_v1';

interface StoredRoomSession {
  roomId: number;
  userId: string;
  sessionId?: string;
  room: Room;
  isMinimized?: boolean;
  savedAt: number;
  updatedAt: number;
}

const loadStoredRoomSession = (expectedUserId?: string | number): StoredRoomSession | null => {
  try {
    const raw = localStorage.getItem(ACTIVE_ROOM_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredRoomSession;
    if (!parsed || !parsed.roomId || !parsed.userId || !parsed.room) return null;
    if (expectedUserId !== undefined && expectedUserId !== null && String(parsed.userId) !== String(expectedUserId)) {
      return null;
    }
    // Ignore sessions older than 6 hours client-side as well (server enforces authoritative TTL)
    if (Date.now() - Number(parsed.updatedAt || parsed.savedAt || 0) > 6 * 60 * 60 * 1000) {
      localStorage.removeItem(ACTIVE_ROOM_SESSION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

const saveStoredRoomSession = (
  userId: string | number | undefined,
  room: Room | null,
  opts?: { sessionId?: string; isMinimized?: boolean }
) => {
  try {
    if (!userId || Number(userId) <= 0 || !room?.id) return;
    const prev = loadStoredRoomSession(userId);
    const sameRoom = Boolean(prev && Number(prev.roomId) === Number(room.id));
    const now = Date.now();
    const record: StoredRoomSession = {
      roomId: Number(room.id),
      userId: String(userId),
      sessionId: opts?.sessionId || (sameRoom ? prev?.sessionId : undefined),
      room,
      isMinimized:
        typeof opts?.isMinimized === 'boolean'
          ? opts.isMinimized
          : sameRoom
            ? Boolean(prev?.isMinimized)
            : false,
      savedAt: sameRoom && prev?.savedAt ? prev.savedAt : now,
      updatedAt: now,
    };
    localStorage.setItem(ACTIVE_ROOM_SESSION_STORAGE_KEY, JSON.stringify(record));
  } catch (_) {}
};

const clearStoredRoomSession = () => {
  try {
    localStorage.removeItem(ACTIVE_ROOM_SESSION_STORAGE_KEY);
  } catch (_) {}
};

const LEGACY_MOCK_ROOM_IDS = new Set([52464, 54101, 55203, 101, 102, 103]);
const INITIAL_ROOMS: Room[] = [];

const PRESET_AVATARS = [
  { url: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=150&h=150&auto=format&fit=crop', gender: 'ذكر', label: 'شاب ملكي' },
  { url: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?q=80&w=150&h=150&auto=format&fit=crop', gender: 'ذكر', label: 'رجل أعمال' },
  { url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=150&h=150&auto=format&fit=crop', gender: 'ذكر', label: 'مستشار' },
  { url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=150&h=150&auto=format&fit=crop', gender: 'أنثى', label: 'أميرة العرب' },
  { url: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?q=80&w=150&h=150&auto=format&fit=crop', gender: 'أنثى', label: 'سيدة مجتمع' },
  { url: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?q=80&w=150&h=150&auto=format&fit=crop', gender: 'أنثى', label: 'لاعبة محترفة' },
];

const ARAB_COUNTRIES = [
  { flag: '🇸🇦', name: 'السعودية' },
  { flag: '🇦🇪', name: 'الإمارات' },
  { flag: '🇶🇦', name: 'قطر' },
  { flag: '🇰🇼', name: 'الكويت' },
  { flag: '🇴🇲', name: 'عمان' },
  { flag: '🇧🇭', name: 'البحرين' },
  { flag: '🇮🇶', name: 'العراق' },
  { flag: '🇪🇬', name: 'مصر' },
  { flag: '🇯🇴', name: 'الأردن' },
  { flag: '🇸🇾', name: 'سوريا' },
  { flag: '🇱🇧', name: 'لبنان' },
  { flag: '🇵🇸', name: 'فلسطين' },
  { flag: '🇾🇪', name: 'اليمن' },
  { flag: '🇩🇿', name: 'الجزائر' },
  { flag: '🇲🇦', name: 'المغرب' },
  { flag: '🇹🇳', name: 'تونس' },
  { flag: '🇱🇾', name: 'ليبيا' },
  { flag: '🇸🇩', name: 'السودان' },
  { flag: '🇸🇴', name: 'الصومال' },
  { flag: '🇹🇷', name: 'تركيا' },
  { flag: '🇵🇰', name: 'باكستان' },
  { flag: '🇮🇳', name: 'الهند' },
  { flag: '🇧🇩', name: 'بنغلادش' },
  { flag: '🇮🇩', name: 'إندونيسيا' },
  { flag: '🇵🇭', name: 'الفلبين' },
  { flag: '🇲🇾', name: 'ماليزيا' },
  { flag: '🇮🇷', name: 'إيران' },
  { flag: '🇩🇪', name: 'ألمانيا' },
  { flag: '🇺🇸', name: 'أمريكا' },
];

const FloatingRoomLuckyAndRocketWidget = memo(({
  roomLuckyBags,
  roomRocketState,
  userId,
  serverClockOffsetRef,
  isLowPerformanceMode,
  onOpenLuckyBag,
  onOpenRocketModal,
  onOpenGames,
}: {
  roomLuckyBags: RoomLuckyBag[];
  roomRocketState: RoomRocketState | null;
  userId: number | string;
  serverClockOffsetRef: MutableRefObject<number>;
  isLowPerformanceMode: boolean;
  onOpenLuckyBag: (bagId: string) => void;
  onOpenRocketModal: () => void;
  onOpenGames: () => void;
}) => {
  const endsAt = roomRocketState?.countdownEndsAt || null;
  const hasActiveBags = roomLuckyBags.length > 0;
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!hasActiveBags && !endsAt) return;
    setNowMs(Date.now());
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [hasActiveBags, endsAt]);

  const estNow = nowMs + serverClockOffsetRef.current;
  const activeBags = roomLuckyBags.filter(
    (b) =>
      b &&
      b.status !== 'expired' &&
      b.status !== 'finished' &&
      b.expiresAt > estNow &&
      b.claims.length < b.totalSlots &&
      b.remainingCoins > 0
  );
  const prioritizedBag =
    activeBags.find(
      (b) =>
        estNow >= b.unlockAt &&
        !b.claims.some((c) => String(c.userId) === String(userId))
    ) ||
    activeBags[0] ||
    null;

  const rocketLvl = roomRocketState?.pendingLevel || roomRocketState?.level || 1;
  const rocketTier = getRocketTierConfig(rocketLvl);
  const rocketCoins = Math.max(0, Math.floor(roomRocketState?.currentCoins || 0));
  const rocketTarget = Math.max(1, rocketTier.targetCoins);
  const rocketPct = Math.min(100, Math.round((rocketCoins / rocketTarget) * 100));
  const countdownSecs = endsAt
    ? Math.max(0, Math.ceil((endsAt - estNow) / 1000))
    : 0;

  return (
    <div
      style={{ bottom: 'calc(70px + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
      className="absolute end-2.5 sm:end-3.5 z-20 flex flex-col items-center gap-2"
    >
      {prioritizedBag && (() => {
        const isCountdown = estNow < prioritizedBag.unlockAt;
        const secsLeft = isCountdown
          ? Math.max(1, Math.ceil((prioritizedBag.unlockAt - estNow) / 1000))
          : Math.max(1, Math.ceil((prioritizedBag.expiresAt - estNow) / 1000));
        const hasClaimed = prioritizedBag.claims.some(
          (c) => String(c.userId) === String(userId)
        );
        return (
          <motion.button
            type="button"
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            whileTap={{ scale: 0.92 }}
            onClick={() => onOpenLuckyBag(prioritizedBag.id)}
            className="relative w-12 sm:w-13 flex flex-col items-center justify-center cursor-pointer select-none focus:outline-none"
            title="حقيبة الحظ"
            aria-label="حقيبة الحظ"
          >
            <div className="relative w-12 h-12 rounded-full flex items-center justify-center bg-[radial-gradient(circle,rgba(250,204,21,0.28)_0%,rgba(20,184,166,0.18)_55%,transparent_75%)]">
              {!isCountdown && !hasClaimed && !isLowPerformanceMode && (
                <img
                  src="/assets/lucky_svga/coin_rebate_burst_high.webp"
                  alt=""
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="absolute -inset-2 w-16 h-16 object-contain pointer-events-none opacity-85"
                />
              )}
              <div className="absolute inset-0.5 rounded-full border border-amber-200/35 animate-spin [animation-duration:10s]">
                <span className="absolute -top-0.5 left-1/2 w-1.5 h-1.5 rounded-full bg-amber-200 shadow-[0_0_6px_#FEF08A]" />
                <span className="absolute -bottom-0.5 left-1/2 w-1.5 h-1.5 rounded-full bg-amber-200 shadow-[0_0_6px_#FEF08A]" />
              </div>
              <LuckyBagArtwork size={38} withCoins={false} className="relative z-10 drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]" />
              {activeBags.length > 1 && (
                <span className="absolute -top-1 -right-1 z-20 min-w-[16px] h-4 px-1 rounded-full bg-[#FF5722] text-white text-[9px] font-black flex items-center justify-center border border-white/80 shadow tabular-nums">
                  {activeBags.length}
                </span>
              )}
            </div>
            <span
              className={`-mt-2 relative z-20 px-2 py-[1px] rounded-full text-[10px] font-black shadow-md tabular-nums border ${
                isCountdown
                  ? 'bg-black/75 text-[#FEF08A] border-white/20'
                  : hasClaimed
                  ? 'bg-black/75 text-emerald-300 border-emerald-400/35'
                  : 'bg-[#FF5722] text-white border-[#FEF08A] animate-pulse'
              }`}
            >
              {isCountdown ? `${secsLeft}s` : hasClaimed ? `${secsLeft}s` : 'افتح'}
            </span>
          </motion.button>
        );
      })()}

      {/* Rocket Button (above Games button) */}
      <motion.button
        type="button"
        whileTap={{ scale: 0.92 }}
        onClick={onOpenRocketModal}
        className="w-11 sm:w-12 flex flex-col items-center justify-center cursor-pointer select-none focus:outline-none"
        title={`صاروخ الغرفة · ${rocketTier.name} (${rocketPct}%)`}
        aria-label="صاروخ الغرفة"
      >
        {countdownSecs > 0 && (
          <span className="mb-0.5 px-1.5 py-[1px] rounded-md bg-amber-500 text-slate-950 text-[9px] font-black shadow-md tabular-nums">
            {countdownSecs}ث
          </span>
        )}
        <div className="flex items-center justify-center">
          <RocketSvgArtwork level={rocketLvl} size={44} animated={false} />
        </div>
        <div className="w-10 sm:w-11 h-[7px] -mt-1 rounded-full bg-white/30 border border-white/40 overflow-hidden shadow-[0_2px_8px_rgba(0,0,0,0.45)] p-[1px]">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${countdownSecs > 0 ? 100 : rocketPct > 0 ? Math.max(8, rocketPct) : 0}%`,
              background: rocketTier.progressGradient,
            }}
          />
        </div>
      </motion.button>

      {/* Games Button (directly above Gifts button) */}
      <motion.button
        type="button"
        whileTap={{ scale: 0.92 }}
        onClick={onOpenGames}
        className="w-11 h-11 sm:w-12 sm:h-12 rounded-full p-[2px] border-b-[3px] border-b-[#1E103D] shadow-[0_4px_12px_rgba(147,197,253,0.34),inset_0_1px_0_rgba(255,255,255,0.75)] transition-transform shrink-0 cursor-pointer"
        style={{ background: 'linear-gradient(135deg, #F9A8D4 0%, #FDE68A 34%, #86EFAC 68%, #93C5FD 100%)' }}
        title="لوحة الألعاب"
        aria-label="لوحة الألعاب"
      >
        <span className="w-full h-full rounded-full bg-[#120D21]/92 flex items-center justify-center overflow-hidden">
          <svg viewBox="0 0 36 36" className="w-7.5 h-7.5 sm:w-8 sm:h-8" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="footerPadBody" x1="6" y1="8" x2="30" y2="27" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#60A5FA" />
                <stop offset="38%" stopColor="#5EEAD4" />
                <stop offset="72%" stopColor="#C084FC" />
                <stop offset="100%" stopColor="#EC4899" />
              </linearGradient>
              <linearGradient id="footerPadLeftGrip" x1="5" y1="14" x2="14" y2="30" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#818CF8" />
                <stop offset="55%" stopColor="#4F46E5" />
                <stop offset="100%" stopColor="#2563EB" />
              </linearGradient>
              <linearGradient id="footerPadRightGrip" x1="22" y1="12" x2="32" y2="25" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#A5F3FC" />
                <stop offset="55%" stopColor="#60A5FA" />
                <stop offset="100%" stopColor="#6366F1" />
              </linearGradient>
              <linearGradient id="footerPadRim" x1="10" y1="20" x2="26" y2="29" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#D946EF" />
                <stop offset="100%" stopColor="#9333EA" />
              </linearGradient>
            </defs>
            <path d="M8.5 13.5C9.5 11.7 11.4 11 13.2 11.2L11.2 13.5H8.5Z" fill="#F472B6" />
            <path d="M20.8 9.2C22.4 8.6 24.1 8.8 25.4 9.8L22.5 11L20.8 9.2Z" fill="#FDE047" />
            <path d="M7 18.5C5.5 23 6.2 28.5 9.6 29.4C12.2 30.1 13.8 26.8 15.2 24.4L21.5 22.8C23.4 23.8 26 24.8 28.3 23.6C31.2 22 30.6 17.5 29.2 14.5L7 18.5Z" fill="url(#footerPadRim)" />
            <path d="M6.8 16.5C5.2 20.8 6.4 27 9.4 27.9C11.8 28.6 13.4 25.5 14.6 22.5L13.5 15.2L6.8 16.5Z" fill="url(#footerPadLeftGrip)" />
            <path d="M22.2 11.2C25.4 10 28.6 11.8 29.8 15.5C30.8 18.5 29.6 21.8 27 22.1C24.8 22.3 23.2 20.6 21.8 18.8L22.2 11.2Z" fill="url(#footerPadRightGrip)" />
            <path d="M7.8 15.2C9.2 12.8 12.2 12.2 15.4 12.2L20.6 10.6C23.6 9.6 26.8 10.4 28.4 12.8C29.8 15 28.8 18.8 26.4 19.6C24.4 20.2 22.4 19 20.8 18.5L15.4 20.2C14.1 21.5 12.6 24.2 10.3 24.2C7.4 24.2 6.2 18 7.8 15.2Z" fill="url(#footerPadBody)" />
            <ellipse cx="18.2" cy="13.5" rx="4.2" ry="1.6" transform="rotate(-16 18.2 13.5)" fill="white" fillOpacity="0.32" />
            <g transform="translate(11.3 16.2) rotate(-14)">
              <rect x="-1" y="-2.6" width="2" height="5.2" rx="0.8" fill="#FB923C" stroke="#FDE047" strokeWidth="0.35" />
              <rect x="-2.6" y="-1" width="5.2" height="2" rx="0.8" fill="#FB923C" stroke="#FDE047" strokeWidth="0.35" />
            </g>
            <circle cx="24" cy="11.8" r="1.05" fill="#FDE047" />
            <circle cx="25.9" cy="13.1" r="1.05" fill="#FACC15" />
            <circle cx="22.1" cy="13.1" r="1.05" fill="#FACC15" />
            <circle cx="24" cy="14.4" r="1.05" fill="#F59E0B" />
            <ellipse cx="15.8" cy="19.3" rx="1.65" ry="1.25" fill="#F59E0B" stroke="#FDE68A" strokeWidth="0.4" />
            <ellipse cx="21.5" cy="17.2" rx="1.65" ry="1.25" fill="#2563EB" stroke="#93C5FD" strokeWidth="0.4" />
          </svg>
        </span>
      </motion.button>
    </div>
  );
});
FloatingRoomLuckyAndRocketWidget.displayName = 'FloatingRoomLuckyAndRocketWidget';

export default function App() {
  const { dir: appDir, lang: appLang } = useAppI18n();
  const {
    isOnline,
    isChecking: isCheckingConnection,
    recheckConnection,
  } = useConnectivityStatus();
  const isOnlineRef = useRef<boolean>(isOnline);
  isOnlineRef.current = isOnline;
  const wasOnlineRef = useRef<boolean>(isOnline);

  const [showWelcomePoster, setShowWelcomePoster] = useState<boolean>(true);

  const [currentPage, setCurrentPage] = useState<'rooms' | 'moments' | 'chat' | 'profile'>(() => {
    try {
      const tab = new URLSearchParams(window.location.search).get('tab');
      if (tab === 'chat' || tab === 'profile' || tab === 'rooms' || tab === 'moments') return tab;
    } catch {}
    return 'rooms';
  });
  const [visitedTabs, setVisitedTabs] = useState<{ moments: boolean; chat: boolean; profile: boolean }>({
    moments: currentPage === 'moments',
    chat: currentPage === 'chat',
    profile: currentPage === 'profile',
  });
  const navigateToMainTab = useCallback((tab: 'rooms' | 'moments' | 'chat' | 'profile') => {
    if (tab !== 'rooms') {
      setVisitedTabs((prev) => (prev[tab] ? prev : { ...prev, [tab]: true }));
    }
    startTransition(() => {
      setCurrentPage(tab);
    });
  }, []);
  const [isLowPerformanceMode, setIsLowPerformanceMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      try {
        return localStorage.getItem('low_performance_mode') === 'true';
      } catch {}
    }
    return false;
  });

  const toggleLowPerformanceMode = () => {
    setIsLowPerformanceMode(prev => {
      const next = !prev;
      try {
        localStorage.setItem('low_performance_mode', next ? 'true' : 'false');
      } catch {}
      return next;
    });
  };

  const [appTheme, setAppTheme] = useState<string>(() => {
    return localStorage.getItem('app_theme') || 'standard';
  });

  const getActorHeaders = (): Record<string, string> => {
    return getAuthHeaders({ 'Content-Type': 'application/json' });
  };

  const cloudHydratedRef = useRef(false);
  const cloudUserSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reportFirestoreSyncError = useCallback((err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err || '');
    if (msg.includes('Quota exceeded') || msg.includes('resource-exhausted')) {
      dispatchAppToast('تم الوصول للحد اليومي لقاعدة البيانات، سيتم استئناف الحفظ تلقائياً غداً', 'error');
    } else {
      console.warn('[Firestore Sync]:', msg);
    }
  }, []);

  const handleUpdateTheme = (newTheme: string) => {
    setAppTheme(newTheme);
    localStorage.setItem('app_theme', newTheme);
    fetch('/api/theme', {
      method: 'POST',
      headers: getActorHeaders(),
      body: JSON.stringify({ theme: newTheme })
    }).catch(err => console.error("Failed to sync theme to server:", err));
    void syncThemeToFirestore(newTheme).catch(reportFirestoreSyncError);
  };

  // Device Fingerprint
  const [myDeviceId] = useState(() => {
    let devId = localStorage.getItem('my_device_id');
    if (!devId) {
      devId = 'DEV-' + Math.floor(100000 + Math.random() * 900000);
      localStorage.setItem('my_device_id', devId);
    }
    return devId;
  });

  // Ban management states (loads live lists safely)
  const [bannedUsers, setBannedUsers] = useState<string[]>(() =>
    safeParseLocalArray<string>('banned_users')
  );
  const [bannedDevices, setBannedDevices] = useState<string[]>(() =>
    safeParseLocalArray<string>('banned_devices')
  );

  // Sync state intervals to retrieve any active bans periodically
  useEffect(() => {
    const syncBans = () => {
      setBannedUsers(safeParseLocalArray<string>('banned_users'));
      setBannedDevices(safeParseLocalArray<string>('banned_devices'));
      setLockedRoomIds(safeParseLocalArray<number>('locked_room_ids'));
    };
    window.addEventListener('storage', syncBans);
    return () => {
      window.removeEventListener('storage', syncBans);
    };
  }, []);

  // Locked rooms list
  const [lockedRoomIds, setLockedRoomIds] = useState<number[]>(() =>
    safeParseLocalArray<number>('locked_room_ids')
  );

  // Ephemeral Live Royal Broadcast state (never persisted in localStorage so returning users never see old broadcasts)
  const [activeBroadcast, setActiveBroadcast] = useState<{ id: string; text: string } | null>(null);
  const seenBroadcastIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    try {
      localStorage.removeItem('global_broadcast');
      localStorage.removeItem('dismissed_broadcast');
    } catch (_) {}
  }, []);
  const enqueueLiveBroadcast = (id: string, text: string) => {
    const cleanText = (text || '').trim();
    if (!cleanText) {
      setActiveBroadcast(null);
      return;
    }
    if (seenBroadcastIdsRef.current.has(id)) return;
    seenBroadcastIdsRef.current.add(id);
    if (seenBroadcastIdsRef.current.size > 50) {
      const oldest = seenBroadcastIdsRef.current.values().next().value;
      if (oldest) seenBroadcastIdsRef.current.delete(oldest);
    }
    setActiveBroadcast({ id, text: cleanText });
  };
  const [showOwnerPanel, setShowOwnerPanel] = useState(false);
  const [ownerPanelServerVerified, setOwnerPanelServerVerified] = useState(false);
  const ownerPanelCheckingRef = useRef(false);
  const [showRechargeAgencyModal, setShowRechargeAgencyModal] = useState(false);
  const [showFamilyModal, setShowFamilyModal] = useState(false);
  const [families, setFamilies] = useState<Family[]>([]);
  const [relationships, setRelationships] = useState<UserRelationship[]>([]);
  const relationshipsRef = useRef<UserRelationship[]>([]);
  useEffect(() => {
    relationshipsRef.current = relationships;
  }, [relationships]);
  const [relationshipRequests, setRelationshipRequests] = useState<RelationshipRequest[]>([]);
  const [focusFamilyForPage, setFocusFamilyForPage] = useState<Family | null>(null);
  const [openFamilyToRanking, setOpenFamilyToRanking] = useState(false);
  const [openFamilyToCreate, setOpenFamilyToCreate] = useState(false);

  // Room Edit Modal state
  const [showEditRoomModal, setShowEditRoomModal] = useState(false);
  const [editRoomName, setEditRoomName] = useState('');
  const [editRoomDesc, setEditRoomDesc] = useState('');
  const [editRoomImage, setEditRoomImage] = useState('');
  const [editRoomBackground, setEditRoomBackground] = useState('');
  const [editRoomMaxSeats, setEditRoomMaxSeats] = useState<number>(10);
  const [editRoomLanguage, setEditRoomLanguage] = useState('اللغة العربية');
  const [editRoomCountry, setEditRoomCountry] = useState('');
  const [editRoomTag, setEditRoomTag] = useState('');
  const [editRoomAnnouncement, setEditRoomAnnouncement] = useState('');
  const [editRoomPasscode, setEditRoomPasscode] = useState('');
  const editRoomImageRef = useRef<HTMLInputElement>(null);
  const editRoomBgRef = useRef<HTMLInputElement>(null);

  const handleEditRoomImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async () => {
        if (reader.result) {
          const compressed = await compressImage(reader.result as string, 400, 400, 0.8);
          setEditRoomImage(compressed);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleEditRoomBgUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async () => {
        if (reader.result) {
          const compressed = await compressImage(reader.result as string, 800, 1400, 0.82);
          setEditRoomBackground(compressed);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveRoomEdits = (e: FormEvent) => {
    e.preventDefault();
    if (!activeRoom) return;
    if (!editRoomName.trim()) {
      dispatchAppToast('يرجى إدخال اسم الغرفة', 'error');
      return;
    }

    const updatedRoom: Room = {
      ...activeRoom,
      name: editRoomName.trim(),
      description: editRoomDesc.trim(),
      image: editRoomImage || activeRoom.image,
      background: editRoomBackground || undefined,
      maxSeats: editRoomMaxSeats || 10,
      language: editRoomLanguage.trim() || 'اللغة العربية',
      country: editRoomCountry.trim() || undefined,
      tag: editRoomTag.trim() || undefined,
      announcement: editRoomAnnouncement.trim() || undefined,
      passcode: editRoomPasscode.trim() || undefined,
      hasPasscode: Boolean(editRoomPasscode.trim()),
    };

    setActiveRoom(updatedRoom);

    const updatedRooms = rooms.map(r => String(r.id) === String(activeRoom.id) ? updatedRoom : r);
    handleUpdateRooms(updatedRooms);

    setShowEditRoomModal(false);
  };

  const handleToggleRoomModerator = (targetUserId: number) => {
    if (!activeRoom || !targetUserId || Number(targetUserId) === Number(activeRoom.ownerId)) return;
    const currentAdmins = Array.isArray(activeRoom.adminIds)
      ? activeRoom.adminIds.map(Number).filter(Boolean)
      : [];
    const exists = currentAdmins.includes(Number(targetUserId));
    if (!exists && currentAdmins.length >= 30) {
      dispatchAppToast('الحد الأقصى للمشرفين في الغرفة هو 30 مشرفاً', 'error');
      return;
    }
    const nextAdmins = exists
      ? currentAdmins.filter((id) => id !== Number(targetUserId))
      : [...currentAdmins, Number(targetUserId)];
    const updatedRoom: Room = { ...activeRoom, adminIds: nextAdmins };
    setActiveRoom(updatedRoom);
    handleUpdateRooms(rooms.map((r) => (String(r.id) === String(activeRoom.id) ? updatedRoom : r)));
  };

  // Banners state
  const lastBannerUpdateTimeRef = useRef<number>(0);
  const [banners, setBanners] = useState<Banner[]>(() => {
    try {
      const saved = localStorage.getItem('app_banners');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((b: any) => b && b.id !== 'b1' && b.id !== 'b2' && b.id !== 'b3' && b.id !== 'pk_king_banner');
        }
      }
      return INITIAL_BANNERS;
    } catch {
      return INITIAL_BANNERS;
    }
  });

  const handleUpdateBanners = (newBanners: Banner[]) => {
    const prevBanners = banners;
    lastBannerUpdateTimeRef.current = Date.now();
    setBanners(newBanners);
    localStorage.setItem('app_banners', JSON.stringify(newBanners));
    fetch('/api/banners', {
      method: 'POST',
      headers: getActorHeaders(),
      body: JSON.stringify({ banners: newBanners })
    }).catch(err => console.error("Failed to sync banners inside cloud:", err));
    void syncBannersToFirestore(newBanners, prevBanners).catch(reportFirestoreSyncError);
  };

  const triggerGlobalBroadcast = async (msg: string) => {
    const cleanMsg = (msg || '').trim();
    if (!cleanMsg) {
      setActiveBroadcast(null);
    }
    try {
      const res = await fetch('/api/broadcast', {
        method: 'POST',
        headers: getActorHeaders(),
        body: JSON.stringify({ broadcastMessage: cleanMsg })
      });
      if (res.ok && cleanMsg) {
        const data = await res.json();
        if (data?.broadcastMessage) {
          enqueueLiveBroadcast(data.broadcastId || `bc-local-${Date.now()}`, data.broadcastMessage);
        }
      }
    } catch (err) {
      console.error("Failed to sync broadcast:", err);
    }
  };

  const userSyncQueueRef = useRef<Promise<void>>(Promise.resolve());
  const pendingServerOpsCountRef = useRef<number>(0);
  const lastLocalCoinsUpdateRef = useRef<number>(0);
  const regUsersPersistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const schedulePersistRegisteredUsers = useCallback((list: any[]) => {
    if (regUsersPersistTimerRef.current) {
      clearTimeout(regUsersPersistTimerRef.current);
    }
    regUsersPersistTimerRef.current = setTimeout(() => {
      regUsersPersistTimerRef.current = null;
      try {
        localStorage.setItem('registered_users', JSON.stringify(list));
      } catch (_) {}
    }, 550);
  }, []);

  const getNextMonotonicTs = (baseTs = 0): number => {
    const prevUserTs = Number((userRef.current as any)?.updatedAt || 0);
    const nextTs = Math.max(Date.now(), prevUserTs + 1, lastLocalCoinsUpdateRef.current + 1, baseTs + 1);
    lastLocalCoinsUpdateRef.current = nextTs;
    return nextTs;
  };

  const applyLocalRegisteredUserUpdate = (unifiedUser: User & { updatedAt?: number }): any[] => {
    const nowTs = Number(unifiedUser.updatedAt || Date.now());
    const currentRegList = registeredUsersRef.current || registeredUsers;
    const normEmail = String(unifiedUser.email || '').trim().toLowerCase();
    const matchEntry = (u: any) => {
      if (!u || !u.user) return false;
      if (String(u.user.id) === String(unifiedUser.id)) return true;
      if (normEmail && (normEmail === 'owner@arabvoice.com' || !normEmail.endsWith('@arabvoice.com'))) {
        const uEmail = String(u.email || u.user.email || '').trim().toLowerCase();
        return uEmail === normEmail;
      }
      return false;
    };
    const exists = currentRegList.some(matchEntry);
    let updatedUsers: any[];

    if (exists) {
      updatedUsers = currentRegList.map(u => {
        if (matchEntry(u)) {
          return { ...u, email: unifiedUser.email || u.email, user: unifiedUser, updatedAt: nowTs };
        }
        return u;
      });
    } else {
      updatedUsers = [
        ...currentRegList,
        {
          email: unifiedUser.email || `${unifiedUser.id}@arabvoice.com`,
          user: unifiedUser,
          updatedAt: nowTs
        }
      ];
    }

    registeredUsersRef.current = updatedUsers;
    setRegisteredUsers(updatedUsers);
    schedulePersistRegisteredUsers(updatedUsers);
    return updatedUsers;
  };

  const handleUpdateRegisteredUsers = (newUsers: any[], authoritativeUserId?: number | string) => {
    const sanitized = Array.isArray(newUsers)
      ? newUsers.map((entry: any) => {
          if (!entry || typeof entry !== 'object') return entry;
          const { password: _pw, passwordHash: _pwh, ...rest } = entry;
          return rest;
        })
      : [];
    registeredUsersRef.current = sanitized;
    setRegisteredUsers(sanitized);
    schedulePersistRegisteredUsers(sanitized);
    const payloadUsers =
      authoritativeUserId !== undefined && authoritativeUserId !== null
        ? sanitized.filter((u: any) => u && u.user && String(u.user.id) === String(authoritativeUserId))
        : sanitized;
    const bodyPayload = JSON.stringify({
      registeredUsers: payloadUsers.length > 0 ? payloadUsers : sanitized,
      authoritativeUserId
    });
    if (isBrowserOffline()) {
      return;
    }
    // Serialize user sync POSTs sequentially so rapid bets/spends never arrive out of order on the server
    pendingServerOpsCountRef.current += 1;
    userSyncQueueRef.current = userSyncQueueRef.current
      .then(() =>
        fetchWithTimeout('/api/registered-users', {
          method: 'POST',
          headers: getActorHeaders(),
          body: bodyPayload
        }, 5000).then(() => {})
      )
      .catch(err => console.error("Failed to sync registered users to cloud:", err))
      .finally(() => {
        pendingServerOpsCountRef.current = Math.max(0, pendingServerOpsCountRef.current - 1);
      });
  };

  const handleUpdateUser = (updatedUser: User) => {
    // 1. Sync all balance representations to the unified single wallet balance
    const baseUser = userRef.current || user;
    const currentBal = getUnifiedBalance(baseUser);
    let targetBalance = currentBal;

    if (updatedUser.gifts !== undefined && updatedUser.gifts !== currentBal) {
      targetBalance = updatedUser.gifts;
    } else if (updatedUser.coins !== undefined && updatedUser.coins !== currentBal) {
      targetBalance = updatedUser.coins;
    } else if (updatedUser.fishingCoins !== undefined && updatedUser.fishingCoins !== currentBal) {
      targetBalance = updatedUser.fishingCoins;
    } else if (updatedUser.fruitCoins !== undefined && updatedUser.fruitCoins !== currentBal) {
      targetBalance = updatedUser.fruitCoins;
    } else {
      targetBalance = getUnifiedBalance(updatedUser);
    }

    // 2. Always advance monotonic timestamp so client edits never lose to stale server/cloud snapshots or clock skew
    const now = getNextMonotonicTs(Number((updatedUser as any)?.updatedAt || 0));

    // 3. Strictly synchronize all balance fields in the user object with authoritative updatedAt
    const unifiedUser = {
      ...syncUnifiedBalance(updatedUser, targetBalance),
      updatedAt: now
    } as User & { updatedAt?: number };

    userRef.current = unifiedUser;
    setUser(unifiedUser);
    saveActiveTabSession(true, unifiedUser);

    // 4. Update local registeredUsers list & queue serialized server update
    const updatedUsers = applyLocalRegisteredUserUpdate(unifiedUser);
    handleUpdateRegisteredUsers(updatedUsers, unifiedUser.id);

    // 5. Debounced cloud profile sync when signed into verified Google account (prevents rapid game-tick write spam)
    if (auth.currentUser?.emailVerified) {
      if (cloudUserSyncTimerRef.current) {
        clearTimeout(cloudUserSyncTimerRef.current);
      }
      cloudUserSyncTimerRef.current = setTimeout(() => {
        cloudUserSyncTimerRef.current = null;
        void syncUserProfileToFirestore(userRef.current || unifiedUser).catch(reportFirestoreSyncError);
      }, 3000);
    }
  };

  // Applies authoritative server-confirmed RSG wallet updates locally without firing POST /api/registered-users
  const handleRsgWalletSynced = (balance: number, walletVersion?: number) => {
    const baseUser = userRef.current || user;
    if (!baseUser) return;
    const safeBal = Math.max(0, Math.floor(balance));
    const now = getNextMonotonicTs(0);
    const unifiedUser = {
      ...syncUnifiedBalance(baseUser, safeBal),
      ...(typeof walletVersion === 'number' && walletVersion > 0 ? { walletVersion } : {}),
      updatedAt: now,
    } as User & { updatedAt?: number; walletVersion?: number };
    userRef.current = unifiedUser;
    setUser(unifiedUser);
    saveActiveTabSession(true, unifiedUser);
    applyLocalRegisteredUserUpdate(unifiedUser);
  };

  const handleUpdateRooms = (newRooms: Room[]) => {
    const prevRooms = roomsRef.current || rooms;
    setRooms(newRooms);
    localStorage.setItem('app_rooms', JSON.stringify(newRooms));
    fetch('/api/rooms/sync', {
      method: 'POST',
      headers: getActorHeaders(),
      body: JSON.stringify({ rooms: newRooms })
    }).catch(err => console.error("Failed to sync room list to cloud:", err));
    void syncRoomsDiffToFirestore(newRooms, prevRooms).catch(reportFirestoreSyncError);
  };

  const handleUpdateLockedRoomIds = (newLocked: number[]) => {
    setLockedRoomIds(newLocked);
    localStorage.setItem('locked_room_ids', JSON.stringify(newLocked));
    fetch('/api/locked-room-ids', {
      method: 'POST',
      headers: getActorHeaders(),
      body: JSON.stringify({ lockedRoomIds: newLocked })
    }).catch(err => console.error("Failed to sync locked rooms list to cloud:", err));
  };
  
  // Auth states (prefer tab-scoped sessionStorage so two tabs in one browser keep independent accounts)
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    try {
      const tabVal = sessionStorage.getItem('tab_is_logged_in');
      if (tabVal === 'true') return true;
      if (tabVal === 'false') return false;
      const localVal = localStorage.getItem('is_logged_in') === 'true';
      sessionStorage.setItem('tab_is_logged_in', localVal ? 'true' : 'false');
      return localVal;
    } catch {
      return localStorage.getItem('is_logged_in') === 'true';
    }
  });
  
  const [user, setUser] = useState<User>(() => {
    purgeLegacyGameStorage();
    try {
      const tabUser = sessionStorage.getItem('tab_current_user');
      const rawUserStr = tabUser || localStorage.getItem('current_user');
      if (rawUserStr) {
        const parsed = JSON.parse(rawUserStr);
        const parsedName = String(parsed?.name || '');
        const parsedEmail = String(parsed?.email || '').trim().toLowerCase();
        if (
          parsed &&
          (Number(parsed.id) === 53502 ||
            Number(parsed.id) === 10000 ||
            parsedEmail === 'owner2@arabvoice.com' ||
            parsedEmail === 'demo@arabvoice.com' ||
            parsedName.includes('عضو تجريبي') ||
            (parsedName.includes('سمو الأمير') && Number(parsed.id) !== 52464) ||
            Number(parsed.id) <= 0)
        ) {
          localStorage.removeItem('current_user');
          sessionStorage.removeItem('tab_current_user');
          return INITIAL_USER;
        }
        if (Number(parsed?.id) === 52464 && parsedName.includes('سمو الأمير')) {
          parsed.name = 'MR';
        }
        const synced = syncUnifiedBalance(parsed, getUnifiedBalance(parsed));
        if (!tabUser) {
          sessionStorage.setItem('tab_current_user', JSON.stringify(synced));
        }
        return synced;
      }
      return INITIAL_USER;
    } catch {
      return INITIAL_USER;
    }
  });

  const isPurgedLegacyAccount = (u: any): boolean => {
    if (!u || !u.user) return true;
    const uid = Number(u.user.id);
    const email = String(u.email || u.user.email || '').trim().toLowerCase();
    const name = String(u.user.name || '');
    if (uid === 53502 || uid === 10000 || uid <= 0) return true;
    if (email === 'owner2@arabvoice.com' || email === 'demo@arabvoice.com') return true;
    if (name.includes('عضو تجريبي') || name.includes('سمو الأمير')) return true;
    return false;
  };

  const [registeredUsers, setRegisteredUsers] = useState<{email: string; password?: string; user: User}[]>(() => {
    try {
      const saved = localStorage.getItem('registered_users');
      let list = saved ? JSON.parse(saved) : [];
      if (!Array.isArray(list)) list = [];
      
      const preLen = list.length;
      let modified = false;
      list = list
        .filter((u: any) => !isPurgedLegacyAccount(u))
        .map((u: any) => {
          if ('password' in u || 'passwordHash' in u) {
            modified = true;
            const { password: _pw, passwordHash: _pwh, ...rest } = u;
            return rest;
          }
          return u;
        });
      if (list.length !== preLen) modified = true;

      if (modified) {
        localStorage.setItem('registered_users', JSON.stringify(list));
      }
      return list;
    } catch {
      return [];
    }
  });

  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [loginMethod, setLoginMethod] = useState<'otp' | 'password'>('otp');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [emailOtpCode, setEmailOtpCode] = useState('');
  const [otpSentEmail, setOtpSentEmail] = useState('');
  const [otpSentPurpose, setOtpSentPurpose] = useState<'login' | 'signup' | null>(null);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);
  const [emailOtpSuccessMessage, setEmailOtpSuccessMessage] = useState('');
  const [authError, setAuthError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isGoogleAuthLoading, setIsGoogleAuthLoading] = useState(false);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setOtpCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpCooldown]);

  // Profile completion states
  const [profileName, setProfileName] = useState(() => user.name && user.name !== 'مستخدم جديد' ? user.name : '');
  const [profileAvatar, setProfileAvatar] = useState(() => user.avatar || '');
  const [profileBirthDate, setProfileBirthDate] = useState(() => user.birthDate || '');
  const [profileCountry, setProfileCountry] = useState(() => user.country || '🇸🇦 المملكة العربية السعودية');
  const [profileGender, setProfileGender] = useState<'ذكر' | 'أنثى'>(() => user.gender || 'ذكر');
  const [profileBio, setProfileBio] = useState(() => user.bio || '');
  const [profileAlbum, setProfileAlbum] = useState<string[]>(() =>
    Array.isArray(user.album) ? user.album : []
  );
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  const startEditProfile = () => {
    setProfileName(user.name || '');
    setProfileAvatar(user.avatar || '');
    setProfileBio(user.bio || '');
    setProfileAlbum(Array.isArray(user.album) ? user.album : []);
    setProfileBirthDate(user.birthDate || '');
    setProfileCountry(user.country || '🇸🇦 المملكة العربية السعودية');
    setProfileGender(user.gender || 'ذكر');
    setIsEditingProfile(true);
    setAuthError('');
  };

   const [rooms, setRooms] = useState<Room[]>(() => {
    try {
      const saved = localStorage.getItem('app_rooms');
      if (!saved) return INITIAL_ROOMS;
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed)
        ? parsed.filter((r: any) => r && !LEGACY_MOCK_ROOM_IDS.has(Number(r.id)))
        : INITIAL_ROOMS;
    } catch {
      return INITIAL_ROOMS;
    }
  });

  // Real-time live online user counts per room
  const [liveRoomCounts, setLiveRoomCounts] = useState<Record<string, number>>({});

  const roomsPersistedInitRef = useRef(false);
  useEffect(() => {
    if (!roomsPersistedInitRef.current) {
      roomsPersistedInitRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem('app_rooms', JSON.stringify(rooms));
      } catch {}
    }, 450);
    return () => window.clearTimeout(timer);
  }, [rooms]);
  const roomsRef = useRef<Room[]>(rooms);
  useEffect(() => {
    roomsRef.current = rooms;
  }, [rooms]);

  const userRef = useRef<User>(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const registeredUsersRef = useRef(registeredUsers);
  useEffect(() => {
    registeredUsersRef.current = registeredUsers;
  }, [registeredUsers]);

  useEffect(() => {
    if (!isLoggedIn) return;
    const currentId = userRef.current?.id;
    if (!currentId) return;

    const matched = registeredUsers.find(u => String(u.user.id) === String(currentId));
    if (!matched || !matched.user) return;

    const serverUser = matched.user;
    const now = Date.now();
    const isRecentLocalChange = (now - lastLocalCoinsUpdateRef.current) < 15000;

    setUser(prevUser => {
      if (!prevUser || String(prevUser.id) !== String(serverUser.id)) return prevUser;

      const currentBal = getUnifiedBalance(prevUser);
      const serverBal = getUnifiedBalance(serverUser);
      const currentDiamonds = typeof prevUser.diamonds === 'number' ? Math.max(0, Math.floor(prevUser.diamonds)) : 0;
      const serverDiamonds = typeof serverUser.diamonds === 'number' ? Math.max(0, Math.floor(serverUser.diamonds)) : 0;
      const localUpdatedAt = (prevUser as any)?.updatedAt || lastLocalCoinsUpdateRef.current || 0;
      const serverUpdatedAt = (matched as any)?.updatedAt || (serverUser as any)?.updatedAt || 0;

      // NEVER overwrite a newer local balance with an older server/cloud snapshot even after 15s!
      const serverIsStrictlyNewer = serverUpdatedAt > localUpdatedAt;
      const untimedInitial = serverUpdatedAt === 0 && localUpdatedAt === 0 && !isRecentLocalChange;
      const targetUnifiedBal = (serverIsStrictlyNewer || untimedInitial) ? serverBal : currentBal;
      const targetDiamonds = (serverIsStrictlyNewer || untimedInitial) ? serverDiamonds : currentDiamonds;
      const currentWealthXp = typeof prevUser.wealthXp === 'number' ? Math.max(0, Math.floor(prevUser.wealthXp)) : 0;
      const serverWealthXp = typeof serverUser.wealthXp === 'number' ? Math.max(0, Math.floor(serverUser.wealthXp)) : 0;
      const targetWealthXp = (serverIsStrictlyNewer || untimedInitial) ? Math.max(serverWealthXp, currentWealthXp) : Math.max(currentWealthXp, serverWealthXp);
      const currentCharismaXp = typeof prevUser.charismaXp === 'number' ? Math.max(0, Math.floor(prevUser.charismaXp)) : currentDiamonds;
      const serverCharismaXp = typeof serverUser.charismaXp === 'number' ? Math.max(0, Math.floor(serverUser.charismaXp)) : serverDiamonds;
      const targetCharismaXp = (serverIsStrictlyNewer || untimedInitial) ? Math.max(serverCharismaXp, currentCharismaXp) : Math.max(currentCharismaXp, serverCharismaXp);

      // Check if any visible or internal fields actually changed
      const prevMedalsStr = Array.isArray(prevUser.unlockedMedalIds) ? prevUser.unlockedMedalIds.join(',') : '';
      const serverMedalsStr = Array.isArray(serverUser.unlockedMedalIds) ? serverUser.unlockedMedalIds.join(',') : '';
      const prevFollowingStr = Array.isArray(prevUser.followingIds) ? prevUser.followingIds.join(',') : '';
      const serverFollowingStr = Array.isArray(serverUser.followingIds) ? serverUser.followingIds.join(',') : '';
      const prevFollowerIdsStr = Array.isArray(prevUser.followerIds) ? prevUser.followerIds.join(',') : '';
      const serverFollowerIdsStr = Array.isArray(serverUser.followerIds) ? serverUser.followerIds.join(',') : '';
      const isDifferent =
        prevUser.name !== serverUser.name ||
        prevUser.avatar !== serverUser.avatar ||
        prevUser.level !== serverUser.level ||
        currentBal !== targetUnifiedBal ||
        currentDiamonds !== targetDiamonds ||
        currentWealthXp !== targetWealthXp ||
        currentCharismaXp !== targetCharismaXp ||
        prevUser.followers !== serverUser.followers ||
        prevFollowingStr !== serverFollowingStr ||
        prevFollowerIdsStr !== serverFollowerIdsStr ||
        prevUser.country !== serverUser.country ||
        prevUser.gender !== serverUser.gender ||
        prevUser.hasCompletedProfile !== serverUser.hasCompletedProfile ||
        (prevUser.activityStreakDays || 0) !== (serverUser.activityStreakDays || 0) ||
        (prevUser.totalActiveDays || 0) !== (serverUser.totalActiveDays || 0) ||
        (prevUser.voiceMinutesTotal || 0) !== (serverUser.voiceMinutesTotal || 0) ||
        (prevUser.giftsSentCount || 0) !== (serverUser.giftsSentCount || 0) ||
        (prevUser.totalRechargedCoins || 0) !== (serverUser.totalRechargedCoins || 0) ||
        prevMedalsStr !== serverMedalsStr ||
        (prevUser.vipLevel || 0) !== (serverUser.vipLevel || 0) ||
        (prevUser.familyId || 0) !== (serverUser.familyId || 0);

      if (!isDifferent) {
        return prevUser;
      }

      const nextUser = syncUnifiedBalance({
        ...prevUser,
        ...serverUser,
        diamonds: targetDiamonds,
        wealthXp: targetWealthXp,
        wealthLevel: calculateLevelFromXp(targetWealthXp),
        charismaXp: targetCharismaXp,
        charismaLevel: calculateLevelFromXp(targetCharismaXp),
      }, targetUnifiedBal);

      try {
        sessionStorage.setItem('tab_current_user', JSON.stringify(nextUser));
        localStorage.setItem('current_user', JSON.stringify(nextUser));
      } catch (e) {
        console.error("Failed to save current user:", e);
      }
      return nextUser;
    });
  }, [registeredUsers, isLoggedIn]);

  const [activeRoom, setActiveRoom] = useState<Room | null>(null);
  const [isRoomLoading, setIsRoomLoading] = useState(false);
  const [loadingRoomName, setLoadingRoomName] = useState("");
  const [isRoomMinimized, setIsRoomMinimized] = useState(false);
  const isRoomMinimizedRef = useRef(false);
  const [roomLockError, setRoomLockError] = useState<string | null>(null);
  const appContainerRef = useRef<HTMLDivElement>(null);

  const [recentVisitedRoomIds, setRecentVisitedRoomIds] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('recent_visited_room_ids');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.slice(0, 10);
      }
      const single = localStorage.getItem('last_visited_room_id');
      return single ? [JSON.parse(single)] : [];
    } catch {
      return [];
    }
  });

  const [lastVisitedRoomId, setLastVisitedRoomId] = useState<number | null>(() => {
    try {
      const saved = localStorage.getItem('last_visited_room_id');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [followedRoomIds, setFollowedRoomIds] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('followed_room_ids');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [roomFilter, setRoomFilter] = useState<'all' | 'followed'>('all');
  const [mySpaceSubTab, setMySpaceSubTab] = useState<'recent' | 'rooms' | 'users'>('rooms');
  const [showDailyTasksModal, setShowDailyTasksModal] = useState(false);
  const [weeklyCheckInStatus, setWeeklyCheckInStatus] = useState<WeeklyCheckInStatusPayload | null>(null);
  const autoCheckInCheckedUserRef = useRef<string>('');
  const [showCustomerSupport, setShowCustomerSupport] = useState(false);

  const handleToggleFollowRoom = (e: { stopPropagation: () => void }, roomId: number) => {
    e.stopPropagation();
    setFollowedRoomIds(prev => {
      const isFollowing = prev.includes(roomId);
      const updated = isFollowing ? prev.filter(id => id !== roomId) : [...prev, roomId];
      try {
        localStorage.setItem('followed_room_ids', JSON.stringify(updated));
      } catch (err) {
        console.error("Failed to save followed rooms:", err);
      }
      return updated;
    });
  };

  const handleClearRecentRooms = (e?: { stopPropagation: () => void }) => {
    if (e) e.stopPropagation();
    setRecentVisitedRoomIds([]);
    setLastVisitedRoomId(null);
    try {
      localStorage.removeItem('recent_visited_room_ids');
      localStorage.removeItem('last_visited_room_id');
    } catch (err) {
      console.error("Failed to clear recent rooms:", err);
    }
  };

  const activeRoomSessionIdRef = useRef<string | undefined>(undefined);
  const roomSessionRecoveryCheckedUserRef = useRef<string>('');
  const roomSessionRecoveryInFlightRef = useRef<boolean>(false);
  const roomReconnectSyncInFlightRef = useRef<boolean>(false);
  const lastRoomRecoverySyncAtRef = useRef<number>(0);

  const handleEnterRoom = async (
    room: Room,
    suppliedPasscode?: string,
    opts?: { isReconnect?: boolean; sessionId?: string; isMinimized?: boolean; silent?: boolean }
  ) => {
    const isReconnect = Boolean(opts?.isReconnect);
    roomAudioSfuRef.current?.resumePlayback().catch(() => {});
    cloudflareAudioRef.current?.resumePlayback();
    if (isBrowserOffline()) {
      if (!isReconnect) {
        dispatchAppToast('أنت غير متصل بالإنترنت — يتطلب دخول الغرفة الصوتية اتصالاً بالشبكة', 'error');
      }
      return;
    }
    const isLocked = lockedRoomIds.includes(room.id);
    if (isLocked && user.id !== 52464) {
      const dbRoom = rooms.find(r => r.id === room.id);
      const roomReason = dbRoom?.lockReason || "لمخالفة القوانين العامة بقرار إداري";
      setRoomLockError(`لقد تم قفل غرف الدردشة [${room.name}] بقرار إداري من مالك Lion Chat 👑\n\nالسبب الإداري:\n"${roomReason}"`);
      return;
    }

    const curCheckUser = userRef.current || user;
    const isRoomModForPasscode =
      String(room.ownerId) === String(curCheckUser.id) ||
      Number(curCheckUser.id) === 52464 ||
      (Array.isArray(room.adminIds) && room.adminIds.some(id => String(id) === String(curCheckUser.id)));
    if ((room.hasPasscode || (room.passcode && String(room.passcode).trim() !== '')) && !isRoomModForPasscode && !suppliedPasscode) {
      setPasscodePromptRoom(room);
      setPasscodeInput('');
      setPasscodeError('');
      return;
    }

    // Update last 10 visited rooms (ordered from newest to oldest)
    setRecentVisitedRoomIds(prev => {
      const filtered = prev.filter(id => id !== room.id);
      const updated = [room.id, ...filtered].slice(0, 10);
      try {
        localStorage.setItem('recent_visited_room_ids', JSON.stringify(updated));
      } catch (err) {
        console.error("Failed to save recent visited rooms:", err);
      }
      return updated;
    });

    setLastVisitedRoomId(room.id);
    try {
      localStorage.setItem('last_visited_room_id', JSON.stringify(room.id));
    } catch (err) {
      console.error("Failed to save last visited room id:", err);
    }
    preloadLuckyVisualAssets();
    const prevRoom = activeRoomRef.current;
    const isSwitchingDifferentRoom = Boolean(prevRoom && String(prevRoom.id) !== String(room.id));
    if (isSwitchingDifferentRoom && prevRoom) {
      if (currentSeatRef.current !== null) {
        const oldSeat = currentSeatRef.current;
        fetch(`/api/rooms/${prevRoom.id}/seats/occupy`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ seatNum: oldSeat, user: null })
        }).catch(() => {});
      }
      fetch(`/api/rooms/${prevRoom.id}/leave`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userRef.current?.id || user.id,
          reason: 'switch',
          sessionId: activeRoomSessionIdRef.current
        })
      }).catch(() => {});
      activeRoomSessionIdRef.current = undefined;
    }

    // Reset transient room states immediately before loading target room so two rooms never leak into each other
    if (!prevRoom || isSwitchingDifferentRoom) {
      lastSeatChangeTimeRef.current = 0;
      lastAppliedSeatSeqRef.current = 0;
      lastAppliedSeatRoomIdRef.current = String(room.id);
      setCurrentSeat(null);
      ignoredPreEntryMessageIdsRef.current = new Set();
      isRoomJoinedSyncedRef.current = false;
      setMessages([]);
      setLockedSeats([]);
      setMockSeatUsers({});
      setSeatReactions({});
      setRoomParticipants([]);
      setRemoteSpeakingUsers({});
      setSeatCharms({});
      setRoomHeat(0);
      setMutedUserIds([]);
      setMicRequests([]);
      setPkBattle(null);
      setRoomTotalSupportCoins(0);
      setRoomMusicState(null);
      setRoomMusicPlaylist([]);
      clearActiveRelayAndLocalUrls();
      relayTrackSourceMapRef.current.clear();
      stopNativeAndroidMusic();
      setShowRoomToolsModal(false);
      setShowRoomPrivateChatModal(false);
      setShowRoomTrophyModal(false);
      setShowRoomRocketModal(false);
      setRoomRocketState(null);
      setActiveRocketExplosion(null);
      setRoomLuckyBags([]);
      setRoomLuckyBagHistory([]);
      setShowLuckyBagSendModal(false);
      setActiveLuckyBagModalId(null);
      setActiveLuckyBagModalShowDetails(false);
      setShowMicRequestsModal(false);
      isMicOnRef.current = false;
      setIsMicOn(false);
      isSpeakingRef.current = false;
      setIsSpeaking(false);
    }

    const isInitialRoomEntry = !isReconnect && (!prevRoom || isSwitchingDifferentRoom);
    setLoadingRoomName(room.name);
    if (!opts?.silent) {
      setIsRoomLoading(true);
    }
    activeRoomRef.current = room;
    setActiveRoom(room);
    const nextMinimized = Boolean(opts?.isMinimized);
    isRoomMinimizedRef.current = nextMinimized;
    setIsRoomMinimized(nextMinimized);
    if (opts?.sessionId) {
      activeRoomSessionIdRef.current = opts.sessionId;
    }
    saveStoredRoomSession(userRef.current?.id || user.id, room, {
      sessionId: activeRoomSessionIdRef.current,
      isMinimized: nextMinimized,
    });

    if (isInitialRoomEntry) {
      roomEntranceQueueRef.current = [];
      if (roomEntranceTimerRef.current) {
        clearTimeout(roomEntranceTimerRef.current);
        roomEntranceTimerRef.current = null;
      }
      activeRoomEntranceRef.current = null;
      setActiveRoomEntrance(null);
    }

    let joinSucceeded = false;
    try {
      const currentUserObj = userRef.current || user;
      if (explicitlyLeftRoomIdRef.current !== null && String(explicitlyLeftRoomIdRef.current) === String(room.id)) {
        explicitlyLeftRoomIdRef.current = null;
      }
      const [res] = await Promise.all([
        fetchWithTimeout(`/api/rooms/${room.id}/join`, {
          method: 'POST',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user: currentUserObj,
            roomMeta: { background: room.background },
            triggerEntrance: isInitialRoomEntry,
            isReconnect,
            isMinimized: nextMinimized,
            ...(activeRoomSessionIdRef.current ? { sessionId: activeRoomSessionIdRef.current } : {}),
            ...(suppliedPasscode ? { passcode: suppliedPasscode } : {})
          })
        }, 15000),
        new Promise((resolve) => setTimeout(resolve, isReconnect ? 180 : 1100))
      ]);
      if (res.status === 404 && isReconnect) {
        clearStoredRoomSession();
        activeRoomSessionIdRef.current = undefined;
        activeRoomRef.current = null;
        setActiveRoom(null);
        setIsRoomLoading(false);
        dispatchAppToast('الغرفة السابقة لم تعد موجودة أو تم حذفها', 'info');
        return;
      }
      if (res.status === 403 && (res.headers.get('content-type') || '').includes('application/json')) {
        const errData = await res.json().catch(() => null);
        if (!errData?.requiresPasscode) {
          clearStoredRoomSession();
          activeRoomSessionIdRef.current = undefined;
        }
        activeRoomRef.current = null;
        setActiveRoom(null);
        setIsRoomLoading(false);
        roomEntranceQueueRef.current = [];
        activeRoomEntranceRef.current = null;
        setActiveRoomEntrance(null);
        if (errData?.requiresPasscode) {
          setPasscodePromptRoom(room);
          setPasscodeError(suppliedPasscode ? 'الرمز السري غير صحيح، حاول مجدداً' : '');
          if (!suppliedPasscode) setPasscodeInput('');
        } else {
          setRoomLockError(errData?.error || 'تم طردك مؤقتاً من هذه الغرفة بقرار إداري');
        }
        return;
      }
      if (res.ok && (res.headers.get('content-type') || '').includes('application/json')) {
        joinSucceeded = true;
        const data = await res.json();
        setPasscodePromptRoom(null);
        setPasscodeInput('');
        setPasscodeError('');
        if (data?.sessionId) {
          activeRoomSessionIdRef.current = String(data.sessionId);
        }
        const resolvedServerRoom = data?.room ? { ...room, ...data.room } : room;
        saveStoredRoomSession(currentUserObj?.id, resolvedServerRoom, {
          sessionId: activeRoomSessionIdRef.current,
          isMinimized: isRoomMinimizedRef.current,
        });
        if (activeRoomRef.current && String(activeRoomRef.current.id) === String(room.id)) {
          if (data?.room) {
            setActiveRoom(prev => prev && String(prev.id) === String(room.id) ? { ...prev, ...data.room } : prev);
          }
          if (data.detail) {
            if (data.detail.background !== undefined) {
              setActiveRoom(prev => prev && String(prev.id) === String(room.id) ? { ...prev, background: data.detail.background } : prev);
            }
            if (!prevRoom || isSwitchingDifferentRoom) {
              if (Array.isArray(data.detail.messages)) {
                data.detail.messages.forEach((m: Message) => {
                  if (m?.id) ignoredPreEntryMessageIdsRef.current.add(m.id);
                });
              }
              isRoomJoinedSyncedRef.current = true;
            }
            applyAuthoritativeSeatState(
              room.id,
              {
                seq: Number(data.seq ?? data.detail.seatSeq ?? 0),
                seatOccupants: data.detail.seatOccupants,
                lockedSeats: data.detail.lockedSeats,
                seatCharms: data.detail.seatCharms
              },
              { force: true }
            );
            applyRoomDetailExtras(data.detail, data.serverNow);
          }
          if (Array.isArray(data.participants)) {
            setRoomParticipants(data.participants);
          }
          if (data.roomCounts && typeof data.roomCounts === 'object') {
            setLiveRoomCounts(prev => (isSameCounts(prev, data.roomCounts) ? prev : data.roomCounts));
          }
        }
      }
    } catch (err) {
      console.error("Error joining/pre-fetching room details:", err);
      if (isBrowserOffline() && !isReconnect) {
        activeRoomRef.current = null;
        setActiveRoom(null);
        setIsRoomLoading(false);
        dispatchAppToast('تعذر الدخول للغرفة لعدم توفر اتصال بالإنترنت', 'error');
        return;
      }
    } finally {
      if (activeRoomRef.current && String(activeRoomRef.current.id) === String(room.id)) {
        isRoomJoinedSyncedRef.current = true;
      }
    }

    // Dismiss loading screen only after all room components & server data are fully loaded and rendered
    setIsRoomLoading(false);

    // Trigger self join banner & entrance effect cleanly AFTER room loading is complete and room is open
    if (isInitialRoomEntry && joinSucceeded) {
      const curEntranceUser = userRef.current || user;
      const isSelfGhostActive =
        Boolean(curEntranceUser.isInvisibleMode) && getEffectiveVipLevel(curEntranceUser) >= 5;
      if (!isSelfGhostActive) {
        const selfJoinBanner = {
          id: `self-join-${room.id}-${curEntranceUser.id}-${Date.now()}`,
          userId: curEntranceUser.id,
          userName: curEntranceUser.name || 'عضو',
          userAvatar: curEntranceUser.avatar || '',
        };
        setTimeout(() => {
          if (activeRoomRef.current && String(activeRoomRef.current.id) === String(room.id)) {
            enqueueRoomJoinBanner(selfJoinBanner);
          }
        }, 180);
      }
      if (curEntranceUser.equippedEntranceId && getStoreEntranceById(curEntranceUser.equippedEntranceId, customEntrancesRef.current)) {
        const selfEntrance: ActiveRoomEntrance = {
          id: `self-ent-${room.id}-${curEntranceUser.id}-${Date.now()}`,
          entranceId: curEntranceUser.equippedEntranceId,
          userId: curEntranceUser.id,
          userName: curEntranceUser.name,
          userAvatar: curEntranceUser.avatar,
          equippedFrameId: curEntranceUser.equippedFrameId ?? null,
          userLevel: curEntranceUser.level,
        };
        setTimeout(() => {
          if (activeRoomRef.current && String(activeRoomRef.current.id) === String(room.id)) {
            enqueueRoomEntrance(selfEntrance);
          }
        }, 220);
      }
    }
  };

  const [isMicOn, setIsMicOn] = useState(false);
  const isMicOnRef = useRef(isMicOn);
  useEffect(() => {
    isMicOnRef.current = isMicOn;
  }, [isMicOn]);
  const [isMuted, setIsMuted] = useState(false);
  const isMutedRef = useRef(isMuted);
  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);
  const [currentSeat, setCurrentSeat] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const ignoredPreEntryMessageIdsRef = useRef<Set<string>>(new Set());
  const isRoomJoinedSyncedRef = useRef<boolean>(false);
  const prependUniqueRoomMessage = (prev: Message[], msg: Message, max = 50): Message[] => {
    if (!msg || !msg.id) return prev;
    if (prev.some(m => m.id === msg.id)) return prev;
    return [msg, ...prev].slice(0, max);
  };
  const dedupeRoomMessages = (list: Message[]): Message[] => {
    const seen = new Set<string>();
    const out: Message[] = [];
    for (const m of list) {
      if (!m || !m.id || seen.has(m.id)) continue;
      seen.add(m.id);
      out.push(m);
    }
    return out;
  };
  const syncPostEntryRoomMessages = (serverMessages: Message[]) => {
    if (!Array.isArray(serverMessages)) return;
    if (serverMessages.length === 0) {
      ignoredPreEntryMessageIdsRef.current.clear();
      setMessages(prev => (prev.length === 0 ? prev : []));
      return;
    }
    if (!isRoomJoinedSyncedRef.current) return;
    if (
      serverMessages.length === 1 &&
      serverMessages[0] &&
      String(serverMessages[0].id || '').startsWith('sys-clear-')
    ) {
      ignoredPreEntryMessageIdsRef.current.clear();
      const clearMsg = serverMessages[0];
      setMessages(prev =>
        prev.length === 1 && prev[0]?.id === clearMsg.id ? prev : [clearMsg]
      );
      return;
    }
    const liveFromServer = dedupeRoomMessages(
      serverMessages.filter(m => m && !ignoredPreEntryMessageIdsRef.current.has(m.id))
    );
    setMessages(prev => {
      const now = Date.now();
      const recentLocalOptimistic = prev.filter(
        pm => !liveFromServer.some(sm => sm.id === pm.id) && now - (pm.timestamp || 0) < 10000
      );
      const merged = dedupeRoomMessages([...recentLocalOptimistic, ...liveFromServer]).slice(0, 50);
      if (
        prev.length === merged.length &&
        prev.every((pm, idx) => pm.id === merged[idx]?.id)
      ) {
        return prev;
      }
      return merged;
    });
  };
  const [localClearedTimestamps, setLocalClearedTimestamps] = useState<Record<number, number>>(() => {
    try {
      const saved = localStorage.getItem('local_cleared_timestamps');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [chatInputValue, setChatInputValue] = useState('');
  const [isFloatingInputOpen, setIsFloatingInputOpen] = useState(false);
  const [keyboardBottomOffset, setKeyboardBottomOffset] = useState(0);
  const [isSoftKeyboardOpen, setIsSoftKeyboardOpen] = useState(false);
  const floatingInputRef = useRef<HTMLInputElement>(null);
  const roomChatImageInputRef = useRef<HTMLInputElement>(null);
  const [isSendingRoomImage, setIsSendingRoomImage] = useState(false);
  const [roomPreviewImageUrl, setRoomPreviewImageUrl] = useState<string | null>(null);

  // Detect soft keyboard open state globally so the bottom navigation dock never rides up with the keyboard
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let baselineHeight = window.visualViewport?.height || window.innerHeight;
    let blurTimer: number | null = null;

    const isTextEditable = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      if (el.isContentEditable) return true;
      const tag = el.tagName;
      if (tag === 'TEXTAREA') return true;
      if (tag === 'INPUT') {
        const type = (el.getAttribute('type') || 'text').toLowerCase();
        return !['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'range', 'color', 'hidden'].includes(type);
      }
      return false;
    };

    const evaluate = () => {
      const activeIsInput = isTextEditable(document.activeElement);
      const currentHeight = window.visualViewport?.height || window.innerHeight;
      if (!activeIsInput && currentHeight > baselineHeight - 40) {
        baselineHeight = Math.max(baselineHeight, currentHeight);
      }
      const shrunkBy = baselineHeight - currentHeight;
      // Consider keyboard open if an editable field is focused and viewport shrank, or on touch devices while focused
      const isTouch = 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
      const open = activeIsInput && (shrunkBy > 110 || (isTouch && window.innerWidth <= 768));
      setIsSoftKeyboardOpen(open);
    };

    const onFocusIn = (e: FocusEvent) => {
      if (blurTimer !== null) {
        window.clearTimeout(blurTimer);
        blurTimer = null;
      }
      if (isTextEditable(e.target)) {
        evaluate();
      }
    };

    const onFocusOut = () => {
      if (blurTimer !== null) window.clearTimeout(blurTimer);
      blurTimer = window.setTimeout(() => {
        blurTimer = null;
        evaluate();
        try {
          (window as any).LionNativeRoom?.syncSafeAreaInsets?.();
        } catch (_) {}
      }, 120);
    };

    window.addEventListener('focusin', onFocusIn, true);
    window.addEventListener('focusout', onFocusOut, true);
    window.addEventListener('resize', evaluate);
    window.visualViewport?.addEventListener('resize', evaluate);
    return () => {
      if (blurTimer !== null) window.clearTimeout(blurTimer);
      window.removeEventListener('focusin', onFocusIn, true);
      window.removeEventListener('focusout', onFocusOut, true);
      window.removeEventListener('resize', evaluate);
      window.visualViewport?.removeEventListener('resize', evaluate);
    };
  }, []);

  useEffect(() => {
    if (!isFloatingInputOpen) {
      setKeyboardBottomOffset(0);
      return;
    }

    if (floatingInputRef.current) {
      floatingInputRef.current.focus({ preventScroll: true });
    }

    let kbRafId: number | null = null;
    const updateKeyboardPosition = () => {
      if (kbRafId !== null) return;
      kbRafId = window.requestAnimationFrame(() => {
        kbRafId = null;
        if (window.visualViewport) {
          const offset = window.innerHeight - window.visualViewport.height - window.visualViewport.offsetTop;
          const next = Math.max(0, Math.round(offset));
          setKeyboardBottomOffset((prev) => (prev === next ? prev : next));
          if (next === 0) {
            try {
              (window as any).LionNativeRoom?.syncSafeAreaInsets?.();
            } catch (_) {}
          }
        }
      });
    };

    updateKeyboardPosition();

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', updateKeyboardPosition);
      window.visualViewport.addEventListener('scroll', updateKeyboardPosition);
    }

    return () => {
      if (kbRafId !== null) {
        window.cancelAnimationFrame(kbRafId);
        kbRafId = null;
      }
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', updateKeyboardPosition);
        window.visualViewport.removeEventListener('scroll', updateKeyboardPosition);
      }
    };
  }, [isFloatingInputOpen]);
  const [showGifts, setShowGifts] = useState(false);
  const [showRoomParticipantsModal, setShowRoomParticipantsModal] = useState(false);
  const [showRoomProfileSheet, setShowRoomProfileSheet] = useState(false);
  const [roomProfileInitialTab, setRoomProfileInitialTab] = useState<RoomProfileTab>('profile');
  const [roomParticipants, setRoomParticipants] = useState<RoomParticipant[]>([]);
  const [seatCharms, setSeatCharms] = useState<Record<number, number>>({});
  const [roomHeat, setRoomHeat] = useState<number>(0);
  const [mutedUserIds, setMutedUserIds] = useState<string[]>([]);
  const [micRequests, setMicRequests] = useState<RoomMicRequest[]>([]);
  const [pkBattle, setPkBattle] = useState<RoomPkBattle | null>(null);
  const [roomMusicState, setRoomMusicState] = useState<RoomMusicState | null>(null);
  const [roomMusicPlaylist, setRoomMusicPlaylist] = useState<RoomMusicTrack[]>([]);
  const relayTrackSourceMapRef = useRef<Map<string, DiscoveredDeviceTrack>>(new Map());

  const [isMusicUploading, setIsMusicUploading] = useState(false);
  const [loadingMusicTrackId, setLoadingMusicTrackId] = useState<string | null>(null);
  const [localMusicMuted, setLocalMusicMuted] = useState(false);
  const [musicAutoplayBlocked, setMusicAutoplayBlocked] = useState(false);
  const [showFloatingMusicDisc, setShowFloatingMusicDisc] = useState(false);
  const [showRoomMusicModal, setShowRoomMusicModal] = useState(false);
  const [showMusicSheet, setShowMusicSheet] = useState(false);
  const [roomMusicElapsedSec, setRoomMusicElapsedSec] = useState(0);
  const [roomMusicDurationSec, setRoomMusicDurationSec] = useState(0);
  const userDismissedMusicDiscRef = useRef(false);
  const roomMusicAudioRef = useRef<HTMLAudioElement | null>(null);
  const loadedRoomMusicUrlRef = useRef<string>('');
  const lastSyncedMusicSeekKeyRef = useRef<string>('');
  const musicRetryCountRef = useRef<number>(0);
  const musicRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recentlyCreatedRoomsRef = useRef<Map<string, { room: Room; createdAt: number }>>(new Map());
  const localRelayBlobUrlMapRef = useRef<Map<string, string>>(new Map());
  const activeRelayTaskRef = useRef<{
    roomId: string;
    trackId: string;
    abortController: AbortController;
    gen: number;
  } | null>(null);
  const relayTaskGenRef = useRef<number>(0);
  const clearActiveRelayAndLocalUrls = useCallback((revokeBlobs = true) => {
    relayTaskGenRef.current += 1;
    if (activeRelayTaskRef.current) {
      try {
        activeRelayTaskRef.current.abortController.abort();
      } catch {}
      activeRelayTaskRef.current = null;
    }
    setLoadingMusicTrackId(null);
    setIsMusicUploading(false);
    if (revokeBlobs && localRelayBlobUrlMapRef.current.size > 0) {
      for (const blobUrl of localRelayBlobUrlMapRef.current.values()) {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch {}
      }
      localRelayBlobUrlMapRef.current.clear();
    }
  }, []);
  const serverClockOffsetRef = useRef<number>(0);
  const musicControlSeqRef = useRef<number>(0);
  const lastVolumeUpdateAtRef = useRef<number>(0);

  const effectiveRoomMusicState = roomMusicState;
  const effectiveRoomMusicPlaylist = roomMusicPlaylist;
  const effectiveRoomMusicElapsedSec = roomMusicElapsedSec;
  const effectiveRoomMusicDurationSec = roomMusicDurationSec || roomMusicState?.durationSec || 0;

  useEffect(() => {
    if (activeRoom && effectiveRoomMusicState?.isPlaying && !userDismissedMusicDiscRef.current && !showRoomMusicModal) {
      setShowFloatingMusicDisc(true);
    } else if (!effectiveRoomMusicState && currentSeat === null) {
      setShowFloatingMusicDisc(false);
    }
  }, [activeRoom?.id, effectiveRoomMusicState, showRoomMusicModal, currentSeat]);

  const [disableEntranceEffects, setDisableEntranceEffects] = useState<boolean>(() => {
    try { return localStorage.getItem('disable_entrance_effects') === 'true'; } catch { return false; }
  });
  const disableEntranceEffectsRef = useRef(disableEntranceEffects);
  useEffect(() => {
    disableEntranceEffectsRef.current = disableEntranceEffects;
  }, [disableEntranceEffects]);

  const [disableGiftEffects, setDisableGiftEffects] = useState<boolean>(() => {
    try { return localStorage.getItem('disable_gift_effects') === 'true'; } catch { return false; }
  });
  const disableGiftEffectsRef = useRef(disableGiftEffects);
  useEffect(() => {
    disableGiftEffectsRef.current = disableGiftEffects;
  }, [disableGiftEffects]);

  const [showRoomToolsModal, setShowRoomToolsModal] = useState(false);
  const [showRoomPrivateChatModal, setShowRoomPrivateChatModal] = useState(false);
  const [showRoomTrophyModal, setShowRoomTrophyModal] = useState(false);
  const [roomTotalSupportCoins, setRoomTotalSupportCoins] = useState<number>(0);
  const [showRoomRocketModal, setShowRoomRocketModal] = useState(false);
  const [roomRocketState, setRoomRocketState] = useState<RoomRocketState | null>(null);
  const [activeRocketExplosion, setActiveRocketExplosion] = useState<RoomRocketExplosionEvent | null>(null);
  const [activeGlobalRocketBanner, setActiveGlobalRocketBanner] = useState<GlobalRocketBannerEvent | null>(null);
  const seenRocketExplosionIdsRef = useRef<Set<string>>(new Set());
  const seenGlobalRocketBannerIdsRef = useRef<Set<string>>(new Set());
  const triggerRocketExplosion = useCallback((explosion: RoomRocketExplosionEvent | null | undefined) => {
    if (!explosion || !explosion.id) return;
    if (seenRocketExplosionIdsRef.current.has(explosion.id)) return;
    seenRocketExplosionIdsRef.current.add(explosion.id);
    if (seenRocketExplosionIdsRef.current.size > 40) {
      const first = seenRocketExplosionIdsRef.current.values().next().value;
      if (first) seenRocketExplosionIdsRef.current.delete(first);
    }
    setActiveRocketExplosion(explosion);
  }, []);
  const handleDismissRocketExplosion = useCallback(() => setActiveRocketExplosion(null), []);
  const handleDismissGlobalRocketBanner = useCallback(() => setActiveGlobalRocketBanner(null), []);
  const handleJoinRoomFromRocketBanner = useCallback((banner: GlobalRocketBannerEvent) => {
    setShowWalletPage(false);
    setShowStoreModal(false);
    setShowRelationshipModal(false);
    setShowVipModal(false);
    setShowRechargeModal(false);
    setSelectedGame(null);
    setShowGifts(false);
    setSelectedProfileUser(null);
    setShowGlobalSearch(false);
    setShowOwnerPanel(false);
    setShowFamilyModal(false);
    setShowDailyTasksModal(false);
    setShowCustomerSupport(false);
    setShowCreateRoom(false);
    setShowRoomToolsModal(false);
    setShowRoomPrivateChatModal(false);
    setShowRoomTrophyModal(false);
    setShowMicRequestsModal(false);
    setShowRoomProfileSheet(false);
    setIsRoomMinimized(false);

    if (activeRoomRef.current && String(activeRoomRef.current.id) === String(banner.roomId)) {
      setShowRoomRocketModal(true);
      return;
    }

    const foundRoom = roomsRef.current.find((r) => String(r.id) === String(banner.roomId));
    const targetRoom: Room = foundRoom || {
      id: Number(banner.roomId),
      name: banner.roomName || `غرفة #${banner.roomId}`,
      description: '',
      mode: 'دردشة الأصدقاء',
      image: banner.roomCover || '',
      ownerId: 0,
    };
    handleEnterRoomRef.current(targetRoom);
  }, []);

  useEffect(() => {
    if (!roomRocketState) return;
    const lvl = roomRocketState.pendingLevel || roomRocketState.level || 1;
    const tierCfg = getRocketTierConfig(lvl);
    if (tierCfg.launchAlphaVideoUrl) {
      void preloadAlphaVideo(tierCfg.launchAlphaVideoUrl);
    }
    if (tierCfg.launchRocketImageUrl && typeof Image !== 'undefined') {
      const preloadRocketImg = new Image();
      preloadRocketImg.src = tierCfg.launchRocketImageUrl;
    }
    preloadSvgaEntity(tierCfg.bannerSvgaUrl);
  }, [Boolean(roomRocketState), roomRocketState?.pendingLevel, roomRocketState?.level]);

  // Sequentially prewarm core lazy screen/modal chunks during idle time after boot settles
  // so first tap opens smoothly without blocking initial render or fetching heavy games/media.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (typeof navigator !== 'undefined') {
      if (navigator.onLine === false) return;
      const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
      if (conn?.saveData) return;
    }

    let cancelled = false;
    let timerId: number | null = null;
    let idleId: number | null = null;
    let idx = 0;

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    const scheduleNext = (delayMs: number) => {
      if (cancelled || idx >= CORE_IDLE_CHUNK_PRELOADERS.length) return;
      timerId = window.setTimeout(() => {
        timerId = null;
        if (cancelled) return;
        const runLoad = () => {
          idleId = null;
          if (cancelled || idx >= CORE_IDLE_CHUNK_PRELOADERS.length) return;
          if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
          const loader = CORE_IDLE_CHUNK_PRELOADERS[idx++];
          loader()
            .catch(() => {})
            .finally(() => {
              scheduleNext(650);
            });
        };
        if (typeof win.requestIdleCallback === 'function') {
          idleId = win.requestIdleCallback(runLoad, { timeout: 2000 });
        } else {
          runLoad();
        }
      }, delayMs);
    };

    scheduleNext(1800);

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      if (idleId !== null && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
    };
  }, []);

  // --- Lucky Bag (حقيبة الحظ) State & Real-Time Handlers ---
  const [roomLuckyBags, setRoomLuckyBags] = useState<RoomLuckyBag[]>([]);
  const [roomLuckyBagHistory, setRoomLuckyBagHistory] = useState<RoomLuckyBag[]>([]);
  const [showLuckyBagSendModal, setShowLuckyBagSendModal] = useState(false);
  const [activeLuckyBagModalId, setActiveLuckyBagModalId] = useState<string | null>(null);
  const [activeLuckyBagModalShowDetails, setActiveLuckyBagModalShowDetails] = useState(false);
  const [activeGlobalLuckyBagBanner, setActiveGlobalLuckyBagBanner] = useState<GlobalLuckyBagBannerEvent | null>(null);
  const seenGlobalLuckyBagBannerIdsRef = useRef<Set<string>>(new Set());
  const pendingOpenLuckyBagIdRef = useRef<string | null>(null);

  const handleOpenLuckyBagFromWidget = useCallback((bagId: string) => {
    setActiveLuckyBagModalShowDetails(false);
    setActiveLuckyBagModalId(bagId);
  }, []);
  const handleOpenRocketModalFromWidget = useCallback(() => {
    setShowRoomRocketModal(true);
  }, []);
  const handleOpenGamesFromWidget = useCallback(() => {
    setShowCustomButtonsSheet(true);
  }, []);

  useEffect(() => {
    const pendingId = pendingOpenLuckyBagIdRef.current;
    if (!pendingId || !activeRoom) return;
    const match =
      roomLuckyBags.find((b) => b.id === pendingId) ||
      roomLuckyBagHistory.find((b) => b.id === pendingId);
    if (match) {
      pendingOpenLuckyBagIdRef.current = null;
      setActiveLuckyBagModalShowDetails(false);
      setActiveLuckyBagModalId(match.id);
    }
  }, [activeRoom?.id, roomLuckyBags, roomLuckyBagHistory]);

  const handleDismissGlobalLuckyBagBanner = useCallback(() => {
    setActiveGlobalLuckyBagBanner(null);
  }, []);

  const handleJoinRoomFromLuckyBagBanner = useCallback((banner: GlobalLuckyBagBannerEvent) => {
    setShowWalletPage(false);
    setShowStoreModal(false);
    setShowRelationshipModal(false);
    setShowVipModal(false);
    setShowRechargeModal(false);
    setSelectedGame(null);
    setShowGifts(false);
    setSelectedProfileUser(null);
    setShowGlobalSearch(false);
    setShowOwnerPanel(false);
    setShowFamilyModal(false);
    setShowDailyTasksModal(false);
    setShowCustomerSupport(false);
    setShowCreateRoom(false);
    setShowRoomToolsModal(false);
    setShowRoomPrivateChatModal(false);
    setShowRoomTrophyModal(false);
    setShowRoomRocketModal(false);
    setShowMicRequestsModal(false);
    setShowRoomProfileSheet(false);
    setShowLuckyBagSendModal(false);
    setIsRoomMinimized(false);

    if (activeRoomRef.current && String(activeRoomRef.current.id) === String(banner.roomId)) {
      pendingOpenLuckyBagIdRef.current = null;
      setActiveLuckyBagModalShowDetails(false);
      setActiveLuckyBagModalId(banner.bagId);
      return;
    }

    pendingOpenLuckyBagIdRef.current = banner.bagId;
    const foundRoom = roomsRef.current.find((r) => String(r.id) === String(banner.roomId));
    const targetRoom: Room = foundRoom || {
      id: Number(banner.roomId),
      name: banner.roomName || `غرفة #${banner.roomId}`,
      description: '',
      mode: 'دردشة الأصدقاء',
      image: banner.roomCover || '',
      ownerId: 0,
    };
    handleEnterRoomRef.current(targetRoom);
  }, []);

  const handleSendLuckyBag = useCallback(async (totalCoins: number, totalSlots: number): Promise<{ ok: boolean; error?: string }> => {
    const curRoom = activeRoomRef.current;
    const curUser = userRef.current;
    if (!curRoom || !curUser?.id) {
      return { ok: false, error: 'يرجى الدخول إلى غرفة أولاً' };
    }
    try {
      const res = await fetch(`/api/rooms/${curRoom.id}/lucky-bag/send`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          userId: curUser.id,
          userName: curUser.name,
          userAvatar: curUser.avatar,
          totalCoins,
          totalSlots,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        return { ok: false, error: data?.error || 'تعذر إرسال حقيبة الحظ' };
      }
      if (typeof data.serverNow === 'number' && Number.isFinite(data.serverNow)) {
        serverClockOffsetRef.current = data.serverNow - Date.now();
      }
      if (typeof data.newBalance === 'number') {
        lastLocalCoinsUpdateRef.current = Date.now();
        setUser((prev) => {
          const updated = { ...syncUnifiedBalance(prev, data.newBalance), updatedAt: Date.now() };
          userRef.current = updated;
          try { localStorage.setItem('current_user', JSON.stringify(updated)); } catch {}
          return updated;
        });
      }
      if (Array.isArray(data.luckyBags)) setRoomLuckyBags(data.luckyBags);
      if (Array.isArray(data.luckyBagHistory)) setRoomLuckyBagHistory(data.luckyBagHistory);
      return { ok: true };
    } catch {
      return { ok: false, error: 'تعذر الاتصال بالخادم' };
    }
  }, []);

  const handleClaimLuckyBag = useCallback(async (bagId: string): Promise<{ ok: boolean; error?: string }> => {
    const curRoom = activeRoomRef.current;
    const curUser = userRef.current;
    if (!curRoom || !curUser?.id) {
      return { ok: false, error: 'يرجى الدخول إلى غرفة أولاً' };
    }
    try {
      const res = await fetch(`/api/rooms/${curRoom.id}/lucky-bag/claim`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          bagId,
          userId: curUser.id,
          userName: curUser.name,
          userAvatar: curUser.avatar,
          senderBubbleId: curUser.equippedBubbleId ?? null,
          senderVipLevel: getEffectiveVipLevel(curUser),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        return { ok: false, error: data?.error || 'تعذر فتح حقيبة الحظ' };
      }
      if (typeof data.serverNow === 'number' && Number.isFinite(data.serverNow)) {
        serverClockOffsetRef.current = data.serverNow - Date.now();
      }
      if (typeof data.newBalance === 'number') {
        lastLocalCoinsUpdateRef.current = Date.now();
        setUser((prev) => {
          const updated = { ...syncUnifiedBalance(prev, data.newBalance), updatedAt: Date.now() };
          userRef.current = updated;
          try { localStorage.setItem('current_user', JSON.stringify(updated)); } catch {}
          return updated;
        });
      }
      if (Array.isArray(data.luckyBags)) setRoomLuckyBags(data.luckyBags);
      if (Array.isArray(data.luckyBagHistory)) setRoomLuckyBagHistory(data.luckyBagHistory);
      return { ok: true };
    } catch {
      return { ok: false, error: 'تعذر الاتصال بالخادم' };
    }
  }, []);

  const [showMicRequestsModal, setShowMicRequestsModal] = useState(false);
  const [passcodePromptRoom, setPasscodePromptRoom] = useState<Room | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState('');

  const formatSeatCharmValue = (val: number): string => {
    const num = Math.max(0, Math.floor(Number(val) || 0));
    if (num >= 1_000_000) {
      return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
    }
    if (num >= 1_000) {
      return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
    }
    return num.toLocaleString('en-US');
  };

  const applyRoomDetailExtras = useCallback((detail: any, serverNow?: number, options?: { skipSeatCharms?: boolean }) => {
    if (typeof serverNow === 'number' && Number.isFinite(serverNow)) {
      serverClockOffsetRef.current = serverNow - Date.now();
    }
    if (!detail || typeof detail !== 'object') return;
    if (!options?.skipSeatCharms && detail.seatCharms && typeof detail.seatCharms === 'object') {
      const occMap = detail.seatOccupants && typeof detail.seatOccupants === 'object' ? detail.seatOccupants : null;
      const sanitizedCharms: Record<number, number> = {};
      for (const [k, v] of Object.entries(detail.seatCharms)) {
        const sNum = Number(k);
        const val = Number(v);
        if (isNaN(sNum) || !Number.isFinite(val) || val <= 0) continue;
        if (occMap && (!occMap[sNum] || !occMap[sNum].id)) continue;
        sanitizedCharms[sNum] = val;
      }
      setSeatCharms(sanitizedCharms);
    }
    if (typeof detail.roomHeat === 'number') {
      setRoomHeat(detail.roomHeat);
    }
    if (typeof detail.totalSupportCoins === 'number') {
      setRoomTotalSupportCoins(detail.totalSupportCoins);
    }
    if (detail.rocketState && typeof detail.rocketState === 'object') {
      setRoomRocketState(detail.rocketState);
    }
    if (Array.isArray(detail.luckyBags)) {
      setRoomLuckyBags(detail.luckyBags);
    }
    if (Array.isArray(detail.luckyBagHistory)) {
      setRoomLuckyBagHistory(detail.luckyBagHistory);
    }
    if (Array.isArray(detail.mutedUserIds)) {
      const nextMuted = detail.mutedUserIds.map(String);
      setMutedUserIds(nextMuted);
      const curId = String(userRef.current?.id ?? '');
      if (curId && nextMuted.includes(curId) && isMicOnRef.current) {
        isMicOnRef.current = false;
        setIsMicOn(false);
        isSpeakingRef.current = false;
        setIsSpeaking(false);
      }
    }
    if (Array.isArray(detail.micRequests)) {
      setMicRequests(detail.micRequests);
    }
    if (detail.pkBattle !== undefined) {
      setPkBattle(detail.pkBattle && detail.pkBattle.active ? detail.pkBattle : null);
    }
    if (detail.musicState !== undefined) {
      setRoomMusicState((prev) => {
        const next = detail.musicState || null;
        if (prev === next) return prev;
        if (!prev && !next) return null;
        if (
          prev &&
          next &&
          prev.trackId === next.trackId &&
          Number(next.updatedAt || 0) < Number(prev.updatedAt || 0)
        ) {
          return prev;
        }
        if (
          prev &&
          next &&
          prev.trackId === next.trackId &&
          prev.isPlaying === next.isPlaying &&
          prev.updatedAt === next.updatedAt
        ) {
          return prev;
        }
        if (prev && next && Date.now() - lastVolumeUpdateAtRef.current < 1800) {
          return { ...next, volume: prev.volume };
        }
        return next;
      });
    }
    if (Array.isArray(detail.musicPlaylist)) {
      setRoomMusicPlaylist(detail.musicPlaylist);
    }
    if (detail.groupGame !== undefined) {
      const rawNextG = detail.groupGame || null;
      const nextG = rawNextG && serverNow ? { ...rawNextG, serverNow } : rawNextG;
      setActiveGroupGame((prev) => {
        if (!nextG) return null;
        if (prev && prev.id === nextG.id && prev.status === nextG.status) {
          const prevSeq = prev.lastEvent?.seq || 0;
          const nextSeq = nextG.lastEvent?.seq || 0;
          if (nextSeq < prevSeq) return prev;
          if (nextSeq === prevSeq && (nextG.updatedAt || 0) <= (prev.updatedAt || 0)) return prev;
        }
        return nextG;
      });
      if (!nextG || nextG.kind !== 'ludo') {
        setIsLudoModalOpen(false);
      }
    }
  }, []);
  const [preselectedGiftTarget, setPreselectedGiftTarget] = useState<{ id: number | string; name: string; avatar?: string } | 'all' | null>(null);
  const seatElementRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const roomParticipantsBtnRef = useRef<HTMLButtonElement | null>(null);
  const giftBtnRef = useRef<HTMLButtonElement | null>(null);
  const currentSeatRef = useRef<number | null>(currentSeat);
  useEffect(() => {
    currentSeatRef.current = currentSeat;
  }, [currentSeat]);
  const [showRechargeModal, setShowRechargeModal] = useState(false);
  const [showWalletPage, setShowWalletPage] = useState(false);
  const [showStoreModal, setShowStoreModal] = useState(false);
  const [showRelationshipModal, setShowRelationshipModal] = useState(false);
  const [showVipModal, setShowVipModal] = useState(false);
  const [showShareRoomModal, setShowShareRoomModal] = useState(false);

  // Moments, Notifications, Safety, Referral, Soundboard & Group Games states
  const [moments, setMoments] = useState<MomentPost[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [showReferralModal, setShowReferralModal] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    targetType: 'user' | 'room' | 'message';
    targetId: number | string;
    targetName: string;
  } | null>(null);
  const [browserNotifyEnabled, setBrowserNotifyEnabled] = useState<boolean>(() => {
    try {
      return (
        localStorage.getItem('browser_push_enabled') === 'true' &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      );
    } catch {
      return false;
    }
  });
  const browserNotifyEnabledRef = useRef<boolean>(browserNotifyEnabled);
  browserNotifyEnabledRef.current = browserNotifyEnabled;
  const [activeGroupGame, setActiveGroupGame] = useState<RoomGroupGameState | null>(null);
  const [showGroupGamesModal, setShowGroupGamesModal] = useState(false);
  const [gamesSheetPage, setGamesSheetPage] = useState<'royal' | 'group'>('royal');
  const [showLudoSetupModal, setShowLudoSetupModal] = useState(false);
  const [isEditingLudoLobby, setIsEditingLudoLobby] = useState(false);
  const [isLudoModalOpen, setIsLudoModalOpen] = useState(false);
  const [ludoLoadingSplash, setLudoLoadingSplash] = useState(false);
  const [ludoActionBusy, setLudoActionBusy] = useState(false);
  const [dmTypingByUserId, setDmTypingByUserId] = useState<Record<number, number>>({});
  const [dmImagePreview, setDmImagePreview] = useState<string | null>(null);
  const [isRecordingVoiceNote, setIsRecordingVoiceNote] = useState(false);
  const [voiceNoteRecordSec, setVoiceNoteRecordSec] = useState(0);
  const dmImageInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceRecordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const voiceRecordStartedAtRef = useRef<number>(0);
  const lastDmTypingSentAtRef = useRef<Record<number, number>>({});
  const [activePrivateCall, setActivePrivateCall] = useState<ActivePrivateCallState | null>(null);
  const activePrivateCallRef = useRef<ActivePrivateCallState | null>(null);
  activePrivateCallRef.current = activePrivateCall;
  const dmCallPcRef = useRef<RTCPeerConnection | null>(null);
  const dmCallLocalStreamRef = useRef<MediaStream | null>(null);
  const dmCallRemoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const dmCallPendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const dmCallRingStopRef = useRef<(() => void) | null>(null);
  const rtcIceServersRef = useRef<RTCIceServer[]>([
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.services.mozilla.com' },
  ]);
  const [activeRoomEntrance, setActiveRoomEntrance] = useState<ActiveRoomEntrance | null>(null);
  const activeRoomEntranceRef = useRef<ActiveRoomEntrance | null>(null);
  const roomEntranceQueueRef = useRef<ActiveRoomEntrance[]>([]);
  const roomEntranceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seenRoomEntranceIdsRef = useRef<Set<string>>(new Set());

  const playNextRoomEntrance = useCallback(() => {
    if (!activeRoomRef.current || isRoomMinimizedRef.current) {
      roomEntranceQueueRef.current = [];
      activeRoomEntranceRef.current = null;
      setActiveRoomEntrance(null);
      if (roomEntranceTimerRef.current) {
        clearTimeout(roomEntranceTimerRef.current);
        roomEntranceTimerRef.current = null;
      }
      return;
    }
    const next = roomEntranceQueueRef.current.shift() || null;
    activeRoomEntranceRef.current = next;
    setActiveRoomEntrance(next);
    if (roomEntranceTimerRef.current) {
      clearTimeout(roomEntranceTimerRef.current);
      roomEntranceTimerRef.current = null;
    }
    if (next) {
      const nextMeta = getStoreEntranceById(next.entranceId, customEntrancesRef.current);
      // Generous safety timeout while video buffers; reset cleanly once onPlaybackStarted fires
      const nextDurationMs = nextMeta?.durationMs ? Math.max(4500, nextMeta.durationMs + 4500) : 9500;
      roomEntranceTimerRef.current = setTimeout(() => {
        playNextRoomEntrance();
      }, nextDurationMs);
    }
  }, []);

  const handleEntrancePlaybackStarted = useCallback((durationMs: number) => {
    if (!activeRoomEntranceRef.current) return;
    if (roomEntranceTimerRef.current) clearTimeout(roomEntranceTimerRef.current);
    const safeMs = Math.max(2500, Math.min(20000, Number(durationMs) || 5300) + 450);
    roomEntranceTimerRef.current = setTimeout(() => {
      playNextRoomEntrance();
    }, safeMs);
  }, [playNextRoomEntrance]);

  const handleEntrancePlaybackFinished = useCallback(() => {
    if (roomEntranceTimerRef.current) {
      clearTimeout(roomEntranceTimerRef.current);
      roomEntranceTimerRef.current = null;
    }
    playNextRoomEntrance();
  }, [playNextRoomEntrance]);

  const enqueueRoomEntrance = useCallback((entry: ActiveRoomEntrance) => {
    if (!activeRoomRef.current || isRoomMinimizedRef.current) return;
    if (disableEntranceEffectsRef.current) return;
    if (!entry?.id || !entry?.entranceId) return;
    const entMeta = getStoreEntranceById(entry.entranceId, customEntrancesRef.current);
    if (!entMeta) return;
    if (seenRoomEntranceIdsRef.current.has(entry.id)) return;
    seenRoomEntranceIdsRef.current.add(entry.id);
    if (seenRoomEntranceIdsRef.current.size > 60) {
      const oldest = seenRoomEntranceIdsRef.current.values().next().value;
      if (oldest) seenRoomEntranceIdsRef.current.delete(oldest);
    }
    if (!activeRoomEntranceRef.current) {
      activeRoomEntranceRef.current = entry;
      setActiveRoomEntrance(entry);
      if (roomEntranceTimerRef.current) clearTimeout(roomEntranceTimerRef.current);
      const entryDurationMs = entMeta?.durationMs ? Math.max(4500, entMeta.durationMs + 4500) : 9500;
      roomEntranceTimerRef.current = setTimeout(() => {
        playNextRoomEntrance();
      }, entryDurationMs);
    } else {
      roomEntranceQueueRef.current.push(entry);
    }
  }, [playNextRoomEntrance]);

  type RoomJoinBannerItem = {
    id: string;
    userId: number | string;
    userName: string;
    userAvatar?: string;
  };
  const [activeRoomJoinBanner, setActiveRoomJoinBanner] = useState<RoomJoinBannerItem | null>(null);
  const activeRoomJoinBannerRef = useRef<RoomJoinBannerItem | null>(null);
  const roomJoinBannerQueueRef = useRef<RoomJoinBannerItem[]>([]);
  const roomJoinBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seenRoomJoinBannerIdsRef = useRef<Set<string>>(new Set());

  const playNextRoomJoinBanner = useCallback(() => {
    if (!activeRoomRef.current || isRoomMinimizedRef.current) {
      roomJoinBannerQueueRef.current = [];
      activeRoomJoinBannerRef.current = null;
      setActiveRoomJoinBanner(null);
      if (roomJoinBannerTimerRef.current) {
        clearTimeout(roomJoinBannerTimerRef.current);
        roomJoinBannerTimerRef.current = null;
      }
      return;
    }
    const next = roomJoinBannerQueueRef.current.shift() || null;
    activeRoomJoinBannerRef.current = next;
    setActiveRoomJoinBanner(next);
    if (roomJoinBannerTimerRef.current) {
      clearTimeout(roomJoinBannerTimerRef.current);
      roomJoinBannerTimerRef.current = null;
    }
    if (next) {
      roomJoinBannerTimerRef.current = setTimeout(() => {
        playNextRoomJoinBanner();
      }, 3400);
    }
  }, []);

  const enqueueRoomJoinBanner = useCallback((entry: RoomJoinBannerItem) => {
    if (!activeRoomRef.current || isRoomMinimizedRef.current) return;
    if (!entry?.id || !entry?.userName) return;
    if (seenRoomJoinBannerIdsRef.current.has(entry.id)) return;
    seenRoomJoinBannerIdsRef.current.add(entry.id);
    if (seenRoomJoinBannerIdsRef.current.size > 60) {
      const oldest = seenRoomJoinBannerIdsRef.current.values().next().value;
      if (oldest) seenRoomJoinBannerIdsRef.current.delete(oldest);
    }
    if (!activeRoomJoinBannerRef.current) {
      activeRoomJoinBannerRef.current = entry;
      setActiveRoomJoinBanner(entry);
      if (roomJoinBannerTimerRef.current) clearTimeout(roomJoinBannerTimerRef.current);
      roomJoinBannerTimerRef.current = setTimeout(() => {
        playNextRoomJoinBanner();
      }, 3400);
    } else {
      // Keep queue tidy during busy bursts
      if (roomJoinBannerQueueRef.current.length < 8) {
        roomJoinBannerQueueRef.current.push(entry);
      }
    }
  }, [playNextRoomJoinBanner]);

  const cpGiftBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [activeCpGiftBanner, setActiveCpGiftBanner] = useState<{
    id: string;
    senderName: string;
    senderAvatar: string;
    recipientName: string;
    recipientAvatar: string;
    giftId: string;
    giftName: string;
    quantity: number;
    comboCount?: number;
  } | null>(null);

  useEffect(() => {
    if (activeRoom?.id) {
      preloadSvgaEntity(RELATIONSHIP_PERK_SVGA_MAP.nameplate);
    }
  }, [activeRoom?.id]);
  const [activeGiftShowcase, setActiveGiftShowcase] = useState<ActiveGiftShowcase | null>(null);
  const activeGiftShowcaseRef = useRef<ActiveGiftShowcase | null>(null);
  const giftShowcaseQueueRef = useRef<ActiveGiftShowcase[]>([]);
  const giftShowcaseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const giftShowcaseLaunchTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const clearRoomEffects = useCallback(() => {
    roomEntranceQueueRef.current = [];
    if (roomEntranceTimerRef.current) {
      clearTimeout(roomEntranceTimerRef.current);
      roomEntranceTimerRef.current = null;
    }
    activeRoomEntranceRef.current = null;
    setActiveRoomEntrance(null);

    roomJoinBannerQueueRef.current = [];
    if (roomJoinBannerTimerRef.current) {
      clearTimeout(roomJoinBannerTimerRef.current);
      roomJoinBannerTimerRef.current = null;
    }
    activeRoomJoinBannerRef.current = null;
    setActiveRoomJoinBanner(null);

    giftShowcaseQueueRef.current = [];
    giftShowcaseLaunchTimersRef.current.forEach(clearTimeout);
    giftShowcaseLaunchTimersRef.current = [];
    if (giftShowcaseTimerRef.current) {
      clearTimeout(giftShowcaseTimerRef.current);
      giftShowcaseTimerRef.current = null;
    }
    activeGiftShowcaseRef.current = null;
    setActiveGiftShowcase(null);

    if (cpGiftBannerTimerRef.current) {
      clearTimeout(cpGiftBannerTimerRef.current);
      cpGiftBannerTimerRef.current = null;
    }
    setActiveCpGiftBanner(null);
    clearRoomGiftHud({ keepCombo: true, keepJackpot: false });
  }, []);
  const inFlightGiftCostRef = useRef<number>(0);
  type PendingComboBatch = {
    idempotencyKey: string;
    senderId: number | string;
    totalCost: number;
    unitPrice: number;
    quantity: number;
    recipientIds: Array<number | string>;
    recipientKey: string;
    giftId: string;
    giftName: string;
    roomId: number | string | null;
    senderName: string;
    senderAvatar?: string;
  };
  const comboBatchQueueRef = useRef<PendingComboBatch[]>([]);
  const comboFlushInFlightRef = useRef<boolean>(false);
  const lastComboWsBroadcastAtRef = useRef<number>(0);
  const comboFlightLayoutCacheRef = useRef<{
    ts: number;
    roomId: number | string | null;
    startX: number;
    startY: number;
    fallbackX: number;
    fallbackY: number;
    seatCenters: Record<number, { x: number; y: number }>;
    btnCenter: { x: number; y: number } | null;
  } | null>(null);
  const lastLiteFlightAtRef = useRef<number>(0);
  const lastComboTapAtRef = useRef<number>(0);
  const comboUserUiSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const comboPersistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const comboRocketFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestRocketDuringComboRef = useRef<RoomRocketState | null>(null);
  const comboDetailFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRoomDetailDuringComboRef = useRef<{ detail: any; serverNow?: number } | null>(null);
  const comboSocialFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSocialUpdatesRef = useRef<{
    families?: any[];
    relationships?: any[];
    relationshipRequests?: any[];
  }>({});
  const lastRocketUiSyncAtRef = useRef<number>(0);
  const lastJackpotChatMsgAtRef = useRef<number>(0);
  const activeLuckyComboRef = useRef<ActiveLuckyComboState | null>(null);

  const scheduleComboTrailingSync = (persistToStorage: boolean = false) => {
    if (comboUserUiSyncTimerRef.current) clearTimeout(comboUserUiSyncTimerRef.current);
    comboUserUiSyncTimerRef.current = setTimeout(() => {
      comboUserUiSyncTimerRef.current = null;
      if (userRef.current) setUser(userRef.current);
    }, 450);

    if (persistToStorage) {
      if (comboPersistTimerRef.current) clearTimeout(comboPersistTimerRef.current);
      comboPersistTimerRef.current = setTimeout(() => {
        comboPersistTimerRef.current = null;
        if (userRef.current) {
          saveActiveTabSession(true, userRef.current);
          applyLocalRegisteredUserUpdate(userRef.current);
        }
      }, 900);
    }
  };

  useEffect(() => {
    isRoomMinimizedRef.current = isRoomMinimized;
    if (isRoomMinimized) {
      clearRoomEffects();
    }
  }, [isRoomMinimized, clearRoomEffects]);
  useEffect(() => {
    if (!activeRoom) {
      activeLuckyComboRef.current = null;
      lastComboTapAtRef.current = 0;
      if (comboUserUiSyncTimerRef.current) {
        clearTimeout(comboUserUiSyncTimerRef.current);
        comboUserUiSyncTimerRef.current = null;
      }
      if (comboPersistTimerRef.current) {
        clearTimeout(comboPersistTimerRef.current);
        comboPersistTimerRef.current = null;
      }
      if (comboRocketFlushTimerRef.current) {
        clearTimeout(comboRocketFlushTimerRef.current);
        comboRocketFlushTimerRef.current = null;
      }
      latestRocketDuringComboRef.current = null;
      if (comboDetailFlushTimerRef.current) {
        clearTimeout(comboDetailFlushTimerRef.current);
        comboDetailFlushTimerRef.current = null;
      }
      pendingRoomDetailDuringComboRef.current = null;
      if (comboSocialFlushTimerRef.current) {
        clearTimeout(comboSocialFlushTimerRef.current);
        comboSocialFlushTimerRef.current = null;
      }
      pendingSocialUpdatesRef.current = {};
      comboFlightLayoutCacheRef.current = null;
      clearRoomEffects();
      clearRoomGiftHud();
    }
  }, [activeRoom?.id, clearRoomEffects]);
  useEffect(() => {
    return () => {
      if (roomEntranceTimerRef.current) clearTimeout(roomEntranceTimerRef.current);
      if (giftShowcaseTimerRef.current) clearTimeout(giftShowcaseTimerRef.current);
      if (cpGiftBannerTimerRef.current) clearTimeout(cpGiftBannerTimerRef.current);
      if (comboUserUiSyncTimerRef.current) clearTimeout(comboUserUiSyncTimerRef.current);
      if (comboPersistTimerRef.current) clearTimeout(comboPersistTimerRef.current);
      if (comboRocketFlushTimerRef.current) clearTimeout(comboRocketFlushTimerRef.current);
      if (comboDetailFlushTimerRef.current) clearTimeout(comboDetailFlushTimerRef.current);
      if (comboSocialFlushTimerRef.current) clearTimeout(comboSocialFlushTimerRef.current);
      clearRoomGiftHud();
      giftShowcaseLaunchTimersRef.current.forEach(clearTimeout);
      giftShowcaseLaunchTimersRef.current = [];
    };
  }, []);
  const [showCustomButtonsSheet, setShowCustomButtonsSheet] = useState(false);
  const [selectedGame, setSelectedGame] = useState<any | null>(null);
  const selectedGameRef = useRef<any | null>(null);
  useEffect(() => {
    selectedGameRef.current = selectedGame;
  }, [selectedGame]);
  useEffect(() => {
    const shouldPauseBackground = Boolean(selectedGame || showCustomButtonsSheet);
    setGlobalMediaPaused(shouldPauseBackground);
    return () => {
      setGlobalMediaPaused(false);
    };
  }, [selectedGame, showCustomButtonsSheet]);
  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      notifyVisibilityLayersChanged();
    });
    return () => cancelAnimationFrame(rafId);
  }, [currentPage, activeRoom, isRoomMinimized, selectedGame]);
  // Warm secondary lazy pages/modals gently during true idle AFTER splash completes
  useEffect(() => {
    if (!isLoggedIn || showWelcomePoster) return;
    let cancelled = false;
    let timerId: number | null = null;
    let idleId: number | null = null;
    let lastInteractionAt = Date.now();
    const markInteraction = () => {
      lastInteractionAt = Date.now();
    };
    window.addEventListener('pointerdown', markInteraction, { passive: true });
    window.addEventListener('keydown', markInteraction, { passive: true });

    const prewarmTabAfterLoad = (tab: 'chat' | 'profile' | 'moments') => {
      if (cancelled) return;
      startTransition(() => {
        setVisitedTabs((prev) => (prev[tab] ? prev : { ...prev, [tab]: true }));
      });
    };

    const loaders: Array<() => Promise<unknown>> = [
      () => import('./components/MessagesScreen.tsx').then(() => prewarmTabAfterLoad('chat')),
      () => import('./components/ProfileScreen.tsx').then(() => prewarmTabAfterLoad('profile')),
      () => import('./components/MomentsScreen.tsx').then(() => prewarmTabAfterLoad('moments')),
      () => import('./components/GiftSheet.tsx'),
      () => import('./components/SearchModal.tsx'),
      () => import('./components/WalletBalanceModal.tsx'),
      () => import('./components/StoreModal.tsx'),
      () => import('./components/VipCenterModal.tsx'),
      () => import('./components/FamilyPalacePage.tsx'),
      () => import('./components/EditProfileScreen.tsx'),
      () => import('./components/UserProfileView.tsx'),
      () => import('./components/NotificationsModal.tsx'),
      () => import('./components/RelationshipModal.tsx'),
      () => import('./components/RechargeAgencyModal.tsx'),
      () => import('./components/ReferralModal.tsx'),
      () => import('./components/ReportModal.tsx'),
      () => import('./components/PrivateVoiceCallOverlay.tsx'),
    ];
    let idx = 0;
    const scheduleNext = (delayMs: number) => {
      if (cancelled || idx >= loaders.length) return;
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        const runOne = () => {
          if (cancelled || idx >= loaders.length) return;
          // Yield immediately if the user just tapped/interacted so opening pages stays instant
          if (Date.now() - lastInteractionAt < 900) {
            scheduleNext(450);
            return;
          }
          const currentIdx = idx++;
          const loader = loaders[currentIdx];
          Promise.resolve()
            .then(loader)
            .catch(() => {})
            .finally(() => scheduleNext(currentIdx < 3 ? 650 : 320));
        };
        const ric = (window as any).requestIdleCallback;
        if (typeof ric === 'function') {
          idleId = ric(runOne, { timeout: 2500 });
        } else {
          runOne();
        }
      }, delayMs);
    };
    scheduleNext(650);
    return () => {
      cancelled = true;
      window.removeEventListener('pointerdown', markInteraction);
      window.removeEventListener('keydown', markInteraction);
      if (timerId !== null) window.clearTimeout(timerId);
      const cic = (window as any).cancelIdleCallback;
      if (idleId !== null && typeof cic === 'function') cic(idleId);
    };
  }, [isLoggedIn, showWelcomePoster]);
  const lastCustomButtonsUpdateTimeRef = useRef<number>(0);
  const [brokenGameImages, setBrokenGameImages] = useState<Record<string, string>>({});
  const [customButtons, setCustomButtons] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('app_custom_room_buttons');
      if (saved) {
        const parsed = JSON.parse(saved);
        return sanitizeCustomButtonsList(Array.isArray(parsed) ? parsed : []);
      }
      return DEFAULT_ORIGINAL_BUTTONS;
    } catch {
      return DEFAULT_ORIGINAL_BUTTONS;
    }
  });

  const handleUpdateCustomButtons: React.Dispatch<React.SetStateAction<any[]>> = (action) => {
    lastCustomButtonsUpdateTimeRef.current = Date.now();
    setCustomButtons(prev => {
      const next = typeof action === 'function' ? (action as (p: any[]) => any[])(prev) : action;
      try { localStorage.setItem('app_custom_room_buttons', JSON.stringify(next)); } catch (_) {}
      void syncCustomButtonsToFirestore(next, prev).catch(reportFirestoreSyncError);
      return next;
    });
  };

  const preloadedGameImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  useEffect(() => {
    const urls = new Set<string>([FRUIT_GRID_COVER, BEAR_FEAST_COVER]);
    customButtons.forEach((b) => {
      if (b?.image && typeof b.image === 'string') {
        urls.add(b.image);
      }
    });
    urls.forEach((src) => {
      if (!src || preloadedGameImagesRef.current.has(src)) return;
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
      preloadedGameImagesRef.current.set(src, img);
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
    });
  }, [customButtons]);

  const [customEmojis, setCustomEmojis] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('app_custom_emojis');
      const parsed = saved ? JSON.parse(saved) : [];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const defaultById = new Map(DEFAULT_UNIFIED_FLUENT_EMOJIS.map((em) => [em.id, em]));
        const cleaned = parsed
          .filter((em: any) => !isLegacyDefaultEmojiId(em?.id, em?.category))
          .map((em: any) => {
            const def = defaultById.get(String(em?.id || ''));
            return def
              ? { ...em, name: def.name, svg: def.svg, staticSvg: def.staticSvg, duration: def.duration, category: def.category }
              : em;
          });
        const existingIds = new Set(cleaned.map((em: any) => String(em?.id || '')));
        return [...DEFAULT_UNIFIED_FLUENT_EMOJIS.filter((em) => !existingIds.has(em.id)), ...cleaned];
      }
      return [...DEFAULT_UNIFIED_FLUENT_EMOJIS];
    } catch {
      return [...DEFAULT_UNIFIED_FLUENT_EMOJIS];
    }
  });
  const [customEntrances, setCustomEntrances] = useState<StoreEntranceItem[]>(() => {
    try {
      const saved = localStorage.getItem('app_custom_entrances');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const customEntrancesRef = useRef<StoreEntranceItem[]>(customEntrances);
  const lastCustomEntrancesUpdateTimeRef = useRef<number>(0);
  useEffect(() => {
    customEntrancesRef.current = customEntrances;
  }, [customEntrances]);
  const handleUpdateCustomEntrances = useCallback((items: StoreEntranceItem[]) => {
    const prevEntrances = customEntrancesRef.current;
    const safeList = Array.isArray(items) ? items : [];
    lastCustomEntrancesUpdateTimeRef.current = Date.now();
    customEntrancesRef.current = safeList;
    setCustomEntrances(safeList);
    try { localStorage.setItem('app_custom_entrances', JSON.stringify(safeList)); } catch (_) {}
    void syncCustomEntrancesToFirestore(safeList, prevEntrances).catch(reportFirestoreSyncError);
  }, [reportFirestoreSyncError]);

  const handleUpdateCustomEmojis: React.Dispatch<React.SetStateAction<any[]>> = useCallback((action) => {
    setCustomEmojis(prev => {
      const next = typeof action === 'function' ? (action as (p: any[]) => any[])(prev) : action;
      try { localStorage.setItem('app_custom_emojis', JSON.stringify(next)); } catch (_) {}
      void syncCustomEmojisToFirestore(next, prev).catch(reportFirestoreSyncError);
      return next;
    });
  }, [reportFirestoreSyncError]);
  const [showEmojiSheet, setShowEmojiSheet] = useState(false);
  const [emojiSheetPage, setEmojiSheetPage] = useState(0);
  const emojiPagesContainerRef = useRef<HTMLDivElement | null>(null);
  const emojiTabStripRef = useRef<HTMLDivElement | null>(null);
  const emojiMouseDragRef = useRef<{ isDown: boolean; startX: number; startScrollLeft: number; moved: boolean }>({
    isDown: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });
  const emojiCategoryPages = useMemo(() => {
    const categoryPages: Array<SeatEmojiCategoryMeta & { emojis: any[] }> = [];
    const defaultCategoryById = new Map(DEFAULT_UNIFIED_FLUENT_EMOJIS.map((em) => [em.id, em.category]));
    const buckets = new Map<string, any[]>();
    for (const cat of SEAT_EMOJI_CATEGORIES) {
      buckets.set(cat.id, []);
    }
    const extraCustom: any[] = [];
    for (const em of customEmojis) {
      if (!em || typeof em !== 'object') continue;
      const catId = em.category || defaultCategoryById.get(String(em.id || ''));
      if (catId && buckets.has(catId)) {
        buckets.get(catId)!.push(em);
      } else {
        extraCustom.push(em);
      }
    }
    for (const cat of SEAT_EMOJI_CATEGORIES) {
      const list = buckets.get(cat.id) || [];
      if (list.length > 0) {
        categoryPages.push({ ...cat, emojis: list });
      }
    }
    if (extraCustom.length > 0) {
      categoryPages.push({
        id: 'custom',
        label: 'مخصصة',
        icon: extraCustom[0]?.staticSvg || extraCustom[0]?.svg || '',
        emojis: extraCustom,
      });
    }
    return categoryPages;
  }, [customEmojis]);
  useEffect(() => {
    if (showEmojiSheet) {
      setEmojiSheetPage(0);
      if (emojiPagesContainerRef.current) {
        emojiPagesContainerRef.current.scrollLeft = 0;
      }
      if (emojiTabStripRef.current) {
        emojiTabStripRef.current.scrollLeft = 0;
      }
    }
  }, [showEmojiSheet]);

  useEffect(() => {
    if (!showEmojiSheet) return;
    const activeCat = emojiCategoryPages[emojiSheetPage];
    if (!activeCat) return;
    const activeTabBtn = emojiTabStripRef.current?.querySelector<HTMLElement>(`[data-emoji-tab="${emojiSheetPage}"]`);
    activeTabBtn?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    const timer = window.setTimeout(() => {
      for (const em of activeCat.emojis.slice(0, 8)) {
        const src = typeof em?.svg === 'string' ? em.svg.trim() : '';
        if (src.toLowerCase().endsWith('.svga')) {
          preloadSvgaEntity(src);
        }
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [showEmojiSheet, emojiSheetPage, emojiCategoryPages]);

  const preloadedSeatEmojiUrlsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!activeRoom || !Array.isArray(customEmojis) || customEmojis.length === 0) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      for (const em of customEmojis) {
        const thumbSrc = typeof em?.staticSvg === 'string' && em.staticSvg.trim()
          ? em.staticSvg.trim()
          : (typeof em?.svg === 'string' ? em.svg.trim() : '');
        if (!thumbSrc || thumbSrc.startsWith('<') || thumbSrc.toLowerCase().endsWith('.svga')) continue;
        if (preloadedSeatEmojiUrlsRef.current.has(thumbSrc)) continue;
        preloadedSeatEmojiUrlsRef.current.add(thumbSrc);
        const img = new Image();
        img.decoding = 'async';
        img.src = thumbSrc;
      }
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeRoom?.id, customEmojis]);

  const [showCreateRoom, setShowCreateRoom] = useState(false);
  const [roomTopic, setRoomTopic] = useState<string>('');

  // Create Room fields state (no pre-filled preset image — user must upload or provide one)
  const [createRoomName, setCreateRoomName] = useState('');
  const [createRoomDesc, setCreateRoomDesc] = useState('');
  const [createRoomImage, setCreateRoomImage] = useState('');
  const [createRoomMode, setCreateRoomMode] = useState<'دردشة الأصدقاء' | 'حفلة' | 'ألعاب'>('دردشة الأصدقاء');
  const [createRoomError, setCreateRoomError] = useState('');
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);

  // Derive if user already owns a room (normalize ID types to prevent false missing-room prompts)
  const userOwnedRoom = rooms.find(r => String(r.ownerId) === String(user.id));
  const lastVisitedRoom = rooms.find(r => String(r.id) === String(recentVisitedRoomIds[0] || lastVisitedRoomId));
  const recentVisitedRooms = recentVisitedRoomIds
    .map(id => rooms.find(r => String(r.id) === String(id)))
    .filter((r): r is Room => Boolean(r));

  const handleRoomImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        if (reader.result) {
          const compressed = await compressImage(reader.result as string, 350, 350, 0.72);
          setCreateRoomImage(compressed);
          setCreateRoomError('');
        }
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const handleCreateRoomAction = async () => {
    if (isCreatingRoom) return;
    const trimmedName = createRoomName.trim();
    const trimmedDesc = createRoomDesc.trim();
    const trimmedImage = createRoomImage.trim();

    if (userOwnedRoom) {
      setCreateRoomError('يمكنك إنشاء غرفة واحدة فقط!');
      return;
    }
    if (!trimmedImage) {
      setCreateRoomError('يرجى اختيار أو رفع صورة للغرفة أولاً');
      return;
    }
    if (!trimmedName) {
      setCreateRoomError('يرجى إدخال اسم الغرفة');
      return;
    }
    if (!trimmedDesc) {
      setCreateRoomError('يرجى إدخال وصف للغرفة');
      return;
    }

    setCreateRoomError('');
    setIsCreatingRoom(true);

    const newRoom: Room = {
      id: Math.floor(100000 + Math.random() * 900000),
      name: trimmedName,
      description: trimmedDesc,
      mode: createRoomMode,
      image: trimmedImage,
      background: DEFAULT_ROOM_BACKGROUND,
      ownerId: user.id,
      ...(user.country?.trim() ? { country: user.country.trim() } : {})
    };

    let savedRoom: Room = newRoom;
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: getActorHeaders(),
        body: JSON.stringify(newRoom)
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setCreateRoomError(errData?.error || 'تعذر إنشاء الغرفة، يرجى التحقق من البيانات');
        setIsCreatingRoom(false);
        return;
      }
      const data = await res.json().catch(() => null);
      if (data?.room && data.room.id) {
        savedRoom = data.room as Room;
      }
    } catch (err) {
      console.error("Failed to sync room creation on server:", err);
      setCreateRoomError('تعذر الاتصال بالخادم لحفظ الغرفة، يرجى المحاولة مرة أخرى');
      setIsCreatingRoom(false);
      return;
    }

    recentlyCreatedRoomsRef.current.set(String(savedRoom.id), { room: savedRoom, createdAt: Date.now() });
    const updatedRooms = [
      ...rooms.filter((r) => String(r.id) !== String(savedRoom.id)),
      savedRoom,
    ];
    setRooms(updatedRooms);
    setShowCreateRoom(false);
    void syncRoomCreateToFirestore(savedRoom).catch(reportFirestoreSyncError);

    // Reset fields cleanly
    setCreateRoomName('');
    setCreateRoomDesc('');
    setCreateRoomImage('');
    setCreateRoomMode('دردشة الأصدقاء');
    setCreateRoomError('');
    setIsCreatingRoom(false);

    // Auto-enter the room using full shared join flow
    handleEnterRoom(savedRoom);
  };

  // --- Real-time Seat Occupants & Social Engine ---
  const [mockSeatUsers, setMockSeatUsers] = useState<Record<number, User & { bio?: string }>>({});
  const mockSeatUsersRef = useRef<Record<number, User & { bio?: string }>>(mockSeatUsers);
  useEffect(() => {
    mockSeatUsersRef.current = mockSeatUsers;
  }, [mockSeatUsers]);

  const displayedRoomParticipants = useMemo<RoomParticipant[]>(() => {
    if (!activeRoom) return [];
    const map = new Map<string, RoomParticipant>();

    const seatByUserId = new Map<string, number>();
    if (currentSeat !== null && user?.id) {
      seatByUserId.set(String(user.id), currentSeat);
    }
    Object.entries(mockSeatUsers).forEach(([seatKey, occ]) => {
      if (occ && occ.id) {
        seatByUserId.set(String(occ.id), Number(seatKey));
      }
    });

    // Add live participants reported by server WebSocket
    roomParticipants.forEach(p => {
      if (!p || !p.id) return;
      const key = String(p.id);
      map.set(key, {
        ...p,
        seatNum: seatByUserId.has(key) ? seatByUserId.get(key)! : (p.seatNum ?? null)
      });
    });

    // Merge seated users in case WebSocket snapshot is mid-sync
    Object.entries(mockSeatUsers).forEach(([seatKey, occ]) => {
      if (!occ || !occ.id) return;
      const key = String(occ.id);
      const existing = map.get(key);
      map.set(key, {
        id: occ.id,
        name: occ.name || existing?.name || `عضو #${key}`,
        avatar: occ.avatar || existing?.avatar,
        level: occ.level || existing?.level || 1,
        country: occ.country || existing?.country,
        equippedFrameId: occ.equippedFrameId ?? existing?.equippedFrameId ?? null,
        seatNum: Number(seatKey)
      });
    });

    // Always include current user while inside the active room
    if (user?.id) {
      const selfKey = String(user.id);
      const existingSelf = map.get(selfKey);
      map.set(selfKey, {
        id: user.id,
        name: user.name || existingSelf?.name || 'أنت',
        avatar: user.avatar || existingSelf?.avatar,
        level: user.level || existingSelf?.level || 1,
        country: user.country || existingSelf?.country,
        equippedFrameId: user.equippedFrameId ?? existingSelf?.equippedFrameId ?? null,
        seatNum: currentSeat !== null ? currentSeat : (seatByUserId.get(selfKey) ?? null)
      });
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.seatNum !== null && a.seatNum !== undefined && (b.seatNum === null || b.seatNum === undefined)) return -1;
      if ((a.seatNum === null || a.seatNum === undefined) && b.seatNum !== null && b.seatNum !== undefined) return 1;
      if (a.seatNum !== null && a.seatNum !== undefined && b.seatNum !== null && b.seatNum !== undefined) {
        return a.seatNum - b.seatNum;
      }
      return 0;
    });
  }, [activeRoom, roomParticipants, mockSeatUsers, currentSeat, user?.id, user?.name, user?.avatar, user?.level, user?.country, user?.equippedFrameId]);

  const [followedUserIds, setFollowedUserIds] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('followed_user_ids');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Sync followedUserIds directly from server-authoritative user.followingIds on login/updates
  useEffect(() => {
    if (!isLoggedIn || !user?.id) return;
    if (Array.isArray(user.followingIds)) {
      const serverFollowing = Array.from(
        new Set(user.followingIds.map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0 && id !== Number(user.id)))
      );
      setFollowedUserIds((prev) => {
        const same = prev.length === serverFollowing.length && prev.every((v, idx) => Number(v) === serverFollowing[idx]);
        if (same) return prev;
        try { localStorage.setItem('followed_user_ids', JSON.stringify(serverFollowing)); } catch {}
        return serverFollowing;
      });
    }
  }, [isLoggedIn, user?.id, user?.followingIds]);

  const [privateChats, setPrivateChats] = useState<Record<number, {
    otherUser: { id: number; name: string; avatar: string; level: number; country: string };
    messages: {
      id: string;
      senderId: number;
      senderName: string;
      text: string;
      timestamp: number;
      roomShare?: { roomId: number; roomName: string; roomImage?: string; roomMode?: string };
      relationshipInvite?: RelationshipInvitePayload;
      privateLuckyBag?: PrivateLuckyBagPayload;
    }[];
    unreadCount: number;
  }>>(() => {
    try {
      const saved = localStorage.getItem('private_chats');
      if (saved) return JSON.parse(saved);
      return {
        10001: {
          otherUser: { id: 10001, name: 'إدارة Lion Chat 👑', avatar: 'https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?q=80&w=150&h=150&auto=format&fit=crop', level: 99, country: 'الوطن العربي 👑' },
          messages: [
            { id: 'm1', senderId: 10001, senderName: 'إدارة Lion Chat 👑', text: 'أهلاً بك في تطبيق Lion Chat! يسعدنا تواجدك معنا دائمًا في أرقى مجالس الدردشة والفعاليات العربية ✨', timestamp: Date.now() - 3600000 }
          ],
          unreadCount: 0
        }
      };
    } catch {
      return {};
    }
  });

  useEffect(() => {
    const persistNow = () => {
      try {
        localStorage.setItem('private_chats', JSON.stringify(privateChats));
      } catch {}
    };
    const timer = window.setTimeout(persistNow, 450);
    window.addEventListener('pagehide', persistNow);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pagehide', persistNow);
    };
  }, [privateChats]);

  const [lockedSeats, setLockedSeats] = useState<number[]>([]);
  const [showOwnerSeatActionsNum, setShowOwnerSeatActionsNum] = useState<number | null>(null);
  const [showInviteModalSeatNum, setShowInviteModalSeatNum] = useState<number | null>(null);
  const [currentInvitation, setCurrentInvitation] = useState<{
    id: string;
    senderName: string;
    roomId?: string | number;
    roomName?: string;
    seatNum: number;
    candidate: { id: number; name: string; avatar: string; level: number; country: string };
  } | null>(null);

  const [selectedProfileUser, setSelectedProfileUser] = useState<(User & { bio?: string }) | null>(null);
  const [profileViewType, setProfileViewType] = useState<'mini' | 'full' | null>(null);
  const [miniProfileModOpen, setMiniProfileModOpen] = useState(false);
  const [showSelfSeatActionsNum, setShowSelfSeatActionsNum] = useState<number | null>(null);
  const [activeDmUserId, setActiveDmUserId] = useState<number | null>(null);
  const [openedEnvelopeInvite, setOpenedEnvelopeInvite] = useState<{
    chatUserId: number;
    messageId: string;
    invite: RelationshipInvitePayload;
  } | null>(null);
  const [dmEnvelopeBusy, setDmEnvelopeBusy] = useState<string | null>(null);
  const [dmRingCelebration, setDmRingCelebration] = useState<{ key: number; svgaUrl: string } | null>(null);
  const [showPrivateLuckyBagSendModal, setShowPrivateLuckyBagSendModal] = useState(false);
  const [openedPrivateLuckyBag, setOpenedPrivateLuckyBag] = useState<PrivateLuckyBagPayload | null>(null);
  const dmMessagesContainerRef = useRef<HTMLDivElement | null>(null);
  const activeDmUserIdRef = useRef<number | null>(activeDmUserId);
  useEffect(() => {
    activeDmUserIdRef.current = activeDmUserId;
    if (activeDmUserId !== null) {
      preloadSvgaEntity(RELATIONSHIP_ENVELOPE_SVGA_URL);
      preloadSvgaEntity(RELATIONSHIP_ENVELOPE_REVEAL_SVGA_URL);
      preloadSvgaEntity(RELATIONSHIP_RING_SVGA_MAP.cp.ringUrl);
      preloadSvgaEntity(RELATIONSHIP_RING_SVGA_MAP.bestie.ringUrl);
      preloadSvgaEntity(RELATIONSHIP_RING_SVGA_MAP.sisterhood.ringUrl);
    } else {
      setShowPrivateLuckyBagSendModal(false);
    }
  }, [activeDmUserId]);

  const activeDmMessagesCount =
    activeDmUserId !== null ? (privateChats[activeDmUserId]?.messages?.length || 0) : 0;

  useEffect(() => {
    if (activeDmUserId === null) return;
    const targetId = Number(activeDmUserId);
    const selfId = Number(userRef.current?.id || 0);
    if (selfId > 0 && targetId > 0 && targetId !== 10001) {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({ type: 'dm-read', readerId: selfId, otherUserId: targetId })
        );
      }
      fetch('/api/messages/private/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ readerId: selfId, otherUserId: targetId }),
      }).catch(() => {});
    }
    const rafId = requestAnimationFrame(() => {
      const el = dmMessagesContainerRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, [activeDmUserId, activeDmMessagesCount]);

  const applyInviteStatusToPrivateChats = useCallback(
    (requestId: string, status: 'accepted' | 'rejected' | 'cancelled') => {
      setPrivateChats((prev) => {
        let changed = false;
        const next: typeof prev = { ...prev };
        for (const key of Object.keys(next)) {
          const cid = Number(key);
          const chat = next[cid];
          if (!chat || !Array.isArray(chat.messages)) continue;
          let chatChanged = false;
          const updatedMsgs = chat.messages.map((m) => {
            if (m.relationshipInvite && String(m.relationshipInvite.requestId) === String(requestId)) {
              if (m.relationshipInvite.status !== status) {
                chatChanged = true;
                return {
                  ...m,
                  relationshipInvite: {
                    ...m.relationshipInvite,
                    status,
                  },
                };
              }
            }
            return m;
          });
          if (chatChanged) {
            changed = true;
            next[cid] = { ...chat, messages: updatedMsgs };
          }
        }
        return changed ? next : prev;
      });
      setOpenedEnvelopeInvite((prev) =>
        prev && String(prev.invite.requestId) === String(requestId)
          ? { ...prev, invite: { ...prev.invite, status } }
          : prev
      );
    },
    []
  );

  const handleRespondDmEnvelopeInvite = async (
    invite: RelationshipInvitePayload,
    action: 'accept' | 'reject' | 'cancel'
  ) => {
    if (!user?.id || dmEnvelopeBusy) return;
    setDmEnvelopeBusy(action);
    try {
      const res = await fetch('/api/relationships/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId: invite.requestId,
          userId: Number(user.id),
          action,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        dispatchAppToast(data.error || 'تعذر تنفيذ الإجراء', 'error');
        return;
      }
      if (Array.isArray(data.relationships)) setRelationships(data.relationships);
      if (Array.isArray(data.relationshipRequests)) setRelationshipRequests(data.relationshipRequests);
      const nextStatus: 'accepted' | 'rejected' | 'cancelled' =
        action === 'accept' ? 'accepted' : action === 'reject' ? 'rejected' : 'cancelled';
      applyInviteStatusToPrivateChats(invite.requestId, nextStatus);
      if (action === 'accept') {
        setDmRingCelebration({
          key: Date.now(),
          svgaUrl:
            RELATIONSHIP_RING_SVGA_MAP[invite.type]?.celebrationUrl ||
            RELATIONSHIP_RING_SVGA_MAP.cp.celebrationUrl,
        });
        dispatchAppToast(`تم توثيق العلاقة بـ ${invite.ringName} بنجاح`, 'success');
      } else if (action === 'reject') {
        dispatchAppToast('تم رفض الدعوة', 'info');
      } else {
        dispatchAppToast('تم سحب الدعوة', 'info');
      }
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم', 'error');
    } finally {
      setDmEnvelopeBusy(null);
    }
  };

  const applyPrivateLuckyBagStatusUpdate = useCallback(
    (bagId: string, updatedBag: Partial<PrivateLuckyBagPayload>) => {
      setPrivateChats((prev) => {
        let changed = false;
        const next: typeof prev = { ...prev };
        for (const key of Object.keys(next)) {
          const cid = Number(key);
          const chat = next[cid];
          if (!chat || !Array.isArray(chat.messages)) continue;
          let chatChanged = false;
          const updatedMsgs = chat.messages.map((m) => {
            if (m.privateLuckyBag && String(m.privateLuckyBag.bagId) === String(bagId)) {
              if (
                m.privateLuckyBag.status !== updatedBag.status ||
                m.privateLuckyBag.claimedAt !== updatedBag.claimedAt
              ) {
                chatChanged = true;
                return {
                  ...m,
                  privateLuckyBag: {
                    ...m.privateLuckyBag,
                    ...updatedBag,
                  },
                };
              }
            }
            return m;
          });
          if (chatChanged) {
            changed = true;
            next[cid] = { ...chat, messages: updatedMsgs };
          }
        }
        return changed ? next : prev;
      });
      setOpenedPrivateLuckyBag((prev) =>
        prev && String(prev.bagId) === String(bagId)
          ? { ...prev, ...updatedBag }
          : prev
      );
    },
    []
  );

  const handleSendPrivateLuckyBag = useCallback(
    async (amount: number, note: string): Promise<{ ok: boolean; error?: string }> => {
      const curUser = userRef.current;
      const targetId = activeDmUserIdRef.current;
      if (!curUser?.id || !targetId) {
        return { ok: false, error: 'يرجى فتح محادثة خاصة أولاً' };
      }
      try {
        const res = await fetch('/api/messages/private/lucky-bag/send', {
          method: 'POST',
          headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            fromUserId: curUser.id,
            toUserId: targetId,
            amount,
            note,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data) {
          return { ok: false, error: data?.error || 'تعذر إرسال ظرف الحظ' };
        }
        if (typeof data.newBalance === 'number') {
          lastLocalCoinsUpdateRef.current = Date.now();
          setUser((prev) => {
            const updated = { ...syncUnifiedBalance(prev, data.newBalance), updatedAt: Date.now() };
            userRef.current = updated;
            try { localStorage.setItem('current_user', JSON.stringify(updated)); } catch {}
            return updated;
          });
        }
        if (data.message) {
          const msg = data.message;
          setPrivateChats((prev) => {
            const existing = prev[targetId];
            if (!existing) return prev;
            if (existing.messages.some((m) => m.id === msg.id)) return prev;
            return {
              ...prev,
              [targetId]: {
                ...existing,
                messages: [...existing.messages, msg],
                unreadCount: 0,
              },
            };
          });
        }
        dispatchAppToast('تم إرسال ظرف الحظ الخاص بنجاح 🧧', 'success');
        return { ok: true };
      } catch {
        return { ok: false, error: 'تعذر الاتصال بالخادم' };
      }
    },
    [dispatchAppToast]
  );

  const handleClaimPrivateLuckyBag = useCallback(
    async (bagId: string): Promise<{ ok: boolean; error?: string }> => {
      const curUser = userRef.current;
      if (!curUser?.id) {
        return { ok: false, error: 'يرجى تسجيل الدخول أولاً' };
      }
      try {
        const res = await fetch('/api/messages/private/lucky-bag/claim', {
          method: 'POST',
          headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            bagId,
            userId: curUser.id,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data) {
          return { ok: false, error: data?.error || 'تعذر فتح واستلام ظرف الحظ' };
        }
        if (typeof data.newBalance === 'number') {
          lastLocalCoinsUpdateRef.current = Date.now();
          setUser((prev) => {
            const updated = { ...syncUnifiedBalance(prev, data.newBalance), updatedAt: Date.now() };
            userRef.current = updated;
            try { localStorage.setItem('current_user', JSON.stringify(updated)); } catch {}
            return updated;
          });
        }
        if (data.bag) {
          applyPrivateLuckyBagStatusUpdate(bagId, data.bag);
        }
        if (!data.alreadyClaimed && typeof data.claimedAmount === 'number') {
          dispatchAppToast(
            `تم استلام ${Number(data.claimedAmount).toLocaleString('en-US')} عملة في رصيدك 🪙`,
            'success'
          );
        }
        return { ok: true };
      } catch {
        return { ok: false, error: 'تعذر الاتصال بالخادم' };
      }
    },
    [applyPrivateLuckyBagStatusUpdate, dispatchAppToast]
  );

  const totalUnreadMessages = useMemo(() => {
    return Object.values(privateChats).reduce((sum, chat) => sum + (chat.unreadCount || 0), 0);
  }, [privateChats]);

  const openPrivateChat = (targetUserId: number, targetUserInfo?: any) => {
    const targetIdNum = Number(targetUserId);
    if (!targetIdNum) return;

    setPrivateChats(prev => {
      const existing = prev[targetIdNum];
      let otherUser = existing?.otherUser;
      if (!otherUser) {
        if (targetUserInfo) {
          otherUser = {
            id: targetIdNum,
            name: targetUserInfo.name || `مستخدم ${targetIdNum}`,
            avatar: targetUserInfo.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=150&h=150&auto=format&fit=crop',
            level: targetUserInfo.level || 1,
            country: targetUserInfo.country || 'الوطن العربي 🌍'
          };
        } else if (targetIdNum === 10001) {
          otherUser = { id: 10001, name: 'إدارة Lion Chat 👑', avatar: 'https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?q=80&w=150&h=150&auto=format&fit=crop', level: 99, country: 'الوطن العربي 👑' };
        } else {
          const foundReg = registeredUsers.find(r => r?.user && Number(r.user.id) === targetIdNum);
          if (foundReg?.user) {
            otherUser = {
              id: targetIdNum,
              name: foundReg.user.name,
              avatar: foundReg.user.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=150&h=150&auto=format&fit=crop',
              level: foundReg.user.level || 1,
              country: foundReg.user.country || 'الوطن العربي 🌍'
            };
          } else {
            otherUser = {
              id: targetIdNum,
              name: `مستخدم ${targetIdNum}`,
              avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=150&h=150&auto=format&fit=crop',
              level: 1,
              country: 'الوطن العربي 🌍'
            };
          }
        }
      }
      return {
        ...prev,
        [targetIdNum]: {
          otherUser,
          messages: existing?.messages || [],
          unreadCount: 0
        }
      };
    });
    setActiveDmUserId(targetIdNum);
  };

  // Real-Time 1-on-1 Private Messages Sync (Firestore + Server Cache)
  useEffect(() => {
    if (!user?.id) return;
    const currentUserIdNum = Number(user.id);
    if (!currentUserIdNum) return;

    const loadPrivateMessages = () => {
      if (isBrowserOffline()) return;
      fetchWithTimeout(`/api/messages/private?userId=${currentUserIdNum}`, { cache: 'no-store' }, 15000)
        .then(res => res.json())
        .then(data => {
          if (data && data.chats && typeof data.chats === 'object') {
            setPrivateChats(prev => {
              const next = { ...prev };
              let hasChanges = false;
              for (const [chatId, chat] of Object.entries(data.chats as Record<string, any>)) {
                if (!chat || !Array.isArray(chat.participants)) continue;
                const otherId = chat.participants.map(Number).find((p: number) => p !== currentUserIdNum);
                if (!otherId) continue;
                const otherInfo = chat.users?.[String(otherId)] || {
                  id: otherId,
                  name: `مستخدم ${otherId}`,
                  avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=150&h=150&auto=format&fit=crop',
                  level: 1,
                  country: 'الوطن العربي 🌍'
                };
                const incomingMsgs = Array.isArray(chat.messages) ? chat.messages : [];
                const existingChat = next[otherId];
                const hasInviteDiff =
                  Boolean(existingChat) &&
                  incomingMsgs.length === existingChat.messages.length &&
                  incomingMsgs.some(
                    (im: any, idx: number) =>
                      im?.relationshipInvite?.status !==
                        existingChat.messages[idx]?.relationshipInvite?.status ||
                      im?.privateLuckyBag?.status !==
                        existingChat.messages[idx]?.privateLuckyBag?.status
                  );
                if (!existingChat) {
                  next[otherId] = {
                    otherUser: otherInfo,
                    messages: incomingMsgs,
                    unreadCount: 0
                  };
                  hasChanges = true;
                } else if (incomingMsgs.length > existingChat.messages.length || hasInviteDiff) {
                  next[otherId] = {
                    ...existingChat,
                    otherUser: otherInfo || existingChat.otherUser,
                    messages: incomingMsgs
                  };
                  hasChanges = true;
                }
              }
              return hasChanges ? next : prev;
            });
          }
        })
        .catch(() => {});
    };

    loadPrivateMessages();
    window.addEventListener('online', loadPrivateMessages);
    window.addEventListener('lion-reconnected', loadPrivateMessages);
    return () => {
      window.removeEventListener('online', loadPrivateMessages);
      window.removeEventListener('lion-reconnected', loadPrivateMessages);
    };
  }, [user?.id]);

  const [showRoomPowerMenu, setShowRoomPowerMenu] = useState(false);
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);
  const lazySearchModalMounted = useLazyMounted(showGlobalSearch);
  const lazyStoreModalMounted = useLazyMounted(showStoreModal);
  const lazyVipModalMounted = useLazyMounted(showVipModal);
  const lazyRelationshipModalMounted = useLazyMounted(showRelationshipModal);
  const lazyRoomProfileSheetMounted = useLazyMounted(Boolean(activeRoom && showRoomProfileSheet));
  const lazyRoomToolsModalMounted = useLazyMounted(Boolean(activeRoom && showRoomToolsModal));
  const lazyRoomPrivateChatModalMounted = useLazyMounted(Boolean(activeRoom && showRoomPrivateChatModal));
  const lazyRoomTrophyModalMounted = useLazyMounted(Boolean(activeRoom && showRoomTrophyModal));
  const lazyRoomRocketModalMounted = useLazyMounted(Boolean(activeRoom && showRoomRocketModal));
  const lazyLuckyBagSendMounted = useLazyMounted(Boolean(activeRoom && showLuckyBagSendModal));
  const lazyLuckyBagClaimMounted = useLazyMounted(Boolean(activeRoom && activeLuckyBagModalId));
  const lazyShareRoomModalMounted = useLazyMounted(Boolean(activeRoom && showShareRoomModal));
  const lazyGiftSheetMounted = useLazyMounted(showGifts);

  const isHomeVisible = currentPage === 'rooms' && (!activeRoom || isRoomMinimized);
  const homeSeatUsersSnapshotRef = useRef(mockSeatUsers);
  if (isHomeVisible) {
    homeSeatUsersSnapshotRef.current = mockSeatUsers;
  }
  const homeSeatUsersSnapshot = homeSeatUsersSnapshotRef.current;

  const { registeredUsersByIdMap, registeredUsersByNameMap } = useMemo(() => {
    const byId = new Map<string, User>();
    const byName = new Map<string, User>();
    for (let i = 0; i < registeredUsers.length; i++) {
      const u = registeredUsers[i]?.user;
      if (!u) continue;
      if (u.id !== undefined) {
        const idKey = String(u.id);
        if (!byId.has(idKey)) byId.set(idKey, u);
      }
      if (u.name && !byName.has(u.name)) {
        byName.set(u.name, u);
      }
    }
    return { registeredUsersByIdMap: byId, registeredUsersByNameMap: byName };
  }, [registeredUsers]);

  const { seatUsersByIdMap, seatUsersByNameMap } = useMemo(() => {
    const byId = new Map<string, User & { bio?: string }>();
    const byName = new Map<string, User & { bio?: string }>();
    const values = Object.values(mockSeatUsers || {}) as (User & { bio?: string })[];
    for (let i = 0; i < values.length; i++) {
      const u = values[i];
      if (!u) continue;
      if (u.id !== undefined) {
        const idKey = String(u.id);
        if (!byId.has(idKey)) byId.set(idKey, u);
      }
      if (u.name && !byName.has(u.name)) {
        byName.set(u.name, u);
      }
    }
    return { seatUsersByIdMap: byId, seatUsersByNameMap: byName };
  }, [mockSeatUsers]);

  const familiesByIdMap = useMemo(() => {
    const map = new Map<number, Family>();
    for (let i = 0; i < families.length; i++) {
      const f = families[i];
      if (f && f.id !== undefined) map.set(Number(f.id), f);
    }
    return map;
  }, [families]);

  const roomOwnerUserIdSet = useMemo(() => {
    const set = new Set<string>();
    for (let i = 0; i < rooms.length; i++) {
      const ownerId = rooms[i]?.ownerId;
      if (ownerId !== undefined && ownerId !== null) set.add(String(ownerId));
    }
    return set;
  }, [rooms]);

  const cpPairKeySet = useMemo(() => {
    const set = new Set<string>();
    for (let i = 0; i < relationships.length; i++) {
      const r = relationships[i];
      if (!r || r.type !== 'cp') continue;
      const a = Number(r.userA?.userId || 0);
      const b = Number(r.userB?.userId || 0);
      if (a > 0 && b > 0 && a !== b) {
        set.add(a < b ? `${a}:${b}` : `${b}:${a}`);
      }
    }
    return set;
  }, [relationships]);

  const honorMedalByIdMap = useMemo(() => {
    const map = new Map<string, (typeof HONOR_MEDALS_CATALOG)[number]>();
    for (let i = 0; i < HONOR_MEDALS_CATALOG.length; i++) {
      map.set(HONOR_MEDALS_CATALOG[i].id, HONOR_MEDALS_CATALOG[i]);
    }
    return map;
  }, []);

  const welcomeMessageTimestamp = useMemo(() => Date.now() - 1000 * 60 * 60, [activeRoom?.id]);

  const displayedChatRows = useMemo(() => {
    const localWelcomeKey = activeRoom ? `local-welcome-${activeRoom.id}` : '';
    const welcomeText = activeRoom
      ? `مرحباً بكم في غرفة الدردشة [ ${activeRoom.name} ]! 🎤✨ نرجو من الجميع الالتزام بالقوانين العامة والاحترام المتبادل لضمان بيئة راقية وسعيدة للجميع. 🌹👑`
      : '';

    const cutoff = localClearedTimestamps[activeRoom?.id || 0] || 0;
    const filteredMessages = messages.filter((m) => m.timestamp > cutoff);
    const hasGlobalClearAfterCutoff = filteredMessages.some((m) => String(m.id || '').startsWith('sys-clear-'));
    const localClearNoticeMsg: Message[] =
      activeRoom && cutoff > 0 && !hasGlobalClearAfterCutoff
        ? [
            {
              id: `local-clear-${activeRoom.id}-${cutoff}`,
              senderName: 'إدارة الغرفة 🛡️',
              text: 'تم مسح الدردشة من عندك فقط.',
              timestamp: cutoff,
            },
          ]
        : [];

    const rawDisplayedMessages = activeRoom
      ? [
          ...filteredMessages,
          ...localClearNoticeMsg,
          {
            id: localWelcomeKey,
            senderName: 'المنسق الملكي',
            text: welcomeText,
            timestamp: welcomeMessageTimestamp,
          },
        ]
      : filteredMessages;

    const seenDisplayIds = new Set<string>();
    const displayedMessages: Message[] = [];
    for (const msg of rawDisplayedMessages) {
      if (!msg || !msg.id || seenDisplayIds.has(msg.id)) continue;
      seenDisplayIds.add(msg.id);
      displayedMessages.push(msg);
    }

    const badgesByUserKeyCache = new Map<string, ResolvedChatBadge[]>();

    return displayedMessages.map((m) => {
      const isRoyalCoordinator = m.senderName === 'المنسق الملكي';
      const isSystemChat = isRoyalCoordinator || SYSTEM_CHAT_SENDERS.has(m.senderName);

      const senderIdStr = m.senderId !== undefined ? String(m.senderId) : null;
      const matchedRegUser = !isSystemChat
        ? senderIdStr !== null && senderIdStr === String(user.id)
          ? user
          : senderIdStr !== null
          ? registeredUsersByIdMap.get(senderIdStr) || null
          : registeredUsersByNameMap.get(m.senderName) || null
        : null;

      const matchedSeatUser =
        !isSystemChat && !matchedRegUser
          ? senderIdStr !== null
            ? seatUsersByIdMap.get(senderIdStr) || null
            : seatUsersByNameMap.get(m.senderName) || null
          : null;

      const matchedUser = matchedRegUser || matchedSeatUser;
      const msgAvatar =
        matchedUser?.avatar ||
        m.senderAvatar ||
        'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=100&auto=format&fit=crop';

      const resolvedVipLevel = !isSystemChat
        ? matchedUser
          ? getEffectiveVipLevel(matchedUser)
          : m.senderVipLevel || 0
        : 0;
      const resolvedWealthLevel = !isSystemChat
        ? matchedUser
          ? getUserWealthInfo(matchedUser).level
          : Math.max(1, m.senderWealthLevel || 1)
        : 1;
      const resolvedCharismaLevel = !isSystemChat
        ? matchedUser
          ? getUserCharismaInfo(matchedUser).level
          : Math.max(1, m.senderCharismaLevel || 1)
        : 1;

      const liveUserFamily =
        !isSystemChat && matchedUser?.familyId
          ? familiesByIdMap.get(Number(matchedUser.familyId)) || null
          : null;
      const resolvedFamily: ResolvedChatFamily | null = !isSystemChat
        ? liveUserFamily
          ? {
              id: liveUserFamily.id,
              name: liveUserFamily.name,
              badge: liveUserFamily.badge,
              image: liveUserFamily.image,
            }
          : m.senderFamily || null
        : null;

      let resolvedBadges: ResolvedChatBadge[] = [];
      if (!isSystemChat) {
        if (matchedUser) {
          const hasFamilyFlag = Boolean(
            resolvedFamily || (matchedUser.familyId && Number(matchedUser.familyId) > 0)
          );
          const cacheKey = `${matchedUser.id}:${hasFamilyFlag ? 1 : 0}`;
          const cached = badgesByUserKeyCache.get(cacheKey);
          if (cached) {
            resolvedBadges = cached;
          } else {
            resolvedBadges = evaluateUserHonorMedals(matchedUser, {
              hasOwnedRoom: roomOwnerUserIdSet.has(String(matchedUser.id)),
              hasFamily: hasFamilyFlag,
            })
              .progressList.filter((p) => p.unlocked)
              .map((p) => {
                const art = getMedalTierArtwork(p.medal, p.tierLevel);
                return {
                  id: p.medal.id,
                  title: art.tier?.title || p.medal.name,
                  tierLevel: Math.max(1, p.tierLevel || 1),
                };
              });
            badgesByUserKeyCache.set(cacheKey, resolvedBadges);
          }
        } else if (Array.isArray(m.senderMedalIds) && m.senderMedalIds.length > 0) {
          resolvedBadges = m.senderMedalIds
            .map((mid) => {
              const def = honorMedalByIdMap.get(mid);
              return def ? { id: def.id, title: def.name, tierLevel: 1 } : null;
            })
            .filter((x): x is ResolvedChatBadge => Boolean(x));
        }
      }

      return {
        message: m,
        isRoyalCoordinator,
        isSystemChat,
        matchedUser,
        msgAvatar,
        resolvedVipLevel,
        resolvedWealthLevel,
        resolvedCharismaLevel,
        resolvedFamily,
        resolvedBadges,
      };
    });
  }, [
    activeRoom,
    messages,
    localClearedTimestamps,
    welcomeMessageTimestamp,
    user,
    registeredUsersByIdMap,
    registeredUsersByNameMap,
    seatUsersByIdMap,
    seatUsersByNameMap,
    familiesByIdMap,
    roomOwnerUserIdSet,
    honorMedalByIdMap,
  ]);

  const handleOpenChatSenderProfile = useCallback(
    (
      m: Message,
      matchedUser: (User & { bio?: string }) | null,
      msgAvatar: string,
      resolvedVipLevel: number,
      resolvedWealthLevel: number,
      resolvedCharismaLevel: number,
      resolvedFamily: ResolvedChatFamily | null
    ) => {
      if (matchedUser) {
        setSelectedProfileUser(matchedUser);
        setProfileViewType('mini');
        return;
      }
      const participantMatch = displayedRoomParticipants.find(
        (p) => (m.senderId !== undefined && String(p.id) === String(m.senderId)) || p.name === m.senderName
      );
      setSelectedProfileUser({
        id: Number(m.senderId || participantMatch?.id || 0),
        name: m.senderName,
        avatar: msgAvatar,
        level: resolvedWealthLevel,
        wealthLevel: resolvedWealthLevel,
        charismaLevel: resolvedCharismaLevel,
        vipLevel: resolvedVipLevel,
        unlockedMedalIds: Array.isArray(m.senderMedalIds) ? m.senderMedalIds : [],
        familyId: resolvedFamily?.id,
        gifts: 0,
        followers: 0,
        country: participantMatch?.country || 'الوطن العربي 🌍',
      });
      setProfileViewType('mini');
    },
    [displayedRoomParticipants]
  );

  const handlePreviewChatImage = useCallback((url: string) => {
    setRoomPreviewImageUrl(url);
  }, []);

  // Warm lazy room sheet chunks sequentially on idle after joining a room so first tap opens smoothly without starving audio
  useEffect(() => {
    if (!activeRoom?.id) return;
    let cancelled = false;
    let timerId: number | null = null;
    let idleId: number | null = null;
    const loaders: Array<() => Promise<unknown>> = [
      () => import('./components/RoomProfileSheet.tsx'),
      () => import('./components/RoomToolsModal.tsx'),
      () => import('./components/RoomPrivateChatSheet.tsx'),
      () => import('./components/RoomMusicModal.tsx'),
      () => import('./components/RoomTrophyModal.tsx'),
      () => import('./components/RoomRocketModal.tsx'),
      () => import('./components/ShareRoomModal.tsx'),
      () => import('./components/RoomGroupGamesModal.tsx'),
      () => import('./components/LuckyBagModal.tsx'),
      () => import('./components/LudoSetupModal.tsx'),
      () => import('./components/RoomLudoArena.tsx'),
    ];
    let idx = 0;
    const scheduleNext = (delayMs: number) => {
      if (cancelled || idx >= loaders.length) return;
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        const runOne = () => {
          if (cancelled || idx >= loaders.length) return;
          const loader = loaders[idx++];
          Promise.resolve()
            .then(loader)
            .catch(() => {})
            .finally(() => scheduleNext(150));
        };
        const ric = (window as any).requestIdleCallback;
        if (typeof ric === 'function') {
          idleId = ric(runOne, { timeout: 800 });
        } else {
          runOne();
        }
      }, delayMs);
    };
    scheduleNext(450);
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      const cic = (window as any).cancelIdleCallback;
      if (idleId !== null && typeof cic === 'function') cic(idleId);
    };
  }, [activeRoom?.id]);
  const lazyGiftShowcaseMounted = useLazyMounted(Boolean(activeRoom && !isRoomMinimized && !disableGiftEffects && activeGiftShowcase));
  const lazyRoomEntranceMounted = useLazyMounted(Boolean(activeRoom && !isRoomMinimized && !disableEntranceEffects && activeRoomEntrance));
  const lazyRocketExplosionMounted = useLazyMounted(Boolean(activeRoom && !isRoomMinimized && activeRocketExplosion));
  const lazyPrivateCallMounted = useLazyMounted(Boolean(activePrivateCall));
  const [showExitAppToast, setShowExitAppToast] = useState(false);
  const showExitAppToastRef = useRef(false);
  const exitPromptTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pageHistoryRef = useRef<Array<'rooms' | 'moments' | 'chat' | 'profile'>>([]);
  const prevCurrentPageRef = useRef<'rooms' | 'moments' | 'chat' | 'profile'>(currentPage);
  const isHandlingPageBackRef = useRef(false);

  // Track real page navigation history cleanly without double-rendering tab animations
  useEffect(() => {
    const prevPage = prevCurrentPageRef.current;
    if (isHandlingPageBackRef.current) {
      isHandlingPageBackRef.current = false;
      prevCurrentPageRef.current = currentPage;
    } else if (prevPage !== currentPage) {
      const stack = pageHistoryRef.current;
      if (stack[stack.length - 1] !== prevPage) {
        stack.push(prevPage);
        if (stack.length > 20) stack.shift();
      }
      prevCurrentPageRef.current = currentPage;
    }
  }, [currentPage]);

  const ensureHistoryGuard = () => {
    if (typeof window === 'undefined') return;
    try {
      const st = window.history.state;
      if (!st || (!st.appRoot && !st.appGuard)) {
        window.history.replaceState({ appRoot: true }, '');
        window.history.pushState({ appGuard: true, ts: Date.now() }, '');
      } else if (!st.appGuard) {
        window.history.pushState({ appGuard: true, ts: Date.now() }, '');
      }
    } catch {}
  };

  const disarmExitPrompt = () => {
    if (exitPromptTimerRef.current) {
      clearTimeout(exitPromptTimerRef.current);
      exitPromptTimerRef.current = null;
    }
    if (showExitAppToastRef.current) {
      showExitAppToastRef.current = false;
      setShowExitAppToast(false);
    }
  };

  // Hardware/Browser Back Button Navigation Management (Android WebView APK + Mobile Browsers)
  const historyStateRef = useRef({
    showRoomPowerMenu,
    showGlobalSearch,
    showWalletPage,
    showStoreModal,
    showRelationshipModal,
    showVipModal,
    showRechargeModal,
    showFamilyModal,
    showDailyTasksModal,
    showCustomerSupport,
    currentInvitation,
    selectedProfileUser,
    showEmojiSheet,
    showCustomButtonsSheet,
    showGifts,
    showRoomParticipantsModal,
    showRoomProfileSheet,
    showRoomToolsModal,
    showRoomPrivateChatModal,
    showRoomMusicModal,
    showMusicSheet,
    showRoomTrophyModal,
    showRoomRocketModal,
    showLuckyBagSendModal,
    showShareRoomModal,
    activeLuckyBagModalId,
    showMicRequestsModal,
    passcodePromptRoom,
    showCreateRoom,
    showEditRoomModal,
    showOwnerPanel,
    showRechargeAgencyModal,
    selectedGame,
    showOwnerSeatActionsNum,
    showSelfSeatActionsNum,
    showInviteModalSeatNum,
    isFloatingInputOpen,
    isEditingProfile,
    activeDmUserId,
    openedEnvelopeInvite,
    showPrivateLuckyBagSendModal,
    openedPrivateLuckyBag,
    showNotificationsModal,
    showReferralModal,
    reportTarget,
    showGroupGamesModal,
    showLudoSetupModal,
    isLudoModalOpen,
    dmImagePreview,
    activeRoom,
    isRoomMinimized,
    currentPage,
    roomFilter,
    isLoggedIn,
  });

  useEffect(() => {
    historyStateRef.current = {
      showRoomPowerMenu,
      showGlobalSearch,
      showWalletPage,
      showStoreModal,
      showRelationshipModal,
      showVipModal,
      showRechargeModal,
      showFamilyModal,
      showDailyTasksModal,
      showCustomerSupport,
      currentInvitation,
      selectedProfileUser,
      showEmojiSheet,
      showCustomButtonsSheet,
      showGifts,
      showRoomParticipantsModal,
      showRoomProfileSheet,
      showRoomToolsModal,
      showRoomPrivateChatModal,
      showRoomMusicModal,
      showMusicSheet,
      showRoomTrophyModal,
      showRoomRocketModal,
      showLuckyBagSendModal,
      showShareRoomModal,
      activeLuckyBagModalId,
      showMicRequestsModal,
      passcodePromptRoom,
      showCreateRoom,
      showEditRoomModal,
      showOwnerPanel,
      showRechargeAgencyModal,
      selectedGame,
      showOwnerSeatActionsNum,
      showSelfSeatActionsNum,
      showInviteModalSeatNum,
      isFloatingInputOpen,
      isEditingProfile,
      activeDmUserId,
      openedEnvelopeInvite,
      showPrivateLuckyBagSendModal,
      openedPrivateLuckyBag,
      showNotificationsModal,
      showReferralModal,
      reportTarget,
      showGroupGamesModal,
      showLudoSetupModal,
      isLudoModalOpen,
      dmImagePreview,
      activeRoom,
      isRoomMinimized,
      currentPage,
      roomFilter,
      isLoggedIn,
    };

    // Any navigation/modal state change cancels pending exit toast and keeps WebView canGoBack() true
    disarmExitPrompt();
    ensureHistoryGuard();
  }, [
    showRoomPowerMenu,
    showGlobalSearch,
    showWalletPage,
    showStoreModal,
    showRelationshipModal,
    showVipModal,
    showRechargeModal,
    showFamilyModal,
    showDailyTasksModal,
    showCustomerSupport,
    Boolean(currentInvitation),
    Boolean(selectedProfileUser),
    showEmojiSheet,
    showCustomButtonsSheet,
    showGifts,
    showRoomParticipantsModal,
    showRoomProfileSheet,
    showRoomToolsModal,
    showRoomPrivateChatModal,
    showRoomMusicModal,
    showMusicSheet,
    showRoomTrophyModal,
    showRoomRocketModal,
    showLuckyBagSendModal,
    showShareRoomModal,
    Boolean(activeLuckyBagModalId),
    showMicRequestsModal,
    Boolean(passcodePromptRoom),
    showCreateRoom,
    showEditRoomModal,
    showOwnerPanel,
    showRechargeAgencyModal,
    Boolean(selectedGame),
    showOwnerSeatActionsNum !== null,
    showSelfSeatActionsNum !== null,
    showInviteModalSeatNum !== null,
    isFloatingInputOpen,
    isEditingProfile,
    activeDmUserId !== null,
    Boolean(openedEnvelopeInvite),
    showPrivateLuckyBagSendModal,
    Boolean(openedPrivateLuckyBag),
    showNotificationsModal,
    showReferralModal,
    Boolean(reportTarget),
    showGroupGamesModal,
    showLudoSetupModal,
    isLudoModalOpen,
    Boolean(dmImagePreview),
    Boolean(activeRoom) && !isRoomMinimized,
    currentPage,
    roomFilter,
    isLoggedIn,
  ]);

  useEffect(() => {
    ensureHistoryGuard();

    // Ensure Chrome / Android WebView registers user activation on first touch so guard entry is never skipped
    const handleFirstOrAnyGesture = () => {
      ensureHistoryGuard();
    };

    const handlePopState = (): boolean => {
      if (!isOnlineRef.current || isBrowserOffline()) {
        ensureHistoryGuard();
        return true;
      }

      const s = historyStateRef.current;

      // If exit confirmation dialog is already open, pressing Back closes it cleanly
      if (showExitAppToastRef.current) {
        disarmExitPrompt();
        ensureHistoryGuard();
        return true;
      }

      // 0. Give child components' local modals/sheets first chance to close
      const isRoomOpen = Boolean(s.activeRoom && !s.isRoomMinimized);
      const hasTopOverlay = Boolean(
        s.showRoomPowerMenu ||
        s.showWalletPage ||
        s.showStoreModal ||
        s.showRelationshipModal ||
        s.showVipModal ||
        s.showRechargeModal ||
        s.selectedGame ||
        s.showGifts ||
        s.selectedProfileUser ||
        s.showGlobalSearch ||
        s.showOwnerPanel ||
        s.showRechargeAgencyModal ||
        s.showFamilyModal ||
        s.showDailyTasksModal ||
        s.showCustomerSupport ||
        s.currentInvitation ||
        s.showEditRoomModal ||
        s.showCreateRoom ||
        s.showRoomParticipantsModal ||
        s.showRoomProfileSheet ||
        s.showRoomToolsModal ||
        s.showRoomPrivateChatModal ||
        s.showRoomMusicModal ||
        s.showMusicSheet ||
        s.showRoomTrophyModal ||
        s.showLuckyBagSendModal ||
        s.showShareRoomModal ||
        s.activeLuckyBagModalId ||
        s.showMicRequestsModal ||
        s.passcodePromptRoom ||
        s.showEmojiSheet ||
        s.showCustomButtonsSheet ||
        s.showOwnerSeatActionsNum !== null ||
        s.showSelfSeatActionsNum !== null ||
        s.showInviteModalSeatNum !== null ||
        s.isFloatingInputOpen ||
        s.isEditingProfile ||
        s.openedEnvelopeInvite ||
        s.showPrivateLuckyBagSendModal ||
        s.openedPrivateLuckyBag ||
        s.showNotificationsModal ||
        s.showReferralModal ||
        s.reportTarget ||
        s.showGroupGamesModal ||
        s.showLudoSetupModal ||
        s.isLudoModalOpen ||
        s.dmImagePreview ||
        s.activeDmUserId !== null
      );
      const childBackEvent = new CustomEvent('app-hardware-back', {
        cancelable: true,
        detail: { isRoomOpen, hasTopOverlay, isWalletOpen: Boolean(s.showWalletPage) }
      });
      window.dispatchEvent(childBackEvent);
      if (childBackEvent.defaultPrevented) {
        ensureHistoryGuard();
        return true;
      }

      // 1. Close open modals/sheets/popups in exact topmost visual priority
      if (s.showRoomPowerMenu) {
        setShowRoomPowerMenu(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showWalletPage) {
        setShowWalletPage(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showVipModal) {
        setShowVipModal(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showStoreModal) {
        setShowStoreModal(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showRelationshipModal) {
        setShowRelationshipModal(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showRechargeModal) {
        setShowRechargeModal(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.selectedGame) {
        setSelectedGame(null);
        ensureHistoryGuard();
        return true;
      }
      if (s.showGifts) {
        setShowGifts(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.selectedProfileUser) {
        setSelectedProfileUser(null);
        setProfileViewType(null);
        ensureHistoryGuard();
        return true;
      }
      if (s.showGlobalSearch) {
        setShowGlobalSearch(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showRechargeAgencyModal) {
        setShowRechargeAgencyModal(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showOwnerPanel) {
        setShowOwnerPanel(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showFamilyModal) {
        setShowFamilyModal(false);
        setOpenFamilyToRanking(false);
        setOpenFamilyToCreate(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showDailyTasksModal) {
        setShowDailyTasksModal(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showCustomerSupport) {
        setShowCustomerSupport(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.currentInvitation) {
        setCurrentInvitation(null);
        ensureHistoryGuard();
        return true;
      }
      if (s.showEditRoomModal) {
        setShowEditRoomModal(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showCreateRoom) {
        setShowCreateRoom(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showRoomParticipantsModal) {
        setShowRoomParticipantsModal(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showRoomProfileSheet) {
        setShowRoomProfileSheet(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showMicRequestsModal) {
        setShowMicRequestsModal(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.activeLuckyBagModalId) {
        setActiveLuckyBagModalId(null);
        ensureHistoryGuard();
        return true;
      }
      if (s.showShareRoomModal) {
        setShowShareRoomModal(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showLuckyBagSendModal) {
        setShowLuckyBagSendModal(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showMusicSheet) {
        setShowMusicSheet(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showRoomMusicModal) {
        setShowRoomMusicModal(false);
        setShowFloatingMusicDisc(true);
        ensureHistoryGuard();
        return true;
      }
      if (s.showRoomToolsModal) {
        setShowRoomToolsModal(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showRoomPrivateChatModal) {
        setShowRoomPrivateChatModal(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showRoomTrophyModal) {
        setShowRoomTrophyModal(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showRoomRocketModal) {
        setShowRoomRocketModal(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.passcodePromptRoom) {
        setPasscodePromptRoom(null);
        ensureHistoryGuard();
        return true;
      }
      if (s.showEmojiSheet) {
        setShowEmojiSheet(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showCustomButtonsSheet) {
        setShowCustomButtonsSheet(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showOwnerSeatActionsNum !== null) {
        setShowOwnerSeatActionsNum(null);
        ensureHistoryGuard();
        return true;
      }
      if (s.showSelfSeatActionsNum !== null) {
        setShowSelfSeatActionsNum(null);
        ensureHistoryGuard();
        return true;
      }
      if (s.showInviteModalSeatNum !== null) {
        setShowInviteModalSeatNum(null);
        ensureHistoryGuard();
        return true;
      }
      if (s.isFloatingInputOpen) {
        setIsFloatingInputOpen(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.isEditingProfile) {
        setIsEditingProfile(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.openedPrivateLuckyBag) {
        setOpenedPrivateLuckyBag(null);
        ensureHistoryGuard();
        return true;
      }
      if (s.showPrivateLuckyBagSendModal) {
        setShowPrivateLuckyBagSendModal(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.openedEnvelopeInvite) {
        setOpenedEnvelopeInvite(null);
        ensureHistoryGuard();
        return true;
      }
      if (s.reportTarget) {
        setReportTarget(null);
        ensureHistoryGuard();
        return true;
      }
      if (s.showNotificationsModal) {
        setShowNotificationsModal(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showReferralModal) {
        setShowReferralModal(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showLudoSetupModal) {
        setShowLudoSetupModal(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.isLudoModalOpen) {
        setIsLudoModalOpen(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.showGroupGamesModal) {
        setShowGroupGamesModal(false);
        ensureHistoryGuard();
        return true;
      }
      if (s.dmImagePreview) {
        setDmImagePreview(null);
        ensureHistoryGuard();
        return true;
      }
      if (s.activeDmUserId !== null) {
        setActiveDmUserId(null);
        ensureHistoryGuard();
        return true;
      }

      // 2. If inside active room (and not minimized) -> Show the room power menu (minimize / exit)
      if (s.activeRoom && !s.isRoomMinimized) {
        setShowRoomPowerMenu(true);
        ensureHistoryGuard();
        return true;
      }

      // 3. Always jump directly to the Home page ("rooms") from any other main tab
      if (s.currentPage !== 'rooms') {
        pageHistoryRef.current = [];
        isHandlingPageBackRef.current = true;
        navigateToMainTab('rooms');
        ensureHistoryGuard();
        return true;
      }
      if (s.roomFilter === 'followed') {
        setRoomFilter('all');
        ensureHistoryGuard();
        return true;
      }

      // 4. At Home root screen: show confirmation dialog before exiting app
      showExitAppToastRef.current = true;
      setShowExitAppToast(true);
      ensureHistoryGuard();
      return true;
    };

    const handleNativeBack = (): boolean => handlePopState();
    (window as any).__lionHandleAndroidBack = handleNativeBack;

    try {
      (window as any).LionNativeRoom?.syncSafeAreaInsets?.();
    } catch (_) {}

    window.addEventListener('pointerdown', handleFirstOrAnyGesture, { passive: true });
    window.addEventListener('click', handleFirstOrAnyGesture, { passive: true });
    window.addEventListener('popstate', handlePopState);
    return () => {
      if ((window as any).__lionHandleAndroidBack === handleNativeBack) {
        delete (window as any).__lionHandleAndroidBack;
      }
      window.removeEventListener('pointerdown', handleFirstOrAnyGesture);
      window.removeEventListener('click', handleFirstOrAnyGesture);
      window.removeEventListener('popstate', handlePopState);
      if (exitPromptTimerRef.current) {
        clearTimeout(exitPromptTimerRef.current);
        exitPromptTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const isFullProfileOpen = Boolean(selectedProfileUser && profileViewType === 'full');
    const isDarkStatusSurface =
      !isLoggedIn || Boolean(activeRoom && !isRoomMinimized) || isFullProfileOpen;
    const isDarkNavSurface =
      !isLoggedIn || (Boolean(activeRoom && !isRoomMinimized) && !isFullProfileOpen);
    try {
      (window as any).LionNativeRoom?.setSystemBarAppearance?.(!isDarkStatusSurface, !isDarkNavSurface);
      (window as any).LionNativeRoom?.syncSafeAreaInsets?.();
    } catch (_) {}
  }, [isLoggedIn, activeRoom, isRoomMinimized, selectedProfileUser, profileViewType]);

  // Prevent copying, cutting, and right-click context menu across the app (like a native mobile app)
  useEffect(() => {
    const handlePreventCopy = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      e.preventDefault();
    };

    const handlePreventContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      e.preventDefault();
    };

    document.addEventListener('copy', handlePreventCopy);
    document.addEventListener('cut', handlePreventCopy);
    document.addEventListener('contextmenu', handlePreventContextMenu);

    return () => {
      document.removeEventListener('copy', handlePreventCopy);
      document.removeEventListener('cut', handlePreventCopy);
      document.removeEventListener('contextmenu', handlePreventContextMenu);
    };
  }, []);

  const handleToggleFollow = (userId: number) => {
    const targetIdNum = Number(userId);
    const selfIdNum = Number(userRef.current?.id || user?.id || 0);
    if (!targetIdNum || !selfIdNum || targetIdNum === selfIdNum) return;

    const currentlyFollowing = followedUserIds.includes(targetIdNum);
    const nextIsFollowing = !currentlyFollowing;

    // 1. Optimistic local updates for followedUserIds, user, registeredUsers, mockSeatUsers, and selectedProfileUser
    setFollowedUserIds(prev => {
      const updated = nextIsFollowing
        ? Array.from(new Set([...prev, targetIdNum]))
        : prev.filter(id => Number(id) !== targetIdNum);
      try { localStorage.setItem('followed_user_ids', JSON.stringify(updated)); } catch {}
      return updated;
    });

    setUser(prev => {
      if (!prev || Number(prev.id) !== selfIdNum) return prev;
      const prevFollowing = Array.isArray(prev.followingIds) ? prev.followingIds.map(Number) : followedUserIds;
      const nextFollowing = nextIsFollowing
        ? Array.from(new Set([...prevFollowing, targetIdNum]))
        : prevFollowing.filter(id => id !== targetIdNum);
      const updated = { ...prev, followingIds: nextFollowing, updatedAt: Date.now() };
      userRef.current = updated;
      try { localStorage.setItem('current_user', JSON.stringify(updated)); } catch {}
      return updated;
    });

    setRegisteredUsers(prev =>
      prev.map(entry => {
        if (!entry?.user) return entry;
        const uid = Number(entry.user.id);
        if (uid === selfIdNum) {
          const prevFollowing = Array.isArray(entry.user.followingIds) ? entry.user.followingIds.map(Number) : followedUserIds;
          const nextFollowing = nextIsFollowing
            ? Array.from(new Set([...prevFollowing, targetIdNum]))
            : prevFollowing.filter((id: number) => id !== targetIdNum);
          return {
            ...entry,
            updatedAt: Date.now(),
            user: { ...entry.user, followingIds: nextFollowing, updatedAt: Date.now() }
          };
        }
        if (uid === targetIdNum) {
          const prevFollowerIds = Array.isArray(entry.user.followerIds) ? entry.user.followerIds.map(Number) : [];
          const nextFollowerIds = nextIsFollowing
            ? Array.from(new Set([...prevFollowerIds, selfIdNum]))
            : prevFollowerIds.filter((id: number) => id !== selfIdNum);
          const nextFollowers = nextIsFollowing
            ? Math.max((entry.user.followers || 0) + (prevFollowerIds.includes(selfIdNum) ? 0 : 1), nextFollowerIds.length)
            : Math.max(Math.max(0, (entry.user.followers || 0) - 1), nextFollowerIds.length);
          return {
            ...entry,
            updatedAt: Date.now(),
            user: { ...entry.user, followerIds: nextFollowerIds, followers: nextFollowers, updatedAt: Date.now() }
          };
        }
        return entry;
      })
    );

    setMockSeatUsers(prevMock => {
      const res = { ...prevMock };
      Object.keys(res).forEach(k => {
        const key = Number(k);
        if (res[key] && String(res[key].id) === String(targetIdNum)) {
          res[key] = {
            ...res[key],
            followers: nextIsFollowing
              ? (res[key].followers || 0) + 1
              : Math.max(0, (res[key].followers || 0) - 1)
          };
        }
      });
      return res;
    });

    setSelectedProfileUser(prev => {
      if (prev && String(prev.id) === String(targetIdNum)) {
        const prevFollowerIds = Array.isArray(prev.followerIds) ? prev.followerIds.map(Number) : [];
        const nextFollowerIds = nextIsFollowing
          ? Array.from(new Set([...prevFollowerIds, selfIdNum]))
          : prevFollowerIds.filter(id => id !== selfIdNum);
        return {
          ...prev,
          followerIds: nextFollowerIds,
          followers: nextIsFollowing
            ? Math.max((prev.followers || 0) + 1, nextFollowerIds.length)
            : Math.max(Math.max(0, (prev.followers || 0) - 1), nextFollowerIds.length)
        };
      }
      return prev;
    });

    // 2. Persist on server & broadcast real-time to target user and all sessions
    fetch('/api/users/follow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        followerId: selfIdNum,
        targetUserId: targetIdNum,
        action: nextIsFollowing ? 'follow' : 'unfollow'
      })
    })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (!data || data.status !== 'ok') return;
        if (data.followerUser && Array.isArray(data.followerUser.followingIds)) {
          const authFollowing = data.followerUser.followingIds.map(Number);
          setFollowedUserIds(authFollowing);
          try { localStorage.setItem('followed_user_ids', JSON.stringify(authFollowing)); } catch {}
        }
        setRegisteredUsers(prev =>
          prev.map(entry => {
            if (!entry?.user) return entry;
            if (data.followerUser && Number(entry.user.id) === Number(data.followerUser.id)) {
              return { ...entry, updatedAt: data.updatedAt || Date.now(), user: { ...entry.user, ...data.followerUser } };
            }
            if (data.targetUser && Number(entry.user.id) === Number(data.targetUser.id)) {
              return { ...entry, updatedAt: data.updatedAt || Date.now(), user: { ...entry.user, ...data.targetUser } };
            }
            return entry;
          })
        );
      })
      .catch(err => console.warn('[Follow Sync Error]', err));
  };

  const handleSendPrivateMessage = (
    otherUserId: number,
    text: string,
    roomShare?: { roomId: number; roomName: string; roomImage?: string; roomMode?: string },
    mediaPayload?: { type?: 'text' | 'image' | 'audio'; imageUrl?: string; audioUrl?: string; audioDurationSec?: number }
  ) => {
    if ((!text.trim() && !roomShare && !mediaPayload?.imageUrl && !mediaPayload?.audioUrl) || !user?.id) return;
    const cleanText = text.trim();
    const otherIdNum = Number(otherUserId);

    if (Array.isArray(user.blockedUserIds) && user.blockedUserIds.map(Number).includes(otherIdNum)) {
      dispatchAppToast('لقد قمت بحظر هذا المستخدم، قم بإلغاء الحظر أولاً', 'error');
      return;
    }
    
    // Find who the other user is from registeredUsers, existing chats, mockSeatUsers, or default
    let otherInfo = { 
      id: otherIdNum, 
      name: `عضو Lion Chat (${otherIdNum})`, 
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=150&h=150&auto=format&fit=crop',
      level: 1,
      country: 'الوطن العربي 🌍'
    };

    if (otherIdNum === 10001) {
      otherInfo = { id: 10001, name: 'إدارة Lion Chat 👑', avatar: 'https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?q=80&w=150&h=150&auto=format&fit=crop', level: 99, country: 'الوطن العربي 👑' };
    } else {
      const foundReg = registeredUsers.find(r => r?.user && Number(r.user.id) === otherIdNum);
      if (foundReg?.user) {
        otherInfo = {
          id: otherIdNum,
          name: foundReg.user.name,
          avatar: foundReg.user.avatar || otherInfo.avatar,
          level: foundReg.user.level || 1,
          country: foundReg.user.country || otherInfo.country
        };
      } else if (privateChats[otherIdNum]?.otherUser) {
        otherInfo = privateChats[otherIdNum].otherUser;
      } else {
        const foundMock = (Object.values(mockSeatUsers) as any[]).find(oc => oc.id === otherIdNum);
        if (foundMock) {
          otherInfo = { 
            id: foundMock.id, 
            name: foundMock.name, 
            avatar: foundMock.avatar, 
            level: foundMock.level,
            country: foundMock.country || 'الوطن العربي 🌍'
          };
        }
      }
    }

    const newMsg: PrivateMessageItem = {
      id: 'pm-' + Date.now() + '-' + Math.floor(Math.random() * 10000),
      senderId: user.id,
      senderName: user.name,
      text: cleanText,
      timestamp: Date.now(),
      ...(roomShare ? { roomShare } : {}),
      ...(mediaPayload?.type ? { type: mediaPayload.type } : {}),
      ...(mediaPayload?.imageUrl ? { imageUrl: mediaPayload.imageUrl } : {}),
      ...(mediaPayload?.audioUrl ? { audioUrl: mediaPayload.audioUrl } : {}),
      ...(mediaPayload?.audioDurationSec !== undefined ? { audioDurationSec: mediaPayload.audioDurationSec } : {}),
    };

    // 1. Optimistic Local State Update
    setPrivateChats(prev => {
      const chat = prev[otherIdNum] || { otherUser: otherInfo, messages: [], unreadCount: 0 };
      return {
        ...prev,
        [otherIdNum]: {
          ...chat,
          otherUser: otherInfo,
          messages: [...chat.messages, newMsg],
          unreadCount: 0
        }
      };
    });

    const senderPayload = {
      id: user.id,
      name: user.name,
      avatar: user.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=150&h=150&auto=format&fit=crop',
      level: user.level || 1,
      country: user.country || 'الوطن العربي 🌍'
    };

    // 3. WebSocket Real-time Broadcast
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: "private-message",
        fromUserId: user.id,
        toUserId: otherIdNum,
        message: newMsg,
        senderUser: senderPayload,
        otherUser: otherInfo
      }));
    }

    // 4. REST API Fallback
    fetch("/api/messages/private", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fromUserId: user.id,
        toUserId: otherIdNum,
        message: newMsg,
        senderUser: senderPayload,
        otherUser: otherInfo
      })
    })
      .then(async (res) => {
        if (res.status === 403) {
          const err = await res.json().catch(() => ({}));
          dispatchAppToast(err?.error || 'تعذر إرسال الرسالة بسبب قيود الحظر', 'error');
        }
      })
      .catch(err => console.warn("[REST PM Sync Error]", err));

    // 5. Official Support Bot automated response ONLY for user 10001
    if (otherIdNum === 10001) {
      setTimeout(() => {
        const supportReplies = [
          'أهلاً بك يا غالي في خدمة عملاء Lion Chat! فريق الدعم في خدمتك على مدار الساعة 🌸',
          'شكراً لتواصلك معنا، نسعد دائماً بتقديم أفضل تجربة صوتية وترفيهية لك ✨',
          'مرحباً بك! تم استلام رسالتك وسنكون سعداء بمساعدتك في أي استفسار أو شحن 👑'
        ];
        const randomReply = supportReplies[Math.floor(Math.random() * supportReplies.length)];
        const responseMsg = {
          id: 'pm-' + Date.now() + '-support',
          senderId: 10001,
          senderName: 'إدارة Lion Chat 👑',
          text: randomReply,
          timestamp: Date.now()
        };

        setPrivateChats(prev => {
          const chat = prev[10001] || { otherUser: otherInfo, messages: [], unreadCount: 0 };
          return {
            ...prev,
            [10001]: {
              ...chat,
              messages: [...chat.messages, responseMsg],
              unreadCount: (activeDmUserIdRef.current === 10001) ? 0 : ((chat.unreadCount || 0) + 1)
            }
          };
        });
      }, 1200);
    }
  };

  // Load ICE servers, Moments & Notifications on login
  useEffect(() => {
    if (!isLoggedIn || !user?.id) return;
    fetch('/api/rtc/ice-servers')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data?.iceServers) && data.iceServers.length > 0) {
          rtcIceServersRef.current = data.iceServers;
        }
      })
      .catch(() => {});

    fetch('/api/moments?limit=60', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data?.moments)) setMoments(data.moments);
      })
      .catch(() => {});

    fetch(`/api/notifications?userId=${user.id}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data?.notifications)) setNotifications(data.notifications);
      })
      .catch(() => {});
  }, [isLoggedIn, user?.id]);

  // Auto-open Weekly Check-In popup on app entry only when today's reward has not been claimed yet
  useEffect(() => {
    if (!isLoggedIn || !user?.id || Number(user.id) <= 0 || activeRoom) return;
    const uidStr = String(user.id);
    if (autoCheckInCheckedUserRef.current === uidStr) return;

    let cancelled = false;
    let openTimer: number | null = null;
    const controller = new AbortController();

    const cacheKey = `weekly_checkin_claimed_${uidStr}`;
    const localTodayKey = new Date().toISOString().slice(0, 10);
    const isLocallyClaimed = localStorage.getItem(cacheKey) === localTodayKey;
    if (isLocallyClaimed) {
      autoCheckInCheckedUserRef.current = uidStr;
      setWeeklyCheckInStatus({
        todayKey: localTodayKey,
        claimedToday: true,
        streakDays: Math.max(1, Number(user?.weeklyCheckInStreak || 1)),
        nextClaimDay: Math.max(1, Math.min(7, Number(user?.weeklyCheckInStreak || 1))),
        totalDays: Math.max(0, Number(user?.weeklyCheckInTotalDays || 0)),
      });
      return;
    }

    fetch(`/api/users/${uidStr}/weekly-checkin`, { cache: 'no-store', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data || data.status !== 'ok') return;
        const todayKey = String(data.todayKey || '');
        const claimedToday = Boolean(data.claimedToday);
        const nextStatus: WeeklyCheckInStatusPayload = {
          todayKey,
          claimedToday,
          streakDays: Math.max(0, Number(data.streakDays || 0)),
          nextClaimDay: Math.max(1, Math.min(7, Number(data.nextClaimDay || 1))),
          totalDays: Math.max(0, Math.floor(Number(data.totalDays || 0))),
        };
        autoCheckInCheckedUserRef.current = uidStr;
        setWeeklyCheckInStatus(nextStatus);

        try {
          if (claimedToday && todayKey) {
            localStorage.setItem(cacheKey, todayKey);
          } else if (!claimedToday && localStorage.getItem(cacheKey) === todayKey) {
            localStorage.removeItem(cacheKey);
          }
        } catch {}

        if (!claimedToday) {
          openTimer = window.setTimeout(() => {
            if (cancelled || activeRoomRef.current) return;
            window.requestAnimationFrame(() => {
              if (!cancelled && !activeRoomRef.current) {
                setShowDailyTasksModal(true);
              }
            });
          }, 3900);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      controller.abort();
      if (openTimer !== null) window.clearTimeout(openTimer);
    };
  }, [isLoggedIn, user?.id, activeRoom]);

  // Call duration timer
  useEffect(() => {
    if (!activePrivateCall || activePrivateCall.status !== 'connected') return;
    const t = setInterval(() => {
      setActivePrivateCall((prev) =>
        prev && prev.status === 'connected' ? { ...prev, elapsedSec: prev.elapsedSec + 1 } : prev
      );
    }, 1000);
    return () => clearInterval(t);
  }, [activePrivateCall?.status, activePrivateCall?.peerId]);

  const cleanupPrivateVoiceCall = useCallback(() => {
    if (dmCallRingStopRef.current) {
      try { dmCallRingStopRef.current(); } catch {}
      dmCallRingStopRef.current = null;
    }
    if (dmCallPcRef.current) {
      try { dmCallPcRef.current.close(); } catch {}
      dmCallPcRef.current = null;
    }
    if (dmCallLocalStreamRef.current) {
      dmCallLocalStreamRef.current.getTracks().forEach((t) => t.stop());
      dmCallLocalStreamRef.current = null;
    }
    if (dmCallRemoteAudioRef.current) {
      dmCallRemoteAudioRef.current.pause();
      dmCallRemoteAudioRef.current.remove();
      dmCallRemoteAudioRef.current = null;
    }
    dmCallPendingCandidatesRef.current = [];
    setActivePrivateCall(null);
  }, []);

  const createDmCallPeerConnection = useCallback((peerId: number, sendSignal: (payload: any) => void) => {
    if (dmCallPcRef.current) {
      try { dmCallPcRef.current.close(); } catch {}
    }
    const pc = new RTCPeerConnection({
      iceServers: rtcIceServersRef.current,
      iceCandidatePoolSize: 6,
    });
    dmCallPcRef.current = pc;
    if (dmCallLocalStreamRef.current) {
      dmCallLocalStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, dmCallLocalStreamRef.current!);
      });
    }
    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        sendSignal({ action: 'candidate', candidate: ev.candidate });
      }
    };
    pc.ontrack = (ev) => {
      try {
        const receiver = ev.receiver as any;
        if (receiver && 'playoutDelayHint' in receiver) {
          receiver.playoutDelayHint = 0.08;
        }
      } catch {}
      const stream = ev.streams[0] || (ev.track ? new MediaStream([ev.track]) : null);
      if (!stream) return;
      let audio = dmCallRemoteAudioRef.current;
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.setAttribute('playsinline', 'true');
        audio.style.display = 'none';
        document.body.appendChild(audio);
        dmCallRemoteAudioRef.current = audio;
      }
      audio.srcObject = stream;
      audio.play().catch(() => {});
    };
    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'disconnected') {
        try { (pc as any).restartIce?.(); } catch {}
      }
    };
    return pc;
  }, []);

  const sendDmCallSignal = useCallback((targetUserId: number, payload: any) => {
    const sock = wsRef.current;
    const curUser = userRef.current;
    if (!sock || sock.readyState !== WebSocket.OPEN || !curUser?.id) return;
    sock.send(JSON.stringify({
      type: 'dm-call-signal',
      fromUserId: curUser.id,
      toUserId: targetUserId,
      fromName: curUser.name,
      fromAvatar: curUser.avatar,
      ...payload,
    }));
  }, []);

  const startPrivateVoiceCall = async (peerId: number, peerName: string, peerAvatar: string) => {
    if (activePrivateCallRef.current) {
      dispatchAppToast('لديك مكالمة نشطة بالفعل', 'info');
      return;
    }
    if (Number(peerId) === 10001) {
      dispatchAppToast('حساب الإدارة للمراسلة النصية فقط', 'info');
      return;
    }
    if (Array.isArray(user.blockedUserIds) && user.blockedUserIds.map(Number).includes(Number(peerId))) {
      dispatchAppToast('لا يمكن الاتصال بمستخدم محظور', 'error');
      return;
    }
    try {
      const micStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      dmCallLocalStreamRef.current = micStream;
      setActivePrivateCall({
        peerId: Number(peerId),
        peerName,
        peerAvatar,
        status: 'outgoing',
        isMuted: false,
        elapsedSec: 0,
      });
      dmCallRingStopRef.current = startRingtoneLoop();
      sendDmCallSignal(Number(peerId), { action: 'ring' });
    } catch {
      dispatchAppToast('يرجى السماح بصلاحية المايكروفون لإجراء المكالمة', 'error');
    }
  };

  const acceptPrivateVoiceCall = async () => {
    const call = activePrivateCallRef.current;
    if (!call || call.status !== 'incoming') return;
    if (dmCallRingStopRef.current) {
      try { dmCallRingStopRef.current(); } catch {}
      dmCallRingStopRef.current = null;
    }
    try {
      const micStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      dmCallLocalStreamRef.current = micStream;
      setActivePrivateCall((prev) => (prev ? { ...prev, status: 'connected', startedAt: Date.now() } : prev));
      sendDmCallSignal(call.peerId, { action: 'accept' });
    } catch {
      sendDmCallSignal(call.peerId, { action: 'reject' });
      cleanupPrivateVoiceCall();
      dispatchAppToast('تعذر تشغيل المايكروفون للمكالمة', 'error');
    }
  };

  const endOrRejectPrivateVoiceCall = () => {
    const call = activePrivateCallRef.current;
    if (call) {
      sendDmCallSignal(call.peerId, { action: call.status === 'incoming' ? 'reject' : 'hangup' });
    }
    cleanupPrivateVoiceCall();
  };

  const togglePrivateVoiceCallMute = () => {
    setActivePrivateCall((prev) => {
      if (!prev) return prev;
      const nextMuted = !prev.isMuted;
      if (dmCallLocalStreamRef.current) {
        dmCallLocalStreamRef.current.getAudioTracks().forEach((t) => {
          t.enabled = !nextMuted;
        });
      }
      return { ...prev, isMuted: nextMuted };
    });
  };

  const handleToggleBlockUser = async (targetUserId: number) => {
    if (!user?.id) return;
    const isCurrentlyBlocked = (user.blockedUserIds || []).map(Number).includes(Number(targetUserId));
    try {
      const res = await fetch('/api/users/block', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          userId: user.id,
          targetUserId: Number(targetUserId),
          block: !isCurrentlyBlocked,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.user) {
        handleUpdateUser({ ...user, ...data.user });
        dispatchAppToast(
          !isCurrentlyBlocked ? 'تم حظر المستخدم بنجاح 🚫' : 'تم إلغاء حظر المستخدم ✓',
          'info'
        );
        if (!isCurrentlyBlocked && activeDmUserId === Number(targetUserId)) {
          setActiveDmUserId(null);
        }
      } else {
        dispatchAppToast(data?.error || 'تعذر تنفيذ إجراء الحظر', 'error');
      }
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم', 'error');
    }
  };

  const handleToggleInvisibleMode = async (enabled: boolean) => {
    if (!user?.id) return;
    try {
      const res = await fetch('/api/users/invisible-mode', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ userId: user.id, enabled }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.user) {
        handleUpdateUser({ ...user, ...data.user });
        dispatchAppToast(
          enabled ? 'تم تفعيل الوضع الخفي الملكي (VIP 5+) 👻' : 'تم إيقاف الوضع الخفي',
          'info'
        );
      } else {
        dispatchAppToast(data?.error || 'تعذر تغيير الوضع الخفي', 'error');
      }
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم', 'error');
    }
  };

  const handleToggleRoomBan = async (targetUserId: number, ban: boolean) => {
    if (!activeRoom || !user?.id) return;
    try {
      const res = await fetch(`/api/rooms/${activeRoom.id}/ban`, {
        method: 'POST',
        headers: getActorHeaders(),
        body: JSON.stringify({
          actorUserId: user.id,
          targetUserId: Number(targetUserId),
          ban,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        dispatchAppToast(data?.error || 'تعذر تنفيذ الحظر من الغرفة', 'error');
        return;
      }
      const nextBanned: number[] = Array.isArray(data?.bannedUserIds) ? data.bannedUserIds : [];
      setActiveRoom((prev) => (prev ? { ...prev, bannedUserIds: nextBanned } : prev));
      setRooms((prev) =>
        prev.map((r) => (String(r.id) === String(activeRoom.id) ? { ...r, bannedUserIds: nextBanned } : r))
      );
      if (data?.detail) {
        if (Array.isArray(data.detail.messages)) {
          syncPostEntryRoomMessages(data.detail.messages);
        }
        applyRoomDetailExtras(data.detail);
      }
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم', 'error');
    }
  };

  const handleToggleRoomChatMute = async (targetUserId: number, mute: boolean) => {
    if (!activeRoom || !user?.id) return;
    try {
      const res = await fetch(`/api/rooms/${activeRoom.id}/chat-mute`, {
        method: 'POST',
        headers: getActorHeaders(),
        body: JSON.stringify({
          actorUserId: user.id,
          targetUserId: Number(targetUserId),
          mute,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        dispatchAppToast(data?.error || 'تعذر كتم الكتابة', 'error');
        return;
      }
      const nextMuted: number[] = Array.isArray(data?.chatMutedUserIds) ? data.chatMutedUserIds : [];
      setActiveRoom((prev) => (prev ? { ...prev, chatMutedUserIds: nextMuted } : prev));
      setRooms((prev) =>
        prev.map((r) => (String(r.id) === String(activeRoom.id) ? { ...r, chatMutedUserIds: nextMuted } : r))
      );
      if (data?.detail) {
        if (Array.isArray(data.detail.messages)) {
          syncPostEntryRoomMessages(data.detail.messages);
        }
        applyRoomDetailExtras(data.detail);
      }
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم', 'error');
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    if (!user?.id) return;
    fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id }),
    }).catch(() => {});
  };

  const handleToggleBrowserNotify = async () => {
    if (browserNotifyEnabled) {
      setBrowserNotifyEnabled(false);
      try { localStorage.setItem('browser_push_enabled', 'false'); } catch {}
      return;
    }
    if (typeof Notification === 'undefined') {
      dispatchAppToast('المتصفح لا يدعم إشعارات الدفع المباشرة', 'info');
      return;
    }
    const perm =
      Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission().catch(() => 'denied');
    if (perm === 'granted') {
      setBrowserNotifyEnabled(true);
      try { localStorage.setItem('browser_push_enabled', 'true'); } catch {}
      dispatchAppToast('تم تفعيل إشعارات المتصفح المباشرة 🔔', 'info');
    } else {
      dispatchAppToast('يرجى السماح بالإشعارات من إعدادات المتصفح', 'info');
    }
  };

  const handleDmImageSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || activeDmUserId === null) return;
    try {
      const compressed = await compressImageFile(file, 900, 0.78);
      handleSendPrivateMessage(activeDmUserId, '📷 صورة', undefined, {
        type: 'image',
        imageUrl: compressed,
      });
    } catch {
      dispatchAppToast('تعذر ضغط وإرسال الصورة', 'error');
    }
  };

  const toggleRecordVoiceNote = async () => {
    if (activeDmUserId === null) return;
    if (isRecordingVoiceNote && mediaRecorderRef.current) {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      voiceChunksRef.current = [];
      voiceRecordStartedAtRef.current = Date.now();
      setVoiceNoteRecordSec(0);
      setIsRecordingVoiceNote(true);

      voiceRecordTimerRef.current = setInterval(() => {
        setVoiceNoteRecordSec(Math.max(1, Math.floor((Date.now() - voiceRecordStartedAtRef.current) / 1000)));
      }, 400);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          voiceChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        if (voiceRecordTimerRef.current) {
          clearInterval(voiceRecordTimerRef.current);
          voiceRecordTimerRef.current = null;
        }
        stream.getTracks().forEach((t) => t.stop());
        const durationSec = Math.max(1, Math.round((Date.now() - voiceRecordStartedAtRef.current) / 1000));
        setIsRecordingVoiceNote(false);
        setVoiceNoteRecordSec(0);
        const blob = new Blob(voiceChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 200 || blob.size > 260000) {
          if (blob.size > 260000) dispatchAppToast('الرسالة الصوتية طويلة جداً (الحد ~15 ثانية)', 'error');
          return;
        }
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result || '');
          if (dataUrl && activeDmUserIdRef.current !== null) {
            handleSendPrivateMessage(activeDmUserIdRef.current, '🎙️ رسالة صوتية', undefined, {
              type: 'audio',
              audioUrl: dataUrl,
              audioDurationSec: durationSec,
            });
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
    } catch {
      setIsRecordingVoiceNote(false);
      dispatchAppToast('تعذر الوصول للمايكروفون لتسجيل رسالة صوتية', 'error');
    }
  };

  const calculateAge = (bDate: string) => {
    if (!bDate) return 0;
    const today = new Date();
    const birthDate = new Date(bDate);
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  const validateRealEmailClient = (rawEmail: string): { valid: boolean; reason?: string } => {
    const clean = rawEmail.trim().toLowerCase();
    if (!clean || clean.length > 160) {
      return { valid: false, reason: 'يرجى إدخال بريد إلكتروني صحيح' };
    }
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailPattern.test(clean)) {
      return { valid: false, reason: 'يرجى إدخال بريد إلكتروني حقيقي بصيغة صحيحة (مثل name@gmail.com)' };
    }
    const domain = clean.split('@')[1] || '';
    const blockedDomains = new Set([
      'arabvoice.com',
      'phone.arabvoice.com',
      'example.com',
      'example.org',
      'example.net',
      'test.com',
      'mailinator.com',
      'tempmail.com',
      'temp-mail.org',
      'temp-mail.io',
      '10minutemail.com',
      'guerrillamail.com',
      'yopmail.com',
      'trashmail.com',
      'getnada.com',
      'fakeinbox.com',
      'mohmal.com',
      'maildrop.cc',
    ]);
    if (blockedDomains.has(domain)) {
      return {
        valid: false,
        reason: 'لا يُسمح بالبريد الوهمي أو المؤقت، يرجى استخدام بريدك الإلكتروني الحقيقي',
      };
    }
    return { valid: true };
  };

  const handleSendEmailOtp = async () => {
    setAuthError('');
    setEmailOtpSuccessMessage('');
    const cleanEmail = authEmail.trim().toLowerCase();
    const purpose: 'login' | 'signup' = authMode === 'signup' ? 'signup' : 'login';

    if (!cleanEmail) {
      setAuthError('يرجى إدخال بريدك الإلكتروني أولاً');
      return;
    }

    if (cleanEmail === 'owner@arabvoice.com') {
      setLoginMethod('password');
      setAuthError('حساب المالك يستخدم تسجيل الدخول بكلمة المرور فقط');
      return;
    }

    const emailCheck = validateRealEmailClient(cleanEmail);
    if (!emailCheck.valid) {
      setAuthError(emailCheck.reason || 'يرجى إدخال بريد إلكتروني حقيقي وصالح');
      return;
    }

    if (otpCooldown > 0 || isSendingOtp) return;

    setIsSendingOtp(true);
    try {
      const res = await fetchWithTimeout('/api/auth/email/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          purpose,
        }),
      }, 15000);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (typeof data?.retryAfterSeconds === 'number' && data.retryAfterSeconds > 0) {
          setOtpCooldown(data.retryAfterSeconds);
        }
        setAuthError(data?.error || 'تعذر إرسال رمز التحقق إلى بريدك الإلكتروني');
        return;
      }

      setOtpSentEmail(cleanEmail);
      setOtpSentPurpose(purpose);
      setOtpCooldown(typeof data?.cooldownSeconds === 'number' ? data.cooldownSeconds : 60);
      setEmailOtpCode('');
      setEmailOtpSuccessMessage(
        `تم إرسال رمز التحقق إلى ${cleanEmail} — افحص بريدك الوارد أو مجلد الرسائل غير المرغوب فيها`
      );
    } catch {
      setAuthError('تعذر الاتصال بالخادم لإرسال الرمز، يرجى التحقق من الشبكة والمحاولة مجدداً');
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleAuth = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmittingAuth) return;
    setAuthError('');

    const cleanEmail = authEmail.trim().toLowerCase();
    const cleanCode = emailOtpCode.replace(/\s+/g, '').trim();

    if (!cleanEmail) {
      setAuthError('يرجى إدخال البريد الإلكتروني');
      return;
    }

    if (authMode === 'signup') {
      const emailCheck = validateRealEmailClient(cleanEmail);
      if (!emailCheck.valid) {
        setAuthError(emailCheck.reason || 'يرجى إدخال بريد إلكتروني حقيقي وصالح');
        return;
      }
      if (!/^\d{6}$/.test(cleanCode)) {
        setAuthError('يرجى طلب رمز التحقق على بريدك الإلكتروني وإدخال الرمز المكوّن من ٦ أرقام');
        return;
      }
      if (!authPassword || authPassword.length < 6) {
        setAuthError('يجب أن تكون كلمة المرور ٦ أحرف على الأقل');
        return;
      }
    } else if (loginMethod === 'otp') {
      if (cleanEmail === 'owner@arabvoice.com') {
        setLoginMethod('password');
        setAuthError('حساب المالك يستخدم تسجيل الدخول بكلمة المرور، أدخل كلمة المرور للمتابعة');
        return;
      }
      const emailCheck = validateRealEmailClient(cleanEmail);
      if (!emailCheck.valid) {
        setAuthError(emailCheck.reason || 'يرجى إدخال بريد إلكتروني حقيقي وصالح');
        return;
      }
      if (!/^\d{6}$/.test(cleanCode)) {
        setAuthError('يرجى إدخال رمز التحقق المكوّن من ٦ أرقام المرسل إلى بريدك الإلكتروني');
        return;
      }
    } else {
      const basicEmailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
      if (!basicEmailPattern.test(cleanEmail)) {
        setAuthError('يرجى إدخال بريد إلكتروني صحيح');
        return;
      }
      if (!authPassword || authPassword.length < 6) {
        setAuthError('يجب أن تكون كلمة المرور ٦ أحرف على الأقل');
        return;
      }
    }

    setIsSubmittingAuth(true);
    try {
      const endpoint =
        authMode === 'signup'
          ? '/api/auth/signup'
          : loginMethod === 'otp'
            ? '/api/auth/email/verify-login'
            : '/api/auth/login';

      const payload =
        authMode === 'signup'
          ? {
              email: cleanEmail,
              password: authPassword,
              code: cleanCode,
              deviceId: myDeviceId,
            }
          : loginMethod === 'otp'
            ? {
                email: cleanEmail,
                code: cleanCode,
                deviceId: myDeviceId,
              }
            : {
                email: cleanEmail,
                identifier: cleanEmail,
                rawIdentifier: cleanEmail,
                password: authPassword,
                deviceId: myDeviceId,
              };

      const res = await fetchWithTimeout(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }, 10000);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.user) {
        setAuthError(
          data?.error ||
            (authMode === 'signup'
              ? 'تعذر إنشاء الحساب، تأكد من صحة الرمز وبريدك الإلكتروني'
              : loginMethod === 'otp'
                ? 'رمز التحقق غير صحيح أو منتهي الصلاحية'
                : 'بيانات الدخول أو كلمة المرور غير صحيحة')
        );
        return;
      }

      if (typeof data.token === 'string' && data.token) {
        setAuthToken(data.token);
      }
      const syncedAuthedUser = syncUnifiedBalance(data.user, getUnifiedBalance(data.user));
      userRef.current = syncedAuthedUser;
      setUser(syncedAuthedUser);
      try { localStorage.removeItem('lion_explicit_logout'); } catch {}
      setIsLoggedIn(true);
      saveActiveTabSession(true, syncedAuthedUser);

      if (Array.isArray(data.registeredUsers)) {
        registeredUsersRef.current = data.registeredUsers;
        setRegisteredUsers(data.registeredUsers);
        schedulePersistRegisteredUsers(data.registeredUsers);
      } else {
        applyLocalRegisteredUserUpdate(syncedAuthedUser);
      }

      setProfileName(syncedAuthedUser.name && syncedAuthedUser.name !== 'مستخدم جديد' ? syncedAuthedUser.name : '');
      setProfileAvatar(syncedAuthedUser.avatar || '');
      setProfileBio(syncedAuthedUser.bio || '');
      setProfileAlbum(Array.isArray(syncedAuthedUser.album) ? syncedAuthedUser.album : []);
      setProfileBirthDate(syncedAuthedUser.birthDate || '');
      setProfileCountry(syncedAuthedUser.country || '🇸🇦 المملكة العربية السعودية');
      setProfileGender(syncedAuthedUser.gender || 'ذكر');

      setAuthEmail('');
      setAuthPassword('');
      setEmailOtpCode('');
      setOtpSentEmail('');
      setOtpSentPurpose(null);
      setOtpCooldown(0);
      setEmailOtpSuccessMessage('');
      setAuthError('');
    } catch {
      setAuthError('تعذر الاتصال بالخادم، يرجى التحقق من الشبكة والمحاولة مجدداً');
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const completeVerifiedGoogleLogin = useCallback(
    async (googleResult: GooglePopupAuthResult) => {
      if (!googleResult?.idToken) {
        const msg = 'تعذر الحصول على رمز التحقق من Google';
        setAuthError(msg);
        dispatchAppToast(msg, 'error');
        return;
      }

      const res = await fetchWithTimeout('/api/auth/google', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idToken: googleResult.idToken,
          deviceId: myDeviceId,
        }),
      }, 10000);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.user) {
        await signOutFirebaseGoogle();
        const errMsg = data?.error || 'تعذر تسجيل الدخول عبر Google، يرجى المحاولة مجدداً.';
        setAuthError(errMsg);
        dispatchAppToast(errMsg, 'error');
        return;
      }

      if (typeof data.token === 'string' && data.token) {
        setAuthToken(data.token);
      }
      let syncedUser = syncUnifiedBalance(data.user, getUnifiedBalance(data.user));
      try {
        const cloudProfile = await loadUserProfileFromFirestore(googleResult.uid);
        if (cloudProfile && typeof cloudProfile === 'object') {
          const mergedUser: User = {
            ...syncedUser,
            ...(cloudProfile.name && (!syncedUser.hasCompletedProfile || syncedUser.name === 'مستخدم جديد') ? { name: cloudProfile.name } : {}),
            ...(cloudProfile.avatar && !syncedUser.avatar ? { avatar: cloudProfile.avatar } : {}),
            ...(cloudProfile.country && !syncedUser.country ? { country: cloudProfile.country } : {}),
            ...(cloudProfile.gender && !syncedUser.gender ? { gender: cloudProfile.gender } : {}),
            ...(cloudProfile.bio && !syncedUser.bio ? { bio: cloudProfile.bio } : {}),
            ...(cloudProfile.birthDate && !syncedUser.birthDate ? { birthDate: cloudProfile.birthDate } : {}),
            ...(cloudProfile.hasCompletedProfile ? { hasCompletedProfile: true } : {}),
            ...(typeof cloudProfile.coins === 'number' && cloudProfile.coins > getUnifiedBalance(syncedUser)
              ? { coins: cloudProfile.coins, gifts: cloudProfile.coins, fishingCoins: cloudProfile.coins, fruitCoins: cloudProfile.coins }
              : {}),
            ...(typeof cloudProfile.vipLevel === 'number' && cloudProfile.vipLevel > Number(syncedUser.vipLevel || 0)
              ? { vipLevel: cloudProfile.vipLevel }
              : {}),
            ...(cloudProfile.equippedFrameId && !syncedUser.equippedFrameId ? { equippedFrameId: cloudProfile.equippedFrameId } : {}),
            ...(cloudProfile.equippedEntranceId && !syncedUser.equippedEntranceId ? { equippedEntranceId: cloudProfile.equippedEntranceId } : {}),
            ...(Array.isArray(cloudProfile.ownedFrameIds) && cloudProfile.ownedFrameIds.length > (syncedUser.ownedFrameIds?.length || 0)
              ? { ownedFrameIds: cloudProfile.ownedFrameIds }
              : {}),
            ...(Array.isArray(cloudProfile.ownedEntranceIds) && cloudProfile.ownedEntranceIds.length > (syncedUser.ownedEntranceIds?.length || 0)
              ? { ownedEntranceIds: cloudProfile.ownedEntranceIds }
              : {}),
          };
          syncedUser = syncUnifiedBalance(mergedUser, getUnifiedBalance(mergedUser));
        } else {
          void syncUserProfileToFirestore(syncedUser).catch(() => {});
        }
      } catch {
        // Non-fatal if profile doc is brand new
      }

      userRef.current = syncedUser;
      setUser(syncedUser);
      try { localStorage.removeItem('lion_explicit_logout'); } catch {}
      setIsLoggedIn(true);
      saveActiveTabSession(true, syncedUser);

      if (Array.isArray(data.registeredUsers)) {
        registeredUsersRef.current = data.registeredUsers;
        setRegisteredUsers(data.registeredUsers);
        schedulePersistRegisteredUsers(data.registeredUsers);
      } else {
        applyLocalRegisteredUserUpdate(syncedUser);
      }

      setProfileName(syncedUser.name && syncedUser.name !== 'مستخدم جديد' ? syncedUser.name : '');
      setProfileAvatar(syncedUser.avatar || '');
      setProfileBio(syncedUser.bio || '');
      setProfileAlbum(Array.isArray(syncedUser.album) ? syncedUser.album : []);
      setProfileBirthDate(syncedUser.birthDate || '');
      setProfileCountry(syncedUser.country || '🇸🇦 المملكة العربية السعودية');
      setProfileGender(syncedUser.gender || 'ذكر');
    },
    [
      applyLocalRegisteredUserUpdate,
      dispatchAppToast,
      myDeviceId,
      saveActiveTabSession,
      schedulePersistRegisteredUsers,
    ]
  );

  const completeVerifiedGoogleLoginRef = useRef(completeVerifiedGoogleLogin);
  useEffect(() => {
    completeVerifiedGoogleLoginRef.current = completeVerifiedGoogleLogin;
  }, [completeVerifiedGoogleLogin]);

  useEffect(() => {
    if (isLoggedIn) return;
    let cancelled = false;
    let cancelOneTap: (() => void) | null = null;
    void promptGoogleOneTapInPlace((googleResult) => {
      if (cancelled) return;
      setIsGoogleAuthLoading(true);
      void completeVerifiedGoogleLoginRef.current(googleResult).finally(() => {
        if (!cancelled) setIsGoogleAuthLoading(false);
      });
    }).then((cleanup) => {
      if (cancelled) {
        cleanup();
      } else {
        cancelOneTap = cleanup;
      }
    });
    return () => {
      cancelled = true;
      cancelOneTap?.();
    };
  }, [isLoggedIn]);

  // Silently re-hydrate in-memory Bearer session token after reload or APK cold start
  useEffect(() => {
    let cancelled = false;
    let unsubFb: (() => void) | null = null;

    const isExplicitlyLoggedOut = () => {
      try {
        return localStorage.getItem('lion_explicit_logout') === 'true';
      } catch {
        return false;
      }
    };

    const applyRecoveredSession = (data: { token: string; user: any }) => {
      if (cancelled || !data?.token || !data?.user) return null;
      setAuthToken(data.token);
      const synced = syncUnifiedBalance(data.user, getUnifiedBalance(data.user));
      userRef.current = synced;
      setUser(synced);
      setIsLoggedIn(true);
      saveActiveTabSession(true, synced);
      return data.token;
    };

    const recoverViaFirebaseOnce = async (): Promise<string | null> => {
      if (cancelled || isExplicitlyLoggedOut()) return null;
      const fbUser = auth.currentUser;
      if (!fbUser || !fbUser.emailVerified) return null;
      try {
        const idToken = await fbUser.getIdToken(false);
        if (!idToken || cancelled) return null;
        const res = await fetchWithTimeout('/api/auth/google', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken, deviceId: myDeviceId }),
        }, 10000);
        if (!res.ok || cancelled) return null;
        const data = await res.json().catch(() => null);
        if (!data?.token || !data?.user) return null;
        return applyRecoveredSession(data);
      } catch {
        return null;
      }
    };

    const rehydrateSession = async (): Promise<string | null> => {
      if (cancelled) return null;
      if (isExplicitlyLoggedOut()) return null;
      try {
        const res = await fetchWithTimeout('/api/auth/me', {
          method: 'GET',
          credentials: 'include',
        }, 8000);
        if (res.ok && !cancelled) {
          const data = await res.json().catch(() => null);
          if (data?.token && data?.user) {
            return applyRecoveredSession(data);
          }
        }
      } catch {
        // Fall through to Firebase rehydration if cookie check hits a transient network error
      }
      return recoverViaFirebaseOnce();
    };

    registerSessionRehydrator(rehydrateSession);

    let fbWatchTimer: number | null = null;
    const attachFirebaseAuthWatcher = () => {
      if (cancelled || unsubFb) return;
      unsubFb = subscribeFirebaseAuth((fbUser) => {
        if (cancelled || !fbUser || !fbUser.emailVerified) return;
        if (getAuthToken() || isExplicitlyLoggedOut()) return;
        void recoverViaFirebaseOnce();
      });
    };

    // Defer external Firebase ESM module load when user already has local session so cold start stays instant
    if (!getAuthToken() && !isExplicitlyLoggedOut()) {
      void ensureSessionRecovered();
      fbWatchTimer = window.setTimeout(attachFirebaseAuthWatcher, 1800);
    } else if (!isExplicitlyLoggedOut()) {
      fbWatchTimer = window.setTimeout(attachFirebaseAuthWatcher, 3600);
    }

    const handleResumeOrOnline = () => {
      if (cancelled || isExplicitlyLoggedOut()) return;
      if (document.visibilityState === 'visible' && !getAuthToken()) {
        void ensureSessionRecovered();
      }
    };
    const handleOnline = () => {
      if (cancelled || isExplicitlyLoggedOut()) return;
      if (!getAuthToken()) {
        void ensureSessionRecovered();
      }
    };
    document.addEventListener('visibilitychange', handleResumeOrOnline);
    window.addEventListener('online', handleOnline);

    return () => {
      cancelled = true;
      if (fbWatchTimer !== null) window.clearTimeout(fbWatchTimer);
      registerSessionRehydrator(null);
      document.removeEventListener('visibilitychange', handleResumeOrOnline);
      window.removeEventListener('online', handleOnline);
      unsubFb?.();
    };
  }, [myDeviceId]);

  const applyVerifiedUserSession = useCallback(
    async (data: { user: any; registeredUsers?: any[]; token?: string }, firebaseUid?: string) => {
      if (typeof data.token === 'string' && data.token) {
        setAuthToken(data.token);
      }
      let syncedUser = syncUnifiedBalance(data.user, getUnifiedBalance(data.user));
      if (firebaseUid) {
        try {
          const cloudProfile = await loadUserProfileFromFirestore(firebaseUid);
          if (cloudProfile && typeof cloudProfile === 'object') {
            const mergedUser: User = {
              ...syncedUser,
              ...(cloudProfile.name && (!syncedUser.hasCompletedProfile || syncedUser.name === 'مستخدم جديد') ? { name: cloudProfile.name } : {}),
              ...(cloudProfile.avatar && !syncedUser.avatar ? { avatar: cloudProfile.avatar } : {}),
              ...(cloudProfile.country && !syncedUser.country ? { country: cloudProfile.country } : {}),
              ...(cloudProfile.gender && !syncedUser.gender ? { gender: cloudProfile.gender } : {}),
              ...(cloudProfile.bio && !syncedUser.bio ? { bio: cloudProfile.bio } : {}),
              ...(cloudProfile.birthDate && !syncedUser.birthDate ? { birthDate: cloudProfile.birthDate } : {}),
              ...(cloudProfile.hasCompletedProfile ? { hasCompletedProfile: true } : {}),
              ...(typeof cloudProfile.coins === 'number' && cloudProfile.coins > getUnifiedBalance(syncedUser)
                ? { coins: cloudProfile.coins, gifts: cloudProfile.coins, fishingCoins: cloudProfile.coins, fruitCoins: cloudProfile.coins }
                : {}),
              ...(typeof cloudProfile.vipLevel === 'number' && cloudProfile.vipLevel > Number(syncedUser.vipLevel || 0)
                ? { vipLevel: cloudProfile.vipLevel }
                : {}),
              ...(cloudProfile.equippedFrameId && !syncedUser.equippedFrameId ? { equippedFrameId: cloudProfile.equippedFrameId } : {}),
              ...(cloudProfile.equippedEntranceId && !syncedUser.equippedEntranceId ? { equippedEntranceId: cloudProfile.equippedEntranceId } : {}),
              ...(Array.isArray(cloudProfile.ownedFrameIds) && cloudProfile.ownedFrameIds.length > (syncedUser.ownedFrameIds?.length || 0)
                ? { ownedFrameIds: cloudProfile.ownedFrameIds }
                : {}),
              ...(Array.isArray(cloudProfile.ownedEntranceIds) && cloudProfile.ownedEntranceIds.length > (syncedUser.ownedEntranceIds?.length || 0)
                ? { ownedEntranceIds: cloudProfile.ownedEntranceIds }
                : {}),
            };
            syncedUser = syncUnifiedBalance(mergedUser, getUnifiedBalance(mergedUser));
          } else {
            void syncUserProfileToFirestore(syncedUser).catch(() => {});
          }
        } catch {
          // Non-fatal if profile doc is brand new
        }
      }

      userRef.current = syncedUser;
      setUser(syncedUser);
      try { localStorage.removeItem('lion_explicit_logout'); } catch {}
      setIsLoggedIn(true);
      saveActiveTabSession(true, syncedUser);

      if (Array.isArray(data.registeredUsers)) {
        registeredUsersRef.current = data.registeredUsers;
        setRegisteredUsers(data.registeredUsers);
        schedulePersistRegisteredUsers(data.registeredUsers);
      } else {
        applyLocalRegisteredUserUpdate(syncedUser);
      }

      setProfileName(syncedUser.name && syncedUser.name !== 'مستخدم جديد' ? syncedUser.name : '');
      setProfileAvatar(syncedUser.avatar || '');
      setProfileBio(syncedUser.bio || '');
      setProfileAlbum(Array.isArray(syncedUser.album) ? syncedUser.album : []);
      setProfileBirthDate(syncedUser.birthDate || '');
      setProfileCountry(syncedUser.country || '🇸🇦 المملكة العربية السعودية');
      setProfileGender(syncedUser.gender || 'ذكر');
    },
    [
      applyLocalRegisteredUserUpdate,
      saveActiveTabSession,
      schedulePersistRegisteredUsers,
    ]
  );

  const handleGoogleLogin = async () => {
    if (isGoogleAuthLoading) return;
    setAuthError('');
    setIsGoogleAuthLoading(true);
    try {
      if (hasNativeGoogleSheetBridge()) {
        try {
          const googleResult = await signInWithNativeGoogleSheet();
          await completeVerifiedGoogleLogin(googleResult);
          return;
        } catch (nativeErr: any) {
          const nativeCode = String(nativeErr?.code || '');
          if (nativeCode === 'auth/popup-closed-by-user' || nativeCode === 'auth/cancelled-popup-request') {
            throw nativeErr;
          }
          if (nativeCode !== 'auth/native-sheet-fallback') {
            throw nativeErr;
          }
          // Fall through smoothly to external browser flow only if native picker is unavailable
        }
      }
      if (hasNativeGoogleAuthBridge()) {
        const outcome = await startNativeBrowserGoogleAuth(myDeviceId);
        await applyVerifiedUserSession(outcome, auth.currentUser?.uid);
        return;
      }
      if (isNativeAndroidWebView()) {
        const msg = 'يرجى تحديث نسخة التطبيق المثبتة على الجوال لتفعيل تسجيل الدخول المباشر عبر جوجل. يمكنك الدخول الآن بالبريد الإلكتروني مؤقتاً.';
        setAuthError(msg);
        dispatchAppToast(msg, 'info');
        return;
      }
      const googleResult = await signInWithGooglePopup();
      await completeVerifiedGoogleLogin(googleResult);
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'auth/webview-not-supported') {
        const msg = 'يرجى تحديث نسخة التطبيق المثبتة على الجوال لتفعيل تسجيل الدخول المباشر عبر جوجل. يمكنك الدخول الآن بالبريد الإلكتروني مؤقتاً.';
        setAuthError(msg);
        dispatchAppToast(msg, 'info');
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('تم إلغاء نافذة تسجيل الدخول عبر Google');
      } else if (code === 'auth/popup-blocked') {
        const msg = 'تم حظر النافذة المنبثقة من المتصفح، يرجى السماح بالنوافذ المنبثقة والمحاولة مجدداً';
        setAuthError(msg);
        dispatchAppToast(msg, 'error');
      } else if (code === 'auth/network-request-failed') {
        const msg = 'تعذر الاتصال بخدمة Google، يرجى التحقق من الشبكة';
        setAuthError(msg);
        dispatchAppToast(msg, 'error');
      } else {
        const msg = err?.message || 'تعذر إتمام تسجيل الدخول عبر Google، يرجى المحاولة مرة أخرى';
        setAuthError(msg);
        dispatchAppToast(msg, 'error');
      }
    } finally {
      setIsGoogleAuthLoading(false);
    }
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 8 * 1024 * 1024) {
        setAuthError('حجم الصورة كبير جداً، يرجى اختيار صورة أقل من ٨ ميجابايت');
        e.target.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        if (typeof reader.result === 'string') {
          const rawUrl = reader.result;
          const isAnim = isAnimatedImageDataUrl(rawUrl) || file.type === 'image/gif' || file.type === 'image/apng';
          if (isAnim) {
            const vipLvl = getEffectiveVipLevel(user);
            if (!(vipLvl >= 6 && vipLvl <= 8)) {
              setAuthError('الصورة المتحركة متاحة فقط لأعضاء VIP 6 و VIP 7 و VIP 8');
              return;
            }
            if (file.size > 3 * 1024 * 1024) {
              setAuthError('حجم الصورة المتحركة كبير جداً (الحد الأقصى 3 ميجابايت)');
              return;
            }
            setProfileAvatar(rawUrl);
            setAuthError('');
            return;
          }
          let compressed = await compressImage(rawUrl, 512, 512, 0.88);
          if (compressed.length > 165000) {
            compressed = await compressImage(rawUrl, 420, 420, 0.82);
          }
          setProfileAvatar(compressed);
          setAuthError('');
        }
      };
      reader.onerror = () => {
        setAuthError('حدث خطأ أثناء قراءة الملف، يرجى المحاولة مرة أخرى');
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const handleCompleteProfile = (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (!profileName.trim()) {
      setAuthError('يرجى إدخال الاسم');
      return;
    }

    if (!profileBirthDate) {
      setAuthError('يرجى اختيار تاريخ ميلادك');
      return;
    }

    const calculatedAge = calculateAge(profileBirthDate);
    if (calculatedAge <= 0) {
      setAuthError('تاريخ ميلاد غير صالح');
      return;
    }

    const finalAvatar = profileAvatar || (profileGender === 'ذكر' ? PRESET_AVATARS[0].url : PRESET_AVATARS[3].url);
    if (isAnimatedImageDataUrl(finalAvatar)) {
      const vipLvl = getEffectiveVipLevel(user);
      if (!(vipLvl >= 6 && vipLvl <= 8)) {
        setAuthError('الصورة المتحركة متاحة فقط لأعضاء VIP 6 و VIP 7 و VIP 8');
        return;
      }
    }

    const updatedUser: User = {
      ...user,
      name: profileName.trim(),
      avatar: finalAvatar,
      bio: profileBio.trim(),
      album: profileAlbum,
      birthDate: profileBirthDate,
      age: calculatedAge,
      country: profileCountry,
      gender: profileGender,
      hasCompletedProfile: true,
      deviceId: myDeviceId,
    };

    const prevUserCountry = (user.country || '').trim();
    const nextUserCountry = (profileCountry || '').trim();

    handleUpdateUser(updatedUser);

    if (nextUserCountry && userOwnedRoom && (!userOwnedRoom.country?.trim() || userOwnedRoom.country.trim() === prevUserCountry)) {
      const syncedOwnedRoom: Room = { ...userOwnedRoom, country: nextUserCountry };
      if (activeRoom && activeRoom.id === syncedOwnedRoom.id) {
        setActiveRoom(syncedOwnedRoom);
      }
      handleUpdateRooms(rooms.map((r) => (r.id === syncedOwnedRoom.id ? syncedOwnedRoom : r)));
    }

    setIsEditingProfile(false);
  };

  const handleClearRoomChat = async () => {
    const room = activeRoomRef.current || activeRoom;
    const curUser = userRef.current || user;
    if (!room) return;
    const canClearAll =
      String(room.ownerId) === String(curUser.id) ||
      Number(curUser.id) === 52464 ||
      curUser.role === 'owner' ||
      hasStaffPermission(curUser, 'canKickMuteRoom') ||
      hasStaffPermission(curUser, 'canManageRooms') ||
      (Array.isArray(room.adminIds) && room.adminIds.some(id => String(id) === String(curUser.id)));

    if (canClearAll) {
      try {
        const res = await fetch(`/api/rooms/${room.id}/messages/clear`, {
          method: 'POST',
          headers: getActorHeaders(),
          body: JSON.stringify({ actorUserId: curUser.id })
        });
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data?.detail && Array.isArray(data.detail.messages)) {
            ignoredPreEntryMessageIdsRef.current.clear();
            setMessages(dedupeRoomMessages(data.detail.messages));
            setLocalClearedTimestamps(prev => {
              const updated = { ...prev, [room.id]: 0 };
              try {
                localStorage.setItem('local_cleared_timestamps', JSON.stringify(updated));
              } catch {}
              return updated;
            });
          }
        } else {
          dispatchAppToast('تعذر مسح الدردشة للجميع، يرجى إعادة المحاولة', 'error');
        }
      } catch (err) {
        console.error("Failed to clear room chat on server:", err);
        dispatchAppToast('تعذر الاتصال بالخادم لمسح الدردشة', 'error');
      }
    } else {
      const maxMsgTs = messages.reduce((maxTs, m) => Math.max(maxTs, Number(m?.timestamp) || 0), 0);
      const cutoff = Math.max(Date.now(), maxMsgTs) + 1;
      setLocalClearedTimestamps(prev => {
        const updated = { ...prev, [room.id]: cutoff };
        try {
          localStorage.setItem('local_cleared_timestamps', JSON.stringify(updated));
        } catch {}
        return updated;
      });
    }
  };

  const handleLogout = () => {
    clearStoredRoomSession();
    if (activeRoomRef.current) {
      handleLeaveSeat();
      const leavingRoomId = activeRoomRef.current.id;
      const leavingUserId = userRef.current?.id || user.id;
      fetch(`/api/rooms/${leavingRoomId}/leave`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: leavingUserId,
          reason: 'logout',
          sessionId: activeRoomSessionIdRef.current
        })
      }).catch(() => {});
    }
    activeRoomSessionIdRef.current = undefined;
    roomSessionRecoveryCheckedUserRef.current = '';
    clearAuthToken();
    try { localStorage.setItem('lion_explicit_logout', 'true'); } catch {}
    fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    setIsLoggedIn(false);
    setUser(INITIAL_USER);
    setFollowedUserIds([]);
    try { localStorage.removeItem('followed_user_ids'); } catch {}
    setShowShareRoomModal(false);
    setActiveRoom(null);
    setCurrentSeat(null);
    saveActiveTabSession(false, null);
    // Keep the owner's cloud backup session linked across app logouts / account switches
    if (!isFirebaseAdminEmail(auth.currentUser?.email)) {
      void signOutFirebaseGoogle();
    }
  };

  const fetchRoomTopic = async (roomName: string) => {
    const cleanName = String(roomName || 'غرفتنا الملكية').trim() || 'غرفتنا الملكية';
    const fallbackTopics = [
      `أهلاً وسهلاً بالجميع في ${cleanName}! شاركونا أجمل مواقفكم اليوم ومواضيع السهرة الراقية.`,
      `نورتوا ${cleanName}! ما هو أجمل خبر سمعتموه هذا الأسبوع؟ المايك مفتوح للجميع.`,
      `حياكم الله في ${cleanName}! فقرة تعارف ومسابقات خفيفة بانتظاركم الآن.`,
      `مساء الورد في ${cleanName}! اكتبوا لنا أو شاركوا على المايك بأقرب أغنية أو بيت شعر لقلوبكم.`
    ];
    const applyTopic = (topicText: string) => {
      setRoomTopic(topicText);
      setMessages(prev => prependUniqueRoomMessage(prev, {
        id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderName: 'المنسق الملكي',
        text: topicText,
        timestamp: Date.now()
      }));
    };

    try {
      let res = await fetch('/api/ai/room-topic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomName: cleanName })
      });

      if (res.status === 502 || res.status === 503 || res.status === 504) {
        await new Promise((resolve) => setTimeout(resolve, 900));
        res = await fetch('/api/ai/room-topic', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomName: cleanName })
        });
      }

      if (!res.ok) {
        console.warn(`Room topic endpoint unavailable (${res.status}), using local welcome topic.`);
        applyTopic(fallbackTopics[Math.floor(Math.random() * fallbackTopics.length)]);
        return;
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        applyTopic(fallbackTopics[Math.floor(Math.random() * fallbackTopics.length)]);
        return;
      }

      const data = await res.json();
      if (data?.topic) {
        applyTopic(data.topic);
      }
    } catch {
      applyTopic(fallbackTopics[Math.floor(Math.random() * fallbackTopics.length)]);
    }
  };

  // Fast equality helpers to avoid heavy JSON.stringify on high-frequency state updates
  const isSameRoomsList = (a: Room[], b: Room[]): boolean => {
    if (a === b) return true;
    if (!a || !b || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      const rA = a[i];
      const rB = b[i];
      if (!rA || !rB) return false;
      if (rA.id !== rB.id || rA.name !== rB.name || rA.image !== rB.image || rA.background !== rB.background || rA.isLocked !== rB.isLocked || rA.maxSeats !== rB.maxSeats) {
        return false;
      }
    }
    return true;
  };

  const isSameUsersList = (a: any[], b: any[]): boolean => {
    if (a === b) return true;
    if (!a || !b || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      const uA = a[i]?.user;
      const uB = b[i]?.user;
      if (!uA || !uB) return false;
      const followingStrA = Array.isArray(uA.followingIds) ? uA.followingIds.join(',') : '';
      const followingStrB = Array.isArray(uB.followingIds) ? uB.followingIds.join(',') : '';
      const followerIdsStrA = Array.isArray(uA.followerIds) ? uA.followerIds.join(',') : '';
      const followerIdsStrB = Array.isArray(uB.followerIds) ? uB.followerIds.join(',') : '';
      if (
        uA.id !== uB.id ||
        uA.level !== uB.level ||
        uA.wealthLevel !== uB.wealthLevel ||
        uA.charismaLevel !== uB.charismaLevel ||
        uA.role !== uB.role ||
        getUnifiedBalance(uA) !== getUnifiedBalance(uB) ||
        uA.followers !== uB.followers ||
        followingStrA !== followingStrB ||
        followerIdsStrA !== followerIdsStrB ||
        uA.name !== uB.name ||
        uA.avatar !== uB.avatar ||
        Boolean(uA.isRechargeAgent) !== Boolean(uB.isRechargeAgent) ||
        Number(uA.rechargeAgencyBalance || 0) !== Number(uB.rechargeAgencyBalance || 0) ||
        (uA.rechargeAgencyNote || '') !== (uB.rechargeAgencyNote || '') ||
        (a[i]?.updatedAt || uA.updatedAt || 0) !== (b[i]?.updatedAt || uB.updatedAt || 0)
      ) {
        return false;
      }
    }
    return true;
  };

  const isSameCounts = (a: Record<string, number>, b: Record<string, number>): boolean => {
    if (a === b) return true;
    if (!a || !b) return false;
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    for (const k of keysA) {
      if (a[k] !== b[k]) return false;
    }
    return true;
  };

  const isSamePrimitiveArray = (a: any[], b: any[]): boolean => {
    if (a === b) return true;
    if (!a || !b || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  };

  const isSameFamiliesList = (a: Family[], b: Family[]): boolean => {
    if (a === b) return true;
    if (!a || !b || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      const fA = a[i];
      const fB = b[i];
      if (!fA || !fB) return false;
      if (
        fA.id !== fB.id ||
        fA.updatedAt !== fB.updatedAt ||
        fA.supportCoins !== fB.supportCoins ||
        fA.weeklySupportCoins !== fB.weeklySupportCoins ||
        fA.name !== fB.name ||
        fA.badge !== fB.badge ||
        fA.image !== fB.image ||
        fA.joinMode !== fB.joinMode ||
        (fA.members?.length || 0) !== (fB.members?.length || 0) ||
        (fA.joinRequests?.length || 0) !== (fB.joinRequests?.length || 0) ||
        (fA.moments?.length || 0) !== (fB.moments?.length || 0) ||
        (fA.supportLogs?.length || 0) !== (fB.supportLogs?.length || 0)
      ) {
        return false;
      }
    }
    return true;
  };

  const isSameRelationshipsList = (a: UserRelationship[], b: UserRelationship[]): boolean => {
    if (a === b) return true;
    if (!a || !b || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      const rA = a[i];
      const rB = b[i];
      if (!rA || !rB) return false;
      if (
        rA.id !== rB.id ||
        rA.type !== rB.type ||
        rA.createdAt !== rB.createdAt ||
        rA.updatedAt !== rB.updatedAt ||
        rA.affinityPoints !== rB.affinityPoints ||
        rA.periodPoints?.dayPoints !== rB.periodPoints?.dayPoints ||
        rA.periodPoints?.weekPoints !== rB.periodPoints?.weekPoints ||
        rA.periodPoints?.monthPoints !== rB.periodPoints?.monthPoints ||
        rA.userA?.userId !== rB.userA?.userId ||
        rA.userA?.avatar !== rB.userA?.avatar ||
        rA.userA?.name !== rB.userA?.name ||
        rA.userA?.level !== rB.userA?.level ||
        rA.userB?.userId !== rB.userB?.userId ||
        rA.userB?.avatar !== rB.userB?.avatar ||
        rA.userB?.name !== rB.userB?.name ||
        rA.userB?.level !== rB.userB?.level
      ) {
        return false;
      }
    }
    return true;
  };

  const isSameRelRequestsList = (a: any[], b: any[]): boolean => {
    if (a === b) return true;
    if (!a || !b || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      const rA = a[i];
      const rB = b[i];
      if (!rA || !rB) return false;
      if (
        rA.id !== rB.id ||
        rA.status !== rB.status ||
        rA.type !== rB.type ||
        rA.updatedAt !== rB.updatedAt ||
        rA.createdAt !== rB.createdAt ||
        rA.fromUserId !== rB.fromUserId ||
        rA.toUserId !== rB.toUserId
      ) {
        return false;
      }
    }
    return true;
  };

  const isSameParticipants = (a: any[], b: any[]): boolean => {
    if (a === b) return true;
    if (!a || !b || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      const pA = a[i];
      const pB = b[i];
      if (!pA || !pB) return false;
      if (pA.id !== pB.id || pA.name !== pB.name || pA.avatar !== pB.avatar || pA.seatNum !== pB.seatNum || pA.level !== pB.level) {
        return false;
      }
    }
    return true;
  };

  const isSameSeatOccupants = (a: Record<number, any>, b: Record<number, any>): boolean => {
    if (a === b) return true;
    const objA = a || {};
    const objB = b || {};
    const keysA = Object.keys(objA);
    const keysB = Object.keys(objB);
    if (keysA.length !== keysB.length) return false;
    for (let i = 0; i < keysA.length; i++) {
      const k = keysA[i] as any;
      const uA = objA[k];
      const uB = objB[k];
      if (uA === uB) continue;
      if (!uA || !uB) return false;
      if (uA.id !== uB.id || uA.name !== uB.name || uA.avatar !== uB.avatar || uA.level !== uB.level || uA.equippedFrameId !== uB.equippedFrameId) {
        return false;
      }
    }
    return true;
  };

  const isDatabaseCleaningRef = useRef(false);
  const hasInitialDbCleanedRef = useRef(false);

  const checkAndCleanDatabase = async (data: any) => {
    if (hasInitialDbCleanedRef.current || isDatabaseCleaningRef.current) return;
    hasInitialDbCleanedRef.current = true;
    isDatabaseCleaningRef.current = true;

    try {
      // 1. Clean Rooms (only truly oversized images > 200KB; preserve HD clarity)
      if (data.rooms && Array.isArray(data.rooms)) {
        let changed = false;
        const cleanRooms = await Promise.all(data.rooms.map(async (room: any) => {
          if (room.image && room.image.startsWith('data:image/') && room.image.length > 200000) {
            console.log(`[Database Migration] Compressing oversized room image of length ${room.image.length}...`);
            const compressed = await compressImage(room.image, 512, 512, 0.82);
            changed = true;
            return { ...room, image: compressed };
          }
          return room;
        }));

        if (changed) {
          console.log(`[Database Migration] Syncing cleaned rooms to server...`);
          await fetch('/api/rooms/sync', {
            method: 'POST',
            headers: getActorHeaders(),
            body: JSON.stringify({ rooms: cleanRooms })
          });
        }
      }

      // 2. Clean Registered Users (only truly oversized avatars > 175KB; preserve 512px HD clarity)
      if (data.registeredUsers && Array.isArray(data.registeredUsers)) {
        let changed = false;
        const cleanUsers = await Promise.all(data.registeredUsers.map(async (entry: any) => {
          if (entry.user && entry.user.avatar && entry.user.avatar.startsWith('data:image/') && entry.user.avatar.length > 175000) {
            console.log(`[Database Migration] Compressing oversized user avatar for ${entry.user.name} of length ${entry.user.avatar.length}...`);
            const compressed = await compressImage(entry.user.avatar, 480, 480, 0.84);
            changed = true;
            return {
              ...entry,
              user: { ...entry.user, avatar: compressed }
            };
          }
          return entry;
        }));

        if (changed) {
          console.log(`[Database Migration] Syncing cleaned registered users to server...`);
          await fetch('/api/registered-users', {
            method: 'POST',
            headers: getActorHeaders(),
            body: JSON.stringify({ registeredUsers: cleanUsers })
          });
        }
      }
    } catch (err) {
      console.error("[Database Migration] Error cleaning up database stores:", err);
    } finally {
      isDatabaseCleaningRef.current = false;
    }
  };

  const isUpdatingFromSync = useRef(false);
  const prevSeatRef = useRef<number | null>(null);
  const manualSyncRef = useRef<(() => Promise<void>) | null>(null);
  const activeSyncPromiseRef = useRef<Promise<void> | null>(null);
  const lastStateHashRef = useRef<string>('');

  // Synchronize state with the server periodically (every 3 seconds)
  useEffect(() => {
    let active = true;
    let syncInFlight = false;
    const syncController = typeof AbortController !== 'undefined' ? new AbortController() : null;

    const syncWithServer = async () => {
      if (!active) return;
      if (syncInFlight) {
        if (activeSyncPromiseRef.current) {
          await activeSyncPromiseRef.current;
        }
        return;
      }
      if (isBrowserOffline() || !isOnlineRef.current) return;
      // Avoid draining battery or thrashing CPU if user switched apps/tabs
      if (typeof document !== 'undefined' && (document.hidden || document.visibilityState === 'hidden')) return;
      // Do not run background state polling while actively playing a game to ensure silky smooth 60fps on all devices
      if (selectedGameRef.current) return;

      syncInFlight = true;
      const runPromise = (async () => {
      try {
        const curUser = userRef.current || user;
        const curActiveRoom = activeRoomRef.current;
        const params = new URLSearchParams();
        if (isLoggedIn && curUser?.id && Number(curUser.id) > 0) {
          params.set('userId', String(curUser.id));
          if (curUser?.name) params.set('userName', curUser.name);
        }
        if (curActiveRoom?.id) params.set('activeRoomId', String(curActiveRoom.id));
        const callerKey = isLoggedIn && curUser?.id ? String(curUser.id) : '';
        if (lastStateHashRef.current && lastStateHashRef.current.startsWith(`${callerKey}:`)) {
          params.set('sinceHash', lastStateHashRef.current.slice(callerKey.length + 1));
        }
        const requestStartedAt = Date.now();
        const res = await fetchWithTimeout(
          `/api/state?${params.toString()}`,
          {
            cache: 'no-store',
            signal: syncController?.signal,
            headers: getAuthHeaders()
          },
          8000
        );
        if (!res.ok || !active) return;
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) return;
        const data = await res.json();
        if (!active || !data) return;
        if (typeof data.stateHash === 'string' && data.stateHash) {
          lastStateHashRef.current = `${callerKey}:${data.stateHash}`;
        }

        // Only read Firestore from browser if the server genuinely booted empty (saves >99% of daily read quota)
        if (data.needsCloudHydrate === true && !cloudHydrationStartedRef.current) {
          cloudHydrationStartedRef.current = true;
          void triggerCloudHydrateFromFirestore();
        } else if (data.needsCloudHydrate === false && !cloudHydratedRef.current) {
          cloudHydratedRef.current = true;
        }

        // Auto clean database once during true idle if there's bloated base64 image data
        if (data.unchanged !== true && !hasInitialDbCleanedRef.current) {
          const ric = (window as any).requestIdleCallback;
          if (typeof ric === 'function') {
            ric(() => {
              if (active) checkAndCleanDatabase(data);
            }, { timeout: 4500 });
          } else {
            window.setTimeout(() => {
              if (active) checkAndCleanDatabase(data);
            }, 3500);
          }
        }

        isUpdatingFromSync.current = true;

        // Sync real-time online room counts
        if (data.roomCounts && typeof data.roomCounts === 'object') {
          setLiveRoomCounts(prev => {
            if (isSameCounts(prev, data.roomCounts)) return prev;
            return data.roomCounts;
          });
        }

        // Sync live participants in current active room as fallback alongside WebSocket
        const liveActiveRoom = activeRoomRef.current;
        if (liveActiveRoom && Array.isArray(data.activeRoomParticipants)) {
          setRoomParticipants(prev => {
            if (isSameParticipants(prev, data.activeRoomParticipants)) return prev;
            return data.activeRoomParticipants;
          });
        }

        // Fast-path: global state unchanged, skip all array comparisons and React state churn
        if (data.unchanged === true) {
          return;
        }

        // 1. Sync rooms list (wait for initial cloud hydration so an empty rebooting server never wipes Firestore rooms)
        if (data.rooms && Array.isArray(data.rooms)) {
          const nowMs = Date.now();
          let mergedRooms: Room[] = data.rooms;
          if (recentlyCreatedRoomsRef.current.size > 0) {
            const incomingIds = new Set(data.rooms.map((r: Room) => String(r.id)));
            recentlyCreatedRoomsRef.current.forEach((entry, idKey) => {
              if (incomingIds.has(idKey) || nowMs - entry.createdAt > 15000) {
                recentlyCreatedRoomsRef.current.delete(idKey);
              } else {
                mergedRooms = [...mergedRooms, entry.room];
              }
            });
          }
          if (cloudHydratedRef.current || mergedRooms.length > 0) {
            startTransition(() => {
              setRooms(prev => {
                if (isSameRoomsList(prev, mergedRooms)) return prev;
                return mergedRooms;
              });
            });
          }
          if (liveActiveRoom) {
            const fresh = mergedRooms.find((r: Room) => String(r.id) === String(liveActiveRoom.id));
            if (fresh) {
              const prevAdminsKey = (Array.isArray(liveActiveRoom.adminIds) ? liveActiveRoom.adminIds : []).map(String).sort().join(',');
              const nextAdminsKey = (Array.isArray(fresh.adminIds) ? fresh.adminIds : []).map(String).sort().join(',');
              if (
                fresh.background !== liveActiveRoom.background ||
                fresh.name !== liveActiveRoom.name ||
                fresh.image !== liveActiveRoom.image ||
                fresh.description !== liveActiveRoom.description ||
                fresh.maxSeats !== liveActiveRoom.maxSeats ||
                prevAdminsKey !== nextAdminsKey
              ) {
                setActiveRoom(prev => prev && String(prev.id) === String(fresh.id) ? { ...prev, ...fresh } : prev);
              }
            }
          }
        }

        // 2. Sync room-specific details if activeRoom is open
        if (liveActiveRoom && data.roomDetails && (data.roomDetails[liveActiveRoom.id] || data.roomDetails[String(liveActiveRoom.id)])) {
          const detail = data.roomDetails[liveActiveRoom.id] || data.roomDetails[String(liveActiveRoom.id)];
          if (detail.background !== undefined && detail.background !== liveActiveRoom.background) {
            setActiveRoom(prev => prev && String(prev.id) === String(liveActiveRoom.id) ? { ...prev, background: detail.background } : prev);
          }
          if (detail.messages && Array.isArray(detail.messages)) {
            syncPostEntryRoomMessages(detail.messages);
          }
          const detailSeq = Number((detail as any).seatSeq ?? 0);
          const appliedFromPoll = applyAuthoritativeSeatState(
            liveActiveRoom.id,
            {
              seq: detailSeq,
              seatOccupants: detail.seatOccupants,
              lockedSeats: detail.lockedSeats,
              seatCharms: detail.seatCharms
            },
            { skipIfInFlight: seatActionInFlightRef.current }
          );
          const skipStaleSeatCharms =
            !appliedFromPoll ||
            pendingServerOpsCountRef.current > 0 ||
            requestStartedAt < lastGiftSentAtRef.current;
          applyRoomDetailExtras(detail, undefined, { skipSeatCharms: skipStaleSeatCharms });
        }

        // 3. Sync custom room buttons list
        if (data.customButtons && Array.isArray(data.customButtons)) {
          if (Date.now() - lastCustomButtonsUpdateTimeRef.current > 12000) {
            const buttons = sanitizeCustomButtonsList(data.customButtons);
            setCustomButtons(prev => {
              if (
                prev.length === buttons.length &&
                prev.every((b, idx) =>
                  b?.id === buttons[idx]?.id &&
                  b?.name === buttons[idx]?.name &&
                  b?.image === buttons[idx]?.image &&
                  b?.actionUrl === buttons[idx]?.actionUrl
                )
              ) {
                return prev;
              }
              try { localStorage.setItem('app_custom_room_buttons', JSON.stringify(buttons)); } catch (_) {}
              return buttons;
            });
          }
        }

        // Sync custom emojis list (compare IDs, SVGs & categories so updates also sync cleanly)
        if (data.customEmojis && Array.isArray(data.customEmojis)) {
          const defaultById = new Map(DEFAULT_UNIFIED_FLUENT_EMOJIS.map((em) => [em.id, em]));
          const filteredServerEmojis = data.customEmojis
            .filter((em: any) => !isLegacyDefaultEmojiId(em?.id, em?.category))
            .map((em: any) => {
              const def = defaultById.get(String(em?.id || ''));
              return def
                ? { ...em, name: def.name, svg: def.svg, staticSvg: def.staticSvg, duration: def.duration, category: def.category }
                : em;
            });
          const existingIds = new Set(filteredServerEmojis.map((em: any) => String(em?.id || '')));
          const nextEmojis = [
            ...DEFAULT_UNIFIED_FLUENT_EMOJIS.filter((em) => !existingIds.has(em.id)),
            ...filteredServerEmojis,
          ];
          setCustomEmojis(prev => {
            if (
              prev.length === nextEmojis.length &&
              prev.every((em, idx) =>
                em?.id === nextEmojis[idx]?.id &&
                em?.name === nextEmojis[idx]?.name &&
                em?.svg === nextEmojis[idx]?.svg &&
                em?.staticSvg === nextEmojis[idx]?.staticSvg &&
                em?.category === nextEmojis[idx]?.category
              )
            ) {
              return prev;
            }
            try { localStorage.setItem('app_custom_emojis', JSON.stringify(nextEmojis)); } catch (_) {}
            return nextEmojis;
          });
        }

        // Sync custom video store entrances (timestamp-guarded so stale /api/state polls never overwrite recent edits)
        if (data.customEntrances && Array.isArray(data.customEntrances)) {
          const msSinceEntranceUpdate = Date.now() - lastCustomEntrancesUpdateTimeRef.current;
          const canApplyServerEntrances =
            (requestStartedAt >= lastCustomEntrancesUpdateTimeRef.current && msSinceEntranceUpdate > 8000) ||
            (customEntrancesRef.current.length === 0 && lastCustomEntrancesUpdateTimeRef.current === 0 && data.customEntrances.length > 0);
          if (canApplyServerEntrances) {
            setCustomEntrances(prev => {
              if (
                prev.length === data.customEntrances.length &&
                prev.every((ce, idx) =>
                  ce?.id === data.customEntrances[idx]?.id &&
                  ce?.name === data.customEntrances[idx]?.name &&
                  ce?.videoUrl === data.customEntrances[idx]?.videoUrl &&
                  ce?.price === data.customEntrances[idx]?.price &&
                  ce?.previewImage === data.customEntrances[idx]?.previewImage &&
                  JSON.stringify(ce?.videoEffect) === JSON.stringify(data.customEntrances[idx]?.videoEffect)
                )
              ) {
                return prev;
              }
              customEntrancesRef.current = data.customEntrances;
              try { localStorage.setItem('app_custom_entrances', JSON.stringify(data.customEntrances)); } catch (_) {}
              return data.customEntrances;
            });
          }
        }

        // 4. Sync global theme
        if (data.theme && typeof data.theme === 'string') {
          setAppTheme(prev => {
            if (prev === data.theme) return prev;
            try { localStorage.setItem('app_theme', data.theme); } catch (_) {}
            return data.theme;
          });
        }

        // 5. Sync banners list
        if (data.banners && Array.isArray(data.banners)) {
          if (Date.now() - lastBannerUpdateTimeRef.current > 12000) {
            if (data.banners.length > 0 || banners.length === 0) {
              setBanners(prev => {
                if (prev.length === data.banners.length && prev[0]?.id === data.banners[0]?.id) return prev;
                try { localStorage.setItem('app_banners', JSON.stringify(data.banners)); } catch (_) {}
                return data.banners;
              });
            }
          }
        }

        // 6. Sync registered users profiles safely (authoritative server roster + ID migration awareness)
        if (data.registeredUsers && Array.isArray(data.registeredUsers)) {
          const migratedMap: Record<string, string> =
            data.migratedUserIds && typeof data.migratedUserIds === 'object' ? data.migratedUserIds : {};
          const resolveMigratedId = (rawId: any): string => {
            let cur = rawId !== undefined && rawId !== null ? String(rawId) : '';
            const seen = new Set<string>();
            while (cur && migratedMap[cur] && !seen.has(cur) && seen.size < 8) {
              seen.add(cur);
              cur = String(migratedMap[cur]);
            }
            return cur;
          };

          startTransition(() => {
            setRegisteredUsers(prev => {
              const activeUserIdStr = userRef.current?.id ? String(userRef.current.id) : '';
              const cleanServerUsers = data.registeredUsers.filter((srvEntry: any) => !isPurgedLegacyAccount(srvEntry));
              const merged = cleanServerUsers.map((srvEntry: any) => {
                if (!srvEntry?.user?.id) return srvEntry;
                const idStr = String(srvEntry.user.id);
                const prevEntry = prev.find((p: any) => !isPurgedLegacyAccount(p) && String(p.user.id) === idStr);
                if (!prevEntry) return srvEntry;
                const prevTs = Number((prevEntry as any).updatedAt || prevEntry.user?.updatedAt || 0);
                const srvTs = Number(srvEntry.updatedAt || srvEntry.user?.updatedAt || 0);
                const activeUserModifiedDuringFetch =
                  idStr === activeUserIdStr &&
                  (lastLocalCoinsUpdateRef.current >= requestStartedAt || pendingServerOpsCountRef.current > 0);
                if (activeUserModifiedDuringFetch || prevTs > srvTs) {
                  return prevEntry;
                }
                return srvEntry;
              });
              // Only keep very recent unsynced local entry for the active user if it was NOT migrated or deleted
              const nowMs = Date.now();
              for (const p of prev) {
                if (isPurgedLegacyAccount(p) || !p?.user?.id) continue;
                const pIdStr = String(p.user.id);
                if (migratedMap[pIdStr]) continue;
                const pTs = Number((p as any).updatedAt || p.user?.updatedAt || 0);
                const isFreshLocalActive = pIdStr === activeUserIdStr && nowMs - pTs < 15000;
                if (!isFreshLocalActive) continue;
                const pEmail = String(p?.email || p?.user?.email || '').trim().toLowerCase();
                const hasIdMatch = merged.some((m: any) => m?.user && String(m.user.id) === pIdStr);
                const hasEmailMatch =
                  pEmail &&
                  (pEmail === 'owner@arabvoice.com' || !pEmail.endsWith('@arabvoice.com')) &&
                  merged.some((m: any) => String(m?.email || m?.user?.email || '').trim().toLowerCase() === pEmail);
                if (!hasIdMatch && !hasEmailMatch) {
                  merged.push(p);
                }
              }
              if (isSameUsersList(prev, merged)) return prev;
              registeredUsersRef.current = merged;
              schedulePersistRegisteredUsers(merged);
              return merged;
            });
          });

          // Keep current user's account ID/profile (if migrated or edited from owner panel) & agency stock in sync
          const curIdStr = userRef.current?.id ? String(userRef.current.id) : '';
          const curEmailLower = String(userRef.current?.email || '').trim().toLowerCase();
          const curFirebaseUid = (userRef.current as any)?.firebaseUid ? String((userRef.current as any).firebaseUid) : '';
          if (curIdStr) {
            const targetCurIdStr = resolveMigratedId(curIdStr);
            let selfEntry = data.registeredUsers.find((e: any) => e?.user && String(e.user.id) === targetCurIdStr);
            if (!selfEntry && targetCurIdStr !== curIdStr) {
              selfEntry = data.registeredUsers.find((e: any) => e?.user && String(e.user.id) === curIdStr);
            }
            if (!selfEntry && curFirebaseUid) {
              selfEntry = data.registeredUsers.find((e: any) => e?.user && String(e.user.firebaseUid || '') === curFirebaseUid);
            }
            if (!selfEntry && (Number(curIdStr) === 52464 || userRef.current?.role === 'owner' || curEmailLower === 'owner@arabvoice.com')) {
              selfEntry = data.registeredUsers.find((e: any) => {
                if (!e?.user) return false;
                const eEmail = String(e.email || e.user.email || '').trim().toLowerCase();
                return eEmail === 'owner@arabvoice.com' || e.user.role === 'owner';
              });
            }
            if (selfEntry?.user) {
              const idMigrated = String(selfEntry.user.id) !== curIdStr;
              const srvIsAgent = Boolean(selfEntry.user.isRechargeAgent);
              const srvAgencyBal = Math.max(0, Math.floor(Number(selfEntry.user.rechargeAgencyBalance) || 0));
              const srvAgencyNote = selfEntry.user.rechargeAgencyNote;
              const srvAgencyLogs = Array.isArray(selfEntry.user.rechargeAgencyLogs) ? selfEntry.user.rechargeAgencyLogs : undefined;
              const activeUserModifiedDuringFetch =
                lastLocalCoinsUpdateRef.current >= requestStartedAt || pendingServerOpsCountRef.current > 0;
              const cur = userRef.current;
              const profileChanged =
                !activeUserModifiedDuringFetch &&
                cur &&
                (cur.name !== selfEntry.user.name ||
                  cur.avatar !== selfEntry.user.avatar ||
                  cur.level !== selfEntry.user.level ||
                  cur.wealthLevel !== selfEntry.user.wealthLevel ||
                  cur.charismaLevel !== selfEntry.user.charismaLevel ||
                  cur.role !== selfEntry.user.role ||
                  Boolean(cur.isRechargeAgent) !== srvIsAgent ||
                  Math.max(0, Math.floor(Number(cur.rechargeAgencyBalance) || 0)) !== srvAgencyBal ||
                  (cur.rechargeAgencyNote || '') !== (srvAgencyNote || ''));

              if (cur && (idMigrated || profileChanged)) {
                setUser((prev) => {
                  const nextUser: User = idMigrated
                    ? {
                        ...prev,
                        ...selfEntry.user,
                        ...(activeUserModifiedDuringFetch
                          ? {
                              coins: prev.coins,
                              gifts: prev.gifts,
                              fishingCoins: prev.fishingCoins,
                              fruitCoins: prev.fruitCoins,
                            }
                          : {}),
                      }
                    : {
                        ...prev,
                        ...selfEntry.user,
                        isRechargeAgent: srvIsAgent,
                        rechargeAgencyBalance: srvAgencyBal,
                        ...(srvAgencyNote !== undefined ? { rechargeAgencyNote: srvAgencyNote } : {}),
                        ...(srvAgencyLogs ? { rechargeAgencyLogs: srvAgencyLogs } : {}),
                      };
                  userRef.current = nextUser;
                  saveActiveTabSession(true, nextUser);
                  roomAudioSfuRef.current?.setSelfUserId(nextUser.id);
                  return nextUser;
                });
                if (idMigrated && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                  wsRef.current.send(
                    JSON.stringify({
                      type: 'register-user',
                      userId: selfEntry.user.id,
                      userName: selfEntry.user.name,
                      userAvatar: selfEntry.user.avatar,
                      userLevel: selfEntry.user.level,
                      userCountry: selfEntry.user.country,
                      equippedFrameId: selfEntry.user.equippedFrameId ?? null,
                      equippedEntranceId: selfEntry.user.equippedEntranceId ?? null,
                      authToken: getAuthToken() || undefined,
                    })
                  );
                }
              }
            }
          }
        }

        // 7. Sync banned users
        if (data.bannedUsers && Array.isArray(data.bannedUsers)) {
          setBannedUsers(prev => {
            if (isSamePrimitiveArray(prev, data.bannedUsers)) return prev;
            try { localStorage.setItem('banned_users', JSON.stringify(data.bannedUsers)); } catch (_) {}
            return data.bannedUsers;
          });
        }

        // 8. Sync banned devices
        if (data.bannedDevices && Array.isArray(data.bannedDevices)) {
          setBannedDevices(prev => {
            if (isSamePrimitiveArray(prev, data.bannedDevices)) return prev;
            try { localStorage.setItem('banned_devices', JSON.stringify(data.bannedDevices)); } catch (_) {}
            return data.bannedDevices;
          });
        }

        // 9. Sync locked room IDs
        if (data.lockedRoomIds && Array.isArray(data.lockedRoomIds)) {
          setLockedRoomIds(prev => {
            if (isSamePrimitiveArray(prev, data.lockedRoomIds)) return prev;
            try { localStorage.setItem('locked_room_ids', JSON.stringify(data.lockedRoomIds)); } catch (_) {}
            return data.lockedRoomIds;
          });
        }

        // 10. Sync real created families
        if (data.families && Array.isArray(data.families)) {
          setFamilies(prev => (isSameFamiliesList(prev, data.families) ? prev : data.families));
        }

        // 11. Sync relationships and pending requests
        if (data.relationships && Array.isArray(data.relationships)) {
          setRelationships(prev => (isSameRelationshipsList(prev, data.relationships) ? prev : data.relationships));
        }
        if (data.relationshipRequests && Array.isArray(data.relationshipRequests)) {
          setRelationshipRequests(prev => (isSameRelRequestsList(prev, data.relationshipRequests) ? prev : data.relationshipRequests));
        }

      } catch (err) {
        if (!active || syncController?.signal.aborted || isBrowserOffline() || isAbortLikeError(err)) {
          return;
        }
        console.warn("Server sync warning:", err);
      } finally {
        isUpdatingFromSync.current = false;
        syncInFlight = false;
        activeSyncPromiseRef.current = null;
      }
      })();
      activeSyncPromiseRef.current = runPromise;
      await runPromise;
    };

    manualSyncRef.current = syncWithServer;
    syncWithServer();

    let lastIntervalPollAt = 0;
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const wsIsOpen = wsRef.current?.readyState === WebSocket.OPEN;
      const minGap = isLowPerformanceMode || wsIsOpen ? 12000 : 4500;
      const now = Date.now();
      if (now - lastIntervalPollAt < minGap - 150) return;
      lastIntervalPollAt = now;
      syncWithServer();
    }, 4500);
    const onVisibleOrFocus = () => {
      if (document.visibilityState === 'visible') {
        syncWithServer();
      }
    };
    document.addEventListener('visibilitychange', onVisibleOrFocus);
    window.addEventListener('focus', onVisibleOrFocus);
    window.addEventListener('online', onVisibleOrFocus);
    window.addEventListener('lion-reconnected', onVisibleOrFocus);

    return () => {
      active = false;
      if (manualSyncRef.current === syncWithServer) {
        manualSyncRef.current = null;
      }
      syncController?.abort();
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibleOrFocus);
      window.removeEventListener('focus', onVisibleOrFocus);
      window.removeEventListener('online', onVisibleOrFocus);
      window.removeEventListener('lion-reconnected', onVisibleOrFocus);
    };
  }, [activeRoom, user.id, isLoggedIn, isLowPerformanceMode]);

  // On-demand Firestore cloud hydration (runs ONLY if server signals empty cold boot — zero wasted reads on normal traffic)
  const cloudHydrationStartedRef = useRef(false);
  const triggerCloudHydrateFromFirestore = async () => {
    try {
      const snap = await loadCloudSnapshotOnce();
      if (!snap) return;

      if (snap.theme) {
        setAppTheme((prev) => {
          if (prev === snap.theme) return prev;
          try { localStorage.setItem('app_theme', snap.theme!); } catch (_) {}
          return snap.theme!;
        });
      }

      if (snap.banners.length > 0) {
        setBanners((prev) => {
          if (prev.length === snap.banners.length && prev.every((b, i) => b.id === snap.banners[i]?.id && b.image === snap.banners[i]?.image)) {
            return prev;
          }
          try { localStorage.setItem('app_banners', JSON.stringify(snap.banners)); } catch (_) {}
          return snap.banners;
        });
      }

      if (snap.customButtons.length > 0) {
        const cloudBtns = sanitizeCustomButtonsList(snap.customButtons);
        setCustomButtons((prev) => {
          const existingIds = new Set(prev.map((b) => String(b?.id || '')));
          const merged = [...cloudBtns.filter((b) => !existingIds.has(String(b?.id || ''))), ...prev];
          if (merged.length === prev.length) return prev;
          try { localStorage.setItem('app_custom_room_buttons', JSON.stringify(merged)); } catch (_) {}
          return merged;
        });
      }

      if (snap.customEmojis.length > 0) {
        setCustomEmojis((prev) => {
          const existingIds = new Set(prev.map((e) => String(e?.id || '')));
          const toAdd = snap.customEmojis.filter((e) => !isLegacyDefaultEmojiId(e?.id, e?.category) && !existingIds.has(String(e?.id || '')));
          if (toAdd.length === 0) return prev;
          const merged = [...toAdd, ...prev];
          try { localStorage.setItem('app_custom_emojis', JSON.stringify(merged)); } catch (_) {}
          return merged;
        });
      }

      if (snap.customEntrances.length > 0) {
        setCustomEntrances((prev) => {
          const existingIds = new Set(prev.map((e) => String(e?.id || '')));
          const toAdd = snap.customEntrances.filter((e) => !existingIds.has(String(e?.id || '')));
          if (toAdd.length === 0) return prev;
          const merged = [...toAdd, ...prev];
          customEntrancesRef.current = merged;
          try { localStorage.setItem('app_custom_entrances', JSON.stringify(merged)); } catch (_) {}
          return merged;
        });
      }

      if (snap.rooms.length > 0) {
        setRooms((prev) => {
          const byId = new Map(prev.map((r) => [String(r.id), r]));
          let changed = false;
          for (const cr of snap.rooms) {
            if (!byId.has(String(cr.id))) {
              byId.set(String(cr.id), cr);
              changed = true;
            }
          }
          if (!changed) return prev;
          const merged = Array.from(byId.values());
          try { localStorage.setItem('app_rooms', JSON.stringify(merged)); } catch (_) {}
          return merged;
        });
      }

      if (snap.moments.length > 0) {
        setMoments((prev) => {
          const byId = new Map(prev.map((m) => [String(m.id), m]));
          let changed = false;
          for (const cm of snap.moments) {
            if (!byId.has(String(cm.id))) {
              byId.set(String(cm.id), cm);
              changed = true;
            }
          }
          if (!changed) return prev;
          return Array.from(byId.values()).sort((a, b) => Number(b.createdAt) - Number(a.createdAt));
        });
      }

      if (
        snap.theme ||
        snap.banners.length > 0 ||
        snap.customButtons.length > 0 ||
        snap.customEmojis.length > 0 ||
        snap.customEntrances.length > 0 ||
        snap.rooms.length > 0 ||
        snap.moments.length > 0
      ) {
        await fetch('/api/cloud-hydrate', {
          method: 'POST',
          headers: getActorHeaders(),
          body: JSON.stringify(snap),
        }).catch(() => {});
      }
    } finally {
      cloudHydratedRef.current = true;
    }
  };

  // Lightweight room presence heartbeat (keeps room membership & live counts synced EVEN while a game is open)
  useEffect(() => {
    if (!activeRoom?.id || !isLoggedIn || !user?.id || Number(user.id) <= 0) return;
    let active = true;

    const sendRoomHeartbeat = async () => {
      if (isBrowserOffline() || !isOnlineRef.current) return;
      const curRoom = activeRoomRef.current;
      const curUser = userRef.current || user;
      if (!curRoom?.id || !curUser?.id || Number(curUser.id) <= 0) return;
      try {
        const res = await fetchWithTimeout(`/api/rooms/${curRoom.id}/heartbeat`, {
          method: 'POST',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ user: curUser, isMinimized: isRoomMinimizedRef.current })
        }, 4000);
        if (!res.ok || !active) return;
        const data = await res.json();
        if (!active || !data) return;
        saveStoredRoomSession(curUser.id, curRoom, {
          sessionId: activeRoomSessionIdRef.current,
          isMinimized: isRoomMinimizedRef.current,
        });
        if (data.roomCounts && typeof data.roomCounts === 'object') {
          setLiveRoomCounts(prev => (isSameCounts(prev, data.roomCounts) ? prev : data.roomCounts));
        }
        if (
          activeRoomRef.current &&
          String(activeRoomRef.current.id) === String(curRoom.id) &&
          Array.isArray(data.participants)
        ) {
          setRoomParticipants(prev => (isSameParticipants(prev, data.participants) ? prev : data.participants));
        }
        if (
          activeRoomRef.current &&
          String(activeRoomRef.current.id) === String(curRoom.id) &&
          data.detail
        ) {
          applyRoomDetailExtras(data.detail, data.serverNow);
        }
      } catch (_) {}
    };

    const initialHbTimer = setTimeout(sendRoomHeartbeat, 1200);
    const hbInterval = setInterval(sendRoomHeartbeat, 5000);
    const onResume = () => {
      if (document.visibilityState === 'visible') {
        sendRoomHeartbeat();
      }
    };
    document.addEventListener('visibilitychange', onResume);
    window.addEventListener('focus', onResume);

    return () => {
      active = false;
      clearTimeout(initialHbTimer);
      clearInterval(hbInterval);
      document.removeEventListener('visibilitychange', onResume);
      window.removeEventListener('focus', onResume);
    };
  }, [activeRoom?.id, isLoggedIn, user?.id]);

  // Keep persisted minimized flag in sync so restoring a minimized room preserves user view
  useEffect(() => {
    if (!activeRoom?.id || !user?.id) return;
    saveStoredRoomSession(user.id, activeRoom, {
      sessionId: activeRoomSessionIdRef.current,
      isMinimized: isRoomMinimized,
    });
  }, [activeRoom?.id, isRoomMinimized, user?.id]);

  // Automatic authoritative room session recovery after app reopen / OS kill / background reload / reboot
  useEffect(() => {
    if (!isLoggedIn || !user?.id || Number(user.id) <= 0) return;
    const uidStr = String(user.id);
    if (activeRoom || roomSessionRecoveryCheckedUserRef.current === uidStr) return;

    let cancelled = false;
    let authRetryCount = 0;
    let retryTimer: number | null = null;
    const scheduleAuthRetry = () => {
      if (cancelled || activeRoomRef.current || authRetryCount >= 6) return;
      authRetryCount += 1;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      retryTimer = window.setTimeout(() => {
        retryTimer = null;
        void attemptRecoverRoomSession();
      }, 1200);
    };

    const attemptRecoverRoomSession = async () => {
      if (cancelled || activeRoomRef.current || roomSessionRecoveryInFlightRef.current) return;
      if (explicitlyLeftRoomIdRef.current !== null) return;
      if (isBrowserOffline()) return;

      const token = getAuthToken();
      if (!token) {
        // Wait until auth token finishes hydrating before marking checked
        scheduleAuthRetry();
        return;
      }

      roomSessionRecoveryInFlightRef.current = true;
      const localSaved = loadStoredRoomSession(uidStr);
      try {
        const res = await fetchWithTimeout(`/api/rooms/session/current?userId=${encodeURIComponent(uidStr)}`, {
          method: 'GET',
          cache: 'no-store',
          headers: getAuthHeaders(),
        }, 8000);

        if (cancelled || activeRoomRef.current) return;
        if (res.status === 401 || res.status === 403) {
          // Do not wipe local session on transient auth race; retry briefly while token refreshes
          scheduleAuthRetry();
          return;
        }
        if (!res.ok) return;

        const data = await res.json().catch(() => null);
        if (!data || cancelled) return;

        roomSessionRecoveryCheckedUserRef.current = uidStr;

        if (data.roomCounts && typeof data.roomCounts === 'object') {
          setLiveRoomCounts(prev => (isSameCounts(prev, data.roomCounts) ? prev : data.roomCounts));
        }

        // Ensure owner's own room is immediately present in local rooms list so Home never asks to create a new room
        if (data.ownedRoom && data.ownedRoom.id) {
          setRooms(prev => {
            const exists = prev.some(r => String(r.id) === String(data.ownedRoom.id));
            return exists
              ? prev.map(r => (String(r.id) === String(data.ownedRoom.id) ? { ...r, ...data.ownedRoom } : r))
              : [data.ownedRoom, ...prev];
          });
        }

        if (data.canRecover && data.room && !activeRoomRef.current) {
          const recoveredRoom = data.room as Room;
          const recoveredSessionId = data.session?.sessionId ? String(data.session.sessionId) : localSaved?.sessionId;
          const recoveredMinimized =
            typeof data.session?.isMinimized === 'boolean'
              ? data.session.isMinimized
              : Boolean(localSaved?.isMinimized);

          setRooms(prev => {
            const exists = prev.some(r => String(r.id) === String(recoveredRoom.id));
            return exists
              ? prev.map(r => (String(r.id) === String(recoveredRoom.id) ? { ...r, ...recoveredRoom } : r))
              : [recoveredRoom, ...prev];
          });

          await handleEnterRoom(recoveredRoom, undefined, {
            isReconnect: true,
            sessionId: recoveredSessionId,
            isMinimized: recoveredMinimized,
            silent: true,
          });
          if (!cancelled) {
            dispatchAppToast(`تمت استعادة غرفتك السابقة (${recoveredRoom.name})`, 'success');
          }
          return;
        }

        // Server authoritatively says no recoverable session exists
        if (localSaved) {
          clearStoredRoomSession();
          activeRoomSessionIdRef.current = undefined;
          if (data.reason === 'room_deleted') {
            dispatchAppToast('الغرفة السابقة لم تعد موجودة أو تم حذفها', 'info');
          }
        }
      } catch {
        // Transient network failure: keep local session intact and retry when back online
      } finally {
        roomSessionRecoveryInFlightRef.current = false;
      }
    };

    const startTimer = window.setTimeout(() => {
      void attemptRecoverRoomSession();
    }, 350);

    const onRetryRecover = () => {
      if (document.visibilityState === 'visible' && !activeRoomRef.current) {
        void attemptRecoverRoomSession();
      }
    };
    window.addEventListener('online', onRetryRecover);
    window.addEventListener('lion-reconnected', onRetryRecover);
    document.addEventListener('visibilitychange', onRetryRecover);

    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      window.removeEventListener('online', onRetryRecover);
      window.removeEventListener('lion-reconnected', onRetryRecover);
      document.removeEventListener('visibilitychange', onRetryRecover);
    };
  }, [isLoggedIn, user?.id, activeRoom]);

  // Fast lightweight Ludo sync fallback while match drawer is open so opponent dice rolls always arrive smoothly
  useEffect(() => {
    if (!activeRoom?.id || !isLudoModalOpen || activeGroupGame?.kind !== 'ludo' || activeGroupGame?.status !== 'playing') {
      return;
    }
    let cancelled = false;
    const roomId = activeRoom.id;
    let lastLudoPollAt = 0;
    const syncLudoState = async () => {
      if (cancelled || isBrowserOffline() || !isOnlineRef.current) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const wsIsOpen = wsRef.current?.readyState === WebSocket.OPEN;
      const minGap = wsIsOpen ? 3200 : 1600;
      const now = Date.now();
      if (now - lastLudoPollAt < minGap - 120) return;
      lastLudoPollAt = now;
      try {
        const res = await fetchWithTimeout(`/api/rooms/${roomId}/group-game`, {
          method: 'GET',
          cache: 'no-store',
        }, 2500);
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (cancelled || !data || !('game' in data)) return;
        const nextG = data.game || null;
        setActiveGroupGame((prev) => {
          if (!nextG) return null;
          if (prev && prev.id === nextG.id && prev.status === nextG.status) {
            const prevSeq = prev.lastEvent?.seq || 0;
            const nextSeq = nextG.lastEvent?.seq || 0;
            if (nextSeq < prevSeq) return prev;
            if (nextSeq === prevSeq && (nextG.updatedAt || 0) <= (prev.updatedAt || 0)) return prev;
          }
          return nextG;
        });
      } catch (_) {}
    };
    const timer = setInterval(syncLudoState, 1600);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [activeRoom?.id, isLudoModalOpen, activeGroupGame?.kind, activeGroupGame?.status]);

  // Keep screen awake (Wake Lock / Android FLAG_KEEP_SCREEN_ON) & run Android foreground service inside room
  useRoomKeepAwake(Boolean(activeRoom), activeRoom?.name, activeRoom?.id, user?.id);

  useEffect(() => {
    if (activeRoom) {
      fetchRoomTopic(activeRoom.name);
    } else {
      setRoomTopic('');
    }
  }, [activeRoom?.id]);

  const sendSeatActionViaWsOrHttp = async (payload: {
    roomId: number | string;
    action: 'occupy' | 'leave';
    seatNum: number | null;
    user?: any | null;
    vacateUserId?: string | number | null;
    actorUserId?: string | number | null;
  }): Promise<{ ok: boolean; seq?: number; seatOccupants?: Record<number, any>; lockedSeats?: number[]; seatCharms?: Record<number, number>; detail?: any; error?: string }> => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      const requestId = `seat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const wsResult = await new Promise<any | null>((resolve) => {
        const timeout = setTimeout(() => {
          pendingSeatWsCallbacksRef.current.delete(requestId);
          resolve(null);
        }, 1600);
        pendingSeatWsCallbacksRef.current.set(requestId, (ack) => {
          clearTimeout(timeout);
          resolve(ack);
        });
        try {
          ws.send(JSON.stringify({
            type: 'seat-action',
            requestId,
            roomId: payload.roomId,
            action: payload.action,
            seatNum: payload.seatNum,
            user: payload.user ?? null,
            vacateUserId: payload.vacateUserId ?? null,
            actorUserId: payload.actorUserId ?? null
          }));
        } catch {
          clearTimeout(timeout);
          pendingSeatWsCallbacksRef.current.delete(requestId);
          resolve(null);
        }
      });
      if (wsResult) {
        return wsResult;
      }
    }

    const res = await fetch(`/api/rooms/${payload.roomId}/seats/occupy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        seatNum: payload.seatNum,
        user: payload.user ?? null,
        vacateUserId: payload.vacateUserId ?? null,
        actorUserId: payload.actorUserId ?? null
      })
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data) {
      return {
        ok: true,
        seq: Number(data.seq ?? data.detail?.seatSeq ?? 0),
        seatOccupants: data.detail?.seatOccupants,
        lockedSeats: data.detail?.lockedSeats,
        seatCharms: data.detail?.seatCharms,
        detail: data.detail
      };
    }
    return {
      ok: false,
      error: data?.error,
      seatOccupants: data?.detail?.seatOccupants,
      lockedSeats: data?.detail?.lockedSeats,
      seatCharms: data?.detail?.seatCharms,
      detail: data?.detail
    };
  };

  const applyAuthoritativeSeatState = (
    roomId: string | number,
    payload: {
      seq?: number;
      seatOccupants?: Record<number, any>;
      lockedSeats?: number[];
      seatCharms?: Record<number, number>;
    },
    options?: { force?: boolean; skipIfInFlight?: boolean }
  ): boolean => {
    const rIdStr = String(roomId);
    if (lastAppliedSeatRoomIdRef.current !== rIdStr) {
      lastAppliedSeatRoomIdRef.current = rIdStr;
      lastAppliedSeatSeqRef.current = 0;
    }
    const incomingSeq = Number(payload.seq ?? 0);
    if (!options?.force) {
      if (options?.skipIfInFlight && seatActionInFlightRef.current) {
        return false;
      }
      if (incomingSeq > 0 && incomingSeq < lastAppliedSeatSeqRef.current) {
        return false;
      }
    }
    if (incomingSeq > lastAppliedSeatSeqRef.current) {
      lastAppliedSeatSeqRef.current = incomingSeq;
    }
    if (Array.isArray(payload.lockedSeats)) {
      setLockedSeats(prev => (isSamePrimitiveArray(prev, payload.lockedSeats!) ? prev : payload.lockedSeats!));
    }
    if (payload.seatOccupants) {
      setMockSeatUsers(prev => (isSameSeatOccupants(prev, payload.seatOccupants!) ? prev : payload.seatOccupants!));
      const curUserId = String(userRef.current?.id || user.id);
      let foundOurSeat: number | null = null;
      for (const k of Object.keys(payload.seatOccupants)) {
        const sNum = Number(k);
        const occ = payload.seatOccupants[sNum];
        if (occ && String(occ.id) === curUserId) {
          foundOurSeat = sNum;
          break;
        }
      }
      if (currentSeatRef.current !== foundOurSeat) {
        currentSeatRef.current = foundOurSeat;
        setCurrentSeat(foundOurSeat);
      }
    }
    if (payload.seatCharms && typeof payload.seatCharms === 'object') {
      setSeatCharms(prev => {
        const prevKeys = Object.keys(prev);
        const nextKeys = Object.keys(payload.seatCharms!);
        if (prevKeys.length === nextKeys.length && nextKeys.every(k => Number(prev[Number(k)] || 0) === Number(payload.seatCharms![Number(k)] || 0))) {
          return prev;
        }
        return payload.seatCharms!;
      });
    }
    return true;
  };

  const handleTakeSeat = async (seatNum: number) => {
    roomAudioSfuRef.current?.resumePlayback().catch(() => {});
    cloudflareAudioRef.current?.resumePlayback();
    const room = activeRoomRef.current || activeRoom;
    if (!room) return;
    const curUser = userRef.current || user;
    const isMod =
      String(room.ownerId) === String(curUser.id) ||
      Number(curUser.id) === 52464 ||
      (Array.isArray(room.adminIds) && room.adminIds.some(id => String(id) === String(curUser.id)));
    if (lockedSeats.includes(seatNum) && !isMod) {
      return;
    }

    const mySeq = ++seatActionSeqRef.current;
    seatActionInFlightRef.current = true;
    lastSeatChangeTimeRef.current = Date.now();
    currentSeatRef.current = seatNum;
    setCurrentSeat(seatNum);
    
    // Instant optimistic UI update so avatar appears immediately and stale seat charms never leak
    const prevSeatSnapshot = mockSeatUsersRef.current || {};
    setSeatCharms(prev => {
      const copy = { ...prev };
      Object.keys(prevSeatSnapshot).forEach(k => {
        const oldNum = Number(k);
        if (oldNum !== seatNum && prevSeatSnapshot[oldNum] && String(prevSeatSnapshot[oldNum].id) === String(curUser.id)) {
          delete copy[oldNum];
        }
      });
      if (!prevSeatSnapshot[seatNum] || String(prevSeatSnapshot[seatNum].id) !== String(curUser.id)) {
        delete copy[seatNum];
      }
      return copy;
    });
    setMockSeatUsers(prev => {
      const copy = { ...prev };
      Object.keys(copy).forEach(k => {
        if (String(copy[Number(k)]?.id) === String(curUser.id)) {
          delete copy[Number(k)];
        }
      });
      copy[seatNum] = curUser;
      return copy;
    });

    try {
      const result = await sendSeatActionViaWsOrHttp({
        roomId: room.id,
        action: 'occupy',
        seatNum,
        user: curUser,
        actorUserId: curUser.id
      });
      if (mySeq !== seatActionSeqRef.current) return;
      if (result.ok) {
        applyAuthoritativeSeatState(room.id, {
          seq: result.seq,
          seatOccupants: result.seatOccupants,
          lockedSeats: result.lockedSeats,
          seatCharms: result.seatCharms
        });
        if (result.detail) {
          applyRoomDetailExtras(result.detail);
        }
      } else {
        if (result.seatOccupants) {
          applyAuthoritativeSeatState(
            room.id,
            {
              seq: result.seq,
              seatOccupants: result.seatOccupants,
              lockedSeats: result.lockedSeats,
              seatCharms: result.seatCharms
            },
            { force: true }
          );
        } else {
          currentSeatRef.current = null;
          setCurrentSeat(null);
        }
      }
    } catch (err) {
      console.error("Failed to occupy seat on server:", err);
    } finally {
      if (mySeq === seatActionSeqRef.current) {
        seatActionInFlightRef.current = false;
      }
    }
  };

  const handleLeaveSeat = async (seatNumToLeave?: number | null) => {
    const room = activeRoomRef.current || activeRoom;
    const curUser = userRef.current || user;
    if (!room) return;

    let targetSeat = seatNumToLeave !== undefined ? seatNumToLeave : currentSeatRef.current;
    if (targetSeat === null || targetSeat === undefined) {
      const occEntry = Object.entries(mockSeatUsersRef.current || {}).find(
        ([, occ]) => occ && String(occ.id) === String(curUser.id)
      );
      if (occEntry) targetSeat = Number(occEntry[0]);
    }

    const mySeq = ++seatActionSeqRef.current;
    seatActionInFlightRef.current = true;
    lastSeatChangeTimeRef.current = Date.now();
    currentSeatRef.current = null;
    setCurrentSeat(null);
    setShowSelfSeatActionsNum(null);
    isMicOnRef.current = false;
    setIsMicOn(false);
    isSpeakingRef.current = false;
    setIsSpeaking(false);

    const prevSeatSnapshot = mockSeatUsersRef.current || {};
    setSeatCharms(prev => {
      const copy = { ...prev };
      if (targetSeat !== null && targetSeat !== undefined) {
        delete copy[targetSeat];
      }
      Object.keys(prevSeatSnapshot).forEach(k => {
        const num = Number(k);
        if (prevSeatSnapshot[num] && String(prevSeatSnapshot[num].id) === String(curUser.id)) {
          delete copy[num];
        }
      });
      return copy;
    });

    setMockSeatUsers(prev => {
      const copy = { ...prev };
      if (targetSeat !== null && targetSeat !== undefined) {
        delete copy[targetSeat];
      }
      Object.keys(copy).forEach(k => {
        if (copy[Number(k)] && String(copy[Number(k)].id) === String(curUser.id)) {
          delete copy[Number(k)];
        }
      });
      return copy;
    });

    try {
      const result = await sendSeatActionViaWsOrHttp({
        roomId: room.id,
        action: 'leave',
        seatNum: targetSeat ?? null,
        user: null,
        vacateUserId: curUser.id
      });
      if (mySeq !== seatActionSeqRef.current) return;
      if (result.ok) {
        applyAuthoritativeSeatState(room.id, {
          seq: result.seq,
          seatOccupants: result.seatOccupants,
          lockedSeats: result.lockedSeats,
          seatCharms: result.seatCharms
        });
        if (result.detail) {
          applyRoomDetailExtras(result.detail);
        }
      }
    } catch (err) {
      console.error("Failed to free seat on server:", err);
    } finally {
      if (mySeq === seatActionSeqRef.current) {
        seatActionInFlightRef.current = false;
      }
    }
  };

  const handleExitRoom = () => {
    const room = activeRoomRef.current || activeRoom;
    const curUser = userRef.current || user;

    seatActionSeqRef.current += 1;
    seatActionInFlightRef.current = false;
    lastSeatChangeTimeRef.current = Date.now();
    lastAppliedSeatSeqRef.current = 0;
    lastAppliedSeatRoomIdRef.current = '';
    currentSeatRef.current = null;
    setCurrentSeat(null);
    setMockSeatUsers({});
    setRemoteSpeakingUsers({});
    setSeatCharms({});
    setRoomHeat(0);
    setMutedUserIds([]);
    setMicRequests([]);
    setPkBattle(null);
    setRoomTotalSupportCoins(0);
    setRoomMusicState(null);
    setRoomMusicPlaylist([]);
    clearActiveRelayAndLocalUrls();
    relayTrackSourceMapRef.current.clear();
    stopNativeAndroidMusic();
    setMusicAutoplayBlocked(false);
    if (roomMusicAudioRef.current) {
      roomMusicAudioRef.current.pause();
      roomMusicAudioRef.current.removeAttribute('src');
      roomMusicAudioRef.current.load();
      loadedRoomMusicUrlRef.current = '';
    }
    setShowRoomToolsModal(false);
    setShowRoomPrivateChatModal(false);
    setShowFloatingMusicDisc(false);
    setShowRoomMusicModal(false);
    setShowMusicSheet(false);
    setRoomMusicElapsedSec(0);
    setRoomMusicDurationSec(0);
    userDismissedMusicDiscRef.current = false;
    setShowRoomTrophyModal(false);
    setShowRoomRocketModal(false);
    setRoomRocketState(null);
    setActiveRocketExplosion(null);
    setRoomLuckyBags([]);
    setRoomLuckyBagHistory([]);
    setShowLuckyBagSendModal(false);
    setActiveLuckyBagModalId(null);
    setActiveLuckyBagModalShowDetails(false);
    setShowMicRequestsModal(false);
    setShowGroupGamesModal(false);
    setShowLudoSetupModal(false);
    setIsEditingLudoLobby(false);
    setIsLudoModalOpen(false);
    setLudoLoadingSplash(false);
    setActiveGroupGame(null);
    setShowSelfSeatActionsNum(null);
    setShowOwnerSeatActionsNum(null);
    setShowRoomPowerMenu(false);
    isRoomMinimizedRef.current = false;
    setIsRoomMinimized(false);
    setSelectedGame(null);
    isMicOnRef.current = false;
    setIsMicOn(false);
    isSpeakingRef.current = false;
    setIsSpeaking(false);
    stopListening();

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "leave" }));
    }

    if (room?.id && curUser?.id) {
      explicitlyLeftRoomIdRef.current = room.id;
      const leavingSessionId = activeRoomSessionIdRef.current;
      clearStoredRoomSession();
      activeRoomSessionIdRef.current = undefined;
      const leftRoomKey = String(room.id);
      setLiveRoomCounts(prev => {
        const curCount = prev[leftRoomKey] ?? 0;
        if (curCount <= 1) {
          const next = { ...prev };
          delete next[leftRoomKey];
          return next;
        }
        return { ...prev, [leftRoomKey]: curCount - 1 };
      });
      fetch(`/api/rooms/${room.id}/leave`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: curUser.id, reason: 'explicit', sessionId: leavingSessionId }),
        keepalive: true
      })
        .then(res => (res.ok ? res.json() : null))
        .then(data => {
          if (data?.roomCounts && typeof data.roomCounts === 'object') {
            setLiveRoomCounts(prev => (isSameCounts(prev, data.roomCounts) ? prev : data.roomCounts));
          }
        })
        .catch(() => {});
    } else {
      clearStoredRoomSession();
      activeRoomSessionIdRef.current = undefined;
    }

    clearRoomEffects();
    activeRoomRef.current = null;
    setActiveRoom(null);
  };

  const handleToggleLockSeat = (seatNum: number) => {
    if (!activeRoom) return;
    const isMod =
      String(activeRoom.ownerId) === String(user.id) ||
      Number(user.id) === 52464 ||
      (Array.isArray(activeRoom.adminIds) && activeRoom.adminIds.some(id => String(id) === String(user.id)));
    const isLockedState = !lockedSeats.includes(seatNum);
    const updated = lockedSeats.includes(seatNum)
      ? lockedSeats.filter(num => num !== seatNum)
      : [...lockedSeats, seatNum];
    setLockedSeats(updated);
    localStorage.setItem(`locked_seats_${activeRoom.id}`, JSON.stringify(updated));
    
    // Sync to backend server
    fetch(`/api/rooms/${activeRoom.id}/seats/lock`, {
      method: 'POST',
      headers: getActorHeaders(),
      body: JSON.stringify({ seatNum, isLocked: isLockedState, actorUserId: user.id })
    })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (data?.detail) {
          if (data.detail.seatOccupants) setMockSeatUsers(data.detail.seatOccupants);
          applyRoomDetailExtras(data.detail);
        }
      })
      .catch(err => console.error("Failed to sync seat lock to server:", err));

    // If seat is locked, remove occupant & clear seat charm cleanly
    if (updated.includes(seatNum)) {
      if (currentSeat === seatNum && !isMod) {
        lastSeatChangeTimeRef.current = Date.now();
        setCurrentSeat(null);
      }
      if (mockSeatUsers[seatNum]) {
        setMockSeatUsers(prev => {
          const copy = { ...prev };
          delete copy[seatNum];
          return copy;
        });
      }
      setSeatCharms(prev => {
        if (!prev[seatNum]) return prev;
        const copy = { ...prev };
        delete copy[seatNum];
        return copy;
      });
    }
  };

  const canManageActiveRoom = useMemo(() => {
    if (!activeRoom || !user?.id) return false;
    return (
      String(activeRoom.ownerId) === String(user.id) ||
      Number(user.id) === 52464 ||
      user.role === 'owner' ||
      hasStaffPermission(user, 'canKickMuteRoom') ||
      hasStaffPermission(user, 'canManageRooms') ||
      (Array.isArray(activeRoom.adminIds) && activeRoom.adminIds.some(id => String(id) === String(user.id)))
    );
  }, [activeRoom, user]);

  const isActiveRoomOwner = useMemo(() => {
    if (!activeRoom || !user?.id) return false;
    return String(activeRoom.ownerId) === String(user.id) || Number(user.id) === 52464 || user.role === 'owner';
  }, [activeRoom, user]);

  const isSeatedInActiveRoom = useMemo(() => {
    if (!activeRoom || !user?.id) return false;
    if (currentSeat !== null) return true;
    return Object.values(mockSeatUsers || {}).some(
      (occ: any) => occ && String(occ.id) === String(user.id)
    );
  }, [activeRoom, user?.id, currentSeat, mockSeatUsers]);

  const allEmptySeatsLocked = useMemo(() => {
    const maxS = activeRoom?.maxSeats || 10;
    let hasEmpty = false;
    for (let s = 1; s <= maxS; s++) {
      if (!mockSeatUsers[s] && currentSeat !== s) {
        hasEmpty = true;
        if (!lockedSeats.includes(s)) return false;
      }
    }
    return hasEmpty && lockedSeats.length > 0;
  }, [activeRoom?.maxSeats, mockSeatUsers, currentSeat, lockedSeats]);

  const handleTriggerRoomActivity = async (type: 'dice' | 'wheel' | 'topic') => {
    const room = activeRoomRef.current || activeRoom;
    const curUser = userRef.current || user;
    if (!room) return;
    try {
      const res = await fetch(`/api/rooms/${room.id}/activity`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, user: curUser })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.message) {
          setMessages(prev => prependUniqueRoomMessage(prev, data.message));
        }
        if (data.detail) applyRoomDetailExtras(data.detail);
      }
    } catch (err) {
      console.error('Failed to trigger room activity:', err);
    }
  };

  const handleStartPkBattle = async (durationSec: number) => {
    const room = activeRoomRef.current || activeRoom;
    const curUser = userRef.current || user;
    if (!room) return;
    try {
      const res = await fetch(`/api/rooms/${room.id}/pk`, {
        method: 'POST',
        headers: getActorHeaders(),
        body: JSON.stringify({ action: 'start', actorUserId: curUser.id, actorName: curUser.name, durationSec })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        return;
      }
      if (data?.detail) {
        if (Array.isArray(data.detail.messages)) {
          syncPostEntryRoomMessages(data.detail.messages);
        }
        applyRoomDetailExtras(data.detail);
      }
    } catch {
    }
  };

  const handleStopPkBattle = async () => {
    const room = activeRoomRef.current || activeRoom;
    const curUser = userRef.current || user;
    if (!room) return;
    try {
      const res = await fetch(`/api/rooms/${room.id}/pk`, {
        method: 'POST',
        headers: getActorHeaders(),
        body: JSON.stringify({ action: 'stop', actorUserId: curUser.id, actorName: curUser.name })
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.detail) {
        if (Array.isArray(data.detail.messages)) {
          syncPostEntryRoomMessages(data.detail.messages);
        }
        applyRoomDetailExtras(data.detail);
      }
    } catch (err) {
      console.error('Failed to stop PK battle:', err);
    }
  };

  const handleToggleLockAllSeats = async () => {
    const room = activeRoomRef.current || activeRoom;
    const curUser = userRef.current || user;
    if (!room) return;
    const nextLockAll = !allEmptySeatsLocked;
    try {
      const res = await fetch(`/api/rooms/${room.id}/seats/lock-all`, {
        method: 'POST',
        headers: getActorHeaders(),
        body: JSON.stringify({ actorUserId: curUser.id, lockAll: nextLockAll })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        return;
      }
      if (Array.isArray(data?.detail?.messages)) {
        syncPostEntryRoomMessages(data.detail.messages);
      }
      if (Array.isArray(data?.detail?.lockedSeats)) {
        setLockedSeats(data.detail.lockedSeats);
      }
    } catch {
    }
  };

  const handleResetRoomCharms = async () => {
    const room = activeRoomRef.current || activeRoom;
    const curUser = userRef.current || user;
    if (!room) return;
    try {
      const res = await fetch(`/api/rooms/${room.id}/charm/reset`, {
        method: 'POST',
        headers: getActorHeaders(),
        body: JSON.stringify({ actorUserId: curUser.id })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        dispatchAppToast(data?.error || 'تعذر تصفير الدعم حالياً', 'error');
        return;
      }
      if (data?.detail) {
        if (Array.isArray(data.detail.messages)) {
          syncPostEntryRoomMessages(data.detail.messages);
        }
        applyRoomDetailExtras(data.detail);
      }
    } catch {
      dispatchAppToast('تعذر الاتصال بالخادم لتصفير الدعم', 'error');
    }
  };

  const handleMicRequestAction = async (
    action: 'request' | 'cancel' | 'accept' | 'reject',
    targetUserObj?: any,
    seatNum?: number
  ) => {
    const room = activeRoomRef.current || activeRoom;
    const curUser = userRef.current || user;
    if (!room) return;
    try {
      const res = await fetch(`/api/rooms/${room.id}/mic-requests`, {
        method: 'POST',
        headers: getActorHeaders(),
        body: JSON.stringify({
          action,
          user: targetUserObj || curUser,
          actorUserId: curUser.id,
          ...(seatNum ? { seatNum } : {})
        })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        return;
      }
      if (data?.detail) {
        applyRoomDetailExtras(data.detail);
        if (data.detail.seatOccupants) {
          setMockSeatUsers(data.detail.seatOccupants);
        }
        if (Array.isArray(data.detail.lockedSeats)) {
          setLockedSeats(data.detail.lockedSeats);
        }
      }
    } catch {
    }
  };

  const toggleDisableEntranceEffects = () => {
    setDisableEntranceEffects((prev) => {
      const next = !prev;
      disableEntranceEffectsRef.current = next;
      try {
        localStorage.setItem('disable_entrance_effects', next ? 'true' : 'false');
      } catch {}
      if (next) {
        roomEntranceQueueRef.current = [];
        if (roomEntranceTimerRef.current) {
          clearTimeout(roomEntranceTimerRef.current);
          roomEntranceTimerRef.current = null;
        }
        activeRoomEntranceRef.current = null;
        setActiveRoomEntrance(null);
      }
      return next;
    });
  };

  const toggleDisableGiftEffects = () => {
    setDisableGiftEffects((prev) => {
      const next = !prev;
      disableGiftEffectsRef.current = next;
      try {
        localStorage.setItem('disable_gift_effects', next ? 'true' : 'false');
      } catch {}
      if (next) {
        giftShowcaseQueueRef.current = [];
        if (giftShowcaseTimerRef.current) {
          clearTimeout(giftShowcaseTimerRef.current);
          giftShowcaseTimerRef.current = null;
        }
        giftShowcaseLaunchTimersRef.current.forEach((t) => clearTimeout(t));
        giftShowcaseLaunchTimersRef.current = [];
        activeGiftShowcaseRef.current = null;
        setActiveGiftShowcase(null);
        clearRoomGiftHud({ keepCombo: true });
      }
      return next;
    });
  };

  const canUserControlRoomMusicNow = () => {
    const room = activeRoomRef.current || activeRoom;
    const curUser = userRef.current || user;
    if (!room) return false;
    return (
      String(room.ownerId) === String(curUser?.id) ||
      Number(curUser?.id) === 52464 ||
      curUser?.role === 'owner' ||
      currentSeatRef.current !== null ||
      hasStaffPermission(curUser, 'canKickMuteRoom') ||
      hasStaffPermission(curUser, 'canManageRooms') ||
      (Array.isArray(room.adminIds) && room.adminIds.some(id => String(id) === String(curUser?.id)))
    );
  };

  const streamRelayTrackInternal = async (
    trk: DiscoveredDeviceTrack,
    trackId: string,
    roomIdStr: string
  ) => {
    const curUser = userRef.current || user;
    if (!trk || !trackId || !roomIdStr) return;

    const inFlight = activeRelayTaskRef.current;
    if (inFlight && inFlight.roomId === roomIdStr && inFlight.trackId === trackId) {
      // Exact same track is already uploading/starting — never launch duplicate competing uploads
      return;
    }
    if (inFlight) {
      try {
        inFlight.abortController.abort();
      } catch {}
    }

    const gen = ++relayTaskGenRef.current;
    const abortController = new AbortController();
    activeRelayTaskRef.current = { roomId: roomIdStr, trackId, abortController, gen };
    setLoadingMusicTrackId(trackId);
    setIsMusicUploading(true);

    try {
      if (trk.size && trk.size > 34 * 1024 * 1024) {
        dispatchAppToast('حجم الملف الصوتي يتجاوز الحد المسموح (34MB)', 'error');
        return;
      }

      // Prepare instant local ObjectURL immediately if Blob is already in memory (0ms local playback)
      let quickDurationSec = trk.durationSec;
      if (trk.file instanceof Blob) {
        if (!localRelayBlobUrlMapRef.current.has(trackId)) {
          try {
            localRelayBlobUrlMapRef.current.set(trackId, URL.createObjectURL(trk.file));
          } catch {}
        }
        if (!quickDurationSec) {
          quickDurationSec = await Promise.race([
            readAudioDurationQuick(trk.file),
            new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 180)),
          ]);
          if (quickDurationSec) {
            trk.durationSec = quickDurationSec;
          }
        }
      }

      if (abortController.signal.aborted || gen !== relayTaskGenRef.current) return;

      const ext = (trk.name.split('.').pop() || 'mp3').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp3';
      const cleanTitle = (trk.title || trk.name).replace(/\.[a-z0-9]{2,5}$/i, '').trim() || 'مقطع موسيقي';
      const rawMime = String(trk.type || '').trim().toLowerCase();
      const mime = /^(audio|video)\/[a-z0-9.+-]+$/.test(rawMime) ? rawMime : 'application/octet-stream';
      let streamToken = '';
      let streamStartedInUi = false;

      const result = await streamDeviceTrackChunks(
        trk,
        async (chunk) => {
          if (abortController.signal.aborted || gen !== relayTaskGenRef.current) {
            throw new DOMException('Aborted', 'AbortError');
          }

          if (chunk.offset === 0) {
            const res = await fetch(`/api/rooms/${roomIdStr}/music/relay/start`, {
              method: 'POST',
              signal: abortController.signal,
              headers: getAuthHeaders({
                'Content-Type': mime,
                'x-actor-name': encodeURIComponent(curUser.name || 'المتحدث'),
                'x-track-title': encodeURIComponent(cleanTitle),
                'x-track-id': encodeURIComponent(trackId),
                'x-file-ext': ext,
                'x-total-size': String(chunk.totalSize),
                'x-is-final': chunk.isFinal ? '1' : '0',
                ...(quickDurationSec ? { 'x-duration-sec': String(quickDurationSec) } : {}),
              }),
              body: chunk.bytes as unknown as BodyInit,
            });
            const data = await res.json().catch(() => null);
            if (!res.ok) {
              throw new Error(data?.error || 'RELAY_START_FAILED');
            }
            if (gen !== relayTaskGenRef.current) return;
            streamToken = String(data?.streamToken || '');
            if (typeof data?.serverNow === 'number') {
              serverClockOffsetRef.current = data.serverNow - Date.now();
            }
            if (data?.musicState !== undefined) {
              setRoomMusicState(data.musicState);
            }
            if (Array.isArray(data?.musicPlaylist)) {
              setRoomMusicPlaylist(data.musicPlaylist);
            }
            if (data?.detail) {
              applyRoomDetailExtras(data.detail, data.serverNow);
            }
            streamStartedInUi = true;
            setLoadingMusicTrackId((prev) => (prev === trackId ? null : prev));
          } else {
            if (!streamToken) return;
            const res = await fetch(`/api/rooms/${roomIdStr}/music/relay/chunk`, {
              method: 'POST',
              signal: abortController.signal,
              headers: getAuthHeaders({
                'Content-Type': 'application/octet-stream',
                'x-stream-token': streamToken,
                'x-chunk-offset': String(chunk.offset),
                'x-is-final': chunk.isFinal ? '1' : '0',
              }),
              body: chunk.bytes as unknown as BodyInit,
            });
            if (!res.ok) {
              const data = await res.json().catch(() => null);
              if (res.status === 409) {
                throw new DOMException('Aborted', 'AbortError');
              }
              throw new Error(data?.error || 'RELAY_CHUNK_FAILED');
            }
          }
        },
        abortController.signal
      );

      if (result.assembledBlob && !localRelayBlobUrlMapRef.current.has(trackId)) {
        try {
          localRelayBlobUrlMapRef.current.set(trackId, URL.createObjectURL(result.assembledBlob));
        } catch {}
      }

      if (!streamStartedInUi && gen === relayTaskGenRef.current) {
        setLoadingMusicTrackId((prev) => (prev === trackId ? null : prev));
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || abortController.signal.aborted || gen !== relayTaskGenRef.current) {
        return;
      }
      const rawErrMsg = String(err?.message || '').trim();
      const isFetchNetworkErr =
        /failed to fetch|networkerror|load failed|iso-8859-1|non iso-8859-1/i.test(rawErrMsg);
      const msg = err?.message === 'UNREADABLE_TRACK'
        ? 'تعذر قراءة الملف الصوتي من الجهاز'
        : isFetchNetworkErr
          ? 'تعذر الاتصال بخادم البث الصوتي، تأكد من الاتصال وأعد المحاولة'
          : (rawErrMsg && !rawErrMsg.startsWith('RELAY_') ? rawErrMsg : 'تعذر بث المقطع الموسيقي في الغرفة');
      dispatchAppToast(msg, 'error');
    } finally {
      if (activeRelayTaskRef.current?.gen === gen) {
        activeRelayTaskRef.current = null;
      }
      if (gen === relayTaskGenRef.current) {
        setLoadingMusicTrackId((prev) => (prev === trackId ? null : prev));
        setIsMusicUploading(false);
      }
    }
  };

  const handleUploadRoomMusic = async (
    file: File,
    opts?: { queueOnly?: boolean; trackId?: string; title?: string }
  ) => {
    const room = activeRoomRef.current || activeRoom;
    const curUser = userRef.current || user;
    if (!room || !file) return;
    if (!canUserControlRoomMusicNow()) {
      setMessages(prev => {
        const noticeText = 'تشغيل الموسيقى متاح لصاحب الغرفة والمشرفين والمتحدثين على المايك.';
        if (prev[0]?.text === noticeText && Date.now() - (prev[0]?.timestamp || 0) < 4000) return prev;
        return [{ id: `local-music-perm-${Date.now()}`, senderName: 'إدارة الغرفة 🛡️', text: noticeText, timestamp: Date.now() }, ...prev].slice(0, 50);
      });
      return;
    }
    if (file.size > 34 * 1024 * 1024) {
      dispatchAppToast('حجم الملف الصوتي يتجاوز الحد المسموح (34MB)', 'error');
      return;
    }
    const cleanTitle = (opts?.title || file.name).replace(/\.[a-z0-9]{2,5}$/i, '').trim() || 'مقطع موسيقي';
    const trackId = opts?.trackId || `relay-${curUser.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const syntheticTrk: DiscoveredDeviceTrack = {
      id: trackId,
      name: file.name,
      title: cleanTitle,
      size: file.size,
      type: file.type || 'audio/mpeg',
      folder: 'ملفات الجهاز',
      addedAt: Date.now(),
      file,
    };
    relayTrackSourceMapRef.current.set(trackId, syntheticTrk);
    await streamRelayTrackInternal(syntheticTrk, trackId, String(room.id));
  };

  const makeAsciiRelayTrackId = (userId: number | string, rawId: string, size: number) => {
    let h1 = 2166136261;
    let h2 = 0x811c9dc5;
    for (let i = 0; i < rawId.length; i++) {
      const c = rawId.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 16777619);
      h2 = Math.imul(h2 ^ (c + i), 2246822519);
    }
    const hex = `${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}`;
    return `relay-${userId}-${hex}-${Math.max(0, Math.trunc(size || 0)).toString(36)}`;
  };

  const relayLocalTrackById = async (trackId: string, roomIdOverride?: string | number) => {
    const room = activeRoomRef.current || activeRoom;
    const curUser = userRef.current || user;
    if (!room || (roomIdOverride && String(room.id) !== String(roomIdOverride))) return;
    let localTrk = relayTrackSourceMapRef.current.get(trackId);
    if (!localTrk) {
      const cached = await loadCachedDeviceTracks();
      const matched = cached.find(
        (t) =>
          makeAsciiRelayTrackId(curUser.id, t.id, t.size || 0) === trackId ||
          `relay-${curUser.id}-${t.id}` === trackId ||
          t.id === trackId
      );
      if (matched) {
        relayTrackSourceMapRef.current.set(trackId, matched);
        localTrk = matched;
      }
    }
    if (!localTrk) return;
    await streamRelayTrackInternal(localTrk, trackId, String(room.id));
  };

  const handleRegisterRelayTracks = async (tracks: DiscoveredDeviceTrack[]) => {
    const room = activeRoomRef.current || activeRoom;
    const curUser = userRef.current || user;
    if (!room || !tracks || tracks.length === 0) return;
    if (!canUserControlRoomMusicNow()) {
      setMessages(prev => {
        const noticeText = 'تشغيل الموسيقى متاح لصاحب الغرفة والمشرفين والمتحدثين على المايك.';
        if (prev[0]?.text === noticeText && Date.now() - (prev[0]?.timestamp || 0) < 4000) return prev;
        return [{ id: `local-music-perm-${Date.now()}`, senderName: 'إدارة الغرفة 🛡️', text: noticeText, timestamp: Date.now() }, ...prev].slice(0, 50);
      });
      return;
    }

    const relayItems = tracks.slice(0, 30).map((trk) => {
      const trackId = makeAsciiRelayTrackId(curUser.id, trk.id, trk.size || 0);
      relayTrackSourceMapRef.current.set(trackId, trk);
      return {
        trackId,
        title: trk.title,
        size: trk.size,
        durationSec: trk.durationSec,
        mimeType: trk.type || 'audio/mpeg',
      };
    });

    try {
      const res = await fetch(`/api/rooms/${room.id}/music/relay-queue`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          actorUserId: curUser.id,
          actorName: curUser.name || 'المتحدث',
          tracks: relayItems,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (data?.error) dispatchAppToast(data.error, 'error');
        return;
      }
      if (typeof data?.serverNow === 'number') {
        serverClockOffsetRef.current = data.serverNow - Date.now();
      }
      if (Array.isArray(data?.musicPlaylist)) {
        setRoomMusicPlaylist(data.musicPlaylist);
      }

      // Immediately begin progressive streaming for the 1st track if nothing is currently active
      if (!roomMusicState?.isPlaying && !activeRelayTaskRef.current && relayItems.length > 0) {
        const firstTrackId = relayItems[0].trackId;
        setLoadingMusicTrackId(firstTrackId);
        void relayLocalTrackById(firstTrackId, room.id).catch(() => {});
      }
    } catch {
      dispatchAppToast('تعذر إضافة الأغاني إلى القائمة', 'error');
    }
  };

  const handleControlRoomMusic = async (
    action: 'play' | 'pause' | 'seek' | 'select' | 'volume' | 'stop' | 'remove' | 'next' | 'prev',
    opts?: { trackId?: string; positionSec?: number; volume?: number }
  ) => {
    const room = activeRoomRef.current || activeRoom;
    const curUser = userRef.current || user;
    if (!room) return;
    if (!canUserControlRoomMusicNow()) {
      setMessages(prev => {
        const noticeText = 'تشغيل الموسيقى والتحكم بها متاح لصاحب الغرفة والمشرفين والمتحدثين على المايك.';
        if (prev[0]?.text === noticeText && Date.now() - (prev[0]?.timestamp || 0) < 4000) return prev;
        return [{ id: `local-music-perm-${Date.now()}`, senderName: 'إدارة الغرفة 🛡️', text: noticeText, timestamp: Date.now() }, ...prev].slice(0, 50);
      });
      return;
    }

    stopNativeAndroidMusic();

    if (action === 'stop') {
      clearActiveRelayAndLocalUrls(false);
    }

    // If user picked a track that belongs to this device, start progressive stream immediately (with single-flight dedup)
    if (action === 'select' && opts?.trackId && relayTrackSourceMapRef.current.has(opts.trackId)) {
      if (activeRelayTaskRef.current?.trackId === opts.trackId && activeRelayTaskRef.current?.roomId === String(room.id)) {
        return;
      }
      if (roomMusicState?.trackId !== opts.trackId || !roomMusicState?.url) {
        await relayLocalTrackById(opts.trackId, room.id);
        return;
      }
    }

    const seq = ++musicControlSeqRef.current;
    if (action === 'volume' && typeof opts?.volume === 'number') {
      const clamped = Math.max(0, Math.min(1, opts.volume));
      lastVolumeUpdateAtRef.current = Date.now();
      setRoomMusicState((prev) => (prev ? { ...prev, volume: clamped } : prev));
      if (roomMusicAudioRef.current) {
        roomMusicAudioRef.current.volume = isMuted || localMusicMuted ? 0 : clamped;
      }
    }
    try {
      const res = await fetch(`/api/rooms/${room.id}/music`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          action,
          actorUserId: curUser.id,
          actorName: curUser.name,
          ...opts
        })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (data?.error) dispatchAppToast(data.error, 'error');
        return;
      }
      if (typeof data?.serverNow === 'number') {
        serverClockOffsetRef.current = data.serverNow - Date.now();
      }
      if (seq !== musicControlSeqRef.current) {
        return;
      }
      if (data?.status === 'relay_needed' && data?.track?.trackId) {
        if (relayTrackSourceMapRef.current.has(data.track.trackId)) {
          await relayLocalTrackById(data.track.trackId, room.id);
        } else {
          dispatchAppToast('جاري طلب المقطع من جهاز المُشغّل...', 'info');
        }
        return;
      }
      if (data?.musicState !== undefined) {
        setRoomMusicState(data.musicState);
      }
      if (Array.isArray(data?.musicPlaylist)) {
        setRoomMusicPlaylist(data.musicPlaylist);
      }
    } catch {
    }
  };

  useEffect(() => {
    const audio = roomMusicAudioRef.current;
    if (!audio) return;
    audio.loop = roomMusicPlaylist.length <= 1;
  }, [roomMusicPlaylist.length]);

  useEffect(() => {
    const audio = roomMusicAudioRef.current;
    if (!audio) return;

    if (!activeRoom || !roomMusicState || !roomMusicState.url) {
      if (musicRetryTimerRef.current) {
        clearTimeout(musicRetryTimerRef.current);
        musicRetryTimerRef.current = null;
      }
      musicRetryCountRef.current = 0;
      lastSyncedMusicSeekKeyRef.current = '';
      audio.pause();
      if (loadedRoomMusicUrlRef.current) {
        audio.removeAttribute('src');
        audio.load();
        loadedRoomMusicUrlRef.current = '';
      }
      setRoomMusicElapsedSec(0);
      setRoomMusicDurationSec(0);
      setMusicAutoplayBlocked(false);
      return;
    }

    // Sender plays straight from zero-latency local Blob URL when available; listeners stream progressively from server
    const localBlobUrl = roomMusicState.trackId
      ? localRelayBlobUrlMapRef.current.get(roomMusicState.trackId)
      : undefined;
    const serverUrl = resolveServerMediaUrl(roomMusicState.url);
    const resolvedUrl = localBlobUrl || serverUrl;

    const seekKey = `${roomMusicState.trackId || resolvedUrl}:${roomMusicState.isPlaying}:${roomMusicState.startedAt || 0}:${roomMusicState.pausedAtSec || 0}`;

    const syncTimestampAndPlay = (forceSeekCheck = false) => {
      const serverNowApprox = Date.now() + serverClockOffsetRef.current;
      let targetSec = roomMusicState.isPlaying
        ? Math.max(
            0,
            (Number(roomMusicState.pausedAtSec) || 0) +
              (serverNowApprox - Number(roomMusicState.startedAt || serverNowApprox)) / 1000
          )
        : Math.max(0, Number(roomMusicState.pausedAtSec) || 0);

      if (Number.isFinite(audio.duration) && audio.duration > 1) {
        targetSec = targetSec % audio.duration;
      }

      const curTime = audio.currentTime || 0;
      const canSeekSafely =
        audio.readyState >= 1 &&
        audio.seekable &&
        audio.seekable.length > 0 &&
        targetSec <= audio.seekable.end(audio.seekable.length - 1);

      const seekChanged = lastSyncedMusicSeekKeyRef.current !== seekKey;
      if (
        canSeekSafely &&
        (forceSeekCheck || seekChanged) &&
        Math.abs(curTime - targetSec) > (forceSeekCheck ? 2.5 : 1.5) &&
        !(curTime < 1.2 && targetSec < 2.2)
      ) {
        try {
          audio.currentTime = targetSec;
          lastSyncedMusicSeekKeyRef.current = seekKey;
        } catch {}
      } else if (seekChanged && audio.readyState >= 1) {
        lastSyncedMusicSeekKeyRef.current = seekKey;
      }

      const effectiveVol =
        isMuted || localMusicMuted
          ? 0
          : Math.max(0, Math.min(1, typeof roomMusicState.volume === 'number' ? roomMusicState.volume : 0.5));
      audio.muted = isMuted || localMusicMuted;
      audio.volume = effectiveVol;

      if (roomMusicState.isPlaying) {
        if (audio.paused) {
          audio
            .play()
            .then(() => {
              musicRetryCountRef.current = 0;
              setMusicAutoplayBlocked(false);
            })
            .catch((err: any) => {
              if (err?.name === 'AbortError') return;
              setMusicAutoplayBlocked(true);
            });
        }
      } else {
        if (!audio.paused) {
          audio.pause();
        }
        setMusicAutoplayBlocked(false);
      }
    };

    const isNewSource = loadedRoomMusicUrlRef.current !== resolvedUrl;
    if (isNewSource) {
      if (musicRetryTimerRef.current) {
        clearTimeout(musicRetryTimerRef.current);
        musicRetryTimerRef.current = null;
      }
      musicRetryCountRef.current = 0;
      lastSyncedMusicSeekKeyRef.current = '';
      loadedRoomMusicUrlRef.current = resolvedUrl;
      audio.src = resolvedUrl;
      audio.load();
      const onReady = () => {
        audio.removeEventListener('loadedmetadata', onReady);
        audio.removeEventListener('canplay', onReady);
        syncTimestampAndPlay(true);
      };
      audio.addEventListener('loadedmetadata', onReady);
      audio.addEventListener('canplay', onReady);
      syncTimestampAndPlay(true);
      return () => {
        audio.removeEventListener('loadedmetadata', onReady);
        audio.removeEventListener('canplay', onReady);
      };
    }

    syncTimestampAndPlay(false);
  }, [
    activeRoom?.id,
    roomMusicState?.trackId,
    roomMusicState?.url,
    roomMusicState?.isPlaying,
    roomMusicState?.startedAt,
    roomMusicState?.pausedAtSec,
    roomMusicState?.updatedAt,
  ]);

  useEffect(() => {
    const audio = roomMusicAudioRef.current;
    if (!audio || !roomMusicState) return;
    const effectiveVol =
      isMuted || localMusicMuted
        ? 0
        : Math.max(0, Math.min(1, typeof roomMusicState.volume === 'number' ? roomMusicState.volume : 0.5));
    audio.muted = isMuted || localMusicMuted;
    audio.volume = effectiveVol;
  }, [roomMusicState?.volume, isMuted, localMusicMuted]);

  useEffect(() => {
    if (!musicAutoplayBlocked || !activeRoom || !roomMusicState?.isPlaying) return;
    const handleUnlock = () => {
      const audio = roomMusicAudioRef.current;
      if (!audio) return;
      audio
        .play()
        .then(() => setMusicAutoplayBlocked(false))
        .catch(() => {});
    };
    window.addEventListener('pointerdown', handleUnlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
    };
  }, [musicAutoplayBlocked, activeRoom?.id, roomMusicState?.isPlaying, roomMusicState?.url]);

  const handleToggleForceMicMute = async (targetUserId: number | string, nextMuted: boolean) => {
    const room = activeRoomRef.current || activeRoom;
    const curUser = userRef.current || user;
    if (!room) return;
    try {
      const res = await fetch(`/api/rooms/${room.id}/mic-mute`, {
        method: 'POST',
        headers: getActorHeaders(),
        body: JSON.stringify({ actorUserId: curUser.id, targetUserId, muted: nextMuted })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (data?.error) dispatchAppToast(data.error, 'error');
        return;
      }
      if (data?.detail) applyRoomDetailExtras(data.detail);
    } catch {
    }
  };

  const handleKickFromRoom = async (targetUserId: number | string, targetName: string, durationMinutes = 10) => {
    const room = activeRoomRef.current || activeRoom;
    const curUser = userRef.current || user;
    if (!room) return;
    try {
      const res = await fetch(`/api/rooms/${room.id}/kick`, {
        method: 'POST',
        headers: getActorHeaders(),
        body: JSON.stringify({ actorUserId: curUser.id, targetUserId, targetName, durationMinutes })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (data?.error) dispatchAppToast(data.error, 'error');
        return;
      }
      if (data?.detail) {
        applyRoomDetailExtras(data.detail);
        if (data.detail.seatOccupants) {
          setMockSeatUsers(data.detail.seatOccupants);
        }
      }
    } catch {
    }
  };

  const handleVacateSeatByManager = (seatNum: number, occupantId: number | string | undefined, occupantName: string) => {
    const room = activeRoomRef.current || activeRoom;
    const curUser = userRef.current || user;
    lastSeatChangeTimeRef.current = Date.now();
    seatActionSeqRef.current += 1;

    if (currentSeatRef.current === seatNum || (occupantId !== undefined && String(occupantId) === String(curUser.id))) {
      currentSeatRef.current = null;
      setCurrentSeat(null);
      isMicOnRef.current = false;
      setIsMicOn(false);
      isSpeakingRef.current = false;
      setIsSpeaking(false);
    }

    setMockSeatUsers(prev => {
      const copy = { ...prev };
      delete copy[seatNum];
      return copy;
    });
    setSeatCharms(prev => {
      if (!prev[seatNum]) return prev;
      const copy = { ...prev };
      delete copy[seatNum];
      return copy;
    });

    if (room) {
      fetch(`/api/rooms/${room.id}/seats/occupy`, {
        method: 'POST',
        headers: getActorHeaders(),
        body: JSON.stringify({
          seatNum,
          user: null,
          actorUserId: curUser.id,
          ...(occupantId !== undefined ? { vacateUserId: occupantId } : {})
        })
      })
        .then(res => (res.ok ? res.json() : null))
        .then(data => {
          if (data?.detail) {
            if (data.detail.seatOccupants) setMockSeatUsers(data.detail.seatOccupants);
            applyRoomDetailExtras(data.detail);
          }
        })
        .catch(err => console.error("Failed to kick occupant on server:", err));
    }

    const systemMsg: Message = {
      id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderName: 'إدارة الغرفة 🏆',
      text: `قامت إدارة الغرفة بإخلاء المقعد #{${seatNum}} وإنزال [${occupantName}] 💫`,
      timestamp: Date.now()
    };
    setMessages(prev => prependUniqueRoomMessage(prev, systemMsg));
  };

  // Audio analysis state
  const [isSpeaking, setIsSpeaking] = useState(false);
  const isSpeakingRef = useRef(isSpeaking);
  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);
  const [remoteSpeakingUsers, setRemoteSpeakingUsers] = useState<Record<string, { isMicOn: boolean; isSpeaking: boolean }>>({});
  
  const streamRef = useRef<MediaStream | null>(null);

  // Refs for Room Audio (Cloudflare Realtime SFU WebRTC primary when configured, WebSocket SFU fallback)
  const wsRef = useRef<WebSocket | null>(null);
  const roomAudioSfuRef = useRef<RoomAudioSfuClient | null>(null);
  const cloudflareAudioRef = useRef<CloudflareRoomAudioClient | null>(null);
  const audioTransportRef = useRef<'websocket' | 'cloudflare'>('websocket');
  const sfuTransitionSeqRef = useRef<number>(0);
  const sfuModeVersionRef = useRef<{ roomId: string; version: number }>({ roomId: '', version: 0 });
  const fallbackHandoffTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFallbackHandoffActiveRef = useRef<boolean>(false);
  const opusWebCodecsSupportedRef = useRef<boolean | null>(null);
  const lastSeatChangeTimeRef = useRef<number>(0);
  const lastGiftSentAtRef = useRef<number>(0);
  const seatActionSeqRef = useRef<number>(0);
  const seatActionInFlightRef = useRef<boolean>(false);
  const lastAppliedSeatSeqRef = useRef<number>(0);
  const lastAppliedSeatRoomIdRef = useRef<string>('');
  const pendingSeatWsCallbacksRef = useRef<Map<string, (ack: any) => void>>(new Map());
  const isStartingListening = useRef<boolean>(false);
  const micAcquireSeqRef = useRef<number>(0);
  const micBlockedUntilUserTapRef = useRef<boolean>(false);
  const lastMicErrorToastAtRef = useRef<number>(0);

  const handleLocalSpeakingUpdate = (speaking: boolean) => {
    const next = Boolean(
      speaking &&
      isMicOnRef.current &&
      currentSeatRef.current !== null &&
      activeRoomRef.current
    );
    isSpeakingRef.current = next;
    setIsSpeaking(prev => (prev !== next ? next : prev));
  };

  const clearFallbackHandoffTimer = () => {
    if (fallbackHandoffTimerRef.current) {
      clearTimeout(fallbackHandoffTimerRef.current);
      fallbackHandoffTimerRef.current = null;
    }
    isFallbackHandoffActiveRef.current = false;
  };

  const activateWebSocketAudioFallback = async (opts?: { gracefulHandoff?: boolean }) => {
    audioTransportRef.current = 'websocket';
    roomAudioSfuRef.current?.resumePlayback().catch(() => {});
    roomAudioSfuRef.current?.setCommunicationBoost(isNativeAndroidWebView());

    const activeStream = streamRef.current;
    const micTrack = activeStream ? activeStream.getAudioTracks()[0] || null : null;
    if (activeRoomRef.current && micTrack && micTrack.enabled && micTrack.readyState === 'live' && isMicOnRef.current && currentSeatRef.current !== null) {
      await roomAudioSfuRef.current?.startPublishing(activeStream!, { muted: false }).catch(() => {});
    }

    const cf = cloudflareAudioRef.current;
    if (!cf) return;

    // Stop Cloudflare local mic publish ONLY AFTER WebSocket TX has started (Make-Before-Break)
    if (opts?.gracefulHandoff && cf.isActive()) {
      void cf.unpublish();
      clearFallbackHandoffTimer();
      isFallbackHandoffActiveRef.current = true;
      fallbackHandoffTimerRef.current = setTimeout(() => {
        fallbackHandoffTimerRef.current = null;
        isFallbackHandoffActiveRef.current = false;
        cf.muteAllRemoteAudio();
        void cf.leaveRoom();
      }, 350);
    } else {
      clearFallbackHandoffTimer();
      cf.muteAllRemoteAudio();
      void cf.leaveRoom();
    }
  };

  const applyRoomSfuMode = async (
    mode: 'cloudflare' | 'websocket',
    roomId: string | number,
    publishers?: SfuPublisherInfo[],
    modeVersion?: number
  ) => {
    const rIdStr = String(roomId || '').trim();
    if (!rIdStr) return;

    // Reject stale mode updates for the same room (monotonic server modeVersion)
    if (typeof modeVersion === 'number' && modeVersion > 0) {
      if (sfuModeVersionRef.current.roomId === rIdStr && modeVersion < sfuModeVersionRef.current.version) {
        return;
      }
      sfuModeVersionRef.current = { roomId: rIdStr, version: modeVersion };
    }

    const mySeq = ++sfuTransitionSeqRef.current;

    if (mode === 'cloudflare' && cloudflareAudioRef.current) {
      clearFallbackHandoffTimer();
      // Pre-warm fallback AudioWorklets quietly in background for instant Make-Before-Break failover if needed later
      void roomAudioSfuRef.current?.prewarmCaptureAndPlayback();
      try {
        const joined = await cloudflareAudioRef.current.joinRoom(rIdStr, publishers);
        if (mySeq !== sfuTransitionSeqRef.current || !activeRoomRef.current || String(activeRoomRef.current.id) !== rIdStr) {
          return;
        }
        if (joined) {
          audioTransportRef.current = 'cloudflare';
          const activeStream = streamRef.current;
          const micTrack = activeStream ? activeStream.getAudioTracks()[0] || null : null;
          if (micTrack && micTrack.enabled && micTrack.readyState === 'live' && isMicOnRef.current && currentSeatRef.current !== null) {
            await cloudflareAudioRef.current.publishStream(activeStream!);
          }
          if (mySeq === sfuTransitionSeqRef.current && audioTransportRef.current === 'cloudflare') {
            roomAudioSfuRef.current?.stopPublishing();
            roomAudioSfuRef.current?.clearAllSpeakers();
          }
          return;
        }
      } catch {
        // Fall back cleanly if cloudflare call fails
      }
    }

    if (mySeq !== sfuTransitionSeqRef.current) return;
    await activateWebSocketAudioFallback({
      gracefulHandoff: Boolean(cloudflareAudioRef.current?.isActive()),
    });
  };

  useEffect(() => {
    detectOpusWebCodecsSupport()
      .then((ok) => {
        opusWebCodecsSupportedRef.current = ok;
        const sock = wsRef.current;
        const curRoom = activeRoomRef.current;
        if (sock && sock.readyState === WebSocket.OPEN && curRoom) {
          try {
            sock.send(JSON.stringify({
              type: "audio-codec-capability",
              roomId: curRoom.id,
              supportsOpusWebCodecs: ok,
            }));
          } catch (_) {}
        }
      })
      .catch(() => {});
    const sfu = new RoomAudioSfuClient({
      getSocket: () => wsRef.current,
      onLocalSpeakingChange: handleLocalSpeakingUpdate,
      onSpeakerAudioActive: (speakerId) => {
        // Immediately silence that speaker on Cloudflare the instant WebSocket playback opens -> 0 echo / 0 double audio
        if (isFallbackHandoffActiveRef.current) {
          cloudflareAudioRef.current?.muteRemoteSpeaker(speakerId);
        }
      },
    });
    const cf = new CloudflareRoomAudioClient({
      onLocalSpeakingChange: handleLocalSpeakingUpdate,
      onFallbackToWebSocket: () => {
        void activateWebSocketAudioFallback({ gracefulHandoff: false });
      },
    });
    roomAudioSfuRef.current = sfu;
    cloudflareAudioRef.current = cf;
    return () => {
      clearFallbackHandoffTimer();
      cf.destroy();
      cloudflareAudioRef.current = null;
      sfu.destroy();
      roomAudioSfuRef.current = null;
      audioTransportRef.current = 'websocket';
    };
  }, []);

  useEffect(() => {
    roomAudioSfuRef.current?.setSelfUserId(user?.id);
    cloudflareAudioRef.current?.setSelfUserId(user?.id);
  }, [user?.id]);

  const syncLocalTrackToPeers = async () => {
    if (!activeRoomRef.current) {
      roomAudioSfuRef.current?.stopPublishing();
      void cloudflareAudioRef.current?.unpublish();
      return;
    }
    const activeStream = streamRef.current;
    const micTrack = activeStream ? activeStream.getAudioTracks()[0] || null : null;

    if (!micTrack || micTrack.readyState !== 'live' || !isMicOnRef.current || currentSeatRef.current === null) {
      if (currentSeatRef.current === null || !activeRoomRef.current) {
        roomAudioSfuRef.current?.stopPublishing();
      } else {
        roomAudioSfuRef.current?.setCaptureMuted(true);
      }
      void cloudflareAudioRef.current?.unpublish();
      return;
    }

    if (audioTransportRef.current === 'cloudflare' && cloudflareAudioRef.current?.isActive()) {
      roomAudioSfuRef.current?.stopPublishing();
      await cloudflareAudioRef.current.publishStream(activeStream!);
      return;
    }
    await roomAudioSfuRef.current?.startPublishing(activeStream!, { muted: false });
  };

  const requestMicrophoneStream = async (): Promise<MediaStream> => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("Microphone access is not supported by your browser in this context (requires HTTPS or secure frames).");
    }

    // Always keep hardware/WebRTC AEC, noise suppression, and AGC active (including during room music)
    // so speaker output (music + remote voices) is cancelled cleanly and never echoes or loops back.
    const preferredConstraints: MediaTrackConstraints = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      channelCount: { ideal: 1 },
    };

    try {
      return await navigator.mediaDevices.getUserMedia({ audio: preferredConstraints });
    } catch (err: any) {
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError' || err?.name === 'NotFoundError') {
        throw err;
      }
      try {
        return await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch (fallbackErr: any) {
        if (fallbackErr?.name === 'NotAllowedError' || fallbackErr?.name === 'PermissionDeniedError' || fallbackErr?.name === 'NotFoundError') {
          throw fallbackErr;
        }
        return await navigator.mediaDevices.getUserMedia({ audio: true });
      }
    }
  };

  const stopListening = () => {
    micAcquireSeqRef.current += 1;
    isStartingListening.current = false;

    syncNativeVoiceMicActive(false);
    roomAudioSfuRef.current?.setCommunicationBoost(false);
    roomAudioSfuRef.current?.stopPublishing();
    void cloudflareAudioRef.current?.unpublish();

    if (streamRef.current) {
      console.log("[WebRTC] Stopping microphone capture...");
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
  };

  const startListening = async () => {
    if (isStartingListening.current) return;

    const seq = ++micAcquireSeqRef.current;
    isStartingListening.current = true;

    try {
      const stream = await requestMicrophoneStream();
      if (
        seq !== micAcquireSeqRef.current ||
        !activeRoomRef.current ||
        currentSeatRef.current === null ||
        !isMicOnRef.current
      ) {
        stream.getTracks().forEach(t => t.stop());
        return;
      }

      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
      }

      streamRef.current = stream;

      stream.getAudioTracks().forEach(track => {
        track.enabled = isMicOnRef.current;
        track.onended = () => {
          if (streamRef.current === stream) {
            streamRef.current = null;
          }
          if (activeRoomRef.current && currentSeatRef.current !== null && isMicOnRef.current && !micBlockedUntilUserTapRef.current) {
            void startListening();
          } else {
            syncNativeVoiceMicActive(false);
            roomAudioSfuRef.current?.setCommunicationBoost(false);
            roomAudioSfuRef.current?.stopPublishing();
          }
        };
        console.log(`[WebRTC] Active mic track: ${track.label} (State: ${track.readyState}, Enabled: ${track.enabled})`);
      });

      syncNativeVoiceMicActive(true);
      roomAudioSfuRef.current?.setCommunicationBoost(isNativeAndroidWebView());
      await syncLocalTrackToPeers();
    } catch (err: any) {
      if (seq === micAcquireSeqRef.current) {
        const errName = String(err?.name || '');
        const errMsg = String(err?.message || '');
        const isPermissionDenied =
          errName === 'NotAllowedError' ||
          errName === 'PermissionDeniedError' ||
          /permission denied|not allowed|denied by system/i.test(errMsg);
        const isNotFound = errName === 'NotFoundError' || errName === 'DevicesNotFoundError';
        const isNotReadable = errName === 'NotReadableError' || errName === 'TrackStartError';
        const isUnsupported =
          !navigator.mediaDevices ||
          !navigator.mediaDevices.getUserMedia ||
          /not supported/i.test(errMsg);

        if (isPermissionDenied) {
          micBlockedUntilUserTapRef.current = true;
        }

        if (isPermissionDenied || isNotFound || isNotReadable || isUnsupported) {
          console.warn('[WebRTC] Microphone unavailable:', errName || errMsg || err);
        } else {
          console.warn('[WebRTC] Microphone capture failed:', err);
        }

        isSpeakingRef.current = false;
        setIsSpeaking(false);
        isMicOnRef.current = false;
        setIsMicOn(false);

        const now = Date.now();
        if (now - lastMicErrorToastAtRef.current > 2500) {
          lastMicErrorToastAtRef.current = now;
          const toastMessage = isPermissionDenied
            ? 'يرجى السماح بصلاحية المايكروفون من إعدادات المتصفح لتشغيل الصوت'
            : isNotFound
            ? 'لم يتم العثور على مايكروفون متصل بجهازك'
            : isNotReadable
            ? 'المايكروفون مستخدم حالياً من تطبيق آخر، أغلقه وحاول مجدداً'
            : isUnsupported
            ? 'المتصفح لا يدعم تشغيل المايكروفون في هذا الوضع'
            : 'تعذر تشغيل المايكروفون، يرجى المحاولة مرة أخرى';
          dispatchAppToast(toastMessage, 'info');
        }
      }
    } finally {
      if (seq === micAcquireSeqRef.current) {
        isStartingListening.current = false;
      }
    }
  };

  // Manage mic capture lifecycle cleanly: keep stream & capture graph alive while seated for instant 0ms mute/unmute
  useEffect(() => {
    isMicOnRef.current = isMicOn;
    const isModMuted = mutedUserIds.includes(String(userRef.current?.id ?? user.id));
    if (!activeRoom?.id || currentSeat === null || isModMuted) {
      isSpeakingRef.current = false;
      setIsSpeaking(false);
      stopListening();
      return;
    }

    const activeTrack = streamRef.current?.getAudioTracks?.()[0] || null;
    const hasLiveTrack = Boolean(activeTrack && activeTrack.readyState === 'live');

    if (!isMicOn) {
      isSpeakingRef.current = false;
      setIsSpeaking(false);
      syncNativeVoiceMicActive(false);
      roomAudioSfuRef.current?.setCommunicationBoost(false);
      if (hasLiveTrack && activeTrack) {
        activeTrack.enabled = false;
        roomAudioSfuRef.current?.setCaptureMuted(true);
        void cloudflareAudioRef.current?.unpublish();
      } else {
        stopListening();
      }
      return;
    }

    roomAudioSfuRef.current?.resumePlayback().catch(() => {});
    cloudflareAudioRef.current?.resumePlayback();

    if (hasLiveTrack && activeTrack) {
      activeTrack.enabled = true;
      syncNativeVoiceMicActive(true);
      roomAudioSfuRef.current?.setCommunicationBoost(isNativeAndroidWebView());
      roomAudioSfuRef.current?.setCaptureMuted(false);
      void syncLocalTrackToPeers();
      return;
    }

    if (streamRef.current) {
      // Clear stale/ended stream before re-acquiring
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }

    if (micBlockedUntilUserTapRef.current) {
      isMicOnRef.current = false;
      setIsMicOn(false);
      return;
    }

    if (isStartingListening.current) {
      return;
    }

    void startListening();
  }, [activeRoom?.id, currentSeat, isMicOn, mutedUserIds]);

  // Keep a separate listener to clean up the mic capture stream globally on app unmount
  useEffect(() => {
    return () => {
      stopListening();
    };
  }, []);

  // 2. Realtime control of speaker mute & per-user blocklist mute
  useEffect(() => {
    roomAudioSfuRef.current?.setPlaybackMuted(Boolean(isMuted));
    roomAudioSfuRef.current?.setBlockedUsers(user?.blockedUserIds);
    cloudflareAudioRef.current?.setPlaybackMuted(Boolean(isMuted));
    cloudflareAudioRef.current?.setBlockedUsers(user?.blockedUserIds);
  }, [isMuted, user?.blockedUserIds]);

  // Sync our live voice/mic status to peers whenever it changes
  useEffect(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: "voice-status",
        isMicOn,
        isSpeaking
      }));
    }
  }, [isMicOn, isSpeaking]);

  // Automatic daily activity streak & voice minutes tracking for Honor Medals
  useEffect(() => {
    if (!isLoggedIn || !user?.id || Number(user.id) <= 0) return;

    const pingActivity = (voiceMinutesDelta = 0) => {
      if (isBrowserOffline()) return;
      const uid = userRef.current?.id;
      if (!uid || Number(uid) <= 0) return;
      fetchWithTimeout('/api/users/activity-ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: uid, voiceMinutesDelta }),
      }, 4000)
        .then((r) => (r.ok ? r.json() : null))
        .then((resData) => {
          if (resData?.user && String(resData.user.id) === String(userRef.current?.id)) {
            setUser((prev) => {
              const merged = {
                ...prev,
                activityStreakDays: resData.user.activityStreakDays ?? prev.activityStreakDays,
                bestActivityStreakDays: resData.user.bestActivityStreakDays ?? prev.bestActivityStreakDays,
                totalActiveDays: resData.user.totalActiveDays ?? prev.totalActiveDays,
                lastActiveDateKey: resData.user.lastActiveDateKey ?? prev.lastActiveDateKey,
                activeDateKeys: resData.user.activeDateKeys ?? prev.activeDateKeys,
                giftsSentCount: resData.user.giftsSentCount ?? prev.giftsSentCount,
                voiceMinutesTotal: resData.user.voiceMinutesTotal ?? prev.voiceMinutesTotal,
                totalRechargedCoins: resData.user.totalRechargedCoins ?? prev.totalRechargedCoins,
                unlockedMedalIds: resData.user.unlockedMedalIds ?? prev.unlockedMedalIds,
                medalUnlockedAt: resData.user.medalUnlockedAt ?? prev.medalUnlockedAt,
              };
              userRef.current = merged;
              return merged;
            });
          }
        })
        .catch(() => {});
    };

    pingActivity(0);
    const onFocus = () => {
      if (document.visibilityState === 'visible') {
        pingActivity(0);
      }
    };
    document.addEventListener('visibilitychange', onFocus);

    const voiceInterval = setInterval(() => {
      if (activeRoom && isMicOnRef.current) {
        pingActivity(1);
      } else {
        pingActivity(0);
      }
    }, 60000);

    return () => {
      document.removeEventListener('visibilitychange', onFocus);
      clearInterval(voiceInterval);
    };
  }, [isLoggedIn, user?.id, activeRoom?.id]);

  // Autoplay recovery on user clicks/touches (Safari/Mobile Chrome)
  useEffect(() => {
    const resumeAllAudio = () => {
      roomAudioSfuRef.current?.resumePlayback().catch(() => {});
      cloudflareAudioRef.current?.resumePlayback();
    };

    window.addEventListener("click", resumeAllAudio);
    window.addEventListener("touchstart", resumeAllAudio, { passive: true });

    return () => {
      window.removeEventListener("click", resumeAllAudio);
      window.removeEventListener("touchstart", resumeAllAudio);
    };
  }, []);

  const activeRoomRef = useRef<Room | null>(activeRoom);
  const prevJoinedRoomIdRef = useRef<number | string | null>(null);
  const explicitlyLeftRoomIdRef = useRef<number | string | null>(null);

  // Sync user profile changes (e.g. name/avatar update after onboarding) to live WebSocket peer record
  useEffect(() => {
    const liveSock = wsRef.current;
    if (liveSock && liveSock.readyState === WebSocket.OPEN && user?.id) {
      liveSock.send(JSON.stringify({
        type: "register-user",
        userId: user.id,
        userName: user.name,
        userAvatar: user.avatar,
        userLevel: user.level,
        userCountry: user.country,
        equippedFrameId: user.equippedFrameId ?? null,
        equippedEntranceId: user.equippedEntranceId ?? null,
        authToken: getAuthToken() || undefined
      }));
    }
  }, [user?.id, user?.name, user?.avatar, user?.level, user?.country, user?.equippedFrameId, user?.equippedEntranceId]);

  // Sync activeRoom transitions without dropping the persistent WebSocket
  useEffect(() => {
    const prevRoomId = prevJoinedRoomIdRef.current;
    activeRoomRef.current = activeRoom;
    prevJoinedRoomIdRef.current = activeRoom?.id ?? null;

    if (!activeRoom) {
      const alreadyLeftExplicitly =
        prevRoomId !== null &&
        explicitlyLeftRoomIdRef.current !== null &&
        String(explicitlyLeftRoomIdRef.current) === String(prevRoomId);
      explicitlyLeftRoomIdRef.current = null;

      if (prevRoomId !== null && !alreadyLeftExplicitly && userRef.current?.id) {
        fetch(`/api/rooms/${prevRoomId}/leave`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: userRef.current.id })
        }).catch(() => {});
      }
      setRoomParticipants([]);
      setShowRoomParticipantsModal(false);
      setMessages([]);
      setSeatReactions({});
      Object.values(seatReactionTimersRef.current).forEach(clearTimeout);
      seatReactionTimersRef.current = {};
      ignoredPreEntryMessageIdsRef.current.clear();
      isRoomJoinedSyncedRef.current = false;
    }

    const curUser = userRef.current || user;
    const liveSock = wsRef.current;
    if (liveSock && liveSock.readyState === WebSocket.OPEN) {
      if (activeRoom) {
        sfuModeVersionRef.current = { roomId: String(activeRoom.id), version: 0 };
        clearFallbackHandoffTimer();
        roomAudioSfuRef.current?.clearAllSpeakers();
        roomAudioSfuRef.current?.resumePlayback().catch(() => {});
        void roomAudioSfuRef.current?.prewarmCaptureAndPlayback();
        cloudflareAudioRef.current?.resumePlayback();
        liveSock.send(JSON.stringify({
          type: "join",
          roomId: activeRoom.id,
          userId: curUser.id,
          userName: curUser.name,
          userAvatar: curUser.avatar,
          userLevel: curUser.level,
          userCountry: curUser.country,
          equippedFrameId: curUser.equippedFrameId ?? null,
          equippedEntranceId: curUser.equippedEntranceId ?? null,
          ...(typeof opusWebCodecsSupportedRef.current === 'boolean'
            ? { supportsOpusWebCodecs: opusWebCodecsSupportedRef.current }
            : {})
        }));
      } else {
        liveSock.send(JSON.stringify({
          type: "leave"
        }));
        liveSock.send(JSON.stringify({
          type: "register-user",
          userId: curUser.id,
          userName: curUser.name,
          userAvatar: curUser.avatar,
          userLevel: curUser.level,
          userCountry: curUser.country,
          authToken: getAuthToken() || undefined
        }));
        clearFallbackHandoffTimer();
        sfuTransitionSeqRef.current += 1;
        sfuModeVersionRef.current = { roomId: '', version: 0 };
        roomAudioSfuRef.current?.stopPublishing();
        roomAudioSfuRef.current?.clearAllSpeakers();
        void cloudflareAudioRef.current?.leaveRoom();
        audioTransportRef.current = 'websocket';
        setRemoteSpeakingUsers({});
      }
    } else if (!activeRoom) {
      clearFallbackHandoffTimer();
      sfuTransitionSeqRef.current += 1;
      sfuModeVersionRef.current = { roomId: '', version: 0 };
      roomAudioSfuRef.current?.stopPublishing();
      roomAudioSfuRef.current?.clearAllSpeakers();
      void cloudflareAudioRef.current?.leaveRoom();
      audioTransportRef.current = 'websocket';
      setRemoteSpeakingUsers({});
    }
  }, [activeRoom?.id]);

  // Soft-disconnect (NOT permanent leave!) when browser suspends tab / Android backgrounds / WebView reloads.
  // Room membership stays recoverable for 6h and mic seat is reserved for 3m grace.
  useEffect(() => {
    let sentUnloadDisconnect = false;
    const handleAppUnload = () => {
      if (sentUnloadDisconnect) return;
      const room = activeRoomRef.current;
      const curUser = userRef.current;
      if (!room?.id || !curUser?.id) return;
      sentUnloadDisconnect = true;

      const sessionId = activeRoomSessionIdRef.current;
      saveStoredRoomSession(curUser.id, room, {
        sessionId,
        isMinimized: isRoomMinimizedRef.current,
      });

      const payload = JSON.stringify({
        userId: curUser.id,
        sessionId,
        isMinimized: isRoomMinimizedRef.current,
        reason: 'unload'
      });
      const url = `/api/rooms/${room.id}/disconnect`;
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon(url, new Blob([payload], { type: 'application/json' }));
        } else {
          fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
            keepalive: true
          }).catch(() => {});
        }
      } catch (_) {}

      try {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'disconnect', reason: 'unload' }));
        }
      } catch (_) {}
    };

    const handlePageShow = () => {
      sentUnloadDisconnect = false;
    };

    window.addEventListener('pagehide', handleAppUnload);
    window.addEventListener('beforeunload', handleAppUnload);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      window.removeEventListener('pagehide', handleAppUnload);
      window.removeEventListener('beforeunload', handleAppUnload);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, []);

  // Handle persistent live WebSocket coordination, real-time private messages & WebRTC signalling mesh
  useEffect(() => {
    if (!isLoggedIn || !user?.id || Number(user.id) <= 0) {
      if (wsRef.current) {
        try { wsRef.current.close(); } catch (_) {}
        wsRef.current = null;
      }
      return;
    }

    let isDisposed = false;
    let reconnectTimer: any = null;
    let wsHeartbeatTimer: any = null;
    let reconnectAttempt = 0;

    const wsUrl = getWebSocketServerUrl();

    const attachSocket = (socket: WebSocket) => {
      socket.binaryType = "arraybuffer";
      wsRef.current = socket;

      socket.onopen = () => {
        reconnectAttempt = 0;
        console.log("[WebSocket] Handshake open. Registering user for real-time services...");
        const curUser = userRef.current || user;
        socket.send(JSON.stringify({
          type: "register-user",
          userId: curUser.id,
          userName: curUser.name,
          userAvatar: curUser.avatar,
          userLevel: curUser.level,
          userCountry: curUser.country,
          equippedFrameId: curUser.equippedFrameId ?? null,
          equippedEntranceId: curUser.equippedEntranceId ?? null,
          authToken: getAuthToken() || undefined
        }));

        if (activeRoomRef.current) {
          socket.send(JSON.stringify({
            type: "join",
            roomId: activeRoomRef.current.id,
            userId: curUser.id,
            userName: curUser.name,
            userAvatar: curUser.avatar,
            userLevel: curUser.level,
            userCountry: curUser.country,
            equippedFrameId: curUser.equippedFrameId ?? null,
            equippedEntranceId: curUser.equippedEntranceId ?? null,
            isReconnect: true,
            ...(typeof opusWebCodecsSupportedRef.current === 'boolean'
              ? { supportsOpusWebCodecs: opusWebCodecsSupportedRef.current }
              : {})
          }));
          socket.send(JSON.stringify({
            type: "voice-status",
            isMicOn: isMicOnRef.current,
            isSpeaking: isSpeakingRef.current
          }));
        }
      };

      socket.onmessage = (event) => {
        try {
          if (event.data instanceof ArrayBuffer) {
            if (audioTransportRef.current !== 'cloudflare') {
              roomAudioSfuRef.current?.handleIncomingPacket(event.data);
            }
            return;
          }
          if (typeof Blob !== "undefined" && event.data instanceof Blob) {
            if (audioTransportRef.current !== 'cloudflare') {
              event.data.arrayBuffer().then((buf) => {
                if (audioTransportRef.current !== 'cloudflare') {
                  roomAudioSfuRef.current?.handleIncomingPacket(buf);
                }
              }).catch(() => {});
            }
            return;
          }

          const data = JSON.parse(event.data);
          const curUserId = String(userRef.current?.id || user.id);
          const curRoom = activeRoomRef.current;

          if (data.type === "sfu-mode-changed") {
            if (data.roomId && curRoom && String(data.roomId) !== String(curRoom.id)) return;
            const targetRoomId = data.roomId || curRoom?.id;
            if (targetRoomId && (data.mode === "cloudflare" || data.mode === "websocket")) {
              void applyRoomSfuMode(
                data.mode,
                targetRoomId,
                Array.isArray(data.publishers) ? data.publishers : undefined,
                typeof data.modeVersion === "number" ? data.modeVersion : undefined
              );
            }
          }

          else if (data.type === "sfu-track-published") {
            if (data.roomId && curRoom && String(data.roomId) !== String(curRoom.id)) return;
            if (data.publisher && curRoom && cloudflareAudioRef.current?.getRoomId() === String(curRoom.id)) {
              void cloudflareAudioRef.current.handleTrackPublished(data.publisher);
            }
          }

          else if (data.type === "sfu-track-unpublished") {
            if (data.roomId && curRoom && String(data.roomId) !== String(curRoom.id)) return;
            if (data.userId) {
              void cloudflareAudioRef.current?.handleTrackUnpublished(data.userId, data.trackName);
            }
          }

          else if (data.type === "room-audio-mode") {
            if (data.roomId && curRoom && String(data.roomId) !== String(curRoom.id)) return;
            if (data.codec === "opus" || data.codec === "adpcm") {
              roomAudioSfuRef.current?.setCodecMode(data.codec);
            }
          }

          else if (data.type === "room-users") {
            if (data.roomId && curRoom && String(data.roomId) !== String(curRoom.id)) return;
          }

          else if (data.type === "peer-joined") {
            roomAudioSfuRef.current?.removeSpeaker(data.userId);
          }

          else if (data.type === "peer-left") {
            roomAudioSfuRef.current?.removeSpeaker(data.userId);
            void cloudflareAudioRef.current?.handleTrackUnpublished(data.userId);
            setRemoteSpeakingUsers(prev => {
              const copy = { ...prev };
              delete copy[String(data.userId)];
              return copy;
            });
          }

          else if (data.type === "voice-status") {
            const peerKey = String(data.userId ?? '');
            if (!peerKey) return;
            const peerMicOn = !!data.isMicOn;
            const peerSpeaking = !!data.isSpeaking;
            setRemoteSpeakingUsers(prev => {
              const current = prev[peerKey];
              if (current && current.isMicOn === peerMicOn && current.isSpeaking === peerSpeaking) {
                return prev;
              }
              return {
                ...prev,
                [peerKey]: { isMicOn: peerMicOn, isSpeaking: peerSpeaking }
              };
            });
          }

          else if (data.type === "chat-message") {
            if (data.roomId && (!curRoom || String(data.roomId) !== String(curRoom.id))) return;
            const msg = data.message;
            if (msg && !ignoredPreEntryMessageIdsRef.current.has(msg.id)) {
              setMessages(prev => prependUniqueRoomMessage(prev, msg));
            }
          }

          else if (data.type === "room-updated") {
            if (data.room) {
              setRooms(prev => prev.map(r => String(r.id) === String(data.room.id) ? { ...r, ...data.room } : r));
              if (curRoom && String(curRoom.id) === String(data.room.id)) {
                setActiveRoom(prev => prev && String(prev.id) === String(data.room.id) ? { ...prev, ...data.room } : prev);
              }
            }
          }

          else if (data.type === "room-deleted") {
            const deletedRoomId = String(data.roomId || '');
            if (deletedRoomId) {
              setRooms(prev => prev.filter(r => String(r.id) !== deletedRoomId));
              setFollowedRoomIds(prev => prev.filter(id => String(id) !== deletedRoomId));
              if (curRoom && String(curRoom.id) === deletedRoomId) {
                setActiveRoom(null);
                setActiveRoomEntrance(null);
                dispatchAppToast("تم إغلاق هذه الغرفة بواسطة الإدارة", "info");
              }
            }
          }

          else if (data.type === "seat-action-ack") {
            const reqId = data.requestId ? String(data.requestId) : '';
            const resolver = reqId ? pendingSeatWsCallbacksRef.current.get(reqId) : undefined;
            if (resolver) {
              pendingSeatWsCallbacksRef.current.delete(reqId);
              resolver(data);
            }
          }

          else if (data.type === "seat-state-updated") {
            const targetRoomId = data.roomId ? String(data.roomId) : '';
            if (curRoom && (!targetRoomId || String(curRoom.id) === targetRoomId)) {
              if (typeof data.serverNow === 'number') {
                serverClockOffsetRef.current = data.serverNow - Date.now();
              }
              applyAuthoritativeSeatState(
                curRoom.id,
                {
                  seq: Number(data.seq ?? 0),
                  seatOccupants: data.seatOccupants,
                  lockedSeats: data.lockedSeats,
                  seatCharms: data.seatCharms
                },
                { skipIfInFlight: false }
              );
            }
          }

          else if (data.type === "room-details-updated") {
            const detail = data.detail;
            const targetRoomId = data.roomId || detail?.id || data.room?.id;
            if (data.room) {
              setRooms(prev => prev.map(r => String(r.id) === String(data.room.id) ? { ...r, ...data.room } : r));
              if (curRoom && String(curRoom.id) === String(data.room.id)) {
                setActiveRoom(prev => prev && String(prev.id) === String(data.room.id) ? { ...prev, ...data.room } : prev);
              }
            }
            if (detail && curRoom && (!targetRoomId || String(targetRoomId) === String(curRoom.id))) {
              const applyDetailNow = (d: any, srvNow?: number, topSeq?: number) => {
                if (!activeRoomRef.current || String(activeRoomRef.current.id) !== String(curRoom.id)) return;
                if (d.background !== undefined) {
                  setActiveRoom(prev => prev && String(prev.id) === String(curRoom.id) ? { ...prev, background: d.background } : prev);
                }
                if (d.messages && Array.isArray(d.messages)) {
                  syncPostEntryRoomMessages(d.messages);
                }
                const seqNum = Number(topSeq ?? (d as any).seatSeq ?? 0);
                const appliedSeat = applyAuthoritativeSeatState(
                  curRoom.id,
                  {
                    seq: seqNum,
                    seatOccupants: d.seatOccupants,
                    lockedSeats: d.lockedSeats,
                    seatCharms: d.seatCharms
                  },
                  { skipIfInFlight: false }
                );
                applyRoomDetailExtras(d, srvNow, { skipSeatCharms: !appliedSeat });
              };

              const incomingSeq = Number(data.seq ?? (detail as any).seatSeq ?? 0);
              if (Date.now() - lastComboTapAtRef.current < 1000) {
                // Always apply seat state immediately even during gift combo animation
                applyAuthoritativeSeatState(
                  curRoom.id,
                  {
                    seq: incomingSeq,
                    seatOccupants: detail.seatOccupants,
                    lockedSeats: detail.lockedSeats,
                    seatCharms: detail.seatCharms
                  },
                  { skipIfInFlight: false }
                );
                pendingRoomDetailDuringComboRef.current = { detail, serverNow: data.serverNow };
                if (!comboDetailFlushTimerRef.current) {
                  comboDetailFlushTimerRef.current = setTimeout(() => {
                    comboDetailFlushTimerRef.current = null;
                    const queued = pendingRoomDetailDuringComboRef.current;
                    pendingRoomDetailDuringComboRef.current = null;
                    if (queued) applyDetailNow(queued.detail, queued.serverNow, Number((queued.detail as any)?.seatSeq ?? 0));
                  }, 480);
                }
              } else {
                applyDetailNow(detail, data.serverNow, incomingSeq);
              }
            }
          }

          else if (data.type === "room-music-updated") {
            const targetRoomId = data.roomId ? String(data.roomId) : '';
            if (curRoom && (!targetRoomId || String(curRoom.id) === targetRoomId)) {
              if (typeof data.serverNow === 'number') {
                serverClockOffsetRef.current = data.serverNow - Date.now();
              }
              if (data.musicState !== undefined) {
                setRoomMusicState(data.musicState || null);
              }
              if (Array.isArray(data.musicPlaylist)) {
                setRoomMusicPlaylist(data.musicPlaylist);
              }
            }
          }

          else if (data.type === "room-music-relay-needed") {
            const targetRoomId = data.roomId ? String(data.roomId) : '';
            if (
              curRoom &&
              (!targetRoomId || String(curRoom.id) === targetRoomId) &&
              String(data.targetUserId || '') === curUserId &&
              data.trackId
            ) {
              void relayLocalTrackById(String(data.trackId), curRoom.id);
            }
          }

          else if (data.type === "fruit-bet") {
            window.dispatchEvent(new CustomEvent("fruit77-bet-received", { detail: data }));
          }

          else if (data.type === "bear-bet") {
            window.dispatchEvent(new CustomEvent("bear-bet-received", { detail: data }));
          }

          else if (data.type === "fruit-grid-bet") {
            window.dispatchEvent(new CustomEvent("fruit-grid-bet-received", { detail: data }));
          }

          else if (data.type === "rsg-crash-event") {
            window.dispatchEvent(new CustomEvent("rsg-crash-event", { detail: data }));
          }

          else if (data.type === "fruit-grid-leaderboard-updated") {
            window.dispatchEvent(new CustomEvent("fruit-grid-leaderboard-updated", { detail: data }));
          }

          else if (data.type === "game-leaderboard-updated") {
            window.dispatchEvent(new CustomEvent("game-leaderboard-updated", { detail: data }));
          }

          else if (data.type === "room-participants") {
            if (curRoom && String(data.roomId) === String(curRoom.id)) {
              setRoomParticipants(Array.isArray(data.participants) ? data.participants : []);
            }
          }

          else if (data.type === "custom-entrances-updated" && Array.isArray(data.customEntrances)) {
            handleUpdateCustomEntrances(data.customEntrances);
          }

          else if (data.type === "room-user-joined") {
            if (
              curRoom &&
              String(data.roomId) === String(curRoom.id) &&
              String(data.userId) !== curUserId
            ) {
              enqueueRoomJoinBanner({
                id: data.id || `join-ws-${data.userId}-${Date.now()}`,
                userId: data.userId,
                userName: data.userName || 'عضو',
                userAvatar: data.userAvatar || '',
              });
            }
          }

          else if (data.type === "room-entrance") {
            if (
              curRoom &&
              String(data.roomId) === String(curRoom.id) &&
              String(data.userId) !== curUserId &&
              data.entranceId
            ) {
              enqueueRoomEntrance({
                id: data.id || `ent-ws-${data.userId}-${Date.now()}`,
                entranceId: data.entranceId,
                userId: data.userId,
                userName: data.userName || 'عضو',
                userAvatar: data.userAvatar,
                equippedFrameId: data.equippedFrameId ?? null,
                userLevel: data.userLevel || 1,
              });
            }
          }

          else if (data.type === "room-gift") {
            if (
              curRoom &&
              String(data.roomId) === String(curRoom.id) &&
              String(data.senderId) !== curUserId
            ) {
              playRoomGiftEffects(
                data.gift,
                data.quantity,
                data.targetRecipient,
                { id: data.senderId, name: data.senderName, avatar: data.senderAvatar },
                {
                  comboCount: typeof data.comboCount === 'number' ? data.comboCount : undefined,
                  skipShowcase: Boolean(data.comboCount && data.comboCount > 1),
                  isLiteFlight: Boolean(data.comboCount && data.comboCount > 1)
                }
              );
            }
          }

          else if (data.type === "room-rocket-exploded") {
            if (typeof data.serverNow === 'number' && Number.isFinite(data.serverNow)) {
              serverClockOffsetRef.current = data.serverNow - Date.now();
            }
            setActiveGlobalRocketBanner((prev) =>
              prev && String(prev.roomId) === String(data.roomId) ? null : prev
            );
            if (curRoom && String(data.roomId) === String(curRoom.id)) {
              if (data.rocketState) {
                setRoomRocketState(data.rocketState);
              }
              if (data.explosion) {
                triggerRocketExplosion(data.explosion);
              }
            }
          }

          else if (data.type === "room-rocket-banner") {
            if (data.banner && data.banner.id) {
              if (typeof data.banner.serverNow === 'number' && Number.isFinite(data.banner.serverNow)) {
                serverClockOffsetRef.current = data.banner.serverNow - Date.now();
              }
              const estServerNow = Date.now() + serverClockOffsetRef.current;
              if (
                data.banner.countdownEndsAt > estServerNow + 300 &&
                !seenGlobalRocketBannerIdsRef.current.has(data.banner.id)
              ) {
                seenGlobalRocketBannerIdsRef.current.add(data.banner.id);
                if (seenGlobalRocketBannerIdsRef.current.size > 40) {
                  const first = seenGlobalRocketBannerIdsRef.current.values().next().value;
                  if (first) seenGlobalRocketBannerIdsRef.current.delete(first);
                }
                setActiveGlobalRocketBanner(data.banner);
              }
            }
          }

          else if (data.type === "room-rocket-banner-ended") {
            setActiveGlobalRocketBanner((prev) =>
              prev && String(prev.roomId) === String(data.roomId) ? null : prev
            );
          }

          else if (data.type === "room-lucky-bag-started" || data.type === "room-lucky-bag-updated") {
            if (typeof data.serverNow === 'number' && Number.isFinite(data.serverNow)) {
              serverClockOffsetRef.current = data.serverNow - Date.now();
            }
            if (curRoom && String(data.roomId) === String(curRoom.id)) {
              if (Array.isArray(data.luckyBags)) {
                setRoomLuckyBags(data.luckyBags);
              }
              if (Array.isArray(data.luckyBagHistory)) {
                setRoomLuckyBagHistory(data.luckyBagHistory);
              }
            }
          }

          else if (data.type === "room-lucky-bag-banner") {
            if (data.banner && data.banner.id) {
              if (typeof data.banner.serverNow === 'number' && Number.isFinite(data.banner.serverNow)) {
                serverClockOffsetRef.current = data.banner.serverNow - Date.now();
              }
              const estServerNow = Date.now() + serverClockOffsetRef.current;
              if (
                data.banner.expiresAt > estServerNow + 300 &&
                !seenGlobalLuckyBagBannerIdsRef.current.has(data.banner.id)
              ) {
                seenGlobalLuckyBagBannerIdsRef.current.add(data.banner.id);
                if (seenGlobalLuckyBagBannerIdsRef.current.size > 40) {
                  const first = seenGlobalLuckyBagBannerIdsRef.current.values().next().value;
                  if (first) seenGlobalLuckyBagBannerIdsRef.current.delete(first);
                }
                setActiveGlobalLuckyBagBanner(data.banner);
              }
            }
          }

          else if (data.type === "room-lucky-bag-banner-ended") {
            setActiveGlobalLuckyBagBanner((prev) =>
              prev && String(prev.roomId) === String(data.roomId) ? null : prev
            );
          }

          else if (data.type === "lucky-jackpot") {
            if (String(data.senderId) !== curUserId) {
              const appliesHere =
                Boolean(data.isGlobal) ||
                (curRoom && String(data.roomId) === String(curRoom.id));
              if (appliesHere && data.winCoins > 0 && data.multiplier >= 5) {
                preloadLuckyVisualAssets();
                setRoomJackpotNoticeHud(
                  {
                    id: data.id || `jp-${Date.now()}`,
                    senderName: data.senderName || 'عضو',
                    senderAvatar: data.senderAvatar,
                    giftId: data.giftId || 'lucky_chest',
                    giftName: data.giftName || 'هدية الحظ',
                    multiplier: data.multiplier,
                    winCoins: data.winCoins,
                    isGlobal: Boolean(data.isGlobal)
                  },
                  3000
                );
              }
            }
          }

          else if (data.type === "seat-reaction") {
            if (curRoom && String(data.roomId) === String(curRoom.id) && data.seatNum !== undefined && data.reaction) {
              if (data.reaction.senderId !== undefined && String(data.reaction.senderId) === curUserId) {
                return;
              }
              triggerLocalSeatReaction(Number(data.seatNum), data.reaction);
            }
          }

          else if (data.type === "room-counts-updated") {
            if (data.roomCounts && typeof data.roomCounts === 'object') {
              setLiveRoomCounts(prev => (isSameCounts(prev, data.roomCounts) ? prev : data.roomCounts));
            }
          }

          else if (data.type === "global-broadcast") {
            const serverMsg = typeof data.broadcastMessage === 'string' ? data.broadcastMessage.trim() : '';
            if (!serverMsg) {
              setActiveBroadcast(null);
            } else {
              enqueueLiveBroadcast(data.broadcastId || `bc-ws-${Date.now()}`, serverMsg);
            }
          }

          else if (data.type === "user-recharged") {
            const prevIdStr = data.previousUserId ? String(data.previousUserId) : '';
            const newIdStr = data.userId !== undefined && data.userId !== null ? String(data.userId) : '';
            const isIdChange = Boolean(prevIdStr && newIdStr && prevIdStr !== newIdStr);
            const isSelfEvent =
              String(userRef.current?.id) === newIdStr ||
              (isIdChange && String(userRef.current?.id) === prevIdStr);
            const isComboTapBurst = isSelfEvent && Date.now() - lastComboTapAtRef.current < 1100;
            if (newIdStr && (typeof data.balance === 'number' || typeof data.diamonds === 'number' || data.user) && !isComboTapBurst) {
              const eventTs = Math.max(Number(data.updatedAt || 0), Date.now());
              const isSelf = isSelfEvent;
              const hasPendingSelfWrites =
                isSelf &&
                (pendingServerOpsCountRef.current > 0 ||
                  comboFlushInFlightRef.current ||
                  comboBatchQueueRef.current.length > 0);

              // Do not let an in-flight self WS echo clobber a newer local spend/bet still queued in pendingServerOpsCountRef
              if (isSelf && (!hasPendingSelfWrites || data.diamondGiftBonus || isIdChange)) {
                lastLocalCoinsUpdateRef.current = Math.max(lastLocalCoinsUpdateRef.current, eventTs);
                setUser(prev => {
                  const prevTs = Number((prev as any)?.updatedAt || 0);
                  const safeTs = Math.max(prevTs, eventTs);
                  const nextBal = !hasPendingSelfWrites && typeof data.balance === 'number' ? data.balance : getUnifiedBalance(prev);
                  const nextDiamonds = typeof data.diamonds === 'number' ? data.diamonds : (prev.diamonds || 0);
                  const nextWealthXp = typeof data.wealthXp === 'number'
                    ? Math.max(data.wealthXp, prev.wealthXp || 0)
                    : (prev.wealthXp || 0);
                  const nextCharismaXp = typeof data.charismaXp === 'number'
                    ? Math.max(data.charismaXp, prev.charismaXp || 0)
                    : (prev.charismaXp ?? (prev.diamonds || 0));
                  const storePatch = data.user
                    ? {
                        ...(data.user.id !== undefined ? { id: data.user.id } : {}),
                        ...(data.user.email !== undefined ? { email: data.user.email } : {}),
                        ...(data.user.name !== undefined ? { name: data.user.name } : {}),
                        ...(data.user.avatar !== undefined ? { avatar: data.user.avatar } : {}),
                        ...(data.user.bio !== undefined ? { bio: data.user.bio } : {}),
                        ...(data.user.country !== undefined ? { country: data.user.country } : {}),
                        ...(data.user.gender !== undefined ? { gender: data.user.gender } : {}),
                        ...(data.user.level !== undefined ? { level: data.user.level } : {}),
                        ...(data.user.followers !== undefined ? { followers: data.user.followers } : {}),
                        ...(Array.isArray(data.user.ownedFrameIds) ? { ownedFrameIds: data.user.ownedFrameIds } : {}),
                        ...(data.user.equippedFrameId !== undefined ? { equippedFrameId: data.user.equippedFrameId } : {}),
                        ...(Array.isArray(data.user.ownedEntranceIds) ? { ownedEntranceIds: data.user.ownedEntranceIds } : {}),
                        ...(data.user.equippedEntranceId !== undefined ? { equippedEntranceId: data.user.equippedEntranceId } : {}),
                        ...(Array.isArray(data.user.ownedBubbleIds) ? { ownedBubbleIds: data.user.ownedBubbleIds } : {}),
                        ...(data.user.equippedBubbleId !== undefined ? { equippedBubbleId: data.user.equippedBubbleId } : {}),
                        ...(data.user.vipLevel !== undefined ? { vipLevel: data.user.vipLevel } : {}),
                        ...(data.user.vipExpiresAt !== undefined ? { vipExpiresAt: data.user.vipExpiresAt } : {}),
                        ...(Array.isArray(data.user.ownedVipLevels) ? { ownedVipLevels: data.user.ownedVipLevels } : {}),
                        ...(data.user.familyId !== undefined ? { familyId: data.user.familyId } : {}),
                        ...(data.user.activityStreakDays !== undefined ? { activityStreakDays: data.user.activityStreakDays } : {}),
                        ...(data.user.bestActivityStreakDays !== undefined ? { bestActivityStreakDays: data.user.bestActivityStreakDays } : {}),
                        ...(data.user.totalActiveDays !== undefined ? { totalActiveDays: data.user.totalActiveDays } : {}),
                        ...(data.user.lastActiveDateKey !== undefined ? { lastActiveDateKey: data.user.lastActiveDateKey } : {}),
                        ...(Array.isArray(data.user.activeDateKeys) ? { activeDateKeys: data.user.activeDateKeys } : {}),
                        ...(data.user.giftsSentCount !== undefined ? { giftsSentCount: data.user.giftsSentCount } : {}),
                        ...(data.user.voiceMinutesTotal !== undefined ? { voiceMinutesTotal: data.user.voiceMinutesTotal } : {}),
                        ...(data.user.totalRechargedCoins !== undefined ? { totalRechargedCoins: data.user.totalRechargedCoins } : {}),
                        ...(Array.isArray(data.user.unlockedMedalIds) ? { unlockedMedalIds: data.user.unlockedMedalIds } : {}),
                        ...(data.user.medalUnlockedAt !== undefined ? { medalUnlockedAt: data.user.medalUnlockedAt } : {}),
                        ...(data.user.role !== undefined ? { role: data.user.role } : {}),
                        ...(data.user.adminPermissions !== undefined ? { adminPermissions: data.user.adminPermissions } : {}),
                        ...(data.user.staffGrantedBy !== undefined ? { staffGrantedBy: data.user.staffGrantedBy } : {}),
                        ...(data.user.staffGrantedAt !== undefined ? { staffGrantedAt: data.user.staffGrantedAt } : {}),
                        ...(data.user.staffBadgeId !== undefined ? { staffBadgeId: data.user.staffBadgeId } : {}),
                        ...(Array.isArray(data.user.ownedStaffBadgeIds) ? { ownedStaffBadgeIds: data.user.ownedStaffBadgeIds } : {}),
                        ...(Array.isArray(data.user.ownedStaffFrameIds) ? { ownedStaffFrameIds: data.user.ownedStaffFrameIds } : {}),
                        ...(data.user.isRechargeAgent !== undefined ? { isRechargeAgent: Boolean(data.user.isRechargeAgent) } : {}),
                        ...(data.user.rechargeAgencyBalance !== undefined ? { rechargeAgencyBalance: data.user.rechargeAgencyBalance } : {}),
                        ...(data.user.rechargeAgencyNote !== undefined ? { rechargeAgencyNote: data.user.rechargeAgencyNote } : {}),
                        ...(Array.isArray(data.user.rechargeAgencyLogs) ? { rechargeAgencyLogs: data.user.rechargeAgencyLogs } : {}),
                      }
                    : {};
                  const updated = {
                    ...syncUnifiedBalance(prev, nextBal),
                    ...storePatch,
                    diamonds: nextDiamonds,
                    wealthXp: nextWealthXp,
                    wealthLevel: data.user?.wealthLevel ?? calculateLevelFromXp(nextWealthXp),
                    charismaXp: nextCharismaXp,
                    charismaLevel: data.user?.charismaLevel ?? calculateLevelFromXp(nextCharismaXp),
                    updatedAt: safeTs
                  };
                  userRef.current = updated;
                  saveActiveTabSession(true, updated);
                  if (isIdChange) {
                    roomAudioSfuRef.current?.setSelfUserId(updated.id);
                  }
                  return updated;
                });
              }

              if (!hasPendingSelfWrites || isIdChange) {
                setRegisteredUsers(prev => {
                  const hasNewIdAlready = prev.some(u => u && u.user && String(u.user.id) === newIdStr);
                  let matchedAny = false;
                  const next = prev
                    .filter(u => {
                      if (!u || !u.user) return false;
                      // If ID migrated and both old and new entries exist locally, drop the stale old ID entry
                      if (isIdChange && hasNewIdAlready && String(u.user.id) === prevIdStr) {
                        return false;
                      }
                      return true;
                    })
                    .map(u => {
                      const entryId = String(u.user.id);
                      if (entryId === newIdStr || (isIdChange && entryId === prevIdStr)) {
                        matchedAny = true;
                        const prevTs = Number((u as any)?.updatedAt || (u.user as any)?.updatedAt || 0);
                        const safeTs = Math.max(prevTs, eventTs);
                        const nextBal = typeof data.balance === 'number' ? data.balance : getUnifiedBalance(u.user);
                        const nextDiamonds = typeof data.diamonds === 'number' ? data.diamonds : (u.user.diamonds || 0);
                        const nextWealthXp = typeof data.wealthXp === 'number'
                          ? Math.max(data.wealthXp, u.user.wealthXp || 0)
                          : (u.user.wealthXp || 0);
                        const nextCharismaXp = typeof data.charismaXp === 'number'
                          ? Math.max(data.charismaXp, u.user.charismaXp || 0)
                          : (u.user.charismaXp ?? (u.user.diamonds || 0));
                        const regStorePatch = data.user
                          ? {
                              ...(data.user.id !== undefined ? { id: data.user.id } : {}),
                              ...(data.user.email !== undefined ? { email: data.user.email } : {}),
                              ...(data.user.name !== undefined ? { name: data.user.name } : {}),
                              ...(data.user.avatar !== undefined ? { avatar: data.user.avatar } : {}),
                              ...(data.user.bio !== undefined ? { bio: data.user.bio } : {}),
                              ...(data.user.country !== undefined ? { country: data.user.country } : {}),
                              ...(data.user.gender !== undefined ? { gender: data.user.gender } : {}),
                              ...(data.user.level !== undefined ? { level: data.user.level } : {}),
                              ...(data.user.followers !== undefined ? { followers: data.user.followers } : {}),
                              ...(Array.isArray(data.user.ownedFrameIds) ? { ownedFrameIds: data.user.ownedFrameIds } : {}),
                              ...(data.user.equippedFrameId !== undefined ? { equippedFrameId: data.user.equippedFrameId } : {}),
                              ...(Array.isArray(data.user.ownedEntranceIds) ? { ownedEntranceIds: data.user.ownedEntranceIds } : {}),
                              ...(data.user.equippedEntranceId !== undefined ? { equippedEntranceId: data.user.equippedEntranceId } : {}),
                              ...(Array.isArray(data.user.ownedBubbleIds) ? { ownedBubbleIds: data.user.ownedBubbleIds } : {}),
                              ...(data.user.equippedBubbleId !== undefined ? { equippedBubbleId: data.user.equippedBubbleId } : {}),
                              ...(data.user.vipLevel !== undefined ? { vipLevel: data.user.vipLevel } : {}),
                              ...(data.user.vipExpiresAt !== undefined ? { vipExpiresAt: data.user.vipExpiresAt } : {}),
                              ...(Array.isArray(data.user.ownedVipLevels) ? { ownedVipLevels: data.user.ownedVipLevels } : {}),
                              ...(data.user.familyId !== undefined ? { familyId: data.user.familyId } : {}),
                              ...(data.user.activityStreakDays !== undefined ? { activityStreakDays: data.user.activityStreakDays } : {}),
                              ...(data.user.bestActivityStreakDays !== undefined ? { bestActivityStreakDays: data.user.bestActivityStreakDays } : {}),
                              ...(data.user.totalActiveDays !== undefined ? { totalActiveDays: data.user.totalActiveDays } : {}),
                              ...(data.user.lastActiveDateKey !== undefined ? { lastActiveDateKey: data.user.lastActiveDateKey } : {}),
                              ...(Array.isArray(data.user.activeDateKeys) ? { activeDateKeys: data.user.activeDateKeys } : {}),
                              ...(data.user.giftsSentCount !== undefined ? { giftsSentCount: data.user.giftsSentCount } : {}),
                              ...(data.user.voiceMinutesTotal !== undefined ? { voiceMinutesTotal: data.user.voiceMinutesTotal } : {}),
                              ...(data.user.totalRechargedCoins !== undefined ? { totalRechargedCoins: data.user.totalRechargedCoins } : {}),
                              ...(Array.isArray(data.user.unlockedMedalIds) ? { unlockedMedalIds: data.user.unlockedMedalIds } : {}),
                              ...(data.user.medalUnlockedAt !== undefined ? { medalUnlockedAt: data.user.medalUnlockedAt } : {}),
                              ...(data.user.role !== undefined ? { role: data.user.role } : {}),
                              ...(data.user.adminPermissions !== undefined ? { adminPermissions: data.user.adminPermissions } : {}),
                              ...(data.user.staffGrantedBy !== undefined ? { staffGrantedBy: data.user.staffGrantedBy } : {}),
                              ...(data.user.staffGrantedAt !== undefined ? { staffGrantedAt: data.user.staffGrantedAt } : {}),
                              ...(data.user.staffBadgeId !== undefined ? { staffBadgeId: data.user.staffBadgeId } : {}),
                              ...(Array.isArray(data.user.ownedStaffBadgeIds) ? { ownedStaffBadgeIds: data.user.ownedStaffBadgeIds } : {}),
                              ...(Array.isArray(data.user.ownedStaffFrameIds) ? { ownedStaffFrameIds: data.user.ownedStaffFrameIds } : {}),
                              ...(data.user.isRechargeAgent !== undefined ? { isRechargeAgent: Boolean(data.user.isRechargeAgent) } : {}),
                              ...(data.user.rechargeAgencyBalance !== undefined ? { rechargeAgencyBalance: data.user.rechargeAgencyBalance } : {}),
                              ...(data.user.rechargeAgencyNote !== undefined ? { rechargeAgencyNote: data.user.rechargeAgencyNote } : {}),
                            }
                          : {};
                        return {
                          ...u,
                          ...(data.user?.email ? { email: data.user.email } : {}),
                          updatedAt: safeTs,
                          user: {
                            ...syncUnifiedBalance(u.user, nextBal),
                            ...regStorePatch,
                            diamonds: nextDiamonds,
                            wealthXp: nextWealthXp,
                            wealthLevel: data.user?.wealthLevel ?? calculateLevelFromXp(nextWealthXp),
                            charismaXp: nextCharismaXp,
                            charismaLevel: data.user?.charismaLevel ?? calculateLevelFromXp(nextCharismaXp),
                            updatedAt: safeTs
                          }
                        };
                      }
                      return u;
                    });
                  if (!matchedAny && data.user && data.user.id) {
                    next.push({
                      email: data.user.email || `${data.user.id}@arabvoice.com`,
                      user: { ...data.user, updatedAt: eventTs },
                      updatedAt: eventTs,
                    });
                  }
                  registeredUsersRef.current = next;
                  try { localStorage.setItem('registered_users', JSON.stringify(next)); } catch (_) {}
                  return next;
                });

                if (data.user) {
                  setMockSeatUsers(prevMock => {
                    let changed = false;
                    const nextMock = { ...prevMock };
                    Object.keys(nextMock).forEach(k => {
                      const seatIdx = Number(k);
                      const occ = nextMock[seatIdx];
                      if (occ && (String(occ.id) === newIdStr || (isIdChange && String(occ.id) === prevIdStr))) {
                        nextMock[seatIdx] = { ...occ, ...data.user };
                        changed = true;
                      }
                    });
                    return changed ? nextMock : prevMock;
                  });
                  setSelectedProfileUser(prevSel => {
                    if (!prevSel) return prevSel;
                    if (String(prevSel.id) === newIdStr || (isIdChange && String(prevSel.id) === prevIdStr)) {
                      return { ...prevSel, ...data.user };
                    }
                    return prevSel;
                  });
                }
              }
            }
          }

          else if (data.type === "session-id-migrated") {
            const prevIdStr = data.previousUserId ? String(data.previousUserId) : '';
            const newIdStr = String(data.newUserId || data.user?.id || '');
            const migratedUser = data.user as User | undefined;
            if (migratedUser && newIdStr) {
              const eventTs = Math.max(Number(data.updatedAt || 0), Date.now());
              const curIdStr = userRef.current?.id ? String(userRef.current.id) : '';
              if (curIdStr && (curIdStr === prevIdStr || curIdStr === newIdStr)) {
                if (typeof data.authToken === 'string' && data.authToken) {
                  setAuthToken(data.authToken);
                }
                setUser(prev => {
                  const nextUser: User = { ...prev, ...migratedUser, updatedAt: eventTs } as User;
                  userRef.current = nextUser;
                  saveActiveTabSession(true, nextUser);
                  roomAudioSfuRef.current?.setSelfUserId(nextUser.id);
                  return nextUser;
                });
                if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                  wsRef.current.send(
                    JSON.stringify({
                      type: 'register-user',
                      userId: migratedUser.id,
                      userName: migratedUser.name,
                      userAvatar: migratedUser.avatar,
                      userLevel: migratedUser.level,
                      userCountry: migratedUser.country,
                      equippedFrameId: migratedUser.equippedFrameId ?? null,
                      equippedEntranceId: migratedUser.equippedEntranceId ?? null,
                      authToken: (typeof data.authToken === 'string' && data.authToken) || getAuthToken() || undefined,
                    })
                  );
                }
              }
              setRegisteredUsers(prev => {
                const filtered = prev.filter(
                  entry =>
                    entry?.user &&
                    String(entry.user.id) !== prevIdStr &&
                    String(entry.user.id) !== newIdStr
                );
                const next = [
                  ...filtered,
                  {
                    email: (migratedUser as any).email || `${migratedUser.id}@arabvoice.com`,
                    user: { ...migratedUser, updatedAt: eventTs },
                    updatedAt: eventTs,
                  },
                ];
                registeredUsersRef.current = next;
                try { localStorage.setItem('registered_users', JSON.stringify(next)); } catch (_) {}
                return next;
              });
              setMockSeatUsers(prevMock => {
                let changed = false;
                const nextMock = { ...prevMock };
                Object.keys(nextMock).forEach(k => {
                  const seatIdx = Number(k);
                  const occ = nextMock[seatIdx];
                  if (occ && (String(occ.id) === prevIdStr || String(occ.id) === newIdStr)) {
                    nextMock[seatIdx] = { ...occ, ...migratedUser };
                    changed = true;
                  }
                });
                return changed ? nextMock : prevMock;
              });
              setSelectedProfileUser(prevSel => {
                if (!prevSel) return prevSel;
                if (String(prevSel.id) === prevIdStr || String(prevSel.id) === newIdStr) {
                  return { ...prevSel, ...migratedUser };
                }
                return prevSel;
              });
            }
          }

          else if (data.type === "user-deleted") {
            const deletedIdStr = data.userId !== undefined && data.userId !== null ? String(data.userId) : '';
            if (deletedIdStr) {
              setRegisteredUsers(prev => {
                const next = prev.filter(entry => entry?.user && String(entry.user.id) !== deletedIdStr);
                if (next.length === prev.length) return prev;
                registeredUsersRef.current = next;
                try { localStorage.setItem('registered_users', JSON.stringify(next)); } catch (_) {}
                return next;
              });
              setMockSeatUsers(prevMock => {
                let changed = false;
                const nextMock = { ...prevMock };
                Object.keys(nextMock).forEach(k => {
                  const seatIdx = Number(k);
                  if (nextMock[seatIdx] && String(nextMock[seatIdx].id) === deletedIdStr) {
                    delete nextMock[seatIdx];
                    changed = true;
                  }
                });
                return changed ? nextMock : prevMock;
              });
              setSelectedProfileUser(prevSel => (prevSel && String(prevSel.id) === deletedIdStr ? null : prevSel));
            }
          }

          else if (data.type === "agency-updated") {
            const eventTs = Math.max(Number(data.updatedAt || 0), Date.now());
            const agUser = data.user as User | undefined;
            if (agUser && agUser.id) {
              const targetIdStr = String(agUser.id);
              if (String(userRef.current?.id) === targetIdStr) {
                setUser((prev) => {
                  const nextUser: User = {
                    ...prev,
                    isRechargeAgent: Boolean(agUser.isRechargeAgent),
                    rechargeAgencyBalance: Math.max(0, Math.floor(Number(agUser.rechargeAgencyBalance) || 0)),
                    ...(agUser.rechargeAgencyNote !== undefined ? { rechargeAgencyNote: agUser.rechargeAgencyNote } : {}),
                    ...(Array.isArray(agUser.rechargeAgencyLogs) ? { rechargeAgencyLogs: agUser.rechargeAgencyLogs } : {}),
                    updatedAt: eventTs,
                  };
                  userRef.current = nextUser;
                  try { localStorage.setItem('current_user', JSON.stringify(nextUser)); } catch (_) {}
                  return nextUser;
                });
              }
              setRegisteredUsers((prev) => {
                const next = prev.map((entry) =>
                  entry?.user && String(entry.user.id) === targetIdStr
                    ? {
                        ...entry,
                        updatedAt: eventTs,
                        user: {
                          ...entry.user,
                          isRechargeAgent: Boolean(agUser.isRechargeAgent),
                          rechargeAgencyBalance: Math.max(0, Math.floor(Number(agUser.rechargeAgencyBalance) || 0)),
                          ...(agUser.rechargeAgencyNote !== undefined ? { rechargeAgencyNote: agUser.rechargeAgencyNote } : {}),
                          updatedAt: eventTs,
                        },
                      }
                    : entry
                );
                registeredUsersRef.current = next;
                try { localStorage.setItem('registered_users', JSON.stringify(next)); } catch (_) {}
                return next;
              });
            }
          }

          else if (data.type === "staff-updated") {
            const eventTs = Math.max(Number(data.updatedAt || 0), Date.now());
            const updatedStaffUser = data.user as User | undefined;
            if (updatedStaffUser && updatedStaffUser.id) {
              const targetIdStr = String(updatedStaffUser.id);
              if (String(userRef.current?.id) === targetIdStr) {
                setUser(prev => {
                  const nextUser: User = {
                    ...prev,
                    role: updatedStaffUser.role,
                    adminPermissions: updatedStaffUser.adminPermissions,
                    staffGrantedBy: updatedStaffUser.staffGrantedBy,
                    staffGrantedAt: updatedStaffUser.staffGrantedAt,
                    staffBadgeId: updatedStaffUser.staffBadgeId,
                    ownedStaffBadgeIds: updatedStaffUser.ownedStaffBadgeIds,
                    ownedStaffFrameIds: updatedStaffUser.ownedStaffFrameIds,
                    ownedFrameIds: updatedStaffUser.ownedFrameIds,
                    equippedFrameId: updatedStaffUser.equippedFrameId,
                    updatedAt: eventTs,
                  };
                  userRef.current = nextUser;
                  try { localStorage.setItem('current_user', JSON.stringify(nextUser)); } catch (_) {}
                  if (!canAccessStaffDashboard(nextUser)) {
                    setOwnerPanelServerVerified(false);
                    setShowOwnerPanel(false);
                  }
                  return nextUser;
                });
              }

              setRegisteredUsers(prev => {
                const next = prev.map(entry =>
                  entry?.user && String(entry.user.id) === targetIdStr
                    ? { ...entry, updatedAt: eventTs, user: { ...entry.user, ...updatedStaffUser, updatedAt: eventTs } }
                    : entry
                );
                registeredUsersRef.current = next;
                try { localStorage.setItem('registered_users', JSON.stringify(next)); } catch (_) {}
                return next;
              });

              setMockSeatUsers(prevMock => {
                let changed = false;
                const nextMock = { ...prevMock };
                Object.keys(nextMock).forEach(k => {
                  const key = Number(k);
                  if (nextMock[key] && String(nextMock[key].id) === targetIdStr) {
                    changed = true;
                    nextMock[key] = {
                      ...nextMock[key],
                      role: updatedStaffUser.role,
                      staffBadgeId: updatedStaffUser.staffBadgeId,
                      ownedStaffBadgeIds: updatedStaffUser.ownedStaffBadgeIds,
                      equippedFrameId: updatedStaffUser.equippedFrameId,
                    };
                  }
                });
                return changed ? nextMock : prevMock;
              });
            }
          }

          else if (data.type === "bans-updated") {
            if (Array.isArray(data.bannedUsers)) {
              setBannedUsers(data.bannedUsers);
              try { localStorage.setItem('banned_users', JSON.stringify(data.bannedUsers)); } catch (_) {}
            }
            if (Array.isArray(data.bannedDevices)) {
              setBannedDevices(data.bannedDevices);
              try { localStorage.setItem('banned_devices', JSON.stringify(data.bannedDevices)); } catch (_) {}
            }
          }

          else if (data.type === "user-follow-updated") {
            const eventTs = Math.max(Number(data.updatedAt || 0), Date.now());
            const followerIdNum = Number(data.followerId);
            const targetIdNum = Number(data.targetUserId);
            const selfIdNum = Number(userRef.current?.id || 0);

            if (data.followerUser || data.targetUser) {
              setRegisteredUsers(prev => {
                const next = prev.map(entry => {
                  if (!entry?.user) return entry;
                  const uid = Number(entry.user.id);
                  if (data.followerUser && uid === followerIdNum) {
                    return { ...entry, updatedAt: eventTs, user: { ...entry.user, ...data.followerUser, updatedAt: eventTs } };
                  }
                  if (data.targetUser && uid === targetIdNum) {
                    return { ...entry, updatedAt: eventTs, user: { ...entry.user, ...data.targetUser, updatedAt: eventTs } };
                  }
                  return entry;
                });
                registeredUsersRef.current = next;
                try { localStorage.setItem('registered_users', JSON.stringify(next)); } catch (_) {}
                return next;
              });
            }

            if (selfIdNum && (selfIdNum === followerIdNum || selfIdNum === targetIdNum)) {
              setUser(prev => {
                if (!prev) return prev;
                let patch: Partial<User> = {};
                if (selfIdNum === followerIdNum && data.followerUser) {
                  patch = {
                    followingIds: Array.isArray(data.followerUser.followingIds) ? data.followerUser.followingIds : prev.followingIds,
                    updatedAt: eventTs
                  };
                } else if (selfIdNum === targetIdNum && data.targetUser) {
                  patch = {
                    followerIds: Array.isArray(data.targetUser.followerIds) ? data.targetUser.followerIds : prev.followerIds,
                    followers: typeof data.targetUser.followers === 'number' ? data.targetUser.followers : prev.followers,
                    updatedAt: eventTs
                  };
                }
                const updated = { ...prev, ...patch };
                userRef.current = updated;
                try { localStorage.setItem('current_user', JSON.stringify(updated)); } catch (_) {}
                return updated;
              });
              if (selfIdNum === followerIdNum && data.followerUser && Array.isArray(data.followerUser.followingIds)) {
                const authFollowing = data.followerUser.followingIds.map(Number);
                setFollowedUserIds(authFollowing);
                try { localStorage.setItem('followed_user_ids', JSON.stringify(authFollowing)); } catch (_) {}
              }
            }

            if (data.targetUser) {
              setMockSeatUsers(prevMock => {
                const res = { ...prevMock };
                let changed = false;
                Object.keys(res).forEach(k => {
                  const key = Number(k);
                  if (res[key] && Number(res[key].id) === targetIdNum) {
                    changed = true;
                    res[key] = {
                      ...res[key],
                      followers: data.targetUser.followers,
                      followerIds: data.targetUser.followerIds
                    };
                  }
                });
                return changed ? res : prevMock;
              });
              setSelectedProfileUser(prev => {
                if (prev && Number(prev.id) === targetIdNum) {
                  return {
                    ...prev,
                    followers: data.targetUser.followers,
                    followerIds: data.targetUser.followerIds
                  };
                }
                return prev;
              });
            }
          }

          else if (data.type === "private-message-received") {
            console.log("[WebSocket] Received real-time private message:", data);
            const { fromUserId, toUserId, message, senderUser, otherUser } = data;
            const fromId = Number(fromUserId);
            const toId = Number(toUserId);
            const selfNum = Number(userRef.current?.id || 0);
            const isSentBySelf = selfNum > 0 && fromId === selfNum;
            const peerId = isSentBySelf ? toId : fromId;
            const peerInfo = isSentBySelf ? otherUser : senderUser;
            if (peerId && message) {
              setPrivateChats(prev => {
                const existing = prev[peerId] || {
                  otherUser: peerInfo || {
                    id: peerId,
                    name: `مستخدم ${peerId}`,
                    avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=150&h=150&auto=format&fit=crop',
                    level: 1,
                    country: 'الوطن العربي 🌍'
                  },
                  messages: [],
                  unreadCount: 0
                };
                if (existing.messages.some((m: any) => m.id === message.id)) {
                  return prev;
                }
                const isCurrentlyOpen = activeDmUserIdRef.current === peerId;
                return {
                  ...prev,
                  [peerId]: {
                    ...existing,
                    otherUser: peerInfo || existing.otherUser,
                    messages: [...existing.messages, message],
                    unreadCount: isSentBySelf || isCurrentlyOpen ? 0 : ((existing.unreadCount || 0) + 1)
                  }
                };
              });
            }
          }

          else if (data.type === "relationship-invite-updated") {
            if (data.requestId && data.status) {
              applyInviteStatusToPrivateChats(String(data.requestId), data.status);
            }
          }

          else if (data.type === "private-lucky-bag-updated") {
            if (data.bagId && data.bag) {
              applyPrivateLuckyBagStatusUpdate(String(data.bagId), data.bag);
            }
          }

          else if (data.type === "families-updated" || data.type === "relationships-updated") {
            const isComboBurst = Date.now() - lastComboTapAtRef.current < 1100;
            if (isComboBurst) {
              if (data.type === "families-updated" && Array.isArray(data.families)) {
                pendingSocialUpdatesRef.current.families = data.families;
              }
              if (data.type === "relationships-updated") {
                if (Array.isArray(data.relationships)) pendingSocialUpdatesRef.current.relationships = data.relationships;
                if (Array.isArray(data.relationshipRequests)) pendingSocialUpdatesRef.current.relationshipRequests = data.relationshipRequests;
              }
              if (!comboSocialFlushTimerRef.current) {
                comboSocialFlushTimerRef.current = setTimeout(() => {
                  comboSocialFlushTimerRef.current = null;
                  const p = pendingSocialUpdatesRef.current;
                  pendingSocialUpdatesRef.current = {};
                  if (p.families) setFamilies(p.families);
                  if (p.relationships) setRelationships(p.relationships);
                  if (p.relationshipRequests) setRelationshipRequests(p.relationshipRequests);
                }, 550);
              }
            } else {
              if (data.type === "families-updated" && Array.isArray(data.families)) {
                setFamilies(data.families);
              } else if (data.type === "relationships-updated") {
                if (Array.isArray(data.relationships)) {
                  setRelationships(data.relationships);
                }
                if (Array.isArray(data.relationshipRequests)) {
                  setRelationshipRequests(data.relationshipRequests);
                }
              }
            }
          }

          else if (data.type === "force-mic-mute") {
            const targetRoomId = data.roomId ? String(data.roomId) : '';
            if (!curRoom || !targetRoomId || String(curRoom.id) === targetRoomId) {
              const tIdStr = String(data.targetUserId ?? '');
              const isMutedNow = Boolean(data.muted);
              setMutedUserIds(prev => {
                if (isMutedNow) return prev.includes(tIdStr) ? prev : [...prev, tIdStr];
                return prev.filter(id => id !== tIdStr);
              });
              if (tIdStr === curUserId) {
                if (isMutedNow) {
                  isMicOnRef.current = false;
                  setIsMicOn(false);
                  isSpeakingRef.current = false;
                  setIsSpeaking(false);
                }
              }
            }
          }

          else if (data.type === "kicked-from-room") {
            const tIdStr = String(data.targetUserId ?? '');
            const targetRoomId = data.roomId ? String(data.roomId) : '';
            if (tIdStr === curUserId && (!curRoom || !targetRoomId || String(curRoom.id) === targetRoomId)) {
              handleExitRoom();
              setRoomLockError(data.reason || 'تم طردك مؤقتاً من الغرفة بقرار إدارة الغرفة 🛡️');
            }
          }

          else if (data.type === "seat-kicked") {
            const tIdStr = String(data.userId ?? '');
            const targetRoomId = data.roomId ? String(data.roomId) : '';
            const kickedSeatNum = data.seatNum !== undefined && data.seatNum !== null ? Number(data.seatNum) : null;
            if (curRoom && (!targetRoomId || String(curRoom.id) === targetRoomId) && tIdStr === curUserId) {
              lastSeatChangeTimeRef.current = Date.now();
              currentSeatRef.current = null;
              setCurrentSeat(null);
              isMicOnRef.current = false;
              setIsMicOn(false);
              isSpeakingRef.current = false;
              setIsSpeaking(false);
              setMockSeatUsers(prev => {
                const copy = { ...prev };
                if (kickedSeatNum !== null && !isNaN(kickedSeatNum)) delete copy[kickedSeatNum];
                Object.keys(copy).forEach(k => {
                  if (copy[Number(k)] && String(copy[Number(k)].id) === curUserId) {
                    delete copy[Number(k)];
                  }
                });
                return copy;
              });
              setSeatCharms(prev => {
                const copy = { ...prev };
                if (kickedSeatNum !== null && !isNaN(kickedSeatNum)) delete copy[kickedSeatNum];
                return copy;
              });
            }
          }

          else if (data.type === "seat-invite-received") {
            if (String(data.targetUserId ?? '') === curUserId) {
              const curU = userRef.current || user;
              setCurrentInvitation({
                id: data.id || `inv-${Date.now()}`,
                senderName: data.senderName || 'المضيف',
                roomId: data.roomId,
                roomName: data.roomName || curRoom?.name || 'الغرفة الصوتية',
                seatNum: Number(data.seatNum || 1),
                candidate: {
                  id: curU.id,
                  name: curU.name,
                  avatar: curU.avatar,
                  level: curU.level,
                  country: curU.country || 'الوطن العربي 🌍'
                }
              });
            }
          }

          else if (data.type === "seat-invite-responded") {
            // Seat state already syncs directly via WebSocket
          }

          else if (data.type === "room-group-game-updated") {
            if (curRoom && String(data.roomId) === String(curRoom.id)) {
              const nextG = data.game || null;
              setActiveGroupGame((prev) => {
                if (!nextG) return null;
                if (prev && prev.id === nextG.id && prev.status === nextG.status) {
                  const prevSeq = prev.lastEvent?.seq || 0;
                  const nextSeq = nextG.lastEvent?.seq || 0;
                  if (nextSeq < prevSeq) return prev;
                  if (nextSeq === prevSeq && (nextG.updatedAt || 0) < (prev.updatedAt || 0)) return prev;
                }
                return nextG;
              });
              if (!nextG || nextG.kind !== 'ludo') {
                setIsLudoModalOpen(false);
              }
            }
          }

          else if (data.type === "notification:new" && data.notification) {
            setNotifications((prev) => {
              if (prev.some((n) => n.id === data.notification.id)) return prev;
              return [data.notification, ...prev].slice(0, 80);
            });
            if (
              browserNotifyEnabledRef.current &&
              typeof Notification !== "undefined" &&
              Notification.permission === "granted"
            ) {
              try {
                new Notification(data.notification.title || "إشعار جديد", {
                  body: data.notification.body || "",
                });
              } catch {}
            }
          }

          else if (data.type === "moments-updated" && data.post) {
            setMoments((prev) => {
              const idx = prev.findIndex((p) => p.id === data.post.id);
              if (idx >= 0) {
                const next = [...prev];
                next[idx] = data.post;
                return next;
              }
              return [data.post, ...prev];
            });
          }

          else if (data.type === "moments-deleted" && data.postId) {
            setMoments((prev) => prev.filter((p) => p.id !== String(data.postId)));
          }

          else if (data.type === "dm-typing") {
            const fromUid = Number(data.fromUserId);
            if (fromUid > 0) {
              const exp = data.isTyping === false ? 0 : Date.now() + 3200;
              setDmTypingByUserId((prev) => ({ ...prev, [fromUid]: exp }));
              if (exp > 0) {
                window.setTimeout(() => {
                  setDmTypingByUserId((prev) => {
                    if ((prev[fromUid] || 0) > Date.now()) return prev;
                    if (!prev[fromUid]) return prev;
                    return { ...prev, [fromUid]: 0 };
                  });
                }, 3350);
              }
            }
          }

          else if (data.type === "dm-read") {
            const readerId = Number(data.readerId || data.byUserId);
            const selfNum = Number(userRef.current?.id || 0);
            if (readerId > 0 && selfNum > 0) {
              setPrivateChats((prev) => {
                const chat = prev[readerId];
                if (!chat) return prev;
                let changed = false;
                const nextMsgs = chat.messages.map((m: any) => {
                  if (Number(m.senderId) === selfNum && !m.isRead) {
                    changed = true;
                    return { ...m, isRead: true };
                  }
                  return m;
                });
                if (!changed) return prev;
                return { ...prev, [readerId]: { ...chat, messages: nextMsgs } };
              });
            }
          }

          else if (data.type === "dm-call-signal") {
            const fromUid = Number(data.fromUserId);
            const action = String(data.action || "");
            const selfNum = Number(userRef.current?.id || 0);
            if (!fromUid || fromUid === selfNum) return;

            if (action === "ring") {
              if (activePrivateCallRef.current) {
                sendDmCallSignal(fromUid, { action: "reject" });
                return;
              }
              const blockedSet = new Set((userRef.current?.blockedUserIds || []).map(Number));
              if (blockedSet.has(fromUid)) {
                sendDmCallSignal(fromUid, { action: "reject" });
                return;
              }
              setActivePrivateCall({
                peerId: fromUid,
                peerName: data.fromName || `عضو #${fromUid}`,
                peerAvatar: data.fromAvatar || "",
                status: "incoming",
                isMuted: false,
                elapsedSec: 0,
              });
              dmCallRingStopRef.current = startRingtoneLoop();
            } else if (action === "accept") {
              const curCall = activePrivateCallRef.current;
              if (!curCall || curCall.peerId !== fromUid) return;
              if (dmCallRingStopRef.current) {
                try { dmCallRingStopRef.current(); } catch {}
                dmCallRingStopRef.current = null;
              }
              setActivePrivateCall((prev) =>
                prev ? { ...prev, status: "connected", startedAt: Date.now() } : prev
              );
              const pc = createDmCallPeerConnection(fromUid, (p) => sendDmCallSignal(fromUid, p));
              pc.createOffer()
                .then((offer) => pc.setLocalDescription(offer).then(() => offer))
                .then((offer) => sendDmCallSignal(fromUid, { action: "offer", signal: offer }))
                .catch(() => {});
            } else if (action === "offer" && data.signal) {
              const pc = createDmCallPeerConnection(fromUid, (p) => sendDmCallSignal(fromUid, p));
              pc.setRemoteDescription(new RTCSessionDescription(data.signal))
                .then(() => pc.createAnswer())
                .then((ans) => pc.setLocalDescription(ans).then(() => ans))
                .then((ans) => {
                  sendDmCallSignal(fromUid, { action: "answer", signal: ans });
                  dmCallPendingCandidatesRef.current.forEach((cand) => {
                    pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
                  });
                  dmCallPendingCandidatesRef.current = [];
                })
                .catch(() => {});
            } else if (action === "answer" && data.signal) {
              const pc = dmCallPcRef.current;
              if (pc) {
                pc.setRemoteDescription(new RTCSessionDescription(data.signal))
                  .then(() => {
                    dmCallPendingCandidatesRef.current.forEach((cand) => {
                      pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
                    });
                    dmCallPendingCandidatesRef.current = [];
                  })
                  .catch(() => {});
              }
            } else if (action === "candidate" && data.candidate) {
              const pc = dmCallPcRef.current;
              if (pc && pc.remoteDescription) {
                pc.addIceCandidate(new RTCIceCandidate(data.candidate)).catch(() => {});
              } else {
                dmCallPendingCandidatesRef.current.push(data.candidate);
              }
            } else if (action === "reject" || action === "hangup") {
              if (activePrivateCallRef.current?.peerId === fromUid) {
                cleanupPrivateVoiceCall();
                dispatchAppToast(action === "reject" ? "تم رفض المكالمة" : "انتهت المكالمة الصوتية", "info");
              }
            }
          }

        } catch (err) {
          console.error("[WebSocket signal message error]", err);
        }
      };

      socket.onerror = (e) => {
        console.warn("[WebSocket] Connection attempt failed or interrupted:", e);
      };

      socket.onclose = () => {
        if (isDisposed) return;
        if (reconnectTimer) {
          clearTimeout(reconnectTimer);
          reconnectTimer = null;
        }
        if (isBrowserOffline() || !isOnlineRef.current) {
          return;
        }
        const delayMs = Math.min(8000, 500 * Math.pow(2, reconnectAttempt));
        reconnectAttempt = Math.min(reconnectAttempt + 1, 4);
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          if (!isDisposed && !isBrowserOffline() && isOnlineRef.current) {
            try {
              attachSocket(new WebSocket(wsUrl));
            } catch (_) {}
          }
        }, delayMs);
      };
    };

    const connectSocketIfOnline = () => {
      if (isDisposed || isBrowserOffline() || !isOnlineRef.current) return;
      const existing = wsRef.current;
      if (existing && (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)) {
        return;
      }
      try {
        attachSocket(new WebSocket(wsUrl));
      } catch (_) {}
    };

    connectSocketIfOnline();

    // Keep WebSocket alive & auto-recover after mobile backgrounding / tab switches (only when online)
    wsHeartbeatTimer = setInterval(() => {
      if (isDisposed || isBrowserOffline() || !isOnlineRef.current) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const sock = wsRef.current;
      if (sock && sock.readyState === WebSocket.OPEN) {
        try {
          sock.send(JSON.stringify({
            type: "heartbeat",
            roomId: activeRoomRef.current?.id || "",
            userId: userRef.current?.id || user.id
          }));
        } catch (_) {}
      } else if (!sock || sock.readyState === WebSocket.CLOSED) {
        if (reconnectTimer) {
          clearTimeout(reconnectTimer);
          reconnectTimer = null;
        }
        connectSocketIfOnline();
      }
    }, 10000);

    const handleOfflinePause = () => {
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      const sock = wsRef.current;
      if (sock) {
        try { sock.close(); } catch (_) {}
        wsRef.current = null;
      }
    };

    const handleVisibilityOrOnline = () => {
      if (isDisposed || isBrowserOffline() || !isOnlineRef.current) return;
      if (document.visibilityState === 'hidden') return;
      reconnectAttempt = 0;
      const sock = wsRef.current;
      const curUser = userRef.current || user;
      if (!sock || sock.readyState === WebSocket.CLOSED || sock.readyState === WebSocket.CLOSING) {
        if (reconnectTimer) {
          clearTimeout(reconnectTimer);
          reconnectTimer = null;
        }
        connectSocketIfOnline();
      } else if (sock.readyState === WebSocket.OPEN && curUser?.id) {
        try {
          sock.send(JSON.stringify({
            type: "heartbeat",
            roomId: activeRoomRef.current?.id || "",
            userId: curUser.id
          }));
          if (activeRoomRef.current) {
            sock.send(JSON.stringify({
              type: "join",
              roomId: activeRoomRef.current.id,
              userId: curUser.id,
              userName: curUser.name,
              userAvatar: curUser.avatar,
              userLevel: curUser.level,
              userCountry: curUser.country,
              equippedFrameId: curUser.equippedFrameId ?? null,
              equippedEntranceId: curUser.equippedEntranceId ?? null,
              isReconnect: true,
              ...(typeof opusWebCodecsSupportedRef.current === 'boolean'
                ? { supportsOpusWebCodecs: opusWebCodecsSupportedRef.current }
                : {})
            }));
          }
        } catch (_) {}
      }
      // Also refresh authoritative room state & audio membership via HTTP when resuming/reconnecting
      const liveRoom = activeRoomRef.current;
      const nowMs = Date.now();
      if (
        liveRoom?.id &&
        curUser?.id &&
        !roomReconnectSyncInFlightRef.current &&
        nowMs - lastRoomRecoverySyncAtRef.current > 4000
      ) {
        roomReconnectSyncInFlightRef.current = true;
        lastRoomRecoverySyncAtRef.current = nowMs;
        fetchWithTimeout(`/api/rooms/${liveRoom.id}/join`, {
          method: 'POST',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user: curUser,
            roomMeta: { background: liveRoom.background },
            triggerEntrance: false,
            isReconnect: true,
            isMinimized: isRoomMinimizedRef.current,
            ...(activeRoomSessionIdRef.current ? { sessionId: activeRoomSessionIdRef.current } : {}),
          }),
        }, 8000)
          .then(async (res) => {
            if (isDisposed || !activeRoomRef.current || String(activeRoomRef.current.id) !== String(liveRoom.id)) return;
            if (res.status === 404) {
              clearStoredRoomSession();
              activeRoomSessionIdRef.current = undefined;
              activeRoomRef.current = null;
              setActiveRoom(null);
              dispatchAppToast('الغرفة السابقة لم تعد موجودة أو تم حذفها', 'info');
              return;
            }
            if (!res.ok) return;
            const data = await res.json().catch(() => null);
            if (!data || isDisposed) return;
            if (data.sessionId) activeRoomSessionIdRef.current = String(data.sessionId);
            if (data.detail) {
              applyAuthoritativeSeatState(
                liveRoom.id,
                {
                  seq: Number(data.seq ?? data.detail.seatSeq ?? 0),
                  seatOccupants: data.detail.seatOccupants,
                  lockedSeats: data.detail.lockedSeats,
                  seatCharms: data.detail.seatCharms,
                },
                { skipIfInFlight: seatActionInFlightRef.current }
              );
              applyRoomDetailExtras(data.detail, data.serverNow);
            }
            if (Array.isArray(data.participants)) {
              setRoomParticipants(data.participants);
            }
            if (data.roomCounts && typeof data.roomCounts === 'object') {
              setLiveRoomCounts(prev => (isSameCounts(prev, data.roomCounts) ? prev : data.roomCounts));
            }
          })
          .catch(() => {})
          .finally(() => {
            roomReconnectSyncInFlightRef.current = false;
          });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrOnline);
    window.addEventListener('focus', handleVisibilityOrOnline);
    window.addEventListener('online', handleVisibilityOrOnline);
    window.addEventListener('lion-reconnected', handleVisibilityOrOnline);
    window.addEventListener('offline', handleOfflinePause);
    window.addEventListener('lion-offline', handleOfflinePause);

    return () => {
      isDisposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsHeartbeatTimer) clearInterval(wsHeartbeatTimer);
      document.removeEventListener('visibilitychange', handleVisibilityOrOnline);
      window.removeEventListener('focus', handleVisibilityOrOnline);
      window.removeEventListener('online', handleVisibilityOrOnline);
      window.removeEventListener('lion-reconnected', handleVisibilityOrOnline);
      window.removeEventListener('offline', handleOfflinePause);
      window.removeEventListener('lion-offline', handleOfflinePause);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      roomAudioSfuRef.current?.stopPublishing();
      roomAudioSfuRef.current?.clearAllSpeakers();
      setRemoteSpeakingUsers({});
    };
  }, [isLoggedIn, user?.id]);

  const [seatReactions, setSeatReactions] = useState<Record<number, { id: string; svg: string; staticSvg?: string; duration: number; triggerKey: string; isGiftReaction?: boolean }>>({});
  const seatReactionTimersRef = useRef<Record<number, ReturnType<typeof setTimeout>>>({});
  const triggerLocalSeatReaction = (seatNum: number, reaction: any) => {
    if (!reaction?.svg) return;
    const duration = Number(reaction.duration) || 3800;
    const triggerKey = String(reaction.triggerKey || reaction.timestamp || Date.now());
    setSeatReactions(prev => {
      if (prev[seatNum]?.triggerKey === triggerKey) return prev;
      return {
        ...prev,
        [seatNum]: {
          id: String(reaction.id || 'rx'),
          svg: reaction.svg,
          staticSvg: typeof reaction.staticSvg === 'string' ? reaction.staticSvg : undefined,
          duration,
          triggerKey,
          isGiftReaction: Boolean(reaction.isGiftReaction)
        }
      };
    });
    if (seatReactionTimersRef.current[seatNum]) {
      clearTimeout(seatReactionTimersRef.current[seatNum]);
    }
    seatReactionTimersRef.current[seatNum] = setTimeout(() => {
      setSeatReactions(prev => {
        if (prev[seatNum]?.triggerKey !== triggerKey) return prev;
        const next = { ...prev };
        delete next[seatNum];
        return next;
      });
      delete seatReactionTimersRef.current[seatNum];
    }, duration);
  };
  useEffect(() => {
    return () => {
      Object.values(seatReactionTimersRef.current).forEach(clearTimeout);
    };
  }, []);

  const launchGiftFlightAnimation = (
    giftId: string,
    quantity: number,
    targetRecipient: { id: number | string; name: string; avatar?: string } | 'all',
    effectType: GiftEffectType = 'none',
    isLiteFlight: boolean = false,
    senderId?: number | string
  ) => {
    if (isLiteFlight) {
      const nowMs = Date.now();
      if (nowMs - lastLiteFlightAtRef.current < 140) {
        return;
      }
      lastLiteFlightAtRef.current = nowMs;
    }

    if (!activeRoomRef.current || isRoomMinimizedRef.current) return;

    const runLaunch = () => {
      if (!activeRoomRef.current || isRoomMinimizedRef.current) return;
      const nowMs = Date.now();
      const currentRoomId = activeRoomRef.current?.id ?? null;

      const findSeatForUser = (targetId: number | string): number | null => {
        if (userRef.current?.id && String(targetId) === String(userRef.current.id) && currentSeatRef.current !== null) {
          return currentSeatRef.current;
        }
        for (const [seatKey, occ] of Object.entries(mockSeatUsersRef.current || {})) {
          if (occ && String(occ.id) === String(targetId)) {
            return Number(seatKey);
          }
        }
        return null;
      };

      const readFreshLayout = () => {
        const containerEl = appContainerRef.current;
        const containerRect = containerEl?.getBoundingClientRect();
        const hasContainer = Boolean(containerEl && containerRect && containerRect.width > 0 && containerRect.height > 0);
        const originX = hasContainer ? containerRect!.left + (containerEl?.clientLeft || 0) : 0;
        const originY = hasContainer ? containerRect!.top + (containerEl?.clientTop || 0) : 0;
        const containerWidth = hasContainer ? (containerEl!.clientWidth || containerRect!.width) : window.innerWidth;
        const containerHeight = hasContainer ? (containerEl!.clientHeight || containerRect!.height) : window.innerHeight;
        const startX = containerWidth / 2;
        const startY = containerHeight * 0.48;
        const fallbackX = hasContainer ? 125 : window.innerWidth * 0.35;
        const fallbackY = 36;

        const getValidCenter = (el: HTMLElement | null | undefined) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          if (r.width <= 0 || r.height <= 0) return null;
          return { x: r.left + r.width / 2 - originX, y: r.top + r.height / 2 - originY };
        };

        const seatCenters: Record<number, { x: number; y: number }> = {};
        Object.entries(seatElementRefs.current || {}).forEach(([seatKey, el]) => {
          const center = getValidCenter(el);
          if (center) seatCenters[Number(seatKey)] = center;
        });

        const btnCenter = getValidCenter(roomParticipantsBtnRef.current);
        return { ts: nowMs, roomId: currentRoomId, startX, startY, fallbackX, fallbackY, seatCenters, btnCenter };
      };

      let layout = comboFlightLayoutCacheRef.current;
      if (
        !isLiteFlight ||
        !layout ||
        String(layout.roomId) !== String(currentRoomId) ||
        nowMs - layout.ts >= 3000
      ) {
        layout = readFreshLayout();
        comboFlightLayoutCacheRef.current = layout;
      }

      const { startX, startY, fallbackX, fallbackY, seatCenters, btnCenter } = layout;

      const spawnSingleTrajectory = (
        endX: number,
        endY: number,
        delayMs: number
      ) => {
        const flightId = `gf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

        const pushFlight = () => {
          if (!activeRoomRef.current || isRoomMinimizedRef.current) return;
          pushRoomFlyingGiftHud(
            { id: flightId, giftId, startX, startY, endX, endY, effectType, isLite: isLiteFlight },
            isLiteFlight
          );
        };

        if (delayMs <= 0) {
          pushFlight();
        } else {
          setTimeout(pushFlight, delayMs);
        }
      };

      const targets: Array<{ x: number; y: number; seatNum: number | null; isTopBtn: boolean }> = [];

      if (targetRecipient === 'all') {
        const senderStr = senderId !== undefined && senderId !== null ? String(senderId).trim() : '';
        const occupiedSeats = new Map<number, string>();
        if (currentSeatRef.current !== null) {
          occupiedSeats.set(currentSeatRef.current, userRef.current?.id ? String(userRef.current.id) : '');
        }
        Object.entries(mockSeatUsersRef.current || {}).forEach(([k, occ]: [string, any]) => {
          if (occ) occupiedSeats.set(Number(k), occ.id !== undefined ? String(occ.id) : '');
        });

        const allSeatedTargets: Array<{ x: number; y: number; seatNum: number | null; isTopBtn: boolean }> = [];
        const nonSenderTargets: Array<{ x: number; y: number; seatNum: number | null; isTopBtn: boolean }> = [];

        Array.from(occupiedSeats.entries())
          .sort((a, b) => a[0] - b[0])
          .forEach(([seatNum, occId]) => {
            const center = seatCenters[seatNum];
            if (center) {
              const targetItem = { x: center.x, y: center.y, seatNum, isTopBtn: false };
              allSeatedTargets.push(targetItem);
              if (!senderStr || occId !== senderStr) {
                nonSenderTargets.push(targetItem);
              }
            }
          });

        targets.push(...(nonSenderTargets.length > 0 ? nonSenderTargets : allSeatedTargets));

        if (targets.length === 0 && btnCenter) {
          targets.push({ x: btnCenter.x, y: btnCenter.y, seatNum: null, isTopBtn: true });
        }
      } else {
        const targetSeatNum = findSeatForUser(targetRecipient.id);
        const seatCenter = targetSeatNum !== null ? seatCenters[targetSeatNum] : null;
        if (seatCenter && targetSeatNum !== null) {
          targets.push({ x: seatCenter.x, y: seatCenter.y, seatNum: targetSeatNum, isTopBtn: false });
        } else if (btnCenter) {
          targets.push({ x: btnCenter.x, y: btnCenter.y, seatNum: null, isTopBtn: true });
        }
      }

      if (targets.length === 0) {
        targets.push({ x: fallbackX, y: fallbackY, seatNum: null, isTopBtn: true });
      }

      // Burst simultaneously from center and fan out to EVERY mic recipient at once (no one-by-one stagger)
      if (targetRecipient === 'all' || targets.length > 1) {
        const batchSeed = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const count = targets.length;
        const burstItems = targets.map((t, idx) => {
          const fanOffsetX = count > 1 ? Math.round((idx - (count - 1) / 2) * 14) : 0;
          return {
            id: `gf-${batchSeed}-${idx}`,
            giftId,
            startX,
            startY,
            endX: t.x,
            endY: t.y,
            fanOffsetX,
            isBurst: count > 1,
            effectType,
            isLite: isLiteFlight || count > 3,
          };
        });
        pushRoomFlyingGiftsBatchHud(burstItems, isLiteFlight || count > 3);
        return;
      }

      if (isLiteFlight) {
        spawnSingleTrajectory(targets[0].x, targets[0].y, 0);
        return;
      }

      const particleCount = Math.min(3, Math.max(1, quantity));
      const dest = targets[0];
      for (let i = 0; i < particleCount; i++) {
        spawnSingleTrajectory(dest.x, dest.y, i * 160);
      }
    };

    if (isLiteFlight || typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      runLaunch();
    } else {
      window.requestAnimationFrame(runLaunch);
    }
  };

  const advanceGiftShowcaseQueue = () => {
    if (giftShowcaseTimerRef.current) {
      clearTimeout(giftShowcaseTimerRef.current);
      giftShowcaseTimerRef.current = null;
    }
    if (!activeRoomRef.current || isRoomMinimizedRef.current) {
      giftShowcaseQueueRef.current = [];
      activeGiftShowcaseRef.current = null;
      setActiveGiftShowcase(null);
      return;
    }
    const nextItem = giftShowcaseQueueRef.current.shift() || null;
    activeGiftShowcaseRef.current = nextItem;
    setActiveGiftShowcase(nextItem);
    if (nextItem) {
      giftShowcaseTimerRef.current = setTimeout(() => {
        advanceGiftShowcaseQueue();
      }, nextItem.durationMs + 140);
    }
  };

  const enqueueGiftShowcase = (item: ActiveGiftShowcase) => {
    if (!activeRoomRef.current || isRoomMinimizedRef.current) return;
    if (!activeGiftShowcaseRef.current) {
      activeGiftShowcaseRef.current = item;
      setActiveGiftShowcase(item);
      if (giftShowcaseTimerRef.current) clearTimeout(giftShowcaseTimerRef.current);
      giftShowcaseTimerRef.current = setTimeout(() => {
        advanceGiftShowcaseQueue();
      }, item.durationMs + 140);
    } else if (giftShowcaseQueueRef.current.length < 5) {
      giftShowcaseQueueRef.current.push(item);
    }
  };

  const playRoomGiftEffects = (
    gift: GiftItem,
    quantity: number,
    targetRecipient: { id: number | string; name: string; avatar?: string } | 'all',
    senderInfo: { id?: number | string; name: string; avatar?: string },
    options?: { comboCount?: number; skipShowcase?: boolean; isLiteFlight?: boolean }
  ) => {
    if (!activeRoomRef.current || isRoomMinimizedRef.current) return;
    if (disableGiftEffectsRef.current) return;
    const catalogGift = GIFTS_CATALOG.find(g => g.id === gift.id);
    const isLuckyGift = Boolean(gift.isLucky || catalogGift?.isLucky || gift.category === 'lucky' || catalogGift?.category === 'lucky');
    const resolvedScene = isLuckyGift ? undefined : (gift.cinematicScene || catalogGift?.cinematicScene);
    const recipientName = targetRecipient === 'all'
      ? 'جميع من على المايك'
      : (targetRecipient.name || 'المضيف');

    const nowMs = Date.now();
    const isContinuingComboBanner = Boolean(
      isLuckyGift && options?.comboCount && options.comboCount > 1
    );

    upsertRoomGiftBannerHud(
      {
        senderId: senderInfo.id,
        senderName: senderInfo.name || 'عضو',
        senderAvatar: senderInfo.avatar || '',
        giftId: gift.id,
        giftName: gift.name,
        effectType: gift.effectType,
        quantity,
        comboCount: options?.comboCount,
        isLucky: isLuckyGift,
        keepPreviousLuckyWonOnCombo: isContinuingComboBanner,
        recipientName,
      },
      isLuckyGift ? 4200 : resolvedScene ? 4800 : 3600
    );

    // CP Top Support Ribbon: shown at top of room when supporting an active CP partner with a strong gift (>= 500 coins)
    if (targetRecipient !== 'all' && senderInfo.id !== undefined) {
      const senderNumId = Number(senderInfo.id);
      const targetNumId = Number(targetRecipient.id);
      const rawGiftCoins = (Number(gift.price || catalogGift?.price || 0)) * Math.max(1, Number(quantity || 1));
      const giftCoins = isLuckyGift && rawGiftCoins > 0 ? Math.max(1, Math.floor(rawGiftCoins * 0.05)) : rawGiftCoins;
      const isCpPair =
        senderNumId > 0 &&
        targetNumId > 0 &&
        senderNumId !== targetNumId &&
        relationshipsRef.current.some(
          (r) =>
            r.type === 'cp' &&
            ((Number(r.userA?.userId) === senderNumId && Number(r.userB?.userId) === targetNumId) ||
              (Number(r.userA?.userId) === targetNumId && Number(r.userB?.userId) === senderNumId))
        );
      if (isCpPair && giftCoins >= 500) {
        if (cpGiftBannerTimerRef.current) {
          clearTimeout(cpGiftBannerTimerRef.current);
        }
        setActiveCpGiftBanner({
          id: `cp-sup-${nowMs}`,
          senderName: senderInfo.name || 'عضو',
          senderAvatar: senderInfo.avatar || '',
          recipientName: targetRecipient.name || 'شريك CP',
          recipientAvatar: targetRecipient.avatar || '',
          giftId: gift.id,
          giftName: gift.name,
          quantity,
          comboCount: options?.comboCount,
        });
        cpGiftBannerTimerRef.current = setTimeout(() => {
          setActiveCpGiftBanner(null);
          cpGiftBannerTimerRef.current = null;
        }, 4800);
      }
    }

    launchGiftFlightAnimation(
      gift.id,
      quantity,
      targetRecipient,
      gift.effectType || 'none',
      Boolean(options?.isLiteFlight),
      senderInfo.id
    );

    // Emoji-style interactive gift: preload SVGA + slap sound and pop animation directly over the recipient's seat photo on impact
    const resolvedSeatReactionSvga = gift.seatReactionSvgaUrl || catalogGift?.seatReactionSvgaUrl;
    if (resolvedSeatReactionSvga) {
      const resolvedSeatReactionStatic = gift.seatReactionStaticUrl || catalogGift?.seatReactionStaticUrl;
      const resolvedSeatReactionSound = gift.seatReactionSoundUrl || catalogGift?.seatReactionSoundUrl;
      const resolvedSeatReactionDuration = gift.seatReactionDurationMs || catalogGift?.seatReactionDurationMs || 2800;
      const targetRoomId = activeRoomRef.current.id;
      preloadSvgaEntity(resolvedSeatReactionSvga);

      // Warm up audio element during the user gesture so mobile browsers allow playback on impact
      if (resolvedSeatReactionSound) {
        try {
          const preAudio = new Audio(resolvedSeatReactionSound);
          preAudio.preload = 'auto';
          preAudio.load();
        } catch {}
      }

      const targetSeats: number[] = [];
      if (targetRecipient === 'all') {
        if (currentSeatRef.current !== null) targetSeats.push(currentSeatRef.current);
        for (const [seatKey, occ] of Object.entries(mockSeatUsersRef.current || {})) {
          const seatNum = Number(seatKey);
          if (occ && seatNum > 0 && !targetSeats.includes(seatNum)) {
            targetSeats.push(seatNum);
          }
        }
      } else {
        const targetIdStr = String(targetRecipient.id);
        if (userRef.current?.id && targetIdStr === String(userRef.current.id) && currentSeatRef.current !== null) {
          targetSeats.push(currentSeatRef.current);
        } else {
          for (const [seatKey, occ] of Object.entries(mockSeatUsersRef.current || {})) {
            if (occ && String(occ.id) === targetIdStr) {
              targetSeats.push(Number(seatKey));
              break;
            }
          }
        }
      }

      if (targetSeats.length > 0 || resolvedSeatReactionSound) {
        setTimeout(() => {
          if (!activeRoomRef.current || String(activeRoomRef.current.id) !== String(targetRoomId)) return;
          if (isRoomMinimizedRef.current) return;
          if (resolvedSeatReactionSound) {
            playAudioEffectUrl(resolvedSeatReactionSound);
          }
          const impactTs = Date.now();
          targetSeats.forEach((seatNum) => {
            triggerLocalSeatReaction(seatNum, {
              id: gift.id,
              svg: resolvedSeatReactionSvga,
              staticSvg: resolvedSeatReactionStatic,
              duration: resolvedSeatReactionDuration,
              isGiftReaction: true,
              triggerKey: `gift-rx-${gift.id}-${seatNum}-${impactTs}-${Math.random().toString(36).slice(2, 6)}`
            });
          });
        }, 360);
      }
    }

    // Launch living full-screen animation + scene-matched realistic sound
    if (resolvedScene && !options?.skipShowcase) {
      unlockGiftAudio(resolvedScene, gift.id);
      preloadGiftShowcaseAsset(resolvedScene);
      const launchDelay = 950;
      const grandSvgaScenes = new Set([
        'rocket_svga',
        'yacht_svga',
        'jet_svga',
        'castle_svga',
        'extra_castle_svga',
        'candy_town_svga',
        'astronaut_svga',
        'dragon_svga',
        'lion_svga',
        'whale_svga',
        'dream_wedding_svga',
        'yacht_sea',
        'jet_sky',
        'castle_fireworks',
        'rose_svga',
        'angel_svga',
        'angel_wings_svga',
        'kingset_svga',
        'money_tree_alpha',
        'white_eagle_alpha',
        'gold_heli_alpha',
        'lightning_car_alpha',
        'phoenix_lava_alpha',
        'twin_dragon_alpha',
        'thunder_dragon_alpha',
        'warrior_chariot_svga',
        'cash_gun_svga',
        'roaring_lion_svga',
      ]);
      const alphaSceneDurations: Record<string, number> = {
        thunder_dragon_alpha: 12900,
        phoenix_lava_alpha: 10600,
        lightning_car_alpha: 8600,
        gold_heli_alpha: 5600,
        twin_dragon_alpha: 5500,
        money_tree_alpha: 4500,
        white_eagle_alpha: 4500,
      };
      const svgaSceneDurations: Record<string, number> = {
        kiss_svga: 3000,
        teddy_heart_svga: 3400,
        velvet_rose_svga: 3500,
        cupid_arrow_svga: 4200,
        cp_perfume_svga: 5200,
        rose_bouquet_svga: 5500,
        pearl_necklace_svga: 5200,
        twin_hearts_cp_svga: 5200,
        diamond_ring_svga: 7600,
        love_roadster_svga: 6500,
        dream_wedding_svga: 4800,
        cp_castle_svga: 7500,
        roaring_lion_svga: 8900,
        cash_gun_svga: 6600,
        warrior_chariot_svga: 5700,
        rocket_svga: 4800,
      };
      const sceneDurationMs =
        alphaSceneDurations[resolvedScene] ??
        svgaSceneDurations[resolvedScene] ??
        (grandSvgaScenes.has(resolvedScene) ? 4500 : 3800);
      const timerId = setTimeout(() => {
        giftShowcaseLaunchTimersRef.current = giftShowcaseLaunchTimersRef.current.filter(t => t !== timerId);
        if (!activeRoomRef.current || isRoomMinimizedRef.current) return;
        enqueueGiftShowcase({
          id: `sc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          giftId: gift.id,
          scene: resolvedScene,
          durationMs: sceneDurationMs
        });
      }, launchDelay);
      giftShowcaseLaunchTimersRef.current.push(timerId);
    }
  };

  const triggerJackpotCelebration = (
    notice: LuckyJackpotNotice,
    roomIdForMsg?: number | string | null
  ) => {
    preloadLuckyVisualAssets();
    setRoomJackpotNoticeHud(notice, 3000);

    const nowMs = Date.now();
    const shouldSendRoomMsg =
      Boolean(roomIdForMsg) &&
      (notice.multiplier >= 10 || nowMs - lastJackpotChatMsgAtRef.current >= 2500);

    if (shouldSendRoomMsg && roomIdForMsg) {
      lastJackpotChatMsgAtRef.current = nowMs;
      const jpNotice = `🍀 حظ أسطوري! فاز [${notice.senderName}] بمضاعف ×${notice.multiplier} (+${notice.winCoins.toLocaleString()} كوينز) من "${notice.giftName}"!`;
      const jpMsgId = `jpmsg-${nowMs}-${Math.random().toString(36).slice(2, 7)}`;
      const newMsg: Message = {
        id: jpMsgId,
        senderName: 'مرسال الهدايا',
        senderAvatar: notice.senderAvatar,
        text: jpNotice,
        timestamp: nowMs
      };
      setTimeout(() => {
        if (!activeRoomRef.current || String(activeRoomRef.current.id) !== String(roomIdForMsg)) return;
        setMessages(prev => prependUniqueRoomMessage(prev, newMsg));
      }, 300);
      fetch(`/api/rooms/${roomIdForMsg}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: jpMsgId, senderName: 'مرسال الهدايا', senderAvatar: notice.senderAvatar, text: jpNotice })
      }).catch(() => {});
    }
  };

  const dismissLuckyCombo = useCallback(() => {
    activeLuckyComboRef.current = null;
    setRoomLuckyComboHud(null);
  }, []);

  const flushLuckyComboBatch = () => {
    if (comboFlushInFlightRef.current || comboBatchQueueRef.current.length === 0) return;
    comboFlushInFlightRef.current = true;
    pendingServerOpsCountRef.current += 1;

    userSyncQueueRef.current = userSyncQueueRef.current
      .then(async () => {
        while (comboBatchQueueRef.current.length > 0) {
          const batch = comboBatchQueueRef.current.shift()!;
          inFlightGiftCostRef.current += batch.totalCost;
          try {
            const res = await fetch('/api/users/send-gift', {
              method: 'POST',
              headers: getAuthHeaders({
                'Content-Type': 'application/json',
                'X-Idempotency-Key': batch.idempotencyKey,
              }),
              body: JSON.stringify({
                idempotencyKey: batch.idempotencyKey,
                senderId: batch.senderId,
                totalCost: batch.totalCost,
                recipientIds: batch.recipientIds,
                isLucky: true,
                unitPrice: batch.unitPrice,
                quantity: batch.quantity,
                giftId: batch.giftId,
                giftName: batch.giftName,
                roomId: batch.roomId
              })
            });
            inFlightGiftCostRef.current = Math.max(0, inFlightGiftCostRef.current - batch.totalCost);

            const queuedComboCost = comboBatchQueueRef.current.reduce((sum, item) => sum + item.totalCost, 0);
            const pendingLocalCost = inFlightGiftCostRef.current + queuedComboCost;

            if (res.ok) {
              const data = await res.json();
              const winCoins = typeof data?.luckyWinCoins === 'number' ? data.luckyWinCoins : 0;
              const mult = typeof data?.luckyMultiplier === 'number' ? data.luckyMultiplier : 0;

              if (typeof data?.balance === 'number') {
                const reconciledBal = Math.max(0, data.balance - pendingLocalCost);
                const confirmTs = getNextMonotonicTs();
                const baseUser = userRef.current || user;
                const confirmedWealthXp = typeof data.senderWealthXp === 'number'
                  ? Math.max(data.senderWealthXp, baseUser.wealthXp || 0)
                  : (baseUser.wealthXp || 0);
                const confirmedCharismaXp = typeof data.senderCharismaXp === 'number'
                  ? Math.max(data.senderCharismaXp, baseUser.charismaXp || 0)
                  : (baseUser.charismaXp ?? (baseUser.diamonds || 0));
                const confirmedUser = {
                  ...syncUnifiedBalance(baseUser, reconciledBal),
                  ...(typeof data.senderDiamonds === 'number' ? { diamonds: data.senderDiamonds } : {}),
                  ...(Array.isArray(data.user?.ownedFrameIds) ? { ownedFrameIds: data.user.ownedFrameIds } : {}),
                  ...(Array.isArray(data.user?.ownedEntranceIds) ? { ownedEntranceIds: data.user.ownedEntranceIds } : {}),
                  wealthXp: confirmedWealthXp,
                  wealthLevel: calculateLevelFromXp(confirmedWealthXp),
                  charismaXp: confirmedCharismaXp,
                  charismaLevel: calculateLevelFromXp(confirmedCharismaXp),
                  updatedAt: confirmTs
                } as User & { updatedAt?: number };
                userRef.current = confirmedUser;
                scheduleComboTrailingSync(true);
              }

              if (typeof data?.serverNow === 'number' && Number.isFinite(data.serverNow)) {
                serverClockOffsetRef.current = data.serverNow - Date.now();
              }
              if (
                data?.seatCharms &&
                typeof data.seatCharms === 'object' &&
                activeRoomRef.current &&
                String(activeRoomRef.current.id) === String(batch.roomId) &&
                !seatActionInFlightRef.current &&
                (!data.seatCharmsUpdatedAt || Number(data.seatCharmsUpdatedAt) >= lastSeatChangeTimeRef.current)
              ) {
                const nowCharmMs = Date.now();
                if (nowCharmMs - lastComboTapAtRef.current >= 450 && comboBatchQueueRef.current.length === 0) {
                  applyRoomDetailExtras({ seatCharms: data.seatCharms });
                }
              }
              if (data?.rocketState && activeRoomRef.current && String(activeRoomRef.current.id) === String(batch.roomId)) {
                const nowRocketMs = Date.now();
                if (nowRocketMs - lastRocketUiSyncAtRef.current >= 450 && nowRocketMs - lastComboTapAtRef.current >= 450) {
                  lastRocketUiSyncAtRef.current = nowRocketMs;
                  latestRocketDuringComboRef.current = null;
                  setRoomRocketState(data.rocketState);
                } else {
                  latestRocketDuringComboRef.current = data.rocketState;
                  if (!comboRocketFlushTimerRef.current) {
                    comboRocketFlushTimerRef.current = setTimeout(() => {
                      comboRocketFlushTimerRef.current = null;
                      if (latestRocketDuringComboRef.current) {
                        lastRocketUiSyncAtRef.current = Date.now();
                        setRoomRocketState(latestRocketDuringComboRef.current);
                        latestRocketDuringComboRef.current = null;
                      }
                    }, 480);
                  }
                }
              }
              if (Array.isArray(data?.rocketExplosions) && data.rocketExplosions.length > 0 && activeRoomRef.current && String(activeRoomRef.current.id) === String(batch.roomId)) {
                triggerRocketExplosion(data.rocketExplosions[data.rocketExplosions.length - 1]);
              }

              if (winCoins > 0 && mult > 0) {
                const popId = `lp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
                pushRoomLuckyPopupHud({
                  id: popId,
                  multiplier: mult,
                  winCoins,
                  giftId: batch.giftId,
                  senderId: batch.senderId,
                });

                setRoomLuckyComboHud((prev) => {
                  if (!prev || prev.gift.id !== batch.giftId) return prev;
                  const nextState = { ...prev, totalWon: prev.totalWon + winCoins };
                  activeLuckyComboRef.current = nextState;
                  return nextState;
                });

                const activeComboSnap = getRoomLuckyComboHud() || activeLuckyComboRef.current;
                const recipName =
                  activeComboSnap && activeComboSnap.gift.id === batch.giftId
                    ? activeComboSnap.targetRecipient === 'all'
                      ? 'جميع من على المايك'
                      : activeComboSnap.targetRecipient.name || 'المضيف'
                    : 'المضيف';

                creditRoomGiftBannerLuckyWinHud(
                  {
                    senderId: batch.senderId,
                    senderName: batch.senderName,
                    senderAvatar: batch.senderAvatar || '',
                    giftId: batch.giftId,
                    giftName: batch.giftName,
                    quantity: batch.quantity,
                    comboCount: activeComboSnap?.comboCount || 1,
                    recipientName: recipName,
                    winCoins,
                    fallbackTotalWon: activeComboSnap?.totalWon ?? winCoins,
                  },
                  4200
                );

                if (mult >= 5) {
                  triggerJackpotCelebration(
                    {
                      id: `jp-self-${Date.now()}`,
                      senderName: batch.senderName,
                      senderAvatar: batch.senderAvatar || userRef.current?.avatar || '',
                      giftId: batch.giftId,
                      giftName: batch.giftName,
                      multiplier: mult,
                      winCoins,
                      isGlobal: mult >= 50
                    },
                    batch.roomId
                  );
                }
              }
            } else {
              const errData = await res.json().catch(() => null);
              dispatchAppToast(errData?.error || 'تعذر تنفيذ الدعم، تمت إعادة الرصيد', 'error');
              if (typeof errData?.balance === 'number') {
                const reconciledBal = Math.max(0, errData.balance - pendingLocalCost);
                const syncedUser = {
                  ...syncUnifiedBalance(userRef.current || user, reconciledBal),
                  updatedAt: getNextMonotonicTs()
                } as User & { updatedAt?: number };
                userRef.current = syncedUser;
                setUser(syncedUser);
                if (res.status === 400) {
                  comboBatchQueueRef.current = [];
                  dismissLuckyCombo();
                  saveActiveTabSession(true, syncedUser);
                  applyLocalRegisteredUserUpdate(syncedUser);
                }
              } else if (comboBatchQueueRef.current.length === 0 && inFlightGiftCostRef.current === 0) {
                fetch('/api/wallet/me', { headers: getAuthHeaders() })
                  .then((wRes) => (wRes.ok ? wRes.json() : null))
                  .then((wData) => {
                    if (typeof wData?.balance === 'number') {
                      const syncedUser = {
                        ...syncUnifiedBalance(userRef.current || user, Math.max(0, wData.balance)),
                        ...(typeof wData.diamonds === 'number' ? { diamonds: wData.diamonds } : {}),
                        updatedAt: getNextMonotonicTs(),
                      } as User & { updatedAt?: number };
                      userRef.current = syncedUser;
                      setUser(syncedUser);
                      saveActiveTabSession(true, syncedUser);
                      applyLocalRegisteredUserUpdate(syncedUser);
                    }
                  })
                  .catch(() => {});
              }
            }
          } catch (err) {
            inFlightGiftCostRef.current = Math.max(0, inFlightGiftCostRef.current - batch.totalCost);
            console.error("Error transferring batched lucky gift on server:", err);
            dispatchAppToast('تعذر الاتصال بالخادم أثناء الدعم — تم استرجاع رصيدك', 'error');
            if (comboBatchQueueRef.current.length === 0 && inFlightGiftCostRef.current === 0) {
              fetch('/api/wallet/me', { headers: getAuthHeaders() })
                .then((wRes) => (wRes.ok ? wRes.json() : null))
                .then((wData) => {
                  if (typeof wData?.balance === 'number') {
                    const syncedUser = {
                      ...syncUnifiedBalance(userRef.current || user, Math.max(0, wData.balance)),
                      ...(typeof wData.diamonds === 'number' ? { diamonds: wData.diamonds } : {}),
                      updatedAt: getNextMonotonicTs(),
                    } as User & { updatedAt?: number };
                    userRef.current = syncedUser;
                    setUser(syncedUser);
                    saveActiveTabSession(true, syncedUser);
                    applyLocalRegisteredUserUpdate(syncedUser);
                  }
                })
                .catch(() => {});
            }
          }
        }
      })
      .finally(() => {
        comboFlushInFlightRef.current = false;
        pendingServerOpsCountRef.current = Math.max(0, pendingServerOpsCountRef.current - 1);
        if (comboBatchQueueRef.current.length > 0) {
          flushLuckyComboBatch();
        } else {
          scheduleComboTrailingSync(true);
        }
      });
  };

  const handleSendGiftItem = (
    gift: GiftItem,
    quantity: number,
    targetRecipient: { id: number | string; name: string; avatar?: string } | 'all',
    isComboTap: boolean = false
  ) => {
    const activeUser = userRef.current || user;
    const safeQuantity = Math.max(1, Math.min(5000, Math.floor(Number(quantity) || 1)));

    // Resolve & deduplicate numeric recipient IDs FIRST so local cost matches server 1:1
    let recipientIds: Array<number | string> = [];
    if (targetRecipient === 'all') {
      const seatedIds = Object.values(mockSeatUsersRef.current || {})
        .filter((occ: any) => occ && occ.id !== undefined && String(occ.id) !== String(activeUser.id))
        .map((occ: any) => String(occ.id).trim())
        .filter((id: string) => id && !isNaN(Number(id)) && Number(id) > 0);
      if (seatedIds.length > 0) {
        recipientIds = Array.from(new Set(seatedIds));
      } else if (activeRoom?.ownerId && !isNaN(Number(activeRoom.ownerId)) && Number(activeRoom.ownerId) > 0) {
        recipientIds = [String(activeRoom.ownerId)];
      }
    } else if (targetRecipient && targetRecipient.id !== undefined) {
      const rid = String(targetRecipient.id).trim();
      if (rid && !isNaN(Number(rid)) && Number(rid) > 0) {
        recipientIds = [rid];
      }
    }

    const recipientMultiplier = Math.max(1, recipientIds.length);
    const totalCost = Math.max(0, Math.floor(gift.price * safeQuantity * recipientMultiplier));
    const currentBal = getUnifiedBalance(activeUser);

    if (currentBal < totalCost && gift.price > 0) {
      if (comboUserUiSyncTimerRef.current) {
        clearTimeout(comboUserUiSyncTimerRef.current);
        comboUserUiSyncTimerRef.current = null;
      }
      if (userRef.current) setUser(userRef.current);
      dismissLuckyCombo();
      setShowGifts(false);
      setShowWalletPage(true);
      return;
    }

    const catalogGiftForSend = GIFTS_CATALOG.find(g => g.id === gift.id);
    const isLuckyGift = Boolean(gift.isLucky || catalogGiftForSend?.isLucky || gift.category === 'lucky' || catalogGiftForSend?.category === 'lucky');
    const prevCombo = getRoomLuckyComboHud() || activeLuckyComboRef.current;
    const isContinuingCombo =
      isLuckyGift &&
      isComboTap &&
      Boolean(prevCombo && prevCombo.gift.id === gift.id);
    const nextComboCount = isContinuingCombo ? (prevCombo!.comboCount + 1) : 1;

    const nextBal = Math.max(0, currentBal - totalCost);
    const now = getNextMonotonicTs();

    // Activate / refresh floating Lucky Combo button for Lucky gifts (in isolated HUD layer — zero App re-render)
    if (isLuckyGift) {
      lastComboTapAtRef.current = Date.now();
      const comboDurationMs = 4200;
      const nextComboState: ActiveLuckyComboState = {
        gift,
        quantity: safeQuantity,
        targetRecipient,
        comboCount: nextComboCount,
        totalWon: isContinuingCombo ? prevCombo!.totalWon : 0,
        pulseKey: Date.now() + Math.random(),
        durationMs: comboDurationMs
      };
      activeLuckyComboRef.current = nextComboState;
      setRoomLuckyComboHud(nextComboState, comboDurationMs);
    }

    const effectiveSupportCost =
      isLuckyGift && totalCost > 0 ? Math.max(1, Math.floor(totalCost * 0.05)) : totalCost;
    const isSelfRecipient = recipientIds.some(id => String(id) === String(activeUser.id));
    const localDiamondSelfGain =
      isSelfRecipient && recipientIds.length > 0 && effectiveSupportCost > 0
        ? Math.max(1, Math.floor(effectiveSupportCost / recipientIds.length))
        : 0;

    const nextWealthXp = (typeof activeUser.wealthXp === 'number' ? Math.max(0, Math.floor(activeUser.wealthXp)) : 0) + effectiveSupportCost;
    const nextWealthLevel = calculateLevelFromXp(nextWealthXp);
    const prevSelfCharismaXp = typeof activeUser.charismaXp === 'number'
      ? Math.max(0, Math.floor(activeUser.charismaXp))
      : (activeUser.diamonds || 0);
    const nextSelfCharismaXp = prevSelfCharismaXp + localDiamondSelfGain;
    const nextSelfCharismaLevel = calculateLevelFromXp(nextSelfCharismaXp);

    const updatedUser = {
      ...syncUnifiedBalance(activeUser, nextBal),
      wealthXp: nextWealthXp,
      wealthLevel: nextWealthLevel,
      ...(localDiamondSelfGain > 0
        ? {
            diamonds: (activeUser.diamonds || 0) + localDiamondSelfGain,
            charismaXp: nextSelfCharismaXp,
            charismaLevel: nextSelfCharismaLevel,
          }
        : {}),
      updatedAt: now
    } as User & { updatedAt?: number };

    userRef.current = updatedUser;
    lastGiftSentAtRef.current = Date.now();
    if (isLuckyGift && isComboTap) {
      scheduleComboTrailingSync(false);
    } else {
      if (comboUserUiSyncTimerRef.current) {
        clearTimeout(comboUserUiSyncTimerRef.current);
        comboUserUiSyncTimerRef.current = null;
      }
      setUser(updatedUser);
      if (activeRoom?.id && recipientIds.length > 0 && effectiveSupportCost > 0) {
        const perRecipientGain = Math.max(1, Math.floor(effectiveSupportCost / recipientIds.length));
        const recSet = new Set(recipientIds.map(String));
        const occSnapshot = mockSeatUsersRef.current || {};
        const selfSeat = currentSeatRef.current;
        setSeatCharms(prev => {
          let mutated = false;
          const next = { ...prev };
          const updatedSeats = new Set<number>();
          for (const [k, occ] of Object.entries(occSnapshot)) {
            if (occ && occ.id !== undefined && recSet.has(String(occ.id))) {
              const sNum = Number(k);
              next[sNum] = (next[sNum] || 0) + perRecipientGain;
              updatedSeats.add(sNum);
              mutated = true;
            }
          }
          if (selfSeat !== null && recSet.has(String(activeUser.id)) && !updatedSeats.has(selfSeat)) {
            next[selfSeat] = (next[selfSeat] || 0) + perRecipientGain;
            mutated = true;
          }
          return mutated ? next : prev;
        });
      }
    }

    // Avoid blocking rapid Lucky Combo taps with synchronous JSON.stringify of full registered_users to localStorage
    if (!isLuckyGift) {
      saveActiveTabSession(true, updatedUser);
      applyLocalRegisteredUserUpdate(updatedUser);
    }

    // Serialize atomic server-side gift transfer & Lucky Coin Return roll
    if (totalCost > 0 && activeUser.id) {
      const currentRoomId = activeRoom?.id || null;
      if (isLuckyGift) {
        const recipientKey = recipientIds.map(String).join(',');
        const queue = comboBatchQueueRef.current;
        const tail = queue[queue.length - 1];
        if (
          tail &&
          String(tail.senderId) === String(activeUser.id) &&
          tail.giftId === gift.id &&
          tail.unitPrice === gift.price &&
          String(tail.roomId) === String(currentRoomId) &&
          tail.recipientKey === recipientKey
        ) {
          tail.totalCost += totalCost;
          tail.quantity += safeQuantity;
        } else {
          queue.push({
            idempotencyKey: `lg_${activeUser.id}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
            senderId: activeUser.id,
            totalCost,
            unitPrice: gift.price,
            quantity: safeQuantity,
            recipientIds,
            recipientKey,
            giftId: gift.id,
            giftName: gift.name,
            roomId: currentRoomId,
            senderName: activeUser.name || 'عضو',
            senderAvatar: activeUser.avatar
          });
        }
        flushLuckyComboBatch();
      } else {
        const giftIdemKey = `rg_${activeUser.id}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        inFlightGiftCostRef.current += totalCost;
        pendingServerOpsCountRef.current += 1;
        userSyncQueueRef.current = userSyncQueueRef.current
          .then(async () => {
            const res = await fetch('/api/users/send-gift', {
              method: 'POST',
              headers: getAuthHeaders({
                'Content-Type': 'application/json',
                'X-Idempotency-Key': giftIdemKey,
              }),
              body: JSON.stringify({
                idempotencyKey: giftIdemKey,
                senderId: activeUser.id,
                totalCost,
                recipientIds,
                isLucky: false,
                unitPrice: gift.price,
                quantity: safeQuantity,
                giftId: gift.id,
                giftName: gift.name,
                roomId: currentRoomId
              })
            });
            inFlightGiftCostRef.current = Math.max(0, inFlightGiftCostRef.current - totalCost);
            const queuedComboCost = comboBatchQueueRef.current.reduce((sum, item) => sum + item.totalCost, 0);
            const pendingLocalCost = inFlightGiftCostRef.current + queuedComboCost;
            if (res.ok) {
              const data = await res.json();
              if (typeof data?.balance === 'number') {
                const reconciledBal = Math.max(0, data.balance - pendingLocalCost);
                const confirmTs = getNextMonotonicTs();
                const baseUser = userRef.current || updatedUser;
                const confirmedWealthXp = typeof data.senderWealthXp === 'number'
                  ? Math.max(data.senderWealthXp, baseUser.wealthXp || 0)
                  : (baseUser.wealthXp || 0);
                const confirmedCharismaXp = typeof data.senderCharismaXp === 'number'
                  ? Math.max(data.senderCharismaXp, baseUser.charismaXp || 0)
                  : (baseUser.charismaXp ?? (baseUser.diamonds || 0));
                const confirmedUser = {
                  ...syncUnifiedBalance(baseUser, reconciledBal),
                  ...(typeof data.senderDiamonds === 'number' ? { diamonds: data.senderDiamonds } : {}),
                  ...(Array.isArray(data.user?.ownedFrameIds) ? { ownedFrameIds: data.user.ownedFrameIds } : {}),
                  ...(Array.isArray(data.user?.ownedEntranceIds) ? { ownedEntranceIds: data.user.ownedEntranceIds } : {}),
                  wealthXp: confirmedWealthXp,
                  wealthLevel: calculateLevelFromXp(confirmedWealthXp),
                  charismaXp: confirmedCharismaXp,
                  charismaLevel: calculateLevelFromXp(confirmedCharismaXp),
                  updatedAt: confirmTs
                } as User & { updatedAt?: number };
                userRef.current = confirmedUser;
                setUser(confirmedUser);
                if (pendingLocalCost === 0) {
                  saveActiveTabSession(true, confirmedUser);
                  applyLocalRegisteredUserUpdate(confirmedUser);
                }
              }
              if (typeof data?.serverNow === 'number' && Number.isFinite(data.serverNow)) {
                serverClockOffsetRef.current = data.serverNow - Date.now();
              }
              if (
                data?.seatCharms &&
                typeof data.seatCharms === 'object' &&
                activeRoomRef.current &&
                String(activeRoomRef.current.id) === String(currentRoomId) &&
                !seatActionInFlightRef.current &&
                (!data.seatCharmsUpdatedAt || Number(data.seatCharmsUpdatedAt) >= lastSeatChangeTimeRef.current)
              ) {
                applyRoomDetailExtras({ seatCharms: data.seatCharms });
              }
              if (data?.rocketState && activeRoomRef.current && String(activeRoomRef.current.id) === String(currentRoomId)) {
                setRoomRocketState(data.rocketState);
              }
              if (Array.isArray(data?.rocketExplosions) && data.rocketExplosions.length > 0 && activeRoomRef.current && String(activeRoomRef.current.id) === String(currentRoomId)) {
                triggerRocketExplosion(data.rocketExplosions[data.rocketExplosions.length - 1]);
              }
            } else {
              const errData = await res.json().catch(() => null);
              dispatchAppToast(errData?.error || 'تعذر إرسال الهدية — تمت إعادة الرصيد', 'error');
              if (typeof errData?.balance === 'number') {
                const reconciledBal = Math.max(0, errData.balance - pendingLocalCost);
                const syncedUser = {
                  ...syncUnifiedBalance(userRef.current || updatedUser, reconciledBal),
                  updatedAt: getNextMonotonicTs()
                } as User & { updatedAt?: number };
                userRef.current = syncedUser;
                setUser(syncedUser);
                saveActiveTabSession(true, syncedUser);
                applyLocalRegisteredUserUpdate(syncedUser);
              } else if (pendingLocalCost === 0) {
                const wRes = await fetch('/api/wallet/me', { headers: getAuthHeaders() }).catch(() => null);
                const wData = wRes && wRes.ok ? await wRes.json().catch(() => null) : null;
                if (typeof wData?.balance === 'number') {
                  const syncedUser = {
                    ...syncUnifiedBalance(userRef.current || updatedUser, Math.max(0, wData.balance)),
                    ...(typeof wData.diamonds === 'number' ? { diamonds: wData.diamonds } : {}),
                    updatedAt: getNextMonotonicTs(),
                  } as User & { updatedAt?: number };
                  userRef.current = syncedUser;
                  setUser(syncedUser);
                  saveActiveTabSession(true, syncedUser);
                  applyLocalRegisteredUserUpdate(syncedUser);
                }
              }
            }
          })
          .catch(async (err) => {
            inFlightGiftCostRef.current = Math.max(0, inFlightGiftCostRef.current - totalCost);
            console.error("Error transferring gift diamonds on server:", err);
            dispatchAppToast('تعذر الاتصال بالخادم أثناء الإرسال — تم استرجاع رصيدك', 'error');
            const queuedComboCost = comboBatchQueueRef.current.reduce((sum, item) => sum + item.totalCost, 0);
            if (inFlightGiftCostRef.current + queuedComboCost === 0) {
              const wRes = await fetch('/api/wallet/me', { headers: getAuthHeaders() }).catch(() => null);
              const wData = wRes && wRes.ok ? await wRes.json().catch(() => null) : null;
              if (typeof wData?.balance === 'number') {
                const syncedUser = {
                  ...syncUnifiedBalance(userRef.current || updatedUser, Math.max(0, wData.balance)),
                  ...(typeof wData.diamonds === 'number' ? { diamonds: wData.diamonds } : {}),
                  updatedAt: getNextMonotonicTs(),
                } as User & { updatedAt?: number };
                userRef.current = syncedUser;
                setUser(syncedUser);
                saveActiveTabSession(true, syncedUser);
                applyLocalRegisteredUserUpdate(syncedUser);
              }
            }
          })
          .finally(() => {
            pendingServerOpsCountRef.current = Math.max(0, pendingServerOpsCountRef.current - 1);
          });
      }
    }

    if (!isComboTap) {
      setShowGifts(false);
    }

    const recipientName = targetRecipient === 'all' 
      ? 'جميع من على المايك' 
      : (targetRecipient.name || 'المضيف');

    // Trigger local flight animation & showcase (use lightweight particles during combo spam)
    playRoomGiftEffects(
      gift,
      quantity,
      targetRecipient,
      { id: activeUser.id, name: activeUser.name || 'عضو', avatar: activeUser.avatar },
      {
        comboCount: nextComboCount,
        skipShowcase: isComboTap && nextComboCount > 1,
        isLiteFlight: isLuckyGift && isComboTap
      }
    );

    // Broadcast real-time gift animation to peers (throttled during rapid combo taps)
    const nowMs = Date.now();
    const shouldBroadcastWs =
      !isComboTap ||
      !isLuckyGift ||
      nowMs - lastComboWsBroadcastAtRef.current >= 280;
    if (shouldBroadcastWs && activeRoom && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      if (isComboTap && isLuckyGift) {
        lastComboWsBroadcastAtRef.current = nowMs;
      }
      wsRef.current.send(JSON.stringify({
        type: "room-gift",
        roomId: activeRoom.id,
        senderId: activeUser.id,
        senderName: activeUser.name,
        senderAvatar: activeUser.avatar,
        gift,
        quantity,
        comboCount: isLuckyGift ? nextComboCount : undefined,
        targetRecipient
      }));
    }

    // Add celebration text to room messages (on first throw or every 10th combo hit to avoid chat spam)
    if (activeRoom && (!isLuckyGift || nextComboCount === 1 || nextComboCount % 10 === 0)) {
      const giftNotice = isLuckyGift && nextComboCount > 1
        ? `🔥 كومبو ×${nextComboCount}! أرسل [${activeUser.name}] هدية الحظ "${gift.name}" إلى [${recipientName}]`
        : `أرسل [${activeUser.name}] هدية "${gift.name}" (×${quantity}) إلى [${recipientName}]`;
      const giftMsgId = `gift-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const newMsg: Message = {
        id: giftMsgId,
        senderName: 'مرسال الهدايا',
        senderAvatar: activeUser.avatar,
        text: giftNotice,
        timestamp: Date.now()
      };
      setMessages(prev => prependUniqueRoomMessage(prev, newMsg));
      fetch(`/api/rooms/${activeRoom.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: giftMsgId, senderName: 'مرسال الهدايا', senderAvatar: activeUser.avatar, text: giftNotice })
      }).catch(err => console.error("Error syncing gift message to server:", err));
    }
  };

  const handleSendGift = (_giftIcon: string) => {
    handleSendGiftItem(
      { id: 'rose_crystal', name: 'وردة الكريستال', price: 5000, category: 'gifts', effectType: 'none' },
      1,
      'all'
    );
  };

  const sendRoomChatMessage = (rawText: string, idPrefix = 'msg', imageUrl?: string) => {
    const trimmedText = rawText.trim();
    const hasImage = typeof imageUrl === 'string' && imageUrl.length > 0;
    if (!trimmedText && !hasImage) return;
    const msgId = `${idPrefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const senderVipLevel = getEffectiveVipLevel(user);
    const senderWealthLevel = getUserWealthInfo(user).level;
    const senderCharismaLevel = getUserCharismaInfo(user).level;
    const userFamilyObj = user.familyId
      ? families.find(f => Number(f.id) === Number(user.familyId)) || null
      : null;
    const senderFamily = userFamilyObj
      ? {
          id: userFamilyObj.id,
          name: userFamilyObj.name,
          badge: userFamilyObj.badge,
          image: userFamilyObj.image,
        }
      : null;
    const senderMedalIds = evaluateUserHonorMedals(user, {
      hasOwnedRoom: rooms.some(r => String(r.ownerId) === String(user.id)),
      hasFamily: Boolean(senderFamily || (user.familyId && Number(user.familyId) > 0)),
    }).unlockedMedalIds;

    const newMsg: Message = {
      id: msgId,
      senderId: user.id,
      senderName: user.name,
      senderAvatar: user.avatar,
      text: rawText,
      ...(hasImage ? { imageUrl } : {}),
      senderBubbleId: user.equippedBubbleId ?? null,
      senderVipLevel,
      senderWealthLevel,
      senderCharismaLevel,
      senderMedalIds,
      senderFamily,
      timestamp: Date.now()
    };
    setMessages(prev => prependUniqueRoomMessage(prev, newMsg));

    if (activeRoom) {
      fetch(`/api/rooms/${activeRoom.id}/messages`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: msgId,
          senderId: user.id,
          senderName: user.name,
          senderAvatar: user.avatar,
          text: rawText,
          ...(hasImage ? { imageUrl } : {}),
          senderBubbleId: user.equippedBubbleId ?? null,
          senderVipLevel,
          senderWealthLevel,
          senderCharismaLevel,
          senderMedalIds,
          senderFamily,
        })
      })
        .then(async (res) => {
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            setMessages(prev => prev.filter(m => m.id !== msgId));
            dispatchAppToast(err?.error || 'تعذر إرسال الرسالة، يرجى المحاولة مرة أخرى', 'error');
          }
        })
        .catch(err => console.error('Error syncing message to server:', err));
    }
  };

  const handleTriggerRoomImagePicker = () => {
    const wealthLevel = getUserWealthInfo(user).level;
    if (wealthLevel < 5) {
      dispatchAppToast('إرسال الصور في الدردشة متاح بدايةً من مستوى الثراء 5', 'info');
      return;
    }
    if (isSendingRoomImage) return;
    roomChatImageInputRef.current?.click();
  };

  const handleRoomChatImageSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeRoom) return;
    const wealthLevel = getUserWealthInfo(user).level;
    if (wealthLevel < 5) {
      dispatchAppToast('إرسال الصور في الدردشة متاح بدايةً من مستوى الثراء 5', 'info');
      return;
    }
    const allowedMime = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowedMime.includes(String(file.type || '').toLowerCase())) {
      dispatchAppToast('يرجى اختيار صورة بصيغة JPG أو PNG أو WebP فقط', 'error');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      dispatchAppToast('حجم الصورة كبير جداً، يرجى اختيار صورة أصغر من 12 ميجابايت', 'error');
      return;
    }
    setIsSendingRoomImage(true);
    try {
      const compressed = await compressImageFile(file, 720, 0.72, 110_000);
      if (!compressed || !/^data:image\/(webp|jpeg|jpg|png);base64,/.test(compressed)) {
        dispatchAppToast('تعذر تجهيز الصورة، يرجى اختيار صورة أخرى', 'error');
        return;
      }
      if (compressed.length > 175_000) {
        dispatchAppToast('تعذر ضغط الصورة بما يكفي، يرجى اختيار صورة أبسط', 'error');
        return;
      }
      const caption = chatInputValue.trim();
      setChatInputValue('');
      setIsFloatingInputOpen(false);
      sendRoomChatMessage(caption, 'img', compressed);
    } catch {
      dispatchAppToast('حدث خطأ أثناء تحميل الصورة', 'error');
    } finally {
      setIsSendingRoomImage(false);
    }
  };

  // Memoize home rooms list (only real rooms, no mock rooms injected)
  const mergedHomeRooms = useMemo(() => {
    return rooms.filter(r => r && !LEGACY_MOCK_ROOM_IDS.has(Number(r.id)));
  }, [rooms]);

  const userOwnedRoomRef = useRef(userOwnedRoom);
  userOwnedRoomRef.current = userOwnedRoom;
  const handleEnterRoomRef = useRef(handleEnterRoom);
  handleEnterRoomRef.current = handleEnterRoom;
  const openPrivateChatRef = useRef(openPrivateChat);
  openPrivateChatRef.current = openPrivateChat;
  const startEditProfileRef = useRef(startEditProfile);
  startEditProfileRef.current = startEditProfile;
  const handleLogoutRef = useRef(handleLogout);
  handleLogoutRef.current = handleLogout;

  const handleToggleFollowRoomRef = useRef(handleToggleFollowRoom);
  handleToggleFollowRoomRef.current = handleToggleFollowRoom;
  const handleClearRecentRoomsRef = useRef(handleClearRecentRooms);
  handleClearRecentRoomsRef.current = handleClearRecentRooms;
  const handleToggleFollowRef = useRef(handleToggleFollow);
  handleToggleFollowRef.current = handleToggleFollow;
  const handleToggleBlockUserRef = useRef(handleToggleBlockUser);
  handleToggleBlockUserRef.current = handleToggleBlockUser;
  const handleToggleInvisibleModeRef = useRef(handleToggleInvisibleMode);
  handleToggleInvisibleModeRef.current = handleToggleInvisibleMode;

  const handleSelectHomeRoom = useCallback((targetRoom: Room) => {
    handleEnterRoomRef.current(targetRoom);
  }, []);
  const handleToggleFollowRoomStable = useCallback((e: { stopPropagation: () => void }, roomId: number) => {
    handleToggleFollowRoomRef.current(e, roomId);
  }, []);
  const handleClearRecentRoomsStable = useCallback((e?: { stopPropagation: () => void }) => {
    handleClearRecentRoomsRef.current(e);
  }, []);
  const handleToggleFollowStable = useCallback((userId: number) => {
    handleToggleFollowRef.current(userId);
  }, []);
  const handleToggleBlockUserStable = useCallback((targetUserId: number) => {
    return handleToggleBlockUserRef.current(targetUserId);
  }, []);
  const handleToggleInvisibleModeStable = useCallback((enabled: boolean) => {
    return handleToggleInvisibleModeRef.current(enabled);
  }, []);
  const handleOpenNotifications = useCallback(() => setShowNotificationsModal(true), []);
  const handleOpenReferral = useCallback(() => setShowReferralModal(true), []);
  const handleOpenSearch = useCallback(() => setShowGlobalSearch(true), []);
  const handleOpenMessagesTab = useCallback(() => navigateToMainTab('chat'), [navigateToMainTab]);
  const handleOpenProfileTab = useCallback(() => navigateToMainTab('profile'), [navigateToMainTab]);
  const handleOpenRoomsTab = useCallback(() => navigateToMainTab('rooms'), [navigateToMainTab]);
  const handleOpenMySpace = useCallback(() => setRoomFilter('followed'), []);
  const handleOpenGame = useCallback((gameId: string) => {
    if (gameId === 'sky_throne') setSelectedGame({ id: 'sky_throne', name: 'عرش السماء ⚡' });
    else if (gameId === 'slots_spin') setSelectedGame({ id: 'slots_spin', name: 'سبين SLOTS 🎰' });
    else if (gameId === 'bear_feast') setSelectedGame({ id: 'bear_feast', name: 'وليمة الدب 🐻' });
    else if (gameId === 'fruit77') setSelectedGame({ id: 'fruit77', name: 'عجلة Fruit77 🎰' });
    else if (gameId === 'fruit_grid') setSelectedGame({ id: 'fruit_grid', name: 'Fruit 🍓' });
    else if (gameId === 'fishing') setSelectedGame({ id: 'fishing', name: 'صيد السمك ⚓' });
    else if (gameId === 'rsg_crash') setSelectedGame({ id: 'rsg_crash', name: 'Crash 🚀' });
    else if (gameId === 'rsg_coinflip') setSelectedGame({ id: 'rsg_coinflip', name: 'Coinflip 🪙' });
    else if (gameId === 'rsg_keno') setSelectedGame({ id: 'rsg_keno', name: 'Keno 🎱' });
  }, []);
  const handleHomeTabChange = useCallback((tab: 'popular' | 'myspace') => {
    setRoomFilter(tab === 'myspace' ? 'followed' : 'all');
  }, []);
  const handleOpenCreateRoom = useCallback(() => setShowCreateRoom(true), []);
  const handleOpenChatWithUser = useCallback((userId: number) => {
    openPrivateChatRef.current(userId);
    navigateToMainTab('chat');
  }, [navigateToMainTab]);
  const handleOpenDailyTasks = useCallback(() => setShowDailyTasksModal(true), []);
  const handleCloseDailyTasks = useCallback(() => setShowDailyTasksModal(false), []);
  const handleWeeklyCheckInClaimed = useCallback((updatedUser: User, nextStatus: WeeklyCheckInStatusPayload) => {
    setWeeklyCheckInStatus(nextStatus);
    handleUpdateUser(updatedUser);
  }, []);
  const handleOpenUserProfile = useCallback((targetUser: User) => {
    setSelectedProfileUser(targetUser);
    setProfileViewType('full');
  }, []);
  const handleSelectPrivateChat = useCallback((userId: number) => {
    openPrivateChatRef.current(userId);
  }, []);
  const handleOpenCustomerSupport = useCallback(() => setShowCustomerSupport(true), []);
  const handleEditOwnProfile = useCallback(() => startEditProfileRef.current(), []);
  const handleOpenOwnFullProfile = useCallback(() => {
    setSelectedProfileUser(userRef.current);
    setProfileViewType('full');
  }, []);
  const lastVerifiedPanelUserIdRef = useRef<string>('');
  useEffect(() => {
    const uid = user?.id != null ? String(user.id) : '';
    if (!canAccessStaffDashboard(user) || (lastVerifiedPanelUserIdRef.current && lastVerifiedPanelUserIdRef.current !== uid)) {
      setOwnerPanelServerVerified(false);
      setShowOwnerPanel(false);
      lastVerifiedPanelUserIdRef.current = '';
    }
  }, [user?.id, user?.role]);

  const handleCloseOwnerPanel = useCallback(() => {
    setShowOwnerPanel(false);
    setOwnerPanelServerVerified(false);
  }, []);

  const handleOpenOwnerPanel = useCallback(async () => {
    if (ownerPanelCheckingRef.current) return;
    const curUser = userRef.current;
    if (!canAccessStaffDashboard(curUser)) {
      setOwnerPanelServerVerified(false);
      setShowOwnerPanel(false);
      dispatchAppToast('غير مصرح بالوصول إلى لوحة التحكم', 'error');
      return;
    }
    ownerPanelCheckingRef.current = true;
    try {
      const res = await fetch('/api/staff/panel-access', {
        method: 'GET',
        headers: getAuthHeaders(),
        credentials: 'include',
        cache: 'no-store',
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.allowed === true) {
        lastVerifiedPanelUserIdRef.current = String(data.userId ?? curUser.id ?? '');
        setOwnerPanelServerVerified(true);
        setShowOwnerPanel(true);
      } else {
        setOwnerPanelServerVerified(false);
        setShowOwnerPanel(false);
        dispatchAppToast('تم رفض الوصول من الخادم — يرجى تسجيل الدخول بحساب المالك أو المشرف المصرّح له', 'error');
      }
    } catch {
      setOwnerPanelServerVerified(false);
      setShowOwnerPanel(false);
      dispatchAppToast('تعذر التحقق من الصلاحية عبر الخادم حالياً', 'error');
    } finally {
      ownerPanelCheckingRef.current = false;
    }
  }, []);
  const handleOpenRechargeAgency = useCallback(() => setShowRechargeAgencyModal(true), []);
  const handleOpenFamily = useCallback(() => {
    setFocusFamilyForPage(null);
    setOpenFamilyToRanking(false);
    setOpenFamilyToCreate(false);
    setShowFamilyModal(true);
  }, []);
  const handleOpenFamilyRanking = useCallback(() => {
    setFocusFamilyForPage(null);
    setOpenFamilyToCreate(false);
    setOpenFamilyToRanking(true);
    setShowFamilyModal(true);
  }, []);
  const handleOpenFamilyTarget = useCallback((family?: Family | null, mode?: 'detail' | 'create') => {
    setOpenFamilyToRanking(false);
    if (mode === 'create') {
      setFocusFamilyForPage(null);
      setOpenFamilyToCreate(true);
    } else {
      setOpenFamilyToCreate(false);
      setFocusFamilyForPage(family && family.id ? family : null);
    }
    setShowFamilyModal(true);
  }, []);
  const handleOpenMyRoom = useCallback(() => {
    if (userOwnedRoomRef.current) {
      handleEnterRoomRef.current(userOwnedRoomRef.current);
    } else {
      setShowCreateRoom(true);
    }
  }, []);
  const handleOpenWallet = useCallback(() => setShowWalletPage(true), []);
  const handleOpenStore = useCallback(() => setShowStoreModal(true), []);
  const handleOpenRelationship = useCallback(() => setShowRelationshipModal(true), []);
  useEffect(() => {
    if (!user || currentPage !== 'profile') return;
    const activeVip = getEffectiveVipLevel(user) || 1;
    const timer = window.setTimeout(() => {
      void import('./components/VipCenterModal.tsx');
      const levelsToWarm = Array.from(
        new Set([activeVip, Math.max(1, activeVip - 1), Math.min(8, activeVip + 1), 1])
      );
      for (const lvl of levelsToWarm) {
        const tier = getVipTierByLevel(lvl);
        if (tier?.badge.alphaVideoUrl) {
          void preloadAlphaVideo(tier.badge.alphaVideoUrl);
        }
        if (tier?.nameTag.alphaVideoUrl) {
          void preloadAlphaVideo(tier.nameTag.alphaVideoUrl);
        }
        if (tier?.roomCard.alphaVideoUrl) {
          void preloadAlphaVideo(tier.roomCard.alphaVideoUrl);
        }
      }
    }, 700);
    return () => window.clearTimeout(timer);
  }, [currentPage, user?.id, user?.vipLevel, user?.vipExpiresAt]);

  const handleOpenVip = useCallback(() => {
    const activeVip = user ? getEffectiveVipLevel(user) || 1 : 1;
    const tier = getVipTierByLevel(activeVip);
    if (tier?.badge.alphaVideoUrl) {
      void preloadAlphaVideo(tier.badge.alphaVideoUrl);
    }
    if (tier?.nameTag.alphaVideoUrl) {
      void preloadAlphaVideo(tier.nameTag.alphaVideoUrl);
    }
    if (tier?.roomCard.alphaVideoUrl) {
      void preloadAlphaVideo(tier.roomCard.alphaVideoUrl);
    }
    setShowVipModal(true);
  }, [user]);
  const handleLogoutStable = useCallback(() => handleLogoutRef.current(), []);
  const handleRefreshHome = useCallback(async () => {
    const minDelay = new Promise<void>((resolve) => setTimeout(resolve, 480));
    try {
      await Promise.all([
        manualSyncRef.current ? manualSyncRef.current() : Promise.resolve(),
        minDelay,
      ]);
    } catch {
      await minDelay;
    }
  }, []);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const profileRelationshipSummary = useMemo(() => {
    if (!user?.id) return null;
    const myId = Number(user.id);
    const myRels = relationships.filter(
      (r) => Number(r.userA?.userId) === myId || Number(r.userB?.userId) === myId
    );
    const cp = myRels.find((r) => r.type === 'cp') || myRels[0];
    if (!cp) return null;
    const partner = Number(cp.userA?.userId) === myId ? cp.userB : cp.userA;
    return partner?.name || null;
  }, [relationships, user?.id]);

  const pendingRelationshipCount = useMemo(() => {
    if (!user?.id) return 0;
    const myId = Number(user.id);
    return relationshipRequests.filter(
      (r) => r.status === 'pending' && Number(r.toUser?.userId) === myId
    ).length;
  }, [relationshipRequests, user?.id]);

  const handleOpenUserProfileById = useCallback(
    (uid: number) => {
      const targetNum = Number(uid);
      if (!targetNum) return;
      const reg = registeredUsersRef.current.find((r) => r?.user && Number(r.user.id) === targetNum)?.user;
      if (reg) {
        handleOpenUserProfile(reg);
        return;
      }
      const fromMoments = moments.find((m) => Number(m.authorId) === targetNum);
      if (fromMoments) {
        handleOpenUserProfile({
          id: targetNum,
          name: fromMoments.authorName,
          avatar: fromMoments.authorAvatar,
          level: fromMoments.authorLevel || 1,
          vipLevel: fromMoments.authorVipLevel || 0,
          country: fromMoments.authorCountry || '',
          gifts: 0,
          followers: 0,
        });
        return;
      }
      handleOpenUserProfile({
        id: targetNum,
        name: `عضو #${targetNum}`,
        avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
        level: 1,
        gifts: 0,
        followers: 0,
      });
    },
    [handleOpenUserProfile, moments]
  );

  const handleSelectNotification = useCallback(
    (notif: AppNotification) => {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
      );
      if (userRef.current?.id) {
        fetch('/api/notifications/read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: userRef.current.id, notificationId: notif.id }),
        }).catch(() => {});
      }
      setShowNotificationsModal(false);
      if (notif.roomId) {
        const targetRoom = rooms.find((r) => Number(r.id) === Number(notif.roomId));
        if (targetRoom) {
          handleEnterRoomRef.current(targetRoom);
          return;
        }
      }
      if (notif.kind === 'moment') {
        navigateToMainTab('moments');
        return;
      }
      if (notif.actorId) {
        handleOpenUserProfileById(notif.actorId);
      }
    },
    [rooms, handleOpenUserProfileById]
  );

  const handleCloseSelectedGame = useCallback(() => {
    setSelectedGame(null);
  }, []);

  const handleOpenRechargeFromGame = useCallback(() => {
    setShowWalletPage(true);
  }, []);

  const renderMainTabs = () => {
    const roomsActive = currentPage === 'rooms';
    const momentsActive = currentPage === 'moments';
    const chatActive = currentPage === 'chat';
    const profileActive = currentPage === 'profile';

    return (
      <div className="relative w-full h-full flex-1 min-h-0 overflow-hidden bg-[#F7F6FB]">
        {/* Tab 0: الصفحة الرئيسية */}
        <div
          aria-hidden={!roomsActive}
          data-tab-active={roomsActive ? 'true' : 'false'}
          style={{
            pointerEvents: roomsActive ? 'auto' : 'none',
          }}
          className="absolute inset-0 flex flex-col overflow-hidden bg-[#F7F6FB] tab-pane-layer"
        >
          <HomeScreen
            banners={banners}
            rooms={mergedHomeRooms}
            currentUser={user}
            onSelectRoom={handleSelectHomeRoom}
            onOpenSearch={handleOpenSearch}
            onOpenMessages={handleOpenMessagesTab}
            onOpenProfile={handleOpenProfileTab}
            onOpenMySpace={handleOpenMySpace}
            onOpenGame={handleOpenGame}
            followedRoomIds={followedRoomIds}
            onToggleFollowRoom={handleToggleFollowRoomStable}
            activeTab={roomFilter === 'followed' ? 'myspace' : 'popular'}
            onTabChange={handleHomeTabChange}
            userOwnedRoom={userOwnedRoom}
            recentVisitedRooms={recentVisitedRooms}
            onClearRecentRooms={handleClearRecentRoomsStable}
            followedUserIds={followedUserIds}
            registeredUsers={registeredUsers}
            mockSeatUsers={homeSeatUsersSnapshot}
            liveRoomCounts={liveRoomCounts}
            onOpenCreateRoom={handleOpenCreateRoom}
            onOpenChatWithUser={handleOpenChatWithUser}
            onToggleFollowUser={handleToggleFollowStable}
            onOpenDailyTasks={handleOpenDailyTasks}
            onOpenUserProfile={handleOpenUserProfile}
            onOpenFamily={handleOpenFamily}
            onOpenFamilyRanking={handleOpenFamilyRanking}
            onOpenFamilyTarget={handleOpenFamilyTarget}
            onOpenRelationship={handleOpenRelationship}
            relationships={relationships}
            families={families}
            isTabActive={roomsActive}
            onRefresh={handleRefreshHome}
            unreadNotificationsCount={unreadNotificationsCount}
            onOpenNotifications={handleOpenNotifications}
          />
        </div>

        {/* Tab 1: اللحظات */}
        <div
          aria-hidden={!momentsActive}
          data-tab-active={momentsActive ? 'true' : 'false'}
          style={{
            pointerEvents: momentsActive ? 'auto' : 'none',
          }}
          className="absolute inset-0 flex flex-col overflow-hidden bg-[#F7F6FB] tab-pane-layer"
        >
          {(visitedTabs.moments || momentsActive) && (
            <Suspense fallback={<div className="w-full h-full bg-[#F7F6FB]" />}>
              <MomentsScreen
                banners={banners}
                isTabActive={momentsActive}
                userOwnedRoom={userOwnedRoom}
                onSelectRoom={handleSelectHomeRoom}
                onOpenCreateRoom={handleOpenCreateRoom}
                currentUser={user}
                moments={moments}
                followedUserIds={followedUserIds}
                rooms={mergedHomeRooms}
                unreadNotificationsCount={unreadNotificationsCount}
                onOpenNotifications={handleOpenNotifications}
                onMomentsChanged={setMoments}
                onOpenUserProfile={handleOpenUserProfileById}
                onEnterRoom={handleSelectHomeRoom}
                onToast={dispatchAppToast}
                compressImageFn={compressImageFile}
              />
            </Suspense>
          )}
        </div>

        {/* Tab 2: الرسالة */}
        <div
          aria-hidden={!chatActive}
          data-tab-active={chatActive ? 'true' : 'false'}
          style={{
            pointerEvents: chatActive ? 'auto' : 'none',
          }}
          className="absolute inset-0 flex flex-col overflow-hidden bg-[#F7F6FB] tab-pane-layer"
        >
          {(visitedTabs.chat || chatActive) && (
            <Suspense fallback={<div className="w-full h-full bg-[#F7F6FB]" />}>
              <MessagesScreen
                privateChats={privateChats}
                onSelectChat={handleSelectPrivateChat}
                onOpenCustomerSupport={handleOpenCustomerSupport}
                onOpenExplore={handleOpenRoomsTab}
                currentUser={user}
                isTabActive={chatActive}
                unreadNotificationsCount={unreadNotificationsCount}
                onOpenNotifications={handleOpenNotifications}
              />
            </Suspense>
          )}
        </div>

        {/* Tab 3: أنا */}
        <div
          aria-hidden={!profileActive}
          data-tab-active={profileActive ? 'true' : 'false'}
          style={{
            pointerEvents: profileActive ? 'auto' : 'none',
          }}
          className="absolute inset-0 flex flex-col overflow-hidden bg-[#F7F6FB] tab-pane-layer"
        >
          {(visitedTabs.profile || profileActive) && (
            <Suspense fallback={<div className="w-full h-full bg-[#F7F6FB]" />}>
              <ProfileScreen
                user={user}
                onEditProfile={handleEditOwnProfile}
                onOpenFullProfile={handleOpenOwnFullProfile}
                onOpenOwnerPanel={handleOpenOwnerPanel}
                onOpenRechargeAgency={handleOpenRechargeAgency}
                onOpenFamily={handleOpenFamily}
                onOpenMyRoom={handleOpenMyRoom}
                onOpenWallet={handleOpenWallet}
                onOpenStore={handleOpenStore}
                onOpenRelationship={handleOpenRelationship}
                relationshipSummary={profileRelationshipSummary}
                pendingRelationshipCount={pendingRelationshipCount}
                onOpenVip={handleOpenVip}
                onLogout={handleLogoutStable}
                userOwnedRoom={userOwnedRoom}
                isTabActive={profileActive}
                voiceMinutes={user.voiceMinutesTotal || 0}
                registeredUsers={registeredUsers}
                followedUserIds={followedUserIds}
                onOpenUserProfile={handleOpenUserProfile}
                onToggleFollowUser={handleToggleFollowStable}
                onOpenChatWithUser={handleOpenChatWithUser}
                onOpenReferral={handleOpenReferral}
                onToggleBlockUser={handleToggleBlockUserStable}
                onToggleInvisibleMode={handleToggleInvisibleModeStable}
                disableGiftEffects={disableGiftEffects}
                onToggleGiftEffects={toggleDisableGiftEffects}
              />
            </Suspense>
          )}
        </div>
      </div>
    );
  };

  useEffect(() => {
    if (!isOnline) {
      if (roomMusicAudioRef.current) {
        try {
          roomMusicAudioRef.current.pause();
        } catch (_) {}
      }
      if (isMicOnRef.current) {
        isMicOnRef.current = false;
        setIsMicOn(false);
      }
      setIsRoomLoading(false);
      window.dispatchEvent(new Event('lion-offline'));
    } else if (!wasOnlineRef.current) {
      window.dispatchEvent(new Event('lion-reconnected'));
    }
    wasOnlineRef.current = isOnline;
  }, [isOnline]);

  // Strict Offline Gate: prevent using any part of the app without an active internet connection
  if (!isOnline) {
    return (
      <OfflineBlockerScreen
        isChecking={isCheckingConnection}
        onRetry={recheckConnection}
      />
    );
  }

  // Global block checks
  const isMyAccountBanned = bannedUsers.includes(String(user.id)) || (user.email && bannedUsers.includes(user.email.toLowerCase()));
  const isMyDeviceBanned = bannedDevices.includes(myDeviceId);

  if (isMyAccountBanned || isMyDeviceBanned) {
    return (
      <div className="fixed inset-0 z-50 bg-dark-bg flex items-center justify-center p-4 bg-mesh font-sans text-white border-none" dir={appDir}>
        <div className="glass max-w-sm w-full p-8 rounded-[40px] border-red-500/30 bg-dark-bg/95 shadow-[0_0_80px_rgba(239,68,68,0.15)] flex flex-col items-center text-center relative overflow-hidden">
          <div className="absolute top-0 right-0 w-36 h-36 rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(239,68,68,0.08) 0%, transparent 70%)' }}></div>
          <div className={`bg-red-500/20 p-4 rounded-3xl text-red-500 shadow-lg border border-red-500/30 mb-5 ${isLowPerformanceMode ? '' : 'animate-pulse'}`}>
            <Ban size={40} strokeWidth={3} />
          </div>
          <h2 className="text-xl font-black text-red-400 mb-2">تنبيه حظر إداري! 🛑</h2>
          <p className="text-xs text-gray-400 font-bold mb-6 leading-relaxed">
            {isMyDeviceBanned 
              ? "لقد تم فرض (باندفون / حظر جهاز) على هاتفك الحالي من قبل المالك الرئيسي لمنع دخولك." 
              : "نأسف، لقد تم حظر هذا الحساب من استخدام تطبيق Lion Chat لعدم الالتزام بالقواعد الإدارية."}
          </p>
          <div className="px-4 py-2 rounded-xl bg-black/40 text-[10px] font-mono border border-white/5 text-gray-400 select-all mb-6">
            بصمة جهازك للرجوع للمالك: <span className="text-purple-400 font-black">{myDeviceId}</span>
          </div>
          <button
            onClick={() => {
              clearStoredRoomSession();
              activeRoomSessionIdRef.current = undefined;
              setIsLoggedIn(false);
              setUser(INITIAL_USER);
              setActiveRoom(null);
              setCurrentSeat(null);
              saveActiveTabSession(false, null);
              void signOutFirebaseGoogle();
            }}
            className="w-full bg-red-500/20 hover:bg-red-500/40 text-red-300 font-black py-3 rounded-2xl text-xs transition-colors border border-red-500/30"
          >
            الخروج ومسح الجلسة 🔑
          </button>
        </div>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <Suspense fallback={<div className="fixed inset-0 bg-[#1B1034]" />}>
        <LoginScreen
          authMode={authMode}
          setAuthMode={(mode) => {
            setAuthMode(mode);
            setAuthError('');
            setEmailOtpSuccessMessage('');
            setEmailOtpCode('');
          }}
          loginMethod={loginMethod}
          setLoginMethod={(method) => {
            setLoginMethod(method);
            setAuthError('');
            setEmailOtpSuccessMessage('');
            setEmailOtpCode('');
          }}
          authEmail={authEmail}
          setAuthEmail={(val) => {
            setAuthEmail(val);
            if (otpSentEmail && val.trim().toLowerCase() !== otpSentEmail) {
              setEmailOtpSuccessMessage('');
            }
          }}
          authPassword={authPassword}
          setAuthPassword={setAuthPassword}
          emailOtpCode={emailOtpCode}
          setEmailOtpCode={setEmailOtpCode}
          otpSentEmail={otpSentEmail}
          otpSentPurpose={otpSentPurpose}
          otpCooldown={otpCooldown}
          isSendingOtp={isSendingOtp}
          isSubmittingAuth={isSubmittingAuth}
          emailOtpSuccessMessage={emailOtpSuccessMessage}
          onSendOtp={handleSendEmailOtp}
          authError={authError}
          setAuthError={setAuthError}
          showPassword={showPassword}
          setShowPassword={setShowPassword}
          onSubmitAuth={handleAuth}
          onGoogleLogin={handleGoogleLogin}
          isGoogleLoading={isGoogleAuthLoading}
        />
      </Suspense>
    );
  }

  if (isLoggedIn && !user.hasCompletedProfile) {
    return (
      <Suspense fallback={<div className="fixed inset-0 z-50 bg-white" />}>
        <EditProfileScreen
          profileName={profileName}
          setProfileName={setProfileName}
          profileAvatar={profileAvatar}
          setProfileAvatar={setProfileAvatar}
          profileBio={profileBio}
          setProfileBio={setProfileBio}
          profileAlbum={profileAlbum}
          setProfileAlbum={setProfileAlbum}
          profileGender={profileGender}
          setProfileGender={setProfileGender}
          profileBirthDate={profileBirthDate}
          setProfileBirthDate={setProfileBirthDate}
          profileCountry={profileCountry}
          setProfileCountry={setProfileCountry}
          countries={ARAB_COUNTRIES}
          initialSnapshot={{
            name: user.name && user.name !== 'مستخدم جديد' ? user.name : '',
            avatar: user.avatar || '',
            bio: user.bio || '',
            album: Array.isArray(user.album) ? user.album : [],
            gender: user.gender || 'ذكر',
            birthDate: user.birthDate || '',
            country: user.country || '🇸🇦 المملكة العربية السعودية',
          }}
          authError={authError}
          setAuthError={setAuthError}
          onImageUpload={handleImageUpload}
          onSubmit={handleCompleteProfile}
          canUseAnimatedAvatar={(() => {
            const vl = getEffectiveVipLevel(user);
            return vl >= 6 && vl <= 8;
          })()}
          onCancel={() => {
            setIsLoggedIn(false);
            saveActiveTabSession(false, null);
            void signOutFirebaseGoogle();
          }}
        />
      </Suspense>
    );
  }

  const renderSeatButton = (seatNum: number) => {
    const canManage = canManageActiveRoom;
    const isSeatLocked = lockedSeats.includes(seatNum);
    const activeSeatReaction = seatReactions[seatNum];
    const isSelfSeat = currentSeat === seatNum;
    const seatOccupant = isSelfSeat ? user : mockSeatUsers[seatNum];
    const seatOccupantId = seatOccupant?.id ? String(seatOccupant.id) : '';
    const isForceMutedSeat = Boolean(seatOccupantId && mutedUserIds.includes(seatOccupantId));
    const maxSeatsVal = activeRoom?.maxSeats || 10;
    const isPkActive = Boolean(pkBattle?.active);
    const isPkRedTeam = isPkActive && seatNum <= Math.ceil(maxSeatsVal / 2);
    const seatFrameMeta = seatOccupant?.equippedFrameId ? getStoreFrameById(seatOccupant.equippedFrameId) : undefined;
    const seatFrameBaseSize = 40;
    const seatAvatarBoxSize = seatFrameMeta?.avatarScaleRatio
      ? Math.max(24, Math.round(seatFrameBaseSize * seatFrameMeta.avatarScaleRatio))
      : 44;
    const seatEmojiSize = seatOccupant?.equippedFrameId
      ? Math.min(64, Math.max(52, Math.round(seatFrameBaseSize * (seatFrameMeta?.fallbackScaleRatio || 1.35) * 0.84)))
      : 56;
    // Measured inside flip_flop_slap_emoji.svga (1040x1040): the yellow head fills ~39.8% equiv. circle (43.5% w x 38.8% h) centered at (50.1%, 49.4%)
    const seatGiftReactionSize = Math.round(seatAvatarBoxSize / 0.398);
    const isSeatMicOpen = isForceMutedSeat
      ? false
      : isSelfSeat
      ? isMicOn
      : !!(seatOccupantId && remoteSpeakingUsers[seatOccupantId]?.isMicOn);
    const isSpeakingUser = isForceMutedSeat
      ? false
      : isSelfSeat
      ? (isMicOn && isSpeaking)
      : !!(seatOccupantId && remoteSpeakingUsers[seatOccupantId]?.isSpeaking && remoteSpeakingUsers[seatOccupantId]?.isMicOn !== false);

    const isSelfOrRemoteMutedSeat = Boolean(seatOccupant && (isForceMutedSeat || !isSeatMicOpen));
    const seatOccupantVipLevel = getEffectiveVipLevel(seatOccupant);
    const seatOccupantVipTier = seatOccupantVipLevel > 0 ? getVipTierByLevel(seatOccupantVipLevel) : undefined;

    return (
      <div className="relative w-[46px] h-[46px] flex items-center justify-center overflow-visible">
        {/* Expanding Sound Waves / Smooth 60fps Voice-Proportional VIP Mic Waves */}
        {seatOccupantVipTier?.micRing ? (
          (isSeatMicOpen || isSpeakingUser) && (
            <div
              className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none z-0 overflow-visible transition-[opacity,transform] duration-150 ${
                seatOccupant?.equippedFrameId ? 'w-[86px] h-[86px]' : 'w-[82px] h-[82px]'
              } ${isSpeakingUser ? 'opacity-100 scale-100' : 'opacity-0 scale-80'}`}
            >
              <VipMicRing
                tier={seatOccupantVipTier}
                speakerId={seatOccupantId}
                active={isSpeakingUser}
                animated={!selectedGame}
                className="w-full h-full shrink-0"
              />
            </div>
          )
        ) : (
          isSpeakingUser && (
            <div className="absolute inset-0 pointer-events-none z-0">
              <div className="absolute inset-0 rounded-full border-2 border-amber-300/95 bg-amber-400/20 animate-ripple-1" />
              <div className="absolute inset-0 rounded-full border-2 border-gold/80 bg-gold/10 animate-ripple-2" />
              <div className="absolute inset-0 rounded-full border border-yellow-200/70 animate-ripple-3" />
            </div>
          )
        )}

        {/* Subtle active mic breathing aura when mic is open and waiting */}
        {!isSpeakingUser && isSeatMicOpen && (
          <div className="absolute inset-0 rounded-full border border-emerald-400/75 bg-emerald-400/10 animate-mic-ready pointer-events-none z-0" />
        )}

        <motion.button
          ref={(el) => { seatElementRefs.current[seatNum] = el; }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => {
            if (currentSeat === seatNum) {
              setSelectedProfileUser({ ...user });
              setProfileViewType('mini');
              return;
            }
            if (mockSeatUsers[seatNum]) {
              setSelectedProfileUser(mockSeatUsers[seatNum]);
              setProfileViewType('mini');
              return;
            }
            if (canManage) {
              setShowOwnerSeatActionsNum(seatNum);
              return;
            }
            if (isSeatLocked) {
              return;
            }
            handleTakeSeat(seatNum);
          }}
          className={`relative z-10 w-[44px] h-[44px] rounded-full flex items-center justify-center transition-transform duration-200 shadow-md cursor-pointer overflow-visible
            ${(currentSeat === seatNum || mockSeatUsers[seatNum]) && seatOccupant?.equippedFrameId
              ? 'border-0 bg-transparent shadow-none'
              : currentSeat === seatNum
              ? 'border-[1.5px] border-amber-300 shadow-[0_0_14px_rgba(245,158,11,0.35)] bg-[#1B1333]/85 scale-105'
              : mockSeatUsers[seatNum]
              ? isPkActive
                ? isPkRedTeam
                  ? 'border-2 border-rose-400/80 bg-[#1B1333]/85'
                  : 'border-2 border-sky-400/80 bg-[#1B1333]/85'
                : 'border-[1.5px] border-amber-300/75 bg-[#1B1333]/85 hover:border-amber-200'
              : isSeatLocked
              ? 'border-[1.5px] border-red-400/60 bg-red-950/60 hover:border-red-400/80'
              : isPkActive
              ? isPkRedTeam
                ? 'border-[1.5px] border-rose-400/70 bg-rose-950/45 hover:border-rose-300'
                : 'border-[1.5px] border-sky-400/70 bg-sky-950/45 hover:border-sky-300'
              : 'border-[1.5px] border-amber-300/65 bg-[#140F26]/75 shadow-[0_0_10px_rgba(124,58,237,0.22)] hover:border-amber-200 hover:bg-[#1B1333]/90'}
            ${isSpeakingUser && !seatOccupant?.equippedFrameId ? 'border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.5)]' : isSeatMicOpen && !seatOccupant?.equippedFrameId ? 'border-emerald-400/85 shadow-[0_0_12px_rgba(52,211,153,0.35)]' : ''}
          `}
        >
          {currentSeat === seatNum ? (
            user.avatar ? (
              <div
                style={seatOccupant?.equippedFrameId ? { width: seatAvatarBoxSize, height: seatAvatarBoxSize } : undefined}
                className={`rounded-full overflow-hidden shrink-0 ${
                  seatOccupant?.equippedFrameId
                    ? 'bg-black/30'
                    : 'w-full h-full'
                }`}
              >
                <img src={user.avatar} decoding="async" className="w-full h-full object-cover rounded-full" alt={user.name} referrerPolicy="no-referrer" />
              </div>
            ) : (
              <div
                style={seatOccupant?.equippedFrameId ? { width: seatAvatarBoxSize, height: seatAvatarBoxSize } : undefined}
                className={`rounded-full gold-gradient-bg flex items-center justify-center overflow-hidden shrink-0 ${
                  seatOccupant?.equippedFrameId ? '' : 'w-full h-full'
                }`}
              >
                <UserIcon className="text-white" size={Math.round(seatAvatarBoxSize * 0.45)} strokeWidth={3} />
              </div>
            )
          ) : mockSeatUsers[seatNum] ? (
            <div
              style={seatOccupant?.equippedFrameId ? { width: seatAvatarBoxSize, height: seatAvatarBoxSize } : undefined}
              className={`rounded-full overflow-hidden shrink-0 ${
                seatOccupant?.equippedFrameId
                  ? 'bg-black/30'
                  : 'w-full h-full border border-gold/15 p-0.5 shadow-inner'
              }`}
            >
              <img src={mockSeatUsers[seatNum].avatar} decoding="async" className="w-full h-full object-cover rounded-full" alt={mockSeatUsers[seatNum].name} referrerPolicy="no-referrer" />
            </div>
          ) : isSeatLocked ? (
            <div className={`flex flex-col items-center gap-1 text-red-400 ${isLowPerformanceMode ? '' : 'animate-pulse'}`}>
              <Lock size={15} strokeWidth={2.5} />
            </div>
          ) : (
            <div className="flex items-center justify-center drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]">
              <RoyalSofaIcon className="w-7 h-7" />
            </div>
          )}
        </motion.button>

        {(currentSeat === seatNum || mockSeatUsers[seatNum]) && seatOccupant?.equippedFrameId && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20 overflow-visible gpu-layer">
            <FrameOverlay
              frameId={seatOccupant.equippedFrameId}
              size={seatFrameBaseSize}
              animated={true}
            />
          </div>
        )}

        {/* Seat number badge only when seat is empty */}
        {!seatOccupant && (
          <div className={`absolute -bottom-1 -right-1 w-4.5 h-4.5 rounded-full text-[8px] font-black border-2 border-[#140F26] flex items-center justify-center shadow-md z-30 pointer-events-none ${
            isPkActive
              ? isPkRedTeam
                ? 'bg-rose-500 text-white'
                : 'bg-sky-500 text-white'
              : 'bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-white'
          }`}>
            {seatNum}
          </div>
        )}

        {/* Speaking / Active Mic / Muted Badge on Avatar */}
        {isSelfOrRemoteMutedSeat ? (
          <div
            className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full border-[1.5px] border-[#140F26] shadow-md flex items-center justify-center z-30 pointer-events-none ${
              isForceMutedSeat ? 'bg-red-600' : 'bg-rose-600'
            }`}
            title={isForceMutedSeat ? 'مكتوم من الإدارة' : 'المايك مكتوم'}
          >
            <MicOff size={8.5} strokeWidth={2.8} className="text-white" />
          </div>
        ) : isSpeakingUser ? (
          <div className="absolute -top-1 -left-1 h-3.5 px-1 rounded-full bg-gradient-to-r from-emerald-500 to-amber-400 border border-dark-bg shadow-md flex items-end justify-center gap-[1.5px] py-[2.5px] z-30 pointer-events-none">
            <span className="w-[2px] h-full bg-white rounded-full animate-sound-bar-1" />
            <span className="w-[2px] h-full bg-white rounded-full animate-sound-bar-2" />
            <span className="w-[2px] h-full bg-white rounded-full animate-sound-bar-3" />
          </div>
        ) : isSeatMicOpen ? (
          <div className="absolute -top-1 -left-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-dark-bg shadow-md flex items-center justify-center z-30 pointer-events-none">
            <Mic size={7} strokeWidth={3} className="text-white" />
          </div>
        ) : null}

        <AnimatePresence mode="wait">
          {activeSeatReaction && seatOccupant && (
            activeSeatReaction.isGiftReaction ? (
              <div
                key={`wrap-${activeSeatReaction.triggerKey}`}
                style={{ width: seatGiftReactionSize, height: seatGiftReactionSize }}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[36] pointer-events-none flex items-center justify-center"
              >
                <motion.div
                  initial={{ scale: 0.72, opacity: 0 }}
                  animate={{
                    scale: [0.72, 1.06, 1],
                    opacity: 1,
                  }}
                  exit={{
                    scale: 0.78,
                    opacity: 0,
                    transition: { duration: 0.16, ease: 'easeIn' },
                  }}
                  transition={{
                    duration: 0.22,
                    times: [0, 0.65, 1],
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="w-full h-full select-none flex items-center justify-center pointer-events-none emoji-reaction-overlay drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)]"
                >
                  <SvgEmojiDisplay
                    svg={activeSeatReaction.svg}
                    fallbackImage={
                      activeSeatReaction.staticSvg ||
                      customEmojis.find((em) => em?.id === activeSeatReaction.id)?.staticSvg
                    }
                    disableShadow
                  />
                </motion.div>
              </div>
            ) : (
              <div
                key={`wrap-${activeSeatReaction.triggerKey}`}
                style={{ width: seatEmojiSize, height: seatEmojiSize }}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[35] pointer-events-none flex items-center justify-center"
              >
                <motion.div
                  key={activeSeatReaction.triggerKey}
                  initial={{ scale: 0.62, opacity: 0 }}
                  animate={{
                    scale: [0.62, 1.07, 1],
                    opacity: 1,
                  }}
                  exit={{
                    scale: 0.72,
                    opacity: 0,
                    transition: { duration: 0.18, ease: 'easeIn' },
                  }}
                  transition={{
                    duration: 0.26,
                    times: [0, 0.65, 1],
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="w-full h-full select-none flex items-center justify-center pointer-events-none emoji-reaction-overlay"
                >
                  <SvgEmojiDisplay
                    svg={activeSeatReaction.svg}
                    fallbackImage={
                      activeSeatReaction.staticSvg ||
                      customEmojis.find((em) => em?.id === activeSeatReaction.id)?.staticSvg
                    }
                    disableShadow
                  />
                </motion.div>
              </div>
            )
          )}
        </AnimatePresence>
      </div>
    );
  };

  return (
    <div className="w-full h-full h-[100dvh] max-h-[100dvh] md:h-screen md:max-h-none bg-[#F7F6FB] md:bg-[#0D0A18] text-white font-sans flex items-center justify-center relative overflow-hidden">
      
      {/* Smartphone Mockup Container */}
      <div ref={appContainerRef} className="w-full h-full h-[100dvh] max-h-[100dvh] md:w-[390px] md:h-[min(92vh,844px)] md:my-auto md:max-h-[844px] md:rounded-[36px] md:border md:border-[#8B5CF6]/20 bg-[#F7F6FB] md:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.95)] relative overflow-hidden flex flex-col z-10 app-container">
        
        {/* Real Mobile App Wrapper */}
        <div className={`flex flex-col h-full w-full relative overflow-hidden bg-[#F7F6FB] font-sans theme-${appTheme}`}>

      {/* Main Content */}
      <main
        data-covered={showWelcomePoster || selectedGame || isLudoModalOpen || (activeRoom && !isRoomMinimized) ? 'true' : undefined}
        className={`flex-1 min-h-0 overflow-hidden relative flex flex-col bg-[#F7F6FB] ${showWelcomePoster || selectedGame || isLudoModalOpen || (activeRoom && !isRoomMinimized) ? 'game-bg-paused' : ''}`}
      >
        {renderMainTabs()}
      </main>

      {/* Voice Room View */}
      <AnimatePresence>
        {activeRoom && !isRoomMinimized && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className={`fixed inset-0 z-50 flex flex-col overflow-hidden gpu-layer bg-black ${selectedGame || isLudoModalOpen ? 'game-bg-paused' : ''}`}
          >
             {/* Full-Screen Custom Wallpaper Background */}
             {(() => {
               const effectiveBg =
                 activeRoom.background ||
                 (user.equippedBackgroundId ? getStoreBackgroundById(user.equippedBackgroundId)?.imageUrl : '') ||
                 DEFAULT_ROOM_BACKGROUND;
               return effectiveBg ? (
                 <div
                   className="absolute inset-0 z-0 bg-cover bg-center pointer-events-none transition-all duration-500 opacity-100"
                   style={{ backgroundImage: `url(${effectiveBg})` }}
                 />
               ) : null;
             })()}

             <header
               style={{ paddingTop: 'calc(0.75rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
               className="px-4 pb-3 flex justify-between items-start gap-2 relative z-10"
             >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <div className="flex flex-col items-center gap-1 shrink-0 min-w-[60px]">
                    <button
                      type="button"
                      onClick={() => {
                        setRoomProfileInitialTab('profile');
                        setShowRoomProfileSheet(true);
                      }}
                      aria-label="الملف التعريفي للغرفة"
                      className="relative cursor-pointer active:opacity-85 transition-opacity block shrink-0"
                    >
                      <img src={activeRoom.image} className="w-10 h-10 rounded-xl border border-gold/50 shadow-glow object-cover" alt="" referrerPolicy="no-referrer" />
                      <div className={`absolute -top-0.5 -end-0.5 w-2.5 h-2.5 rounded-full bg-green-500 border-2 border-dark-bg ${isLowPerformanceMode ? '' : 'animate-pulse'}`}></div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRoomTrophyModal(true)}
                      className="relative h-[22px] px-2 rounded-full bg-[#272038]/90 hover:bg-[#322947]/95 text-[#FCD34D] text-[10px] font-semibold leading-none inline-flex items-center justify-center gap-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.3)] tabular-nums whitespace-nowrap [contain:layout_style] cursor-pointer active:scale-95 transition-colors"
                      title="كأس دعم الغرفة"
                      dir="ltr"
                    >
                      <span className="tabular-nums tracking-tight leading-none">{formatRoomSupportCompact(roomTotalSupportCoins)}</span>
                      <span className="relative inline-flex items-center justify-center shrink-0">
                        <span className="pointer-events-none absolute -left-1 top-0.5 w-0.5 h-0.5 rounded-full bg-white/90 shadow-[0_0_4px_#c4b5fd]" aria-hidden="true" />
                        <span className="pointer-events-none absolute -right-0.5 bottom-0 w-0.5 h-0.5 rounded-full bg-white/80 shadow-[0_0_4px_#ddd6fe]" aria-hidden="true" />
                        <RoomTrophyPillIcon className="w-[15px] h-[14px] drop-shadow-[0_1px_4px_rgba(251,191,36,0.45)]" />
                      </span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRoomProfileInitialTab('profile');
                      setShowRoomProfileSheet(true);
                    }}
                    aria-label="الملف التعريفي للغرفة"
                    className="min-w-0 flex-1 text-start pt-0.5 cursor-pointer active:opacity-85 transition-opacity"
                  >
                    <h2 data-no-translate="true" className="font-black text-sm text-white leading-tight drop-shadow-md truncate">{activeRoom.name}</h2>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="text-[8px] font-bold text-[#DDD6FE] bg-[#140F26]/75 px-1.5 py-0.5 rounded-full border border-[#8B5CF6]/40 shadow-sm shrink-0">ID: {activeRoom.id}</span>
                    </div>
                  </button>
                </div>
                
                <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                  {/* Real-time Room Participants Counter Button (3D Smoked Amethyst) */}
                  <button
                    ref={roomParticipantsBtnRef}
                    onClick={() => setShowRoomParticipantsModal(true)}
                    className="px-2.5 py-2 rounded-xl active:translate-y-[1px] transition-all border border-[#8B5CF6]/45 border-b-[3px] border-b-[#070510] flex items-center gap-1.5 text-xs font-black shadow-[0_3px_10px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.2)] shrink-0 bg-gradient-to-b from-[#231942]/90 to-[#140F26]/95 hover:from-[#2C2052]/95 text-white cursor-pointer"
                    title="المتواجدون في الغرفة 👥"
                  >
                    <Users size={14} className="text-[#C4B5FD]" strokeWidth={2.5} />
                    <span className="tabular-nums">{displayedRoomParticipants.length}</span>
                  </button>

                  {/* Share Room Button (3D Smoked Amethyst) */}
                  <button
                    type="button"
                    onClick={() => setShowShareRoomModal(true)}
                    className="bg-gradient-to-b from-[#231942]/90 to-[#140F26]/95 hover:from-[#2C2052]/95 p-2.5 rounded-xl text-[#FDE68A] hover:text-white active:translate-y-[1px] transition-all border border-[#8B5CF6]/45 border-b-[3px] border-b-[#070510] flex items-center justify-center shadow-[0_3px_10px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.2)] shrink-0 cursor-pointer"
                    title="مشاركة الغرفة مع الأصدقاء"
                    aria-label="مشاركة الغرفة"
                  >
                    <Share2 size={16} strokeWidth={2.5} />
                  </button>

                  {/* Power Menu Trigger Button (3D Smoked Amethyst) */}
                  <button
                    type="button"
                    onClick={() => setShowRoomPowerMenu(true)}
                    className="bg-gradient-to-b from-[#231942]/90 to-[#140F26]/95 hover:from-[#2C2052]/95 p-2.5 rounded-xl text-white/95 hover:text-white active:translate-y-[1px] transition-all border border-[#8B5CF6]/45 border-b-[3px] border-b-[#070510] shadow-[0_3px_10px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.2)] shrink-0 cursor-pointer"
                    title="خيارات الغرفة"
                    aria-label="خيارات الغرفة"
                  >
                    <Power size={18} strokeWidth={2.2} />
                  </button>
                </div>
             </header>

             <div className={`flex-1 p-4 gap-3.5 flex flex-col overflow-y-auto relative overflow-x-hidden z-10 ${(activeRoom.background || user.equippedBackgroundId) ? '' : 'bg-dots'}`}>
                {/* Room Synchronized PK Battle Banner */}
                <RoomPkBanner
                  pkBattle={pkBattle}
                  maxSeats={activeRoom.maxSeats || 10}
                  canManage={canManageActiveRoom}
                  onStopPk={handleStopPkBattle}
                />

                {/* Microphones Grid */}

                    <div className="grid grid-cols-5 gap-y-5 gap-x-1 px-0.5 mt-2.5 relative z-10">
                      {Array.from({ length: activeRoom.maxSeats || 10 }, (_, i) => i + 1).map(seatNum => {
                        const maxSeatsCount = activeRoom.maxSeats || 10;
                        const hasNextSameRow = (seatNum - 1) % 5 < 4 && seatNum + 1 <= maxSeatsCount;
                        const occupantHere = currentSeat === seatNum ? user : mockSeatUsers[seatNum];
                        const charmVal = occupantHere ? Math.max(0, Number(seatCharms[seatNum]) || 0) : 0;
                        const occupantNext = hasNextSameRow
                          ? (currentSeat === seatNum + 1 ? user : mockSeatUsers[seatNum + 1])
                          : undefined;
                        const hereId = Number(occupantHere?.id || 0);
                        const nextId = Number(occupantNext?.id || 0);
                        const cpPairKey = hereId > 0 && nextId > 0 && hereId !== nextId
                          ? (hereId < nextId ? `${hereId}:${nextId}` : `${nextId}:${hereId}`)
                          : '';
                        const isAdjacentCpPair = cpPairKey !== '' && cpPairKeySet.has(cpPairKey);

                        return (
                          <div key={seatNum} className="relative flex flex-col items-center">
                            {renderSeatButton(seatNum)}

                            {/* Glowing CP Heart Medal directly between two adjacent seated CP partners */}
                            {isAdjacentCpPair && (
                              <div
                                aria-label="رابطة CP"
                                className="absolute top-[23px] -left-[3px] -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none select-none flex items-center justify-center"
                              >
                                <span
                                  aria-hidden="true"
                                  className="absolute w-8 h-[2px] rounded-full bg-gradient-to-r from-pink-400/80 via-rose-100 to-pink-400/80 blur-[0.4px]"
                                />
                                <span
                                  aria-hidden="true"
                                  className="absolute w-7 h-7 rounded-full bg-pink-400/50 blur-sm animate-pulse"
                                />
                                <img
                                  src={RELATIONSHIP_PERK_SVGA_MAP.seatHeartMedalImg}
                                  alt="CP"
                                  className="relative w-7 h-7 object-contain drop-shadow-[0_2px_6px_rgba(244,114,182,0.85)]"
                                />
                              </div>
                            )}

                            {(() => {
                              const isSeatOwner = Boolean(
                                occupantHere && String(occupantHere.id) === String(activeRoom.ownerId)
                              );
                              const isSeatModerator = Boolean(
                                occupantHere &&
                                  !isSeatOwner &&
                                  Array.isArray(activeRoom.adminIds) &&
                                  activeRoom.adminIds.some((id) => String(id) === String(occupantHere.id))
                              );
                              return (
                                <div className="relative inline-flex items-center justify-center mt-3.5">
                                  {isSeatOwner && (
                                    <span
                                      title="صاحب الغرفة"
                                      aria-label="صاحب الغرفة"
                                      className="absolute -start-[16px] top-1/2 -translate-y-1/2 z-30 w-[13px] h-[13px] rounded-full bg-amber-400 text-[#3B1F00] border border-amber-100/90 shadow-[0_1px_4px_rgba(245,158,11,0.55)] flex items-center justify-center shrink-0 pointer-events-none"
                                    >
                                      <Crown size={7.5} strokeWidth={2.8} />
                                    </span>
                                  )}
                                  {isSeatModerator && (
                                    <span
                                      title="مشرف الغرفة"
                                      aria-label="مشرف الغرفة"
                                      className="absolute -start-[16px] top-1/2 -translate-y-1/2 z-30 w-[13px] h-[13px] rounded-full bg-violet-500 text-white border border-violet-200/90 shadow-[0_1px_4px_rgba(139,92,246,0.55)] flex items-center justify-center shrink-0 pointer-events-none"
                                    >
                                      <Shield size={7.5} strokeWidth={2.7} />
                                    </span>
                                  )}
                                  <span
                                    data-no-translate={currentSeat === seatNum || mockSeatUsers[seatNum] ? 'true' : undefined}
                                    className={`relative z-30 text-[10px] font-black text-center truncate max-w-[54px] transition-all drop-shadow-md ${
                                      currentSeat === seatNum ? 'text-gold drop-shadow-glow' : mockSeatUsers[seatNum] ? 'text-white' : 'text-gray-200'
                                    }`}
                                  >
                                    {currentSeat === seatNum ? user.name : mockSeatUsers[seatNum] ? mockSeatUsers[seatNum].name : `مقعد ${seatNum}`}
                                  </span>
                                </div>
                              );
                            })()}
                            <div className="h-[16px] flex items-center justify-center shrink-0">
                              {charmVal > 0 && (
                                <span
                                  dir="ltr"
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-black/60 border border-pink-400/35 text-[8.5px] font-black text-pink-300 tabular-nums leading-none whitespace-nowrap"
                                >
                                  <Gem size={7} className="text-pink-400 shrink-0" />
                                  <span>{formatSeatCharmValue(charmVal)}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                {/* Messages Area Container (Seamlessly integrated with Room Wallpaper) */}
                <div className="flex-1 flex flex-col relative z-10 min-h-0">
                    <div className="flex-1 flex flex-col-reverse gap-3 overflow-y-auto text-xs px-3 py-3 mask-fade-top" dir={appDir}>
                       {displayedChatRows.map((row) => (
                         <RoomChatMessageRow
                           key={row.message.id}
                           message={row.message}
                           isRoyalCoordinator={row.isRoyalCoordinator}
                           isSystemChat={row.isSystemChat}
                           matchedUser={row.matchedUser}
                           msgAvatar={row.msgAvatar}
                           resolvedVipLevel={row.resolvedVipLevel}
                           resolvedWealthLevel={row.resolvedWealthLevel}
                           resolvedCharismaLevel={row.resolvedCharismaLevel}
                           resolvedFamily={row.resolvedFamily}
                           resolvedBadges={row.resolvedBadges}
                           appLang={appLang}
                           onOpenSenderProfile={handleOpenChatSenderProfile}
                           onPreviewImage={handlePreviewChatImage}
                         />
                       ))}
                    </div>
                  </div>
               </div>

               {/* Floating Lucky Bag (top) + Rocket (above Games) + Games (directly above Gifts) */}
               <FloatingRoomLuckyAndRocketWidget
                 roomLuckyBags={roomLuckyBags}
                 roomRocketState={roomRocketState}
                 userId={user.id}
                 serverClockOffsetRef={serverClockOffsetRef}
                 isLowPerformanceMode={isLowPerformanceMode}
                 onOpenLuckyBag={handleOpenLuckyBagFromWidget}
                 onOpenRocketModal={handleOpenRocketModalFromWidget}
                 onOpenGames={handleOpenGamesFromWidget}
               />

               <footer
                 style={{ paddingBottom: 'calc(0.625rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                 className="px-2.5 pt-2.5 sm:px-3.5 sm:pt-3 flex items-center gap-1.5 sm:gap-2 relative z-10 w-full overflow-hidden"
               >
                  <div className="flex-1 min-w-0 relative group">
                    <button 
                      type="button"
                      onClick={() => setIsFloatingInputOpen(true)}
                      className="w-full min-h-[44px] sm:min-h-[48px] bg-gradient-to-b from-[#231942]/88 to-[#120C24]/92 border border-[#8B5CF6]/45 border-b-[3px] border-b-[#070510] group-hover:border-[#C4B5FD]/60 rounded-2xl px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-[13px] text-start font-bold transition-all shadow-[0_3px_12px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.16)] flex items-center justify-between active:translate-y-[1px] cursor-pointer"
                    >
                      <span className={`truncate ${chatInputValue ? 'text-white' : 'text-[#C4B5FD]/85'}`}>
                        {chatInputValue || (currentSeat !== null ? 'اكتب شيئاً...' : 'قل مرحبا')}
                      </span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <motion.button 
                      whileTap={{ scale: 0.92 }}
                      onClick={async () => {
                        const isSelfMutedByMod = mutedUserIds.includes(String(user.id));
                        if (!isMicOn && isSelfMutedByMod) {
                          return;
                        }
                        const nextMicState = !isMicOn;
                        if (nextMicState) {
                          micBlockedUntilUserTapRef.current = false;
                        }
                        isMicOnRef.current = nextMicState;
                        setIsMicOn(nextMicState);
                        if (!nextMicState) {
                          isSpeakingRef.current = false;
                          setIsSpeaking(false);
                          const liveTrack = streamRef.current?.getAudioTracks?.()[0];
                          if (liveTrack && liveTrack.readyState === 'live') {
                            liveTrack.enabled = false;
                            roomAudioSfuRef.current?.setCaptureMuted(true);
                          }
                        } else {
                          roomAudioSfuRef.current?.resumePlayback().catch(() => {});
                          cloudflareAudioRef.current?.resumePlayback();
                          const liveTrack = streamRef.current?.getAudioTracks?.()[0];
                          if (liveTrack && liveTrack.readyState === 'live') {
                            liveTrack.enabled = true;
                            roomAudioSfuRef.current?.setCaptureMuted(false);
                            void syncLocalTrackToPeers();
                          } else if (currentSeat !== null) {
                            await startListening();
                          }
                        }
                      }}
                      className={`w-10 h-10 sm:w-11.5 sm:h-11.5 rounded-2xl flex items-center justify-center transition-all border border-b-[3px] shrink-0 cursor-pointer
                        ${mutedUserIds.includes(String(user.id))
                          ? 'bg-gradient-to-b from-red-900/85 to-red-950/95 text-red-300 border-red-400/55 border-b-red-950 shadow-[0_3px_10px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.15)]'
                          : isMicOn
                          ? 'bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#D97706] text-white border-[#FFFBEB]/85 border-b-[#92400E] shadow-[0_3px_12px_rgba(245,158,11,0.42),inset_0_1px_0_rgba(255,255,255,0.65)]'
                          : 'bg-gradient-to-b from-[#231942]/90 to-[#140F26]/95 text-white border-[#8B5CF6]/45 border-b-[#070510] shadow-[0_3px_10px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.18)] hover:from-[#2C2052]/95'}
                      `}
                      title={mutedUserIds.includes(String(user.id)) ? 'مكتوم من الإدارة 🔇' : 'المايكروفون 🎙️'}
                    >
                      {isMicOn ? <Mic size={19} strokeWidth={2.5} /> : <MicOff size={19} strokeWidth={2} />}
                    </motion.button>
                    <motion.button 
                      whileTap={{ scale: 0.92 }}
                      onClick={() => setShowRoomPrivateChatModal(true)}
                      className="relative w-10 h-10 sm:w-11.5 sm:h-11.5 rounded-2xl flex items-center justify-center transition-all border border-b-[3px] shrink-0 cursor-pointer bg-gradient-to-b from-[#231942]/90 to-[#140F26]/95 border-[#8B5CF6]/45 border-b-[#070510] text-white shadow-[0_3px_10px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.18)] hover:from-[#2C2052]/95"
                      title="الدردشة الخاصة"
                      aria-label="الدردشة الخاصة"
                    >
                      <MessageSquare size={18} strokeWidth={2.2} />
                      {totalUnreadMessages > 0 && (
                        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-gradient-to-b from-[#FB7185] to-[#DC2626] text-white text-[9px] font-black flex items-center justify-center border border-[#140F26] tabular-nums shadow">
                          {totalUnreadMessages > 99 ? '99+' : totalUnreadMessages}
                        </span>
                      )}
                    </motion.button>
                    {currentSeat !== null && (
                      <motion.button 
                        whileTap={{ scale: 0.92 }}
                        onClick={() => setShowEmojiSheet(true)}
                        className="w-10 h-10 sm:w-11.5 sm:h-11.5 rounded-2xl flex items-center justify-center bg-gradient-to-b from-[#231942]/90 to-[#140F26]/95 hover:from-[#2C2052]/95 border border-[#8B5CF6]/50 border-b-[3px] border-b-[#070510] text-[#FDE68A] shadow-[0_3px_10px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.18)] shrink-0 cursor-pointer"
                        title="تفاعلات الإيموجي الملكية"
                        aria-label="تفاعلات الإيموجي الملكية"
                      >
                        <span className="flex items-center justify-center w-[22px] h-[22px] pointer-events-none">
                          <svg
                            viewBox="0 0 24 24"
                            className="w-[21px] h-[21px]"
                            fill="none"
                            aria-hidden="true"
                          >
                            <defs>
                              <linearGradient id="footerEmojiStroke" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
                                <stop offset="0%" stopColor="#FEF08A" />
                                <stop offset="55%" stopColor="#FBBF24" />
                                <stop offset="100%" stopColor="#F59E0B" />
                              </linearGradient>
                              <linearGradient id="footerEmojiFill" x1="4" y1="4" x2="20" y2="20" gradientUnits="userSpaceOnUse">
                                <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.24" />
                                <stop offset="100%" stopColor="#D97706" stopOpacity="0.08" />
                              </linearGradient>
                            </defs>
                            <circle
                              cx="12"
                              cy="12"
                              r="9"
                              fill="url(#footerEmojiFill)"
                              stroke="url(#footerEmojiStroke)"
                              strokeWidth="1.85"
                            />
                            <path
                              d="M8.1 10.3C8.55 9.15 9.95 9.15 10.4 10.3"
                              stroke="#FEF08A"
                              strokeWidth="1.85"
                              strokeLinecap="round"
                            />
                            <path
                              d="M13.6 10.3C14.05 9.15 15.45 9.15 15.9 10.3"
                              stroke="#FEF08A"
                              strokeWidth="1.85"
                              strokeLinecap="round"
                            />
                            <path
                              d="M8.4 13.75C9.45 16.05 14.55 16.05 15.6 13.75"
                              stroke="url(#footerEmojiStroke)"
                              strokeWidth="1.85"
                              strokeLinecap="round"
                            />
                            <circle cx="7.4" cy="12.5" r="0.9" fill="#F472B6" fillOpacity="0.65" />
                            <circle cx="16.6" cy="12.5" r="0.9" fill="#F472B6" fillOpacity="0.65" />
                          </svg>
                        </span>
                      </motion.button>
                    )}
                    {canManageActiveRoom ? (
                      micRequests.length > 0 && (
                        <motion.button
                          whileTap={{ scale: 0.92 }}
                          onClick={() => setShowMicRequestsModal(true)}
                          className="relative w-10 h-10 sm:w-11.5 sm:h-11.5 rounded-2xl flex items-center justify-center bg-gradient-to-b from-[#7C3AED]/45 to-[#4C1D95]/75 border border-[#8B5CF6]/65 border-b-[3px] border-b-[#1E0A3C] text-[#DDD6FE] shadow-[0_3px_10px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.22)] shrink-0 cursor-pointer"
                          title="طلبات الصعود للمايك ✋"
                        >
                          <Hand size={19} strokeWidth={2.2} />
                          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#F59E0B] text-white text-[9px] font-black flex items-center justify-center border border-[#140F26] tabular-nums">
                            {micRequests.length}
                          </span>
                        </motion.button>
                      )
                    ) : currentSeat === null ? (
                      (() => {
                        const hasRequested = micRequests.some(r => String(r.userId) === String(user.id));
                        return (
                          <motion.button
                            whileTap={{ scale: 0.92 }}
                            onClick={() => handleMicRequestAction(hasRequested ? 'cancel' : 'request')}
                            className={`w-10 h-10 sm:w-11.5 sm:h-11.5 rounded-2xl flex items-center justify-center border border-b-[3px] shadow-[0_3px_10px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.18)] shrink-0 transition-all cursor-pointer ${
                              hasRequested
                                ? 'bg-gradient-to-b from-[#7C3AED]/45 to-[#4C1D95]/75 border-[#8B5CF6] border-b-[#1E0A3C] text-[#DDD6FE]'
                                : 'bg-gradient-to-b from-[#231942]/90 to-[#140F26]/95 border-[#8B5CF6]/45 border-b-[#070510] text-[#C4B5FD] hover:border-[#8B5CF6]/70'
                            }`}
                            title={hasRequested ? 'إلغاء طلب المايك ✋' : 'طلب الصعود للمايك ✋'}
                          >
                            <Hand size={19} strokeWidth={2.2} />
                          </motion.button>
                        );
                      })()
                    ) : null}
                    <motion.button
                      whileTap={{ scale: 0.92 }}
                      onClick={() => setShowRoomToolsModal(true)}
                      className="w-10 h-10 sm:w-11.5 sm:h-11.5 rounded-2xl flex items-center justify-center bg-gradient-to-b from-[#231942]/90 to-[#140F26]/95 border border-[#8B5CF6]/45 border-b-[3px] border-b-[#070510] text-white shadow-[0_3px_10px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.18)] hover:from-[#2C2052]/95 hover:border-[#C4B5FD]/60 transition-all shrink-0 cursor-pointer"
                      title="إدارة الغرفة والتفاعل"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        className="w-[21px] h-[21px]"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.95"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M7.05 3.25C4.95 3.25 3.25 4.95 3.25 7.05C3.25 9.15 4.95 10.85 7.05 10.85H9.95C10.45 10.85 10.85 10.45 10.85 9.95V7.05C10.85 4.95 9.15 3.25 7.05 3.25Z" />
                        <path d="M16.95 3.25C19.05 3.25 20.75 4.95 20.75 7.05C20.75 9.15 19.05 10.85 16.95 10.85H14.05C13.55 10.85 13.15 10.45 13.15 9.95V7.05C13.15 4.95 14.85 3.25 16.95 3.25Z" />
                        <path d="M7.05 20.75C4.95 20.75 3.25 19.05 3.25 16.95C3.25 14.85 4.95 13.15 7.05 13.15H9.95C10.45 13.15 10.85 13.55 10.85 14.05V16.95C10.85 19.05 9.15 20.75 7.05 20.75Z" />
                        <path d="M16.95 20.75C19.05 20.75 20.75 19.05 20.75 16.95C20.75 14.85 19.05 13.15 16.95 13.15H14.05C13.55 13.15 13.15 13.55 13.15 14.05V16.95C13.15 19.05 14.85 20.75 16.95 20.75Z" />
                      </svg>
                    </motion.button>
                    <motion.button 
                      ref={giftBtnRef}
                      whileTap={{ scale: 0.92 }}
                      onClick={() => {
                        setPreselectedGiftTarget(null);
                        setShowGifts(true);
                      }}
                      className="w-11 h-11 sm:w-12 sm:h-12 rounded-full p-[2px] border-b-[3px] border-b-[#78350F] shadow-[0_4px_12px_rgba(251,191,36,0.36),inset_0_1px_0_rgba(255,255,255,0.75)] transition-transform shrink-0 cursor-pointer"
                      style={{ background: 'linear-gradient(135deg, #F9A8D4 0%, #FDE68A 34%, #86EFAC 68%, #93C5FD 100%)' }}
                      title="الهدايا"
                      aria-label="الهدايا"
                    >
                      <span className="w-full h-full rounded-full bg-[#120D21]/92 flex items-center justify-center overflow-hidden">
                        <svg viewBox="0 0 36 36" className="w-7.5 h-7.5 sm:w-8 sm:h-8" fill="none" aria-hidden="true">
                          <defs>
                            <linearGradient id="footerGiftBoxLeft" x1="7" y1="17" x2="18" y2="30" gradientUnits="userSpaceOnUse">
                              <stop offset="0%" stopColor="#FB7185" />
                              <stop offset="100%" stopColor="#E11D48" />
                            </linearGradient>
                            <linearGradient id="footerGiftBoxRight" x1="18" y1="17" x2="29" y2="30" gradientUnits="userSpaceOnUse">
                              <stop offset="0%" stopColor="#F97316" />
                              <stop offset="100%" stopColor="#EF4444" />
                            </linearGradient>
                            <linearGradient id="footerGiftLidTop" x1="8" y1="10" x2="28" y2="19" gradientUnits="userSpaceOnUse">
                              <stop offset="0%" stopColor="#FFF7ED" />
                              <stop offset="60%" stopColor="#FFE4E6" />
                              <stop offset="100%" stopColor="#FECDD3" />
                            </linearGradient>
                            <linearGradient id="footerGiftRibbon" x1="14" y1="6" x2="22" y2="30" gradientUnits="userSpaceOnUse">
                              <stop offset="0%" stopColor="#FEF08A" />
                              <stop offset="50%" stopColor="#FBBF24" />
                              <stop offset="100%" stopColor="#F59E0B" />
                            </linearGradient>
                          </defs>
                          {/* Box front-left & front-right isometric faces */}
                          <path d="M8.5 16.5L18 20.6V30.2L8.5 25.8V16.5Z" fill="url(#footerGiftBoxLeft)" />
                          <path d="M27.5 16.5L18 20.6V30.2L27.5 25.8V16.5Z" fill="url(#footerGiftBoxRight)" />
                          {/* Vertical gold ribbons on box */}
                          <path d="M12.2 18.1L14.5 19.1V28.6L12.2 27.5V18.1Z" fill="url(#footerGiftRibbon)" />
                          <path d="M23.8 18.1L21.5 19.1V28.6L23.8 27.5V18.1Z" fill="url(#footerGiftRibbon)" />
                          {/* Lid side thickness */}
                          <path d="M7.2 14.3L18 19L28.8 14.3V17.4L18 22.1L7.2 17.4V14.3Z" fill="#FDA4AF" />
                          {/* Lid top */}
                          <path d="M7.2 14.3L18 9.6L28.8 14.3L18 19L7.2 14.3Z" fill="url(#footerGiftLidTop)" />
                          {/* Cross ribbons across lid */}
                          <path d="M11.6 12.4L14.2 11.3L24.4 16.2L21.8 17.3L11.6 12.4Z" fill="url(#footerGiftRibbon)" />
                          <path d="M24.4 12.4L21.8 11.3L11.6 16.2L14.2 17.3L24.4 12.4Z" fill="url(#footerGiftRibbon)" />
                          {/* Lid ribbon vertical drops */}
                          <path d="M11.6 16.2L14.2 17.3V20.4L11.6 19.3V16.2Z" fill="#F59E0B" />
                          <path d="M24.4 16.2L21.8 17.3V20.4L24.4 19.3V16.2Z" fill="#F59E0B" />
                          {/* Plump golden bow loops */}
                          <path d="M17.4 12.6C14.5 12.6 11.5 10.7 12.2 8.2C12.8 6.2 15.8 7.5 17.6 11.2L17.4 12.6Z" fill="url(#footerGiftRibbon)" stroke="#FDE047" strokeWidth="0.5" />
                          <path d="M18.6 12.6C21.5 12.6 24.5 10.7 23.8 8.2C23.2 6.2 20.2 7.5 18.4 11.2L18.6 12.6Z" fill="url(#footerGiftRibbon)" stroke="#FDE047" strokeWidth="0.5" />
                          {/* Center bow knot */}
                          <ellipse cx="18" cy="12" rx="1.8" ry="1.45" fill="#FEF08A" stroke="#F59E0B" strokeWidth="0.6" />
                        </svg>
                      </span>
                    </motion.button>
                  </div>
               </footer>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Power Menu Overlay (Minimize 'يحفظ' / Exit 'مخرج') - rendered above room effects */}
      <AnimatePresence>
        {activeRoom && !isRoomMinimized && showRoomPowerMenu && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            onClick={() => setShowRoomPowerMenu(false)}
            className="fixed inset-0 z-[75] bg-black/78 flex items-center justify-center p-6 select-none"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center gap-14"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => {
                  setShowRoomPowerMenu(false);
                  isRoomMinimizedRef.current = true;
                  setIsRoomMinimized(true);
                }}
                className="flex flex-col items-center gap-2.5 group cursor-pointer active:scale-95 transition-transform"
              >
                <div className="w-[74px] h-[74px] rounded-full bg-gradient-to-b from-[#A855F7] to-[#9333EA] shadow-[0_10px_28px_rgba(147,51,234,0.45)] flex items-center justify-center text-white">
                  <svg viewBox="0 0 24 24" className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="4 14 10 14 10 20" />
                    <polyline points="20 10 14 10 14 4" />
                    <line x1="14" y1="10" x2="21" y2="3" />
                    <line x1="3" y1="21" x2="10" y2="14" />
                  </svg>
                </div>
                <span className="text-white text-sm font-black tracking-wide">يحفظ</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowRoomPowerMenu(false);
                  handleExitRoom();
                }}
                className="flex flex-col items-center gap-2.5 group cursor-pointer active:scale-95 transition-transform"
              >
                <div className="w-[74px] h-[74px] rounded-full bg-gradient-to-b from-[#A855F7] to-[#9333EA] shadow-[0_10px_28px_rgba(147,51,234,0.45)] flex items-center justify-center text-white">
                  <Power size={32} strokeWidth={2.5} />
                </div>
                <span className="text-white text-sm font-black tracking-wide">مخرج</span>
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hidden Room Chat Image Picker (Wealth Level >= 5) */}
      <input
        ref={roomChatImageInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleRoomChatImageSelected}
      />

      {/* Full-size Preview Modal for Room Chat Images */}
      <AnimatePresence>
        {roomPreviewImageUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setRoomPreviewImageUrl(null)}
            className="fixed inset-0 z-[120] bg-black/90 flex items-center justify-center p-4"
          >
            <button
              type="button"
              onClick={() => setRoomPreviewImageUrl(null)}
              aria-label="إغلاق الصورة"
              className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 border border-white/25 text-white flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
            >
              <X size={20} />
            </button>
            <motion.img
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              src={roomPreviewImageUrl}
              alt="معاينة الصورة"
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[85vh] rounded-2xl object-contain shadow-2xl border border-white/15"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sticky Mobile Keyboard Floating Input Bar - rendered above room effects */}
      <AnimatePresence>
        {activeRoom && !isRoomMinimized && isFloatingInputOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsFloatingInputOpen(false)}
              className="fixed inset-0 z-[60] bg-transparent"
            />
            <motion.div 
              dir="rtl"
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              transition={{ type: 'tween', duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              style={{
                bottom: `${keyboardBottomOffset}px`,
                paddingBottom:
                  keyboardBottomOffset > 20
                    ? '0.625rem'
                    : 'calc(0.625rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))',
              }}
              className="fixed inset-x-0 z-[61] px-2.5 pt-2.5 bg-black/95 border-t border-gold/40 shadow-[0_-10px_35px_rgba(0,0,0,0.9)] flex items-center gap-2"
            >
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={handleTriggerRoomImagePicker}
                disabled={isSendingRoomImage}
                title={getUserWealthInfo(user).level >= 5 ? 'إرسال صورة' : 'إرسال الصور متاح بدايةً من مستوى الثراء 5'}
                aria-label="إرسال صورة"
                className={`relative w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-all cursor-pointer ${
                  getUserWealthInfo(user).level >= 5
                    ? 'bg-violet-600/30 border-amber-300/50 text-amber-200 hover:bg-violet-600/45'
                    : 'bg-white/10 border-white/15 text-gray-400 hover:text-gray-200'
                }`}
              >
                {isSendingRoomImage ? (
                  <Loader2 size={17} className="animate-spin text-amber-300" />
                ) : (
                  <ImageIcon size={17} />
                )}
                {getUserWealthInfo(user).level < 5 && (
                  <span className="absolute -bottom-1 -left-1 w-4 h-4 rounded-full bg-black border border-amber-400/70 flex items-center justify-center">
                    <Lock size={9} className="text-amber-300" />
                  </span>
                )}
              </motion.button>
              <input 
                ref={floatingInputRef}
                type="text" 
                value={chatInputValue}
                onChange={(e) => setChatInputValue(e.target.value)}
                placeholder="ابدأ في كتابة شيء مميز..." 
                className="flex-1 min-w-0 bg-white/10 border border-white/20 focus:border-gold focus:bg-black/80 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none font-bold transition-all placeholder:text-gray-400 shadow-inner"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && chatInputValue.trim()) {
                    const msgText = chatInputValue;
                    setChatInputValue('');
                    setIsFloatingInputOpen(false);
                    sendRoomChatMessage(msgText, 'msg');
                  }
                }}
              />
              <motion.button
                whileTap={{ scale: 0.92 }}
                onClick={() => {
                  if (chatInputValue.trim()) {
                    const msgText = chatInputValue;
                    setChatInputValue('');
                    setIsFloatingInputOpen(false);
                    sendRoomChatMessage(msgText, 'msg');
                  }
                }}
                className={`px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all shrink-0 shadow-lg ${
                  chatInputValue.trim() 
                    ? 'gold-gradient-bg text-white shadow-glow border border-gold' 
                    : 'bg-white/10 border border-white/10 text-gray-500 cursor-not-allowed'
                }`}
                disabled={!chatInputValue.trim()}
              >
                <Send size={14} className="rtl:rotate-180" />
                <span>إرسال</span>
              </motion.button>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Fixed Bottom Nav (Sculpted 3D Royal Dock & Medallions) — fixed tab row + dedicated bottom safe-area continuation */}
      <nav 
        className={`absolute bottom-0 left-0 right-0 bg-gradient-to-b from-[#FFFFFF] via-[#FBF9FF] to-[#EDE5FF] border-t-[2px] border-[#EAB308]/65 flex-col z-40 shadow-[0_-10px_28px_rgba(76,29,149,0.12),inset_0_1.5px_0_rgba(255,251,235,0.95)] select-none ${
          isSoftKeyboardOpen ? 'hidden' : 'flex'
        }`} 
        dir={appDir}
      >
        <div className="w-full h-[4.5rem] px-2 pt-1.5 pb-1.5 flex items-center justify-between gap-1 shrink-0">
        {/* Tab 1: الصفحة الرئيسية */}
        <button
          type="button"
          onClick={() => {
            navigateToMainTab('rooms');
            setRoomFilter('all');
          }}
          className={`relative flex-1 min-w-0 min-h-[48px] h-full rounded-2xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors duration-200 group px-1 py-1 overflow-hidden ${
            currentPage === 'rooms'
              ? 'bg-gradient-to-b from-[#FFFDF7] via-[#F9F4FF] to-[#EAE0FF] border border-[#FDE047] border-b-[3px] border-b-[#B45309] shadow-[0_3px_10px_rgba(217,119,6,0.16),inset_0_1.5px_0_#FFFFFF]'
              : 'border border-transparent hover:bg-white/60 active:opacity-80'
          }`}
        >
          <div
            className={`absolute top-0 w-10 h-[3.5px] rounded-b-full bg-gradient-to-r from-[#5B21B6] via-[#FDE047] to-[#5B21B6] shadow-[0_2px_8px_rgba(245,158,11,0.45)] origin-center transition-[transform,opacity] duration-300 ease-out ${
              currentPage === 'rooms' ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
            }`}
          />
          <BottomNavMedallion type="home" active={currentPage === 'rooms'} />
          <span className={`text-[10px] leading-none whitespace-nowrap transition-colors duration-200 ${
            currentPage === 'rooms'
              ? 'font-black text-[#4C1D95]'
              : 'font-bold text-[#6B5F86]'
          }`}>
            الرئيسية
          </span>
        </button>

        {/* Tab 2: اللحظات */}
        <button
          type="button"
          onClick={() => navigateToMainTab('moments')}
          className={`relative flex-1 min-w-0 min-h-[48px] h-full rounded-2xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors duration-200 group px-1 py-1 overflow-hidden ${
            currentPage === 'moments'
              ? 'bg-gradient-to-b from-[#FFFDF7] via-[#F9F4FF] to-[#EAE0FF] border border-[#FDE047] border-b-[3px] border-b-[#B45309] shadow-[0_3px_10px_rgba(217,119,6,0.16),inset_0_1.5px_0_#FFFFFF]'
              : 'border border-transparent hover:bg-white/60 active:opacity-80'
          }`}
        >
          <div
            className={`absolute top-0 w-10 h-[3.5px] rounded-b-full bg-gradient-to-r from-[#5B21B6] via-[#FDE047] to-[#5B21B6] shadow-[0_2px_8px_rgba(245,158,11,0.45)] origin-center transition-[transform,opacity] duration-300 ease-out ${
              currentPage === 'moments' ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
            }`}
          />
          <BottomNavMedallion type="moments" active={currentPage === 'moments'} />
          <span className={`text-[10px] leading-none whitespace-nowrap transition-colors duration-200 ${
            currentPage === 'moments'
              ? 'font-black text-[#4C1D95]'
              : 'font-bold text-[#6B5F86]'
          }`}>
            اللحظات
          </span>
        </button>

        {/* Tab 3: الرسالة */}
        <button
          type="button"
          onClick={() => navigateToMainTab('chat')}
          className={`relative flex-1 min-w-0 min-h-[48px] h-full rounded-2xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors duration-200 group px-1 py-1 overflow-hidden ${
            currentPage === 'chat'
              ? 'bg-gradient-to-b from-[#FFFDF7] via-[#F9F4FF] to-[#EAE0FF] border border-[#FDE047] border-b-[3px] border-b-[#B45309] shadow-[0_3px_10px_rgba(217,119,6,0.16),inset_0_1.5px_0_#FFFFFF]'
              : 'border border-transparent hover:bg-white/60 active:opacity-80'
          }`}
        >
          <div
            className={`absolute top-0 w-10 h-[3.5px] rounded-b-full bg-gradient-to-r from-[#5B21B6] via-[#FDE047] to-[#5B21B6] shadow-[0_2px_8px_rgba(245,158,11,0.45)] origin-center transition-[transform,opacity] duration-300 ease-out ${
              currentPage === 'chat' ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
            }`}
          />
          <div className="relative">
            <BottomNavMedallion type="messages" active={currentPage === 'chat'} />
            {totalUnreadMessages > 0 && (
              <span className="absolute -top-0.5 -end-1.5 bg-gradient-to-b from-[#FB7185] to-[#DC2626] text-white text-[9px] font-black px-1.5 py-0.2 rounded-full shadow-[0_2px_4px_rgba(220,38,38,0.4)] leading-tight border border-white tabular-nums">
                {totalUnreadMessages > 99 ? '99+' : totalUnreadMessages}
              </span>
            )}
          </div>
          <span className={`text-[10px] leading-none whitespace-nowrap transition-colors duration-200 ${
            currentPage === 'chat' 
              ? 'font-black text-[#4C1D95]' 
              : 'font-bold text-[#6B5F86]'
          }`}>
            الرسالة
          </span>
        </button>

        {/* Tab 4: أنا */}
        <button
          type="button"
          onClick={() => navigateToMainTab('profile')}
          className={`relative flex-1 min-w-0 min-h-[48px] h-full rounded-2xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors duration-200 group px-1 py-1 overflow-hidden ${
            currentPage === 'profile'
              ? 'bg-gradient-to-b from-[#FFFDF7] via-[#F9F4FF] to-[#EAE0FF] border border-[#FDE047] border-b-[3px] border-b-[#B45309] shadow-[0_3px_10px_rgba(217,119,6,0.16),inset_0_1.5px_0_#FFFFFF]'
              : 'border border-transparent hover:bg-white/60 active:opacity-80'
          }`}
        >
          <div
            className={`absolute top-0 w-10 h-[3.5px] rounded-b-full bg-gradient-to-r from-[#5B21B6] via-[#FDE047] to-[#5B21B6] shadow-[0_2px_8px_rgba(245,158,11,0.45)] origin-center transition-[transform,opacity] duration-300 ease-out ${
              currentPage === 'profile' ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
            }`}
          />
          <BottomNavMedallion type="profile" active={currentPage === 'profile'} />
          <span className={`text-[10px] leading-none whitespace-nowrap transition-colors duration-200 ${
            currentPage === 'profile' 
              ? 'font-black text-[#4C1D95]' 
              : 'font-bold text-[#6B5F86]'
          }`}>
            أنا
          </span>
        </button>
        </div>
        {/* Dedicated empty safe-area continuation behind phone navigation buttons (keeps tab buttons fixed size & position) */}
        <div
          aria-hidden="true"
          className="w-full shrink-0 bg-gradient-to-b from-[#EDE5FF] to-[#E6DCFB]"
          style={{ height: 'var(--safe-bottom, env(safe-area-inset-bottom, 0px))' }}
        />
      </nav>


      {/* Games Sheet Inside Room (Page 1: Royal Games | Page 2: Group Games incl. LUDO) */}
      <AnimatePresence>
        {showCustomButtonsSheet && (
          <SwipeBottomSheet
            isOpen={showCustomButtonsSheet}
            onClose={() => setShowCustomButtonsSheet(false)}
            dir={appDir}
            headerDragHeight={76}
            overlayClassName="fixed inset-0 z-[60] flex items-end justify-center font-sans"
            backdropClassName="fixed inset-0 bg-black/48"
            sheetStyle={{ paddingBottom: 'calc(1.5rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
            sheetClassName="relative z-10 w-full max-w-md rounded-t-[32px] border-t border-[#8B5CF6]/45 bg-[#140F26] px-5 pt-5 h-[calc(52dvh+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] max-h-[82dvh] flex flex-col gap-4 text-start"
          >
              {/* Top notch indicator bar */}
              <div data-sheet-handle="true" className="w-12 h-1.5 bg-white/25 rounded-full mx-auto shrink-0 touch-none" />

              {/* Title, Page Tabs & Close */}
              <div className="flex justify-between items-center border-b border-white/10 pb-3.5 gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-[#7C3AED]/25 border border-[#8B5CF6]/40 flex items-center justify-center text-[#FBBF24] shrink-0">
                    <Gamepad2 size={18} strokeWidth={2.5} />
                  </div>
                  <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl border border-white/10">
                    <button
                      type="button"
                      onClick={() => setGamesSheetPage('royal')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                        gamesSheetPage === 'royal'
                          ? 'bg-gradient-to-l from-[#7C3AED] to-[#6D28D9] text-white shadow'
                          : 'text-gray-300 hover:text-white'
                      }`}
                    >
                      الألعاب الملكية
                    </button>
                    <button
                      type="button"
                      onClick={() => setGamesSheetPage('group')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                        gamesSheetPage === 'group'
                          ? 'bg-gradient-to-l from-[#10B981] to-[#059669] text-white shadow'
                          : 'text-gray-300 hover:text-white'
                      }`}
                    >
                      <span>مجموعة الألعاب</span>
                      {activeGroupGame && activeGroupGame.status !== 'finished' && (
                        <span className="w-2 h-2 rounded-full bg-amber-300 animate-pulse" />
                      )}
                    </button>
                  </div>
                </div>
                <button 
                   onClick={() => setShowCustomButtonsSheet(false)}
                   className="bg-white/10 p-2 rounded-xl text-[#DDD6FE] hover:bg-[#7C3AED]/30 transition-colors cursor-pointer shrink-0"
                >
                  <X size={16} strokeWidth={3} />
                </button>
              </div>

              {/* Flipable Pages Content */}
              <div className="flex-1 overflow-y-auto pr-1">
                {gamesSheetPage === 'royal' ? (
                  customButtons.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-6 gap-2 opacity-60">
                      <span className="text-3xl">🎮</span>
                      <span className="text-xs text-gray-400 font-bold">لا توجد ألعاب متوفرة حالياً</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-4 gap-3.5 py-2">
                      {customButtons.map((item) => {
                        const isSkyThrone = item.id === 'sky_throne';
                        const isSlotsSpin = item.id === 'slots_spin';
                        const isBearFeast = item.id === 'bear_feast';
                        const isFruit77 = item.id === 'fruit77';
                        const isFruitGrid = item.id === 'fruit_grid';
                        const isFishing = item.id === 'fishing';
                        const isRsgCrash = item.id === 'rsg_crash';
                        const isRsgCoinflip = item.id === 'rsg_coinflip';
                        const isRsgKeno = item.id === 'rsg_keno';

                        return (
                          <motion.button
                            key={item.id}
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={() => {
                              setShowCustomButtonsSheet(false);
                              setSelectedGame(item);
                            }}
                            className="flex flex-col items-center gap-1.5 group cursor-pointer relative"
                          >
                            <div className={`w-14 h-14 rounded-2xl bg-white/5 border shadow-md overflow-hidden relative transition-all flex items-center justify-center ${
                              isSkyThrone
                                ? 'border-[#FDE047] shadow-[0_0_18px_rgba(250,204,21,0.6)] bg-gradient-to-b from-[#581C87] to-[#1E0738]'
                                : isSlotsSpin
                                ? 'border-amber-300/90 shadow-[0_0_16px_rgba(250,204,21,0.45)] bg-gradient-to-b from-[#4C12A8] to-[#120438]'
                                : isFruitGrid
                                ? 'border-yellow-400/80 shadow-[0_0_15px_rgba(147,51,234,0.45)] bg-gradient-to-b from-[#6B21D6] to-[#26075C]'
                                : isBearFeast
                                ? 'border-yellow-400/80 shadow-[0_0_15px_rgba(245,158,11,0.35)] bg-gradient-to-tr from-[#0d1645] to-[#1e1b4b]' 
                                : isFishing
                                ? 'border-cyan-400/50 shadow-[0_0_10px_rgba(6,182,212,0.2)]'
                                : isFruit77
                                ? 'border-purple-400/50 shadow-[0_0_10px_rgba(168,85,247,0.2)]'
                                : isRsgCrash
                                ? 'border-cyan-300/85 shadow-[0_0_14px_rgba(0,232,255,0.45)] bg-[#0b0a18]'
                                : isRsgCoinflip
                                ? 'border-amber-300/85 shadow-[0_0_14px_rgba(251,191,36,0.4)] bg-[#160f33]'
                                : isRsgKeno
                                ? 'border-fuchsia-400/85 shadow-[0_0_14px_rgba(232,121,249,0.45)] bg-[#140d2d]'
                                : 'border-white/15 group-hover:border-gold/60'
                            }`}>
                              {item.image && brokenGameImages[item.id] !== item.image ? (
                                <img 
                                  key={item.image}
                                  src={item.image} 
                                  alt={item.name}
                                  loading="eager"
                                  decoding="async"
                                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                                  referrerPolicy="no-referrer"
                                  onError={() => setBrokenGameImages(prev => ({ ...prev, [item.id]: item.image }))}
                                />
                              ) : isFruitGrid ? (
                                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-[#6B21D6] via-[#4C12A8] to-[#26075C]">
                                  <span className="text-xl drop-shadow-md select-none leading-none">🍓</span>
                                  <span className="text-[9px] font-black italic text-[#FACC15] leading-tight mt-0.5" style={{ fontFamily: 'Georgia, serif' }}>
                                    Fruit
                                  </span>
                                </div>
                              ) : isBearFeast ? (
                                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-tr from-amber-600/30 via-orange-500/20 to-yellow-400/30">
                                  <span className="text-2xl drop-shadow-md select-none">🐻</span>
                                </div>
                              ) : (
                                <div className="w-full h-full flex items-center justify-center bg-white/5 text-xl">
                                  🎮
                                </div>
                              )}
                              <div className="absolute inset-0 bg-black/10 group-hover:bg-transparent transition-all" />
                            </div>
                            <span className={`text-[10px] font-bold text-center line-clamp-1 w-full truncate ${
                              isSlotsSpin || isFruitGrid
                                ? 'text-amber-300 font-black'
                                : isBearFeast || isRsgCoinflip
                                ? 'text-yellow-300 font-black'
                                : isRsgCrash
                                ? 'text-cyan-300 font-black'
                                : isRsgKeno
                                ? 'text-fuchsia-300 font-black'
                                : 'text-gray-200 group-hover:text-gold'
                            }`}>
                              {item.name}
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>
                  )
                ) : (
                  /* Page 2: مجموعة الألعاب */
                  <div className="grid grid-cols-4 gap-3.5 py-2">
                    {/* LUDO Primary Group Game Tile */}
                    {(() => {
                      const hasActiveLudo = Boolean(
                        activeGroupGame?.kind === 'ludo' && activeGroupGame.status !== 'finished'
                      );
                      const isFinishedParticipant = Boolean(
                        activeGroupGame?.kind === 'ludo' &&
                          activeGroupGame.status === 'finished' &&
                          (Number(activeGroupGame.hostId) === Number(user.id) ||
                            activeGroupGame.players.some((p) => Number(p.userId) === Number(user.id)))
                      );
                      return (
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => {
                            setShowCustomButtonsSheet(false);
                            if (hasActiveLudo || isFinishedParticipant) {
                              setIsLudoModalOpen(true);
                            } else {
                              setIsEditingLudoLobby(false);
                              setShowLudoSetupModal(true);
                            }
                          }}
                          className="flex flex-col items-center gap-1.5 group cursor-pointer relative"
                        >
                          <div className="w-16 h-16 rounded-2xl bg-black/40 border border-emerald-400/45 shadow-[0_6px_16px_rgba(16,185,129,0.28)] overflow-visible relative flex items-center justify-center p-1">
                            <LudoLogo3D className="w-15 h-11 drop-shadow-md" />
                            {hasActiveLudo && activeGroupGame && (
                              <>
                                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-[#140F26] animate-pulse" />
                                <span
                                  dir="ltr"
                                  className="absolute -bottom-1.5 px-1.5 py-0.5 rounded-full bg-emerald-500 text-[#052E16] border border-[#140F26] text-[9px] font-black leading-none shadow"
                                >
                                  {activeGroupGame.players.length}/4
                                </span>
                              </>
                            )}
                          </div>
                          <span className="text-[11px] font-bold tracking-wide text-gray-200 group-hover:text-emerald-300">
                            LUDO
                          </span>
                        </motion.button>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* Page Switch Dots / Quick Flip */}
              <div className="flex items-center justify-center gap-2 pt-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setGamesSheetPage('royal')}
                  aria-label="الألعاب الملكية"
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    gamesSheetPage === 'royal' ? 'w-6 bg-[#8B5CF6]' : 'w-2 bg-white/25 hover:bg-white/45'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setGamesSheetPage('group')}
                  aria-label="مجموعة الألعاب"
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    gamesSheetPage === 'group' ? 'w-6 bg-[#10B981]' : 'w-2 bg-white/25 hover:bg-white/45'
                  }`}
                />
              </div>
            </SwipeBottomSheet>
        )}
      </AnimatePresence>

      {/* Real-Time Room Participants List Modal */}
      <AnimatePresence>
        {showRoomParticipantsModal && activeRoom && (
          <SwipeBottomSheet
            isOpen={showRoomParticipantsModal}
            onClose={() => setShowRoomParticipantsModal(false)}
            dir={appDir}
            headerDragHeight={68}
            overlayClassName="fixed inset-0 z-[65] flex flex-col justify-end pointer-events-auto select-none"
            backdropClassName="fixed inset-0 bg-black/65 z-0"
            sheetStyle={{ paddingBottom: 'var(--safe-bottom, env(safe-area-inset-bottom, 0px))' }}
            sheetClassName="relative z-10 w-full max-w-md mx-auto bg-white border-t border-[#DDD6FE] text-[#1B1333] rounded-t-[26px] flex flex-col overflow-hidden h-[calc(430px+var(--safe-bottom,env(safe-area-inset-bottom,0px)))] max-h-[85dvh]"
          >
              {/* Modal Header */}
              <div data-sheet-handle="true" className="flex items-center justify-between px-4 py-3 border-b border-[#8B5CF6]/25 bg-[#140F26] shrink-0 touch-none">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#7C3AED]/25 border border-[#8B5CF6]/45 flex items-center justify-center text-[#C4B5FD]">
                    <Users size={16} strokeWidth={2.5} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white flex items-center gap-2">
                      <span>المتواجدون في الغرفة</span>
                      <span className="bg-[#7C3AED] text-white text-[11px] font-black px-2 py-0.5 rounded-full tabular-nums">
                        {displayedRoomParticipants.length}
                      </span>
                    </h3>
                    <p className="text-[10px] text-[#C4B5FD] font-medium flex items-center gap-1">
                      <span className={`w-1.5 h-1.5 rounded-full bg-[#22C55E] inline-block ${isLowPerformanceMode ? '' : 'animate-pulse'}`} />
                      قائمة محدثة بالوقت الفعلي
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowRoomParticipantsModal(false)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/15 text-[#DDD6FE] transition-colors cursor-pointer"
                >
                  <X size={16} strokeWidth={2.5} />
                </button>
              </div>

              {/* Real-Time Participants List (Crisp White Body) */}
              <div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-2 bg-white">
                {displayedRoomParticipants.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-[#5B507A] text-xs gap-2">
                    <Users size={28} className="text-[#7C3AED]/40" />
                    <span className="font-bold">لا يوجد متواجدون حالياً</span>
                  </div>
                ) : (
                  displayedRoomParticipants.map((p) => {
                    const isSelf = String(p.id) === String(user.id);
                    const isSeated = p.seatNum !== null && p.seatNum !== undefined;
                    return (
                      <div
                        key={String(p.id)}
                        className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-[#F7F6FB] hover:bg-[#F5F3FF] border border-[#E5E0F3] transition-colors shadow-2xs"
                      >
                        <div
                          onClick={() => {
                            const foundReg = registeredUsers.find(u => u.user && String(u.user.id) === String(p.id));
                            setSelectedProfileUser(foundReg ? foundReg.user : {
                              id: Number(p.id) || 0,
                              name: p.name,
                              avatar: p.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150',
                              level: p.level || 1,
                              gifts: 0,
                              followers: 0,
                              country: p.country || 'الوطن العربي 🌍'
                            });
                            setProfileViewType('mini');
                          }}
                          className="flex items-center gap-3.5 min-w-0 flex-1 cursor-pointer"
                        >
                          <div className="relative shrink-0">
                            <AvatarWithFrame
                              src={p.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'}
                              name={p.name}
                              frameId={p.equippedFrameId}
                              size={38}
                              animated={!isLowPerformanceMode}
                              avatarClassName="border border-[#DDD6FE] bg-[#EDE9FE]"
                            />
                            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#22C55E] border-2 border-white z-30" />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span data-no-translate="true" className="text-xs font-black text-[#1B1333] truncate">{p.name}</span>
                              {(() => {
                                const staffMatch = registeredUsers.find(u => u.user && String(u.user.id) === String(p.id))?.user || p;
                                return <StaffRoleBadge user={staffMatch} size="xs" showRoleFallback />;
                              })()}
                              {isSelf && (
                                <span className="text-[9px] bg-[#EDE9FE] text-[#6D28D9] border border-[#DDD6FE] px-1.5 py-0.5 rounded font-black shrink-0">أنت</span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <IdBadgeChip id={p.id} size="xs" />
                              <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-md ${
                                isSeated
                                  ? 'bg-amber-50 text-[#B45309] border border-amber-200'
                                  : 'bg-[#EDE9FE] text-[#5B21B6] border border-[#DDD6FE]'
                              }`}>
                                {isSeated ? `🎤 على المايك #${p.seatNum}` : '🎧 في الغرفة'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Quick Support / Gift Action Button */}
                        <button
                          onClick={() => {
                            setPreselectedGiftTarget({ id: p.id, name: p.name, avatar: p.avatar });
                            setShowRoomParticipantsModal(false);
                            setShowGifts(true);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-gradient-to-l from-[#D97706] to-[#F59E0B] hover:opacity-95 text-white border border-amber-400/50 text-[11px] font-black transition-all flex items-center gap-1 shrink-0 active:scale-95 shadow-sm cursor-pointer"
                        >
                          <Gift size={13} />
                          <span>دعم</span>
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
          </SwipeBottomSheet>
        )}
      </AnimatePresence>

      {/* Room Profile, Members & Online Users Bottom Sheet (opened by tapping room photo) */}
      {activeRoom && lazyRoomProfileSheetMounted && (
        <Suspense fallback={null}>
          <RoomProfileSheet
            isOpen={showRoomProfileSheet}
            onClose={() => setShowRoomProfileSheet(false)}
            initialTab={roomProfileInitialTab}
            room={activeRoom}
            currentUser={user}
            participants={displayedRoomParticipants}
            registeredUsers={registeredUsers}
            isLowPerformanceMode={isLowPerformanceMode}
            onOpenSettings={() => {
              setEditRoomName(activeRoom.name);
              setEditRoomDesc(activeRoom.description || '');
              setEditRoomImage(activeRoom.image || '');
              setEditRoomBackground(activeRoom.background || '');
              setEditRoomMaxSeats(activeRoom.maxSeats || 10);
              setEditRoomLanguage(activeRoom.language || 'اللغة العربية');
              setEditRoomCountry(
                activeRoom.country ||
                (Number(activeRoom.ownerId) === Number(user.id) ? (user.country || '') : '')
              );
              setEditRoomTag(activeRoom.tag || '');
              setEditRoomAnnouncement(activeRoom.announcement || activeRoom.description || '');
              setEditRoomPasscode(activeRoom.passcode || '');
              setShowEditRoomModal(true);
            }}
            onSelectUser={(target) => {
              setSelectedProfileUser(target);
              setProfileViewType('mini');
            }}
            onToggleModerator={handleToggleRoomModerator}
            onReportRoom={() =>
              setReportTarget({
                targetType: 'room',
                targetId: activeRoom.id,
                targetName: activeRoom.name,
              })
            }
            onUnbanRoomUser={(uid) => handleToggleRoomBan(uid, false)}
          />
        </Suspense>
      )}

      {activeRoom && lazyRoomToolsModalMounted && (
        <Suspense fallback={null}>
          <RoomToolsModal
            isOpen={showRoomToolsModal}
            onClose={() => setShowRoomToolsModal(false)}
            canManage={canManageActiveRoom}
            isOwner={isActiveRoomOwner}
            pkBattle={pkBattle}
            allEmptySeatsLocked={allEmptySeatsLocked}
            micRequestsCount={micRequests.length}
            isSpeakerMuted={isMuted}
            disableEntranceEffects={disableEntranceEffects}
            disableGiftEffects={disableGiftEffects}
            roomMusicState={effectiveRoomMusicState}
            roomMusicPlaylist={effectiveRoomMusicPlaylist}
            isMusicUploading={isMusicUploading}
            localMusicMuted={localMusicMuted}
            hasRequestedMic={micRequests.some(r => String(r.userId) === String(user.id))}
            isOnSeat={isSeatedInActiveRoom}
            onToggleSpeakerMute={() => setIsMuted(prev => !prev)}
            onToggleEntranceEffects={toggleDisableEntranceEffects}
            onToggleGiftEffects={toggleDisableGiftEffects}
            onUploadRoomMusic={handleUploadRoomMusic}
            onControlRoomMusic={handleControlRoomMusic}
            onToggleLocalMusicMute={() => setLocalMusicMuted(prev => !prev)}
            isFloatingMusicDiscVisible={showFloatingMusicDisc}
            onOpenMusicDisc={() => {
              if (!canManageActiveRoom && !effectiveRoomMusicState) {
                const noticeText = 'تشغيل الموسيقى متاح فقط لصاحب الغرفة والمشرفين.';
                setMessages(prev => {
                  if (prev[0]?.text === noticeText && Date.now() - (prev[0]?.timestamp || 0) < 4000) return prev;
                  return [{ id: `local-music-perm-${Date.now()}`, senderName: 'إدارة الغرفة 🛡️', text: noticeText, timestamp: Date.now() }, ...prev].slice(0, 50);
                });
                return;
              }
              userDismissedMusicDiscRef.current = false;
              if (showFloatingMusicDisc) {
                setShowRoomMusicModal(true);
                setShowFloatingMusicDisc(false);
              } else {
                setShowFloatingMusicDisc(true);
              }
            }}
            onClearChat={handleClearRoomChat}
            onTriggerActivity={handleTriggerRoomActivity}
            onStartPk={handleStartPkBattle}
            onStopPk={handleStopPkBattle}
            onToggleLockAllSeats={handleToggleLockAllSeats}
            onResetCharms={handleResetRoomCharms}
            onOpenMicRequests={() => setShowMicRequestsModal(true)}
            onRequestOrCancelMic={() => {
              const hasRequested = micRequests.some(r => String(r.userId) === String(user.id));
              handleMicRequestAction(hasRequested ? 'cancel' : 'request');
            }}
            onSendWelcome={() => {
              if (!activeRoom) return;
              sendRoomChatMessage('أهلاً وسهلاً بالجميع في الغرفة! نورتونا 🌹👋', 'welcome');
            }}
            onOpenRoomProfile={() => {
              setRoomProfileInitialTab('profile');
              setShowRoomProfileSheet(true);
            }}
            onOpenEditRoom={() => {
              setEditRoomName(activeRoom.name);
              setEditRoomDesc(activeRoom.description || '');
              setEditRoomImage(activeRoom.image || '');
              setEditRoomBackground(activeRoom.background || '');
              setEditRoomMaxSeats(activeRoom.maxSeats || 10);
              setEditRoomLanguage(activeRoom.language || 'اللغة العربية');
              setEditRoomCountry(
                activeRoom.country ||
                (Number(activeRoom.ownerId) === Number(user.id) ? (user.country || '') : '')
              );
              setEditRoomTag(activeRoom.tag || '');
              setEditRoomAnnouncement(activeRoom.announcement || activeRoom.description || '');
              setEditRoomPasscode(activeRoom.passcode || '');
              setShowEditRoomModal(true);
            }}
            onOpenLuckyBag={() => setShowLuckyBagSendModal(true)}
          />
        </Suspense>
      )}

      {activeRoom && lazyRoomPrivateChatModalMounted && (
        <Suspense fallback={null}>
          <RoomPrivateChatSheet
            isOpen={showRoomPrivateChatModal}
            onClose={() => setShowRoomPrivateChatModal(false)}
            currentUserId={user.id}
            privateChats={privateChats}
            roomParticipants={displayedRoomParticipants}
            onSelectChat={handleSelectPrivateChat}
            onOpenCustomerSupport={handleOpenCustomerSupport}
          />
        </Suspense>
      )}

      {activeRoom && !isRoomMinimized && (showFloatingMusicDisc || showRoomMusicModal) && (
        <Suspense fallback={null}>
          <FloatingMusicDisc
            visible={showFloatingMusicDisc}
            roomMusicState={effectiveRoomMusicState}
            localMusicMuted={localMusicMuted}
            onOpenExpandedCard={() => {
              setShowRoomMusicModal(true);
              setShowFloatingMusicDisc(false);
            }}
            onHideDisc={() => {
              userDismissedMusicDiscRef.current = true;
              setShowFloatingMusicDisc(false);
            }}
          />
          <RoomMusicModal
            isOpen={showRoomMusicModal}
            isSheetOpen={showMusicSheet}
            onSetSheetOpen={(open) => setShowMusicSheet(open)}
            onMinimizeToDisc={() => {
              userDismissedMusicDiscRef.current = false;
              setShowMusicSheet(false);
              setShowRoomMusicModal(false);
              setShowFloatingMusicDisc(true);
            }}
            onCloseAll={() => {
              userDismissedMusicDiscRef.current = true;
              setShowMusicSheet(false);
              setShowRoomMusicModal(false);
              setShowFloatingMusicDisc(false);
            }}
            canManage={canManageActiveRoom}
            roomMusicState={effectiveRoomMusicState}
            roomMusicPlaylist={effectiveRoomMusicPlaylist}
            isMusicUploading={isMusicUploading}
            loadingTrackId={loadingMusicTrackId}
            localMusicMuted={localMusicMuted}
            elapsedSec={effectiveRoomMusicElapsedSec}
            durationSec={effectiveRoomMusicDurationSec}
            onUploadRoomMusic={handleUploadRoomMusic}
            onRegisterRelayTracks={handleRegisterRelayTracks}
            onControlRoomMusic={handleControlRoomMusic}
            onToggleLocalMusicMute={() => setLocalMusicMuted(prev => !prev)}
          />
        </Suspense>
      )}

      {activeRoom && lazyRoomTrophyModalMounted && (
        <Suspense fallback={null}>
          <RoomTrophyModal
            isOpen={showRoomTrophyModal}
            onClose={() => setShowRoomTrophyModal(false)}
            roomId={activeRoom.id}
            roomName={activeRoom.name}
            currentUserId={user.id}
            currentUserName={user.name}
            currentUserAvatar={user.avatar}
            currentUserCountry={user.country}
            isOwner={String(activeRoom.ownerId) === String(user.id)}
            liveTotalSupportCoins={roomTotalSupportCoins}
            onClaimSuccess={(_rewardCoins, newBalance, recipientId) => {
              if (
                typeof newBalance === 'number' &&
                newBalance >= 0 &&
                String(recipientId) === String(user.id)
              ) {
                setUser(prev => {
                  const updated = { ...syncUnifiedBalance(prev, newBalance), updatedAt: Date.now() };
                  userRef.current = updated;
                  try { localStorage.setItem('current_user', JSON.stringify(updated)); } catch {}
                  return updated;
                });
              }
            }}
          />
        </Suspense>
      )}

      {activeRoom && lazyRoomRocketModalMounted && (
        <Suspense fallback={null}>
          <RoomRocketModal
            isOpen={showRoomRocketModal}
            onClose={() => setShowRoomRocketModal(false)}
            rocketState={roomRocketState}
            serverClockOffsetMs={serverClockOffsetRef.current}
          />
        </Suspense>
      )}

      {activeRoom && !isRoomMinimized && lazyRocketExplosionMounted && (
        <Suspense fallback={null}>
          <RoomRocketExplosionOverlay
            explosion={activeRocketExplosion}
            currentUserId={user.id}
            isMuted={isMuted}
            onDismiss={handleDismissRocketExplosion}
          />
        </Suspense>
      )}

      {activeRoom && lazyLuckyBagSendMounted && (
        <Suspense fallback={null}>
          <LuckyBagSendModal
            isOpen={showLuckyBagSendModal}
            onClose={() => setShowLuckyBagSendModal(false)}
            userBalance={getUnifiedBalance(user)}
            roomHistory={roomLuckyBagHistory}
            onSend={handleSendLuckyBag}
            onOpenRecharge={() => {
              setShowLuckyBagSendModal(false);
              setShowWalletPage(true);
            }}
            onInspectHistoryBag={(bag) => {
              setActiveLuckyBagModalShowDetails(true);
              setActiveLuckyBagModalId(bag.id);
            }}
          />
        </Suspense>
      )}

      {activeRoom && lazyLuckyBagClaimMounted && (
        <Suspense fallback={null}>
          <LuckyBagClaimModal
            bag={
              activeLuckyBagModalId
                ? roomLuckyBags.find((b) => b.id === activeLuckyBagModalId) ||
                  roomLuckyBagHistory.find((b) => b.id === activeLuckyBagModalId) ||
                  null
                : null
            }
            currentUserId={user.id}
            serverClockOffsetMs={serverClockOffsetRef.current}
            initialShowDetails={activeLuckyBagModalShowDetails}
            onClose={() => {
              setActiveLuckyBagModalId(null);
              setActiveLuckyBagModalShowDetails(false);
            }}
            onClaim={handleClaimLuckyBag}
          />
        </Suspense>
      )}

      {activeRoom && lazyShareRoomModalMounted && (
        <Suspense fallback={null}>
          <ShareRoomModal
            isOpen={showShareRoomModal}
            onClose={() => setShowShareRoomModal(false)}
            activeRoom={activeRoom}
            currentUser={user}
            followedUserIds={followedUserIds}
            registeredUsers={registeredUsers}
            mockSeatUsers={mockSeatUsers}
            privateChats={privateChats}
            onShareToFriend={(friend: ShareFriendEntry, note?: string) => {
              if (!activeRoom) return;
              const baseText = `دعوة للانضمام إلى غرفة "${activeRoom.name}" 🎙️`;
              const fullText = note ? `${baseText}\n${note}` : baseText;
              handleSendPrivateMessage(friend.id, fullText, {
                roomId: activeRoom.id,
                roomName: activeRoom.name,
                roomImage: activeRoom.image,
                roomMode: activeRoom.mode,
              });
            }}
          />
        </Suspense>
      )}

      {/* Real-Time Luxury Gift Bottom Sheet (Matching Screenshot Exactly) */}
      {lazyGiftSheetMounted && (
        <Suspense fallback={null}>
          <GiftSheet
            isOpen={showGifts}
            onClose={() => setShowGifts(false)}
            currentUser={user}
            activeRoom={activeRoom}
            seatOccupants={mockSeatUsers}
            roomParticipants={displayedRoomParticipants}
            initialTargetUser={preselectedGiftTarget}
            onSendGift={handleSendGiftItem}
            onOpenRecharge={() => {
              setShowGifts(false);
              setShowWalletPage(true);
            }}
            isPerformanceMode={isLowPerformanceMode}
          />
        </Suspense>
      )}

      {/* CP Strong-Gift Support Strip at Top of Voice Room (exact SVGA match to CP page) */}
      {activeRoom && !isRoomMinimized && (
        <div
          style={{
            top: 'calc(1.1rem + var(--safe-top, env(safe-area-inset-top, 0px)))',
          }}
          className="fixed inset-x-0 z-[64] pointer-events-none select-none flex justify-center px-2"
          dir="ltr"
        >
          <AnimatePresence>
            {activeCpGiftBanner && (
              <motion.div
                key={activeCpGiftBanner.id}
                initial={{ opacity: 0, y: -20, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -16, scale: 0.92 }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
                className="relative w-full max-w-[min(94vw,356px)] aspect-[750/246] flex items-center justify-center"
              >
                {/* Animated SVGA CP Winged Banner Plate (100% identical to CP page) */}
                <SvgaPlayerBox
                  svgaUrl={RELATIONSHIP_PERK_SVGA_MAP.nameplate}
                  loops={0}
                  clearKeys={['sky_gift1', 'sky_gift2', 'cp_gift', 'number_gift']}
                  className="w-full h-full"
                />

                {/* Left Avatar Slot (sky_gift2: 23.27%, 62.91%) */}
                <img
                  src={activeCpGiftBanner.senderAvatar || user.avatar}
                  alt={activeCpGiftBanner.senderName}
                  referrerPolicy="no-referrer"
                  style={{ left: '23.27%', top: '62.91%' }}
                  className="absolute z-10 -translate-x-1/2 -translate-y-1/2 w-[7.8%] aspect-square rounded-full object-cover border border-pink-100/90 shadow-sm"
                />

                {/* Right Avatar Slot (sky_gift1: 41.40%, 62.91%) */}
                <img
                  src={activeCpGiftBanner.recipientAvatar || activeCpGiftBanner.senderAvatar || user.avatar}
                  alt={activeCpGiftBanner.recipientName}
                  referrerPolicy="no-referrer"
                  style={{ left: '41.40%', top: '62.91%' }}
                  className="absolute z-10 -translate-x-1/2 -translate-y-1/2 w-[7.8%] aspect-square rounded-full object-cover border border-pink-100/90 shadow-sm"
                />

                {/* Center Ribbon Text & Multiplier (number_gift band: 46.4%..71.4%) */}
                <div
                  dir={appDir}
                  style={{ left: '46.4%', top: '47.5%', width: '25%', height: '31%' }}
                  className="absolute z-10 flex flex-col items-center justify-center text-center leading-tight px-0.5"
                >
                  <span data-no-translate="true" className="text-[9px] font-black text-white truncate max-w-full [text-shadow:0_1px_2px_rgba(61,6,40,0.95)]">
                    {activeCpGiftBanner.senderName} ♥ {activeCpGiftBanner.recipientName}
                  </span>
                  <span className="text-[9px] font-black text-amber-200 truncate max-w-full tabular-nums [text-shadow:0_1px_2px_rgba(61,6,40,0.95)]">
                    {activeCpGiftBanner.giftName}{' '}
                    {activeCpGiftBanner.comboCount && activeCpGiftBanner.comboCount > 1
                      ? `×${activeCpGiftBanner.comboCount}`
                      : `×${activeCpGiftBanner.quantity}`}
                  </span>
                </div>

                {/* Gift Icon Slot (cp_gift: 76.53%, 62.95%) */}
                <div
                  style={{ left: '76.53%', top: '62.95%' }}
                  className="absolute z-10 -translate-x-1/2 -translate-y-1/2 w-[8.8%] aspect-square flex items-center justify-center"
                >
                  <GiftSvgArt giftId={activeCpGiftBanner.giftId} size={26} animated={false} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Isolated High-Frequency Room Gift HUD (Side Banner, Combo Button, Gyro Jackpot Sphere & Flying Gifts) */}
      {activeRoom && !isRoomMinimized && (
        <>
          <RoomGiftHudLayer
            userId={user.id}
            userName={user.name}
            userAvatar={user.avatar}
            onComboTap={() => {
              const combo = getRoomLuckyComboHud() || activeLuckyComboRef.current;
              if (!combo) return;
              handleSendGiftItem(combo.gift, combo.quantity, combo.targetRecipient, true);
            }}
            onDismissCombo={dismissLuckyCombo}
            isLowPerformanceMode={isLowPerformanceMode}
          />
          <div className="fixed inset-0 pointer-events-none z-[55] overflow-hidden">
            {/* Sleek dark edge-docked room join ribbon for every entering user */}
            <AnimatePresence>
              {activeRoom && !isRoomMinimized && activeRoomJoinBanner && (
                <motion.div
                  key={activeRoomJoinBanner.id}
                  dir="rtl"
                  initial={{ x: 140, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: 140, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 290, damping: 28 }}
                  className="absolute right-0 top-[42%] z-[54] flex items-center gap-2.5 pr-3 pl-4 py-1.5 max-w-[72vw] rounded-l-full bg-gradient-to-l from-[#101114]/96 via-[#1c1e24]/94 to-[#2a2d36]/90 border border-white/15 border-r-0 shadow-[0_8px_28px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.12)]"
                >
                  <img
                    src={
                      activeRoomJoinBanner.userAvatar ||
                      'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=100&auto=format&fit=crop'
                    }
                    alt={activeRoomJoinBanner.userName}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover border border-white/30 shadow-md shrink-0 bg-zinc-800"
                  />
                  <div className="flex flex-col min-w-0 leading-tight text-right">
                    <span
                      data-no-translate="true"
                      className="text-[12px] font-black text-white truncate max-w-[140px] drop-shadow-sm"
                    >
                      {activeRoomJoinBanner.userName}
                    </span>
                    <span className="text-[10px] font-bold text-gray-300/90 truncate">
                      انضم إلى الغرفة
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            {lazyGiftShowcaseMounted && (
              <Suspense fallback={null}>
                <GiftFullScreenShowcase
                  showcase={disableGiftEffects ? null : activeGiftShowcase}
                  isLowPerformanceMode={isLowPerformanceMode}
                  zIndexClass="z-[56]"
                />
              </Suspense>
            )}
            {lazyRoomEntranceMounted && (
              <Suspense fallback={null}>
                <RoomEntranceOverlay
                  entrance={!disableEntranceEffects ? activeRoomEntrance : null}
                  customEntrances={customEntrances}
                  zIndexClass="z-[57]"
                  onPlaybackStarted={handleEntrancePlaybackStarted}
                  onPlaybackFinished={handleEntrancePlaybackFinished}
                />
              </Suspense>
            )}
          </div>
        </>
      )}

      {/* Quick Recharge Modal (شحن الكوينز الملكية) */}
      <AnimatePresence>
        {showRechargeModal && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/75 select-none" dir={appDir}>
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-[#140F26] border border-[#8B5CF6]/35 text-white w-full max-w-sm rounded-[24px] p-5 shadow-2xl flex flex-col gap-4 relative overflow-hidden"
            >
              {/* Close */}
              <button 
                onClick={() => setShowRechargeModal(false)}
                className="absolute top-4 end-4 text-gray-400 hover:text-white p-1 rounded-full bg-white/5"
              >
                <X size={16} />
              </button>

              {/* Title */}
              <div className="flex items-center gap-2 text-start">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#D97706] to-[#F59E0B] text-white flex items-center justify-center shadow-sm">
                  <CoinEmblem3D className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white inline-flex items-center gap-1">
                    <span>إعادة شحن الكوينز</span>
                    <CoinEmblem3D className="w-4 h-4 shrink-0" />
                  </h3>
                  <p className="text-[10px] text-gray-400">رصيدك الحالي: {getUnifiedBalance(user).toLocaleString()} كوينز</p>
                </div>
              </div>

              {/* Quick Packs */}
              <div className="grid grid-cols-2 gap-2 mt-1">
                {[10000, 50000, 100000, 500000].map(amt => (
                  <button
                    key={amt}
                    onClick={async () => {
                      const isPrimaryOwner = Number(user.id) === OWNER_USER_ID || user.role === 'owner';
                      if (!isPrimaryOwner) {
                        dispatchAppToast('غير متوفر حالياً', 'error');
                        setShowRechargeModal(false);
                        return;
                      }
                      try {
                        const res = await fetch('/api/users/recharge', {
                          method: 'POST',
                          headers: getActorHeaders(),
                          body: JSON.stringify({ userId: user.id, amount: amt })
                        });
                        const data = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          dispatchAppToast(data?.error || 'غير متوفر حالياً', 'error');
                          setShowRechargeModal(false);
                          return;
                        }
                        const medalPatch = data?.user
                          ? {
                              totalRechargedCoins: data.user.totalRechargedCoins ?? ((user.totalRechargedCoins || 0) + amt),
                              ...(Array.isArray(data.user.unlockedMedalIds) ? { unlockedMedalIds: data.user.unlockedMedalIds } : {}),
                              ...(data.user.medalUnlockedAt ? { medalUnlockedAt: data.user.medalUnlockedAt } : {}),
                            }
                          : { totalRechargedCoins: (user.totalRechargedCoins || 0) + amt };
                        if (data.balance !== undefined) {
                          handleUpdateUser(syncUnifiedBalance({ ...user, ...medalPatch }, data.balance));
                        } else {
                          handleUpdateUser(syncUnifiedBalance({ ...user, ...medalPatch }, getUnifiedBalance(user) + amt));
                        }
                        setShowRechargeModal(false);
                      } catch {
                        dispatchAppToast('تعذر إتمام عملية الشحن حالياً', 'error');
                        setShowRechargeModal(false);
                      }
                    }}
                    className="flex flex-col items-center justify-center p-3 rounded-2xl bg-white/5 hover:bg-[#7C3AED]/15 border border-white/10 hover:border-[#8B5CF6]/55 transition-all group"
                  >
                    <span className="text-xs font-black text-[#FBBF24] group-hover:text-[#FDE68A] flex items-center gap-1">
                      <span>+{amt.toLocaleString()}</span>
                      <CoinEmblem3D className="w-3.5 h-3.5 shrink-0" />
                    </span>
                    <span className="text-[9px] text-gray-400 mt-0.5">شحن فوري</span>
                  </button>
                ))}
              </div>

              <div className="text-[10px] text-center text-gray-400 mt-1">
                تتم عمليات الشحن وتحديث المحفظة بشكل فوري لجميع الألعاب والهدايا ⚡️
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Profile Balance & Recharge Page ("الرصيد") */}
      {showWalletPage && (
        <Suspense fallback={<div className="fixed inset-0 z-[150] bg-[#0D0A18]/80 flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-[#FDE68A]" /></div>}>
          <WalletBalanceModal
            user={user}
            registeredUsers={registeredUsers}
            onClose={() => setShowWalletPage(false)}
            onUpdateUser={handleUpdateUser}
            onOpenRechargeAgency={() => setShowRechargeAgencyModal(true)}
            onContactAgent={(agent) => {
              setShowWalletPage(false);
              openPrivateChat(agent.id, agent);
            }}
          />
        </Suspense>
      )}

      {/* Recharge Agent Portal Modal ("وكالة الشحن المعتمدة") */}
      {showRechargeAgencyModal && (
        <Suspense fallback={<div className="fixed inset-0 z-[150] bg-[#0D0A18]/80 flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-[#FDE68A]" /></div>}>
          <RechargeAgencyModal
            user={user}
            registeredUsers={registeredUsers}
            onClose={() => setShowRechargeAgencyModal(false)}
            onUserUpdated={(updatedAgent) => {
              userRef.current = updatedAgent;
              setUser(updatedAgent);
              try { localStorage.setItem('current_user', JSON.stringify(updatedAgent)); } catch (_) {}
            }}
            onRegisteredUsersUpdated={(list) => {
              registeredUsersRef.current = list;
              setRegisteredUsers(list);
              try { localStorage.setItem('registered_users', JSON.stringify(list)); } catch (_) {}
            }}
          />
        </Suspense>
      )}

      {/* Luxury Store Modal (الإطارات والدخوليات والفقاعات والخلفيات) */}
      {lazyStoreModalMounted && (
        <Suspense fallback={<div className="fixed inset-0 z-[150] bg-[#0D0A18]/80 flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-[#FDE68A]" /></div>}>
          <StoreModal
            isOpen={showStoreModal}
            onClose={() => setShowStoreModal(false)}
            user={user}
            customEntrances={customEntrances}
            onCustomEntrancesUpdated={handleUpdateCustomEntrances}
            onUserUpdated={(nextUser) => {
              handleUpdateUser(nextUser);
            }}
            onOpenWallet={() => {
              setShowStoreModal(false);
              setShowWalletPage(true);
            }}
            roomParticipants={displayedRoomParticipants}
            quickRecipients={registeredUsers
              .map((r) => r?.user)
              .filter((u): u is User => Boolean(u && u.id))
              .map((u) => ({ id: u.id, name: u.name, avatar: u.avatar }))}
          />
        </Suspense>
      )}

      {/* VIP Center Modal (VIP 1 - VIP 8) */}
      {lazyVipModalMounted && (
        <Suspense fallback={<div className="fixed inset-0 z-[150] bg-[#0D0A18]/80 flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-[#FDE68A]" /></div>}>
          <VipCenterModal
            isOpen={showVipModal}
            onClose={() => setShowVipModal(false)}
            user={user}
            onUserUpdated={(nextUser) => {
              handleUpdateUser(nextUser);
            }}
            onOpenWallet={() => {
              setShowVipModal(false);
              setShowWalletPage(true);
            }}
          />
        </Suspense>
      )}

      {/* Relationship Center Modal (العلاقة / CP) */}
      {lazyRelationshipModalMounted && (
        <Suspense fallback={<div className="fixed inset-0 z-[150] bg-[#0D0A18]/80 flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-[#FDE68A]" /></div>}>
          <RelationshipModal
            isOpen={showRelationshipModal}
            onClose={() => setShowRelationshipModal(false)}
            user={user}
            relationships={relationships}
            relationshipRequests={relationshipRequests}
            registeredUsers={registeredUsers}
            followedUserIds={followedUserIds}
            onRelationshipsUpdated={(nextRels, nextReqs) => {
              setRelationships(nextRels);
              setRelationshipRequests(nextReqs);
            }}
            onInviteEnvelopeDelivered={({ chatUser, message }) => {
              const cid = Number(chatUser?.id || 0);
              if (!cid || !message) return;
              setPrivateChats((prev) => {
                const existing = prev[cid] || {
                  otherUser: chatUser,
                  messages: [],
                  unreadCount: 0,
                };
                if (existing.messages.some((m) => m.id === message.id)) {
                  return prev;
                }
                return {
                  ...prev,
                  [cid]: {
                    ...existing,
                    otherUser: chatUser || existing.otherUser,
                    messages: [...existing.messages, message],
                    unreadCount: existing.unreadCount || 0,
                  },
                };
              });
            }}
            onInviteStatusUpdated={({ requestId, status }) => {
              if (requestId && status) {
                applyInviteStatusToPrivateChats(requestId, status);
              }
            }}
            onOpenUserProfile={handleOpenUserProfile}
            onOpenChatWithUser={handleOpenChatWithUser}
          />
        </Suspense>
      )}

      {/* Active Game Modal/Overlay - themed preloader + instant unmount ensures smooth launch and clean audio teardown */}
      {selectedGame && (
        selectedGame.id === 'sky_throne' ? (
          <LazyChunkErrorBoundary onClose={handleCloseSelectedGame} title={selectedGame.name}>
            <GameLaunchShell
              key={`launch-${selectedGame.id}`}
              gameId="sky_throne"
              gameName={selectedGame.name}
              preloadModule={loadSkyThroneModule}
              onCancel={handleCloseSelectedGame}
            >
              <Suspense fallback={null}>
                <SkyThroneGame
                  key={selectedGame.id}
                  onClose={handleCloseSelectedGame}
                  currentUser={user}
                  onUpdateUser={handleUpdateUser}
                  onOpenRecharge={handleOpenRechargeFromGame}
                  isPerformanceMode={isLowPerformanceMode}
                />
              </Suspense>
            </GameLaunchShell>
          </LazyChunkErrorBoundary>
        ) : selectedGame.id === 'slots_spin' ? (
          <LazyChunkErrorBoundary onClose={handleCloseSelectedGame} title={selectedGame.name}>
            <GameLaunchShell
              key={`launch-${selectedGame.id}`}
              gameId="slots_spin"
              gameName={selectedGame.name}
              preloadModule={loadSlotsSpinModule}
              onCancel={handleCloseSelectedGame}
            >
              <Suspense fallback={null}>
                <SlotsSpinGame
                  key={selectedGame.id}
                  onClose={handleCloseSelectedGame}
                  currentUser={user}
                  onUpdateUser={handleUpdateUser}
                  onOpenRecharge={handleOpenRechargeFromGame}
                  isPerformanceMode={isLowPerformanceMode}
                />
              </Suspense>
            </GameLaunchShell>
          </LazyChunkErrorBoundary>
        ) : selectedGame.id === 'bear_feast' ? (
          <LazyChunkErrorBoundary onClose={handleCloseSelectedGame} title={selectedGame.name}>
            <GameLaunchShell
              key={`launch-${selectedGame.id}`}
              gameId="bear_feast"
              gameName={selectedGame.name}
              preloadModule={loadBearFeastModule}
              onCancel={handleCloseSelectedGame}
            >
              <Suspense fallback={null}>
                <BearFeastWheel
                  key={selectedGame.id}
                  onClose={handleCloseSelectedGame}
                  currentUser={user}
                  onUpdateUser={handleUpdateUser}
                  onOpenRecharge={handleOpenRechargeFromGame}
                  isPerformanceMode={isLowPerformanceMode}
                />
              </Suspense>
            </GameLaunchShell>
          </LazyChunkErrorBoundary>
        ) : selectedGame.id === 'fruit_grid' ? (
          <LazyChunkErrorBoundary onClose={handleCloseSelectedGame} title={selectedGame.name}>
            <GameLaunchShell
              key={`launch-${selectedGame.id}`}
              gameId="fruit_grid"
              gameName={selectedGame.name}
              preloadModule={loadFruitGridModule}
              onCancel={handleCloseSelectedGame}
            >
              <Suspense fallback={null}>
                <FruitGridGame
                  key={selectedGame.id}
                  onClose={handleCloseSelectedGame}
                  currentUser={user}
                  onUpdateUser={handleUpdateUser}
                  onOpenRecharge={handleOpenRechargeFromGame}
                  isPerformanceMode={isLowPerformanceMode}
                />
              </Suspense>
            </GameLaunchShell>
          </LazyChunkErrorBoundary>
        ) : selectedGame.id === 'fruit77' ? (
          <LazyChunkErrorBoundary onClose={handleCloseSelectedGame} title={selectedGame.name}>
            <GameLaunchShell
              key={`launch-${selectedGame.id}`}
              gameId="fruit77"
              gameName={selectedGame.name}
              preloadModule={loadFruit77Module}
              onCancel={handleCloseSelectedGame}
            >
              <Suspense fallback={null}>
                <Fruit77
                  key={selectedGame.id}
                  onClose={handleCloseSelectedGame}
                  currentUser={user}
                  onUpdateUser={handleUpdateUser}
                  onOpenRecharge={handleOpenRechargeFromGame}
                  isPerformanceMode={isLowPerformanceMode}
                />
              </Suspense>
            </GameLaunchShell>
          </LazyChunkErrorBoundary>
        ) : selectedGame.id === 'fishing' ? (
          <LazyChunkErrorBoundary onClose={handleCloseSelectedGame} title={selectedGame.name}>
            <GameLaunchShell
              key={`launch-${selectedGame.id}`}
              gameId="fishing"
              gameName={selectedGame.name}
              preloadModule={loadFishingModule}
              onCancel={handleCloseSelectedGame}
            >
              <Suspense fallback={null}>
                <FishingGame
                  key={selectedGame.id}
                  onClose={handleCloseSelectedGame}
                  currentUser={user}
                  onUpdateUser={handleUpdateUser}
                  onOpenRecharge={handleOpenRechargeFromGame}
                  isPerformanceMode={isLowPerformanceMode}
                />
              </Suspense>
            </GameLaunchShell>
          </LazyChunkErrorBoundary>
        ) : (selectedGame.id === 'rsg_crash' || selectedGame.id === 'rsg_coinflip' || selectedGame.id === 'rsg_keno') ? (
          <LazyChunkErrorBoundary onClose={handleCloseSelectedGame} title={selectedGame.name}>
            <Suspense fallback={null}>
              <RsgMiniGameModal
                key={selectedGame.id}
                gameId={selectedGame.id}
                title={selectedGame.name}
                currentUser={user}
                onUpdateUser={handleUpdateUser}
                onWalletSynced={handleRsgWalletSynced}
                onClose={handleCloseSelectedGame}
              />
            </Suspense>
          </LazyChunkErrorBoundary>
        ) : (
          <div className="fixed inset-0 z-[100] bg-[#0D0A18] bg-mesh flex items-center justify-center font-sans text-white border-none" dir={appDir}>
            <div className="w-full h-full md:max-w-4xl md:h-[85vh] md:rounded-[32px] border border-[#8B5CF6]/40 bg-[#140F26]/[0.97] shadow-2xl flex flex-col relative overflow-hidden animate-fade-in">
              {/* Header */}
              <div className="flex justify-between items-center p-5 border-b border-white/10 shrink-0 bg-[#1E1338]/70">
                <div className="flex items-center gap-2.5">
                  <img 
                    src={selectedGame.image} 
                    className="w-8 h-8 rounded-xl object-cover border border-[#8B5CF6]/45" 
                    alt="" 
                    referrerPolicy="no-referrer"
                  />
                  <span className="text-base font-black text-white">{selectedGame.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  {getSafeExternalHttpUrl(selectedGame.actionUrl) && (
                    <a 
                      href={getSafeExternalHttpUrl(selectedGame.actionUrl)!} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="bg-[#7C3AED]/25 hover:bg-[#7C3AED]/40 border border-[#8B5CF6]/40 text-[#DDD6FE] text-[10px] px-4 py-2 rounded-xl transition-all font-bold flex items-center gap-1.5"
                    >
                      🌟 فتح في نافذة خارجية
                    </a>
                  )}
                  <button 
                    onClick={() => setSelectedGame(null)}
                    className="bg-white/10 p-2 rounded-xl text-[#DDD6FE] hover:bg-[#7C3AED]/30 transition-colors cursor-pointer"
                  >
                    <X size={16} strokeWidth={3} />
                  </button>
                </div>
              </div>

              {/* Content Area */}
              <div className="flex-1 bg-black relative">
                {getSafeExternalHttpUrl(selectedGame.actionUrl) ? (
                  <iframe 
                    key={getSafeExternalHttpUrl(selectedGame.actionUrl)!}
                    src={getSafeExternalHttpUrl(selectedGame.actionUrl)!} 
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                    referrerPolicy="no-referrer"
                    className="w-full h-full border-none" 
                    title={selectedGame.name}
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen"
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-8 gap-4">
                    <div className="w-20 h-20 rounded-3xl bg-gold/10 flex items-center justify-center border border-gold/20 text-gold shadow-glow">
                      <Gamepad2 size={40} />
                    </div>
                    <h3 className="text-lg font-black text-white">{selectedGame.name}</h3>
                    <p className="text-xs text-gray-400 max-w-sm leading-relaxed font-bold">
                      هذه اللعبة أو الاختصار من إنشاء مالك الغرفة ولا توجد روابط تشغيل خارجية مضافة لها حالياً. يمكنك تصفح الألعاب الأخرى أو اقتراح رابط على الإدارة!
                    </p>
                    <button 
                      onClick={() => setSelectedGame(null)}
                      className="px-6 py-2.5 rounded-2xl bg-white/5 hover:bg-white/10 text-white text-xs font-bold transition-all"
                    >
                      إغلاق صفحة اللعب
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      )}


      {/* Create Room Full-Screen Page */}
      <AnimatePresence>
        {showCreateRoom && (() => {
          const hasImage = Boolean(createRoomImage.trim());
          const hasName = Boolean(createRoomName.trim());
          const hasDesc = Boolean(createRoomDesc.trim());
          const canSubmitRoom = hasImage && hasName && hasDesc && !isCreatingRoom;

          return (
            <motion.div
              key="create-room-full-page"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'tween', duration: 0.14, ease: 'easeOut' }}
              className="fixed inset-0 z-[125] bg-[#F7F6FB] text-[#1F1635] flex flex-col font-sans select-none overflow-hidden gpu-layer"
              dir={appDir}
            >
              {/* Sticky App-Themed Header */}
              <header
                style={{ paddingTop: 'calc(0.55rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
                className="px-3 pb-3 bg-white border-b border-[#E9E4F5] flex items-center justify-between gap-2 shrink-0 z-20"
              >
                <button
                  type="button"
                  onClick={() => {
                    setCreateRoomError('');
                    setShowCreateRoom(false);
                  }}
                  className="w-10 h-10 rounded-full flex items-center justify-center text-[#1F1635] hover:bg-[#F3EFFE] active:scale-95 transition-all cursor-pointer shrink-0"
                  aria-label="رجوع"
                >
                  <ArrowRight size={20} className="stroke-[2.2] rtl-flip" />
                </button>

                <div className="flex flex-col items-center text-center min-w-0">
                  <h2 className="text-sm font-black text-[#1F1635] truncate">إنشاء غرفة صوتية</h2>
                  <span className="text-[10px] font-bold text-[#6B5F86] truncate">
                    أكمل البيانات والصورة لتأسيس غرفتك
                  </span>
                </div>

                <div className="w-10 h-10 shrink-0 flex items-center justify-center">
                  <div className="w-8 h-8 rounded-full bg-[#F3EFFE] border border-[#DDD6FE] flex items-center justify-center text-[#7C3AED]">
                    <Crown size={15} />
                  </div>
                </div>
              </header>

              {userOwnedRoom ? (
                <div className="flex-1 overflow-y-auto px-4 py-6 flex flex-col items-center justify-center text-center">
                  <div className="w-full bg-white rounded-3xl p-6 border border-[#E9E4F5] shadow-[0_6px_24px_rgba(31,22,53,0.08)] flex flex-col items-center gap-3.5">
                    <div className="w-16 h-16 rounded-2xl bg-[#F3EFFE] border border-[#DDD6FE] flex items-center justify-center text-[#7C3AED]">
                      <Radio size={30} />
                    </div>
                    <h3 className="text-base font-black text-[#1F1635]">لديك غرفة صوتية بالفعل</h3>
                    <p className="text-xs text-[#6B5F86] font-medium leading-relaxed max-w-xs">
                      يسمح النظام بإنشاء وإدارة غرفة صوتية واحدة فقط لكل حساب لضمان أفضل تفاعل وجودة.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCreateRoom(false);
                        handleEnterRoom(userOwnedRoom);
                      }}
                      className="w-full min-h-[46px] mt-1 rounded-2xl bg-gradient-to-l from-[#D97706] to-[#F59E0B] border border-amber-400/50 text-white font-black text-xs shadow-sm active:scale-[0.98] transition-all cursor-pointer"
                    >
                      الدخول إلى غرفتك ({userOwnedRoom.name})
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Scrollable Form Body */}
                  <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-3.5 scrollbar-none">
                    {/* 1. Required Room Cover Image Card */}
                    <section className="bg-white rounded-3xl p-4 border border-[#E9E4F5] shadow-[0_2px_12px_rgba(31,22,53,0.04)] space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-black text-[#1F1635]">صورة الغرفة</span>
                          <span className="text-rose-600 font-black text-xs">*</span>
                        </div>
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                            hasImage
                              ? 'bg-[#F3EFFE] text-[#6D28D9] border border-[#DDD6FE]'
                              : 'bg-amber-50 text-[#B45309] border border-amber-200'
                          }`}
                        >
                          {hasImage ? 'تم اختيار الصورة ✓' : 'مطلوبة'}
                        </span>
                      </div>

                      {createRoomImage ? (
                        <div className="flex items-center gap-3.5 bg-[#F7F6FB] p-3 rounded-2xl border border-[#E9E4F5]">
                          <div className="w-20 h-20 rounded-2xl border-2 border-[#7C3AED] overflow-hidden shrink-0 shadow-sm bg-[#F3EFFE]">
                            <img
                              src={createRoomImage}
                              className="w-full h-full object-cover"
                              alt="صورة الغرفة"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                          <div className="flex-1 flex flex-col gap-2 min-w-0">
                            <label className="min-h-[38px] cursor-pointer bg-white hover:bg-[#F3EFFE] border border-[#DDD6FE] text-[#6D28D9] font-black text-[11px] px-3 rounded-xl text-center transition-all flex items-center justify-center gap-1.5 shadow-xs">
                              <Upload size={13} />
                              <span>تغيير الصورة</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={handleRoomImageUpload}
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => setCreateRoomImage('')}
                              className="min-h-[34px] bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-[11px] px-3 rounded-xl flex items-center justify-center gap-1 transition-colors cursor-pointer"
                            >
                              <Trash2 size={12} />
                              <span>إزالة الصورة</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <label className="cursor-pointer rounded-2xl border-2 border-dashed border-[#C4B5FD] bg-gradient-to-b from-white to-[#F7F6FB] hover:border-[#7C3AED] p-5 flex flex-col items-center justify-center text-center gap-2 transition-all active:scale-[0.99]">
                          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#EDE9FE] to-[#DDD6FE] text-[#6D28D9] border border-[#C4B5FD] flex items-center justify-center shadow-xs">
                            <ImagePlus size={22} />
                          </div>
                          <span className="text-xs font-black text-[#1F1635]">
                            اضغط لاختيار صورة الغرفة من جهازك
                          </span>
                          <span className="text-[10px] font-bold text-[#6B5F86]">
                            لن يتم إنشاء الغرفة بدون صورة غلاف
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handleRoomImageUpload}
                          />
                        </label>
                      )}
                    </section>

                    {/* 2. Required Room Name & Description Card */}
                    <section className="bg-white rounded-3xl p-4 border border-[#E9E4F5] shadow-[0_2px_12px_rgba(31,22,53,0.04)] space-y-3.5">
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-black text-[#1F1635] flex items-center gap-1">
                            <span>اسم الغرفة</span>
                            <span className="text-rose-600">*</span>
                          </label>
                          {hasName && (
                            <CheckCircle2 size={14} className="text-[#7C3AED]" />
                          )}
                        </div>
                        <input
                          type="text"
                          value={createRoomName}
                          onChange={(e) => {
                            setCreateRoomName(e.target.value);
                            if (createRoomError) setCreateRoomError('');
                          }}
                          maxLength={40}
                          placeholder="مثلاً: ديوانية النخبة والدردشة"
                          className="bg-[#F7F6FB] border border-[#E9E4F5] focus:border-[#7C3AED] rounded-xl px-3.5 py-3 text-xs font-bold text-[#1F1635] placeholder:text-[#9589AF] outline-none transition-all"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-black text-[#1F1635] flex items-center gap-1">
                            <span>وصف الغرفة</span>
                            <span className="text-rose-600">*</span>
                          </label>
                          {hasDesc && (
                            <CheckCircle2 size={14} className="text-[#7C3AED]" />
                          )}
                        </div>
                        <textarea
                          value={createRoomDesc}
                          onChange={(e) => {
                            setCreateRoomDesc(e.target.value);
                            if (createRoomError) setCreateRoomError('');
                          }}
                          maxLength={160}
                          placeholder="اكتب نبذة ترحيبية أو موضوع الغرفة للأعضاء..."
                          className="bg-[#F7F6FB] border border-[#E9E4F5] focus:border-[#7C3AED] rounded-xl px-3.5 py-3 text-xs font-bold text-[#1F1635] placeholder:text-[#9589AF] outline-none h-24 resize-none transition-all leading-relaxed"
                        />
                      </div>
                    </section>

                    {/* 3. Room Mode Card */}
                    <section className="bg-white rounded-3xl p-4 border border-[#E9E4F5] shadow-[0_2px_12px_rgba(31,22,53,0.04)] space-y-2.5">
                      <label className="text-xs font-black text-[#1F1635] block">
                        نمط الغرفة
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {(['دردشة الأصدقاء', 'حفلة', 'ألعاب'] as const).map((modeOpt) => {
                          const selected = createRoomMode === modeOpt;
                          return (
                            <button
                              key={modeOpt}
                              type="button"
                              onClick={() => setCreateRoomMode(modeOpt)}
                              className={`min-h-[42px] px-2 py-2 rounded-xl text-[11px] font-black border transition-all cursor-pointer ${
                                selected
                                  ? 'bg-[#F3EFFE] text-[#5B21B6] border-[#7C3AED] shadow-xs'
                                  : 'bg-[#F7F6FB] text-[#6B5F86] border-[#E9E4F5] hover:border-[#C4B5FD]'
                              }`}
                            >
                              {modeOpt}
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    {createRoomError && (
                      <div className="rounded-2xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-700 text-center">
                        {createRoomError}
                      </div>
                    )}
                  </div>

                  {/* Sticky Bottom Submit Bar */}
                  <footer
                    style={{ paddingBottom: 'calc(0.9rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                    className="px-4 pt-3 bg-white border-t border-[#E9E4F5] shrink-0 space-y-2 z-20"
                  >
                    {!canSubmitRoom && !createRoomError && (
                      <p className="text-[10.5px] font-bold text-[#6B5F86] text-center">
                        {!hasImage
                          ? 'أضف صورة الغرفة لتتمكن من الإنشاء'
                          : !hasName
                          ? 'أدخل اسم الغرفة لتتمكن من الإنشاء'
                          : 'أدخل وصف الغرفة لتتمكن من الإنشاء'}
                      </p>
                    )}

                    <button
                      type="button"
                      disabled={!canSubmitRoom}
                      onClick={handleCreateRoomAction}
                      className={`w-full min-h-[48px] rounded-2xl font-black text-sm transition-all flex items-center justify-center gap-2 ${
                        canSubmitRoom
                          ? 'bg-gradient-to-l from-[#D97706] to-[#F59E0B] border border-amber-400/50 text-white shadow-md active:scale-[0.98] cursor-pointer'
                          : 'bg-[#ECE8F6] border border-[#DDD6FE] text-[#8E82AA] cursor-not-allowed'
                      }`}
                    >
                      <span>{isCreatingRoom ? 'جاري إنشاء الغرفة...' : 'إنشاء وبدء الغرفة'}</span>
                    </button>
                  </footer>
                </>
              )}
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Room Lock Error Dialog */}
      <AnimatePresence>
        {roomLockError && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[75] bg-black/85 flex items-center justify-center p-6 text-start font-sans"
            dir={appDir}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 30 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 30 }}
              className="p-8 rounded-[32px] max-w-sm w-full border border-red-500/35 bg-[#140F26]/[0.97] shadow-2xl text-center flex flex-col items-center"
            >
              <div className="bg-red-500/20 p-4 rounded-3xl text-red-400 border border-red-500/30 shadow-lg mb-4">
                <Lock size={32} />
              </div>
              <h3 className="text-xl font-black text-red-400 text-center mb-3">عذراً، الغرفة مغلقة! 🛑</h3>
              <p className="text-xs text-[#DDD6FE] leading-relaxed text-center font-bold mb-6 whitespace-pre-line">
                {roomLockError}
              </p>
              <button
                onClick={() => setRoomLockError(null)}
                className="w-full bg-red-500 hover:bg-red-600 text-white font-black py-3 rounded-2xl text-xs transition-transform active:scale-95 cursor-pointer"
              >
                حسناً، فهمت
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Draggable Minimized Room Bubble */}
      <AnimatePresence>
        {activeRoom && isRoomMinimized && (
          <motion.div
            drag
            dragConstraints={appContainerRef}
            dragElastic={0}
            dragMomentum={false}
            initial={{ scale: 0, opacity: 0, y: 50 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0, opacity: 0 }}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsRoomMinimized(false)}
            className="absolute bottom-24 left-6 z-[100] cursor-grab active:cursor-grabbing flex flex-col items-center select-none"
          >
            <div className="relative group">
              <div className={`absolute -inset-1 bg-gradient-to-r from-[#7C3AED] via-[#F59E0B] to-[#C4B5FD] rounded-full opacity-55 group-hover:opacity-85 transition duration-300 ${isLowPerformanceMode ? '' : 'animate-pulse'}`}></div>
              <div className="relative w-14 h-14 rounded-full border-2 border-[#FBBF24] p-0.5 bg-[#140F26] shadow-glow flex items-center justify-center overflow-hidden">
                <img 
                  src={activeRoom.image} 
                  className="w-full h-full object-cover rounded-full pointer-events-none select-none" 
                  alt={activeRoom.name} 
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="absolute -bottom-1 -left-1 px-1.5 py-0.5 bg-red-600 text-white font-black text-[7px] rounded-full border border-[#140F26] flex items-center justify-center gap-0.5 shadow-md">
                 <span className={`w-1 h-1 rounded-full bg-white ${isLowPerformanceMode ? '' : 'animate-ping'}`}></span>
                 <span>مباشر</span>
              </div>
              {currentSeat !== null && (
                <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-gradient-to-br from-[#F59E0B] to-[#D97706] text-white flex items-center justify-center border-2 border-[#140F26] shadow-md">
                  <Mic size={10} strokeWidth={3} className={isLowPerformanceMode ? '' : 'animate-pulse'} />
                </div>
              )}
            </div>
            <div className="mt-1 bg-[#140F26]/95 border border-[#8B5CF6]/45 px-2 py-0.5 rounded-full text-[8px] font-black text-[#FDE68A] max-w-[80px] truncate text-center shadow-lg">
              {activeRoom.name}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
 
      {/* Self Seat Quick Actions Menu */}
      <AnimatePresence>
        {showSelfSeatActionsNum !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] bg-black/80 flex items-center justify-center p-6 text-start font-sans"
            dir={appDir}
          >
            <motion.div
              initial={{ scale: 0.9, y: 30 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 30 }}
              className="p-6 rounded-[28px] max-w-xs w-full border border-[#8B5CF6]/40 bg-[#140F26]/[0.97] shadow-2xl flex flex-col gap-3.5 relative"
            >
              <div className="flex justify-between items-center mb-1 border-b border-white/10 pb-3">
                <span className="font-black text-[#FDE68A] text-xs">إعدادات مقعدك السريع #{showSelfSeatActionsNum}</span>
                <button onClick={() => setShowSelfSeatActionsNum(null)} className="text-[#C4B5FD] hover:text-white p-1.5 rounded-lg bg-white/10 cursor-pointer">
                  <X size={14} />
                </button>
              </div>

              <button
                onClick={() => {
                  handleLeaveSeat(showSelfSeatActionsNum);
                  setShowSelfSeatActionsNum(null);
                }}
                className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-red-500/15 hover:bg-red-500/25 border border-red-400/30 text-red-300 font-bold text-xs transition-colors cursor-pointer"
              >
                <span>ترك المقعد الحالي</span>
                <span className="text-sm font-black">🪑 ترك</span>
              </button>

              <button
                onClick={() => {
                  setSelectedProfileUser({ ...user });
                  setProfileViewType('full');
                  setShowSelfSeatActionsNum(null);
                }}
                className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-[#7C3AED]/20 hover:bg-[#7C3AED]/30 border border-[#8B5CF6]/40 text-[#DDD6FE] font-bold text-xs transition-colors cursor-pointer"
              >
                <span>دخول ملفي الشخصي</span>
                <span className="text-sm font-black">👤 ملفي</span>
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Owner Seat Quick Actions Menu (Calm Minimal Bottom Sheet) */}
      <AnimatePresence>
        {showOwnerSeatActionsNum !== null && (() => {
          const seatNum = showOwnerSeatActionsNum;
          const isSeatLocked = lockedSeats.includes(seatNum);
          const occupant = mockSeatUsers[seatNum];
          const isOccupiedByOther = Boolean(occupant && String(occupant.id) !== String(user.id));
          const isOwnSeat = currentSeat === seatNum;
          const isMovingSeat = currentSeat !== null && currentSeat !== seatNum;

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setShowOwnerSeatActionsNum(null)}
              className="fixed inset-0 z-[70] bg-black/45 flex items-end justify-center font-sans select-none"
              dir={appDir}
            >
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'tween', duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
                style={{ paddingBottom: 'calc(1.15rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                className="w-full max-w-md bg-white rounded-t-[26px] pt-3 px-4 flex flex-col items-center shadow-[0_-12px_40px_rgba(0,0,0,0.18)]"
              >
                {isOccupiedByOther && occupant ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProfileUser(occupant);
                        setProfileViewType('mini');
                        setShowOwnerSeatActionsNum(null);
                      }}
                      className="w-full py-3.5 text-center text-[17px] font-medium text-[#1F1F24] hover:bg-[#F5F5F7] active:bg-[#EFEFF2] rounded-2xl transition-colors cursor-pointer"
                    >
                      عرض الملف الشخصي
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const occMuted = mutedUserIds.includes(String(occupant.id));
                        handleToggleForceMicMute(occupant.id, !occMuted);
                        setShowOwnerSeatActionsNum(null);
                      }}
                      className="w-full py-3.5 text-center text-[17px] font-medium text-[#1F1F24] hover:bg-[#F5F5F7] active:bg-[#EFEFF2] rounded-2xl transition-colors cursor-pointer"
                    >
                      {mutedUserIds.includes(String(occupant.id)) ? 'فك كتم الميك' : 'كتم الميك'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        handleVacateSeatByManager(seatNum, occupant.id, occupant.name || 'العضو');
                        setShowOwnerSeatActionsNum(null);
                      }}
                      className="w-full py-3.5 text-center text-[17px] font-medium text-[#B93832] hover:bg-red-50 active:bg-red-100/70 rounded-2xl transition-colors cursor-pointer"
                    >
                      إنزال من الميك
                    </button>

                    {Number(occupant.id) !== 52464 && String(occupant.id) !== String(activeRoom?.ownerId) && (
                      <button
                        type="button"
                        onClick={() => {
                          handleKickFromRoom(occupant.id, occupant.name || 'العضو', 10);
                          setShowOwnerSeatActionsNum(null);
                        }}
                        className="w-full py-3.5 text-center text-[17px] font-medium text-[#B93832] hover:bg-red-50 active:bg-red-100/70 rounded-2xl transition-colors cursor-pointer"
                      >
                        طرد من الغرفة
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        handleToggleLockSeat(seatNum);
                        setShowOwnerSeatActionsNum(null);
                      }}
                      className="w-full py-3.5 text-center text-[17px] font-medium text-[#1F1F24] hover:bg-[#F5F5F7] active:bg-[#EFEFF2] rounded-2xl transition-colors cursor-pointer"
                    >
                      {isSeatLocked ? 'فتح المقعد' : 'اغلاق المقعد'}
                    </button>
                  </>
                ) : (
                  <>
                    {/* 1. الدعوة على الميك */}
                    <button
                      type="button"
                      onClick={() => {
                        setShowInviteModalSeatNum(seatNum);
                        setShowOwnerSeatActionsNum(null);
                      }}
                      className="w-full py-4 text-center text-[18px] font-medium text-[#1F1F24] hover:bg-[#F5F5F7] active:bg-[#EFEFF2] rounded-2xl transition-colors cursor-pointer"
                    >
                      الدعوة على الميك
                    </button>

                    {/* 2. اغلاق / فتح المقعد */}
                    <button
                      type="button"
                      onClick={() => {
                        handleToggleLockSeat(seatNum);
                        setShowOwnerSeatActionsNum(null);
                      }}
                      className="w-full py-4 text-center text-[18px] font-medium text-[#1F1F24] hover:bg-[#F5F5F7] active:bg-[#EFEFF2] rounded-2xl transition-colors cursor-pointer"
                    >
                      {isSeatLocked ? 'فتح المقعد' : 'اغلاق المقعد'}
                    </button>

                    {/* 3. اخذ الميك بنفسي / انتقل إلى هذا الموقع / ترك الميك */}
                    {isOwnSeat ? (
                      <button
                        type="button"
                        onClick={() => {
                          handleLeaveSeat(seatNum);
                          setShowOwnerSeatActionsNum(null);
                        }}
                        className="w-full py-4 text-center text-[18px] font-medium text-[#1F1F24] hover:bg-[#F5F5F7] active:bg-[#EFEFF2] rounded-2xl transition-colors cursor-pointer"
                      >
                        ترك الميك
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          handleTakeSeat(seatNum);
                          setShowOwnerSeatActionsNum(null);
                        }}
                        className="w-full py-4 text-center text-[18px] font-medium text-[#1F1F24] hover:bg-[#F5F5F7] active:bg-[#EFEFF2] rounded-2xl transition-colors cursor-pointer"
                      >
                        {isMovingSeat ? 'انتقل إلى هذا الموقع' : 'اخذ الميك بنفسي'}
                      </button>
                    )}
                  </>
                )}

                {/* الغاء */}
                <button
                  type="button"
                  onClick={() => setShowOwnerSeatActionsNum(null)}
                  className="w-full py-4 mt-1 text-center text-[18px] font-medium text-[#A1A1AA] hover:bg-[#F5F5F7] active:bg-[#EFEFF2] rounded-2xl transition-colors cursor-pointer"
                >
                  الغاء
                </button>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Invite Member to Seat Modal */}
      <AnimatePresence>
        {showInviteModalSeatNum !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] bg-black/75 flex items-center justify-center p-6 text-start font-sans"
            dir={appDir}
          >
            <motion.div
              initial={{ scale: 0.9, y: 30 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 30 }}
              className="p-6 rounded-[28px] max-w-sm w-full border border-[#8B5CF6]/40 bg-[#140F26]/[0.97] shadow-2xl flex flex-col gap-4 relative max-h-[85%] overflow-hidden"
            >
              <div className="flex justify-between items-center mb-1 border-b border-white/10 pb-3">
                <div className="flex flex-col">
                  <span className="font-black text-[#FDE68A] text-sm flex items-center gap-1.5">
                    <Sparkles size={15} className={`text-[#FBBF24] ${isLowPerformanceMode ? '' : 'animate-bounce'}`} />
                    دعوة شخص للمقعد #{showInviteModalSeatNum}
                  </span>
                  <span className="text-[9px] text-[#C4B5FD] mt-0.5">اختر الشخص المناسب للارتقاء معه مباشرة</span>
                </div>
                <button onClick={() => setShowInviteModalSeatNum(null)} className="text-[#C4B5FD] hover:text-white p-1.5 rounded-lg bg-white/10 cursor-pointer">
                  <X size={14} />
                </button>
              </div>

              {/* Candidates List wrapper (Real listeners in room) */}
              <div className="flex-1 overflow-y-auto pr-1 flex flex-col gap-2 max-h-[350px]">
                {(() => {
                  const unseatedCandidates = displayedRoomParticipants.filter(
                    (p) =>
                      p &&
                      String(p.id) !== String(user.id) &&
                      !(Object.values(mockSeatUsers) as any[]).some((u) => u && String(u.id) === String(p.id))
                  );
                  if (unseatedCandidates.length === 0) {
                    return (
                      <div className="py-10 text-center text-xs font-bold text-[#C4B5FD]/70">
                        لا يوجد مستمعون متواجدون بدون مقعد حالياً في الغرفة
                      </div>
                    );
                  }
                  return unseatedCandidates.map((candidate) => (
                    <div
                      key={String(candidate.id)}
                      onClick={() => {
                        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && activeRoom) {
                          wsRef.current.send(JSON.stringify({
                            type: 'seat-invite',
                            roomId: activeRoom.id,
                            seatNum: showInviteModalSeatNum,
                            targetUserId: candidate.id,
                            senderName: user.name,
                            roomName: activeRoom.name
                          }));
                        }
                        setShowInviteModalSeatNum(null);
                      }}
                      className="flex items-center gap-3 p-3 rounded-2xl border border-white/10 bg-white/5 hover:bg-[#7C3AED]/15 hover:border-[#8B5CF6]/50 cursor-pointer active:scale-98 transition-all text-start select-none"
                    >
                      <img src={candidate.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'} className="w-10 h-10 rounded-xl object-cover border border-[#8B5CF6]/35" alt="" />
                      <div className="flex-1 text-start min-w-0">
                        <div className="text-xs font-black text-white flex items-center gap-1.5">
                          <span data-no-translate="true" className="truncate">{candidate.name}</span>
                          <LevelBadgeChip level={candidate.level || 1} kind="wealth" size="xs" />
                        </div>
                        <div className="text-[9px] text-[#C4B5FD]/80 font-bold mt-0.5 truncate flex items-center gap-1">
                          {candidate.country && !candidate.country.includes('الوطن العربي') && (
                            <CountryFlagBadge value={candidate.country} flagOnly />
                          )}
                          <span>{candidate.country && !candidate.country.includes('الوطن العربي') ? '• مستمع متصل' : 'مستمع متصل'}</span>
                        </div>
                      </div>
                      <div className="text-[10px] bg-gradient-to-l from-[#D97706] to-[#F59E0B] px-2.5 py-1 text-white font-black rounded-lg shrink-0 shadow-xs">
                        دعوة صعود
                      </div>
                    </div>
                  ));
                })()}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Real-Time Seat Invitation Receipt Modal */}
      <AnimatePresence>
        {currentInvitation !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] bg-black/80 flex items-center justify-center p-6 text-start font-sans"
            dir={appDir}
          >
            <motion.div
              initial={{ scale: 0.9, y: 30 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 30 }}
              className="p-6 rounded-[28px] max-w-sm w-full border border-[#8B5CF6]/45 bg-[#140F26]/[0.98] shadow-2xl flex flex-col gap-5 relative text-center"
            >
              <div className={`mx-auto bg-[#7C3AED]/20 p-4 rounded-full text-[#FBBF24] border border-[#8B5CF6]/40 shadow-glow ${isLowPerformanceMode ? '' : 'animate-bounce'}`}>
                <Sparkles size={28} />
              </div>

              <div className="flex flex-col gap-1.5">
                <h3 className="text-lg font-black text-[#FDE68A]">🎤 دعوة للصعود إلى المايك</h3>
                {currentInvitation.roomName && (
                  <p className="text-[11px] font-bold text-[#C4B5FD]">{currentInvitation.roomName}</p>
                )}
              </div>

              <div className="bg-[#1E1338] border border-[#8B5CF6]/30 rounded-2xl p-4 flex flex-col gap-3 relative overflow-hidden">
                <div className="text-xs text-white/90 font-bold leading-normal">
                  يدعوك <span className="text-[#FDE68A] font-black">[{currentInvitation.senderName}]</span> للصعود إلى <span className="text-[#FBBF24] font-black">المقعد #{currentInvitation.seatNum}</span> والمشاركة بالصوت!
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const seatNum = currentInvitation.seatNum;
                    const targetRoomId = currentInvitation.roomId || activeRoom?.id;
                    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && targetRoomId) {
                      wsRef.current.send(JSON.stringify({
                        type: 'seat-invite-response',
                        roomId: targetRoomId,
                        seatNum,
                        accepted: true,
                        userName: user.name
                      }));
                    }
                    if (activeRoom && (!targetRoomId || String(activeRoom.id) === String(targetRoomId))) {
                      handleTakeSeat(seatNum);
                    }
                    setCurrentInvitation(null);
                  }}
                  className="w-full gold-gradient-bg text-white font-black py-3 rounded-2xl text-xs transition-transform active:scale-95 cursor-pointer shadow-glow flex items-center justify-center gap-1.5"
                >
                  <span>قبول الدعوة والصعود للمايك 👑🎤</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const seatNum = currentInvitation.seatNum;
                    const targetRoomId = currentInvitation.roomId || activeRoom?.id;
                    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && targetRoomId) {
                      wsRef.current.send(JSON.stringify({
                        type: 'seat-invite-response',
                        roomId: targetRoomId,
                        seatNum,
                        accepted: false,
                        userName: user.name
                      }));
                    }
                    setCurrentInvitation(null);
                  }}
                  className="w-full bg-white/5 hover:bg-white/10 border border-white/10 text-[#C4B5FD] font-black py-3 rounded-2xl text-xs transition-transform active:scale-95 cursor-pointer"
                >
                  <span>رفض الدعوة ❌</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dynamic Profile view (Half Screen Mini Sheet / Full Screen Page) */}
      <AnimatePresence>
        {selectedProfileUser !== null && profileViewType !== null && (() => {
          const targetIdStr = String(selectedProfileUser.id);
          const isSelfSelected = user?.id !== undefined && String(user.id) === targetIdStr;
          const regEntry = registeredUsers.find(r => r?.user && String(r.user.id) === targetIdStr)?.user;
          const seatEntry = (Object.values(mockSeatUsers) as (User & { bio?: string })[]).find(
            u => u && String(u.id) === targetIdStr
          );
          const resolvedProfileUser: User & { bio?: string } = isSelfSelected
            ? { ...selectedProfileUser, ...user }
            : {
                ...selectedProfileUser,
                ...(seatEntry || {}),
                ...(regEntry || {}),
              };

          const miniWealthInfo = getUserWealthInfo(resolvedProfileUser);
          const miniCharismaInfo = getUserCharismaInfo(resolvedProfileUser);
          const ownedRoom = rooms.find(r => String(r.ownerId) === targetIdStr) || null;
          const userFamily = resolvedProfileUser.familyId
            ? families.find(f => Number(f.id) === Number(resolvedProfileUser.familyId)) || null
            : null;

          const activeParticipant = activeRoom
            ? displayedRoomParticipants.find(p => String(p.id) === targetIdStr)
            : undefined;
          const currentRoomPresence = activeRoom && activeParticipant
            ? {
                roomId: activeRoom.id,
                roomName: activeRoom.name,
                roomImage: activeRoom.image,
                listenersCount:
                  typeof activeRoom.listenersCount === 'number'
                    ? activeRoom.listenersCount
                    : displayedRoomParticipants.length,
                seatNum: activeParticipant.seatNum ?? null,
                roomObj: activeRoom,
              }
            : null;

          if (profileViewType === 'full') {
            return (
              <Suspense fallback={<div className="fixed inset-0 z-[150] bg-[#0D0A18]/80 flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-[#FDE68A]" /></div>}>
                <UserProfileView
                  key={`full-profile-${resolvedProfileUser.id}`}
                  targetUser={resolvedProfileUser}
                  currentUserId={user?.id}
                  isFollowing={followedUserIds.includes(resolvedProfileUser.id)}
                  ownedRoom={ownedRoom}
                  userFamily={userFamily}
                  relationships={relationships}
                  currentRoomPresence={currentRoomPresence}
                  onClose={() => {
                    setSelectedProfileUser(null);
                    setProfileViewType(null);
                  }}
                  onToggleFollow={handleToggleFollow}
                  onOpenDm={(target) => {
                    openPrivateChat(target.id, target);
                    setSelectedProfileUser(null);
                    setProfileViewType(null);
                  }}
                  onEnterRoom={(roomToEnter) => {
                    setSelectedProfileUser(null);
                    setProfileViewType(null);
                    if (!activeRoom || String(activeRoom.id) !== String(roomToEnter.id)) {
                      handleEnterRoom(roomToEnter);
                    }
                  }}
                  onEditOwnProfile={startEditProfile}
                  onOpenRelationships={() => {
                    setSelectedProfileUser(null);
                    setProfileViewType(null);
                    setShowRelationshipModal(true);
                  }}
                  isBlocked={(user?.blockedUserIds || []).map(Number).includes(Number(resolvedProfileUser.id))}
                  onToggleBlockUser={handleToggleBlockUser}
                  onReportUser={(target) =>
                    setReportTarget({
                      targetType: 'user',
                      targetId: target.id,
                      targetName: target.name,
                    })
                  }
                />
              </Suspense>
            );
          }

          const targetVipLevel = getEffectiveVipLevel(resolvedProfileUser);
          const miniVipTier = targetVipLevel > 0 ? getVipTierByLevel(targetVipLevel) : undefined;
          const isTargetRoomOwner = Boolean(
            activeRoom && (String(activeRoom.ownerId) === targetIdStr || Number(resolvedProfileUser.id) === 52464)
          );
          const isTargetMod = Boolean(
            activeRoom && Array.isArray(activeRoom.adminIds) && activeRoom.adminIds.some(id => String(id) === targetIdStr)
          );
          const targetSeatEntry = activeRoom
            ? Object.entries(mockSeatUsers).find(([, occ]) => occ && String(occ.id) === targetIdStr)
            : undefined;
          const targetSeatNum = targetSeatEntry ? Number(targetSeatEntry[0]) : null;
          const isTargetMuted = mutedUserIds.includes(targetIdStr);
          const isFollowingTarget = followedUserIds.includes(resolvedProfileUser.id);
          const canModerateTarget = Boolean(
            activeRoom &&
            canManageActiveRoom &&
            !isSelfSelected &&
            Number(resolvedProfileUser.id) !== 52464 &&
            String(resolvedProfileUser.id) !== String(activeRoom.ownerId) &&
            (isActiveRoomOwner || canCallerActOnTarget(user, resolvedProfileUser))
          );
          const closeMiniProfile = () => {
            setMiniProfileModOpen(false);
            setSelectedProfileUser(null);
            setProfileViewType(null);
          };
          const miniDisplayCountry = (resolvedProfileUser.country || '').trim();
          const miniMedals = evaluateUserHonorMedals(resolvedProfileUser, {
            hasOwnedRoom: Boolean(ownedRoom),
            hasFamily: Boolean(userFamily || (resolvedProfileUser.familyId && Number(resolvedProfileUser.familyId) > 0)),
          })
            .progressList.filter(p => p.unlocked)
            .slice(0, 4);

          return (
            <motion.div
              key={`mini-profile-${resolvedProfileUser.id}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[110] bg-black/68 flex items-end justify-center font-sans"
              dir={appDir}
            >
              {/* Click outside to close */}
              <div className="absolute inset-0" onClick={closeMiniProfile} />

              {/* Sleek Half-Screen Mini Profile Sheet */}
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'tween', duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                style={
                  miniVipTier
                    ? {
                        background: 'transparent',
                        paddingBottom: 'calc(0.75rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))',
                      }
                    : {
                        background:
                          'linear-gradient(180deg, #25223C 0%, #1C1A30 42%, #161426 100%)',
                        paddingBottom: 'calc(0.75rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))',
                      }
                }
                className={`relative w-full max-w-md mx-auto flex flex-col z-10 overflow-visible ${
                  miniVipTier
                    ? 'pt-[82px]'
                    : resolvedProfileUser.equippedFrameId
                    ? 'pt-[60px] rounded-t-[26px] border-t border-[#A78BFA]/25 shadow-[0_-16px_45px_rgba(0,0,0,0.85)]'
                    : 'pt-[46px] rounded-t-[26px] border-t border-[#A78BFA]/25 shadow-[0_-16px_45px_rgba(0,0,0,0.85)]'
                }`}
              >
                {/* Mounted VIP Card Frame ('بطاقة الخلفية') — ornament floats cleanly outside sheet edge */}
                {miniVipTier ? (
                  <>
                    {/* Solid backing tucked slightly below/inside the ornate crown & side pillars */}
                    <div
                      className="absolute inset-x-[2px] top-[12px] bottom-0 rounded-t-[20px] pointer-events-none z-0 shadow-[0_-12px_36px_rgba(0,0,0,0.75)]"
                      style={{ background: miniVipTier.theme.panelBgGradient }}
                    />
                    {/* Animated VIP Card Frame clipped only at bottom (headroom allows crown/wings outside sheet) */}
                    <div className="absolute inset-x-0 -top-[280px] bottom-0 overflow-hidden pointer-events-none z-[5]">
                      <div
                        className="absolute inset-x-0 top-[280px] w-full"
                        style={{ transform: 'translate3d(0, -23.2%, 0)', willChange: 'transform' }}
                      >
                        <AlphaVideoCanvas
                          key={`mini-vip-card-${miniVipTier.level}`}
                          videoUrl={miniVipTier.roomCard.alphaVideoUrl}
                          posterUrl={miniVipTier.roomCard.previewUrl}
                          alt={miniVipTier.roomCard.name}
                          animated={true}
                          loop={true}
                          muted={true}
                          fit="contain"
                          sharpen={0.34}
                          className="w-full aspect-[9/20]"
                        />
                      </div>
                    </div>
                    {/* Subtle bottom-only readability scrim so upper crown, arch, and side pillars stay bright and vivid */}
                    <div
                      className="absolute inset-x-[2px] bottom-0 h-[72%] rounded-b-none pointer-events-none z-[6]"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(4,4,10,0) 0%, rgba(4,4,10,0.22) 38%, rgba(4,4,10,0.62) 78%, rgba(4,4,10,0.82) 100%)',
                      }}
                    />
                  </>
                ) : (
                  <>
                    {/* Subtle sparkle glints along top rim (default non-VIP sheet) */}
                    <Sparkles
                      size={15}
                      className="absolute -top-2 left-[18%] z-20 text-white/65 drop-shadow-[0_0_8px_rgba(255,255,255,0.8)] pointer-events-none"
                    />
                    <Sparkles
                      size={15}
                      className="absolute -top-2 right-[18%] z-20 text-white/65 drop-shadow-[0_0_8px_rgba(255,255,255,0.8)] pointer-events-none"
                    />
                  </>
                )}

                {/* Top-right Controls: Speaker (other user) + Gold @ Mention */}
                <div className={`absolute flex items-center gap-2 z-30 ${miniVipTier ? 'top-6 right-5' : 'top-3.5 right-4'}`}>
                  {!isSelfSelected && activeRoom && (
                    <button
                      type="button"
                      onClick={() => {
                        if (canModerateTarget && targetSeatNum !== null) {
                          handleToggleForceMicMute(resolvedProfileUser.id, !isTargetMuted);
                        } else {
                          setIsMuted(prev => !prev);
                        }
                      }}
                      title={
                        canModerateTarget && targetSeatNum !== null
                          ? (isTargetMuted ? 'فك كتم صوت العضو' : 'كتم صوت العضو')
                          : (isMuted ? 'تشغيل صوت الغرفة' : 'كتم صوت الغرفة')
                      }
                      className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform active:scale-90 cursor-pointer ${
                        (canModerateTarget && targetSeatNum !== null ? isTargetMuted : isMuted)
                          ? 'text-rose-400 bg-rose-500/15'
                          : 'text-white/90 hover:text-white'
                      }`}
                    >
                      {(canModerateTarget && targetSeatNum !== null ? isTargetMuted : isMuted) ? (
                        <VolumeX size={18} strokeWidth={2.2} />
                      ) : (
                        <Volume2 size={18} strokeWidth={2.2} />
                      )}
                    </button>
                  )}

                  {activeRoom && (
                    <button
                      type="button"
                      onClick={() => {
                        const mention = `@${resolvedProfileUser.name} `;
                        setChatInputValue(prev => (prev ? `${prev.trimEnd()} ${mention}` : mention));
                        closeMiniProfile();
                        setIsFloatingInputOpen(true);
                      }}
                      title={`منشن ${resolvedProfileUser.name}`}
                      className="w-7 h-7 rounded-full bg-gradient-to-b from-[#FBBF24] to-[#D97706] text-[#1D1202] font-black text-[14px] leading-none flex items-center justify-center shadow-[0_2px_8px_rgba(245,158,11,0.45)] active:scale-90 transition-transform cursor-pointer"
                    >
                      @
                    </button>
                  )}
                </div>

                {/* Top-left Control: Moderation / Alert Shield (other user) */}
                {!isSelfSelected && (
                  <button
                    type="button"
                    onClick={() => {
                      if (canModerateTarget) {
                        setMiniProfileModOpen(prev => !prev);
                      } else {
                        setReportTarget({
                          targetType: 'user',
                          targetId: resolvedProfileUser.id,
                          targetName: resolvedProfileUser.name,
                        });
                      }
                    }}
                    title={canModerateTarget ? 'إدارة العضو داخل الغرفة' : 'إبلاغ'}
                    className={`absolute w-7 h-7 rounded-full flex items-center justify-center z-30 transition-transform active:scale-90 cursor-pointer ${
                      miniVipTier ? 'top-6 left-5 bg-black/35 border border-white/15' : 'top-3.5 left-4'
                    } ${
                      miniProfileModOpen
                        ? 'bg-amber-500/25 text-amber-300 ring-1 ring-amber-400/50'
                        : 'text-amber-400 hover:text-amber-300'
                    }`}
                  >
                    <ShieldAlert size={18} strokeWidth={2.2} />
                  </button>
                )}

                {/* Centered Overlapping Framed Avatar */}
                <div
                  className={`absolute left-1/2 -translate-x-1/2 z-30 ${
                    miniVipTier
                      ? resolvedProfileUser.equippedFrameId ? '-top-[42px]' : '-top-[34px]'
                      : resolvedProfileUser.equippedFrameId ? '-top-[50px]' : '-top-[42px]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMiniProfileModOpen(false);
                      setProfileViewType('full');
                    }}
                    title="فتح الملف الشخصي"
                    className="relative block cursor-pointer active:scale-95 transition-transform focus:outline-none"
                  >
                    {resolvedProfileUser.equippedFrameId ? (
                      <AvatarWithFrame
                        src={resolvedProfileUser.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=150&h=150&auto=format&fit=crop'}
                        name={resolvedProfileUser.name}
                        frameId={resolvedProfileUser.equippedFrameId}
                        size={74}
                        animated={!isLowPerformanceMode}
                        avatarClassName="border-2 border-[#C4B5FD]/55 bg-[#121020] shadow-xl"
                      />
                    ) : (
                      <div className="w-[74px] h-[74px] rounded-full border-2 border-[#C4B5FD]/70 bg-[#121020] shadow-xl overflow-hidden">
                        <img
                          src={resolvedProfileUser.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=150&h=150&auto=format&fit=crop'}
                          className="w-full h-full object-cover"
                          alt={resolvedProfileUser.name}
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    )}
                  </button>
                </div>

                {/* Centered User Name, Meta Row & Badges Strip */}
                <div className="relative z-20 px-4 flex flex-col items-center text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setMiniProfileModOpen(false);
                      setProfileViewType('full');
                    }}
                    className="block text-center cursor-pointer hover:opacity-90 max-w-[260px] mx-auto"
                  >
                    <h4
                      style={miniVipTier ? { color: miniVipTier.theme.nameTextColor } : undefined}
                      className="text-[15px] font-black text-white leading-tight truncate drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]"
                    >
                      {resolvedProfileUser.name}
                    </h4>
                  </button>

                  {/* Metadata line: StaffBadge | Role | Country | ID */}
                  <div className="mt-1.5 flex items-center justify-center flex-wrap gap-2 text-[11px] font-bold text-white/70">
                    <StaffRoleBadge user={resolvedProfileUser} size="xs" showRoleFallback showAllOwned />
                    {targetVipLevel > 0 && <Gem size={12} className="text-sky-300 inline shrink-0" />}
                    {isTargetRoomOwner ? (
                      <span className="inline-flex items-center gap-1 text-[#DDD6FE]">
                        <span className="w-4 h-4 rounded-[5px] bg-[#6D28D9] text-white inline-flex items-center justify-center">
                          <UserIcon size={10} strokeWidth={2.5} />
                        </span>
                        <span>مالك</span>
                      </span>
                    ) : isTargetMod ? (
                      <span className="inline-flex items-center gap-1 text-amber-200">
                        <span className="w-4 h-4 rounded-[5px] bg-amber-600 text-white inline-flex items-center justify-center">
                          <Shield size={10} strokeWidth={2.5} />
                        </span>
                        <span>مشرف</span>
                      </span>
                    ) : null}

                    {(isTargetRoomOwner || isTargetMod) && miniDisplayCountry && (
                      <span className="text-white/25">|</span>
                    )}

                    {miniDisplayCountry && (
                      <span className="inline-flex items-center shrink-0">
                        <CountryFlagBadge value={miniDisplayCountry} flagOnly />
                      </span>
                    )}

                    {(isTargetRoomOwner || isTargetMod || miniDisplayCountry) && (
                      <span className="text-white/25">|</span>
                    )}

                    <IdBadgeChip id={resolvedProfileUser.id} size="xs" variant="dark" />
                  </div>

                  {/* Badges & Levels Row */}
                  <div className="mt-2.5 flex items-center justify-center flex-wrap gap-1.5 px-2">
                    {userFamily && (
                      <span
                        title={userFamily.name}
                        className="inline-flex items-center gap-1 h-[18px] pl-2 pr-0.5 rounded-full bg-gradient-to-r from-[#5B21B6]/95 via-[#7C3AED]/90 to-[#4C1D95]/95 border border-amber-300/65 shadow-sm shrink-0"
                      >
                        <img
                          src={resolveFamilyImageSrc(userFamily.image)}
                          alt={userFamily.name}
                          referrerPolicy="no-referrer"
                          className="w-3.5 h-3.5 rounded-full object-cover border border-amber-200/80 shrink-0"
                        />
                        <span className="text-[9px] font-black text-amber-100 leading-none truncate max-w-[64px]">
                          {userFamily.badge || userFamily.name}
                        </span>
                      </span>
                    )}

                    {targetVipLevel > 0 && <VipBadgeChip vipLevel={targetVipLevel} size="xs" />}

                    <LevelBadgeChip level={miniWealthInfo.level} kind="wealth" size="xs" showPrefix={false} />
                    <LevelBadgeChip level={miniCharismaInfo.level} kind="charisma" size="xs" showPrefix={false} />

                    {(resolvedProfileUser.gender || resolvedProfileUser.age) && (
                      <span
                        dir="ltr"
                        className={`inline-flex items-center gap-0.5 h-[18px] px-1.5 rounded-full text-[9.5px] font-black text-white shadow-sm shrink-0 ${
                          resolvedProfileUser.gender === 'أنثى'
                            ? 'bg-gradient-to-r from-[#EC4899] to-[#F43F5E]'
                            : 'bg-gradient-to-r from-[#38BDF8] to-[#2563EB]'
                        }`}
                      >
                        <span>{resolvedProfileUser.gender === 'أنثى' ? '♀' : '♂'}</span>
                        {resolvedProfileUser.age ? <span className="tabular-nums">{resolvedProfileUser.age}</span> : null}
                      </span>
                    )}

                    {miniMedals.map((p) => {
                      const art = getMedalTierArtwork(p.medal, p.tierLevel);
                      return (
                        <span
                          key={p.medal.id}
                          title={art.tier?.title || p.medal.name}
                          className="w-[20px] h-[20px] inline-flex items-center justify-center shrink-0"
                        >
                          <HonorMedalEmblem
                            medalId={p.medal.id}
                            tierLevel={p.tierLevel}
                            unlocked
                            size={19}
                          />
                        </span>
                      );
                    })}
                  </div>

                  {resolvedProfileUser.bio && (
                    <p className="mt-2 text-[11px] text-white/60 font-medium line-clamp-2 max-w-[90%]">
                      {resolvedProfileUser.bio}
                    </p>
                  )}
                </div>

                {/* Expandable Room Moderation Bar (triggered by Shield button for owner/mods) */}
                {canModerateTarget && miniProfileModOpen && (
                  <div className="relative z-20 mx-4 mt-3 p-2 rounded-2xl bg-black/35 border border-amber-400/25 flex flex-wrap gap-1.5">
                    {isActiveRoomOwner && (
                      <button
                        type="button"
                        onClick={() => {
                          handleToggleRoomModerator(resolvedProfileUser.id);
                          setMiniProfileModOpen(false);
                        }}
                        className={`flex-1 min-w-[95px] py-2 px-2 rounded-xl border text-[10px] font-black flex items-center justify-center gap-1 cursor-pointer ${
                          isTargetMod
                            ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                            : 'bg-white/5 border-white/15 text-amber-300'
                        }`}
                      >
                        <Shield size={12} />
                        <span>{isTargetMod ? 'إزالة الإشراف' : 'تعيين مشرف'}</span>
                      </button>
                    )}
                    {targetSeatNum !== null && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            handleToggleForceMicMute(resolvedProfileUser.id, !isTargetMuted);
                            closeMiniProfile();
                          }}
                          className="flex-1 min-w-[90px] py-2 px-2 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-200 text-[10px] font-black flex items-center justify-center gap-1 cursor-pointer"
                        >
                          {isTargetMuted ? <Mic size={12} /> : <MicOff size={12} />}
                          <span>{isTargetMuted ? 'فك الكتم' : 'كتم المايك'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleVacateSeatByManager(targetSeatNum, resolvedProfileUser.id, resolvedProfileUser.name);
                            closeMiniProfile();
                          }}
                          className="flex-1 min-w-[90px] py-2 px-2 rounded-xl bg-red-500/15 border border-red-500/35 text-red-200 text-[10px] font-black flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <UserX size={12} />
                          <span>إنزال</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        handleKickFromRoom(resolvedProfileUser.id, resolvedProfileUser.name, 10);
                        closeMiniProfile();
                      }}
                      className="flex-1 min-w-[85px] py-2 px-2 rounded-xl bg-rose-950/75 border border-rose-500/40 text-rose-200 text-[10px] font-black flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Ban size={12} />
                      <span>طرد 10 د</span>
                    </button>
                    {(() => {
                      const isChatMuted = Boolean(
                        activeRoom &&
                        Array.isArray(activeRoom.chatMutedUserIds) &&
                        activeRoom.chatMutedUserIds.map(Number).includes(Number(resolvedProfileUser.id))
                      );
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            handleToggleRoomChatMute(resolvedProfileUser.id, !isChatMuted);
                            setMiniProfileModOpen(false);
                          }}
                          className="flex-1 min-w-[90px] py-2 px-2 rounded-xl bg-purple-950/75 border border-purple-400/40 text-purple-200 text-[10px] font-black flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <MessageSquare size={12} />
                          <span>{isChatMuted ? 'فك كتم الشات' : 'كتم الشات'}</span>
                        </button>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={() => {
                        handleToggleRoomBan(resolvedProfileUser.id, true);
                        closeMiniProfile();
                      }}
                      className="flex-1 min-w-[95px] py-2 px-2 rounded-xl bg-red-950/85 border border-red-500/50 text-red-200 text-[10px] font-black flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Ban size={12} />
                      <span>حظر من الغرفة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReportTarget({
                          targetType: 'user',
                          targetId: resolvedProfileUser.id,
                          targetName: resolvedProfileUser.name,
                        });
                      }}
                      className="flex-1 min-w-[75px] py-2 px-2 rounded-xl bg-amber-950/75 border border-amber-500/40 text-amber-200 text-[10px] font-black flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Flag size={12} />
                      <span>إبلاغ</span>
                    </button>
                  </div>
                )}

                {/* Main Action Zone */}
                {isSelfSelected ? (
                  <>
                    {/* Self View: Centered Gift Action */}
                    <div className="relative z-20 mt-5 mb-3.5 px-6 flex items-center justify-center">
                      <button
                        type="button"
                        onClick={() => {
                          setPreselectedGiftTarget({
                            id: resolvedProfileUser.id,
                            name: resolvedProfileUser.name,
                            avatar: resolvedProfileUser.avatar,
                          });
                          closeMiniProfile();
                          setShowGifts(true);
                        }}
                        className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-92 transition-transform"
                      >
                        <div className="w-10 h-10 flex items-center justify-center">
                          <svg viewBox="0 0 40 40" className="w-9 h-9 drop-shadow-[0_4px_10px_rgba(244,63,94,0.35)]" aria-hidden="true">
                            <rect x="7" y="18" width="26" height="16" rx="3" fill="#FB7185" />
                            <rect x="5.5" y="13" width="29" height="6.5" rx="2.5" fill="#F43F5E" />
                            <rect x="17.5" y="13" width="5" height="21" fill="#FBBF24" />
                            <rect x="7" y="18" width="26" height="2.2" fill="#E11D48" opacity="0.4" />
                            <path d="M19.5 13C16.2 13 13 10.7 13.8 8.2C14.6 5.9 18 7.6 19.6 11.6Z" fill="#FDE047" />
                            <path d="M20.5 13C23.8 13 27 10.7 26.2 8.2C25.4 5.9 22 7.6 20.4 11.6Z" fill="#FACC15" />
                          </svg>
                        </div>
                        <span className="text-[11px] font-bold text-white/90 group-hover:text-white">
                          هدية
                        </span>
                      </button>
                    </div>

                    {/* Self View Bottom Utility Bar (Leave Seat / Profile & Mic Toggle) */}
                    <div className="relative z-20 border-t border-white/[0.08] pt-2.5 px-5 grid grid-cols-2 gap-2 items-center">
                      <button
                        type="button"
                        onClick={() => {
                          if (currentSeat !== null) {
                            handleLeaveSeat(currentSeat);
                            closeMiniProfile();
                          } else {
                            setProfileViewType('full');
                          }
                        }}
                        title={currentSeat !== null ? 'ترك المقعد' : 'ملفي الشخصي'}
                        className={`py-2 px-2 rounded-xl flex items-center justify-center gap-1.5 text-[11px] font-bold active:scale-95 transition-all cursor-pointer ${
                          currentSeat !== null
                            ? 'text-rose-300 bg-rose-500/10 hover:bg-rose-500/20'
                            : 'text-[#C4B5FD] hover:text-white hover:bg-white/5'
                        }`}
                      >
                        {currentSeat !== null ? (
                          <>
                            <LogOut size={16} strokeWidth={2.2} />
                            <span>ترك المقعد</span>
                          </>
                        ) : (
                          <>
                            <UserIcon size={16} strokeWidth={2.2} />
                            <span>ملفي</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          const isSelfMutedByMod = mutedUserIds.includes(String(user.id));
                          if (!isMicOn && isSelfMutedByMod) {
                            const mutedText = 'تم كتم المايك من إدارة الغرفة.';
                            setMessages(prev => {
                              if (prev[0]?.text === mutedText && Date.now() - (prev[0]?.timestamp || 0) < 4000) return prev;
                              return [
                                {
                                  id: `local-mic-muted-${Date.now()}`,
                                  senderName: 'إدارة الغرفة 🛡️',
                                  text: mutedText,
                                  timestamp: Date.now()
                                },
                                ...prev
                              ].slice(0, 50);
                            });
                            return;
                          }
                          const nextMicState = !isMicOn;
                          if (nextMicState) {
                            micBlockedUntilUserTapRef.current = false;
                          }
                          isMicOnRef.current = nextMicState;
                          setIsMicOn(nextMicState);
                          if (!nextMicState) {
                            isSpeakingRef.current = false;
                            setIsSpeaking(false);
                            const liveTrack = streamRef.current?.getAudioTracks?.()[0];
                            if (liveTrack && liveTrack.readyState === 'live') {
                              liveTrack.enabled = false;
                              roomAudioSfuRef.current?.setCaptureMuted(true);
                            }
                          } else {
                            roomAudioSfuRef.current?.resumePlayback().catch(() => {});
                            cloudflareAudioRef.current?.resumePlayback();
                            const liveTrack = streamRef.current?.getAudioTracks?.()[0];
                            if (liveTrack && liveTrack.readyState === 'live') {
                              liveTrack.enabled = true;
                              roomAudioSfuRef.current?.setCaptureMuted(false);
                              void syncLocalTrackToPeers();
                            } else if (currentSeat !== null) {
                              await startListening();
                            }
                          }
                        }}
                        title={isMicOn ? 'كتم المايك' : 'تشغيل المايك'}
                        className={`py-2 px-2 rounded-xl flex items-center justify-center gap-1.5 text-[11px] font-bold active:scale-95 transition-all cursor-pointer ${
                          mutedUserIds.includes(String(user.id))
                            ? 'text-rose-400 bg-rose-500/10'
                            : isMicOn
                            ? 'text-amber-300 bg-amber-500/10'
                            : 'text-[#C4B5FD] hover:text-white hover:bg-white/5'
                        }`}
                      >
                        {isMicOn ? <Mic size={16} strokeWidth={2.2} /> : <MicOff size={16} strokeWidth={2.2} />}
                        <span>{isMicOn ? 'كتم المايك' : 'فتح المايك'}</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Other User View: Clean 4-Action Icon Grid */}
                    <div className="relative z-20 mt-5 mb-3.5 px-4 grid grid-cols-4 gap-2">
                      {/* 1. Gift */}
                      <button
                        type="button"
                        onClick={() => {
                          setPreselectedGiftTarget({
                            id: resolvedProfileUser.id,
                            name: resolvedProfileUser.name,
                            avatar: resolvedProfileUser.avatar,
                          });
                          closeMiniProfile();
                          setShowGifts(true);
                        }}
                        className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-92 transition-transform"
                      >
                        <div className="w-9 h-9 flex items-center justify-center">
                          <svg viewBox="0 0 40 40" className="w-8 h-8 drop-shadow-[0_4px_10px_rgba(244,63,94,0.35)]" aria-hidden="true">
                            <rect x="7" y="18" width="26" height="16" rx="3" fill="#FB7185" />
                            <rect x="5.5" y="13" width="29" height="6.5" rx="2.5" fill="#F43F5E" />
                            <rect x="17.5" y="13" width="5" height="21" fill="#FBBF24" />
                            <path d="M19.5 13C16.2 13 13 10.7 13.8 8.2C14.6 5.9 18 7.6 19.6 11.6Z" fill="#FDE047" />
                            <path d="M20.5 13C23.8 13 27 10.7 26.2 8.2C25.4 5.9 22 7.6 20.4 11.6Z" fill="#FACC15" />
                          </svg>
                        </div>
                        <span className="text-[11px] font-bold text-white/90 group-hover:text-white">
                          هدية
                        </span>
                      </button>

                      {/* 2. Full Profile */}
                      <button
                        type="button"
                        onClick={() => {
                          setMiniProfileModOpen(false);
                          setProfileViewType('full');
                        }}
                        className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-92 transition-transform"
                      >
                        <div className="w-9 h-9 flex items-center justify-center">
                          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#34D399] to-[#10B981] text-white flex items-center justify-center shadow-[0_4px_10px_rgba(16,185,129,0.3)]">
                            <UserIcon size={18} strokeWidth={2.3} />
                          </div>
                        </div>
                        <span className="text-[11px] font-bold text-white/90 group-hover:text-white">
                          الملف
                        </span>
                      </button>

                      {/* 3. Private Message */}
                      <button
                        type="button"
                        onClick={() => {
                          openPrivateChat(resolvedProfileUser.id, resolvedProfileUser);
                          closeMiniProfile();
                        }}
                        className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-92 transition-transform"
                      >
                        <div className="w-9 h-9 flex items-center justify-center">
                          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#A78BFA] to-[#7C3AED] text-white flex items-center justify-center shadow-[0_4px_10px_rgba(139,92,246,0.35)]">
                            <MessageSquare size={16} strokeWidth={2.4} className="fill-white/20" />
                          </div>
                        </div>
                        <span className="text-[11px] font-bold text-white/90 group-hover:text-white">
                          رسالة
                        </span>
                      </button>

                      {/* 4. Like / Follow */}
                      <button
                        type="button"
                        onClick={() => handleToggleFollow(resolvedProfileUser.id)}
                        className="flex flex-col items-center gap-1.5 group cursor-pointer active:scale-92 transition-transform"
                      >
                        <div className="w-9 h-9 flex items-center justify-center">
                          <Heart
                            size={27}
                            strokeWidth={2.2}
                            className={`transition-colors ${
                              isFollowingTarget
                                ? 'text-rose-500 fill-rose-500 drop-shadow-[0_0_8px_rgba(244,63,94,0.55)]'
                                : 'text-[#FB7185] group-hover:text-rose-400'
                            }`}
                          />
                        </div>
                        <span className="text-[11px] font-bold text-white/90 group-hover:text-white">
                          {isFollowingTarget ? 'متابع' : 'إعجاب'}
                        </span>
                      </button>
                    </div>

                    {/* Other User Bottom Utility Bar */}
                    {canModerateTarget ? (
                      <div className="relative z-20 border-t border-white/[0.08] pt-2.5 px-3 flex items-center gap-1.5">
                        {targetSeatNum !== null && (
                          <button
                            type="button"
                            onClick={() => {
                              handleVacateSeatByManager(targetSeatNum, resolvedProfileUser.id, resolvedProfileUser.name);
                              closeMiniProfile();
                            }}
                            title="إنزال من المقعد"
                            className="flex-1 min-w-0 py-2 px-1.5 rounded-xl bg-amber-500/12 hover:bg-amber-500/22 text-amber-200 text-[10.5px] font-bold flex items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                          >
                            <UserX size={14} strokeWidth={2.2} className="shrink-0" />
                            <span className="truncate">إنزال من المقعد</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            handleKickFromRoom(resolvedProfileUser.id, resolvedProfileUser.name, 10);
                            closeMiniProfile();
                          }}
                          title="طرد من الروم"
                          className="flex-1 min-w-0 py-2 px-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-[10.5px] font-bold flex items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                        >
                          <Ban size={14} strokeWidth={2.2} className="shrink-0" />
                          <span className="truncate">طرد من الروم</span>
                        </button>

                        {(isActiveRoomOwner || Number(user.id) === 52464) && (
                          <button
                            type="button"
                            onClick={() => {
                              handleToggleRoomModerator(resolvedProfileUser.id);
                            }}
                            title={isTargetMod ? 'إزالة الإشراف' : 'تعيين مشرف'}
                            className={`flex-1 min-w-0 py-2 px-1.5 rounded-xl text-[10.5px] font-bold flex items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer whitespace-nowrap ${
                              isTargetMod
                                ? 'bg-purple-500/25 hover:bg-purple-500/35 text-purple-200'
                                : 'bg-white/10 hover:bg-white/15 text-white'
                            }`}
                          >
                            <Shield size={14} strokeWidth={2.2} className="shrink-0" />
                            <span className="truncate">{isTargetMod ? 'إزالة الإشراف' : 'تعيين مشرف'}</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="relative z-20 border-t border-white/[0.08] pt-2.5 px-6 grid items-center grid-cols-3">
                          <button
                            type="button"
                            onClick={() => {
                              setProfileViewType('full');
                            }}
                            title="عرض الملف الشخصي الكامل"
                            className="py-1.5 flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#9CA3AF] hover:text-white active:scale-95 transition-all cursor-pointer"
                          >
                            <UserIcon size={16} strokeWidth={2} />
                            <span>الملف الكامل</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              openPrivateChat(resolvedProfileUser.id, resolvedProfileUser);
                              closeMiniProfile();
                            }}
                            title="بدء محادثة"
                            className="py-1.5 flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#9CA3AF] hover:text-white active:scale-95 transition-all cursor-pointer"
                          >
                            <MessageSquare size={16} strokeWidth={2} />
                            <span>محادثة</span>
                          </button>
                          {(() => {
                            const isMiniBlocked = (user?.blockedUserIds || [])
                              .map(Number)
                              .includes(Number(resolvedProfileUser.id));
                            return (
                              <button
                                type="button"
                                onClick={() => handleToggleBlockUser(resolvedProfileUser.id)}
                                title={isMiniBlocked ? 'إلغاء الحظر' : 'حظر المستخدم'}
                                className={`py-1.5 flex items-center justify-center gap-1.5 text-[11px] font-bold active:scale-95 transition-all cursor-pointer ${
                                  isMiniBlocked ? 'text-rose-400' : 'text-[#9CA3AF] hover:text-rose-300'
                                }`}
                              >
                                <Ban size={15} strokeWidth={2} />
                                <span>{isMiniBlocked ? 'فك الحظر' : 'حظر'}</span>
                              </button>
                            );
                          })()}
                      </div>
                    )}
                  </>
                )}
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Active Private DM Dialog Overlay */}
      <AnimatePresence>
        {activeDmUserId !== null && privateChats[activeDmUserId] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] bg-black/65 flex items-end sm:items-center justify-center p-0 sm:p-4 text-start font-sans"
            dir={appDir}
            onClick={() => setActiveDmUserId(null)}
          >
            <motion.div
              initial={{ y: 18, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 14, opacity: 0 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#F7F6FB] max-w-sm w-full h-[85vh] sm:h-[80vh] rounded-t-3xl sm:rounded-3xl border border-[#E9E4F5] shadow-2xl flex flex-col overflow-hidden gpu-layer"
            >
              {/* Header */}
              <div className="bg-white px-4 py-3 border-b border-[#E9E4F5] flex justify-between items-center gap-2 shrink-0">
                 <button
                   type="button"
                   onClick={() => {
                     const dmOther = privateChats[activeDmUserId].otherUser;
                     const foundReg = registeredUsers.find(r => r?.user && String(r.user.id) === String(activeDmUserId))?.user;
                     setSelectedProfileUser(foundReg || {
                       id: dmOther.id,
                       name: dmOther.name,
                       avatar: dmOther.avatar,
                       level: dmOther.level || 1,
                       gifts: 0,
                       followers: 0,
                       country: dmOther.country
                     });
                     setProfileViewType('full');
                   }}
                   className="flex items-center gap-2.5 min-w-0 pe-1 text-start cursor-pointer hover:opacity-85 transition-opacity"
                   title="عرض الملف الشخصي"
                 >
                   <div className="relative shrink-0">
                     <img src={privateChats[activeDmUserId].otherUser.avatar} className="w-10 h-10 rounded-xl border border-[#DDD6FE] object-cover shadow-xs" alt="" referrerPolicy="no-referrer" />
                     <div className="absolute -top-0.5 -end-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white shadow-xs"></div>
                   </div>
                   <div className="min-w-0">
                     <div className="flex items-center gap-1.5">
                       <h3 data-no-translate="true" className="font-black text-sm text-[#1F1635] leading-tight truncate">{privateChats[activeDmUserId].otherUser.name}</h3>
                       {(() => {
                         const dmRegUser = registeredUsers.find(r => r?.user && String(r.user.id) === String(activeDmUserId))?.user;
                         return dmRegUser ? <StaffRoleBadge user={dmRegUser} size="xs" showRoleFallback /> : null;
                       })()}
                     </div>
                     {(dmTypingByUserId[activeDmUserId] || 0) > Date.now() ? (
                       <span className="text-[10.5px] font-black text-[#7C3AED] block mt-0.5 animate-pulse">
                         يكتب الآن...
                       </span>
                     ) : (
                       <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                         <IdBadgeChip id={activeDmUserId} size="xs" />
                         {privateChats[activeDmUserId].otherUser.country &&
                           !privateChats[activeDmUserId].otherUser.country.includes('الوطن العربي') && (
                             <span className="text-[10px] font-bold text-[#6B5F86] leading-none inline-flex items-center gap-1">
                               <span>•</span>
                               <CountryFlagBadge value={privateChats[activeDmUserId].otherUser.country} flagOnly />
                             </span>
                           )}
                       </div>
                     )}
                   </div>
                 </button>
                 
                 <div className="flex items-center gap-1.5 shrink-0">
                   {Number(activeDmUserId) !== 10001 && (
                     <>
                       <button
                         type="button"
                         onClick={() => {
                           const dmOther = privateChats[activeDmUserId].otherUser;
                           startPrivateVoiceCall(
                             Number(activeDmUserId),
                             dmOther?.name || `مستخدم ${activeDmUserId}`,
                             dmOther?.avatar || ''
                           );
                         }}
                         title="مكالمة صوتية"
                         aria-label="مكالمة صوتية"
                         className="w-8 h-8 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-600 flex items-center justify-center transition-all active:scale-90 cursor-pointer border border-emerald-200"
                       >
                         <Phone size={15} strokeWidth={2.4} />
                       </button>
                       <button
                         type="button"
                         onClick={() => {
                           const dmOther = privateChats[activeDmUserId].otherUser;
                           setReportTarget({
                             targetType: 'user',
                             targetId: Number(activeDmUserId),
                             targetName: dmOther?.name || `مستخدم ${activeDmUserId}`,
                           });
                         }}
                         title="إبلاغ"
                         aria-label="إبلاغ"
                         className="w-8 h-8 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-600 flex items-center justify-center transition-all active:scale-90 cursor-pointer border border-amber-200"
                       >
                         <Flag size={14} strokeWidth={2.3} />
                       </button>
                       <button
                         type="button"
                         onClick={() => handleToggleBlockUser(Number(activeDmUserId))}
                         title={(user?.blockedUserIds || []).map(Number).includes(Number(activeDmUserId)) ? 'إلغاء الحظر' : 'حظر'}
                         aria-label="حظر"
                         className={`w-8 h-8 rounded-full flex items-center justify-center transition-all active:scale-90 cursor-pointer border ${
                           (user?.blockedUserIds || []).map(Number).includes(Number(activeDmUserId))
                             ? 'bg-rose-600 text-white border-rose-600'
                             : 'bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200'
                         }`}
                       >
                         <Ban size={14} strokeWidth={2.3} />
                       </button>
                     </>
                   )}
                   <button
                     type="button"
                     onClick={() => setActiveDmUserId(null)}
                     className="w-8 h-8 rounded-full bg-[#F3EFFE] hover:bg-[#EDE9FE] text-[#6B5F86] hover:text-[#1F1635] flex items-center justify-center transition-all active:scale-90 cursor-pointer"
                   >
                     <ChevronLeft size={18} strokeWidth={2.5} className="rtl-flip" />
                   </button>
                 </div>
              </div>

              {/* Chat Messages */}
              <div
                ref={dmMessagesContainerRef}
                className="flex-1 p-3.5 overflow-y-auto flex flex-col gap-2.5 bg-[#F7F6FB] scrollbar-none"
              >
                {privateChats[activeDmUserId].messages.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-6 select-none opacity-80">
                     <span className="text-3xl mb-2">💬</span>
                     <p className="text-xs text-[#6B5F86] font-bold">ابدأ محادثة راقية وسرية الآن في Lion Chat...</p>
                  </div>
                ) : (
                  privateChats[activeDmUserId].messages.map((m) => {
                    const isMe = m.senderId === user.id;
                    if (m.privateLuckyBag) {
                      return (
                        <PrivateLuckyBagMessageCard
                          key={m.id}
                          bag={m.privateLuckyBag}
                          timestamp={m.timestamp}
                          currentUserId={user.id}
                          isMe={isMe}
                          onOpen={(bag) => setOpenedPrivateLuckyBag(bag)}
                        />
                      );
                    }
                    const invite = m.relationshipInvite;
                    if (invite) {
                      const matchedLiveReq = relationshipRequests.find(
                        (r) => String(r.id) === String(invite.requestId)
                      );
                      const effectiveStatus = matchedLiveReq?.status || invite.status || 'pending';
                      const isRecipient = Number(invite.toUser?.userId) === Number(user.id);
                      const effectiveInvite: RelationshipInvitePayload = {
                        ...invite,
                        status: effectiveStatus,
                      };
                      const statusLabel =
                        effectiveStatus === 'accepted'
                          ? 'تم فتح الظرف وقبول الدعوة ✓'
                          : effectiveStatus === 'rejected'
                          ? 'تم رفض الدعوة'
                          : effectiveStatus === 'cancelled'
                          ? 'تم سحب الدعوة'
                          : isRecipient
                          ? 'وصلتك دعوة خاصة — افتح الظرف للعرض والرد'
                          : 'تم إرسال الظرف — بانتظار فتح الظرف والرد';

                      return (
                        <motion.div
                          key={m.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={`w-full max-w-[88%] rounded-2xl p-[1.5px] shadow-sm ${
                            isMe ? 'me-auto' : 'ms-auto'
                          }`}
                          style={{
                            background:
                              'linear-gradient(135deg, #F59E0B 0%, #EC4899 52%, #7C3AED 100%)',
                          }}
                        >
                          <div className="rounded-[15px] bg-gradient-to-br from-[#2B0C3A] via-[#3B1354] to-[#1E1B4B] p-3 text-white space-y-2.5 text-start">
                            <div className="flex items-center gap-2.5">
                              <div className="w-16 h-16 rounded-2xl bg-white/10 border border-[#FDE68A]/40 flex items-center justify-center shrink-0 overflow-hidden">
                                <RelationshipEnvelopeArt
                                  svgaUrl={effectiveInvite.envelopeSvgaUrl || RELATIONSHIP_ENVELOPE_SVGA_URL}
                                  size={60}
                                />
                              </div>
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="text-[11px] font-black text-[#FDE68A] truncate">
                                  ظرف دعوة · {effectiveInvite.ringName}
                                </div>
                                <div className="text-xs font-black text-white truncate">
                                  من <span data-no-translate="true">{effectiveInvite.fromUser?.name || m.senderName}</span>
                                </div>
                                <p className="text-[10.5px] font-bold text-rose-100/90 leading-snug">
                                  {statusLabel}
                                </p>
                              </div>
                            </div>

                            {effectiveInvite.note && (
                              <div data-no-translate="true" className="text-[11px] font-semibold text-white/95 bg-black/25 border border-white/10 rounded-xl px-2.5 py-1.5 leading-relaxed">
                                «{effectiveInvite.note}»
                              </div>
                            )}

                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenedEnvelopeInvite({
                                    chatUserId: activeDmUserId,
                                    messageId: m.id,
                                    invite: effectiveInvite,
                                  })
                                }
                                className={`flex-1 min-h-[44px] px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 active:scale-95 transition-transform cursor-pointer ${
                                  effectiveStatus === 'pending' && isRecipient
                                    ? 'bg-gradient-to-r from-[#F59E0B] via-rose-500 to-[#BE185D] text-white shadow-sm'
                                    : 'bg-white/15 hover:bg-white/22 text-white border border-white/20'
                                }`}
                              >
                                <Mail size={15} />
                                <span>
                                  {effectiveStatus === 'pending' && isRecipient
                                    ? 'فتح الظرف'
                                    : 'عرض الظرف'}
                                </span>
                              </button>
                              <span className="text-[9px] font-bold text-white/70 tabular-nums shrink-0">
                                {new Date(m.timestamp).toLocaleTimeString(appLang, {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                          </div>
                        </motion.div>
                      );
                    }

                    return (
                      <motion.div
                        key={m.id}
                        initial={{ opacity: 0, x: isMe ? -15 : 15 }}
                        animate={{ opacity: 1, x: 0 }}
                        className={`p-2.5 px-3.5 rounded-2xl w-fit max-w-[80%] shadow-xs flex flex-col gap-0.5
                          ${isMe 
                            ? 'bg-gradient-to-tr from-[#7C3AED] to-[#9333EA] text-white me-auto rtl:rounded-tl-none ltr:rounded-tr-none text-start' 
                            : 'bg-white border border-[#E9E4F5] text-[#1F1635] ms-auto rtl:rounded-tr-none ltr:rounded-tl-none text-start'
                          }
                        `}
                      >
                        <span data-no-translate="true" className={`text-[9px] font-black tracking-wider mb-0.5 ${isMe ? 'text-[#DDD6FE]' : 'text-[#7C3AED]'}`}>
                          {m.senderName}
                        </span>
                        {m.roomShare && (
                          <div className={`my-1 p-2 rounded-xl border flex items-center gap-2.5 ${
                            isMe
                              ? 'bg-black/25 border-white/20 text-white'
                              : 'bg-[#F7F6FB] border-[#DDD6FE] text-[#1F1635]'
                          }`}>
                            {m.roomShare.roomImage && (
                              <img
                                src={m.roomShare.roomImage}
                                alt={m.roomShare.roomName}
                                referrerPolicy="no-referrer"
                                className="w-10 h-10 rounded-lg object-cover shrink-0 border border-white/25"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <div data-no-translate="true" className="text-[11px] font-black truncate">{m.roomShare.roomName}</div>
                              <div className={`text-[9.5px] font-bold tabular-nums ${isMe ? 'text-[#DDD6FE]' : 'text-[#6B5F86]'}`}>
                                ID: {m.roomShare.roomId}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const targetRoom =
                                  rooms.find((r) => Number(r.id) === Number(m.roomShare?.roomId)) ||
                                  ({
                                    id: Number(m.roomShare!.roomId),
                                    name: m.roomShare!.roomName,
                                    description: 'غرفة صوتية',
                                    mode: m.roomShare!.roomMode || 'دردشة الأصدقاء',
                                    image: m.roomShare!.roomImage || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400',
                                    ownerId: m.senderId,
                                  } as Room);
                                setActiveDmUserId(null);
                                if (!activeRoom || Number(activeRoom.id) !== Number(targetRoom.id)) {
                                  handleEnterRoom(targetRoom);
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-gradient-to-b from-[#F59E0B] to-[#D97706] text-white text-[10px] font-black shrink-0 shadow-xs active:scale-95 transition-transform cursor-pointer"
                            >
                              دخول
                            </button>
                          </div>
                        )}
                        {(m as PrivateMessageItem).imageUrl && (
                          <button
                            type="button"
                            onClick={() => setDmImagePreview((m as PrivateMessageItem).imageUrl || null)}
                            className="my-1 block rounded-xl overflow-hidden border border-black/10 max-w-[210px] cursor-pointer"
                          >
                            <img
                              src={(m as PrivateMessageItem).imageUrl}
                              alt="صورة"
                              className="w-full max-h-56 object-cover"
                            />
                          </button>
                        )}
                        {(m as PrivateMessageItem).audioUrl && (
                          <div className="my-1 flex flex-col gap-1 min-w-[200px]">
                            <audio
                              controls
                              src={(m as PrivateMessageItem).audioUrl}
                              className="h-8 w-full max-w-[230px]"
                            />
                            {(m as PrivateMessageItem).audioDurationSec ? (
                              <span className={`text-[9.5px] font-bold tabular-nums ${isMe ? 'text-[#DDD6FE]' : 'text-[#6B5F86]'}`}>
                                رسالة صوتية · {(m as PrivateMessageItem).audioDurationSec} ث
                              </span>
                            ) : null}
                          </div>
                        )}
                        {(!((m as PrivateMessageItem).imageUrl && m.text === '📷 صورة') &&
                          !((m as PrivateMessageItem).audioUrl && m.text === '🎙️ رسالة صوتية')) && (
                          <p data-no-translate="true" className={`text-xs leading-relaxed font-semibold break-words whitespace-pre-line ${isMe ? 'text-white' : 'text-[#1F1635]'}`}>
                            {m.text}
                          </p>
                        )}
                        <div className={`flex items-center gap-1 mt-0.5 ${isMe ? 'text-[#DDD6FE]/90' : 'text-[#6B5F86]'}`}>
                          <span className="text-[8px] font-bold">
                            {new Date(m.timestamp).toLocaleTimeString(appLang, { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          {isMe && (
                            (m as PrivateMessageItem).isRead
                              ? <CheckCheck size={11} className="text-[#FDE68A]" />
                              : <Check size={11} className="opacity-70" />
                          )}
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </div>

              {/* Chat Input Footer */}
              <div
                style={{ paddingBottom: 'calc(0.625rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                className="bg-white px-2.5 pt-2.5 sm:!pb-2.5 border-t border-[#E9E4F5] shrink-0 space-y-1.5"
              >
                {isRecordingVoiceNote && (
                  <div className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between text-rose-700 text-xs font-black">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping" />
                      جاري تسجيل رسالة صوتية... ({voiceNoteRecordSec}ث)
                    </span>
                    <button
                      type="button"
                      onClick={toggleRecordVoiceNote}
                      className="px-2.5 py-0.5 rounded-lg bg-rose-600 text-white text-[10.5px] font-black cursor-pointer"
                    >
                      إيقاف وإرسال
                    </button>
                  </div>
                )}
                <input
                  ref={dmImageInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleDmImageSelect}
                />
                <form 
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    const txt = fd.get('dm_text') as string;
                    if (txt && txt.trim()) {
                      handleSendPrivateMessage(activeDmUserId, txt);
                      e.currentTarget.reset();
                    }
                  }}
                  className="flex items-center gap-1.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (Number(activeDmUserId) === 10001) {
                        dispatchAppToast('لا يمكن إرسال ظرف حظ لحساب النظام', 'info');
                        return;
                      }
                      setShowPrivateLuckyBagSendModal(true);
                    }}
                    title="إرسال ظرف حظ"
                    aria-label="إرسال ظرف حظ"
                    className="w-9 h-9 shrink-0 rounded-xl bg-gradient-to-b from-[#FFF3E0] to-[#FFE4C4] hover:from-[#FFE8CC] hover:to-[#FED7AA] border border-[#FDBA74] flex items-center justify-center shadow-2xs active:scale-90 transition-all cursor-pointer"
                  >
                    <LuckyBagArtwork size={24} withCoins={false} />
                  </button>
                  <button
                    type="button"
                    onClick={() => dmImageInputRef.current?.click()}
                    title="إرسال صورة"
                    aria-label="إرسال صورة"
                    className="w-9 h-9 shrink-0 rounded-xl bg-[#F3EFFE] hover:bg-[#EDE9FE] border border-[#DDD6FE] text-[#5B21B6] flex items-center justify-center active:scale-90 transition-all cursor-pointer"
                  >
                    <ImageIcon size={17} />
                  </button>
                  <button
                    type="button"
                    onClick={toggleRecordVoiceNote}
                    title={isRecordingVoiceNote ? 'إيقاف التسجيل' : 'تسجيل رسالة صوتية'}
                    aria-label="رسالة صوتية"
                    className={`w-9 h-9 shrink-0 rounded-xl border flex items-center justify-center active:scale-90 transition-all cursor-pointer ${
                      isRecordingVoiceNote
                        ? 'bg-rose-600 border-rose-600 text-white animate-pulse'
                        : 'bg-[#F3EFFE] hover:bg-[#EDE9FE] border-[#DDD6FE] text-[#5B21B6]'
                    }`}
                  >
                    <Mic size={17} />
                  </button>
                  <input
                    name="dm_text"
                    type="text"
                    placeholder="اكتب رسالتك السرية هنا..."
                    required
                    autoComplete="off"
                    onChange={() => {
                      const targetId = Number(activeDmUserId);
                      const now = Date.now();
                      if (
                        targetId > 0 &&
                        targetId !== 10001 &&
                        wsRef.current?.readyState === WebSocket.OPEN &&
                        now - (lastDmTypingSentAtRef.current[targetId] || 0) > 1800
                      ) {
                        lastDmTypingSentAtRef.current[targetId] = now;
                        wsRef.current.send(
                          JSON.stringify({
                            type: 'dm-typing',
                            fromUserId: user.id,
                            toUserId: targetId,
                            isTyping: true,
                          })
                        );
                      }
                    }}
                    className="flex-1 min-w-0 bg-[#F7F6FB] border border-[#E9E4F5] focus:border-[#7C3AED]/60 rounded-xl px-3 py-2 text-xs text-[#1F1635] outline-none font-bold transition-all placeholder:text-[#8E82AA]"
                  />
                  <button
                    type="submit"
                    className="h-9 bg-gradient-to-tr from-[#7C3AED] to-[#9333EA] text-white font-black px-3.5 rounded-xl text-xs transition-transform active:scale-95 flex items-center justify-center cursor-pointer shadow-xs shrink-0"
                  >
                    <span>إرسال</span>
                  </button>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* DM Fullscreen Image Lightbox */}
      <AnimatePresence>
        {dmImagePreview && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDmImagePreview(null)}
            className="fixed inset-0 z-[220] bg-black/90 flex items-center justify-center p-4"
          >
            <button
              type="button"
              onClick={() => setDmImagePreview(null)}
              className="absolute top-5 left-5 w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
            >
              <X size={20} />
            </button>
            <img
              src={dmImagePreview}
              alt=""
              className="max-w-full max-h-[85vh] rounded-2xl object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Send Private Chat Lucky Envelope Modal */}
      {activeDmUserId !== null && privateChats[activeDmUserId] && (
        <PrivateLuckyBagSendModal
          isOpen={showPrivateLuckyBagSendModal}
          onClose={() => setShowPrivateLuckyBagSendModal(false)}
          recipientName={privateChats[activeDmUserId].otherUser?.name || `مستخدم ${activeDmUserId}`}
          recipientAvatar={privateChats[activeDmUserId].otherUser?.avatar || ''}
          userBalance={getUnifiedBalance(user)}
          onSend={handleSendPrivateLuckyBag}
          onOpenRecharge={() => {
            setShowPrivateLuckyBagSendModal(false);
            setShowWalletPage(true);
          }}
        />
      )}

      {/* Open / Claim / Details Private Chat Lucky Envelope Modal */}
      <PrivateLuckyBagOpenModal
        bag={openedPrivateLuckyBag}
        currentUserId={user.id}
        onClose={() => setOpenedPrivateLuckyBag(null)}
        onClaim={handleClaimPrivateLuckyBag}
      />

      {/* Opened Private Chat Relationship Envelope Modal (فتح الظرف وقبول أو رفض الدعوة) */}
      <AnimatePresence>
        {openedEnvelopeInvite && (() => {
          const inv = openedEnvelopeInvite.invite;
          const liveReq = relationshipRequests.find(
            (r) => String(r.id) === String(inv.requestId)
          );
          const currentStatus = liveReq?.status || inv.status || 'pending';
          const isRecipient = Number(inv.toUser?.userId) === Number(user?.id);
          const isSender = Number(inv.fromUser?.userId) === Number(user?.id);

          return (
            <motion.div
              key="opened-envelope-modal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpenedEnvelopeInvite(null)}
              className="fixed inset-0 z-[140] bg-black/78 flex items-center justify-center p-4 font-sans"
              dir={appDir}
            >
              <motion.div
                initial={{ scale: 0.9, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.9, y: 20 }}
                transition={{ type: 'tween', duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm rounded-3xl p-[2px] shadow-2xl"
                style={{
                  background:
                    'linear-gradient(135deg, #FDE68A 0%, #F43F5E 50%, #7C3AED 100%)',
                }}
              >
                <div className="rounded-[22px] bg-gradient-to-b from-[#2A0936] via-[#3A114D] to-[#1B1236] p-5 text-white relative overflow-hidden space-y-4">
                  {/* Envelope Opening SVGA Backdrop Aura */}
                  <div className="absolute inset-x-0 -top-6 h-44 pointer-events-none opacity-45 flex items-center justify-center">
                    <SvgaPlayerBox
                      svgaUrl={RELATIONSHIP_ENVELOPE_REVEAL_SVGA_URL}
                      loops={0}
                      className="w-56 h-56"
                    />
                  </div>

                  {/* Header */}
                  <div className="relative z-10 flex items-center justify-between">
                    <span className="text-xs font-black text-[#FDE68A]">
                      ظرف دعوة علاقة
                    </span>
                    <button
                      type="button"
                      onClick={() => setOpenedEnvelopeInvite(null)}
                      className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer"
                      aria-label="إغلاق الظرف"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  {/* SVGA Ring & Sender Portrait */}
                  <div className="relative z-10 flex flex-col items-center text-center gap-2 pt-1">
                    <div className="flex items-center justify-center gap-3">
                      <CpGenderFramedAvatar
                        src={inv.fromUser?.avatar}
                        name={inv.fromUser?.name}
                        gender={inv.fromUser?.gender}
                        size={54}
                      />
                      <div className="w-20 h-20 rounded-2xl bg-white/10 border border-[#FDE68A]/45 flex items-center justify-center shadow-lg">
                        <RelationshipRingArt variant={inv.type} size={66} />
                      </div>
                    </div>

                    <div className="space-y-0.5">
                      <h3 className="text-base font-black text-white">
                        {inv.ringName}
                      </h3>
                      <p className="text-xs font-bold text-rose-100/90">
                        {isRecipient
                          ? `يدعوك ${inv.fromUser?.name} لتوثيق العلاقة بـ ${inv.ringName}`
                          : `أرسلت ${inv.ringName} إلى ${inv.toUser?.name}`}
                      </p>
                    </div>

                    {inv.note && (
                      <div className="w-full rounded-2xl bg-black/35 border border-white/15 px-3.5 py-2.5 text-xs font-semibold text-[#FEF3C7] leading-relaxed">
                        «{inv.note}»
                      </div>
                    )}
                  </div>

                  {/* Actions inside Opened Envelope */}
                  <div className="relative z-10 pt-1">
                    {currentStatus === 'pending' && isRecipient ? (
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          disabled={Boolean(dmEnvelopeBusy)}
                          onClick={() => handleRespondDmEnvelopeInvite(inv, 'accept')}
                          className="min-h-[48px] px-4 rounded-2xl bg-gradient-to-r from-[#F59E0B] via-rose-500 to-[#BE185D] text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-lg active:scale-95 transition-transform cursor-pointer"
                        >
                          {dmEnvelopeBusy === 'accept' ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : (
                            <Heart size={15} className="fill-current" />
                          )}
                          <span>قبول الدعوة</span>
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(dmEnvelopeBusy)}
                          onClick={() => handleRespondDmEnvelopeInvite(inv, 'reject')}
                          className="min-h-[48px] px-4 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-black flex items-center justify-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
                        >
                          {dmEnvelopeBusy === 'reject' ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : (
                            <X size={15} />
                          )}
                          <span>رفض الدعوة</span>
                        </button>
                      </div>
                    ) : currentStatus === 'pending' && isSender ? (
                      <div className="space-y-2">
                        <div className="text-center text-xs font-bold text-amber-200">
                          بانتظار فتح الظرف من {inv.toUser?.name}
                        </div>
                        <button
                          type="button"
                          disabled={Boolean(dmEnvelopeBusy)}
                          onClick={() => handleRespondDmEnvelopeInvite(inv, 'cancel')}
                          className="w-full min-h-[44px] rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <span>سحب الدعوة</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <div
                          className={`w-full py-2.5 px-3 rounded-xl text-center text-xs font-black border ${
                            currentStatus === 'accepted'
                              ? 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100'
                              : 'bg-white/10 border-white/20 text-white/85'
                          }`}
                        >
                          {currentStatus === 'accepted'
                            ? 'تم قبول الدعوة وتوثيق العلاقة بنجاح'
                            : currentStatus === 'rejected'
                            ? 'تم رفض الدعوة'
                            : 'تم سحب الدعوة'}
                        </div>
                        <button
                          type="button"
                          onClick={() => setOpenedEnvelopeInvite(null)}
                          className="w-full min-h-[44px] rounded-xl bg-white/18 text-white text-xs font-black cursor-pointer"
                        >
                          إغلاق
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* SVGA Ring Celebration Overlay after accepting DM Envelope */}
      {dmRingCelebration && (
        <div className="fixed inset-0 z-[180] pointer-events-none flex items-center justify-center">
          <SvgaPlayerBox
            key={dmRingCelebration.key}
            svgaUrl={dmRingCelebration.svgaUrl}
            loops={1}
            clearsAfterStop={true}
            onFinished={() => setDmRingCelebration(null)}
            className="w-72 h-72 sm:w-80 sm:h-80"
          />
        </div>
      )}

      {/* Global ID Search Modal */}
      {lazySearchModalMounted && (
        <Suspense fallback={<div className="fixed inset-0 z-[150] bg-[#0D0A18]/80 flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-[#FDE68A]" /></div>}>
          <SearchModal
            isOpen={showGlobalSearch}
            onClose={() => setShowGlobalSearch(false)}
            rooms={rooms}
            registeredUsers={registeredUsers}
            currentUser={user}
            mockSeatUsers={mockSeatUsers}
            families={families}
            onSelectRoom={(targetRoom) => {
              handleEnterRoom(targetRoom);
            }}
            onSelectUser={(targetUser) => {
              setSelectedProfileUser(targetUser);
              setProfileViewType('full');
            }}
            onOpenDm={(targetUserId) => {
              const foundUser = registeredUsers.find(r => r.user.id === targetUserId)?.user ||
                (Object.values(mockSeatUsers) as any[]).find(u => u?.id === targetUserId);
              if (foundUser) {
                setPrivateChats(prev => {
                  if (prev[targetUserId]) return prev;
                  return {
                    ...prev,
                    [targetUserId]: {
                      otherUser: {
                        id: foundUser.id,
                        name: foundUser.name,
                        avatar: foundUser.avatar,
                        level: foundUser.level,
                        country: foundUser.country || 'الوطن العربي 🌍'
                      },
                      messages: [],
                      unreadCount: 0
                    }
                  };
                });
              }
              openPrivateChat(targetUserId, foundUser);
            }}
            onOpenFamily={(fam) => {
              setFocusFamilyForPage(fam);
              setShowFamilyModal(true);
            }}
          />
        </Suspense>
      )}

      {/* Owner Dashboard Overlay */}
      <AnimatePresence>
        {showOwnerPanel && ownerPanelServerVerified && canAccessStaffDashboard(user) && (
          <LazyChunkErrorBoundary onClose={handleCloseOwnerPanel} title="لوحة تحكم المالك">
            <Suspense
              fallback={
                <div className="fixed inset-0 z-[150] bg-[#0D0A18]/85 flex items-center justify-center text-[#FDE68A] text-xs font-black" dir={appDir}>
                  جاري التحميل...
                </div>
              }
            >
              <OwnerDashboard
                onClose={handleCloseOwnerPanel}
                registeredUsers={registeredUsers}
                setRegisteredUsers={handleUpdateRegisteredUsers}
                onSyncLocalUsers={(list) => {
                  registeredUsersRef.current = list;
                  setRegisteredUsers(list);
                  try { localStorage.setItem('registered_users', JSON.stringify(list)); } catch (_) {}
                }}
                rooms={rooms}
                setRooms={handleUpdateRooms}
                lockedRoomIds={lockedRoomIds}
                setLockedRoomIds={handleUpdateLockedRoomIds}
                currentUser={user}
                setCurrentUser={(nextUser) => {
                  userRef.current = nextUser;
                  setUser(nextUser);
                  saveActiveTabSession(true, nextUser);
                  roomAudioSfuRef.current?.setSelfUserId(nextUser?.id);
                }}
                sendBroadcast={triggerGlobalBroadcast}
                broadcastMessage={activeBroadcast?.text || ''}
                banners={banners}
                setBanners={handleUpdateBanners}
                customButtons={customButtons}
                setCustomButtons={handleUpdateCustomButtons}
                customEmojis={customEmojis}
                setCustomEmojis={handleUpdateCustomEmojis}
                customEntrances={customEntrances}
                onCustomEntrancesUpdated={handleUpdateCustomEntrances}
                activeTheme={appTheme}
                onSetTheme={handleUpdateTheme}
                onBackupCloudState={() =>
                  backupAllStateToFirestore({
                    theme: appTheme,
                    banners,
                    customButtons,
                    customEmojis,
                    customEntrances,
                    rooms,
                  })
                }
              />
            </Suspense>
          </LazyChunkErrorBoundary>
        )}
      </AnimatePresence>

      {/* FULL-SCREEN PAGE: FAMILY & PALACE (عائلتي والقصر) */}
      {showFamilyModal && (
        <LazyChunkErrorBoundary
          onClose={() => {
            setShowFamilyModal(false);
            setFocusFamilyForPage(null);
            setOpenFamilyToRanking(false);
            setOpenFamilyToCreate(false);
          }}
          title="عائلتي والقصر"
        >
          <Suspense
            fallback={
              <div className="fixed inset-0 z-[150] bg-[#0D0A18]/85 flex items-center justify-center text-[#FDE68A] text-xs font-black" dir={appDir}>
                جاري التحميل...
              </div>
            }
          >
            <FamilyPalacePage
              isOpen={showFamilyModal}
              onClose={() => {
                setShowFamilyModal(false);
                setFocusFamilyForPage(null);
                setOpenFamilyToRanking(false);
                setOpenFamilyToCreate(false);
              }}
              currentUser={user}
              families={families}
              rooms={rooms}
              registeredUsers={registeredUsers}
              onEnterRoom={(room) => {
                setShowFamilyModal(false);
                setFocusFamilyForPage(null);
                setOpenFamilyToRanking(false);
                setOpenFamilyToCreate(false);
                handleEnterRoom(room);
              }}
              initialFocusFamily={focusFamilyForPage}
              initialOpenRanking={openFamilyToRanking}
              initialCreateMode={openFamilyToCreate}
              onFamiliesUpdated={(nextFamilies) => setFamilies(nextFamilies)}
              onUserUpdated={(updatedUser) => {
                const synced = syncUnifiedBalance(
                  { ...user, ...updatedUser },
                  getUnifiedBalance(updatedUser)
                );
                lastLocalCoinsUpdateRef.current = Date.now();
                userRef.current = synced;
                setUser(synced);
                try { localStorage.setItem('current_user', JSON.stringify(synced)); } catch (_) {}
                setRegisteredUsers(prev => {
                  const next = prev.map(entry =>
                    entry?.user && String(entry.user.id) === String(synced.id)
                      ? { ...entry, updatedAt: Date.now(), user: synced }
                      : entry
                  );
                  registeredUsersRef.current = next;
                  schedulePersistRegisteredUsers(next);
                  return next;
                });
              }}
            />
          </Suspense>
        </LazyChunkErrorBoundary>
      )}

      {isLoggedIn && isEditingProfile && user.hasCompletedProfile && (
        <Suspense fallback={<div className="fixed inset-0 z-[120] bg-white" />}>
          <EditProfileScreen
            profileName={profileName}
            setProfileName={setProfileName}
            profileAvatar={profileAvatar}
            setProfileAvatar={setProfileAvatar}
            profileBio={profileBio}
            setProfileBio={setProfileBio}
            profileAlbum={profileAlbum}
            setProfileAlbum={setProfileAlbum}
            profileGender={profileGender}
            setProfileGender={setProfileGender}
            profileBirthDate={profileBirthDate}
            setProfileBirthDate={setProfileBirthDate}
            profileCountry={profileCountry}
            setProfileCountry={setProfileCountry}
            countries={ARAB_COUNTRIES}
            initialSnapshot={{
              name: user.name && user.name !== 'مستخدم جديد' ? user.name : '',
              avatar: user.avatar || '',
              bio: user.bio || '',
              album: Array.isArray(user.album) ? user.album : [],
              gender: user.gender || 'ذكر',
              birthDate: user.birthDate || '',
              country: user.country || '🇸🇦 المملكة العربية السعودية',
            }}
            authError={authError}
            setAuthError={setAuthError}
            onImageUpload={handleImageUpload}
            onSubmit={handleCompleteProfile}
            canUseAnimatedAvatar={(() => {
              const vl = getEffectiveVipLevel(user);
              return vl >= 6 && vl <= 8;
            })()}
            onCancel={() => setIsEditingProfile(false)}
          />
        </Suspense>
      )}

      {/* Edit Room Settings Full-Screen Organized Page (Room Owner Only) */}
      <AnimatePresence>
        {showEditRoomModal && activeRoom && (
          <motion.div
            key="edit-room-full-page"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'tween', duration: 0.14, ease: 'easeOut' }}
            className="fixed inset-0 z-[125] bg-[#F7F6FB] text-[#1B1333] flex flex-col font-sans select-none overflow-hidden gpu-layer"
            dir={appDir}
          >
            {/* Sticky Unified Header */}
            <header
              style={{ paddingTop: 'calc(0.55rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
              className="px-3 pb-3 bg-white border-b border-[#E5E0F3] flex items-center justify-between gap-2 shrink-0 z-20"
            >
              <button
                type="button"
                onClick={() => setShowEditRoomModal(false)}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#1B1333] hover:bg-[#F5F3FF] active:scale-95 transition-all cursor-pointer shrink-0"
                aria-label="رجوع"
              >
                <ArrowRight size={20} className="stroke-[2.2] rtl-flip" />
              </button>

              <div className="flex flex-col items-center text-center min-w-0">
                <h3 className="text-sm font-black text-[#1B1333] truncate">تعديل بيانات الغرفة</h3>
                <span className="text-[10px] font-bold text-[#5B507A] truncate">
                  تخصيص الاسم، الخلفية، عدد المايكات والأمان
                </span>
              </div>

              <div className="w-10 h-10 shrink-0 flex items-center justify-center">
                <div className="w-8 h-8 rounded-full bg-[#EDE9FE] border border-[#DDD6FE] flex items-center justify-center text-[#7C3AED]">
                  <Settings size={15} />
                </div>
              </div>
            </header>

            <form onSubmit={handleSaveRoomEdits} className="flex-1 min-h-0 flex flex-col overflow-hidden">
              {/* Scrollable Clean Organized Sections */}
              <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-3.5 scrollbar-none">
                {/* 1. Room Cover Avatar + Basic Info Card */}
                <section className="bg-white rounded-3xl p-4 border border-[#E5E0F3] shadow-[0_2px_12px_rgba(27,19,51,0.04)] space-y-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[#1B1333]">الهوية الأساسية للغرفة</span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#EDE9FE] text-[#6D28D9] border border-[#DDD6FE]">
                      ID: {activeRoom.id}
                    </span>
                  </div>

                  {/* Room Logo / Avatar */}
                  <div className="flex items-center gap-3.5 bg-[#F7F6FB] p-3 rounded-2xl border border-[#E5E0F3]">
                    <div className="w-16 h-16 rounded-2xl border-2 border-[#7C3AED] overflow-hidden shrink-0 shadow-sm bg-[#EDE9FE]">
                      <img src={editRoomImage || activeRoom.image} className="w-full h-full object-cover" alt="" referrerPolicy="no-referrer" />
                    </div>
                    <div className="flex-1 flex flex-col gap-1.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => editRoomImageRef.current?.click()}
                        className="min-h-[38px] cursor-pointer bg-white hover:bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] font-black text-[11px] px-3 rounded-xl text-center transition-all flex items-center justify-center gap-1.5 shadow-2xs active:scale-95"
                      >
                        <Upload size={13} />
                        <span>تغيير شعار الغرفة</span>
                      </button>
                      <span className="text-[9.5px] text-[#5B507A] font-bold pr-1">صورة الغلاف الظاهرة في الرئيسية</span>
                      <input 
                        type="file" 
                        ref={editRoomImageRef} 
                        onChange={handleEditRoomImageUpload} 
                        accept="image/*" 
                        className="hidden" 
                      />
                    </div>
                  </div>

                  {/* Room Name */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-black text-[#1B1333]">اسم الغرفة</label>
                    <input 
                      type="text" 
                      value={editRoomName}
                      onChange={(e) => setEditRoomName(e.target.value)}
                      placeholder="أدخل اسم الغرفة..."
                      required
                      maxLength={40}
                      className="bg-[#F7F6FB] border border-[#E5E0F3] focus:border-[#7C3AED] rounded-xl px-3.5 py-2.5 text-xs outline-none transition-all text-[#1B1333] font-bold placeholder:text-[#8E82AA]"
                    />
                  </div>

                  {/* Room Description */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-black text-[#1B1333]">وصف الغرفة</label>
                    <textarea 
                      value={editRoomDesc}
                      onChange={(e) => setEditRoomDesc(e.target.value)}
                      placeholder="اكتب وصفاً جذاباً للروم..."
                      rows={2}
                      maxLength={160}
                      className="bg-[#F7F6FB] border border-[#E5E0F3] focus:border-[#7C3AED] rounded-xl px-3.5 py-2.5 text-xs outline-none transition-all text-[#1B1333] font-bold placeholder:text-[#8E82AA] resize-none leading-relaxed"
                    />
                  </div>
                </section>

                {/* 2. Details & Announcement Card */}
                <section className="bg-white rounded-3xl p-4 border border-[#E5E0F3] shadow-[0_2px_12px_rgba(27,19,51,0.04)] space-y-3.5">
                  <span className="text-xs font-black text-[#1B1333] block">التفاصيل والإعلان</span>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-black text-[#5B507A]">اللغة</label>
                      <input
                        type="text"
                        value={editRoomLanguage}
                        onChange={(e) => setEditRoomLanguage(e.target.value)}
                        placeholder="اللغة العربية"
                        className="bg-[#F7F6FB] border border-[#E5E0F3] focus:border-[#7C3AED] rounded-xl px-3 py-2.5 text-xs outline-none transition-all text-[#1B1333] font-bold placeholder:text-[#8E82AA]"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[11px] font-black text-[#5B507A]">الدولة</label>
                      <input
                        type="text"
                        value={editRoomCountry}
                        onChange={(e) => setEditRoomCountry(e.target.value)}
                        placeholder="مثال: سوريا / السعودية"
                        className="bg-[#F7F6FB] border border-[#E5E0F3] focus:border-[#7C3AED] rounded-xl px-3 py-2.5 text-xs outline-none transition-all text-[#1B1333] font-bold placeholder:text-[#8E82AA]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-black text-[#5B507A]">الهاشتاج</label>
                    <input
                      type="text"
                      value={editRoomTag}
                      onChange={(e) => setEditRoomTag(e.target.value)}
                      placeholder="مثال: #سهرة_طرب"
                      className="bg-[#F7F6FB] border border-[#E5E0F3] focus:border-[#7C3AED] rounded-xl px-3.5 py-2.5 text-xs outline-none transition-all text-[#1B1333] font-bold placeholder:text-[#8E82AA]"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-black text-[#5B507A]">إعلانات وقوانين الغرفة</label>
                    <textarea
                      value={editRoomAnnouncement}
                      onChange={(e) => setEditRoomAnnouncement(e.target.value)}
                      placeholder="اكتب إعلان أو قوانين الغرفة..."
                      rows={2}
                      className="bg-[#F7F6FB] border border-[#E5E0F3] focus:border-[#7C3AED] rounded-xl px-3.5 py-2.5 text-xs outline-none transition-all text-[#1B1333] font-bold placeholder:text-[#8E82AA] resize-none leading-relaxed"
                    />
                  </div>
                </section>

                {/* 3. Room Background / Wallpaper Card */}
                <section className="bg-white rounded-3xl p-4 border border-[#E5E0F3] shadow-[0_2px_12px_rgba(27,19,51,0.04)] space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-[#1B1333]">خلفية الروم</label>
                    {editRoomBackground && (
                      <button
                        type="button"
                        onClick={() => setEditRoomBackground('')}
                        className="text-[10.5px] font-bold text-rose-600 hover:bg-rose-50 px-2 py-0.5 rounded-lg border border-rose-200 transition-colors cursor-pointer"
                      >
                        إزالة الخلفية
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-3 bg-[#F7F6FB] p-3 rounded-2xl border border-[#E5E0F3]">
                    <div className="relative w-16 h-20 rounded-xl overflow-hidden border border-[#DDD6FE] shadow-xs shrink-0 bg-[#EDE9FE] flex items-center justify-center">
                      {editRoomBackground ? (
                        <img src={editRoomBackground} className="w-full h-full object-cover" alt="" referrerPolicy="no-referrer" />
                      ) : (
                        <>
                          <img src={DEFAULT_ROOM_BACKGROUND} className="w-full h-full object-cover" alt="" />
                          <span className="absolute bottom-1 inset-x-1 text-[8px] font-black text-white bg-black/60 rounded px-1 py-0.5 text-center">افتراضية</span>
                        </>
                      )}
                    </div>
                    <div className="flex-1 flex flex-col gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => editRoomBgRef.current?.click()}
                        className="bg-white hover:bg-[#F5F3FF] text-[#6D28D9] font-black py-2.5 px-3 rounded-xl text-xs border border-[#DDD6FE] transition-colors flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer shadow-2xs"
                      >
                        <Upload size={14} />
                        <span>رفع خلفية من جهازك</span>
                      </button>
                      <input 
                        type="file" 
                        ref={editRoomBgRef} 
                        onChange={handleEditRoomBgUpload} 
                        accept="image/*" 
                        className="hidden" 
                      />
                      <span className="text-[9.5px] text-[#5B507A] font-bold leading-snug">
                        تظهر لجميع المتواجدين خلف المقاعد والدردشة مباشرة
                      </span>
                    </div>
                  </div>

                  {/* Wallpaper Presets */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10.5px] text-[#5B507A] font-bold">خلفيات ملكية جاهزة:</span>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                      {[
                        { name: 'ملكي فاخر', url: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?q=80&w=1000&auto=format&fit=crop' },
                        { name: 'قصر مخملي', url: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?q=80&w=1000&auto=format&fit=crop' },
                        { name: 'ليلة نجوم', url: 'https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?q=80&w=1000&auto=format&fit=crop' },
                        { name: 'ذهبي مظلم', url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1000&auto=format&fit=crop' },
                        { name: 'زخرفة ملكية', url: 'https://images.unsplash.com/photo-1614850523296-d8c1af93d400?q=80&w=1000&auto=format&fit=crop' }
                      ].map((preset, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setEditRoomBackground(preset.url)}
                          className={`relative w-14 h-14 rounded-2xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                            editRoomBackground === preset.url 
                              ? 'border-[#7C3AED] ring-2 ring-[#7C3AED]/30 scale-105 shadow-md' 
                              : 'border-[#E5E0F3] hover:border-[#C4B5FD] opacity-85 hover:opacity-100'
                          }`}
                          title={preset.name}
                        >
                          <img src={preset.url} className="w-full h-full object-cover" alt={preset.name} referrerPolicy="no-referrer" />
                        </button>
                      ))}
                    </div>
                  </div>
                </section>

                {/* 4. Mics & Security Card */}
                <section className="bg-white rounded-3xl p-4 border border-[#E5E0F3] shadow-[0_2px_12px_rgba(27,19,51,0.04)] space-y-3.5">
                  <div className="flex flex-col gap-2">
                    <label className="text-xs font-black text-[#1B1333]">عدد مقاعد المايكات الصوتية</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[5, 10, 15].map(num => (
                        <button
                          type="button"
                          key={num}
                          onClick={() => setEditRoomMaxSeats(num)}
                          className={`py-2.5 rounded-xl font-black text-xs border transition-all active:scale-95 flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                            editRoomMaxSeats === num 
                              ? 'bg-[#EDE9FE] text-[#5B21B6] border-[#7C3AED] shadow-2xs' 
                              : 'bg-[#F7F6FB] hover:bg-[#F5F3FF] text-[#5B507A] border-[#E5E0F3]'
                          }`}
                        >
                          <span>{num} مايكات</span>
                          {num === 10 && <span className="text-[8.5px] opacity-80">(الأساسي)</span>}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5 pt-2 border-t border-[#E5E0F3]">
                    <label className="text-xs font-black text-[#1B1333]">رمز سري للغرفة (اختياري) 🔐</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={8}
                      value={editRoomPasscode}
                      onChange={(e) => setEditRoomPasscode(e.target.value)}
                      placeholder="اتركه فارغاً لجعل الغرفة مفتوحة للجميع"
                      className="w-full bg-[#F7F6FB] border border-[#E5E0F3] focus:border-[#7C3AED] rounded-xl px-3.5 py-2.5 text-xs text-[#1B1333] outline-none font-bold placeholder:text-[#8E82AA]"
                    />
                  </div>
                </section>

                {/* 5. Room Moderators Management Card */}
                {(() => {
                  const modIds = Array.isArray(activeRoom.adminIds)
                    ? Array.from(new Set(activeRoom.adminIds.map(Number).filter((n) => n > 0 && n !== Number(activeRoom.ownerId))))
                    : [];
                  const canRemoveMods = isActiveRoomOwner || hasStaffPermission(user, 'canManageRooms');
                  return (
                    <section className="bg-white rounded-3xl p-4 border border-[#E5E0F3] shadow-[0_2px_12px_rgba(27,19,51,0.04)] space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-violet-100 text-violet-600 flex items-center justify-center shrink-0">
                            <Shield size={13} strokeWidth={2.5} />
                          </span>
                          <h3 className="text-xs font-black text-[#1B1333]">مشرفو الغرفة</h3>
                        </div>
                        <span className="text-[10px] font-black text-violet-600 bg-violet-50 border border-violet-200 px-2 py-0.5 rounded-full tabular-nums">
                          {modIds.length} / 30
                        </span>
                      </div>

                      {modIds.length === 0 ? (
                        <p className="text-[11px] font-bold text-[#8E82AA] text-center py-3 bg-[#F7F6FB] rounded-2xl border border-[#E5E0F3]">
                          لا يوجد مشرفون مضافون حالياً. يمكنك تعيين مشرف من ملف أي مستخدم داخل الغرفة.
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-52 overflow-y-auto">
                          {modIds.map((modId) => {
                            const matchedReg = registeredUsers.find((entry) => Number(entry.user?.id) === modId)?.user;
                            const matched =
                              matchedReg ||
                              roomParticipants.find((p) => Number(p.id) === modId) ||
                              Object.values(mockSeatUsers).find((u) => u && Number(u.id) === modId);
                            const modName = matched?.name || `مستخدم ${modId}`;
                            const modAvatar = matched?.avatar || PRESET_AVATARS[0].url;
                            return (
                              <div
                                key={modId}
                                className="flex items-center justify-between gap-2.5 bg-[#F7F6FB] border border-[#E5E0F3] rounded-2xl px-3 py-2"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <img
                                    src={modAvatar}
                                    alt={modName}
                                    referrerPolicy="no-referrer"
                                    className="w-9 h-9 rounded-full object-cover border border-violet-300 shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <p className="text-xs font-black text-[#1B1333] truncate">{modName}</p>
                                    <p className="text-[10px] font-bold text-[#8E82AA] tabular-nums" dir="ltr">
                                      ID: {modId}
                                    </p>
                                  </div>
                                </div>
                                {canRemoveMods && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleRoomModerator(modId)}
                                    className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-[11px] font-black transition-colors active:scale-95 shrink-0 cursor-pointer"
                                  >
                                    إزالة
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })()}
              </div>

              {/* Sticky Bottom Save Bar */}
              <footer
                style={{ paddingBottom: 'calc(0.9rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
                className="px-4 pt-3 bg-white border-t border-[#E5E0F3] shrink-0 flex gap-2.5 z-20"
              >
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] bg-gradient-to-l from-[#D97706] to-[#F59E0B] hover:opacity-95 border border-amber-400/50 text-white font-black rounded-2xl text-xs transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Sparkles size={16} />
                  <span>حفظ والتطبيق الآن</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowEditRoomModal(false)}
                  className="px-5 min-h-[46px] bg-[#F7F6FB] hover:bg-[#EDE9FE] text-[#5B507A] font-black rounded-2xl text-xs border border-[#E5E0F3] transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
              </footer>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dynamic Emoji Reaction Compact Paged Bottom Sheet */}
      <AnimatePresence>
        {showEmojiSheet && (
          <SwipeBottomSheet
            isOpen={showEmojiSheet}
            onClose={() => setShowEmojiSheet(false)}
            dir={appDir}
            showHandle
            headerDragHeight={64}
            overlayClassName="fixed inset-0 z-[62] flex items-end justify-center overflow-hidden"
            backdropClassName="fixed inset-0 bg-black/58"
            sheetStyle={{ paddingBottom: 'calc(1rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
            sheetClassName="relative z-10 w-full max-w-lg rounded-t-[26px] border-t border-[#8B5CF6]/45 bg-[#140F26] px-4 pt-1 text-start"
          >
              {/* Compact Header */}
              <div data-sheet-handle="true" className="flex justify-between items-center mb-2.5 border-b border-white/10 pb-2 touch-none">
                <div className="flex items-center gap-2 min-w-0">
                  <h4 className="text-xs font-black text-white whitespace-nowrap">تفاعلات المايك</h4>
                  {emojiCategoryPages[emojiSheetPage] && (
                    <span className="text-[11px] font-medium text-[#C4B5FD]/80 truncate">
                      · {emojiCategoryPages[emojiSheetPage].label} ({emojiCategoryPages[emojiSheetPage].emojis.length})
                    </span>
                  )}
                </div>
                <button 
                  type="button"
                  onClick={() => setShowEmojiSheet(false)}
                  className="min-h-[36px] px-3 rounded-lg bg-white/10 text-[#DDD6FE] hover:text-white text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  إغلاق
                </button>
              </div>

              {emojiCategoryPages.length === 0 ? (
                <div className="text-center py-8 text-xs font-bold text-[#C4B5FD]/70">
                  <span className="block text-2xl mb-1.5">🎭</span>
                  لا توجد إيموجيات مضافة حالياً.
                </div>
              ) : (
                <>
                  {/* Category Pages Tab Strip */}
                  <div
                    ref={emojiTabStripRef}
                    dir={appDir}
                    className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2.5 mb-2 border-b border-white/10"
                  >
                    {emojiCategoryPages.map((cat, catIdx) => {
                      const isActive = emojiSheetPage === catIdx;
                      return (
                        <button
                          key={`emoji-tab-${cat.id}`}
                          type="button"
                          data-emoji-tab={catIdx}
                          onClick={() => {
                            const container = emojiPagesContainerRef.current;
                            const target = container?.querySelector(`[data-emoji-page="${catIdx}"]`) as HTMLElement | null;
                            if (container && target) {
                              const deltaX = target.getBoundingClientRect().left - container.getBoundingClientRect().left;
                              container.scrollTo({ left: container.scrollLeft + deltaX, behavior: 'smooth' });
                            }
                            setEmojiSheetPage(catIdx);
                          }}
                          className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer ${
                            isActive
                              ? 'bg-gradient-to-r from-[#F59E0B]/25 to-[#7C3AED]/35 border-[#F59E0B]/70 text-white shadow-[0_0_10px_rgba(245,158,11,0.2)]'
                              : 'bg-white/[0.04] border-white/10 text-[#C4B5FD]/85 hover:bg-white/[0.09] hover:text-white'
                          }`}
                        >
                          {cat.icon && (
                            <span className="w-5 h-5 shrink-0 flex items-center justify-center pointer-events-none">
                              <SvgEmojiDisplay svg={cat.icon} alt={cat.label} disableShadow />
                            </span>
                          )}
                          <span className="text-[11px] font-extrabold">{cat.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Swipeable Category Pages Container */}
                  <div
                    ref={emojiPagesContainerRef}
                    dir={appDir}
                    onScroll={(e) => {
                      const container = e.currentTarget;
                      const cRect = container.getBoundingClientRect();
                      const children = container.querySelectorAll<HTMLElement>('[data-emoji-page]');
                      let bestIdx = 0;
                      let bestDist = Infinity;
                      children.forEach((child, idx) => {
                        const dist = Math.abs(child.getBoundingClientRect().left - cRect.left);
                        if (dist < bestDist) {
                          bestDist = dist;
                          bestIdx = idx;
                        }
                      });
                      setEmojiSheetPage(bestIdx);
                    }}
                    onMouseDown={(e) => {
                      const container = emojiPagesContainerRef.current;
                      if (!container) return;
                      emojiMouseDragRef.current = {
                        isDown: true,
                        startX: e.pageX,
                        startScrollLeft: container.scrollLeft,
                        moved: false,
                      };
                    }}
                    onMouseMove={(e) => {
                      const st = emojiMouseDragRef.current;
                      const container = emojiPagesContainerRef.current;
                      if (!st.isDown || !container) return;
                      const dx = e.pageX - st.startX;
                      if (Math.abs(dx) > 6) st.moved = true;
                      if (st.moved) {
                        container.scrollLeft = st.startScrollLeft - dx;
                      }
                    }}
                    onMouseUp={() => {
                      const wasMoved = emojiMouseDragRef.current.moved;
                      emojiMouseDragRef.current.isDown = false;
                      if (wasMoved && emojiPagesContainerRef.current) {
                        const container = emojiPagesContainerRef.current;
                        const cRect = container.getBoundingClientRect();
                        const children = container.querySelectorAll<HTMLElement>('[data-emoji-page]');
                        let bestChild: HTMLElement | null = null;
                        let bestDist = Infinity;
                        children.forEach((child) => {
                          const dist = Math.abs(child.getBoundingClientRect().left - cRect.left);
                          if (dist < bestDist) {
                            bestDist = dist;
                            bestChild = child;
                          }
                        });
                        if (bestChild) {
                          const targetEl = bestChild as HTMLElement;
                          const deltaX = targetEl.getBoundingClientRect().left - cRect.left;
                          container.scrollTo({ left: container.scrollLeft + deltaX, behavior: 'smooth' });
                        }
                      }
                      setTimeout(() => { emojiMouseDragRef.current.moved = false; }, 60);
                    }}
                    onMouseLeave={() => {
                      emojiMouseDragRef.current.isDown = false;
                    }}
                    className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar select-none touch-pan-x"
                  >
                    {emojiCategoryPages.map((categoryPage, pageIdx) => (
                      <div
                        key={`emoji-page-${categoryPage.id}`}
                        data-emoji-page={pageIdx}
                        className="w-full shrink-0 snap-start snap-always grid grid-cols-4 auto-rows-max gap-2 max-h-[228px] overflow-y-auto px-0.5 pb-1"
                      >
                        {categoryPage.emojis.map((emoji) => (
                          <button
                            type="button"
                            key={emoji.id}
                            aria-label={emoji.name}
                            title={emoji.name}
                            onPointerEnter={() => {
                              if (typeof emoji?.svg === 'string' && emoji.svg.toLowerCase().endsWith('.svga')) {
                                preloadSvgaEntity(emoji.svg);
                              }
                            }}
                            onTouchStart={() => {
                              if (typeof emoji?.svg === 'string' && emoji.svg.toLowerCase().endsWith('.svga')) {
                                preloadSvgaEntity(emoji.svg);
                              }
                            }}
                            onClick={() => {
                              if (emojiMouseDragRef.current.moved) return;
                              if (currentSeat !== null && activeRoom) {
                                const now = Date.now();
                                const reactionPayload = {
                                  id: emoji.id,
                                  svg: emoji.svg,
                                  staticSvg: emoji.staticSvg,
                                  timestamp: now,
                                  duration: emoji.duration || 3800,
                                  triggerKey: `rx-${now}-${Math.random().toString(36).slice(2, 6)}`,
                                  senderId: user.id
                                };
                                triggerLocalSeatReaction(currentSeat, reactionPayload);
                                setShowEmojiSheet(false);

                                const liveSock = wsRef.current;
                                if (liveSock && liveSock.readyState === WebSocket.OPEN) {
                                  liveSock.send(JSON.stringify({
                                    type: 'seat-reaction',
                                    roomId: activeRoom.id,
                                    seatNum: currentSeat,
                                    reaction: reactionPayload
                                  }));
                                } else {
                                  fetch(`/api/rooms/${activeRoom.id}/seats/${currentSeat}/reaction`, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ reaction: reactionPayload })
                                  }).catch(err => console.error("Error trigger reaction:", err));
                                }
                              }
                            }}
                            className="h-[66px] rounded-2xl border border-white/10 bg-gradient-to-b from-[#251845]/85 to-[#160E2B]/90 flex flex-col items-center justify-center gap-0.5 hover:bg-[#7C3AED]/25 hover:border-[#F59E0B]/55 hover:shadow-[0_0_12px_rgba(245,158,11,0.18)] active:scale-90 transition-all duration-100 cursor-pointer"
                          >
                            <div className="w-11 h-11 shrink-0 flex items-center justify-center pointer-events-none">
                              <SvgEmojiDisplay svg={emoji.staticSvg || emoji.svg} alt={emoji.name} />
                            </div>
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>

                  {/* Category Page Dots Indicator */}
                  {emojiCategoryPages.length > 1 && (
                    <div className="flex items-center justify-center gap-1.5 mt-2.5">
                      {emojiCategoryPages.map((cat, idx) => (
                        <button
                          key={`dot-${cat.id}`}
                          type="button"
                          aria-label={cat.label}
                          onClick={() => {
                            const container = emojiPagesContainerRef.current;
                            const target = container?.querySelector(`[data-emoji-page="${idx}"]`) as HTMLElement | null;
                            if (container && target) {
                              const deltaX = target.getBoundingClientRect().left - container.getBoundingClientRect().left;
                              container.scrollTo({ left: container.scrollLeft + deltaX, behavior: 'smooth' });
                            }
                            setEmojiSheetPage(idx);
                          }}
                          className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                            emojiSheetPage === idx
                              ? 'w-5 bg-[#F59E0B]'
                              : 'w-1.5 bg-white/25 hover:bg-white/45'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </>
              )}
          </SwipeBottomSheet>
        )}
      </AnimatePresence>
      

      {/* Customer Support Modal */}
      <AnimatePresence>
        {showCustomerSupport && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/75 flex items-center justify-center p-4 font-sans"
            dir={appDir}
            onClick={() => setShowCustomerSupport(false)}
          >
            <motion.div
              initial={{ scale: 0.92, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, y: 15 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl p-5 max-w-sm w-full border border-[#E9E4F5] shadow-2xl flex flex-col gap-4 text-[#1F1635]"
            >
              <div className="flex justify-between items-center border-b border-[#E9E4F5] pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-[#F3EFFE] text-[#7C3AED] flex items-center justify-center shadow-xs">
                    <Headphones size={22} className="stroke-[2.2]" />
                  </div>
                  <div>
                    <h3 className="font-black text-sm text-[#1F1635]">خدمة العملاء والدعم 🎧</h3>
                    <p className="text-[10px] text-[#6B5F86] font-bold">جاهزون لمساعدتك على مدار الساعة</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCustomerSupport(false)}
                  className="p-1.5 rounded-full hover:bg-[#F3EFFE] text-[#6B5F86] hover:text-[#1F1635] transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex flex-col gap-2.5 text-xs">
                <div className="p-3 rounded-2xl bg-[#F7F6FB] border border-[#E9E4F5] flex items-center gap-3">
                  <span className="text-xl">💬</span>
                  <div className="flex-1">
                    <h4 className="font-bold text-[#1F1635]">محادثة مباشرة</h4>
                    <p className="text-[10px] text-[#6B5F86]">تواصل فوري لحل أي استفسار</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCustomerSupport(false);
                      navigateToMainTab('chat');
                    }}
                    className="bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[10px] font-black px-3 py-1.5 rounded-xl active:scale-95 transition-all shadow-xs cursor-pointer"
                  >
                    بدء محادثة
                  </button>
                </div>

                <div className="p-3 rounded-2xl bg-[#F7F6FB] border border-[#E9E4F5] flex items-center gap-3">
                  <span className="text-xl">💎</span>
                  <div className="flex-1">
                    <h4 className="font-bold text-[#1F1635]">شحن الرصيد والعملات</h4>
                    <p className="text-[10px] text-[#6B5F86]">استفسارات الدفع والشحن السريع</p>
                  </div>
                  <span className="text-[10px] font-bold text-[#6D28D9] bg-[#F3EFFE] px-2 py-0.5 rounded-lg border border-[#DDD6FE]">
                    متاح دائماً
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-[#F7F6FB] border border-[#E9E4F5] flex items-center gap-3">
                  <span className="text-xl">👑</span>
                  <div className="flex-1">
                    <h4 className="font-bold text-[#1F1635]">توثيق الحسابات والغرف</h4>
                    <p className="text-[10px] text-[#6B5F86]">شروط شارة التوثيق الذهبية</p>
                  </div>
                  <span className="text-[10px] font-bold text-[#D97706] bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200">
                    شارة VIP
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowCustomerSupport(false)}
                className="w-full py-2.5 bg-[#F7F6FB] hover:bg-[#EDE9FE] text-[#6B5F86] font-black text-xs rounded-xl active:scale-95 transition-all cursor-pointer border border-[#E9E4F5]"
              >
                إغلاق
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Weekly Check-In Popup Modal */}
      {isLoggedIn && (
        <WeeklyCheckInModal
          isOpen={showDailyTasksModal}
          user={user}
          dir={appDir}
          initialStatus={weeklyCheckInStatus}
          onClose={handleCloseDailyTasks}
          onClaimed={handleWeeklyCheckInClaimed}
          onToast={dispatchAppToast}
        />
      )}

      {/* --- ROOM LOADING OVERLAY --- */}
      <AnimatePresence>
        {isRoomLoading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[999] bg-dark-bg/[0.97] flex flex-col items-center justify-center text-center font-sans px-6"
            dir={appDir}
          >
            <div className="flex flex-col items-center gap-5">
              <div className="relative w-12 h-12 animate-spin flex items-center justify-center">
                <div className="w-full h-full rounded-full border-[3px] border-amber-400/20 border-t-amber-400 border-r-amber-400"></div>
              </div>
              <span className="text-sm font-black text-gold tracking-wide">جاري التحميل...</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Royal Broadcast Pop-Up Banner (glides smoothly left-to-right above all menus, then vanishes cleanly) */}
      <AnimatePresence>
        {activeBroadcast && (
          <div
            className="fixed top-2.5 inset-x-0 z-[2500] overflow-hidden pointer-events-none select-none flex justify-start"
            dir="ltr"
          >
            <motion.div
              key={activeBroadcast.id}
              initial={{ x: '-100%' }}
              animate={{ x: 'calc(100vw + 32px)' }}
              exit={{ opacity: 0 }}
              transition={{
                duration: Math.max(
                  9.5,
                  ((typeof window !== 'undefined' ? window.innerWidth : 400) +
                    Math.min(1400, 190 + activeBroadcast.text.length * 7.5)) /
                    90
                ),
                ease: 'linear'
              }}
              onAnimationComplete={() => {
                setActiveBroadcast(prev => (prev?.id === activeBroadcast.id ? null : prev));
              }}
              role="status"
              aria-live="polite"
              dir={appDir}
              className="pointer-events-auto relative inline-flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-[#140F26]/[0.96] border border-[#8B5CF6]/45 shadow-[0_12px_32px_-6px_rgba(0,0,0,0.82)] whitespace-nowrap gpu-layer"
            >
              <div className="absolute top-0 inset-x-3 h-[2px] bg-gradient-to-r from-amber-500/15 via-amber-300/90 to-amber-500/15 rounded-full" />
              <div className="w-7 h-7 rounded-xl bg-amber-400/15 border border-amber-400/35 flex items-center justify-center shrink-0 text-amber-300">
                <Crown size={15} strokeWidth={2.2} />
              </div>
              <span className="text-[11px] font-extrabold text-amber-300 tracking-wide whitespace-nowrap">
                تعميم ملكي
              </span>
              <span className="text-amber-400/45 text-xs" aria-hidden="true">·</span>
              <span data-no-translate="true" className="text-[13px] font-semibold text-[#F8F5EE] whitespace-nowrap select-text">
                {activeBroadcast.text}
              </span>
              <button
                type="button"
                onClick={() => setActiveBroadcast(null)}
                className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-white/70 hover:text-white flex items-center justify-center transition-colors cursor-pointer ms-1 shrink-0"
                title="إخفاء"
                aria-label="إخفاء"
              >
                <X size={13} />
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Global Floating Rocket Announcement Banner (visible across all app screens, tap to jump straight into room) */}
      {isLoggedIn && (
        <GlobalRocketBanner
          banner={activeGlobalRocketBanner}
          serverClockOffsetMs={serverClockOffsetRef.current}
          currentRoomId={activeRoom?.id ?? null}
          onJoinRoom={handleJoinRoomFromRocketBanner}
          onDismiss={handleDismissGlobalRocketBanner}
        />
      )}

      {/* Global Floating Lucky Bag Announcement Banner (visible across all app screens) */}
      {isLoggedIn && (
        <GlobalLuckyBagBanner
          banner={activeGlobalLuckyBagBanner}
          serverClockOffsetMs={serverClockOffsetRef.current}
          currentRoomId={activeRoom?.id ?? null}
          hasRocketBannerAbove={Boolean(activeGlobalRocketBanner)}
          onJoinRoom={handleJoinRoomFromLuckyBagBanner}
          onDismiss={handleDismissGlobalLuckyBagBanner}
        />
      )}

      {/* Mic Requests Queue Modal (Owner / Moderators) */}
      <AnimatePresence>
        {showMicRequestsModal && activeRoom && (
          <SwipeBottomSheet
            isOpen={showMicRequestsModal}
            onClose={() => setShowMicRequestsModal(false)}
            dir={appDir}
            headerDragHeight={72}
            overlayClassName="fixed inset-0 z-[78] flex items-end justify-center font-sans"
            backdropClassName="fixed inset-0 bg-black/72"
            sheetStyle={{ paddingBottom: 'calc(1.75rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
            sheetClassName="relative z-10 w-full max-w-md rounded-t-[32px] border-t border-[#8B5CF6]/45 bg-[#140F26] px-5 pt-5 text-start space-y-3 max-h-[80dvh] flex flex-col"
          >
              <div data-sheet-handle="true" className="w-12 h-1.5 bg-white/25 rounded-full mx-auto shrink-0 touch-none" />
              <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
                <div className="flex items-center gap-2">
                  <Hand size={18} className="text-[#C4B5FD]" />
                  <h3 className="text-sm font-black text-white">طلبات الصعود للمايك ({micRequests.length})</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMicRequestsModal(false)}
                  className="p-1.5 rounded-xl bg-white/10 text-gray-300 hover:text-white cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto space-y-2">
                {micRequests.length === 0 ? (
                  <div className="py-10 text-center text-xs font-bold text-gray-400">
                    لا توجد طلبات مايك في الانتظار حالياً
                  </div>
                ) : (
                  micRequests.map((req) => (
                    <div
                      key={String(req.userId)}
                      className="flex items-center gap-3 p-3 rounded-2xl bg-white/5 border border-white/10"
                    >
                      <img
                        src={req.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'}
                        className="w-10 h-10 rounded-xl object-cover border border-[#8B5CF6]/40 shrink-0"
                        alt={req.name}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-black text-white truncate">{req.name}</div>
                        <div className="text-[10px] text-[#C4B5FD] font-bold">المستوى {req.level || 1}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleMicRequestAction('accept', { id: req.userId, name: req.name, avatar: req.avatar, level: req.level })}
                        className="px-3 py-1.5 rounded-xl bg-gradient-to-l from-[#D97706] to-[#F59E0B] hover:opacity-95 border border-amber-400/50 text-white text-[11px] font-black cursor-pointer shrink-0 shadow-xs"
                      >
                        تصعيد
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMicRequestAction('reject', { id: req.userId, name: req.name })}
                        className="px-2.5 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-400/35 text-red-200 text-[11px] font-black cursor-pointer shrink-0"
                      >
                        رفض
                      </button>
                    </div>
                  ))
                )}
              </div>
          </SwipeBottomSheet>
        )}
      </AnimatePresence>

      {/* Room Passcode Prompt Modal */}
      <AnimatePresence>
        {passcodePromptRoom && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] bg-black/85 flex items-center justify-center p-6 font-sans"
            dir={appDir}
            onClick={() => setPasscodePromptRoom(null)}
          >
            <motion.div
              initial={{ scale: 0.92, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="p-6 rounded-[28px] max-w-xs w-full border border-[#8B5CF6]/40 bg-[#140F26]/[0.98] shadow-2xl space-y-4 text-start"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Lock size={18} className="text-[#FBBF24]" />
                  <h3 className="text-sm font-black text-white">غرفة محمية برمز سري</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPasscodePromptRoom(null)}
                  className="p-1.5 rounded-xl bg-white/10 text-[#DDD6FE] cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
              <p className="text-xs text-[#C4B5FD] font-bold">
                أدخل الرمز السري لدخول غرفة [{passcodePromptRoom.name}]
              </p>
              <input
                type="password"
                inputMode="numeric"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="الرمز السري..."
                className="w-full bg-white/5 border border-[#8B5CF6]/35 focus:border-[#C4B5FD] rounded-2xl px-4 py-2.5 text-sm text-white text-center font-black outline-none"
                autoFocus
              />
              {passcodeError && (
                <p className="text-[11px] font-bold text-red-400 text-center">{passcodeError}</p>
              )}
              <button
                type="button"
                onClick={() => {
                  const target = passcodePromptRoom;
                  if (!target || !passcodeInput.trim()) return;
                  handleEnterRoom(target, passcodeInput.trim());
                }}
                className="w-full gold-gradient-bg text-white font-black py-3 rounded-2xl text-xs shadow-glow cursor-pointer"
              >
                دخول الغرفة 🔓
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <audio
        ref={roomMusicAudioRef}
        preload="auto"
        playsInline
        className="hidden"
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (Number.isFinite(el.currentTime)) {
            setRoomMusicElapsedSec(el.currentTime);
          }
          if (Number.isFinite(el.duration) && el.duration > 0) {
            setRoomMusicDurationSec(el.duration);
          }
        }}
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          if (Number.isFinite(el.duration) && el.duration > 0) {
            setRoomMusicDurationSec(el.duration);
          }
        }}
        onPlaying={() => {
          musicRetryCountRef.current = 0;
          setMusicAutoplayBlocked(false);
        }}
        onError={(e) => {
          const el = e.currentTarget;
          if (!activeRoom || !roomMusicState?.url || !roomMusicState?.isPlaying) return;
          const serverUrl = resolveServerMediaUrl(roomMusicState.url);
          // If a local Blob URL was revoked or failed, fall back directly to server stream URL
          if (el.src.startsWith('blob:') && serverUrl) {
            if (roomMusicState.trackId) {
              localRelayBlobUrlMapRef.current.delete(roomMusicState.trackId);
            }
            loadedRoomMusicUrlRef.current = serverUrl;
            el.src = serverUrl;
            el.load();
            el.play().then(() => setMusicAutoplayBlocked(false)).catch(() => {});
            return;
          }
          if (musicRetryCountRef.current < 3) {
            musicRetryCountRef.current += 1;
            const delayMs = 900 * musicRetryCountRef.current;
            if (musicRetryTimerRef.current) clearTimeout(musicRetryTimerRef.current);
            musicRetryTimerRef.current = setTimeout(() => {
              const audio = roomMusicAudioRef.current;
              if (!audio || !roomMusicState?.url || !roomMusicState?.isPlaying) return;
              const retryUrl = resolveServerMediaUrl(roomMusicState.url);
              if (!retryUrl) return;
              loadedRoomMusicUrlRef.current = retryUrl;
              audio.src = retryUrl;
              audio.load();
              audio.play().then(() => setMusicAutoplayBlocked(false)).catch(() => {});
            }, delayMs);
          }
        }}
        onStalled={() => {
          if (!activeRoom || !roomMusicState?.isPlaying) return;
          if (musicRetryTimerRef.current) clearTimeout(musicRetryTimerRef.current);
          musicRetryTimerRef.current = setTimeout(() => {
            const audio = roomMusicAudioRef.current;
            if (!audio || !roomMusicState?.isPlaying) return;
            if (audio.paused) {
              audio.play().then(() => setMusicAutoplayBlocked(false)).catch(() => {});
            }
          }, 1500);
        }}
        onEnded={() => {
          if (
            activeRoom &&
            roomMusicPlaylist.length > 1 &&
            (isSeatedInActiveRoom || canManageActiveRoom) &&
            (!roomMusicState?.addedById || String(roomMusicState.addedById) === String(user.id))
          ) {
            void handleControlRoomMusic('next');
          }
        }}
      />

      {activeRoom && !isRoomMinimized && musicAutoplayBlocked && roomMusicState?.isPlaying && !isMuted && !localMusicMuted && (
        <button
          type="button"
          onClick={() => {
            roomMusicAudioRef.current?.play().then(() => setMusicAutoplayBlocked(false)).catch(() => {});
          }}
          className="fixed top-20 end-3 z-[80] px-3 py-1.5 rounded-full bg-[#7C3AED]/95 text-white text-[11px] font-bold shadow-lg border border-[#C4B5FD]/40 cursor-pointer"
          dir={appDir}
        >
          🎵 اضغط لسماع موسيقى الغرفة
        </button>
      )}

      {/* Notifications Center Modal */}
      {showNotificationsModal && (
        <Suspense fallback={<div className="fixed inset-0 z-[150] bg-[#0D0A18]/75 flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-[#FDE68A]" /></div>}>
          <NotificationsModal
            isOpen={showNotificationsModal}
            onClose={() => setShowNotificationsModal(false)}
            notifications={notifications}
            onMarkAllRead={handleMarkAllNotificationsRead}
            onSelectNotification={handleSelectNotification}
            browserNotifyEnabled={browserNotifyEnabled}
            onToggleBrowserNotify={handleToggleBrowserNotify}
          />
        </Suspense>
      )}

      {/* Safety Report Modal (Users, Rooms, Messages) */}
      {reportTarget && (
        <Suspense fallback={<div className="fixed inset-0 z-[150] bg-[#0D0A18]/75 flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-[#FDE68A]" /></div>}>
          <ReportModal
            isOpen={Boolean(reportTarget)}
            onClose={() => setReportTarget(null)}
            reporterId={user.id}
            reporterName={user.name}
            targetType={reportTarget.targetType}
            targetId={reportTarget.targetId}
            targetName={reportTarget.targetName}
            onSubmitted={(msg) => dispatchAppToast(msg, 'info')}
          />
        </Suspense>
      )}

      {/* Referral Invite & Rewards Modal */}
      {showReferralModal && (
        <Suspense fallback={<div className="fixed inset-0 z-[150] bg-[#0D0A18]/75 flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-[#FDE68A]" /></div>}>
          <ReferralModal
            isOpen={showReferralModal}
            onClose={() => setShowReferralModal(false)}
            user={user}
            onUserUpdated={(nextU) => handleUpdateUser(nextU)}
            onToast={dispatchAppToast}
          />
        </Suspense>
      )}

      {/* Room Multiplayer Group Games Modal (Quiz / Wheel) */}
      {activeRoom && showGroupGamesModal && (
        <Suspense fallback={null}>
          <RoomGroupGamesModal
            isOpen={showGroupGamesModal}
            onClose={() => setShowGroupGamesModal(false)}
            roomId={activeRoom.id}
            currentUser={user}
            game={activeGroupGame}
            onGameUpdated={(nextGame) => setActiveGroupGame(nextGame)}
            onToast={dispatchAppToast}
          />
        </Suspense>
      )}

      {/* Half-Page Ludo Game Modal (only shown to players who open it) */}
      <Suspense fallback={null}>
        <AnimatePresence>
          {activeRoom && activeGroupGame?.kind === 'ludo' && isLudoModalOpen && (
            <RoomLudoArena
              key="room-ludo-arena-modal"
              game={activeGroupGame}
              currentUser={user}
              userBalance={typeof user.gifts === 'number' ? user.gifts : (user.coins || 0)}
              canManageRoom={canManageActiveRoom}
              showLoadingSplash={ludoLoadingSplash}
              busy={ludoActionBusy}
              onMinimize={() => setIsLudoModalOpen(false)}
              onDismiss={() => setIsLudoModalOpen(false)}
              onOpenRecharge={() => setShowWalletPage(true)}
              onEditLobbyConfig={() => {
                setIsEditingLudoLobby(true);
                setShowLudoSetupModal(true);
              }}
              onAction={async (action, extra) => {
                if (!activeRoom || ludoActionBusy) return;
                const { reopenSetup, ...serverExtra } = extra || {};
                setLudoActionBusy(true);
                try {
                  const res = await fetch(`/api/rooms/${activeRoom.id}/group-game`, {
                    method: 'POST',
                    credentials: 'include',
                    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                    body: JSON.stringify({
                      action,
                      userId: user.id,
                      userName: user.name,
                      userAvatar: user.avatar,
                      ...serverExtra,
                    }),
                  });
                  const data = await res.json();
                  if (!res.ok) {
                    dispatchAppToast(data?.error || 'تعذر تنفيذ الإجراء', 'error');
                    return;
                  }
                  if ('game' in data) {
                    const nextG = data.game || null;
                    setActiveGroupGame((prev) => {
                      if (!nextG) return null;
                      if (prev && prev.id === nextG.id && prev.status === nextG.status) {
                        const prevSeq = prev.lastEvent?.seq || 0;
                        const nextSeq = nextG.lastEvent?.seq || 0;
                        if (nextSeq < prevSeq) return prev;
                        if (nextSeq === prevSeq && (nextG.updatedAt || 0) < (prev.updatedAt || 0)) return prev;
                      }
                      return nextG;
                    });
                    if (!nextG) {
                      setIsLudoModalOpen(false);
                      if (reopenSetup) {
                        setIsEditingLudoLobby(false);
                        setShowLudoSetupModal(true);
                      }
                    }
                  }
                } catch {
                  dispatchAppToast('تعذر الاتصال بالخادم', 'error');
                } finally {
                  setLudoActionBusy(false);
                }
              }}
            />
          )}
        </AnimatePresence>
      </Suspense>

      {/* Ludo Setup Modal (Create or Edit Lobby Config) */}
      {activeRoom && showLudoSetupModal && (
        <Suspense fallback={null}>
          <LudoSetupModal
            isOpen={showLudoSetupModal}
            onClose={() => {
              setShowLudoSetupModal(false);
              setIsEditingLudoLobby(false);
            }}
            userBalance={typeof user.gifts === 'number' ? user.gifts : (user.coins || 0)}
            initialConfig={isEditingLudoLobby ? activeGroupGame?.ludoConfig : undefined}
            isEditingLobby={isEditingLudoLobby}
            busy={ludoActionBusy}
            onConfirm={async (ludoConfig: LudoGameConfig) => {
              if (!activeRoom || ludoActionBusy) return;
              setLudoActionBusy(true);
              try {
                const actionName = isEditingLudoLobby ? 'update_config' : 'create';
                const res = await fetch(`/api/rooms/${activeRoom.id}/group-game`, {
                  method: 'POST',
                  credentials: 'include',
                  headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
                  body: JSON.stringify({
                    action: actionName,
                    kind: 'ludo',
                    userId: user.id,
                    userName: user.name,
                    userAvatar: user.avatar,
                    ludoConfig,
                  }),
                });
                const data = await res.json();
                if (!res.ok) {
                  dispatchAppToast(data?.error || 'تعذر بدء لعبة اللودو', 'error');
                  return;
                }
                setShowLudoSetupModal(false);
                setIsEditingLudoLobby(false);
                if (!isEditingLudoLobby) {
                  setLudoLoadingSplash(true);
                  setTimeout(() => setLudoLoadingSplash(false), 680);
                }
                if ('game' in data) {
                  setActiveGroupGame(data.game || null);
                }
                setIsLudoModalOpen(true);
              } catch {
                dispatchAppToast('تعذر الاتصال بالخادم', 'error');
              } finally {
                setLudoActionBusy(false);
              }
            }}
          />
        </Suspense>
      )}

      {/* Active 1-on-1 Private Voice Call Floating Overlay */}
      {lazyPrivateCallMounted && (
        <Suspense fallback={null}>
          <PrivateVoiceCallOverlay
            call={activePrivateCall}
            onAccept={acceptPrivateVoiceCall}
            onRejectOrEnd={endOrRejectPrivateVoiceCall}
            onToggleMute={togglePrivateVoiceCallMute}
          />
        </Suspense>
      )}

      <AppToastContainer />

      {/* Exit App Confirmation Modal */}
      <AnimatePresence>
        {showExitAppToast && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => {
              disarmExitPrompt();
              ensureHistoryGuard();
            }}
            className="fixed inset-0 z-[3000] bg-black/60 flex items-center justify-center p-5"
            dir={appDir}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 6 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[300px] rounded-2xl bg-[#1A1330] border border-[#8B5CF6]/35 shadow-2xl p-5 text-center"
            >
              <h3 className="text-base font-black text-white mb-1.5">
                تأكيد الخروج
              </h3>
              <p className="text-xs font-semibold text-white/75 leading-relaxed mb-5">
                هل أنت متأكد من الخروج من التطبيق؟
              </p>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    disarmExitPrompt();
                    ensureHistoryGuard();
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 active:scale-[0.98] text-white text-xs font-bold border border-white/10 transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={() => {
                    disarmExitPrompt();
                    const bridge = (window as any).LionNativeRoom;
                    if (bridge && typeof bridge.exitApp === 'function') {
                      bridge.exitApp();
                      return;
                    }
                    try {
                      window.history.go(-2);
                    } catch {}
                    try {
                      window.close();
                    } catch {}
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-[0.98] text-white text-xs font-black shadow-md transition-colors cursor-pointer"
                >
                  خروج
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full Screen Welcome Poster Overlay (3s warmup countdown) */}
      <AnimatePresence>
        {showWelcomePoster && (
          <WelcomeSplashOverlay onComplete={() => setShowWelcomePoster(false)} />
        )}
      </AnimatePresence>

      {/* Decorative Ambient Orbs for background (zero Gaussian blur cost) */}
      <div className="fixed top-0 left-0 w-full h-full pointer-events-none z-[-1] overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[55%] h-[55%] rounded-full" style={{ background: 'radial-gradient(circle, rgba(124,58,237,0.22) 0%, transparent 70%)' }}></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[55%] h-[55%] rounded-full" style={{ background: 'radial-gradient(circle, rgba(76,29,149,0.28) 0%, transparent 70%)' }}></div>
        <div className="absolute top-[20%] right-[-5%] w-[45%] h-[45%] rounded-full" style={{ background: 'radial-gradient(circle, rgba(245,158,11,0.08) 0%, transparent 70%)' }}></div>
      </div>
      </div>
      </div>
    </div>
  );
}
