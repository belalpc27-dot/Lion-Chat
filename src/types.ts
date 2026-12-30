/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type StaffRole = 'user' | 'admin' | 'super_admin' | 'owner';

export interface AdminPermissions {
  canBanUsers?: boolean;
  canBanDevices?: boolean;
  canManageRooms?: boolean;
  canKickMuteRoom?: boolean;
  canEditUsers?: boolean;
  canRechargeCoins?: boolean;
  canBroadcast?: boolean;
  canManageAdmins?: boolean;
  canManageMedia?: boolean;
}

export interface RechargeAgencyLogEntry {
  id: string;
  type: 'owner_topup' | 'owner_deduct' | 'owner_set' | 'agent_transfer';
  amount: number;
  balanceAfter: number;
  actorId: number;
  actorName?: string;
  targetUserId?: number;
  targetUserName?: string;
  note?: string;
  timestamp: number;
}

export interface User {
  id: number;
  name: string;
  avatar: string;
  level: number;
  gifts: number;
  followers: number;
  followingIds?: number[];
  followerIds?: number[];
  familyId?: number;
  email?: string;
  emailVerified?: boolean;
  birthDate?: string;
  age?: number;
  country?: string;
  gender?: 'ذكر' | 'أنثى';
  bio?: string;
  album?: string[];
  hasCompletedProfile?: boolean;
  deviceId?: string;
  isBanned?: boolean;
  isDeviceBanned?: boolean;
  coins?: number;
  diamonds?: number;
  wealthXp?: number;
  wealthLevel?: number;
  wealthPeriods?: PeriodPoints;
  charismaXp?: number;
  charismaLevel?: number;
  charismaPeriods?: PeriodPoints;
  fishingCoins?: number;
  fruitCoins?: number;
  role?: StaffRole | string;
  adminPermissions?: AdminPermissions;
  staffGrantedBy?: number;
  staffGrantedAt?: number;
  staffBadgeId?: string | null;
  ownedStaffBadgeIds?: string[];
  ownedStaffFrameIds?: string[];
  isRechargeAgent?: boolean;
  rechargeAgencyBalance?: number;
  rechargeAgencyGrantedAt?: number;
  rechargeAgencyGrantedBy?: number;
  rechargeAgencyNote?: string;
  rechargeAgencyLogs?: RechargeAgencyLogEntry[];
  reaction?: any;
  ownedFrameIds?: string[];
  equippedFrameId?: string | null;
  ownedEntranceIds?: string[];
  equippedEntranceId?: string | null;
  ownedBubbleIds?: string[];
  equippedBubbleId?: string | null;
  ownedBackgroundIds?: string[];
  equippedBackgroundId?: string | null;
  vipLevel?: number;
  vipExpiresAt?: number | null;
  ownedVipLevels?: number[];
  activityStreakDays?: number;
  bestActivityStreakDays?: number;
  totalActiveDays?: number;
  lastActiveDateKey?: string;
  activeDateKeys?: string[];
  weeklyCheckInStreak?: number;
  weeklyCheckInLastDateKey?: string;
  weeklyCheckInTotalDays?: number;
  giftsSentCount?: number;
  totalRechargedCoins?: number;
  voiceMinutesTotal?: number;
  unlockedMedalIds?: string[];
  medalUnlockedAt?: Record<string, number>;
  receivedGifts?: Record<string, number>;
  visitorsCount?: number;
  visitorIds?: number[];
  blockedUserIds?: number[];
  referralCode?: string;
  referredByUserId?: number;
  referralCount?: number;
  isInvisibleMode?: boolean;
  updatedAt?: number;
}

export interface Room {
  id: number;
  name: string;
  description: string;
  mode: 'دردشة الأصدقاء' | 'حفلة' | 'ألعاب' | string;
  image: string;
  ownerId: number;
  isLocked?: boolean;
  lockReason?: string;
  background?: string;
  maxSeats?: number;
  updatedAt?: number;
  country?: string;
  levelBadge?: number;
  listenersCount?: number;
  pkScore?: number;
  tag?: string;
  language?: string;
  announcement?: string;
  adminIds?: number[];
  memberIds?: number[];
  bannedUserIds?: number[];
  chatMutedUserIds?: number[];
  passcode?: string;
  hasPasscode?: boolean;
  freeMicMode?: boolean;
  isPk?: boolean;
}

