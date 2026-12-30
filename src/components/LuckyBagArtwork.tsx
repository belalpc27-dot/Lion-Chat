import React from 'react';

interface LuckyBagArtworkProps {
  size?: number;
  withCoins?: boolean;
  className?: string;
}

export const LuckyBagArtwork: React.FC<LuckyBagArtworkProps> = ({
  size = 52,
  withCoins = true,
  className = '',
}) => {
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`bagFlap-${uid}`} x1="60" y1="10" x2="60" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF893B" />
          <stop offset="55%" stopColor="#F8491C" />
          <stop offset="100%" stopColor="#DE2B10" />
        </linearGradient>
        <linearGradient id={`bagBody-${uid}`} x1="60" y1="30" x2="60" y2="104" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F95122" />
          <stop offset="52%" stopColor="#DC2612" />
          <stop offset="100%" stopColor="#9E140B" />
        </linearGradient>
        <linearGradient id={`bagSheen-${uid}`} x1="24" y1="14" x2="96" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF7ED" stopOpacity="0.28" />
          <stop offset="38%" stopColor="#FFF7ED" stopOpacity="0" />
          <stop offset="100%" stopColor="#FDE047" stopOpacity="0.12" />
        </linearGradient>
        <linearGradient id={`goldCoin-${uid}`} x1="40" y1="26" x2="80" y2="68" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF8C5" />
          <stop offset="45%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#C26A06" />
        </linearGradient>
        <linearGradient id={`goldRim-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>

      {/* Main Envelope Body */}
      <rect
        x="22"
        y="10"
        width="76"
        height="94"
        rx="13"
        fill={`url(#bagBody-${uid})`}
        stroke="#FDE68A"
        strokeWidth="1.6"
        strokeOpacity="0.82"
      />
      {/* Diagonal Satin Sheen */}
      <rect x="23" y="11" width="74" height="92" rx="12" fill={`url(#bagSheen-${uid})`} />

      {/* Soft Flap Drop Shadow */}
      <path
        d="M22.5 46C22.5 46 38.5 58 60 58C81.5 58 97.5 46 97.5 46V42H22.5V46Z"
        fill="#7F1D1D"
        opacity="0.34"
      />

      {/* Upper Flap */}
      <path
        d="M22.8 22C22.8 15.8144 27.8144 10.8 34 10.8H86C92.1856 10.8 97.2 15.8144 97.2 22V43.5C97.2 43.5 81.5 54.5 60 54.5C38.5 54.5 22.8 43.5 22.8 43.5V22Z"
        fill={`url(#bagFlap-${uid})`}
      />
      {/* Gold Curved Piping Seam */}
      <path
        d="M23 43.5C23 43.5 38.5 54.8 60 54.8C81.5 54.8 97 43.5 97 43.5"
        stroke="#FEF08A"
        strokeWidth="2.1"
        strokeLinecap="round"
        opacity="0.96"
      />

      {/* Inner Decorative Corner Stars */}
      <circle cx="34" cy="24" r="1.4" fill="#FEF9C3" opacity="0.7" />
      <circle cx="86" cy="24" r="1.4" fill="#FEF9C3" opacity="0.7" />

      {/* Center Gold Seal Coin */}
      <circle cx="60" cy="48" r="22" fill="#FEF08A" opacity="0.24" />
      <circle cx="60" cy="48" r="18.5" fill="#B45309" opacity="0.55" transform="translate(0 1.4)" />
      <circle cx="60" cy="48" r="18" fill={`url(#goldCoin-${uid})`} stroke="#FFFBEB" strokeWidth="1.6" />
      <circle cx="60" cy="48" r="13.5" fill="none" stroke="#92400E" strokeWidth="1.15" opacity="0.45" />
      <path
        d="M49 38.5C52 35.5 56 34 60.5 34C64.5 34 68 35.3 70.5 37.5"
        stroke="#FFFFFF"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.65"
      />
      <text
        x="60"
        y="55.5"
        textAnchor="middle"
        fontSize="21"
        fontWeight="900"
        fill="#B91C1C"
        fontFamily="system-ui, -apple-system, sans-serif"
      >
        $
      </text>

      {/* Front Coin Stacks */}
      {withCoins && (
        <g>
          {/* Left Stack */}
          <ellipse cx="26" cy="99" rx="14" ry="4.5" fill="#B45309" />
          <ellipse cx="26" cy="96.5" rx="14" ry="4.5" fill={`url(#goldRim-${uid})`} />
          <ellipse cx="26" cy="92.5" rx="14" ry="4.5" fill="#B45309" />
          <ellipse cx="26" cy="90" rx="14" ry="4.5" fill={`url(#goldRim-${uid})`} />
          <ellipse cx="26" cy="86" rx="14" ry="4.5" fill="#D97706" />
          <ellipse cx="26" cy="83.5" rx="14" ry="4.5" fill="#FDE047" />

          {/* Left-Center Higher Stack */}
          <ellipse cx="43" cy="96" rx="14.5" ry="4.6" fill="#B45309" />
          <ellipse cx="43" cy="93.5" rx="14.5" ry="4.6" fill={`url(#goldRim-${uid})`} />
          <ellipse cx="43" cy="89" rx="14.5" ry="4.6" fill="#B45309" />
          <ellipse cx="43" cy="86.5" rx="14.5" ry="4.6" fill={`url(#goldRim-${uid})`} />
          <ellipse cx="43" cy="82" rx="14.5" ry="4.6" fill="#B45309" />
          <ellipse cx="43" cy="79.5" rx="14.5" ry="4.6" fill={`url(#goldRim-${uid})`} />
          <ellipse cx="43" cy="75" rx="14.5" ry="4.6" fill="#D97706" />
          <ellipse cx="43" cy="72.5" rx="14.5" ry="4.6" fill="#FEF08A" />

          {/* Right Stack */}
          <ellipse cx="81" cy="98" rx="14.5" ry="4.6" fill="#B45309" />
          <ellipse cx="81" cy="95.5" rx="14.5" ry="4.6" fill={`url(#goldRim-${uid})`} />
          <ellipse cx="81" cy="91" rx="14.5" ry="4.6" fill="#B45309" />
          <ellipse cx="81" cy="88.5" rx="14.5" ry="4.6" fill={`url(#goldRim-${uid})`} />
          <ellipse cx="81" cy="84" rx="14.5" ry="4.6" fill="#B45309" />
          <ellipse cx="81" cy="81.5" rx="14.5" ry="4.6" fill={`url(#goldRim-${uid})`} />
          <ellipse cx="81" cy="77" rx="14.5" ry="4.6" fill="#D97706" />
          <ellipse cx="81" cy="74.5" rx="14.5" ry="4.6" fill="#FEF08A" />

          {/* Tilted Front Left Coin */}
          <g transform="translate(46 95) rotate(-14)">
            <circle cx="0" cy="0" r="11.5" fill="#B45309" />
            <circle cx="-1" cy="-1.5" r="11.5" fill={`url(#goldCoin-${uid})`} stroke="#FEF3C7" strokeWidth="1.2" />
            <circle cx="-1" cy="-1.5" r="7.5" fill="none" stroke="#B45309" strokeWidth="1" opacity="0.45" />
          </g>

          {/* Tilted Front Right Coin */}
          <g transform="translate(97 96) rotate(22)">
            <circle cx="0" cy="0" r="11.5" fill="#B45309" />
            <circle cx="-1" cy="-1.5" r="11.5" fill={`url(#goldCoin-${uid})`} stroke="#FEF3C7" strokeWidth="1.2" />
            <circle cx="-1" cy="-1.5" r="7.5" fill="none" stroke="#B45309" strokeWidth="1" opacity="0.45" />
          </g>
        </g>
      )}
    </svg>
  );
};

