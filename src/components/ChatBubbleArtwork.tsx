import React from 'react';
import { getStoreBubbleById } from '../data/storeCatalog.ts';
import { getVipTierByLevel } from '../data/vipCatalog.ts';

interface ChatBubbleArtworkProps {
  bubbleId: string;
  children?: React.ReactNode;
  compact?: boolean;
  animated?: boolean;
  className?: string;
}

const BubbleCornerDecor: React.FC<{ theme: string }> = React.memo(({ theme }) => {
  switch (theme) {
    case 'moonlight':
      return (
        <>
          <svg viewBox="0 0 28 28" className="w-5 h-5 absolute -top-2 -left-2 drop-shadow-[0_0_6px_rgba(250,204,21,0.8)] pointer-events-none">
            <path
              d="M17.5 4.2a9.6 9.6 0 1 0 6.3 15.8 7.6 7.6 0 1 1-6.3-15.8z"
              fill="#FDE047"
            />
            <circle cx="21" cy="7.5" r="1.4" fill="#FEF08A" />
          </svg>
          <svg viewBox="0 0 28 28" className="w-5 h-5 absolute -bottom-2 -right-2 drop-shadow-[0_0_6px_rgba(250,204,21,0.8)] pointer-events-none">
            <path
              d="M11 23.5a9.4 9.4 0 1 0-6-15.4 7.4 7.4 0 1 1 6 15.4z"
              fill="#FACC15"
            />
            <circle cx="7" cy="19" r="1.3" fill="#FEF9C3" />
          </svg>
        </>
      );

    case 'celebrate':
      return (
        <>
          <svg viewBox="0 0 32 32" className="w-6 h-6 absolute -bottom-2 -left-1.5 drop-shadow-md pointer-events-none">
            <rect x="6" y="16" width="20" height="11" rx="3" fill="#F472B6" stroke="#FBCFE8" strokeWidth="1.2" />
            <rect x="9" y="10" width="14" height="7" rx="2" fill="#A855F7" />
            <rect x="15" y="5" width="2" height="6" fill="#FDE047" />
            <circle cx="16" cy="4" r="1.8" fill="#FBBF24" />
          </svg>
          <svg viewBox="0 0 28 28" className="w-5 h-5 absolute -top-2 -right-1.5 drop-shadow-md pointer-events-none">
            <polygon points="14,3 23,23 5,19" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1" />
            <circle cx="9" cy="6" r="2" fill="#F472B6" />
            <circle cx="21" cy="9" r="1.6" fill="#FDE047" />
          </svg>
        </>
      );

    case 'speed':
      return (
        <>
          <svg viewBox="0 0 28 28" className="w-5 h-5 absolute -top-2 -left-1.5 drop-shadow-md pointer-events-none">
            <circle cx="14" cy="14" r="10" fill="#1F2937" stroke="#F59E0B" strokeWidth="2.2" />
            <circle cx="14" cy="14" r="4" fill="#FDE047" />
            <path d="M14 4 L14 10 M14 18 L14 24 M4 14 L10 14 M18 14 L24 14" stroke="#F59E0B" strokeWidth="1.8" />
          </svg>
          <svg viewBox="0 0 28 28" className="w-5 h-5 absolute -bottom-2 -right-1.5 drop-shadow-md pointer-events-none">
            <rect x="6" y="6" width="16" height="12" rx="1.5" fill="#FFFFFF" stroke="#D97706" strokeWidth="1.2" />
            <rect x="6" y="6" width="4" height="4" fill="#111827" />
            <rect x="14" y="6" width="4" height="4" fill="#111827" />
            <rect x="10" y="10" width="4" height="4" fill="#111827" />
            <rect x="18" y="10" width="4" height="4" fill="#111827" />
            <rect x="6" y="14" width="4" height="4" fill="#111827" />
            <rect x="14" y="14" width="4" height="4" fill="#111827" />
            <rect x="4" y="5" width="2" height="19" rx="1" fill="#FBBF24" />
          </svg>
        </>
      );

    case 'candy':
      return (
        <>
          <svg viewBox="0 0 28 28" className="w-5 h-5 absolute -top-2 -left-1.5 drop-shadow-md pointer-events-none">
            <circle cx="14" cy="14" r="6" fill="#60A5FA" stroke="#EFF6FF" strokeWidth="1.4" />
            <path d="M7 10 L14 14 L7 18 Z M21 10 L14 14 L21 18 Z" fill="#93C5FD" />
          </svg>
          <svg viewBox="0 0 28 28" className="w-5 h-5 absolute -bottom-2 -right-1.5 drop-shadow-md pointer-events-none">
            <path
              d="M14 23.5 C14 23.5 4.5 17 4.5 10.5 C4.5 7 7.2 4.5 10.5 4.5 C12.4 4.5 13.5 5.5 14 6.5 C14.5 5.5 15.6 4.5 17.5 4.5 C20.8 4.5 23.5 7 23.5 10.5 C23.5 17 14 23.5 14 23.5 Z"
              fill="#EF4444"
              stroke="#FECACA"
              strokeWidth="1.2"
            />
          </svg>
        </>
      );

    case 'strawberry':
      return (
        <>
          <svg viewBox="0 0 28 28" className="w-5 h-5 absolute -top-2 -left-1.5 drop-shadow-md pointer-events-none">
            <path d="M14 23 C8 19 6 13 8 9 C10 7 18 7 20 9 C22 13 20 19 14 23 Z" fill="#E11D48" stroke="#FECDD3" strokeWidth="1" />
            <path d="M9 8 Q14 4 19 8 L14 10 Z" fill="#22C55E" />
            <circle cx="11.5" cy="13" r="0.9" fill="#FEF08A" />
            <circle cx="16" cy="14" r="0.9" fill="#FEF08A" />
            <circle cx="14" cy="17.5" r="0.9" fill="#FEF08A" />
          </svg>
          <svg viewBox="0 0 28 28" className="w-5 h-5 absolute -bottom-2 -right-1.5 drop-shadow-md pointer-events-none">
            <path
              d="M14 23.5 C14 23.5 4.5 17 4.5 10.5 C4.5 7 7.2 4.5 10.5 4.5 C12.4 4.5 13.5 5.5 14 6.5 C14.5 5.5 15.6 4.5 17.5 4.5 C20.8 4.5 23.5 7 23.5 10.5 C23.5 17 14 23.5 14 23.5 Z"
              fill="#F43F5E"
              stroke="#FFE4E6"
              strokeWidth="1.2"
            />
          </svg>
        </>
      );

    default:
      return null;
  }
});

