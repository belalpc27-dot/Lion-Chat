import React, { useId } from 'react';
import { getLocalizedCountryName, useAppI18n } from '../utils/i18n.tsx';

export type SupportedCountryCode =
  | 'SA'
  | 'AE'
  | 'QA'
  | 'KW'
  | 'OM'
  | 'BH'
  | 'IQ'
  | 'EG'
  | 'JO'
  | 'SY'
  | 'LB'
  | 'PS'
  | 'YE'
  | 'DZ'
  | 'MA'
  | 'TN'
  | 'LY'
  | 'SD'
  | 'SO'
  | 'TR'
  | 'PK'
  | 'IN'
  | 'BD'
  | 'ID'
  | 'PH'
  | 'MY'
  | 'IR'
  | 'DE'
  | 'US';

interface CountryMeta {
  code: SupportedCountryCode;
  emoji: string;
  title: string;
  aliases: string[];
}

const COUNTRY_REGISTRY: CountryMeta[] = [
  {
    code: 'SY',
    emoji: '🇸🇾',
    title: 'سوريا',
    aliases: ['سوريا', 'سورية', 'الجمهورية العربية السورية', 'syria'],
  },
  {
    code: 'SA',
    emoji: '🇸🇦',
    title: 'السعودية',
    aliases: ['السعودية', 'المملكة العربية السعودية', 'saudi', 'ksa'],
  },
  {
    code: 'AE',
    emoji: '🇦🇪',
    title: 'الإمارات',
    aliases: ['الإمارات', 'الامارات', 'الإمارات العربية المتحدة', 'uae', 'emirates'],
  },
  {
    code: 'QA',
    emoji: '🇶🇦',
    title: 'قطر',
    aliases: ['قطر', 'qatar'],
  },
  {
    code: 'KW',
    emoji: '🇰🇼',
    title: 'الكويت',
    aliases: ['الكويت', 'kuwait'],
  },
  {
    code: 'OM',
    emoji: '🇴🇲',
    title: 'عمان',
    aliases: ['عمان', 'عُمان', 'سلطنة عمان', 'oman'],
  },
  {
    code: 'BH',
    emoji: '🇧🇭',
    title: 'البحرين',
    aliases: ['البحرين', 'bahrain'],
  },
  {
    code: 'IQ',
    emoji: '🇮🇶',
    title: 'العراق',
    aliases: ['العراق', 'iraq'],
  },
  {
    code: 'EG',
    emoji: '🇪🇬',
    title: 'مصر',
    aliases: ['مصر', 'جمهورية مصر العربية', 'egypt'],
  },
  {
    code: 'JO',
    emoji: '🇯🇴',
    title: 'الأردن',
    aliases: ['الأردن', 'الاردن', 'jordan'],
  },
  {
    code: 'LB',
    emoji: '🇱🇧',
    title: 'لبنان',
    aliases: ['لبنان', 'lebanon'],
  },
  {
    code: 'PS',
    emoji: '🇵🇸',
    title: 'فلسطين',
    aliases: ['فلسطين', 'palestine'],
  },
  {
    code: 'YE',
    emoji: '🇾🇪',
    title: 'اليمن',
    aliases: ['اليمن', 'yemen'],
  },
  {
    code: 'DZ',
    emoji: '🇩🇿',
    title: 'الجزائر',
    aliases: ['الجزائر', 'الجزاير', 'algeria'],
  },
  {
    code: 'MA',
    emoji: '🇲🇦',
    title: 'المغرب',
    aliases: ['المغرب', 'morocco'],
  },
  {
    code: 'TN',
    emoji: '🇹🇳',
    title: 'تونس',
    aliases: ['تونس', 'tunisia'],
  },
  {
    code: 'LY',
    emoji: '🇱🇾',
    title: 'ليبيا',
    aliases: ['ليبيا', 'libya'],
  },
  {
    code: 'SD',
    emoji: '🇸🇩',
    title: 'السودان',
    aliases: ['السودان', 'sudan'],
  },
  {
    code: 'SO',
    emoji: '🇸🇴',
    title: 'الصومال',
    aliases: ['الصومال', 'somalia'],
  },
  {
    code: 'TR',
    emoji: '🇹🇷',
    title: 'تركيا',
    aliases: ['تركيا', 'turkey', 'turkiye'],
  },
  {
    code: 'PK',
    emoji: '🇵🇰',
    title: 'باكستان',
    aliases: ['باكستان', 'pakistan'],
  },
  {
    code: 'IN',
    emoji: '🇮🇳',
    title: 'الهند',
    aliases: ['الهند', 'india'],
  },
  {
    code: 'BD',
    emoji: '🇧🇩',
    title: 'بنغلادش',
    aliases: ['بنغلادش', 'بنغلاديش', 'بنجلادش', 'bangladesh'],
  },
  {
    code: 'ID',
    emoji: '🇮🇩',
    title: 'إندونيسيا',
    aliases: ['إندونيسيا', 'اندونيسيا', 'indonesia'],
  },
  {
    code: 'PH',
    emoji: '🇵🇭',
    title: 'الفلبين',
    aliases: ['الفلبين', 'philippines'],
  },
  {
    code: 'MY',
    emoji: '🇲🇾',
    title: 'ماليزيا',
    aliases: ['ماليزيا', 'malaysia'],
  },
  {
    code: 'IR',
    emoji: '🇮🇷',
    title: 'إيران',
    aliases: ['إيران', 'ايران', 'iran'],
  },
  {
    code: 'DE',
    emoji: '🇩🇪',
    title: 'ألمانيا',
    aliases: ['ألمانيا', 'المانيا', 'germany'],
  },
  {
    code: 'US',
    emoji: '🇺🇸',
    title: 'أمريكا',
    aliases: ['أمريكا', 'امريكا', 'الولايات المتحدة', 'usa', 'united states'],
  },
];

