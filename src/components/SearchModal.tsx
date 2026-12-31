import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  X,
  ArrowRight,
  MessageSquare,
  Users,
  Radio,
  Shield,
  Copy,
  Check,
  User as UserIcon
} from 'lucide-react';
import { Room, User, Family } from '../types';
import { PalaceTopCanopy } from './RoyalPalaceDecor.tsx';
import { LevelBadgeChip } from './LevelBadgeChip.tsx';
import { StaffRoleBadge } from './StaffRoleBadge.tsx';
import { IdBadgeChip } from './IdBadgeChip.tsx';
import { getUserWealthInfo } from '../utils/levels.ts';
import { resolveFamilyImageSrc } from '../utils/familyImages.ts';
import { CountryFlagBadge } from './CountryFlagDisplay.tsx';
import { useAppI18n } from '../utils/i18n.tsx';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  rooms: Room[];
  registeredUsers: { email: string; password?: string; user: User }[];
  currentUser: User;
  mockSeatUsers?: Record<number, User & { bio?: string }>;
  families?: Family[];
  onSelectRoom: (room: Room) => void;
  onSelectUser: (user: User) => void;
  onOpenDm?: (userId: number) => void;
  onOpenFamily?: (family: Family) => void;
}

type SearchTab = 'rooms' | 'users' | 'family';

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  onClose,
  rooms,
  registeredUsers,
  currentUser,
  mockSeatUsers = {},
  families = [],
  onSelectRoom,
  onSelectUser,
  onOpenDm,
  onOpenFamily,
}) => {
  const { dir } = useAppI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<SearchTab>('rooms');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const inputRef = useRef<HTMLInputElement>(null);

  const markImageFailed = (key: string) => {
    setFailedImages(prev => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  // Auto focus input on open and reset query
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 120);
      return () => clearTimeout(timer);
    } else {
      setSearchQuery('');
    }
  }, [isOpen]);

  const handleCopyId = (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(String(id));
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  // Consolidate unique list of all available users
  const allUsers = useMemo(() => {
    const userMap = new Map<number, User>();

    if (currentUser && currentUser.id) {
      userMap.set(currentUser.id, currentUser);
    }

    if (Array.isArray(registeredUsers)) {
      registeredUsers.forEach(item => {
        if (item?.user?.id) {
          userMap.set(item.user.id, item.user);
        }
      });
    }

    if (mockSeatUsers) {
      Object.values(mockSeatUsers).forEach(u => {
        if (u?.id && !userMap.has(u.id)) {
          userMap.set(u.id, u);
        }
      });
    }

    return Array.from(userMap.values());
  }, [registeredUsers, currentUser, mockSeatUsers]);

  const trimmed = searchQuery.trim().toLowerCase();
  const isNumericOnly = /^\d+$/.test(trimmed);

  // Filter rooms
  const matchedRooms = useMemo(() => {
    if (!trimmed) return [];
    return rooms
      .filter(room => {
        const idStr = String(room.id);
        const name = (room.name || '').toLowerCase();
        const desc = (room.description || '').toLowerCase();

        if (isNumericOnly) {
          return idStr.includes(trimmed);
        }
        return idStr.includes(trimmed) || name.includes(trimmed) || desc.includes(trimmed);
      })
      .sort((a, b) => {
        if (String(a.id) === trimmed) return -1;
        if (String(b.id) === trimmed) return 1;
        return 0;
      });
  }, [rooms, trimmed, isNumericOnly]);

  // Filter users
  const matchedUsers = useMemo(() => {
    if (!trimmed) return [];
    return allUsers
      .filter(u => {
        const idStr = String(u.id);
        const name = (u.name || '').toLowerCase();

        if (isNumericOnly) {
          return idStr.includes(trimmed);
        }
        return idStr.includes(trimmed) || name.includes(trimmed);
      })
      .sort((a, b) => {
        if (String(a.id) === trimmed) return -1;
        if (String(b.id) === trimmed) return 1;
        return 0;
      });
  }, [allUsers, trimmed, isNumericOnly]);

  // Filter real families
  const matchedFamilies = useMemo(() => {
    if (!trimmed) return [];
    return families
      .filter(f => {
        const idStr = String(f.id);
        const name = (f.name || '').toLowerCase();
        const badge = (f.badge || '').toLowerCase();

        if (isNumericOnly) {
          return idStr.includes(trimmed);
        }
        return idStr.includes(trimmed) || name.includes(trimmed) || badge.includes(trimmed);
      })
      .sort((a, b) => {
        if (String(a.id) === trimmed) return -1;
        if (String(b.id) === trimmed) return 1;
        return 0;
      });
  }, [families, trimmed, isNumericOnly]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, x: '100%' }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: '100%' }}
        transition={{ type: 'tween', duration: 0.22, ease: 'easeOut' }}
        className="fixed inset-0 z-[100] bg-[#F7F6FB] text-[#1B1333] flex flex-col w-full h-full font-sans select-none overflow-hidden"
        dir={dir}
      >
        {/* Royal Purple Palace Arch & Lanterns Canopy */}
        <PalaceTopCanopy heightClass="h-28" idSuffix="search" />

        {/* Royal Purple & Gold Top Header with Search Bar */}
        <header
          style={{ paddingTop: 'calc(0.75rem + var(--safe-top, env(safe-area-inset-top, 0px)))' }}
          className="px-3.5 pb-2.5 flex items-center gap-2 shrink-0 relative z-20"
        >
          {/* Back button */}
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-white/95 border border-[#DDD6FE] text-[#6D28D9] flex items-center justify-center hover:bg-[#F5F3FF] active:scale-90 transition-all shrink-0 shadow-xs cursor-pointer"
            aria-label="الرجوع"
            title="رجوع"
          >
            <ArrowRight size={20} className="stroke-[2.4] rtl-flip" />
          </button>

          {/* Rounded Search Bar */}
          <div className="flex-1 bg-white rounded-full h-10 px-3.5 flex items-center border border-[#DDD6FE] shadow-xs focus-within:border-[#7C3AED] focus-within:ring-2 focus-within:ring-[#8B5CF6]/25 transition-all">
            <Search size={17} className="text-[#7C3AED] shrink-0 me-2" />
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'rooms'
                  ? 'يرجى إدخال اسم الغرفة أو المعرف'
                  : activeTab === 'users'
                  ? 'يرجى إدخال اسم المستخدم أو المعرف'
                  : 'يرجى إدخال اسم العائلة أو المعرف'
              }
              className="w-full text-xs sm:text-sm text-[#1B1333] placeholder-[#7E729F] bg-transparent outline-none font-semibold"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  inputRef.current?.focus();
                }}
                className="w-6 h-6 rounded-full bg-[#F7F6FB] border border-[#E5E0F3] hover:bg-[#EDE9FE] text-[#6D28D9] flex items-center justify-center shrink-0 ms-1 active:scale-90 transition-all cursor-pointer"
                title="مسح"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Search Button */}
          <button
            type="button"
            onClick={() => inputRef.current?.focus()}
            className="bg-gradient-to-b from-[#F59E0B] to-[#D97706] border border-[#FDE68A]/70 text-white font-black text-xs sm:text-sm px-4 h-10 rounded-full shadow-xs hover:brightness-105 active:scale-95 transition-all shrink-0 cursor-pointer whitespace-nowrap"
          >
            بحث
          </button>
        </header>

        {/* Clean White Tab Bar with Royal Purple Active Indicator */}
        <nav className="relative z-20 bg-white border-y border-[#E5E0F3] h-11 px-2 flex items-center justify-around shrink-0 shadow-[0_2px_6px_rgba(124,58,237,0.04)]">
          {/* Tab 1: الغرف */}
          <button
            type="button"
            onClick={() => setActiveTab('rooms')}
            className="flex-1 h-full flex flex-col items-center justify-center relative transition-colors cursor-pointer whitespace-nowrap"
          >
            <span
              className={`text-xs sm:text-sm transition-all ${
                activeTab === 'rooms'
                  ? 'text-[#1B1333] font-black scale-105'
                  : 'text-[#5B507A] font-bold hover:text-[#1B1333]'
              }`}
            >
              الغرف
            </span>
            {activeTab === 'rooms' && (
              <motion.div
                layoutId="activeSearchTabIndicator"
                className="absolute bottom-0 h-[3.5px] w-8 sm:w-10 bg-[#7C3AED] rounded-full"
                transition={{ type: 'spring', stiffness: 450, damping: 35 }}
              />
            )}
          </button>

          {/* Vertical Separator */}
          <div className="w-[1px] h-4 bg-[#E5E0F3] shrink-0" />

          {/* Tab 2: المستخدم */}
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className="flex-1 h-full flex flex-col items-center justify-center relative transition-colors cursor-pointer whitespace-nowrap"
          >
            <span
              className={`text-xs sm:text-sm transition-all ${
                activeTab === 'users'
                  ? 'text-[#1B1333] font-black scale-105'
                  : 'text-[#5B507A] font-bold hover:text-[#1B1333]'
              }`}
            >
              المستخدم
            </span>
            {activeTab === 'users' && (
              <motion.div
                layoutId="activeSearchTabIndicator"
                className="absolute bottom-0 h-[3.5px] w-8 sm:w-10 bg-[#7C3AED] rounded-full"
                transition={{ type: 'spring', stiffness: 450, damping: 35 }}
              />
            )}
          </button>

          {/* Vertical Separator */}
          <div className="w-[1px] h-4 bg-[#E5E0F3] shrink-0" />

          {/* Tab 3: العائلة */}
          <button
            type="button"
            onClick={() => setActiveTab('family')}
            className="flex-1 h-full flex flex-col items-center justify-center relative transition-colors cursor-pointer whitespace-nowrap"
          >
            <span
              className={`text-xs sm:text-sm transition-all ${
                activeTab === 'family'
                  ? 'text-[#1B1333] font-black scale-105'
                  : 'text-[#5B507A] font-bold hover:text-[#1B1333]'
              }`}
            >
              العائلة
            </span>
            {activeTab === 'family' && (
              <motion.div
                layoutId="activeSearchTabIndicator"
                className="absolute bottom-0 h-[3.5px] w-8 sm:w-10 bg-[#7C3AED] rounded-full"
                transition={{ type: 'spring', stiffness: 450, damping: 35 }}
              />
            )}
          </button>
        </nav>

        {/* Page Body */}
        <main className="flex-1 overflow-y-auto p-3.5 sm:p-5 max-w-4xl mx-auto w-full relative z-10 scrollbar-none">
          {/* When query is empty */}
          {!trimmed && (
            <div className="h-full flex flex-col items-center justify-center py-20 text-center select-none">
              <div className="w-16 h-16 rounded-full bg-gradient-to-b from-[#F5F3FF] to-[#EDE9FE] border-2 border-[#C4B5FD] text-[#7C3AED] flex items-center justify-center mb-3 shadow-xs">
                <Search size={28} className="stroke-[2.2]" />
              </div>
              <p className="text-[#1B1333] text-sm font-black">
                ابحث برقم المعرف (ID) أو الاسم
              </p>
              <p className="text-[#5B507A] text-xs font-medium mt-1">
                يمكنك البحث عن الغرف الصوتية أو الأعضاء أو العائلات
              </p>
            </div>
          )}

          {/* RESULTS: When query is typed */}
          {trimmed && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {/* TAB 1: ROOMS */}
              {activeTab === 'rooms' && (
                <>
                  {matchedRooms.length === 0 ? (
                    <div className="col-span-full py-16 text-center">
                      <div className="w-14 h-14 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] text-[#7C3AED] flex items-center justify-center mx-auto mb-2.5 shadow-xs">
                        <Radio size={24} />
                      </div>
                      <p className="text-sm font-black text-[#1B1333]">لا توجد غرف مطابقة</p>
                      <p className="text-xs text-[#5B507A] mt-1 font-medium">تأكد من رقم معرف الغرفة أو الاسم</p>
                    </div>
                  ) : (
                    matchedRooms.map(room => (
                      <div
                        key={room.id}
                        onClick={() => {
                          onSelectRoom(room);
                          onClose();
                        }}
                        className="bg-white rounded-2xl p-3 border border-[#E5E0F3] shadow-[0_2px_8px_rgba(124,58,237,0.04)] flex items-center justify-between gap-3 hover:border-[#C4B5FD] hover:shadow-md transition-all cursor-pointer active:scale-[0.99]"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {room.image && !failedImages[`room-${room.id}`] ? (
                            <img
                              src={room.image}
                              alt={room.name}
                              referrerPolicy="no-referrer"
                              onError={() => markImageFailed(`room-${room.id}`)}
                              className="w-13 h-13 rounded-2xl object-cover shrink-0 border-2 border-[#C4B5FD]"
                            />
                          ) : (
                            <div className="w-13 h-13 rounded-2xl bg-gradient-to-b from-[#7C3AED] to-[#6D28D9] border-2 border-[#FDE68A]/70 text-[#FDE68A] flex items-center justify-center shrink-0">
                              <Radio size={22} />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <h4 className="text-sm font-black text-[#1B1333] truncate">
                              {room.name}
                            </h4>
                            <div className="flex items-center gap-2 mt-1">
                              <button
                                type="button"
                                onClick={(e) => handleCopyId(e, room.id)}
                                className="bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] text-[11px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 cursor-pointer hover:bg-[#EDE9FE] transition-colors tabular-nums"
                                title="نسخ المعرف"
                              >
                                <span>ID: {room.id}</span>
                                {copiedId === room.id ? (
                                  <Check size={11} className="text-[#7C3AED]" />
                                ) : (
                                  <Copy size={11} className="text-[#7C3AED]" />
                                )}
                              </button>
                              <span className="text-[11px] text-[#5B507A] font-medium truncate">
                                {room.mode || 'دردشة صوتية'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectRoom(room);
                            onClose();
                          }}
                          className="bg-gradient-to-b from-[#F59E0B] to-[#D97706] border border-[#FDE68A]/70 text-white font-black text-xs px-4 py-2 rounded-full shadow-xs hover:brightness-105 active:scale-95 transition-all shrink-0 cursor-pointer whitespace-nowrap"
                        >
                          انضمام
                        </button>
                      </div>
                    ))
                  )}
                </>
              )}

              {/* TAB 2: USERS */}
              {activeTab === 'users' && (
                <>
                  {matchedUsers.length === 0 ? (
                    <div className="col-span-full py-16 text-center">
                      <div className="w-14 h-14 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] text-[#7C3AED] flex items-center justify-center mx-auto mb-2.5 shadow-xs">
                        <Users size={24} />
                      </div>
                      <p className="text-sm font-black text-[#1B1333]">لا يوجد مستخدم مطابق</p>
                      <p className="text-xs text-[#5B507A] mt-1 font-medium">تأكد من رقم معرف المستخدم أو الاسم</p>
                    </div>
                  ) : (
                    matchedUsers.map(u => (
                      <div
                        key={u.id}
                        onClick={() => {
                          onSelectUser(u);
                          onClose();
                        }}
                        className="bg-white rounded-2xl p-3 border border-[#E5E0F3] shadow-[0_2px_8px_rgba(124,58,237,0.04)] flex items-center justify-between gap-3 hover:border-[#C4B5FD] hover:shadow-md transition-all cursor-pointer active:scale-[0.99]"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {u.avatar && !failedImages[`user-${u.id}`] ? (
                            <img
                              src={u.avatar}
                              alt={u.name}
                              referrerPolicy="no-referrer"
                              onError={() => markImageFailed(`user-${u.id}`)}
                              className="w-12 h-12 rounded-full object-cover shrink-0 border-2 border-[#C4B5FD]"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-full bg-gradient-to-b from-[#F5F3FF] to-[#EDE9FE] border-2 border-[#C4B5FD] text-[#7C3AED] flex items-center justify-center shrink-0">
                              <UserIcon size={22} />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h4 className="text-sm font-black text-[#1B1333] truncate">
                                {u.name}
                              </h4>
                              <StaffRoleBadge user={u} size="xs" showRoleFallback />
                              <LevelBadgeChip
                                level={getUserWealthInfo(u).level || u.level || 1}
                                kind="wealth"
                                size="xs"
                              />
                            </div>
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              <span onClick={(e) => e.stopPropagation()} className="inline-flex items-center">
                                <IdBadgeChip
                                  id={u.id}
                                  size="xs"
                                  copyable
                                  copied={copiedId === u.id}
                                  onCopy={() => handleCopyId({ stopPropagation: () => {} } as any, u.id)}
                                />
                              </span>
                              {u.country && !u.country.includes('الوطن العربي') && (
                                <span className="text-[11px] text-[#5B507A] font-medium inline-flex items-center shrink-0">
                                  <CountryFlagBadge value={u.country} flagOnly />
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {onOpenDm && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenDm(u.id);
                                onClose();
                              }}
                              className="w-9 h-9 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] text-[#7C3AED] hover:bg-[#EDE9FE] flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                              title="محادثة خاصة"
                            >
                              <MessageSquare size={16} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectUser(u);
                              onClose();
                            }}
                            className="bg-[#F7F6FB] border border-[#E5E0F3] hover:bg-[#F5F3FF] text-[#1B1333] font-bold text-xs px-3.5 py-2 rounded-full transition-all active:scale-95 cursor-pointer whitespace-nowrap"
                          >
                            الملف
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </>
              )}

              {/* TAB 3: FAMILY */}
              {activeTab === 'family' && (
                <>
                  {matchedFamilies.length === 0 ? (
                    <div className="col-span-full py-16 text-center">
                      <div className="w-14 h-14 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] text-[#7C3AED] flex items-center justify-center mx-auto mb-2.5 shadow-xs">
                        <Shield size={24} />
                      </div>
                      <p className="text-sm font-black text-[#1B1333]">لا توجد عائلات مطابقة</p>
                      <p className="text-xs text-[#5B507A] mt-1 font-medium">تأكد من رقم معرف العائلة أو الاسم</p>
                    </div>
                  ) : (
                    matchedFamilies.map(fam => (
                      <div
                        key={fam.id}
                        onClick={() => {
                          if (onOpenFamily) {
                            onOpenFamily(fam);
                            onClose();
                          }
                        }}
                        className="bg-white rounded-2xl p-3 border border-[#E5E0F3] shadow-[0_2px_8px_rgba(124,58,237,0.04)] flex items-center justify-between gap-3 hover:border-[#C4B5FD] hover:shadow-md transition-all cursor-pointer active:scale-[0.99]"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <img
                            src={resolveFamilyImageSrc(fam.image)}
                            alt={fam.name}
                            referrerPolicy="no-referrer"
                            onError={() => markImageFailed(`fam-${fam.id}`)}
                            className="w-12 h-12 rounded-2xl object-cover shrink-0 border-2 border-[#C4B5FD] bg-[#F5F3FF]"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <h4 className="text-sm font-black text-[#1B1333] truncate">
                                {fam.name}
                              </h4>
                              <span className="text-[11px] font-black text-[#D97706] shrink-0">
                                · {fam.badge}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <button
                                type="button"
                                onClick={(e) => handleCopyId(e, fam.id)}
                                className="bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] text-[11px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 cursor-pointer hover:bg-[#EDE9FE] transition-colors tabular-nums"
                                title="نسخ المعرف"
                              >
                                <span>ID: {fam.id}</span>
                                {copiedId === fam.id ? (
                                  <Check size={11} className="text-[#7C3AED]" />
                                ) : (
                                  <Copy size={11} className="text-[#7C3AED]" />
                                )}
                              </button>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onOpenFamily) {
                              onOpenFamily(fam);
                              onClose();
                            }
                          }}
                          className="bg-gradient-to-b from-[#F59E0B] to-[#D97706] border border-[#FDE68A]/70 text-white font-black text-xs px-4 py-2 rounded-full shadow-xs hover:brightness-105 active:scale-95 transition-all shrink-0 cursor-pointer whitespace-nowrap"
                        >
                          انضمام
                        </button>
                      </div>
                    ))
                  )}
                </>
              )}
            </div>
          )}
        </main>
      </motion.div>
    </AnimatePresence>
  );
};
