import React, { useId } from 'react';

interface CoinEmblem3DProps {
  className?: string;
}

export const CoinEmblem3D: React.FC<CoinEmblem3DProps> = React.memo(({ className = 'w-5 h-5' }) => {
  const uid = useId().replace(/:/g, '_');
  const rimId = `lCoinRim_${uid}`;
  const faceId = `lCoinFace_${uid}`;

  return (
    <svg viewBox="0 0 40 40" className={`inline-block shrink-0 ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF199" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <radialGradient id={faceId} cx="38%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#FFF7B2" />
          <stop offset="55%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </radialGradient>
      </defs>
      <circle cx="20" cy="21" r="17.5" fill="#B45309" opacity="0.45" />
      <circle cx="20" cy="20" r="17.5" fill={`url(#${rimId})`} />
      <circle cx="20" cy="20" r="14.2" fill={`url(#${faceId})`} stroke="#FDE68A" strokeWidth="1" />
      <path
        d="M15.5 13.2H18.8V23.5H25.2V26.8H15.5Z"
        fill="#92400E"
        opacity="0.35"
        transform="translate(0.6, 0.9)"
      />
      <path
        d="M15.5 13.2H18.8V23.5H25.2V26.8H15.5Z"
        fill="#FFFBEB"
        stroke="#D97706"
        strokeWidth="0.6"
        strokeLinejoin="round"
      />
      <ellipse cx="14.5" cy="12" rx="4.2" ry="1.8" transform="rotate(-25 14.5 12)" fill="#FFFFFF" opacity="0.55" />
    </svg>
  );
});

CoinEmblem3D.displayName = 'CoinEmblem3D';
export default CoinEmblem3D;