export interface RoomMicRequest {
  userId: number | string;
  name: string;
  avatar: string;
  level: number;
  requestedAt: number;
}

export interface RoomPkBattle {
  active: boolean;
  redScore: number;
  blueScore: number;
  endsAt: number;
  startedBy: string;
  durationSec: number;
}

export interface RoomMusicTrack {
  trackId: string;
  title: string;
  url: string;
  addedById: number | string;
  addedByName: string;
  addedAt: number;
  isLocalProxy?: boolean;
  isRelay?: boolean;
  mimeType?: string;
  nativeUri?: string;
  size?: number;
  durationSec?: number;
  folder?: string;
}

export interface RoomMusicState {
  trackId: string;
  title: string;
  url: string;
  isPlaying: boolean;
  startedAt: number;
  pausedAtSec: number;
  durationSec?: number;
  volume?: number;
  addedById: number | string;
  addedByName: string;
  updatedAt: number;
  isLocalProxy?: boolean;
  isRelay?: boolean;
  nativeUri?: string;
  size?: number;
}

export interface RoomSupporterEntry {
  userId: number | string;
  name: string;
  avatar: string;
  level: number;
  vipLevel?: number;
  country?: string;
  equippedFrameId?: string;
  totalCoins: number;
  lastGiftAt: number;
}

export interface RoomWeeklyClaimRecord {
  weekKey: string;
  claimedAt: number;
  lastClaimedAt?: number;
  weeklySupportCoins: number;
  rewardCoins: number;
  claimedCoins?: number;
  history?: Array<{
    claimedAt: number;
    amount: number;
    recipientId: number | string;
    recipientName: string;
  }>;
}

export interface RoomSupportBuckets {
  daily: Record<string, Record<string, RoomSupporterEntry>>;
  weekly: Record<string, Record<string, RoomSupporterEntry>>;
  monthly: Record<string, Record<string, RoomSupporterEntry>>;
}

export interface FamilyMemberRecord {
  userId: number;
  name: string;
  avatar: string;
  level: number;
  role: 'owner' | 'deputy' | 'member';
  supportCoins: number;
  joinedAt: number;
}

export interface FamilyJoinRequest {
  userId: number;
  name: string;
  avatar: string;
  level: number;
  requestedAt: number;
}

export interface FamilySupportLogEntry {
  id: string;
  userId: number;
  userName: string;
  userAvatar: string;
  amount: number;
  source: 'direct' | 'room_gift';
  giftLabel?: string;
  ts: number;
}

export interface FamilyMomentComment {
  id: string;
  userId: number;
  userName: string;
  userAvatar: string;
  text: string;
  ts: number;
}

export interface FamilyMomentPost {
  id: string;
  authorId: number;
  authorName: string;
  authorAvatar: string;
  text: string;
  ts: number;
  likes: number[];
  comments: FamilyMomentComment[];
}

export interface PeriodPoints {
  dayKey?: string;
  dayPoints?: number;
  weekKey?: string;
  weekPoints?: number;
  monthKey?: string;
  monthPoints?: number;
}

export interface Family {
  id: number;
  name: string;
  badge: string;
  motto?: string;
  announcement?: string;
  image: string;
  ownerId: number;
  ownerName?: string;
  ownerAvatar?: string;
  joinMode?: 'open' | 'approval';
  supportCoins: number;
  weeklySupportCoins: number;
  periodPoints?: PeriodPoints;
  treasuryBonusCoins: number;
  claimedTreasuryCoins: number;
  members: FamilyMemberRecord[];
  joinRequests?: FamilyJoinRequest[];
  supportLogs?: FamilySupportLogEntry[];
  moments?: FamilyMomentPost[];
  claimedMilestonesByUser?: Record<string, string[]>;
  claimedMissionsByUser?: Record<string, string[]>;
  supportersByUserId?: Record<string, number>;
  createdAt: number;
  updatedAt: number;
}

