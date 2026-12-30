import React from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { Message, User } from '../types.ts';
import { StaffRoleBadge } from './StaffRoleBadge.tsx';
import { VipBadgeChip } from './VipBadgeChip.tsx';
import { LevelBadgeChip } from './LevelBadgeChip.tsx';
import { HonorMedalEmblem } from './HonorMedalEmblem.tsx';
import { ChatBubbleArtwork } from './ChatBubbleArtwork.tsx';
import { resolveFamilyImageSrc } from '../utils/familyImages.ts';

export interface ResolvedChatBadge {
  id: string;
  title: string;
  tierLevel: number;
}

export interface ResolvedChatFamily {
  id: number;
  name: string;
  badge?: string;
  image: string;
}

export interface RoomChatMessageRowProps {
  message: Message;
  isRoyalCoordinator: boolean;
  isSystemChat: boolean;
  matchedUser: (User & { bio?: string }) | null;
  msgAvatar: string;
  resolvedVipLevel: number;
  resolvedWealthLevel: number;
  resolvedCharismaLevel: number;
  resolvedFamily: ResolvedChatFamily | null;
  resolvedBadges: ResolvedChatBadge[];
  appLang: string;
  onOpenSenderProfile: (
    message: Message,
    matchedUser: (User & { bio?: string }) | null,
    msgAvatar: string,
    resolvedVipLevel: number,
    resolvedWealthLevel: number,
    resolvedCharismaLevel: number,
    resolvedFamily: ResolvedChatFamily | null
  ) => void;
  onPreviewImage: (url: string) => void;
}

