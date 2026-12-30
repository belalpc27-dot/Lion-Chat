import React, { useState } from 'react';
import type { User } from '../types';
import { getStaffBadgeById, type StaffBadgeItem } from '../data/adminCosmeticsCatalog.ts';
import { getUserStaffRole } from '../utils/staffPermissions.ts';

type StaffBadgeSubject = Partial<Omit<User, 'id' | 'role'>> & {
  id?: number | string;
  role?: string;
};

interface StaffRoleBadgeProps {
  user?: StaffBadgeSubject | null;
  badgeId?: string | null;
  size?: 'xs' | 'sm' | 'md';
  showRoleFallback?: boolean;
  showAllOwned?: boolean;
  className?: string;
}

export function resolveUserDisplayStaffBadges(
  user?: StaffBadgeSubject | null,
  options?: { includeAllOwned?: boolean; includeRoleFallback?: boolean }
): StaffBadgeItem[] {
  const role = getUserStaffRole(user as Partial<User> | null);
  const result: StaffBadgeItem[] = [];
  const seen = new Set<string>();

  const pushId = (id?: string | null) => {
    if (!id || seen.has(id)) return;
    const item = getStaffBadgeById(id);
    if (item) {
      seen.add(item.id);
      result.push(item);
    }
  };

  pushId(user?.staffBadgeId);

  if (options?.includeAllOwned && Array.isArray(user?.ownedStaffBadgeIds)) {
    for (const id of user.ownedStaffBadgeIds) {
      pushId(id);
    }
  }

  if (result.length === 0 && options?.includeRoleFallback && role !== 'user') {
    const fallbackId =
      role === 'owner'
        ? 'badge_golden_owner'
        : role === 'super_admin'
        ? 'badge_country_super_admin'
        : 'badge_golden_wings_admin';
    pushId(fallbackId);
  }

  // Automatically attach the Coin Seller role tag whenever a user has an active recharge agency
  if (Boolean(user?.isRechargeAgent) && (options?.includeAllOwned || result.length === 0)) {
    pushId('badge_coin_seller');
  }

  return result;
}

const SingleStaffBadgeView: React.FC<{
  badge: StaffBadgeItem;
  size: 'xs' | 'sm' | 'md';
  className?: string;
}> = ({ badge, size, className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  const pillSizeClass =
    size === 'xs'
      ? 'h-[19px] px-1.5 text-[9px] gap-1'
      : size === 'md'
      ? 'h-[28px] px-2.5 text-[11px] gap-1.5'
      : 'h-[22px] px-2 text-[10px] gap-1';

  const artworkHeightPx = size === 'xs' ? 20 : size === 'md' ? 32 : 24;
  const crestIconPx = size === 'xs' ? 16 : size === 'md' ? 24 : 19;

  if (badge.renderMode === 'artwork_only' && !imgFailed) {
    return (
      <span
        title={`${badge.name} — ${badge.subtitle}`}
        className={`inline-flex items-center justify-center shrink-0 select-none leading-none ${className}`}
      >
        <img
          src={badge.crestImageUrl}
          alt={badge.name}
          draggable={false}
          onError={() => setImgFailed(true)}
          style={{ height: artworkHeightPx, width: 'auto' }}
          className="object-contain max-w-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.28)]"
        />
      </span>
    );
  }

  return (
    <span
      title={`${badge.name} — ${badge.subtitle}`}
      className={`relative overflow-visible inline-flex items-center rounded-full bg-gradient-to-r ${badge.gradientClass} border ${badge.borderClass} ${badge.textClass} font-black tracking-wide leading-none shadow-sm select-none shrink-0 ${pillSizeClass} ${className}`}
    >
      {!imgFailed && (
        <img
          src={badge.crestImageUrl}
          alt={badge.name}
          draggable={false}
          onError={() => setImgFailed(true)}
          style={{ width: crestIconPx, height: crestIconPx }}
          className="object-contain shrink-0 -my-1 drop-shadow-[0_1px_3px_rgba(0,0,0,0.4)]"
        />
      )}
      <span className="leading-none whitespace-nowrap">{badge.shortLabel}</span>
    </span>
  );
};

export const StaffRoleBadge: React.FC<StaffRoleBadgeProps> = ({
  user,
  badgeId,
  size = 'xs',
  showRoleFallback = false,
  showAllOwned = false,
  className = '',
}) => {
  if (badgeId !== undefined) {
    const directBadge = getStaffBadgeById(badgeId);
    if (directBadge) {
      return <SingleStaffBadgeView badge={directBadge} size={size} className={className} />;
    }
  }

  const badges = resolveUserDisplayStaffBadges(user, {
    includeAllOwned: showAllOwned,
    includeRoleFallback: showRoleFallback,
  });

  if (badges.length === 0) return null;

  if (badges.length === 1) {
    return <SingleStaffBadgeView badge={badges[0]} size={size} className={className} />;
  }

  return (
    <span className={`inline-flex items-center gap-1 flex-wrap shrink-0 ${className}`}>
      {badges.map((b) => (
        <SingleStaffBadgeView key={b.id} badge={b} size={size} />
      ))}
    </span>
  );
};
