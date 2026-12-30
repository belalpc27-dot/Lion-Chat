import type { AdminPermissions, StaffRole, User } from '../types';

export const OWNER_USER_ID = 52464;

export type StaffPermissionKey = keyof AdminPermissions;

export interface PermissionDefinition {
  key: StaffPermissionKey;
  label: string;
  description: string;
  recommendedForAdmin: boolean;
  recommendedForSuperAdmin: boolean;
}

export const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  {
    key: 'canBanUsers',
    label: 'حظر وفك حظر الحسابات',
    description: 'حظر الأعضاء المخالفين أو إلغاء الحظر من القائمة',
    recommendedForAdmin: true,
    recommendedForSuperAdmin: true,
  },
  {
    key: 'canBanDevices',
    label: 'حظر الأجهزة (باندفون)',
    description: 'حظر بصمة الهاتف بالكامل وفك الباندفون',
    recommendedForAdmin: false,
    recommendedForSuperAdmin: true,
  },
  {
    key: 'canKickMuteRoom',
    label: 'إشراف وطرد داخل الرومات',
    description: 'كتم المايك، إنزال من المايك، وطرد المخالفين من أي غرفة',
    recommendedForAdmin: true,
    recommendedForSuperAdmin: true,
  },
  {
    key: 'canManageRooms',
    label: 'قفل وإدارة الغرف',
    description: 'قفل وفتح الغرف، تعديل تفاصيل الغرفة وسبب الإغلاق أو حذفها',
    recommendedForAdmin: true,
    recommendedForSuperAdmin: true,
  },
  {
    key: 'canEditUsers',
    label: 'تعديل الهوية والآيدي',
    description: 'تعديل أسماء ومستويات وآيديات الأعضاء',
    recommendedForAdmin: false,
    recommendedForSuperAdmin: true,
  },
  {
    key: 'canBroadcast',
    label: 'إرسال التعميم العام',
    description: 'نشر أو إيقاف الشريط الإداري لجميع المتصلين',
    recommendedForAdmin: false,
    recommendedForSuperAdmin: true,
  },
  {
    key: 'canRechargeCoins',
    label: 'شحن كوينز للأعضاء',
    description: 'إضافة رصيد كوينز فوري لحسابات الأعضاء',
    recommendedForAdmin: false,
    recommendedForSuperAdmin: false,
  },
  {
    key: 'canManageAdmins',
    label: 'تعيين وإدارة الأدمنية',
    description: 'تعيين أو سحب رتبة أدمن وميزاتها (متاح للسوبر أدمن)',
    recommendedForAdmin: false,
    recommendedForSuperAdmin: true,
  },
  {
    key: 'canManageMedia',
    label: 'البنرات والمظهر والدخوليات',
    description: 'تعديل البنرات والأزرار والإيموجيات ودخوليات المتجر',
    recommendedForAdmin: false,
    recommendedForSuperAdmin: false,
  },
];

export const DEFAULT_ADMIN_PERMISSIONS: AdminPermissions = {
  canBanUsers: true,
  canBanDevices: false,
  canManageRooms: true,
  canKickMuteRoom: true,
  canEditUsers: false,
  canRechargeCoins: false,
  canBroadcast: false,
  canManageAdmins: false,
  canManageMedia: false,
};

export const DEFAULT_SUPER_ADMIN_PERMISSIONS: AdminPermissions = {
  canBanUsers: true,
  canBanDevices: true,
  canManageRooms: true,
  canKickMuteRoom: true,
  canEditUsers: true,
  canRechargeCoins: false,
  canBroadcast: true,
  canManageAdmins: true,
  canManageMedia: false,
};

export const OWNER_ALL_PERMISSIONS: AdminPermissions = {
  canBanUsers: true,
  canBanDevices: true,
  canManageRooms: true,
  canKickMuteRoom: true,
  canEditUsers: true,
  canRechargeCoins: true,
  canBroadcast: true,
  canManageAdmins: true,
  canManageMedia: true,
};

