import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  CORE_TRANSLATIONS,
  type AppLanguage,
  type NonArabicLanguage,
  type TranslationRow,
} from '../i18n/core.ts';
import { SOCIAL_TRANSLATIONS } from '../i18n/social.ts';
import { GAMES_AND_EXTRAS_TRANSLATIONS } from '../i18n/gamesAndExtras.ts';

export type { AppLanguage };

export type AppDirection = 'rtl' | 'ltr';

const SUPPORTED_LANGUAGES: ReadonlySet<string> = new Set<AppLanguage>([
  'ar',
  'en',
  'de',
  'tr',
  'fr',
  'es',
  'id',
  'ur',
  'hi',
  'bn',
  'fa',
  'ms',
]);

const RTL_LANGUAGES: ReadonlySet<string> = new Set([
  'ar',
  'ur',
  'fa',
  'he',
  'ps',
  'ku',
  'sd',
  'ug',
]);

const ALL_TRANSLATIONS: Record<string, TranslationRow> = {
  ...CORE_TRANSLATIONS,
  ...SOCIAL_TRANSLATIONS,
  ...GAMES_AND_EXTRAS_TRANSLATIONS,
};

const NON_ARABIC_LANGUAGES: NonArabicLanguage[] = [
  'en',
  'de',
  'tr',
  'fr',
  'es',
  'id',
  'ur',
  'hi',
  'bn',
  'fa',
  'ms',
];

const DICT_BY_LANG: Record<NonArabicLanguage, Map<string, string>> = (() => {
  const maps = {} as Record<NonArabicLanguage, Map<string, string>>;
  for (const lang of NON_ARABIC_LANGUAGES) {
    maps[lang] = new Map<string, string>();
  }
  for (const [arKey, row] of Object.entries(ALL_TRANSLATIONS)) {
    const normalizedKey = arKey.trim();
    for (const lang of NON_ARABIC_LANGUAGES) {
      const value = row[lang];
      if (value) {
        maps[lang].set(normalizedKey, value);
      }
    }
  }
  return maps;
})();

const COUNTRY_NAME_TO_CODE: Array<{ aliases: string[]; code: string; arName: string }> = [
  { aliases: ['المملكة العربية السعودية', 'السعودية'], code: 'SA', arName: 'السعودية' },
  { aliases: ['الإمارات العربية المتحدة', 'الإمارات', 'الامارات'], code: 'AE', arName: 'الإمارات' },
  { aliases: ['قطر'], code: 'QA', arName: 'قطر' },
  { aliases: ['الكويت'], code: 'KW', arName: 'الكويت' },
  { aliases: ['سلطنة عمان', 'عمان', 'عُمان'], code: 'OM', arName: 'عمان' },
  { aliases: ['البحرين'], code: 'BH', arName: 'البحرين' },
  { aliases: ['العراق'], code: 'IQ', arName: 'العراق' },
  { aliases: ['جمهورية مصر العربية', 'مصر'], code: 'EG', arName: 'مصر' },
  { aliases: ['الأردن', 'الاردن'], code: 'JO', arName: 'الأردن' },
  { aliases: ['الجمهورية العربية السورية', 'سوريا', 'سورية'], code: 'SY', arName: 'سوريا' },
  { aliases: ['لبنان'], code: 'LB', arName: 'لبنان' },
  { aliases: ['فلسطين'], code: 'PS', arName: 'فلسطين' },
  { aliases: ['اليمن'], code: 'YE', arName: 'اليمن' },
  { aliases: ['الجزائر', 'الجزاير'], code: 'DZ', arName: 'الجزائر' },
  { aliases: ['المغرب'], code: 'MA', arName: 'المغرب' },
  { aliases: ['تونس'], code: 'TN', arName: 'تونس' },
  { aliases: ['ليبيا'], code: 'LY', arName: 'ليبيا' },
  { aliases: ['السودان'], code: 'SD', arName: 'السودان' },
  { aliases: ['الصومال'], code: 'SO', arName: 'الصومال' },
  { aliases: ['تركيا'], code: 'TR', arName: 'تركيا' },
  { aliases: ['باكستان'], code: 'PK', arName: 'باكستان' },
  { aliases: ['الهند'], code: 'IN', arName: 'الهند' },
  { aliases: ['بنغلادش', 'بنغلاديش', 'بنجلادش'], code: 'BD', arName: 'بنغلادش' },
  { aliases: ['إندونيسيا', 'اندونيسيا'], code: 'ID', arName: 'إندونيسيا' },
  { aliases: ['الفلبين'], code: 'PH', arName: 'الفلبين' },
  { aliases: ['ماليزيا'], code: 'MY', arName: 'ماليزيا' },
  { aliases: ['إيران', 'ايران'], code: 'IR', arName: 'إيران' },
  { aliases: ['ألمانيا', 'المانيا'], code: 'DE', arName: 'ألمانيا' },
  { aliases: ['الولايات المتحدة', 'أمريكا', 'امريكا'], code: 'US', arName: 'أمريكا' },
];