export const ChatBubbleArtwork: React.FC<ChatBubbleArtworkProps> = React.memo(({
  bubbleId,
  children,
  compact = false,
  className = '',
}) => {
  const bubble = getStoreBubbleById(bubbleId);
  if (!bubble) return <>{children}</>;
  const vipTier = bubble.vipLevel ? getVipTierByLevel(bubble.vipLevel) : undefined;

  return (
    <div
      style={{
        background: bubble.bgCss,
        borderColor: bubble.borderCss,
        color: bubble.textColor,
        boxShadow: vipTier
          ? `${bubble.glowCss}, inset 0 1px 0 rgba(255,255,255,0.28), inset 0 -1px 0 rgba(0,0,0,0.24)`
          : `${bubble.glowCss}, inset 0 1px 0 rgba(255,255,255,0.22)`,
      }}
      className={`relative border-[1.5px] min-w-0 max-w-full ${
        compact
          ? 'w-[96px] h-10 rounded-xl px-2.5 flex items-center justify-center'
          : vipTier
          ? 'w-fit rounded-2xl rounded-tr-sm pl-4 pr-8 py-2'
          : 'w-fit rounded-2xl rounded-tr-sm px-4 py-2.5'
      } ${className}`}
    >
      <div
        className="absolute inset-x-3 top-[3px] h-[3px] rounded-full pointer-events-none opacity-40"
        style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.75), transparent)' }}
      />
      {vipTier ? (
        <>
          <div
            className="absolute inset-0 rounded-[inherit] pointer-events-none"
            style={{
              boxShadow: `inset 0 0 12px ${vipTier.theme.accentHex}30`,
            }}
          />
          <img
            src={vipTier.badge.previewUrl}
            alt={vipTier.compactLabel}
            decoding="async"
            className={`${
              compact ? 'w-5 h-5 -right-1.5 -top-1.5' : 'w-6 h-6 -right-1.5 -top-1.5'
            } object-contain absolute drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)] pointer-events-none`}
          />
          <span
            className="w-1.5 h-1.5 rounded-full absolute -left-0.5 -bottom-0.5 pointer-events-none"
            style={{ backgroundColor: vipTier.theme.borderHex, boxShadow: `0 0 8px ${vipTier.theme.accentHex}` }}
          />
        </>
      ) : (
        <BubbleCornerDecor theme={bubble.themeStyle} />
      )}
      <div
        className={`relative z-10 w-full min-w-0 max-w-full break-words [overflow-wrap:anywhere] whitespace-pre-wrap ${
          compact ? 'text-center leading-none truncate' : 'leading-relaxed drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]'
        }`}
      >
        {children}
      </div>
    </div>
  );
});