const EMOJI_TO_COUNTRY = new Map<string, CountryMeta>(
  COUNTRY_REGISTRY.map((entry) => [entry.emoji, entry])
);

const CODE_TO_COUNTRY = new Map<SupportedCountryCode, CountryMeta>(
  COUNTRY_REGISTRY.map((entry) => [entry.code, entry])
);

const ALL_FLAG_EMOJIS_REGEX = new RegExp(
  `(${COUNTRY_REGISTRY.map((c) => c.emoji).join('|')})`,
  'gu'
);

const ANY_REGIONAL_INDICATOR_REGEX = /[\u{1F1E6}-\u{1F1FF}]{2}/gu;

/**
 * Resolves a country code from any country label, flag emoji, or ISO code.
 */
export function resolveCountryCode(raw?: string | null): SupportedCountryCode | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  for (const entry of COUNTRY_REGISTRY) {
    if (trimmed.includes(entry.emoji)) {
      return entry.code;
    }
  }

  const upper = trimmed.toUpperCase();
  if (CODE_TO_COUNTRY.has(upper as SupportedCountryCode)) {
    return upper as SupportedCountryCode;
  }

  const lower = trimmed.toLowerCase();
  for (const entry of COUNTRY_REGISTRY) {
    for (const alias of entry.aliases) {
      if (lower.includes(alias.toLowerCase())) {
        return entry.code;
      }
    }
  }

  return null;
}

/**
 * Checks if a country string, flag token, or label represents Syria.
 */
export function isSyriaCountryValue(raw?: string | null): boolean {
  return resolveCountryCode(raw) === 'SY';
}

/**
 * Strips any Unicode flag emojis from a country display string.
 */
export function stripCountryFlagEmojis(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw.replace(ANY_REGIONAL_INDICATOR_REGEX, '').trim();
}

/**
 * Computes polygon points for a crisp multi-pointed star.
 */
