import React from 'react';
import { getVipTierByLevel } from '../data/vipCatalog.ts';
import { AlphaVideoCanvas } from './AlphaVideoCanvas.tsx';

interface VipBadgeChipProps {
  vipLevel?: number | null;
  size?: 'xs' | 'sm' | 'md';
  animated?: boolean;
  className?: string;
}

export const VipBadgeChip: React.FC<VipBadgeChipProps> = ({
  vipLevel,
  size = 'sm',
  animated = false,
  className = '',
}) => {
  const tier = getVipTierByLevel(vipLevel);
  if (!tier) return null;

  const sizeStyles =
    size === 'xs'
      ? { img: 'h-[22px] w-auto max-w-[68px]', anim: 'w-[64px] h-[22px]' }
      : size === 'md'
      ? { img: 'h-[38px] w-auto max-w-[118px]', anim: 'w-[108px] h-[38px]' }
      : { img: 'h-[27px] w-auto max-w-[84px]', anim: 'w-[78px] h-[27px]' };

  const badgeSrc = tier.nameTag.previewUrl || tier.badge.previewUrl;
  const badgeVideo = tier.nameTag.alphaVideoUrl;

  if (animated && badgeVideo) {
    return (
      <span
        dir="ltr"
        title={tier.shortLabel}
        className={`inline-flex items-center justify-center shrink-0 leading-none select-none align-middle ${sizeStyles.anim} ${className}`}
      >
        <AlphaVideoCanvas
          videoUrl={badgeVideo}
          posterUrl={badgeSrc}
          alt={tier.shortLabel}
          loop={true}
          muted={true}
          fit="contain"
          className="w-full h-full drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)]"
        />
      </span>
    );
  }

  return (
    <span
      dir="ltr"
      title={tier.shortLabel}
      className={`inline-flex items-center justify-center shrink-0 leading-none select-none align-middle ${className}`}
    >
      <img
        src={badgeSrc}
        alt={tier.shortLabel}
        draggable={false}
        decoding="async"
        className={`${sizeStyles.img} object-contain shrink-0 block drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]`}
      />
    </span>
  );
};
