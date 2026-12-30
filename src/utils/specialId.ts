export type SpecialIdTier = 0 | 1 | 2 | 3 | 4 | 5;

export interface SpecialIdAnalysis {
  idStr: string;
  isSpecial: boolean;
  tier: SpecialIdTier;
  tierName: string;
  reasonLabel: string;
  strengthLabel: string;
}

function isStrictSequential(str: string): boolean {
  if (str.length < 4) return false;
  let asc = true;
  let desc = true;
  for (let i = 1; i < str.length; i++) {
    const prev = str.charCodeAt(i - 1);
    const curr = str.charCodeAt(i);
    if (curr !== prev + 1) asc = false;
    if (curr !== prev - 1) desc = false;
  }
  return asc || desc;
}

function isPalindrome(str: string): boolean {
  if (str.length < 4) return false;
  for (let i = 0; i < Math.floor(str.length / 2); i++) {
    if (str[i] !== str[str.length - 1 - i]) return false;
  }
  return true;
}

function maxConsecutiveRun(str: string): number {
  if (!str) return 0;
  let best = 1;
  let cur = 1;
  for (let i = 1; i < str.length; i++) {
    if (str[i] === str[i - 1]) {
      cur++;
      if (cur > best) best = cur;
    } else {
      cur = 1;
    }
  }
  return best;
}

function maxDigitCount(str: string): number {
  const counts: Record<string, number> = {};
  let max = 0;
  for (const ch of str) {
    counts[ch] = (counts[ch] || 0) + 1;
    if (counts[ch] > max) max = counts[ch];
  }
  return max;
}

export function analyzeSpecialId(rawId: number | string | null | undefined): SpecialIdAnalysis {
  const idStr = String(rawId ?? '').trim();
  const digitsOnly = /^\d+$/.test(idStr);

  if (!idStr || !digitsOnly) {
    return {
      idStr,
      isSpecial: false,
      tier: 0,
      tierName: 'عادي',
      reasonLabel: '',
      strengthLabel: 'معرف عادي',
    };
  }

  const len = idStr.length;
  const allSame = /^(\d)\1+$/.test(idStr);
  const run = maxConsecutiveRun(idStr);
  const maxFreq = maxDigitCount(idStr);
  const sequential = isStrictSequential(idStr);
  const palindrome = isPalindrome(idStr);
  const singleDigitThousands = /^[1-9]0{3,}$/.test(idStr); // 1000, 10000, 50000, ...
  const doubleDigitThousands = /^([1-9])\1(0{3,})$/.test(idStr); // 11000, 77000
  const trailingTripleZero = /^\d{2,}000$/.test(idStr);
  const ababa = len === 5 && idStr[0] === idStr[2] && idStr[2] === idStr[4] && idStr[1] === idStr[3] && idStr[0] !== idStr[1];
  const aaabbOrAabbb =
    len === 5 &&
    ((idStr[0] === idStr[1] && idStr[1] === idStr[2] && idStr[3] === idStr[4]) ||
      (idStr[0] === idStr[1] && idStr[2] === idStr[3] && idStr[3] === idStr[4]));
  const doublePairsIn5 =
    len === 5 &&
    ((idStr[0] === idStr[1] && idStr[2] === idStr[3]) ||
      (idStr[1] === idStr[2] && idStr[3] === idStr[4]) ||
      (idStr[0] === idStr[1] && idStr[3] === idStr[4]));
  const ababPrefixOrSuffix =
    len === 5 &&
    ((idStr[0] === idStr[2] && idStr[1] === idStr[3] && idStr[0] !== idStr[1]) ||
      (idStr[1] === idStr[3] && idStr[2] === idStr[4] && idStr[1] !== idStr[2]));

  // Tier 5: Mythic Legend (أقوى الأيديات: رقم أو رقمين، أو 5+ أرقام متشابهة، أو تسلسل 5 أرقام)
  if (len <= 2 || (allSame && len >= 5) || (sequential && len >= 5)) {
    return {
      idStr,
      isSpecial: true,
      tier: 5,
      tierName: 'أسطوري خارق',
      reasonLabel: len <= 2 ? 'آيدي نادر جداً' : allSame ? 'أرقام موحّدة بالكامل' : 'تسلسل ذهبي كامل',
      strengthLabel: 'قوة الأيدي ★5',
    };
  }

  // Tier 4: Imperial Crown (ثلاثي، رباعي موحّد، 4 أرقام متلاصقة مكررة، ألفية صافية 10000، أو تسلسل رباعي)
  if (
    len === 3 ||
    (allSame && len === 4) ||
    run >= 4 ||
    singleDigitThousands ||
    (sequential && len === 4)
  ) {
    return {
      idStr,
      isSpecial: true,
      tier: 4,
      tierName: 'إمبراطوري',
      reasonLabel:
        len === 3
          ? 'آيدي ثلاثي مميز'
          : singleDigitThousands
          ? 'رقم ألفي ملكي صافي'
          : run >= 4
          ? 'تكرار رباعي فخم'
          : 'تسلسل رباعي',
      strengthLabel: 'قوة الأيدي ★4',
    };
  }

  // Tier 3: Royal Crest (رباعي، متناظر بالكامل 12321، XX000، ABABA، AAABB/AABBB)
  if (len === 4 || palindrome || doubleDigitThousands || ababa || aaabbOrAabbb) {
    return {
      idStr,
      isSpecial: true,
      tier: 3,
      tierName: 'ملكي',
      reasonLabel:
        len === 4
          ? 'آيدي رباعي نادر'
          : palindrome
          ? 'آيدي متناظر ملكي'
          : doubleDigitThousands
          ? 'ثنائي ألفي فاخر'
          : 'نمط متناغم ملكي',
      strengthLabel: 'قوة الأيدي ★3',
    };
  }

  // Tier 2: Luxury Emblem (ثلاثي متجاور 77712، نهاية 000، ثنائي متكرر مزدوج 11229)
  if (run >= 3 || trailingTripleZero || doublePairsIn5) {
    return {
      idStr,
      isSpecial: true,
      tier: 2,
      tierName: 'فاخر',
      reasonLabel: run >= 3 ? 'ثلاثية متصلة' : trailingTripleZero ? 'نهاية ألفية مميزة' : 'أزواج مكررة',
      strengthLabel: 'قوة الأيدي ★2',
    };
  }

  // Tier 1: Rare Special (ثلاثة أرقام متطابقة داخل المعرف، أو نمط ثنائي متردد ABABX / XABAB)
  if (maxFreq >= 3 || ababPrefixOrSuffix) {
    return {
      idStr,
      isSpecial: true,
      tier: 1,
      tierName: 'مميز',
      reasonLabel: maxFreq >= 3 ? 'تطابق ثلاثي بالمعرف' : 'نمط ثنائي متناغم',
      strengthLabel: 'قوة الأيدي ★1',
    };
  }

  return {
    idStr,
    isSpecial: false,
    tier: 0,
    tierName: 'عادي',
    reasonLabel: '',
    strengthLabel: 'معرف عادي',
  };
}