const FALLBACK_COUNTRY_EN: Record<string, string> = {
  SA: 'Saudi Arabia',
  AE: 'UAE',
  QA: 'Qatar',
  KW: 'Kuwait',
  OM: 'Oman',
  BH: 'Bahrain',
  IQ: 'Iraq',
  EG: 'Egypt',
  JO: 'Jordan',
  SY: 'Syria',
  LB: 'Lebanon',
  PS: 'Palestine',
  YE: 'Yemen',
  DZ: 'Algeria',
  MA: 'Morocco',
  TN: 'Tunisia',
  LY: 'Libya',
  SD: 'Sudan',
  SO: 'Somalia',
  TR: 'Turkey',
  PK: 'Pakistan',
  IN: 'India',
  BD: 'Bangladesh',
  ID: 'Indonesia',
  PH: 'Philippines',
  MY: 'Malaysia',
  IR: 'Iran',
  DE: 'Germany',
  US: 'United States',
};

const displayNamesCache = new Map<string, Intl.DisplayNames | null>();

export function getLocalizedCountryName(isoCode: string, lang: AppLanguage = getAppLanguage()): string {
  const upper = String(isoCode || '').trim().toUpperCase();
  if (!upper) return '';

  if (lang === 'ar') {
    const found = COUNTRY_NAME_TO_CODE.find((c) => c.code === upper);
    return found ? found.arName : upper;
  }

  try {
    if (typeof Intl !== 'undefined' && typeof (Intl as any).DisplayNames === 'function') {
      let dn = displayNamesCache.get(lang);
      if (dn === undefined) {
        try {
          dn = new Intl.DisplayNames([lang], { type: 'region' });
        } catch {
          dn = null;
        }
        displayNamesCache.set(lang, dn);
      }
      const resolved = dn?.of(upper);
      if (resolved && resolved !== upper) return resolved;
    }
  } catch {
    // Fallback below
  }

  return FALLBACK_COUNTRY_EN[upper] || upper;
}

export function normalizeAppLanguage(rawTag?: string | null): AppLanguage {
  if (!rawTag || typeof rawTag !== 'string') return 'en';
  const primary = rawTag.trim().toLowerCase().split(/[-_]/)[0];
  if (!primary) return 'en';
  if (SUPPORTED_LANGUAGES.has(primary)) {
    return primary as AppLanguage;
  }
  if (RTL_LANGUAGES.has(primary)) {
    return 'ar';
  }
  return 'en';
}

export function detectDeviceLanguage(): AppLanguage {
  if (typeof window !== 'undefined') {
    try {
      const search = window.location?.search || '';
      if (search) {
        const param = new URLSearchParams(search).get('lang');
        if (param) {
          return normalizeAppLanguage(param);
        }
      }
    } catch {
      // Ignore query parse failures
    }
  }

  if (typeof navigator !== 'undefined') {
    const candidates: string[] = [];
    if (Array.isArray(navigator.languages)) {
      for (const l of navigator.languages) {
        if (typeof l === 'string' && l.trim()) candidates.push(l);
      }
    }
    if (typeof navigator.language === 'string' && navigator.language.trim()) {
      candidates.push(navigator.language);
    }

    for (const candidate of candidates) {
      const primary = candidate.trim().toLowerCase().split(/[-_]/)[0];
      if (SUPPORTED_LANGUAGES.has(primary)) {
        return primary as AppLanguage;
      }
      if (RTL_LANGUAGES.has(primary)) {
        return 'ar';
      }
    }
    if (candidates.length > 0) {
      return normalizeAppLanguage(candidates[0]);
    }
  }

  return 'ar';
}

export function getLanguageDirection(lang: AppLanguage): AppDirection {
  return RTL_LANGUAGES.has(lang) ? 'rtl' : 'ltr';
}

let currentAppLanguage: AppLanguage = detectDeviceLanguage();

export function getAppLanguage(): AppLanguage {
  return currentAppLanguage;
}

export function getAppDirection(): AppDirection {
  return getLanguageDirection(currentAppLanguage);
}

export function applyDocumentLanguage(lang: AppLanguage): void {
  currentAppLanguage = lang;
  const dir = getLanguageDirection(lang);
  if (typeof document !== 'undefined') {
    if (document.documentElement) {
      document.documentElement.lang = lang;
      document.documentElement.dir = dir;
    }
    if (document.body) {
      document.body.dir = dir;
    }
  }
}

