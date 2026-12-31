import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { SwipeBottomSheet } from './SwipeBottomSheet.tsx';
import { compressImage } from '../App.tsx';
import { CountryFlagBadge } from './CountryFlagDisplay.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

export interface CountryOption {
  flag: string;
  name: string;
  code: string;
}

const COUNTRY_CODE_BY_FLAG: Record<string, string> = {
  '🇸🇦': 'SA',
  '🇦🇪': 'AE',
  '🇶🇦': 'QA',
  '🇰🇼': 'KW',
  '🇴🇲': 'OM',
  '🇧🇭': 'BH',
  '🇮🇶': 'IQ',
  '🇪🇬': 'EG',
  '🇯🇴': 'JO',
  '🇸🇾': 'SY',
  '🇱🇧': 'LB',
  '🇵🇸': 'PS',
  '🇾🇪': 'YE',
  '🇩🇿': 'DZ',
  '🇲🇦': 'MA',
  '🇹🇳': 'TN',
  '🇱🇾': 'LY',
  '🇸🇩': 'SD',
  '🇸🇴': 'SO',
  '🇹🇷': 'TR',
  '🇵🇰': 'PK',
  '🇮🇳': 'IN',
  '🇧🇩': 'BD',
  '🇮🇩': 'ID',
  '🇵🇭': 'PH',
  '🇲🇾': 'MY',
  '🇮🇷': 'IR',
  '🇩🇪': 'DE',
  '🇺🇸': 'US',
};

interface EditProfileScreenProps {
  profileName: string;
  setProfileName: (val: string) => void;
  profileAvatar: string;
  setProfileAvatar: (val: string) => void;
  profileBio: string;
  setProfileBio: (val: string) => void;
  profileAlbum: string[];
  setProfileAlbum: React.Dispatch<React.SetStateAction<string[]>>;
  profileGender: 'ذكر' | 'أنثى';
  setProfileGender: (val: 'ذكر' | 'أنثى') => void;
  profileBirthDate: string;
  setProfileBirthDate: (val: string) => void;
  profileCountry: string;
  setProfileCountry: (val: string) => void;
  countries: Array<{ flag: string; name: string }>;
  initialSnapshot: {
    name: string;
    avatar: string;
    bio: string;
    album: string[];
    gender: 'ذكر' | 'أنثى';
    birthDate: string;
    country: string;
  };
  authError: string;
  setAuthError: (val: string) => void;
  onImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
  canUseAnimatedAvatar?: boolean;
}

function formatBirthDateDisplay(isoDate: string): string {
  if (!isoDate) return '01/01/2000';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  return isoDate;
}

function extractCountryDisplay(countryStr: string, countries: Array<{ flag: string; name: string }>) {
  const trimmed = String(countryStr || '').trim();
  const flagMatch = countries.find((c) => trimmed.startsWith(c.flag) || trimmed.includes(c.name));
  if (flagMatch) {
    return {
      flag: flagMatch.flag,
      code: COUNTRY_CODE_BY_FLAG[flagMatch.flag] || flagMatch.name,
    };
  }
  const firstToken = trimmed.split(/\s+/)[0] || '🇸🇦';
  const code = COUNTRY_CODE_BY_FLAG[firstToken] || (trimmed.replace(firstToken, '').trim() || 'SA');
  return { flag: firstToken, code };
}

