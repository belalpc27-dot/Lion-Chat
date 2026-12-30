import { User } from '../types.ts';

/**
 * Unified Wallet Utility (المحفظة الموحدة)
 * 
 * القواعد الصارمة للمحفظة الموحدة:
 * 1. رصيد الهدايا ورصيد جميع الألعاب الحالية (Fruit77, FishingGame, BearFeastWheel)
 *    وأي لعبة تُضاف في المستقبل هو رصيد واحد موحد (Unified Wallet).
 * 2. لا توجد محافظ منفصلة للألعاب.
 * 3. حقول (gifts, coins, fishingCoins, fruitCoins) تمثل نفس الرصيد بالضبط وتتزامن فوراً.
 */

/**
 * استخراج الرصيد الموحد الحالي للمستخدم بدقة وبدون أي قيم افتراضية وهمية
 */
export function getUnifiedBalance(user?: User | null): number {
  if (!user) return 0;
  const val = typeof user.gifts === 'number' && !isNaN(user.gifts) ? user.gifts
            : typeof user.coins === 'number' && !isNaN(user.coins) ? user.coins
            : typeof user.fruitCoins === 'number' && !isNaN(user.fruitCoins) ? user.fruitCoins
            : typeof user.fishingCoins === 'number' && !isNaN(user.fishingCoins) ? user.fishingCoins
            : 0;
  return Math.max(0, Math.floor(val));
}

/**
 * تحديث ومزامنة الرصيد الموحد عبر جميع الحقول في كائن المستخدم
 */
export function syncUnifiedBalance<T extends User>(user: T, newBalance: number): T {
  const num = Number(newBalance);
  const safeBalance = isNaN(num) ? 0 : Math.max(0, Math.floor(num));
  return {
    ...user,
    gifts: safeBalance,
    coins: safeBalance,
    fishingCoins: safeBalance,
    fruitCoins: safeBalance,
  };
}

/**
 * تنظيف أي مفاتيح تخزين محلية قديمة ومنفصلة للألعاب لضمان عدم وجود أرصدة معزولة
 */
export function purgeLegacyGameStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem('app_fruit_game_coins');
    localStorage.removeItem('app_fishing_game_coins');
  } catch (_) {
    // Ignore storage errors
  }
}