// Initialize <html lang dir> immediately on module load
applyDocumentLanguage(currentAppLanguage);

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF]/;

const TOKEN_UNITS: Record<NonArabicLanguage, {
  user: string;
  member: string;
  agent: string;
  albumPhoto: string;
  coins: string;
  diamonds: string;
  points: string;
  days: string;
  day: string;
  remaining: string;
  level: string;
  resend: string;
  secShort: string;
  by: string;
  pausedBy: string;
  flagFrame: (country: string) => string;
  equipKit: (tier: string) => string;
  previewEntrance: (tier: string) => string;
  luckyBagValue: (amount: string, status: string) => string;
  inviteEnv: (ring: string, pending: boolean) => string;
  recharged: (amount: string) => string;
  converted: (diamonds: string, coins: string) => string;
  giftedItem: (item: string, to: string) => string;
}> = {
  en: {
    user: 'User', member: 'Member', agent: 'Agent', albumPhoto: 'Album Photo',
    coins: 'Coins', diamonds: 'Diamonds', points: 'XP', days: 'Days', day: 'Day',
    remaining: 'Remaining', level: 'Level', resend: 'Resend', secShort: 's',
    by: 'By', pausedBy: 'Paused • By',
    flagFrame: (c) => `${c} Flag Frame`,
    equipKit: (t) => `Activate ${t} Kit`,
    previewEntrance: (t) => `Entrance & Welcome Banner Preview · ${t}`,
    luckyBagValue: (a, st) => `Lucky Bag (${a} Coins) · ${st}`,
    inviteEnv: (r, p) => `Relationship Invite (${r})${p ? ' · Tap to open' : ''}`,
    recharged: (a) => `Successfully recharged ${a} coins`,
    converted: (d, c) => `Converted ${d} diamonds into ${c} coins`,
    giftedItem: (item, to) => `Successfully gifted "${item}" to ${to}`,
  },
  de: {
    user: 'Benutzer', member: 'Mitglied', agent: 'Agent', albumPhoto: 'Albumfoto',
    coins: 'Münzen', diamonds: 'Diamanten', points: 'Punkte', days: 'Tage', day: 'Tag',
    remaining: 'Verbleibend', level: 'Level', resend: 'Erneut', secShort: 's',
    by: 'Von', pausedBy: 'Pausiert • Von',
    flagFrame: (c) => `${c}-Flaggenrahmen`,
    equipKit: (t) => `${t}-Paket aktivieren`,
    previewEntrance: (t) => `Eingangs- & Willkommens-Vorschau · ${t}`,
    luckyBagValue: (a, st) => `Glückstasche (${a} Münzen) · ${st}`,
    inviteEnv: (r, p) => `Einladung (${r})${p ? ' · Zum Öffnen tippen' : ''}`,
    recharged: (a) => `${a} Münzen erfolgreich aufgeladen`,
    converted: (d, c) => `${d} Diamanten in ${c} Münzen umgewandelt`,
    giftedItem: (item, to) => `„${item}“ erfolgreich an ${to} verschenkt`,
  },
  tr: {
    user: 'Kullanıcı', member: 'Üye', agent: 'Ajans', albumPhoto: 'Albüm Fotoğrafı',
    coins: 'Coin', diamonds: 'Elmas', points: 'Puan', days: 'Gün', day: 'Gün',
    remaining: 'Kalan', level: 'Seviye', resend: 'Tekrar', secShort: 'sn',
    by: 'Ekleyen:', pausedBy: 'Duraklatıldı •',
    flagFrame: (c) => `${c} Bayrak Çerçevesi`,
    equipKit: (t) => `${t} Setini Etkinleştir`,
    previewEntrance: (t) => `Giriş ve Karşılama Önizlemesi · ${t}`,
    luckyBagValue: (a, st) => `Şans Zarfı (${a} Coin) · ${st}`,
    inviteEnv: (r, p) => `Davetiye (${r})${p ? ' · Açmak için dokun' : ''}`,
    recharged: (a) => `${a} coin başarıyla yüklendi`,
    converted: (d, c) => `${d} elmas ${c} coine dönüştürüldü`,
    giftedItem: (item, to) => `"${item}" ${to} kullanıcısına hediye edildi`,
  },
  fr: {
    user: 'Utilisateur', member: 'Membre', agent: 'Agent', albumPhoto: 'Photo album',
    coins: 'Pièces', diamonds: 'Diamants', points: 'Pts', days: 'Jours', day: 'Jour',
    remaining: 'Restant', level: 'Niveau', resend: 'Renvoyer', secShort: 's',
    by: 'Par', pausedBy: 'En pause • Par',
    flagFrame: (c) => `Cadre drapeau ${c}`,
    equipKit: (t) => `Activer le pack ${t}`,
    previewEntrance: (t) => `Aperçu d’entrée et bannière · ${t}`,
    luckyBagValue: (a, st) => `Enveloppe chance (${a} pièces) · ${st}`,
    inviteEnv: (r, p) => `Invitation (${r})${p ? ' · Appuyer pour ouvrir' : ''}`,
    recharged: (a) => `${a} pièces rechargées avec succès`,
    converted: (d, c) => `${d} diamants convertis en ${c} pièces`,
    giftedItem: (item, to) => `« ${item} » offert à ${to} avec succès`,
  },
  es: {
    user: 'Usuario', member: 'Miembro', agent: 'Agente', albumPhoto: 'Foto del álbum',
    coins: 'Monedas', diamonds: 'Diamantes', points: 'Pts', days: 'Días', day: 'Día',
    remaining: 'Restante', level: 'Nivel', resend: 'Reenviar', secShort: 's',
    by: 'Por', pausedBy: 'En pausa • Por',
    flagFrame: (c) => `Marco bandera de ${c}`,
    equipKit: (t) => `Activar set ${t}`,
    previewEntrance: (t) => `Vista previa de entrada · ${t}`,
    luckyBagValue: (a, st) => `Sobre de suerte (${a} monedas) · ${st}`,
    inviteEnv: (r, p) => `Invitación (${r})${p ? ' · Toca para abrir' : ''}`,
    recharged: (a) => `${a} monedas recargadas con éxito`,
    converted: (d, c) => `${d} diamantes convertidos en ${c} monedas`,
    giftedItem: (item, to) => `"${item}" regalado a ${to} con éxito`,
  },
  id: {
    user: 'Pengguna', member: 'Anggota', agent: 'Agen', albumPhoto: 'Foto Album',
    coins: 'Koin', diamonds: 'Berlian', points: 'Poin', days: 'Hari', day: 'Hari',
    remaining: 'Sisa', level: 'Level', resend: 'Kirim Ulang', secShort: 'd',
    by: 'Oleh', pausedBy: 'Dijeda • Oleh',
    flagFrame: (c) => `Bingkai Bendera ${c}`,
    equipKit: (t) => `Aktifkan Paket ${t}`,
    previewEntrance: (t) => `Pratinjau Efek Masuk · ${t}`,
    luckyBagValue: (a, st) => `Amplop Hoki (${a} Koin) · ${st}`,
    inviteEnv: (r, p) => `Undangan (${r})${p ? ' · Ketuk untuk buka' : ''}`,
    recharged: (a) => `Berhasil isi ulang ${a} koin`,
    converted: (d, c) => `${d} berlian dikonversi menjadi ${c} koin`,
    giftedItem: (item, to) => `Berhasil mengirim "${item}" ke ${to}`,
  },
  ur: {
    user: 'صارف', member: 'ممبر', agent: 'ایجنٹ', albumPhoto: 'البم تصویر',
    coins: 'سکے', diamonds: 'ہیرے', points: 'پوائنٹس', days: 'دن', day: 'دن',
    remaining: 'باقی', level: 'لیول', resend: 'دوبارہ', secShort: 'س',
    by: 'از', pausedBy: 'رکا ہوا • از',
    flagFrame: (c) => `${c} جھنڈا فریم`,
    equipKit: (t) => `${t} کٹ فعال کریں`,
    previewEntrance: (t) => `انٹری اور بینر پیش نظارہ · ${t}`,
    luckyBagValue: (a, st) => `لکی لفافہ (${a} سکے) · ${st}`,
    inviteEnv: (r, p) => `دعوت نامہ (${r})${p ? ' · کھولنے کے لیے ٹیپ کریں' : ''}`,
    recharged: (a) => `${a} سکے کامیابی سے ریچارج ہوگئے`,
    converted: (d, c) => `${d} ہیرے ${c} سکوں میں تبدیل ہوگئے`,
    giftedItem: (item, to) => `"${item}" کامیابی سے ${to} کو تحفے میں بھیج دیا گیا`,
  },
  hi: {
    user: 'उपयोगकर्ता', member: 'सदस्य', agent: 'एजेंट', albumPhoto: 'एल्बम फ़ोटो',
    coins: 'सिक्के', diamonds: 'हीरे', points: 'अंक', days: 'दिन', day: 'दिन',
    remaining: 'शेष', level: 'स्तर', resend: 'पुनः भेजें', secShort: 'से',
    by: 'द्वारा', pausedBy: 'रुका हुआ • द्वारा',
    flagFrame: (c) => `${c} ध्वज फ़्रेम`,
    equipKit: (t) => `${t} किट सक्रिय करें`,
    previewEntrance: (t) => `एंट्रेंस और बैनर पूर्वावलोकन · ${t}`,
    luckyBagValue: (a, st) => `लकी बैग (${a} सिक्के) · ${st}`,
    inviteEnv: (r, p) => `आमंत्रण (${r})${p ? ' · खोलने के लिए टैप करें' : ''}`,
    recharged: (a) => `${a} सिक्के सफलतापूर्वक रिचार्ज हुए`,
    converted: (d, c) => `${d} हीरे ${c} सिक्कों में बदले गए`,
    giftedItem: (item, to) => `"${item}" सफलतापूर्वक ${to} को उपहार में दिया गया`,
  },
  bn: {
    user: 'ব্যবহারকারী', member: 'সদস্য', agent: 'এজেন্ট', albumPhoto: 'অ্যালবাম ছবি',
    coins: 'কয়েন', diamonds: 'ডায়মন্ড', points: 'পয়েন্ট', days: 'দিন', day: 'দিন',
    remaining: 'বাকি', level: 'লেভেল', resend: 'পুনরায়', secShort: 'সে',
    by: 'দ্বারা', pausedBy: 'বিরতি • দ্বারা',
    flagFrame: (c) => `${c} পতাকা ফ্রেম`,
    equipKit: (t) => `${t} কিট সক্রিয় করুন`,
    previewEntrance: (t) => `এন্ট্রান্স ও ব্যানার প্রিভিউ · ${t}`,
    luckyBagValue: (a, st) => `লাকি ব্যাগ (${a} কয়েন) · ${st}`,
    inviteEnv: (r, p) => `আমন্ত্রণ (${r})${p ? ' · খুলতে ট্যাপ করুন' : ''}`,
    recharged: (a) => `${a} কয়েন সফলভাবে রিচার্জ হয়েছে`,
    converted: (d, c) => `${d} ডায়মন্ড ${c} কয়েনে রূপান্তরিত হয়েছে`,
    giftedItem: (item, to) => `"${item}" সফলভাবে ${to}-কে উপহার দেওয়া হয়েছে`,
  },
  fa: {
    user: 'کاربر', member: 'عضو', agent: 'نماینده', albumPhoto: 'عکس آلبوم',
    coins: 'سکه', diamonds: 'الماس', points: 'امتیاز', days: 'روز', day: 'روز',
    remaining: 'باقی‌مانده', level: 'سطح', resend: 'ارسال مجدد', secShort: 'ث',
    by: 'توسط', pausedBy: 'متوقف • توسط',
    flagFrame: (c) => `قاب پرچم ${c}`,
    equipKit: (t) => `فعال‌سازی پکیج ${t}`,
    previewEntrance: (t) => `پیش‌نمایش افکت ورود · ${t}`,
    luckyBagValue: (a, st) => `پاکت شانس (${a} سکه) · ${st}`,
    inviteEnv: (r, p) => `دعوت‌نامه (${r})${p ? ' · برای باز کردن لمس کنید' : ''}`,
    recharged: (a) => `${a} سکه با موفقیت شارژ شد`,
    converted: (d, c) => `${d} الماس به ${c} سکه تبدیل شد`,
    giftedItem: (item, to) => `«${item}» با موفقیت به ${to} هدیه داده شد`,
  },
  ms: {
    user: 'Pengguna', member: 'Ahli', agent: 'Ejen', albumPhoto: 'Foto Album',
    coins: 'Syiling', diamonds: 'Berlian', points: 'Mata', days: 'Hari', day: 'Hari',
    remaining: 'Baki', level: 'Tahap', resend: 'Hantar Semula', secShort: 's',
    by: 'Oleh', pausedBy: 'Dijeda • Oleh',
    flagFrame: (c) => `Bingkai Bendera ${c}`,
    equipKit: (t) => `Aktifkan Set ${t}`,
    previewEntrance: (t) => `Pratonton Kesan Masuk · ${t}`,
    luckyBagValue: (a, st) => `Sampul Bertuah (${a} Syiling) · ${st}`,
    inviteEnv: (r, p) => `Jemputan (${r})${p ? ' · Ketik untuk buka' : ''}`,
    recharged: (a) => `${a} syiling berjaya ditambah nilai`,
    converted: (d, c) => `${d} berlian ditukar kepada ${c} syiling`,
    giftedItem: (item, to) => `"${item}" berjaya dihadiahkan kepada ${to}`,
  },
};