export interface Message {
  id: string;
  senderId?: number;
  senderName: string;
  senderAvatar?: string;
  senderBubbleId?: string | null;
  senderVipLevel?: number;
  senderWealthLevel?: number;
  senderCharismaLevel?: number;
  senderMedalIds?: string[];
  senderFamily?: {
    id: number;
    name: string;
    badge: string;
    image: string;
  } | null;
  text: string;
  imageUrl?: string;
  imageExpired?: boolean;
  timestamp: number;
}

export interface Banner {
  id: string;
  image: string;
  title?: string;
  link?: string;
}

export interface RoomLuckyBagClaim {
  userId: number | string;
  userName: string;
  userAvatar: string;
  amount: number;
  claimedAt: number;
}

export interface RoomLuckyBag {
  id: string;
  roomId: string;
  senderId: number | string;
  senderName: string;
  senderAvatar: string;
  totalCoins: number;
  remainingCoins: number;
  totalSlots: number;
  createdAt: number;
  unlockAt: number;
  expiresAt: number;
  claims: RoomLuckyBagClaim[];
  luckiestUserId?: number | string | null;
  refundedCoins?: number;
  status: 'countdown' | 'open' | 'finished' | 'expired';
}

export interface GlobalLuckyBagBannerEvent {
  id: string;
  bagId: string;
  roomId: string;
  roomName: string;
  roomCover?: string;
  senderId: number | string;
  senderName: string;
  senderAvatar: string;
  totalCoins: number;
  totalSlots: number;
  activeCount: number;
  createdAt: number;
  unlockAt: number;
  expiresAt: number;
  serverNow?: number;
}

export type RelationshipType = 'cp' | 'bestie' | 'sisterhood';

export interface RelationshipUserSnapshot {
  userId: number;
  name: string;
  avatar: string;
  level: number;
  vipLevel?: number;
  equippedFrameId?: string | null;
  gender?: 'ذكر' | 'أنثى';
}

export interface UserRelationship {
  id: string;
  type: RelationshipType;
  userA: RelationshipUserSnapshot;
  userB: RelationshipUserSnapshot;
  affinityPoints: number;
  periodPoints?: PeriodPoints;
  lastGreetByUserId?: Record<string, string>;
  createdAt: number;
  updatedAt: number;
}

export interface RelationshipRequest {
  id: string;
  type: RelationshipType;
  fromUser: RelationshipUserSnapshot;
  toUser: RelationshipUserSnapshot;
  note?: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  createdAt: number;
  updatedAt: number;
}

export interface RelationshipInvitePayload {
  requestId: string;
  type: RelationshipType;
  ringName: string;
  ringSvgaUrl: string;
  envelopeSvgaUrl: string;
  fromUser: RelationshipUserSnapshot;
  toUser: RelationshipUserSnapshot;
  note?: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
}

export interface PrivateLuckyBagPayload {
  bagId: string;
  senderId: number;
  senderName: string;
  senderAvatar: string;
  recipientId: number;
  recipientName: string;
  recipientAvatar: string;
  grossCoins: number;
  appFeeCoins: number;
  netCoins: number;
  note?: string;
  status: 'pending' | 'claimed';
  createdAt: number;
  claimedAt?: number;
}

export interface PrivateMessageItem {
  id: string;
  senderId: number;
  senderName: string;
  text: string;
  timestamp: number;
  imageUrl?: string;
  audioUrl?: string;
  audioDurationSec?: number;
  isRead?: boolean;
  roomShare?: {
    roomId: number;
    roomName: string;
    roomImage?: string;
    roomMode?: string;
  };
  relationshipInvite?: RelationshipInvitePayload;
  privateLuckyBag?: PrivateLuckyBagPayload;
}

