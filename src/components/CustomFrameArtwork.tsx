import React, { useId } from 'react';

interface CustomFrameArtworkProps {
  artworkId: string;
  animated?: boolean;
}

interface FlagThemeConfig {
  ringColors: [string, string, string];
  bezelPrimary: string;
  bezelSecondary: string;
  glowColor: string;
  sparkleColor: string;
}

const FLAG_THEMES: Record<string, FlagThemeConfig> = {
  flag_syria: {
    ringColors: ['#007A3D', '#FFFFFF', '#111827'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(16, 185, 129, 0.35)',
    sparkleColor: '#FDE68A',
  },
  flag_jordan: {
    ringColors: ['#111827', '#FFFFFF', '#007A3D'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(206, 17, 38, 0.35)',
    sparkleColor: '#FCA5A5',
  },
  flag_yemen: {
    ringColors: ['#CE1126', '#FFFFFF', '#111827'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(206, 17, 38, 0.35)',
    sparkleColor: '#FDE68A',
  },
  flag_lebanon: {
    ringColors: ['#EE161F', '#FFFFFF', '#EE161F'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(238, 22, 31, 0.32)',
    sparkleColor: '#6EE7B7',
  },
  flag_saudi: {
    ringColors: ['#006C35', '#0B8A46', '#005127'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(0, 140, 69, 0.42)',
    sparkleColor: '#FDE68A',
  },
  flag_palestine: {
    ringColors: ['#111827', '#FFFFFF', '#007A3D'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(0, 122, 61, 0.35)',
    sparkleColor: '#6EE7B7',
  },
  flag_iraq: {
    ringColors: ['#CE1126', '#FFFFFF', '#111827'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(217, 119, 6, 0.35)',
    sparkleColor: '#FDE68A',
  },
  flag_egypt: {
    ringColors: ['#CE1126', '#FFFFFF', '#111827'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(245, 158, 11, 0.35)',
    sparkleColor: '#FDE68A',
  },
  flag_uae: {
    ringColors: ['#009739', '#FFFFFF', '#111827'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(239, 51, 64, 0.32)',
    sparkleColor: '#FDE68A',
  },
  flag_kuwait: {
    ringColors: ['#007A3D', '#FFFFFF', '#CE1126'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(0, 122, 61, 0.35)',
    sparkleColor: '#A7F3D0',
  },
  flag_qatar: {
    ringColors: ['#8A1538', '#A61D46', '#690D29'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(138, 21, 56, 0.4)',
    sparkleColor: '#FDE68A',
  },
  flag_morocco: {
    ringColors: ['#C1272D', '#D9343B', '#9E1B20'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(193, 39, 45, 0.38)',
    sparkleColor: '#6EE7B7',
  },
  flag_algeria: {
    ringColors: ['#006233', '#FFFFFF', '#006233'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(0, 98, 51, 0.38)',
    sparkleColor: '#FCA5A5',
  },
  flag_turkey: {
    ringColors: ['#E30A17', '#F43F5E', '#B91C1C'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(227, 10, 23, 0.4)',
    sparkleColor: '#FFFFFF',
  },
  flag_pakistan: {
    ringColors: ['#01411C', '#FFFFFF', '#01411C'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(1, 65, 28, 0.4)',
    sparkleColor: '#A7F3D0',
  },
  flag_india: {
    ringColors: ['#FF9933', '#FFFFFF', '#138808'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(255, 153, 51, 0.36)',
    sparkleColor: '#FDE68A',
  },
  flag_bangladesh: {
    ringColors: ['#006A4E', '#F42A41', '#006A4E'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(0, 106, 78, 0.4)',
    sparkleColor: '#FCA5A5',
  },
  flag_indonesia: {
    ringColors: ['#CE1126', '#FFFFFF', '#CE1126'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(206, 17, 38, 0.36)',
    sparkleColor: '#FDE68A',
  },
  flag_philippines: {
    ringColors: ['#0038A8', '#FCD116', '#CE1126'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(0, 56, 168, 0.38)',
    sparkleColor: '#FCD116',
  },
  flag_malaysia: {
    ringColors: ['#010066', '#CC0001', '#FFFFFF'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(1, 0, 102, 0.38)',
    sparkleColor: '#FFCC00',
  },
  flag_iran: {
    ringColors: ['#239F40', '#FFFFFF', '#DA0000'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(35, 159, 64, 0.36)',
    sparkleColor: '#FDE68A',
  },
  flag_germany: {
    ringColors: ['#111827', '#DD0000', '#FFCE00'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(221, 0, 0, 0.35)',
    sparkleColor: '#FFCE00',
  },
  flag_usa: {
    ringColors: ['#3C3B6E', '#B22234', '#FFFFFF'],
    bezelPrimary: '#FDE68A',
    bezelSecondary: '#B45309',
    glowColor: 'rgba(60, 59, 110, 0.4)',
    sparkleColor: '#FFFFFF',
  },
};

function starPoints(cx: number, cy: number, outerR: number, innerR: number, points = 5): string {
  const coords: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    coords.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`);
  }
  return coords.join(' ');
}

const MiniFlagShieldArtwork: React.FC<{ id: string; uid: string }> = ({ id, uid }) => {
  // Draws inside a 26x17 flag shield rect centered at (50, 86.5) -> x:37..63, y:78..95
  const x = 37;
  const y = 78;
  const w = 26;
  const h = 16.5;

  switch (id) {
    case 'flag_syria':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w} height={h / 3 + 0.3} fill="#007A3D" />
          <rect x={x} y={y + h / 3} width={w} height={h / 3 + 0.3} fill="#FFFFFF" />
          <rect x={x} y={y + (h * 2) / 3} width={w} height={h / 3 + 0.3} fill="#111827" />
          <polygon points={starPoints(43.2, y + h / 2, 1.9, 0.78, 5)} fill="#CE1126" />
          <polygon points={starPoints(50, y + h / 2, 1.9, 0.78, 5)} fill="#CE1126" />
          <polygon points={starPoints(56.8, y + h / 2, 1.9, 0.78, 5)} fill="#CE1126" />
        </g>
      );
    case 'flag_jordan':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w} height={h / 3 + 0.3} fill="#111827" />
          <rect x={x} y={y + h / 3} width={w} height={h / 3 + 0.3} fill="#FFFFFF" />
          <rect x={x} y={y + (h * 2) / 3} width={w} height={h / 3 + 0.3} fill="#007A3D" />
          <polygon points={`${x},${y} ${x + 12.2},${y + h / 2} ${x},${y + h}`} fill="#CE1126" />
          <polygon points={starPoints(x + 4.3, y + h / 2, 1.75, 0.75, 7)} fill="#FFFFFF" />
        </g>
      );
    case 'flag_yemen':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w} height={h / 3 + 0.3} fill="#CE1126" />
          <rect x={x} y={y + h / 3} width={w} height={h / 3 + 0.3} fill="#FFFFFF" />
          <rect x={x} y={y + (h * 2) / 3} width={w} height={h / 3 + 0.3} fill="#111827" />
        </g>
      );
    case 'flag_lebanon':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w} height={h * 0.25 + 0.2} fill="#EE161F" />
          <rect x={x} y={y + h * 0.25} width={w} height={h * 0.5} fill="#FFFFFF" />
          <rect x={x} y={y + h * 0.75} width={w} height={h * 0.25 + 0.2} fill="#EE161F" />
          {/* Cedar tree */}
          <path
            d="M50 82.4 L47.2 85.4 L48.3 85.4 L46.2 88 L47.7 88 L45.6 90.2 L49.1 90.2 L49.1 91.5 L50.9 91.5 L50.9 90.2 L54.4 90.2 L52.3 88 L53.8 88 L51.7 85.4 L52.8 85.4 Z"
            fill="#00A651"
          />
        </g>
      );
    case 'flag_saudi':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w} height={h} fill="#006C35" />
          {/* Shahada decorative calligraphy strokes */}
          <path
            d="M42.5 83.8 Q45 81.8 47.2 83.6 T52 83.3 T57.5 83.7 M43.8 85.8 L56.2 85.8"
            stroke="#FFFFFF"
            strokeWidth="1.15"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="46.2" cy="82.1" r="0.55" fill="#FFFFFF" />
          <circle cx="53.6" cy="82.0" r="0.55" fill="#FFFFFF" />
          {/* White Saudi sword */}
          <path d="M43 89.2 L55.5 89.2 L56.8 88.6 L55.5 89.9 L43 89.9 Z" fill="#FFFFFF" />
          <rect x="54.2" y="88" width="0.8" height="3.1" rx="0.3" fill="#FFFFFF" />
        </g>
      );
    case 'flag_palestine':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w} height={h / 3 + 0.3} fill="#111827" />
          <rect x={x} y={y + h / 3} width={w} height={h / 3 + 0.3} fill="#FFFFFF" />
          <rect x={x} y={y + (h * 2) / 3} width={w} height={h / 3 + 0.3} fill="#007A3D" />
          <polygon points={`${x},${y} ${x + 11.8},${y + h / 2} ${x},${y + h}`} fill="#EE2A35" />
        </g>
      );
    case 'flag_iraq':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w} height={h / 3 + 0.3} fill="#CE1126" />
          <rect x={x} y={y + h / 3} width={w} height={h / 3 + 0.3} fill="#FFFFFF" />
          <rect x={x} y={y + (h * 2) / 3} width={w} height={h / 3 + 0.3} fill="#111827" />
          {/* Kufic green stylized emblem */}
          <path
            d="M44.5 87.6 L44.5 85.4 L46.2 85.4 L46.2 87.6 M48.2 87.6 L48.2 85.2 L51.8 85.2 L51.8 87.6 M53.8 87.6 L53.8 85.4 L55.6 85.4 L55.6 87.6"
            stroke="#007A3D"
            strokeWidth="1.05"
            strokeLinecap="round"
            fill="none"
          />
        </g>
      );
    case 'flag_egypt':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w} height={h / 3 + 0.3} fill="#CE1126" />
          <rect x={x} y={y + h / 3} width={w} height={h / 3 + 0.3} fill="#FFFFFF" />
          <rect x={x} y={y + (h * 2) / 3} width={w} height={h / 3 + 0.3} fill="#111827" />
          {/* Golden Eagle of Saladin */}
          <path
            d="M50 83.7 L51.2 85 L52.7 84.8 L51.7 87.5 L50 88.6 L48.3 87.5 L47.3 84.8 L48.8 85 Z"
            fill="#C09300"
          />
        </g>
      );
    case 'flag_uae':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x + 6.5} y={y} width={w - 6.5} height={h / 3 + 0.3} fill="#009739" />
          <rect x={x + 6.5} y={y + h / 3} width={w - 6.5} height={h / 3 + 0.3} fill="#FFFFFF" />
          <rect x={x + 6.5} y={y + (h * 2) / 3} width={w - 6.5} height={h / 3 + 0.3} fill="#111827" />
          <rect x={x} y={y} width={7} height={h} fill="#EF3340" />
        </g>
      );
    case 'flag_kuwait':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w} height={h / 3 + 0.3} fill="#007A3D" />
          <rect x={x} y={y + h / 3} width={w} height={h / 3 + 0.3} fill="#FFFFFF" />
          <rect x={x} y={y + (h * 2) / 3} width={w} height={h / 3 + 0.3} fill="#CE1126" />
          <polygon
            points={`${x},${y} ${x + 7.5},${y + h / 3} ${x + 7.5},${y + (h * 2) / 3} ${x},${y + h}`}
            fill="#111827"
          />
        </g>
      );
    case 'flag_qatar':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w} height={h} fill="#8A1538" />
          <polygon
            points={`${x},${y} ${x + 8.5},${y} ${x + 11.2},${y + 1.8} ${x + 8.5},${y + 3.6} ${x + 11.2},${y + 5.4} ${x + 8.5},${y + 7.2} ${x + 11.2},${y + 9} ${x + 8.5},${y + 10.8} ${x + 11.2},${y + 12.6} ${x + 8.5},${y + 14.4} ${x + 11.2},${y + 16.5} ${x},${y + h}`}
            fill="#FFFFFF"
          />
        </g>
      );
    case 'flag_morocco':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w} height={h} fill="#C1272D" />
          <polygon
            points={starPoints(50, y + h / 2, 4.4, 1.8, 5)}
            fill="none"
            stroke="#006233"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
        </g>
      );
    case 'flag_turkey':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w} height={h} fill="#E30A17" />
          <path
            d="M 51.1 83.8 A 4.0 4.0 0 1 0 51.1 89.2 A 3.2 3.2 0 1 1 51.1 83.8 Z"
            fill="#FFFFFF"
          />
          <polygon points={starPoints(53.2, y + h / 2, 1.9, 0.76, 5)} fill="#FFFFFF" />
        </g>
      );
    case 'flag_pakistan':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={6.8} height={h} fill="#FFFFFF" />
          <rect x={x + 6.5} y={y} width={w - 6.5} height={h} fill="#01411C" />
          <path
            d="M 56.1 83.8 A 3.8 3.8 0 1 0 56.1 89.1 A 3.0 3.0 0 1 1 56.1 83.8 Z"
            fill="#FFFFFF"
          />
          <polygon points={starPoints(55.4, y + h / 2, 1.6, 0.65, 5)} fill="#FFFFFF" />
        </g>
      );
    case 'flag_india':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w} height={h / 3 + 0.3} fill="#FF9933" />
          <rect x={x} y={y + h / 3} width={w} height={h / 3 + 0.3} fill="#FFFFFF" />
          <rect x={x} y={y + (h * 2) / 3} width={w} height={h / 3 + 0.3} fill="#138808" />
          <circle cx="50" cy={y + h / 2} r="2.2" fill="none" stroke="#000080" strokeWidth="0.6" />
          <circle cx="50" cy={y + h / 2} r="0.6" fill="#000080" />
        </g>
      );
    case 'flag_bangladesh':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w} height={h} fill="#006A4E" />
          <circle cx="48.8" cy={y + h / 2} r="4.6" fill="#F42A41" />
        </g>
      );
    case 'flag_indonesia':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w} height={h / 2 + 0.3} fill="#CE1126" />
          <rect x={x} y={y + h / 2} width={w} height={h / 2 + 0.3} fill="#FFFFFF" />
        </g>
      );
    case 'flag_philippines':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w} height={h / 2 + 0.3} fill="#0038A8" />
          <rect x={x} y={y + h / 2} width={w} height={h / 2 + 0.3} fill="#CE1126" />
          <polygon points={`${x},${y} ${x + 11.6},${y + h / 2} ${x},${y + h}`} fill="#FFFFFF" />
          <circle cx={x + 4} cy={y + h / 2} r="1.7" fill="#FCD116" />
        </g>
      );
    case 'flag_malaysia':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w} height={h} fill="#FFFFFF" />
          <rect x={x} y={y} width={w} height="2.4" fill="#CC0001" />
          <rect x={x} y={y + 4.8} width={w} height="2.4" fill="#CC0001" />
          <rect x={x} y={y + 9.6} width={w} height="2.4" fill="#CC0001" />
          <rect x={x} y={y + 14.4} width={w} height="2.4" fill="#CC0001" />
          <rect x={x} y={y} width="13" height="9.2" fill="#010066" />
          <circle cx={x + 5.8} cy={y + 4.6} r="2.2" fill="#FFCC00" />
        </g>
      );
    case 'flag_iran':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w} height={h / 3 + 0.3} fill="#239F40" />
          <rect x={x} y={y + h / 3} width={w} height={h / 3 + 0.3} fill="#FFFFFF" />
          <rect x={x} y={y + (h * 2) / 3} width={w} height={h / 3 + 0.3} fill="#DA0000" />
          <circle cx="50" cy={y + h / 2} r="1.5" fill="#DA0000" />
        </g>
      );
    case 'flag_germany':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w} height={h / 3 + 0.3} fill="#111827" />
          <rect x={x} y={y + h / 3} width={w} height={h / 3 + 0.3} fill="#DD0000" />
          <rect x={x} y={y + (h * 2) / 3} width={w} height={h / 3 + 0.3} fill="#FFCE00" />
        </g>
      );
    case 'flag_usa':
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w} height={h} fill="#FFFFFF" />
          <rect x={x} y={y} width={w} height="2.4" fill="#B22234" />
          <rect x={x} y={y + 4.8} width={w} height="2.4" fill="#B22234" />
          <rect x={x} y={y + 9.6} width={w} height="2.4" fill="#B22234" />
          <rect x={x} y={y + 14.4} width={w} height="2.4" fill="#B22234" />
          <rect x={x} y={y} width="12" height="9.2" fill="#3C3B6E" />
          <circle cx={x + 4} cy={y + 3} r="0.8" fill="#FFFFFF" />
          <circle cx={x + 8} cy={y + 3} r="0.8" fill="#FFFFFF" />
          <circle cx={x + 6} cy={y + 6} r="0.8" fill="#FFFFFF" />
        </g>
      );
    case 'flag_algeria':
    default:
      return (
        <g clipPath={`url(#${uid}_shieldClip)`}>
          <rect x={x} y={y} width={w / 2} height={h} fill="#006233" />
          <rect x={x + w / 2} y={y} width={w / 2} height={h} fill="#FFFFFF" />
          <path
            d="M 52.0 82.6 A 4.0 4.0 0 1 0 52.0 89.9 A 3.2 3.2 0 1 1 52.0 82.6 Z"
            fill="#D21034"
          />
          <polygon points={starPoints(52.0, y + h / 2, 1.8, 0.75, 5)} fill="#D21034" />
        </g>
      );
  }
};

const FlagFrameArtwork: React.FC<{ artworkId: string; animated: boolean; uid: string }> = ({
  artworkId,
  animated,
  uid,
}) => {
  const theme = FLAG_THEMES[artworkId] || FLAG_THEMES.flag_syria;
  const [c1, c2, c3] = theme.ringColors;

  return (
    <div className="relative w-full h-full pointer-events-none select-none overflow-visible">
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
        <defs>
          <linearGradient id={`${uid}_goldGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="35%" stopColor="#F59E0B" />
            <stop offset="70%" stopColor="#FDE68A" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>

          <linearGradient id={`${uid}_goldLeaf`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FEF3C7" />
            <stop offset="50%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#92400E" />
          </linearGradient>

          <linearGradient id={`${uid}_ringFlagGrad`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={c1} />
            <stop offset="34%" stopColor={c1} />
            <stop offset="35%" stopColor={c2} />
            <stop offset="65%" stopColor={c2} />
            <stop offset="66%" stopColor={c3} />
            <stop offset="100%" stopColor={c3} />
          </linearGradient>

          <linearGradient id={`${uid}_glossSweep`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.65" />
            <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          {/* Ring Donut Clip (inner r=31.4 completely transparent, outer r=38.8) */}
          <mask id={`${uid}_ringMask`}>
            <rect x="0" y="0" width="100" height="100" fill="black" />
            <circle cx="50" cy="50" r="38.8" fill="white" />
            <circle cx="50" cy="50" r="31.5" fill="black" />
          </mask>

          <clipPath id={`${uid}_shieldClip`}>
            <rect x="37" y="78" width="26" height="16.5" rx="3.2" />
          </clipPath>

          <filter id={`${uid}_softGlow`} x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow dx="0" dy="0" stdDeviation="1.8" floodColor={theme.glowColor} />
          </filter>
        </defs>

        {/* Soft ambient aura ring */}
        <circle
          cx="50"
          cy="50"
          r="39.5"
          fill="none"
          stroke={theme.glowColor}
          strokeWidth="3"
          filter={`url(#${uid}_softGlow)`}
        />

        {/* Flag-colored silk ribbon ring with transparent center */}
        <g mask={`url(#${uid}_ringMask)`}>
          <circle cx="50" cy="50" r="39" fill={`url(#${uid}_ringFlagGrad)`} />
          {/* Saudi flag center white stripe shimmer accent */}
          {artworkId === 'flag_saudi' && (
            <circle
              cx="50"
              cy="50"
              r="35.3"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.32"
              strokeWidth="0.9"
              strokeDasharray="4 3"
            />
          )}
          {/* Special hoist accents inside the silk ring for triangle/hoist flags */}
          {(artworkId === 'flag_jordan' || artworkId === 'flag_palestine') && (
            <path d="M 10 20 L 42 50 L 10 80 Z" fill="#CE1126" opacity="0.92" />
          )}
          {artworkId === 'flag_uae' && (
            <rect x="10" y="10" width="12" height="80" fill="#EF3340" opacity="0.95" />
          )}
          {artworkId === 'flag_kuwait' && (
            <path d="M 10 22 L 24 38 L 24 62 L 10 78 Z" fill="#111827" opacity="0.95" />
          )}
          {artworkId === 'flag_algeria' && (
            <rect x="50" y="10" width="42" height="80" fill="#FFFFFF" opacity="0.95" />
          )}
          {artworkId === 'flag_qatar' && (
            <rect x="10" y="10" width="14" height="80" fill="#FFFFFF" opacity="0.95" />
          )}
          {/* Subtle highlight sheen over the ribbon */}
          <circle
            cx="50"
            cy="50"
            r="35.2"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.22"
            strokeWidth="1.2"
          />
        </g>

        {/* Inner & outer golden metallic bezels */}
        <circle
          cx="50"
          cy="50"
          r="31.5"
          fill="none"
          stroke={`url(#${uid}_goldGrad)`}
          strokeWidth="1.9"
        />
        <circle
          cx="50"
          cy="50"
          r="38.8"
          fill="none"
          stroke={`url(#${uid}_goldGrad)`}
          strokeWidth="1.7"
        />

        {/* Golden Laurel Wreath Branches framing left and right */}
        {[-1, 1].map((side) => (
          <g
            key={side}
            transform={side === 1 ? 'translate(100, 0) scale(-1, 1)' : undefined}
            fill={`url(#${uid}_goldLeaf)`}
            stroke="#78350F"
            strokeWidth="0.25"
          >
            {/* Left/Right curving laurel stem */}
            <path
              d="M 35 86 C 18 79, 8 64, 9 46 C 9.5 34, 14 23, 22 15"
              fill="none"
              stroke={`url(#${uid}_goldGrad)`}
              strokeWidth="1.25"
              strokeLinecap="round"
            />
            {[
              { cx: 29, cy: 84, rot: 25 },
              { cx: 22, cy: 79, rot: 36 },
              { cx: 16, cy: 72, rot: 48 },
              { cx: 12, cy: 64, rot: 62 },
              { cx: 9.5, cy: 55, rot: 78 },
              { cx: 9.2, cy: 46, rot: 95 },
              { cx: 11, cy: 37, rot: 112 },
              { cx: 14, cy: 29, rot: 128 },
              { cx: 18.5, cy: 21.5, rot: 142 },
            ].map((leaf, idx) => (
              <ellipse
                key={idx}
                cx={leaf.cx}
                cy={leaf.cy}
                rx="3.2"
                ry="1.5"
                transform={`rotate(${leaf.rot} ${leaf.cx} ${leaf.cy})`}
              />
            ))}
          </g>
        ))}

        {/* Top Crowned Jewel & National Star Crest */}
        <g>
          <path
            d="M 39 11.5 L 44.5 6.8 L 50 9.8 L 55.5 6.8 L 61 11.5 L 57.5 14.5 L 42.5 14.5 Z"
            fill={`url(#${uid}_goldGrad)`}
            stroke="#78350F"
            strokeWidth="0.45"
            strokeLinejoin="round"
          />
          <circle cx="50" cy="8.2" r="2.2" fill={c1 === '#FFFFFF' ? '#F59E0B' : c1} stroke="#FEF08A" strokeWidth="0.7" />
          <polygon points={starPoints(50, 11.8, 1.9, 0.8, 5)} fill="#FFFBEB" />
        </g>

        {/* Bottom Sculpted National Flag Shield */}
        <g filter={`url(#${uid}_softGlow)`}>
          <rect
            x="35.6"
            y="76.6"
            width="28.8"
            height="19.3"
            rx="4"
            fill={`url(#${uid}_goldGrad)`}
          />
          <MiniFlagShieldArtwork id={artworkId} uid={uid} />
          {/* Glossy shield bevel highlight */}
          <rect
            x="37"
            y="78"
            width="26"
            height="16.5"
            rx="3.2"
            fill="none"
            stroke="#FEF9C3"
            strokeOpacity="0.65"
            strokeWidth="0.6"
          />
          <path
            d="M 38.5 79.2 Q 50 77.6 61.5 79.2 L 61.5 82.2 Q 50 80.5 38.5 82.2 Z"
            fill="#FFFFFF"
            opacity="0.22"
          />
        </g>

        {/* Animated Sweeping Shimmer & Orbiting Stars */}
        {animated && (
          <g
            style={{ transformOrigin: '50px 50px', '--lion-dur': '8s' } as React.CSSProperties}
            className="lion-spin-cw"
          >
            <g mask={`url(#${uid}_ringMask)`}>
              <rect x="5" y="5" width="90" height="90" fill={`url(#${uid}_glossSweep)`} />
            </g>
            <polygon points={starPoints(50, 6.2, 2.3, 0.85, 4)} fill={theme.sparkleColor} opacity="0.95" />
            <polygon points={starPoints(91.5, 50, 2.0, 0.75, 4)} fill="#FFFBEB" opacity="0.85" />
          </g>
        )}
      </svg>

      {/* Twinkling animated corner sparkles */}
      {animated && (
        <>
          {[
            { top: '12%', left: '16%', delay: '0s' },
            { top: '12%', left: '84%', delay: '0.7s' },
            { top: '76%', left: '14%', delay: '1.4s' },
            { top: '76%', left: '86%', delay: '2.1s' },
          ].map((sp, i) => (
            <span
              key={i}
              style={{ top: sp.top, left: sp.left, backgroundColor: theme.sparkleColor, animationDelay: sp.delay }}
              className="absolute -ml-1 -mt-1 w-1.5 h-1.5 rounded-full shadow-[0_0_8px_rgba(253,230,138,0.95)] lion-sparkle-twinkle"
            />
          ))}
        </>
      )}
    </div>
  );
};

const LuxuryFrameArtwork: React.FC<{ artworkId: string; animated: boolean; uid: string }> = ({
  artworkId,
  animated,
  uid,
}) => {
  if (artworkId === 'luxury_lotus_moon') {
    return (
      <div className="relative w-full h-full pointer-events-none select-none overflow-visible">
        <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id={`${uid}_lotusGold`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <linearGradient id={`${uid}_lotusPearl`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FDF4FF" />
              <stop offset="50%" stopColor="#E9D5FF" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
            <mask id={`${uid}_lotusMask`}>
              <rect x="0" y="0" width="100" height="100" fill="black" />
              <circle cx="50" cy="50" r="39.5" fill="white" />
              <circle cx="50" cy="50" r="31.4" fill="black" />
            </mask>
          </defs>

          <g mask={`url(#${uid}_lotusMask)`}>
            <circle cx="50" cy="50" r="39.5" fill="#2E1065" />
            <circle
              cx="50"
              cy="50"
              r="35.5"
              fill="none"
              stroke={`url(#${uid}_lotusPearl)`}
              strokeWidth="6.2"
              strokeOpacity="0.88"
            />
          </g>

          <circle cx="50" cy="50" r="31.5" fill="none" stroke={`url(#${uid}_lotusGold)`} strokeWidth="2" />
          <circle cx="50" cy="50" r="39.2" fill="none" stroke={`url(#${uid}_lotusGold)`} strokeWidth="1.5" />

          {/* Glowing Crescent Moon Crest at Top */}
          <g>
            <circle cx="50" cy="11" r="6.5" fill={`url(#${uid}_lotusGold)`} />
            <circle cx="52.3" cy="9.6" r="5.3" fill="#2E1065" />
            <polygon points={starPoints(54.5, 10.5, 2.2, 0.85, 4)} fill="#FEF08A" />
          </g>

          {/* Bottom Lotus Blossom */}
          <g transform="translate(50 86.5)">
            <path d="M 0 -7 C 4 -3, 4 3, 0 6 C -4 3, -4 -3, 0 -7 Z" fill="#FDE68A" stroke="#92400E" strokeWidth="0.4" />
            <path d="M -2 -4 C -7 -5, -10 1, -5 5 C -2 4, -1 0, -2 -4 Z" fill={`url(#${uid}_lotusPearl)`} stroke="#7E22CE" strokeWidth="0.35" />
            <path d="M 2 -4 C 7 -5, 10 1, 5 5 C 2 4, 1 0, 2 -4 Z" fill={`url(#${uid}_lotusPearl)`} stroke="#7E22CE" strokeWidth="0.35" />
            <path d="M -5 -1 C -12 -1, -14 4, -8 6 C -5 6, -4 2, -5 -1 Z" fill={`url(#${uid}_lotusGold)`} />
            <path d="M 5 -1 C 12 -1, 14 4, 8 6 C 5 6, 4 2, 5 -1 Z" fill={`url(#${uid}_lotusGold)`} />
          </g>

          {animated && (
            <g
              style={{ transformOrigin: '50px 50px', '--lion-dur': '11s' } as React.CSSProperties}
              className="lion-spin-cw"
            >
              <circle cx="50" cy="14" r="1.4" fill="#FEF08A" />
              <circle cx="86" cy="50" r="1.3" fill="#E9D5FF" />
              <circle cx="14" cy="50" r="1.3" fill="#FDE68A" />
            </g>
          )}
        </svg>
      </div>
    );
  }

  if (artworkId === 'luxury_damask_rose') {
    return (
      <div className="relative w-full h-full pointer-events-none select-none overflow-visible">
        <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id={`${uid}_roseGold`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="50%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#92400E" />
            </linearGradient>
            <radialGradient id={`${uid}_rosePetal`} cx="45%" cy="40%" r="60%">
              <stop offset="0%" stopColor="#FB7185" />
              <stop offset="55%" stopColor="#E11D48" />
              <stop offset="100%" stopColor="#881337" />
            </radialGradient>
            <mask id={`${uid}_roseMask`}>
              <rect x="0" y="0" width="100" height="100" fill="black" />
              <circle cx="50" cy="50" r="39.2" fill="white" />
              <circle cx="50" cy="50" r="31.4" fill="black" />
            </mask>
          </defs>

          <g mask={`url(#${uid}_roseMask)`}>
            <circle cx="50" cy="50" r="39.5" fill="#4C0519" />
            <circle cx="50" cy="50" r="35.3" fill="none" stroke="#BE123C" strokeWidth="5.8" strokeOpacity="0.85" />
          </g>

          <circle cx="50" cy="50" r="31.5" fill="none" stroke={`url(#${uid}_roseGold)`} strokeWidth="2.1" />
          <circle cx="50" cy="50" r="39.2" fill="none" stroke={`url(#${uid}_roseGold)`} strokeWidth="1.6" />

          {/* Sculpted Damask Roses */}
          {[
            { cx: 50, cy: 11.5, s: 1.05 },
            { cx: 19, cy: 76, s: 0.92 },
            { cx: 81, cy: 76, s: 0.92 },
          ].map((rose, i) => (
            <g key={i} transform={`translate(${rose.cx} ${rose.cy}) scale(${rose.s})`}>
              <ellipse cx="-6.5" cy="1.5" rx="4.5" ry="2.1" transform="rotate(-25 -6.5 1.5)" fill="#059669" />
              <ellipse cx="6.5" cy="1.5" rx="4.5" ry="2.1" transform="rotate(25 6.5 1.5)" fill="#10B981" />
              <circle cx="0" cy="0" r="5.6" fill={`url(#${uid}_rosePetal)`} stroke="#FDE68A" strokeWidth="0.6" />
              <path d="M -3 -1 C -1 -4, 3 -3, 2 1 C 1 3, -3 2, -1 -1" fill="none" stroke="#FFE4E6" strokeWidth="0.9" strokeLinecap="round" />
            </g>
          ))}

          {/* Bottom Ruby Medallion */}
          <g transform="translate(50 87.5)">
            <polygon points="0,-5.5 6.5,0 0,5.5 -6.5,0" fill={`url(#${uid}_roseGold)`} />
            <polygon points="0,-3.5 4.2,0 0,3.5 -4.2,0" fill="#E11D48" />
          </g>

          {animated && (
            <g className="lion-opacity-pulse">
              <polygon points={starPoints(20, 23, 2.2, 0.8, 4)} fill="#FECDD3" />
              <polygon points={starPoints(80, 23, 2.2, 0.8, 4)} fill="#FDE68A" />
              <polygon points={starPoints(50, 87.5, 2.0, 0.75, 4)} fill="#FFF1F2" />
            </g>
          )}
        </svg>
      </div>
    );
  }

  if (artworkId === 'luxury_aurora_prism') {
    return (
      <div className="relative w-full h-full pointer-events-none select-none overflow-visible">
        <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id={`${uid}_auroraGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#22D3EE" />
              <stop offset="35%" stopColor="#34D399" />
              <stop offset="70%" stopColor="#A855F7" />
              <stop offset="100%" stopColor="#38BDF8" />
            </linearGradient>
            <mask id={`${uid}_auroraMask`}>
              <rect x="0" y="0" width="100" height="100" fill="black" />
              <circle cx="50" cy="50" r="39.2" fill="white" />
              <circle cx="50" cy="50" r="31.4" fill="black" />
            </mask>
          </defs>

          <g mask={`url(#${uid}_auroraMask)`}>
            <circle cx="50" cy="50" r="39.5" fill={`url(#${uid}_auroraGrad)`} />
          </g>

          <circle cx="50" cy="50" r="31.5" fill="none" stroke="#E0F2FE" strokeWidth="1.7" />
          <circle cx="50" cy="50" r="39.2" fill="none" stroke="#A5F3FC" strokeWidth="1.4" strokeOpacity="0.85" />

          {/* Rotating Crystal Prism Shards */}
          <g
            style={{ transformOrigin: '50px 50px', '--lion-dur': '10s' } as React.CSSProperties}
            className={animated ? 'lion-spin-cw' : undefined}
          >
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 50 50)`}>
                <polygon
                  points="50,5.2 53.2,11.2 50,14.8 46.8,11.2"
                  fill={deg % 120 === 0 ? '#67E8F9' : '#D8B4FE'}
                  stroke="#FFFFFF"
                  strokeWidth="0.6"
                />
              </g>
            ))}
          </g>

          {/* Top & Bottom Starlight Prisms */}
          <polygon points={starPoints(50, 9.5, 4.2, 1.4, 4)} fill="#FFFFFF" />
          <polygon points={starPoints(50, 90.5, 3.8, 1.3, 4)} fill="#A5F3FC" />
        </svg>
      </div>
    );
  }

  // luxury_arabian_turquoise
  return (
    <div className="relative w-full h-full pointer-events-none select-none overflow-visible">
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
        <defs>
          <linearGradient id={`${uid}_arabGold`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="45%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#92400E" />
          </linearGradient>
          <radialGradient id={`${uid}_turqGem`} cx="35%" cy="30%" r="65%">
            <stop offset="0%" stopColor="#A5F3FC" />
            <stop offset="55%" stopColor="#06B6D4" />
            <stop offset="100%" stopColor="#0E7490" />
          </radialGradient>
          <mask id={`${uid}_arabMask`}>
            <rect x="0" y="0" width="100" height="100" fill="black" />
            <circle cx="50" cy="50" r="39.5" fill="white" />
            <circle cx="50" cy="50" r="31.4" fill="black" />
          </mask>
        </defs>

        <g mask={`url(#${uid}_arabMask)`}>
          <circle cx="50" cy="50" r="39.5" fill="#083344" />
          <circle cx="50" cy="50" r="35.4" fill="none" stroke={`url(#${uid}_arabGold)`} strokeWidth="6.2" strokeOpacity="0.92" />
          <circle cx="50" cy="50" r="35.4" fill="none" stroke="#06B6D4" strokeWidth="2.4" strokeDasharray="3.2 2.8" />
        </g>

        <circle cx="50" cy="50" r="31.5" fill="none" stroke={`url(#${uid}_arabGold)`} strokeWidth="2.0" />
        <circle cx="50" cy="50" r="39.4" fill="none" stroke={`url(#${uid}_arabGold)`} strokeWidth="1.6" />

        {/* Arabian Octagram Filigree Gems */}
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <g key={deg} transform={`rotate(${deg} 50 50)`}>
            <circle cx="50" cy="11.2" r="2.7" fill={`url(#${uid}_arabGold)`} />
            <circle cx="50" cy="11.2" r="1.9" fill={`url(#${uid}_turqGem)`} />
          </g>
        ))}

        {/* Top Arabian Lantern Crown Gem */}
        <g transform="translate(50 9.5)">
          <polygon points="0,-5.5 4.8,0 0,5.5 -4.8,0" fill={`url(#${uid}_arabGold)`} stroke="#78350F" strokeWidth="0.4" />
          <polygon points="0,-3.5 3,0 0,3.5 -3,0" fill={`url(#${uid}_turqGem)`} />
        </g>

        {/* Bottom Filigree Medallion */}
        <g transform="translate(50 88.5)">
          <rect x="-5.5" y="-5.5" width="11" height="11" rx="2" fill={`url(#${uid}_arabGold)`} transform="rotate(45)" />
          <circle cx="0" cy="0" r="3.4" fill={`url(#${uid}_turqGem)`} stroke="#FEF08A" strokeWidth="0.6" />
        </g>

        {animated && (
          <g
            style={{ transformOrigin: '50px 50px', '--lion-dur': '12s' } as React.CSSProperties}
            className="lion-spin-ccw"
          >
            <polygon points={starPoints(50, 5.2, 2.3, 0.85, 4)} fill="#A5F3FC" />
            <polygon points={starPoints(50, 94.8, 2.3, 0.85, 4)} fill="#FEF08A" />
          </g>
        )}
      </svg>
    </div>
  );
};

interface StaffFrameStyle {
  isSuper: boolean;
  label: string;
  outerRing: [string, string, string];
  bezel: [string, string];
  accent: string;
  gem: string;
  wingColor: string;
}

const STAFF_FRAME_STYLES: Record<string, StaffFrameStyle> = {
  staff_admin_azure: {
    isSuper: false,
    label: 'ADMIN',
    outerRing: ['#0EA5E9', '#2563EB', '#0F172A'],
    bezel: ['#E0F2FE', '#38BDF8'],
    accent: '#7DD3FC',
    gem: '#38BDF8',
    wingColor: '#BAE6FD',
  },
  staff_admin_obsidian: {
    isSuper: false,
    label: 'ADMIN',
    outerRing: ['#1E1B4B', '#111827', '#090D16'],
    bezel: ['#FEF08A', '#D97706'],
    accent: '#FBBF24',
    gem: '#F59E0B',
    wingColor: '#FDE68A',
  },
  staff_admin_emerald: {
    isSuper: false,
    label: 'ADMIN',
    outerRing: ['#059669', '#065F46', '#022C22'],
    bezel: ['#FDE68A', '#10B981'],
    accent: '#6EE7B7',
    gem: '#34D399',
    wingColor: '#A7F3D0',
  },
  staff_super_sovereign: {
    isSuper: true,
    label: 'SUPER ADMIN',
    outerRing: ['#7C3AED', '#4C1D95', '#2E1065'],
    bezel: ['#FEF08A', '#F59E0B'],
    accent: '#E879F9',
    gem: '#C084FC',
    wingColor: '#FDE68A',
  },
  staff_super_imperial: {
    isSuper: true,
    label: 'SUPER ADMIN',
    outerRing: ['#BE123C', '#881337', '#450A0A'],
    bezel: ['#FEF3C7', '#F59E0B'],
    accent: '#FDA4AF',
    gem: '#F43F5E',
    wingColor: '#FDE047',
  },
  staff_super_celestial: {
    isSuper: true,
    label: 'SUPER ADMIN',
    outerRing: ['#0284C7', '#4338CA', '#0F172A'],
    bezel: ['#A5F3FC', '#C084FC'],
    accent: '#67E8F9',
    gem: '#22D3EE',
    wingColor: '#E0F2FE',
  },
};

const StaffFrameArtwork: React.FC<{ artworkId: string; animated: boolean; uid: string }> = ({
  artworkId,
  animated,
  uid,
}) => {
  const cfg = STAFF_FRAME_STYLES[artworkId] || STAFF_FRAME_STYLES.staff_admin_azure;

  return (
    <div className="relative w-full h-full pointer-events-none select-none overflow-visible">
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
        <defs>
          <linearGradient id={`${uid}_staffRing`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={cfg.outerRing[0]} />
            <stop offset="52%" stopColor={cfg.outerRing[1]} />
            <stop offset="100%" stopColor={cfg.outerRing[2]} />
          </linearGradient>
          <linearGradient id={`${uid}_staffBezel`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={cfg.bezel[0]} />
            <stop offset="50%" stopColor={cfg.bezel[1]} />
            <stop offset="100%" stopColor={cfg.bezel[0]} />
          </linearGradient>
          <mask id={`${uid}_staffMask`}>
            <rect x="0" y="0" width="100" height="100" fill="black" />
            <circle cx="50" cy="50" r="39.5" fill="white" />
            <circle cx="50" cy="50" r="31.3" fill="black" />
          </mask>
        </defs>

        {/* Outer glowing halo */}
        <circle
          cx="50"
          cy="50"
          r="40.5"
          fill="none"
          stroke={cfg.accent}
          strokeOpacity="0.45"
          strokeWidth="2.4"
        />

        {/* Metallic Armored Donut Ring */}
        <g mask={`url(#${uid}_staffMask)`}>
          <circle cx="50" cy="50" r="39.5" fill={`url(#${uid}_staffRing)`} />
          <circle
            cx="50"
            cy="50"
            r="35.4"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.22"
            strokeWidth="1.2"
            strokeDasharray="5 3"
          />
        </g>

        <circle cx="50" cy="50" r="31.5" fill="none" stroke={`url(#${uid}_staffBezel)`} strokeWidth="2.1" />
        <circle cx="50" cy="50" r="39.4" fill="none" stroke={`url(#${uid}_staffBezel)`} strokeWidth="1.6" />

        {/* Wings for Super Admin (or sleek shields for Admin) */}
        {[-1, 1].map((side) => (
          <g
            key={side}
            transform={side === 1 ? 'translate(100, 0) scale(-1, 1)' : undefined}
          >
            {cfg.isSuper ? (
              <g fill={cfg.wingColor} stroke="#78350F" strokeWidth="0.35">
                <path d="M 15 35 C 5 28, 2 38, 10 44 C 4 46, 5 55, 13 56 C 8 60, 10 68, 19 67 L 23 50 Z" opacity="0.95" />
                <path d="M 17 41 C 10 39, 9 47, 15 51 L 19 46 Z" fill={cfg.gem} opacity="0.85" />
              </g>
            ) : (
              <g fill={`url(#${uid}_staffBezel)`} opacity="0.92">
                <polygon points="10.5,46 15.5,42 15.5,58 10.5,54" />
                <circle cx="13.2" cy="50" r="1.4" fill={cfg.gem} />
              </g>
            )}
          </g>
        ))}

        {/* Top Crest / Sovereign Crown */}
        <g>
          {cfg.isSuper ? (
            <g>
              <path
                d="M 35 12.5 L 40.5 4.8 L 46.2 9.5 L 50 3.2 L 53.8 9.5 L 59.5 4.8 L 65 12.5 L 60.5 16 L 39.5 16 Z"
                fill={`url(#${uid}_staffBezel)`}
                stroke="#78350F"
                strokeWidth="0.5"
                strokeLinejoin="round"
              />
              <circle cx="50" cy="8.5" r="2.2" fill={cfg.gem} stroke="#FFFFFF" strokeWidth="0.5" />
              <circle cx="40.5" cy="10.2" r="1.3" fill={cfg.accent} />
              <circle cx="59.5" cy="10.2" r="1.3" fill={cfg.accent} />
            </g>
          ) : (
            <g>
              <path
                d="M 41 11.5 L 50 4.5 L 59 11.5 L 55 15.5 L 45 15.5 Z"
                fill={`url(#${uid}_staffBezel)`}
                stroke="#0F172A"
                strokeWidth="0.45"
                strokeLinejoin="round"
              />
              <polygon points={starPoints(50, 10.2, 2.5, 1.0, 4)} fill={cfg.gem} />
            </g>
          )}
        </g>

        {/* Bottom Sculpted Rank Plaque */}
        <g>
          <rect
            x={cfg.isSuper ? 26 : 31}
            y="78.5"
            width={cfg.isSuper ? 48 : 38}
            height="14.5"
            rx="7.25"
            fill={`url(#${uid}_staffRing)`}
            stroke={`url(#${uid}_staffBezel)`}
            strokeWidth="1.5"
          />
          <text
            x="50"
            y="87.6"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize={cfg.isSuper ? '6.1' : '7.1'}
            fontWeight="900"
            letterSpacing="0.55"
            style={{ fontFamily: 'system-ui, sans-serif' }}
          >
            {cfg.label}
          </text>
        </g>

        {/* Rotating Sparkle Orbit */}
        {animated && (
          <g
            style={{ transformOrigin: '50px 50px', '--lion-dur': cfg.isSuper ? '7.5s' : '10s' } as React.CSSProperties}
            className="lion-spin-cw"
          >
            <polygon points={starPoints(50, 10.8, 2.2, 0.85, 4)} fill="#FFFFFF" opacity="0.95" />
            <polygon points={starPoints(89.5, 50, 2.0, 0.75, 4)} fill={cfg.accent} opacity="0.9" />
            {cfg.isSuper && <polygon points={starPoints(10.5, 50, 2.0, 0.75, 4)} fill="#FEF08A" opacity="0.9" />}
          </g>
        )}
      </svg>
    </div>
  );
};

export const CustomFrameArtwork: React.FC<CustomFrameArtworkProps> = React.memo(({
  artworkId,
  animated = true,
}) => {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');

  if (artworkId.startsWith('flag_')) {
    return <FlagFrameArtwork artworkId={artworkId} animated={animated} uid={uid} />;
  }

  if (artworkId.startsWith('staff_')) {
    return <StaffFrameArtwork artworkId={artworkId} animated={animated} uid={uid} />;
  }

  return <LuxuryFrameArtwork artworkId={artworkId} animated={animated} uid={uid} />;
});