export function getUserStaffRole(user?: Partial<User> | null): StaffRole {
  if (!user) return 'user';
  if (Number(user.id) === OWNER_USER_ID || user.role === 'owner') return 'owner';
  if (user.role === 'super_admin') return 'super_admin';
  if (user.role === 'admin') return 'admin';
  return 'user';
}

export function getStaffRoleRank(role: StaffRole | string | undefined | null): number {
  if (role === 'owner') return 3;
  if (role === 'super_admin') return 2;
  if (role === 'admin') return 1;
  return 0;
}

export function getStaffRoleLabel(role: StaffRole | string | undefined | null): string {
  switch (role) {
    case 'owner':
      return 'المالك الأعلى';
    case 'super_admin':
      return 'سوبر أدمن';
    case 'admin':
      return 'أدمن';
    default:
      return 'عضو';
  }
}

export function normalizeAdminPermissions(
  role: StaffRole,
  raw?: Partial<AdminPermissions> | null
): AdminPermissions {
  if (role === 'owner') {
    return { ...OWNER_ALL_PERMISSIONS };
  }
  if (role === 'user') {
    return {};
  }
  const base =
    role === 'super_admin'
      ? DEFAULT_SUPER_ADMIN_PERMISSIONS
      : DEFAULT_ADMIN_PERMISSIONS;
  const source = raw && typeof raw === 'object' ? raw : {};
  const result: AdminPermissions = {
    canBanUsers: typeof source.canBanUsers === 'boolean' ? source.canBanUsers : Boolean(base.canBanUsers),
    canBanDevices: typeof source.canBanDevices === 'boolean' ? source.canBanDevices : Boolean(base.canBanDevices),
    canManageRooms: typeof source.canManageRooms === 'boolean' ? source.canManageRooms : Boolean(base.canManageRooms),
    canKickMuteRoom: typeof source.canKickMuteRoom === 'boolean' ? source.canKickMuteRoom : Boolean(base.canKickMuteRoom),
    canEditUsers: typeof source.canEditUsers === 'boolean' ? source.canEditUsers : Boolean(base.canEditUsers),
    canRechargeCoins: typeof source.canRechargeCoins === 'boolean' ? source.canRechargeCoins : Boolean(base.canRechargeCoins),
    canBroadcast: typeof source.canBroadcast === 'boolean' ? source.canBroadcast : Boolean(base.canBroadcast),
    canManageAdmins:
      role === 'super_admin'
        ? typeof source.canManageAdmins === 'boolean'
          ? source.canManageAdmins
          : Boolean(base.canManageAdmins)
        : false,
    canManageMedia: typeof source.canManageMedia === 'boolean' ? source.canManageMedia : Boolean(base.canManageMedia),
  };
  return result;
}

export function resolveEffectivePermissions(user?: Partial<User> | null): AdminPermissions {
  const role = getUserStaffRole(user);
  return normalizeAdminPermissions(role, user?.adminPermissions || null);
}

export function hasStaffPermission(
  user: Partial<User> | null | undefined,
  permission: StaffPermissionKey
): boolean {
  const role = getUserStaffRole(user);
  if (role === 'owner') return true;
  if (role === 'user') return false;
  const perms = resolveEffectivePermissions(user);
  return Boolean(perms[permission]);
}

export function canAccessStaffDashboard(user?: Partial<User> | null): boolean {
  const role = getUserStaffRole(user);
  return role === 'owner' || role === 'super_admin' || role === 'admin';
}

export function canCallerActOnTarget(
  caller: Partial<User> | null | undefined,
  target: Partial<User> | null | undefined
): boolean {
  const callerRole = getUserStaffRole(caller);
  if (callerRole === 'user') return false;
  if (!target) return true;
  if (Number(target.id) === OWNER_USER_ID) {
    return callerRole === 'owner';
  }
  const targetRole = getUserStaffRole(target);
  if (callerRole === 'owner') return true;
  return getStaffRoleRank(callerRole) > getStaffRoleRank(targetRole);
}