export interface AppReport {
  id: string;
  reporterId: number;
  reporterName: string;
  targetType: 'user' | 'room' | 'message';
  targetId: number | string;
  targetName: string;
  reason: string;
  details?: string;
  status: 'pending' | 'resolved' | 'dismissed';
  createdAt: number;
  resolvedAt?: number;
  resolvedBy?: number;
  resolutionNote?: string;
}

export interface MomentComment {
  id: string;
  userId: number;
  userName: string;
  userAvatar: string;
  text: string;
  ts: number;
}

export interface MomentPost {
  id: string;
  authorId: number;
  authorName: string;
  authorAvatar: string;
  authorVipLevel?: number;
  authorLevel?: number;
  authorCountry?: string;
  text: string;
  imageUrl?: string;
  roomId?: number;
  roomName?: string;
  likes: number[];
  comments: MomentComment[];
  createdAt: number;
}

export interface AppNotification {
  id: string;
  userId: number;
  kind: 'follow' | 'visit' | 'gift' | 'moment' | 'referral' | 'system' | 'report';
  title: string;
  body: string;
  actorId?: number;
  actorName?: string;
  actorAvatar?: string;
  roomId?: number;
  isRead: boolean;
  createdAt: number;
}

export type RoomGroupGameKind = 'ludo' | 'quiz' | 'wheel';

export type LudoSeatColor = 'yellow' | 'blue' | 'red' | 'green';
export type LudoGameMode = 'quick' | 'classic';

export interface LudoGameConfig {
  mode: LudoGameMode;
  pieceCount: 2 | 4;
  magicEnabled: boolean;
  betCoins: number;
  autoMatchPlayers: boolean;
}

export interface RoomGroupGamePlayer {
  userId: number;
  name: string;
  avatar: string;
  score: number;
  position: number; // 0..20 legacy or completed piece progress
  color: string;
  seatColor?: LudoSeatColor;
  pieces?: number[]; // -1 = base, 0..50 = outer track steps, 51..55 = home stretch, 56 = goal
  isBot?: boolean;
  autoPlay?: boolean;
  lastRoll?: number | null;
  magicCharges?: number;
  finishedCount?: number;
}

export interface LudoCapturedTokenInfo {
  userId: number;
  seatColor: LudoSeatColor;
  pieceIndex: number;
  fromStep: number;
}

export interface LudoLastEvent {
  seq: number;
  type: 'roll' | 'move' | 'auto_move' | 'no_move' | 'three_sixes';
  playerId: number;
  seatColor: LudoSeatColor;
  dice: number;
  pieceIndex?: number;
  fromStep?: number;
  toStep?: number;
  captured?: LudoCapturedTokenInfo[];
  reachedHome?: boolean;
  ts: number;
}

export interface RoomGroupGameState {
  id: string;
  roomId: number;
  kind: RoomGroupGameKind;
  status: 'lobby' | 'playing' | 'finished';
  hostId: number;
  hostName: string;
  players: RoomGroupGamePlayer[];
  turnIndex: number;
  lastDice: number | null;
  winnerId: number | null;
  winnerName: string | null;
  forfeitedByName?: string | null;
  forfeitedById?: number | null;
  forfeitedByAvatar?: string | null;
  ludoConfig?: LudoGameConfig;
  potCoins?: number;
  countdownEndsAt?: number | null;
  turnPhase?: 'roll' | 'move';
  movablePieces?: number[];
  consecutiveSixes?: number;
  lastActionText?: string;
  turnStartedAt?: number;
  serverNow?: number;
  lastEvent?: LudoLastEvent | null;
  recentEvents?: LudoLastEvent[];
  quizQuestion?: {
    questionId: string;
    prompt: string;
    options: string[];
    correctIndex?: number;
    round: number;
    totalRounds: number;
    answeredBy: Record<string, number>;
    revealed: boolean;
  } | null;
  wheelResult?: {
    targetName: string;
    challenge: string;
    spinAngle: number;
    spunAt: number;
  } | null;
  updatedAt: number;
}