export const LuckyBagCoinPileArtwork: React.FC<{ size?: number; className?: string }> = ({
  size = 110,
  className = '',
}) => {
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 104"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`pileCoin-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF7B2" />
          <stop offset="45%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>

      {/* Back Top Floating Coins */}
      <g transform="translate(64 25)">
        <ellipse cx="0" cy="5" rx="18" ry="6.5" fill="#B45309" />
        <ellipse cx="0" cy="2" rx="18" ry="6.5" fill={`url(#pileCoin-${uid})`} stroke="#FEF9C3" strokeWidth="1" />
        <text x="0" y="5" textAnchor="middle" fontSize="9" fontWeight="900" fill="#B45309">$</text>
      </g>

      {/* Left Stack */}
      {[78, 71, 64, 57].map((y, idx) => (
        <g key={`l-${idx}`}>
          <ellipse cx="32" cy={y + 3} rx="17" ry="5.5" fill="#B45309" />
          <ellipse
            cx="32"
            cy={y}
            rx="17"
            ry="5.5"
            fill={idx === 3 ? '#FEF08A' : `url(#pileCoin-${uid})`}
            stroke="#FEF9C3"
            strokeWidth="0.7"
          />
        </g>
      ))}
      <text x="32" y="60" textAnchor="middle" fontSize="8" fontWeight="900" fill="#B45309">$</text>

      {/* Center Tall Stack */}
      {[82, 75, 68, 61, 54, 47, 40].map((y, idx) => (
        <g key={`c-${idx}`}>
          <ellipse cx="58" cy={y + 3} rx="18.5" ry="6" fill="#B45309" />
          <ellipse
            cx="58"
            cy={y}
            rx="18.5"
            ry="6"
            fill={idx === 6 ? '#FEF08A' : `url(#pileCoin-${uid})`}
            stroke="#FEF9C3"
            strokeWidth="0.8"
          />
        </g>
      ))}
      <text x="58" y="43" textAnchor="middle" fontSize="9" fontWeight="900" fill="#B45309">$</text>

      {/* Right Stack */}
      {[81, 74, 67, 60].map((y, idx) => (
        <g key={`r-${idx}`}>
          <ellipse cx="89" cy={y + 3} rx="17" ry="5.5" fill="#B45309" />
          <ellipse
            cx="89"
            cy={y}
            rx="17"
            ry="5.5"
            fill={idx === 3 ? '#FEF08A' : `url(#pileCoin-${uid})`}
            stroke="#FEF9C3"
            strokeWidth="0.7"
          />
        </g>
      ))}
      <text x="89" y="63" textAnchor="middle" fontSize="8" fontWeight="900" fill="#B45309">$</text>

      {/* Front Face Coin 1 (Left-Center) */}
      <g transform="translate(46 72) rotate(-18)">
        <circle cx="0" cy="0" r="14" fill="#B45309" />
        <circle cx="-1" cy="-2" r="14" fill={`url(#pileCoin-${uid})`} stroke="#FEF9C3" strokeWidth="1.2" />
        <circle cx="-1" cy="-2" r="10" fill="none" stroke="#B45309" strokeWidth="1" opacity="0.4" />
        <text x="-1" y="2.5" textAnchor="middle" fontSize="13" fontWeight="900" fill="#B45309">$</text>
      </g>

      {/* Front Face Coin 2 (Right) */}
      <g transform="translate(72 78) rotate(24)">
        <circle cx="0" cy="0" r="13.5" fill="#B45309" />
        <circle cx="1" cy="-2" r="13.5" fill={`url(#pileCoin-${uid})`} stroke="#FEF9C3" strokeWidth="1.2" />
        <circle cx="1" cy="-2" r="9.5" fill="none" stroke="#B45309" strokeWidth="1" opacity="0.4" />
        <text x="1" y="2.5" textAnchor="middle" fontSize="12.5" fontWeight="900" fill="#B45309">$</text>
      </g>
    </svg>
  );
};

export const SmallGoldCoinBadge: React.FC<{ size?: number }> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className="inline-block shrink-0" aria-hidden="true">
    <circle cx="12" cy="12" r="11" fill="#F59E0B" />
    <circle cx="12" cy="12" r="9.5" fill="#FDE047" stroke="#FEF9C3" strokeWidth="1" />
    <circle cx="12" cy="12" r="7" fill="none" stroke="#B45309" strokeWidth="0.9" opacity="0.45" />
    <text x="12" y="15.5" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#B45309">
      $
    </text>
  </svg>
);