function buildStar(cx: number, cy: number, outerR: number, innerR: number, points = 5): string {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`);
  }
  return pts.join(' ');
}

const SY_STAR_LEFT = buildStar(7.6, 10, 2.05, 0.84, 5);
const SY_STAR_MID = buildStar(15, 10, 2.05, 0.84, 5);
const SY_STAR_RIGHT = buildStar(22.4, 10, 2.05, 0.84, 5);
const JO_STAR_WHITE = buildStar(4.7, 10, 1.9, 0.82, 7);
const DZ_STAR_RED = buildStar(17.2, 10, 1.95, 0.78, 5);
const TN_STAR_RED = buildStar(16.6, 10, 1.55, 0.62, 5);
const LY_STAR_WHITE = buildStar(16.6, 10, 1.35, 0.54, 5);
const SO_STAR_WHITE = buildStar(15, 10, 4.6, 1.85, 5);
const TR_STAR_WHITE = buildStar(18.6, 10, 2.2, 0.88, 5);
const PK_STAR_WHITE = buildStar(21.1, 10, 1.9, 0.76, 5);
const MY_STAR_GOLD = buildStar(9.6, 5.5, 2.0, 0.85, 7);

const FlagGraphicInner: React.FC<{ code: SupportedCountryCode }> = ({ code }) => {
  switch (code) {
    case 'SY':
      return (
        <>
          <rect x="0" y="0" width="30" height="6.85" fill="#007A3D" />
          <rect x="0" y="6.6" width="30" height="6.85" fill="#FFFFFF" />
          <rect x="0" y="13.2" width="30" height="6.8" fill="#111827" />
          <polygon points={SY_STAR_LEFT} fill="#CE1126" />
          <polygon points={SY_STAR_MID} fill="#CE1126" />
          <polygon points={SY_STAR_RIGHT} fill="#CE1126" />
        </>
      );

    case 'SA':
      return (
        <>
          <rect x="0" y="0" width="30" height="20" fill="#006C35" />
          {/* Crisp Arabic Shahada calligraphy motif */}
          <path
            d="M6.6 8.3 Q9.3 5.9 11.7 8.1 T16.8 7.8 T23.2 8.2 M8.2 10.6 L21.8 10.6"
            stroke="#FFFFFF"
            strokeWidth="1.25"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="10.7" cy="6.2" r="0.65" fill="#FFFFFF" />
          <circle cx="18.9" cy="6.1" r="0.65" fill="#FFFFFF" />
          {/* White sword beneath */}
          <path d="M7.2 14.3 L21.2 14.3 L22.9 13.55 L21.2 15.05 L7.2 15.05 Z" fill="#FFFFFF" />
          <rect x="19.6" y="12.9" width="0.95" height="3.5" rx="0.35" fill="#FFFFFF" />
        </>
      );

    case 'AE':
      return (
        <>
          <rect x="7.3" y="0" width="22.7" height="6.85" fill="#00732F" />
          <rect x="7.3" y="6.6" width="22.7" height="6.85" fill="#FFFFFF" />
          <rect x="7.3" y="13.2" width="22.7" height="6.8" fill="#111827" />
          <rect x="0" y="0" width="7.6" height="20" fill="#FF0000" />
        </>
      );

    case 'QA':
      return (
        <>
          <rect x="0" y="0" width="30" height="20" fill="#8D1B3D" />
          <polygon
            points="0,0 8.5,0 11.3,1.11 8.5,2.22 11.3,3.33 8.5,4.44 11.3,5.56 8.5,6.67 11.3,7.78 8.5,8.89 11.3,10 8.5,11.11 11.3,12.22 8.5,13.33 11.3,14.44 8.5,15.56 11.3,16.67 8.5,17.78 11.3,18.89 8.5,20 0,20"
            fill="#FFFFFF"
          />
        </>
      );

    case 'KW':
      return (
        <>
          <rect x="0" y="0" width="30" height="6.85" fill="#007A3D" />
          <rect x="0" y="6.6" width="30" height="6.85" fill="#FFFFFF" />
          <rect x="0" y="13.2" width="30" height="6.8" fill="#CE1126" />
          <polygon points="0,0 8.6,6.67 8.6,13.33 0,20" fill="#111827" />
        </>
      );

    case 'OM':
      return (
        <>
          <rect x="8.5" y="0" width="21.5" height="6.85" fill="#FFFFFF" />
          <rect x="8.5" y="6.6" width="21.5" height="6.85" fill="#DB161B" />
          <rect x="8.5" y="13.2" width="21.5" height="6.8" fill="#008000" />
          <rect x="0" y="0" width="8.8" height="20" fill="#DB161B" />
          {/* Khanjar & crossed swords emblem */}
          <path
            d="M2.6 3.5 L6.2 6.9 M6.2 3.5 L2.6 6.9 M4.4 2.8 L4.4 7.3"
            stroke="#FFFFFF"
            strokeWidth="0.95"
            strokeLinecap="round"
            fill="none"
          />
        </>
      );

    case 'BH':
      return (
        <>
          <rect x="0" y="0" width="30" height="20" fill="#CE1126" />
          <polygon
            points="0,0 7.9,0 11.4,2 7.9,4 11.4,6 7.9,8 11.4,10 7.9,12 11.4,14 7.9,16 11.4,18 7.9,20 0,20"
            fill="#FFFFFF"
          />
        </>
      );

    case 'IQ':
      return (
        <>
          <rect x="0" y="0" width="30" height="6.85" fill="#CE1126" />
          <rect x="0" y="6.6" width="30" height="6.85" fill="#FFFFFF" />
          <rect x="0" y="13.2" width="30" height="6.8" fill="#111827" />
          {/* Green Kufic Allahu Akbar motif */}
          <path
            d="M8.7 11.5 L8.7 8.8 L10.7 8.8 L10.7 11.5 M13.1 11.5 L13.1 8.5 L17.0 8.5 L17.0 11.5 M19.3 11.5 L19.3 8.8 L21.4 8.8 L21.4 11.5"
            stroke="#007A3D"
            strokeWidth="1.2"
            strokeLinecap="round"
            fill="none"
          />
        </>
      );

    case 'EG':
      return (
        <>
          <rect x="0" y="0" width="30" height="6.85" fill="#CE1126" />
          <rect x="0" y="6.6" width="30" height="6.85" fill="#FFFFFF" />
          <rect x="0" y="13.2" width="30" height="6.8" fill="#111827" />
          {/* Golden Eagle of Saladin */}
          <path
            d="M15 7.4 L16.3 8.8 L18.0 8.6 L16.9 11.5 L15 12.6 L13.1 11.5 L12.0 8.6 L13.7 8.8 Z"
            fill="#C09300"
          />
        </>
      );

    case 'JO':
      return (
        <>
          <rect x="0" y="0" width="30" height="6.85" fill="#111827" />
          <rect x="0" y="6.6" width="30" height="6.85" fill="#FFFFFF" />
          <rect x="0" y="13.2" width="30" height="6.8" fill="#007A3D" />
          <polygon points="0,0 13.8,10 0,20" fill="#CE1126" />
          <polygon points={JO_STAR_WHITE} fill="#FFFFFF" />
        </>
      );

    case 'LB':
      return (
        <>
          <rect x="0" y="0" width="30" height="5.2" fill="#EE161F" />
          <rect x="0" y="4.9" width="30" height="10.2" fill="#FFFFFF" />
          <rect x="0" y="14.8" width="30" height="5.2" fill="#EE161F" />
          {/* Green Cedar tree */}
          <path
            d="M15 5.6 L12.1 8.8 L13.2 8.8 L11.0 11.3 L12.6 11.3 L10.4 13.5 L14.0 13.5 L14.0 14.6 L16.0 14.6 L16.0 13.5 L19.6 13.5 L17.4 11.3 L19.0 11.3 L16.8 8.8 L17.9 8.8 Z"
            fill="#00A651"
          />
        </>
      );

    case 'PS':
      return (
        <>
          <rect x="0" y="0" width="30" height="6.85" fill="#111827" />
          <rect x="0" y="6.6" width="30" height="6.85" fill="#FFFFFF" />
          <rect x="0" y="13.2" width="30" height="6.8" fill="#007A3D" />
          <polygon points="0,0 13.5,10 0,20" fill="#EE2A35" />
        </>
      );

    case 'YE':
      return (
        <>
          <rect x="0" y="0" width="30" height="6.85" fill="#CE1126" />
          <rect x="0" y="6.6" width="30" height="6.85" fill="#FFFFFF" />
          <rect x="0" y="13.2" width="30" height="6.8" fill="#111827" />
        </>
      );

    case 'DZ':
      return (
        <>
          <rect x="0" y="0" width="15.2" height="20" fill="#006233" />
          <rect x="15" y="0" width="15" height="20" fill="#FFFFFF" />
          <path
            d="M 18.86 7.69 A 4.5 4.5 0 1 0 18.86 12.31 A 3.6 3.6 0 1 1 18.86 7.69 Z"
            fill="#D21034"
          />
          <polygon points={DZ_STAR_RED} fill="#D21034" />
        </>
      );

    case 'MA':
      return (
        <>
          <rect x="0" y="0" width="30" height="20" fill="#C1272D" />
          <path
            d="M 15 5.4 L 17.7 13.7 L 10.6 8.6 L 19.4 8.6 L 12.3 13.7 Z"
            fill="none"
            stroke="#006233"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
        </>
      );

    case 'TN':
      return (
        <>
          <rect x="0" y="0" width="30" height="20" fill="#E70013" />
          <circle cx="15" cy="10" r="5.4" fill="#FFFFFF" />
          <path
            d="M 17.98 7.98 A 3.6 3.6 0 1 0 17.98 12.02 A 2.9 2.9 0 1 1 17.98 7.98 Z"
            fill="#E70013"
          />
          <polygon points={TN_STAR_RED} fill="#E70013" />
        </>
      );

    case 'LY':
      return (
        <>
          <rect x="0" y="0" width="30" height="5.2" fill="#E70013" />
          <rect x="0" y="4.9" width="30" height="10.2" fill="#111827" />
          <rect x="0" y="14.8" width="30" height="5.2" fill="#239E46" />
          <path
            d="M 17.15 8.10 A 3.1 3.1 0 1 0 17.15 11.90 A 2.55 2.55 0 1 1 17.15 8.10 Z"
            fill="#FFFFFF"
          />
          <polygon points={LY_STAR_WHITE} fill="#FFFFFF" />
        </>
      );

    case 'SD':
      return (
        <>
          <rect x="0" y="0" width="30" height="6.85" fill="#D21034" />
          <rect x="0" y="6.6" width="30" height="6.85" fill="#FFFFFF" />
          <rect x="0" y="13.2" width="30" height="6.8" fill="#111827" />
          <polygon points="0,0 13.5,10 0,20" fill="#007229" />
        </>
      );

    case 'SO':
      return (
        <>
          <rect x="0" y="0" width="30" height="20" fill="#4189DD" />
          <polygon points={SO_STAR_WHITE} fill="#FFFFFF" />
        </>
      );

    case 'TR':
      return (
        <>
          <rect x="0" y="0" width="30" height="20" fill="#E30A17" />
          <path
            d="M 16.31 7.08 A 4.8 4.8 0 1 0 16.31 12.92 A 3.85 3.85 0 1 1 16.31 7.08 Z"
            fill="#FFFFFF"
          />
          <polygon points={TR_STAR_WHITE} fill="#FFFFFF" />
        </>
      );

    case 'PK':
      return (
        <>
          <rect x="0" y="0" width="7.8" height="20" fill="#FFFFFF" />
          <rect x="7.5" y="0" width="22.5" height="20" fill="#01411C" />
          <g transform="rotate(-32 18.75 10)">
            <path
              d="M 22.31 7.09 A 4.6 4.6 0 1 0 22.31 12.91 A 3.75 3.75 0 1 1 22.31 7.09 Z"
              fill="#FFFFFF"
            />
            <polygon points={PK_STAR_WHITE} fill="#FFFFFF" />
          </g>
        </>
      );

    case 'IN':
      return (
        <>
          <rect x="0" y="0" width="30" height="6.85" fill="#FF9933" />
          <rect x="0" y="6.6" width="30" height="6.85" fill="#FFFFFF" />
          <rect x="0" y="13.2" width="30" height="6.8" fill="#138808" />
          <circle cx="15" cy="10" r="2.65" fill="none" stroke="#000080" strokeWidth="0.55" />
          <circle cx="15" cy="10" r="0.55" fill="#000080" />
          <path
            d="M15 7.45 L15 12.55 M12.45 10 L17.55 10 M13.2 8.2 L16.8 11.8 M16.8 8.2 L13.2 11.8"
            stroke="#000080"
            strokeWidth="0.4"
          />
        </>
      );

    case 'BD':
      return (
        <>
          <rect x="0" y="0" width="30" height="20" fill="#006A4E" />
          <circle cx="13.5" cy="10" r="5.6" fill="#F42A41" />
        </>
      );

    case 'ID':
      return (
        <>
          <rect x="0" y="0" width="30" height="10.2" fill="#CE1126" />
          <rect x="0" y="10" width="30" height="10" fill="#FFFFFF" />
        </>
      );

    case 'PH':
      return (
        <>
          <rect x="0" y="0" width="30" height="10.2" fill="#0038A8" />
          <rect x="0" y="10" width="30" height="10" fill="#CE1126" />
          <polygon points="0,0 13.4,10 0,20" fill="#FFFFFF" />
          <circle cx="4.5" cy="10" r="1.8" fill="#FCD116" />
          <path
            d="M4.5 7.3 L4.5 12.7 M1.8 10 L7.2 10 M2.6 8.1 L6.4 11.9 M6.4 8.1 L2.6 11.9"
            stroke="#FCD116"
            strokeWidth="0.65"
            strokeLinecap="round"
          />
          <circle cx="1.7" cy="3.1" r="0.7" fill="#FCD116" />
          <circle cx="1.7" cy="16.9" r="0.7" fill="#FCD116" />
          <circle cx="9.8" cy="10" r="0.7" fill="#FCD116" />
        </>
      );

    case 'MY':
      return (
        <>
          <rect x="0" y="0" width="30" height="20" fill="#FFFFFF" />
          <rect x="0" y="0" width="30" height="2" fill="#CC0001" />
          <rect x="0" y="4" width="30" height="2" fill="#CC0001" />
          <rect x="0" y="8" width="30" height="2" fill="#CC0001" />
          <rect x="0" y="12" width="30" height="2" fill="#CC0001" />
          <rect x="0" y="16" width="30" height="2" fill="#CC0001" />
          <rect x="0" y="0" width="15" height="11" fill="#010066" />
          <path
            d="M 8.25 3.29 A 3.3 3.3 0 1 0 8.25 7.71 A 2.7 2.7 0 1 1 8.25 3.29 Z"
            fill="#FFCC00"
          />
          <polygon points={MY_STAR_GOLD} fill="#FFCC00" />
        </>
      );

    case 'IR':
      return (
        <>
          <rect x="0" y="0" width="30" height="6.85" fill="#239F40" />
          <rect x="0" y="6.6" width="30" height="6.85" fill="#FFFFFF" />
          <rect x="0" y="13.2" width="30" height="6.8" fill="#DA0000" />
          <path
            d="M15 7.4 L15 12.6 M13.2 8.2 C12.4 9.5 12.8 11.4 14.3 11.8 M16.8 8.2 C17.6 9.5 17.2 11.4 15.7 11.8"
            stroke="#DA0000"
            strokeWidth="0.95"
            strokeLinecap="round"
            fill="none"
          />
        </>
      );

    case 'DE':
      return (
        <>
          <rect x="0" y="0" width="30" height="6.85" fill="#111827" />
          <rect x="0" y="6.6" width="30" height="6.85" fill="#DD0000" />
          <rect x="0" y="13.2" width="30" height="6.8" fill="#FFCE00" />
        </>
      );

    case 'US':
      return (
        <>
          <rect x="0" y="0" width="30" height="20" fill="#FFFFFF" />
          <rect x="0" y="0" width="30" height="2" fill="#B22234" />
          <rect x="0" y="4" width="30" height="2" fill="#B22234" />
          <rect x="0" y="8" width="30" height="2" fill="#B22234" />
          <rect x="0" y="12" width="30" height="2" fill="#B22234" />
          <rect x="0" y="16" width="30" height="2" fill="#B22234" />
          <rect x="0" y="0" width="13.5" height="11" fill="#3C3B6E" />
          <circle cx="2.7" cy="2.5" r="0.6" fill="#FFFFFF" />
          <circle cx="6.7" cy="2.5" r="0.6" fill="#FFFFFF" />
          <circle cx="10.7" cy="2.5" r="0.6" fill="#FFFFFF" />
          <circle cx="4.7" cy="5.3" r="0.6" fill="#FFFFFF" />
          <circle cx="8.7" cy="5.3" r="0.6" fill="#FFFFFF" />
          <circle cx="2.7" cy="8.1" r="0.6" fill="#FFFFFF" />
          <circle cx="6.7" cy="8.1" r="0.6" fill="#FFFFFF" />
          <circle cx="10.7" cy="8.1" r="0.6" fill="#FFFFFF" />
        </>
      );
  }
};

/**
 * Crisp, flat rectangular SVG flag component matching the Syrian flag style across all countries.
 */
export const FlatCountryFlagSvg: React.FC<{
  code: SupportedCountryCode;
  className?: string;
  title?: string;
}> = ({ code, className = '', title }) => {
  const clipId = useId();
  const { lang } = useAppI18n();
  const localizedName = getLocalizedCountryName(code, lang) || CODE_TO_COUNTRY.get(code)?.title || code;
  const label = title ? (lang === 'ar' ? title : localizedName) : localizedName;

  return (
    <svg
      viewBox="0 0 30 20"
      role="img"
      aria-label={label}
      className={`inline-block align-middle w-[1.28em] h-[0.86em] rounded-[2.5px] shrink-0 shadow-[0_0_0_0.5px_rgba(0,0,0,0.16)] ${className}`}
    >
      <title>{label}</title>
      <clipPath id={clipId}>
        <rect x="0" y="0" width="30" height="20" rx="2.5" ry="2.5" />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <FlagGraphicInner code={code} />
      </g>
      <rect
        x="0.25"
        y="0.25"
        width="29.5"
        height="19.5"
        rx="2.3"
        ry="2.3"
        fill="none"
        stroke="rgba(0,0,0,0.14)"
        strokeWidth="0.5"
      />
    </svg>
  );
};

/**
 * Inline SVG of the Syrian flag (green, white with 3 red stars, black).
 */
export const SyriaGreenFlagSvg: React.FC<{
  className?: string;
  title?: string;
}> = ({ className = '', title }) => (
  <FlatCountryFlagSvg code="SY" className={className} title={title} />
);

interface CountryFlagBadgeProps {
  value?: string | null;
  flagOnly?: boolean;
  className?: string;
  flagClassName?: string;
  fallback?: React.ReactNode;
}

/**
 * Renders a crisp, non-wavy flat rectangular SVG flag for every country
 * (replacing system wavy flag emojis everywhere in the UI).
 */
export const CountryFlagBadge: React.FC<CountryFlagBadgeProps> = ({
  value,
  flagOnly = false,
  className = '',
  flagClassName = '',
  fallback = null,
}) => {
  const { lang } = useAppI18n();
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw) return <>{fallback}</>;

  const countryCode = resolveCountryCode(raw);
  if (countryCode) {
    const cleanedText = stripCountryFlagEmojis(raw);
    if (flagOnly || !cleanedText) {
      return <FlatCountryFlagSvg code={countryCode} className={flagClassName || className} />;
    }
    const displayLabel =
      lang === 'ar'
        ? cleanedText
        : getLocalizedCountryName(countryCode, lang) || cleanedText;
    return (
      <span className={`inline-flex items-center gap-1 min-w-0 ${className}`}>
        <FlatCountryFlagSvg code={countryCode} className={flagClassName} />
        <span className="truncate">{displayLabel}</span>
      </span>
    );
  }

  if (flagOnly) {
    const flagMatch = raw.match(/[\u{1F1E6}-\u{1F1FF}]{2}/u);
    const displayFlag = flagMatch ? flagMatch[0] : raw.split(/\s+/)[0] || raw;
    return <span className={className}>{displayFlag}</span>;
  }

  return <span className={className}>{raw}</span>;
};

/**
 * Renders any arbitrary string, replacing ALL inline country flag emojis with crisp flat SVG flags.
 */
export const CountryTextWithFlag: React.FC<{
  text?: string | null;
  className?: string;
  flagClassName?: string;
}> = ({ text, className = '', flagClassName = '' }) => {
  const { lang } = useAppI18n();
  if (!text) return null;

  const tokens = text.split(ALL_FLAG_EMOJIS_REGEX);
  if (tokens.length <= 1) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={`inline-flex items-center gap-1 flex-wrap ${className}`}>
      {tokens.map((token, idx) => {
        if (!token) return null;
        const meta = EMOJI_TO_COUNTRY.get(token);
        if (meta) {
          return (
            <FlatCountryFlagSvg
              key={idx}
              code={meta.code}
              title={getLocalizedCountryName(meta.code, lang)}
              className={flagClassName}
            />
          );
        }
        return <span key={idx}>{token}</span>;
      })}
    </span>
  );
};