export const RoomChatMessageRow: React.FC<RoomChatMessageRowProps> = React.memo(
  ({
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
    appLang,
    onOpenSenderProfile,
    onPreviewImage,
  }) => {
    const formattedTime = React.useMemo(
      () => new Date(m.timestamp).toLocaleTimeString(appLang, { hour: '2-digit', minute: '2-digit' }),
      [m.timestamp, appLang]
    );

    const handleSenderClick = React.useCallback(() => {
      onOpenSenderProfile(
        m,
        matchedUser,
        msgAvatar,
        resolvedVipLevel,
        resolvedWealthLevel,
        resolvedCharismaLevel,
        resolvedFamily
      );
    }, [
      onOpenSenderProfile,
      m,
      matchedUser,
      msgAvatar,
      resolvedVipLevel,
      resolvedWealthLevel,
      resolvedCharismaLevel,
      resolvedFamily,
    ]);

    return (
      <div className="flex items-start gap-2.5 max-w-[94%] self-start scroll-card chat-msg-row">
        {/* Small circular avatar next to message - Clickable for users, Royal badge for Coordinator */}
        {!isSystemChat ? (
          <button
            type="button"
            onClick={handleSenderClick}
            title={`عرض ملف ${m.senderName}`}
            className="shrink-0 mt-0.5 rounded-full focus:outline-none active:scale-90 transition-transform cursor-pointer"
          >
            <img
              src={msgAvatar}
              alt={m.senderName}
              decoding="async"
              className="w-8 h-8 rounded-full border border-gold/40 shadow-md object-cover"
              referrerPolicy="no-referrer"
            />
          </button>
        ) : isRoyalCoordinator ? (
          <div className="w-7.5 h-7.5 shrink-0 flex items-center justify-center text-gold bg-gold/10 rounded-full border border-gold/20 shadow-inner mt-0.5 text-[10px] font-black">
            👑
          </div>
        ) : (
          <img
            src={msgAvatar}
            alt=""
            decoding="async"
            className="w-7.5 h-7.5 rounded-full border border-gold/30 shadow-md object-cover shrink-0 mt-0.5"
            referrerPolicy="no-referrer"
          />
        )}

        {/* Message Details & Bubble */}
        <div className="flex flex-col gap-0.5 min-w-0 max-w-full">
          {/* Fixed Sender Name on the right + VIP & Level chips behind it to the left */}
          <div className="flex items-center gap-1 px-0.5 flex-wrap">
            {!isSystemChat ? (
              <button
                type="button"
                onClick={handleSenderClick}
                data-no-translate="true"
                className="text-[10.5px] font-black tracking-tight text-gold-bright hover:underline cursor-pointer truncate max-w-[125px] text-start shrink-0"
              >
                {m.senderName}
              </button>
            ) : (
              <span
                className={`text-[9px] font-black uppercase tracking-tight shrink-0 ${
                  isRoyalCoordinator ? 'text-gold' : 'text-gold-bright'
                }`}
              >
                {m.senderName}
              </span>
            )}
            {!isSystemChat && matchedUser && (
              <StaffRoleBadge user={matchedUser} size="xs" showRoleFallback />
            )}
            {!isSystemChat && resolvedVipLevel > 0 && (
              <VipBadgeChip vipLevel={resolvedVipLevel} size="xs" />
            )}
            {!isSystemChat && (
              <>
                <LevelBadgeChip level={resolvedWealthLevel} kind="wealth" size="xs" />
                <LevelBadgeChip level={resolvedCharismaLevel} kind="charisma" size="xs" />
                {resolvedFamily && (
                  <span
                    title={resolvedFamily.name}
                    className="inline-flex items-center gap-1 h-[17px] pl-1.5 pr-0.5 rounded-full bg-gradient-to-r from-[#4C1D95]/90 to-[#6D28D9]/90 border border-amber-300/60 shadow-2xs shrink-0"
                  >
                    <img
                      src={resolveFamilyImageSrc(resolvedFamily.image)}
                      alt={resolvedFamily.name}
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-3 h-3 rounded-full object-cover border border-amber-200/80 shrink-0"
                    />
                    <span
                      data-no-translate="true"
                      className="text-[8.5px] font-black text-amber-100 leading-none truncate max-w-[54px]"
                    >
                      {resolvedFamily.badge || resolvedFamily.name}
                    </span>
                  </span>
                )}
              </>
            )}
            <span className="text-[8px] text-gray-200 font-bold opacity-90 drop-shadow shrink-0">
              {formattedTime}
            </span>
          </div>

          {/* Mini Badges row directly underneath VIP & Level chips */}
          {!isSystemChat && resolvedBadges.length > 0 && (
            <div className="flex items-center gap-0.5 px-0.5 flex-wrap leading-none">
              {resolvedBadges.map((badge) => (
                <span
                  key={badge.id}
                  title={badge.title}
                  className="w-[17px] h-[17px] inline-flex items-center justify-center shrink-0"
                >
                  <HonorMedalEmblem
                    medalId={badge.id}
                    tierLevel={badge.tierLevel}
                    unlocked
                    size={16}
                  />
                </span>
              ))}
            </div>
          )}

          {!isSystemChat && m.senderBubbleId ? (
            <ChatBubbleArtwork bubbleId={m.senderBubbleId} className="text-start">
              {m.imageUrl && (
                <button
                  type="button"
                  onClick={() => onPreviewImage(m.imageUrl!)}
                  className={`block rounded-xl overflow-hidden border border-white/25 shadow-md cursor-pointer active:scale-[0.98] transition-transform ${
                    m.text ? 'mb-1.5' : ''
                  }`}
                >
                  <img
                    src={m.imageUrl}
                    alt="صورة"
                    loading="lazy"
                    decoding="async"
                    className="max-w-[180px] max-h-[200px] object-cover block"
                  />
                </button>
              )}
              {m.imageExpired && !m.imageUrl && (
                <span className={`inline-flex items-center gap-1 text-[10px] text-white/65 italic ${m.text ? 'mb-1' : ''}`}>
                  <ImageIcon size={11} />
                  <span>تم حذف الصورة القديمة تلقائياً لتوفير المساحة</span>
                </span>
              )}
              {m.text && (
                <span
                  data-no-translate="true"
                  className="block font-bold leading-relaxed drop-shadow-sm break-words [overflow-wrap:anywhere]"
                >
                  {m.text}
                </span>
              )}
            </ChatBubbleArtwork>
          ) : (
            <div
              className={`p-2 px-3 rounded-2xl border shadow-lg relative overflow-hidden text-start w-fit max-w-full ${
                isRoyalCoordinator
                  ? 'bg-amber-950/80 border-gold/45 rtl:rounded-tr-none ltr:rounded-tl-none'
                  : 'bg-black/70 border-white/15 rtl:rounded-tr-none ltr:rounded-tl-none'
              }`}
            >
              {isRoyalCoordinator && (
                <div className="absolute start-0 top-0 w-1 h-full bg-gold"></div>
              )}
              {m.imageUrl && (
                <button
                  type="button"
                  onClick={() => onPreviewImage(m.imageUrl!)}
                  className={`block rounded-xl overflow-hidden border border-white/20 shadow-md cursor-pointer active:scale-[0.98] transition-transform ${
                    m.text ? 'mb-1.5' : ''
                  }`}
                >
                  <img
                    src={m.imageUrl}
                    alt="صورة"
                    loading="lazy"
                    decoding="async"
                    className="max-w-[180px] max-h-[200px] object-cover block"
                  />
                </button>
              )}
              {m.imageExpired && !m.imageUrl && (
                <span
                  className={`inline-flex items-center gap-1 text-[10px] text-gray-300/75 italic ${
                    m.text ? 'mb-1' : ''
                  }`}
                >
                  <ImageIcon size={11} />
                  <span>تم حذف الصورة القديمة تلقائياً لتوفير المساحة</span>
                </span>
              )}
              {m.text && (
                <span
                  data-no-translate={!isSystemChat ? 'true' : undefined}
                  className="block text-white font-medium leading-relaxed drop-shadow-md break-words [overflow-wrap:anywhere]"
                >
                  {m.text}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    );
  },
  (prev, next) =>
    prev.message === next.message &&
    prev.isRoyalCoordinator === next.isRoyalCoordinator &&
    prev.isSystemChat === next.isSystemChat &&
    prev.matchedUser === next.matchedUser &&
    prev.msgAvatar === next.msgAvatar &&
    prev.resolvedVipLevel === next.resolvedVipLevel &&
    prev.resolvedWealthLevel === next.resolvedWealthLevel &&
    prev.resolvedCharismaLevel === next.resolvedCharismaLevel &&
    prev.resolvedFamily?.id === next.resolvedFamily?.id &&
    prev.resolvedFamily?.name === next.resolvedFamily?.name &&
    prev.resolvedFamily?.badge === next.resolvedFamily?.badge &&
    prev.resolvedFamily?.image === next.resolvedFamily?.image &&
    prev.resolvedBadges.length === next.resolvedBadges.length &&
    prev.appLang === next.appLang &&
    prev.onOpenSenderProfile === next.onOpenSenderProfile &&
    prev.onPreviewImage === next.onPreviewImage
);