function translateDynamicPattern(trimmed: string, lang: NonArabicLanguage): string | null {
  const u = TOKEN_UNITS[lang];

  // Pattern: إطار علم <Country> <Optional Flag>
  const flagFrameMatch = trimmed.match(/^إطار علم\s+([^\s]+)(?:\s+([\u{1F1E6}-\u{1F1FF}]{2}))?$/u);
  if (flagFrameMatch) {
    const rawCountry = flagFrameMatch[1];
    const localized = translateCountryNameInText(rawCountry, lang);
    return flagFrameMatch[2]
      ? `${u.flagFrame(localized)} ${flagFrameMatch[2]}`
      : u.flagFrame(localized);
  }

  // Pattern: country name (with optional flag)
  for (const c of COUNTRY_NAME_TO_CODE) {
    for (const alias of c.aliases) {
      if (trimmed === alias) {
        return getLocalizedCountryName(c.code, lang);
      }
      const withFlag = trimmed.match(new RegExp(`^([\\u{1F1E6}-\\u{1F1FF}]{2})\\s+${alias}$`, 'u'));
      if (withFlag) {
        return `${withFlag[1]} ${getLocalizedCountryName(c.code, lang)}`;
      }
      const trailingFlag = trimmed.match(new RegExp(`^${alias}\\s+([\\u{1F1E6}-\\u{1F1FF}]{2})$`, 'u'));
      if (trailingFlag) {
        return `${getLocalizedCountryName(c.code, lang)} ${trailingFlag[1]}`;
      }
    }
  }

  // IDs: مستخدم #123 | عضو #123 | وكيل #123
  let m = trimmed.match(/^مستخدم\s+#(\d+)$/);
  if (m) return `${u.user} #${m[1]}`;
  m = trimmed.match(/^عضو\s+#(\d+)$/);
  if (m) return `${u.member} #${m[1]}`;
  m = trimmed.match(/^وكيل\s+#(\d+)$/);
  if (m) return `${u.agent} #${m[1]}`;

  // Album photo: صورة الألبوم 1
  m = trimmed.match(/^صورة الألبوم\s+(\d+)$/);
  if (m) return `${u.albumPhoto} ${m[1]}`;

  // Resend timer: إعادة (58ث)
  m = trimmed.match(/^إعادة\s*\((\d+)ث\)$/);
  if (m) return `${u.resend} (${m[1]}${u.secShort})`;

  // Remaining XP: المتبقي: 1,200 نقطة
  m = trimmed.match(/^المتبقي:\s*([\d,.\s]+)\s*نقطة$/);
  if (m) return `${u.remaining}: ${m[1].trim()} ${u.points}`;

  // Units: 1,200 نقطة / عملة / كوينز / ألماسة / يوم / أيام
  m = trimmed.match(/^([\d,.\s]+)\s*نقطة$/);
  if (m) return `${m[1].trim()} ${u.points}`;
  m = trimmed.match(/^([\d,.\s]+)\s*(?:عملة|كوينز)$/);
  if (m) return `${m[1].trim()} ${u.coins}`;
  m = trimmed.match(/^([\d,.\s]+)\s*(?:ألماسة|ألماس)$/);
  if (m) return `${m[1].trim()} ${u.diamonds}`;
  m = trimmed.match(/^([\d,.\s]+)\s*أيام$/);
  if (m) return `${m[1].trim()} ${u.days}`;
  m = trimmed.match(/^([\d,.\s]+)\s*يوم$/);
  if (m) return `${m[1].trim()} ${u.day}`;

  // Store price format: 7/5,500 أيام
  m = trimmed.match(/^(\d+\/[\d,]+)\s*أيام$/);
  if (m) return `${m[1]} ${u.days}`;

  // VIP actions
  m = trimmed.match(/^تفعيل طقم\s+(VIP\s*\d+)$/i);
  if (m) return u.equipKit(m[1]);
  m = trimmed.match(/^معاينة(?: الدخولية و)?شريط الترحيب\s*·\s*(VIP\s*\d+)$/i);
  if (m) return u.previewEntrance(m[1]);
  m = trimmed.match(/^معاينة شريط الدخول\s*·\s*(VIP\s*\d+)$/i);
  if (m) return u.previewEntrance(m[1]);
  m = trimmed.match(/^VIP1 إلى VIP8$/i);
  if (m) return 'VIP1 – VIP8';

  // Music status: متوقف مؤقتاً • بواسطة X | قيد التشغيل • بواسطة X
  m = trimmed.match(/^متوقف مؤقتاً\s*•\s*بواسطة\s+(.+)$/);
  if (m) return `${u.pausedBy} ${m[1]}`;
  m = trimmed.match(/^(?:قيد التشغيل|يشتغل الآن)\s*•\s*بواسطة\s+(.+)$/);
  if (m) return `${u.by} ${m[1]}`;

  // DM Preview envelopes
  m = trimmed.match(/^🧧\s*ظرف حظ بقيمة\s+([\d,]+)\s+عملة\s*·\s*(.+)$/);
  if (m) {
    const statusText = m[2].includes('افتح') || m[2].includes('للفتح')
      ? (lang === 'de' ? 'Zum Öffnen tippen' : lang === 'tr' ? 'Açmak için dokun' : 'Tap to open')
      : (lang === 'de' ? 'Erhalten ✓' : lang === 'tr' ? 'Alındı ✓' : 'Claimed ✓');
    return `🧧 ${u.luckyBagValue(m[1], statusText)}`;
  }
  m = trimmed.match(/^💌\s*ظرف دعوة\s+(.+?)(?:\s*·\s*اضغط للفتح)?$/);
  if (m) {
    const pending = trimmed.includes('اضغط للفتح');
    return `💌 ${u.inviteEnv(m[1], pending)}`;
  }

  // Recharge & Convert & Gift toasts
  m = trimmed.match(/^تم شحن\s+([\d,]+)\s+عملة بنجاح$/);
  if (m) return u.recharged(m[1]);
  m = trimmed.match(/^تم تحويل\s+([\d,]+)\s+ألماس إلى\s+([\d,]+)\s+كوينز$/);
  if (m) return u.converted(m[1], m[2]);
  m = trimmed.match(/^تم إهداء\s+"(.+)"\s+إلى\s+(.+)\s+بنجاح$/);
  if (m) return u.giftedItem(m[1], m[2]);

  return null;
}

function translateCountryNameInText(rawCountry: string, lang: AppLanguage): string {
  for (const c of COUNTRY_NAME_TO_CODE) {
    if (c.aliases.some((a) => rawCountry.includes(a))) {
      return getLocalizedCountryName(c.code, lang);
    }
  }
  return rawCountry;
}

export function translateText(rawText: string, lang: AppLanguage = getAppLanguage()): string {
  if (!rawText || lang === 'ar' || !ARABIC_CHAR_REGEX.test(rawText)) {
    return rawText;
  }

  const leadingMatch = rawText.match(/^\s*/);
  const trailingMatch = rawText.match(/\s*$/);
  const leading = leadingMatch ? leadingMatch[0] : '';
  const trailing = trailingMatch ? trailingMatch[0] : '';
  const core = rawText.trim();
  if (!core) return rawText;

  const nonArLang = lang as NonArabicLanguage;
  const dict = DICT_BY_LANG[nonArLang] || DICT_BY_LANG.en;

  const exact = dict.get(core) ?? DICT_BY_LANG.en.get(core);
  if (exact) {
    return `${leading}${exact}${trailing}`;
  }

  const dynamic =
    translateDynamicPattern(core, nonArLang) ??
    (nonArLang !== 'en' ? translateDynamicPattern(core, 'en') : null);
  if (dynamic) {
    return `${leading}${dynamic}${trailing}`;
  }

  return rawText;
}

interface I18nContextValue {
  lang: AppLanguage;
  dir: AppDirection;
  isRtl: boolean;
  t: (arabicText: string) => string;
  countryName: (isoOrArabic: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: currentAppLanguage,
  dir: getLanguageDirection(currentAppLanguage),
  isRtl: getLanguageDirection(currentAppLanguage) === 'rtl',
  t: (text) => translateText(text, currentAppLanguage),
  countryName: (val) => val,
});

const rawTextNodeOriginals = new WeakMap<Text, string>();
const rawAttrOriginals = new WeakMap<Element, Map<string, string>>();
const TRANSLATABLE_ATTRS = ['placeholder', 'title', 'aria-label'] as const;

function shouldSkipElement(el: Element | null): boolean {
  if (!el) return true;
  const tag = el.tagName;
  if (
    tag === 'SCRIPT' ||
    tag === 'STYLE' ||
    tag === 'NOSCRIPT' ||
    tag === 'TEXTAREA' ||
    tag === 'INPUT' ||
    tag === 'SELECT' ||
    tag === 'OPTION' ||
    tag === 'SVG' ||
    tag === 'svg' ||
    el.closest('svg') !== null ||
    el.closest('[data-no-translate="true"]') !== null ||
    el.closest('[contenteditable="true"]') !== null
  ) {
    return true;
  }
  return false;
}

function processTextNode(node: Text, lang: AppLanguage): void {
  const parent = node.parentElement;
  if (shouldSkipElement(parent)) return;

  const currentVal = node.data;
  if (!currentVal) return;

  if (lang === 'ar') {
    const orig = rawTextNodeOriginals.get(node);
    if (orig !== undefined && currentVal !== orig) {
      node.data = orig;
    }
    return;
  }

  if (ARABIC_CHAR_REGEX.test(currentVal)) {
    rawTextNodeOriginals.set(node, currentVal);
    const next = translateText(currentVal, lang);
    if (next !== currentVal) {
      node.data = next;
    }
  } else {
    const orig = rawTextNodeOriginals.get(node);
    if (orig !== undefined) {
      const expected = translateText(orig, lang);
      if (currentVal !== expected && ARABIC_CHAR_REGEX.test(orig)) {
        // React updated text node to a new non-Arabic string (e.g., user typed English)
        rawTextNodeOriginals.delete(node);
      }
    }
  }
}

function processElementAttrs(el: Element, lang: AppLanguage): void {
  if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.closest('[data-no-translate="true"]')) {
    return;
  }

  let attrMap = rawAttrOriginals.get(el);
  for (const attr of TRANSLATABLE_ATTRS) {
    const val = el.getAttribute(attr);
    if (!val) continue;

    if (lang === 'ar') {
      const orig = attrMap?.get(attr);
      if (orig !== undefined && val !== orig) {
        el.setAttribute(attr, orig);
      }
      continue;
    }

    if (ARABIC_CHAR_REGEX.test(val)) {
      if (!attrMap) {
        attrMap = new Map<string, string>();
        rawAttrOriginals.set(el, attrMap);
      }
      attrMap.set(attr, val);
      const next = translateText(val, lang);
      if (next !== val) {
        el.setAttribute(attr, next);
      }
    }
  }
}

function translateSubtree(root: Node, lang: AppLanguage): void {
  if (root.nodeType === Node.TEXT_NODE) {
    processTextNode(root as Text, lang);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE) return;

  const rootEl = root as Element;
  processElementAttrs(rootEl, lang);

  const walker = document.createTreeWalker(
    rootEl,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT
  );
  let cur: Node | null = walker.nextNode();
  while (cur) {
    if (cur.nodeType === Node.TEXT_NODE) {
      processTextNode(cur as Text, lang);
    } else if (cur.nodeType === Node.ELEMENT_NODE) {
      processElementAttrs(cur as Element, lang);
    }
    cur = walker.nextNode();
  }
}

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLang] = useState<AppLanguage>(() => detectDeviceLanguage());

  useEffect(() => {
    applyDocumentLanguage(lang);
  }, [lang]);

  useEffect(() => {
    const handleLanguageChange = () => {
      const detected = detectDeviceLanguage();
      applyDocumentLanguage(detected);
      setLang(detected);
    };
    window.addEventListener('languagechange', handleLanguageChange);
    return () => window.removeEventListener('languagechange', handleLanguageChange);
  }, []);

  // Automatic non-destructive DOM translator when device language is non-Arabic
  useEffect(() => {
    const root = document.getElementById('root');
    if (!root) return;

    translateSubtree(root, lang);

    if (lang === 'ar') {
      return;
    }

    let scheduled = false;
    let idleId: number | null = null;
    let timeoutId: number | null = null;
    const pendingNodes = new Set<Node>();

    const flush = () => {
      scheduled = false;
      idleId = null;
      timeoutId = null;
      const items = Array.from(pendingNodes);
      pendingNodes.clear();
      for (const n of items) {
        if (n.isConnected) {
          translateSubtree(n, lang);
        }
      }
    };

    const scheduleFlush = () => {
      if (scheduled || pendingNodes.size === 0) return;
      scheduled = true;
      const ric = (window as any).requestIdleCallback;
      if (typeof ric === 'function') {
        idleId = ric(flush, { timeout: 120 });
      } else {
        timeoutId = window.setTimeout(flush, 48);
      }
    };

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'characterData') {
          pendingNodes.add(m.target);
        } else if (m.type === 'attributes') {
          pendingNodes.add(m.target);
        } else if (m.type === 'childList') {
          m.addedNodes.forEach((n) => pendingNodes.add(n));
        }
      }
      scheduleFlush();
    });

    observer.observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['placeholder', 'title', 'aria-label'],
    });

    return () => {
      observer.disconnect();
      const cic = (window as any).cancelIdleCallback;
      if (idleId !== null && typeof cic === 'function') {
        cic(idleId);
      }
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
      pendingNodes.clear();
    };
  }, [lang]);

  const value = useMemo<I18nContextValue>(() => {
    const dir = getLanguageDirection(lang);
    return {
      lang,
      dir,
      isRtl: dir === 'rtl',
      t: (text: string) => translateText(text, lang),
      countryName: (val: string) => translateCountryNameInText(val, lang),
    };
  }, [lang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useAppI18n(): I18nContextValue {
  return useContext(I18nContext);
}