export const EditProfileScreen: React.FC<EditProfileScreenProps> = ({
  profileName,
  setProfileName,
  profileAvatar,
  setProfileAvatar: _setProfileAvatar,
  profileBio,
  setProfileBio,
  profileAlbum,
  setProfileAlbum,
  profileGender,
  setProfileGender,
  profileBirthDate,
  setProfileBirthDate,
  profileCountry,
  setProfileCountry,
  countries,
  initialSnapshot,
  authError,
  setAuthError,
  onImageUpload,
  onSubmit,
  onCancel,
  canUseAnimatedAvatar = false,
}) => {
  const { dir, countryName } = useAppI18n();
  const [showGenderPicker, setShowGenderPicker] = useState(false);
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [previewAlbumUrl, setPreviewAlbumUrl] = useState<string | null>(null);
  const bioInputRef = useRef<HTMLInputElement | null>(null);
  const albumInputRef = useRef<HTMLInputElement | null>(null);

  const hasChanges = useMemo(() => {
    if (profileName.trim() !== initialSnapshot.name.trim()) return true;
    if (profileAvatar !== initialSnapshot.avatar) return true;
    if (profileBio.trim() !== initialSnapshot.bio.trim()) return true;
    if (profileGender !== initialSnapshot.gender) return true;
    if (profileBirthDate !== initialSnapshot.birthDate) return true;
    if (profileCountry !== initialSnapshot.country) return true;
    if (profileAlbum.length !== initialSnapshot.album.length) return true;
    for (let i = 0; i < profileAlbum.length; i++) {
      if (profileAlbum[i] !== initialSnapshot.album[i]) return true;
    }
    return false;
  }, [
    profileName,
    profileAvatar,
    profileBio,
    profileGender,
    profileBirthDate,
    profileCountry,
    profileAlbum,
    initialSnapshot,
  ]);

  const canSave = hasChanges && Boolean(profileName.trim()) && Boolean(profileBirthDate);
  const countryDisplay = extractCountryDisplay(profileCountry, countries);
  const normalizedCountrySelectValue = useMemo(() => {
    const trimmed = String(profileCountry || '').trim();
    const matched = countries.find(
      (c) => trimmed.startsWith(c.flag) || (c.name && trimmed.includes(c.name))
    );
    return matched ? `${matched.flag} ${matched.name}` : `${countries[0]?.flag || '🇸🇦'} ${countries[0]?.name || 'السعودية'}`;
  }, [profileCountry, countries]);

  const handleAlbumUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setAuthError('');

    const slotsLeft = Math.max(0, 6 - profileAlbum.length);
    const batch = files.slice(0, slotsLeft);
    const nextImages: string[] = [];

    for (const file of batch) {
      if (file.size > 8 * 1024 * 1024) {
        setAuthError('حجم إحدى الصور كبير جداً (الحد الأقصى 8 ميجابايت)');
        continue;
      }
      const dataUrl = await new Promise<string | null>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      });
      if (dataUrl) {
        try {
          const compressed = await compressImage(dataUrl, 720, 720, 0.84);
          nextImages.push(compressed);
        } catch {
          nextImages.push(dataUrl);
        }
      }
    }

    if (nextImages.length > 0) {
      setProfileAlbum((prev) => [...prev, ...nextImages].slice(0, 6));
    }
  };

  const handleRemoveAlbumPhoto = (idx: number) => {
    setProfileAlbum((prev) => prev.filter((_, i) => i !== idx));
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-white text-[#111827] flex flex-col font-sans overflow-hidden select-none gpu-layer"
      dir={dir}
    >
      {/* Top Soft Pastel Glow matching reference screenshot */}
      <div
        className="absolute inset-x-0 top-0 h-52 pointer-events-none"
        style={{
          background:
            'linear-gradient(125deg, rgba(226,232,255,0.68) 0%, rgba(247,225,244,0.62) 48%, rgba(214,244,252,0.68) 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.95) 28%, rgba(0,0,0,0) 100%)',
          maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.95) 28%, rgba(0,0,0,0) 100%)',
        }}
      />

      {/* Hidden File Inputs (accessible sr-only for Android/WebView reliability) */}
      <input
        id="edit-profile-avatar-file"
        type="file"
        accept="image/*"
        onChange={onImageUpload}
        className="sr-only"
      />
      <input
        id="edit-profile-album-file"
        ref={albumInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={(e) => void handleAlbumUpload(e)}
        className="sr-only"
      />

      {/* Header */}
      <header
        style={{ paddingTop: 'calc(0.55rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
        className="relative z-10 px-4 pb-2 flex items-center justify-between shrink-0"
      >
        <button
          type="button"
          onClick={onCancel}
          className="w-9 h-9 rounded-full flex items-center justify-center text-[#111827] hover:bg-black/5 active:scale-90 transition-all cursor-pointer"
          aria-label="رجوع"
        >
          <ChevronRight size={24} strokeWidth={2.1} className="rtl-flip" />
        </button>

        <h1 className="text-[17px] font-black text-[#111827] tracking-tight">تعديل</h1>

        <div className="w-9 h-9" />
      </header>

      {/* Scrollable Body */}
      <form
        id="edit-profile-form"
        onSubmit={onSubmit}
        className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        <div className="flex-1 min-h-0 overflow-y-auto px-5 pb-6 max-w-md w-full mx-auto">
          {/* Center Circular Avatar with Bottom Frosted "تعديل" Band */}
          <div className="flex flex-col items-center gap-2 mt-2 mb-6">
            <label
              htmlFor="edit-profile-avatar-file"
              className="relative w-[86px] h-[86px] rounded-full overflow-hidden border-[2.5px] border-white shadow-[0_6px_18px_rgba(17,24,39,0.1)] bg-[#F3F4F6] cursor-pointer active:scale-95 transition-transform block"
            >
              {profileAvatar ? (
                <img
                  src={profileAvatar}
                  alt="صورة الملف الشخصي"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs font-bold text-[#9CA3AF]">
                  صورة
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 h-[25px] bg-white/92 flex items-center justify-center">
                <span className="text-[11px] font-bold text-[#374151]">تعديل</span>
              </div>
            </label>
            <span className={`text-[10.5px] font-bold ${canUseAnimatedAvatar ? 'text-amber-600' : 'text-[#6B7280]'}`}>
              {canUseAnimatedAvatar ? 'يمكنك رفع صورة متحركة بصيغة GIF' : 'الصورة المتحركة متاحة لأعضاء VIP 6 و 7 و 8 فقط'}
            </span>
          </div>

          {/* ألبومي (My Album) */}
          <section className="mb-6">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[15px] font-black text-[#111827]">ألبومي</span>
              <button
                type="button"
                onClick={() => albumInputRef.current?.click()}
                className="text-[#6B7280] hover:text-[#111827] p-1 cursor-pointer"
                aria-label="إضافة إلى ألبومي"
              >
                <ChevronLeft size={17} strokeWidth={2.1} className="rtl-flip" />
              </button>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              {profileAlbum.map((imgUrl, idx) => (
                <div
                  key={`${idx}-${imgUrl.slice(0, 24)}`}
                  className="relative w-[78px] h-[78px] rounded-xl overflow-hidden bg-[#F3F4F6] shrink-0 group"
                >
                  <img
                    src={imgUrl}
                    alt={`صورة الألبوم ${idx + 1}`}
                    onClick={() => setPreviewAlbumUrl(imgUrl)}
                    className="w-full h-full object-cover cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveAlbumPhoto(idx);
                    }}
                    className="absolute top-1 end-1 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-rose-600 transition-colors cursor-pointer"
                    aria-label="حذف الصورة"
                  >
                    <X size={11} strokeWidth={2.8} />
                  </button>
                </div>
              ))}

              {profileAlbum.length < 6 && (
                <label
                  htmlFor="edit-profile-album-file"
                  className="w-[78px] h-[78px] rounded-xl bg-[#F6F6F8] hover:bg-[#EEEEF2] flex items-center justify-center cursor-pointer transition-colors shrink-0"
                  title="إضافة صورة للألبوم"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="w-[24px] h-[24px] text-[#111827]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="3" y="3" width="18" height="18" rx="5" />
                    <circle cx="12" cy="12" r="4" />
                    <circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none" />
                  </svg>
                </label>
              )}
            </div>
          </section>

          {/* BIO */}
          <section className="mb-5">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[14px] font-black text-[#111827] tracking-wide">BIO</span>
              <button
                type="button"
                onClick={() => bioInputRef.current?.focus()}
                className="text-[#6B7280] hover:text-[#111827] p-1 cursor-pointer"
                aria-label="تعديل السيرة الذاتية"
              >
                <ChevronLeft size={17} strokeWidth={2.1} className="rtl-flip" />
              </button>
            </div>

            <div className="bg-[#F6F6F8] rounded-2xl px-4 py-3.5">
              <input
                ref={bioInputRef}
                type="text"
                maxLength={120}
                value={profileBio}
                onChange={(e) => setProfileBio(e.target.value)}
                placeholder="...."
                className="w-full bg-transparent text-[14px] font-medium text-[#111827] placeholder:text-[#6B7280] outline-none text-start"
              />
            </div>
          </section>

          <div className="h-px bg-[#F3F4F6] my-3" />

          {/* معلومات (Information) */}
          <section>
            <h2 className="text-[15px] font-black text-[#111827] mb-1.5 text-start">معلومات</h2>

            <div className="divide-y divide-[#F3F4F6]">
              {/* 1. Name Row */}
              <div className="py-3.5 flex items-center gap-3">
                <svg
                  viewBox="0 0 24 24"
                  className="w-[21px] h-[21px] text-[#111827] shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 20c4.418 0 8-3.358 8-7.5S16.418 5 12 5 4 8.358 4 12.5c0 1.65.565 3.175 1.522 4.415L4.5 20l3.48-.89A8.5 8.5 0 0 0 12 20Z" />
                  <circle cx="9.8" cy="12" r="0.9" fill="currentColor" stroke="none" />
                  <circle cx="14.2" cy="12" r="0.9" fill="currentColor" stroke="none" />
                </svg>

                <input
                  type="text"
                  required
                  maxLength={20}
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder="الاسم"
                  className="flex-1 min-w-0 bg-transparent text-[14px] font-bold text-[#111827] outline-none text-start"
                />

                <span className="text-[12px] font-medium text-[#9CA3AF] tabular-nums shrink-0">
                  {profileName.length}/20
                </span>
              </div>

              {/* 2. Gender Row */}
              <button
                type="button"
                onClick={() => setShowGenderPicker(true)}
                className="w-full py-3.5 flex items-center justify-between gap-3 cursor-pointer text-start"
              >
                <div className="flex items-center gap-3">
                  <svg
                    viewBox="0 0 24 24"
                    className="w-[21px] h-[21px] text-[#111827] shrink-0"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="10.5" cy="13.5" r="4.2" />
                    <path d="M13.5 10.5L18.5 5.5" />
                    <path d="M15 5.5h3.5V9" />
                    <path d="M10.5 17.7v3.3" />
                    <path d="M8.5 19.5h4" />
                  </svg>
                  <span className="text-[14px] font-bold text-[#111827]">{profileGender}</span>
                </div>
              </button>

              {/* 3. Birth Date Row */}
              <div className="relative py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <svg
                    viewBox="0 0 24 24"
                    className="w-[21px] h-[21px] text-[#111827] shrink-0"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 19h16" />
                    <rect x="5" y="13.5" width="14" height="5.5" rx="1.2" />
                    <rect x="7" y="9" width="10" height="4.5" rx="1" />
                    <path d="M12 6.5v2.5" />
                    <circle cx="12" cy="5" r="1.2" fill="currentColor" stroke="none" />
                  </svg>
                  <span dir="ltr" className="text-[14px] font-bold text-[#111827] tabular-nums">
                    {formatBirthDateDisplay(profileBirthDate)}
                  </span>
                </div>

                <ChevronLeft size={16} className="text-[#6B7280] shrink-0 rtl-flip" />

                <input
                  type="date"
                  required
                  value={profileBirthDate}
                  onChange={(e) => setProfileBirthDate(e.target.value)}
                  aria-label="تاريخ الميلاد"
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
              </div>

              {/* 4. Country Row */}
              <button
                type="button"
                onClick={() => setShowCountryPicker(true)}
                className="w-full py-3.5 flex items-center justify-between gap-3 cursor-pointer text-start"
              >
                <div className="flex items-center gap-3">
                  <span className="w-[24px] h-[18px] rounded-[3px] bg-[#F3F4F6] border border-[#E5E7EB] flex items-center justify-center text-[15px] leading-none shrink-0 overflow-hidden">
                    <CountryFlagBadge value={countryDisplay.flag} flagOnly />
                  </span>
                </div>

                <ChevronLeft size={16} className="text-[#6B7280] shrink-0 rtl-flip" />
              </button>
            </div>
          </section>

          {authError && (
            <div className="mt-3 text-rose-600 bg-rose-50 border border-rose-200 px-4 py-2.5 rounded-2xl text-xs font-bold text-center">
              {authError}
            </div>
          )}
        </div>

        {/* Sticky Bottom Save Pill */}
        <div
          style={{ paddingBottom: 'calc(1.25rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
          className="px-5 pt-2.5 bg-white max-w-md w-full mx-auto shrink-0"
        >
          <button
            type="submit"
            disabled={!canSave}
            className={`w-full h-12 rounded-full font-black text-[15px] transition-all ${
              canSave
                ? 'bg-[#111827] hover:bg-[#1F2937] text-white shadow-md cursor-pointer active:scale-[0.99]'
                : 'bg-[#EAEAEA] text-[#B8B8BE] cursor-default'
            }`}
          >
            حفظ
          </button>
        </div>
      </form>

      {/* Clean Gender Selection Sheet */}
      <AnimatePresence>
      {showGenderPicker && (
        <SwipeBottomSheet
          isOpen={showGenderPicker}
          onClose={() => setShowGenderPicker(false)}
          showHandle
          overlayClassName="fixed inset-0 z-[70] flex items-end justify-center"
          backdropClassName="fixed inset-0 bg-black/52"
          sheetStyle={{ paddingBottom: 'calc(1.75rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
          sheetClassName="relative z-10 w-full max-w-md bg-white rounded-t-[26px] px-5 pt-2 space-y-2.5"
        >
            <h3 className="text-sm font-black text-[#111827] text-center mb-3">اختر الجنس</h3>
            {(['ذكر', 'أنثى'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => {
                  setProfileGender(g);
                  setShowGenderPicker(false);
                }}
                className={`w-full h-11 rounded-2xl font-bold text-sm transition-colors cursor-pointer ${
                  profileGender === g
                    ? 'bg-[#111827] text-white'
                    : 'bg-[#F6F6F8] text-[#111827] hover:bg-[#ECECEF]'
                }`}
              >
                {g}
              </button>
            ))}
        </SwipeBottomSheet>
      )}
      </AnimatePresence>

      {/* Clean Country Selection Sheet */}
      <AnimatePresence>
      {showCountryPicker && (
        <SwipeBottomSheet
          isOpen={showCountryPicker}
          onClose={() => setShowCountryPicker(false)}
          showHandle
          overlayClassName="fixed inset-0 z-[70] flex items-end justify-center"
          backdropClassName="fixed inset-0 bg-black/52"
          sheetStyle={{ paddingBottom: 'calc(1.75rem + var(--safe-bottom, env(safe-area-inset-bottom, 0px)))' }}
          sheetClassName="relative z-10 w-full max-w-md bg-white rounded-t-[26px] px-5 pt-2 max-h-[78dvh] flex flex-col gap-3"
        >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#111827]">اختر بلد الإقامة</h3>
              <button
                type="button"
                onClick={() => setShowCountryPicker(false)}
                className="p-1.5 rounded-full hover:bg-[#F3F4F6] text-[#6B7280] cursor-pointer"
                aria-label="إغلاق"
              >
                <X size={16} />
              </button>
            </div>
            <div className="overflow-y-auto space-y-2 pr-0.5">
              {countries.map((c, idx) => {
                const optionValue = `${c.flag} ${c.name}`;
                const isSelected = normalizedCountrySelectValue === optionValue;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setProfileCountry(optionValue);
                      setShowCountryPicker(false);
                    }}
                    className={`w-full px-4 py-3 rounded-2xl font-bold text-sm flex items-center justify-between transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#111827] text-white'
                        : 'bg-[#F6F6F8] text-[#111827] hover:bg-[#ECECEF]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-lg inline-flex items-center">
                        <CountryFlagBadge value={c.flag} flagOnly />
                      </span>
                      <span>{countryName(c.name)}</span>
                    </div>
                    <span dir="ltr" className={`text-xs font-black ${isSelected ? 'text-white/75' : 'text-[#6B7280]'}`}>
                      {COUNTRY_CODE_BY_FLAG[c.flag] || ''}
                    </span>
                  </button>
                );
              })}
            </div>
        </SwipeBottomSheet>
      )}
      </AnimatePresence>

      {/* Optional Lightbox when tapping an album photo */}
      {previewAlbumUrl && (
        <div
          onClick={() => setPreviewAlbumUrl(null)}
          className="fixed inset-0 z-[80] bg-black/85 flex items-center justify-center p-4"
        >
          <img
            src={previewAlbumUrl}
            alt="معاينة الصورة"
            className="max-w-full max-h-[82vh] rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
};
