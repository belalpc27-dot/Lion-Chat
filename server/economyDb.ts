/**
 * Zero-budget, zero-quota, persistent ACID transactional wallet & ledger database.
 * Uses Node.js 22 built-in `node:sqlite` (WAL mode + BEGIN IMMEDIATE transactions).
 *
 * Guarantees:
 * - Atomic balance updates with non-negative CHECK constraints
 * - Optimistic concurrency versioning (`version` column)
 * - Append-only immutable `economy_ledger` audit log
 * - Server-side idempotency keys (prevents double-spend / double-claim on retries)
 * - CSPRNG helpers (`crypto.randomInt` / `crypto.randomBytes`)
 * - Server-authoritative game rounds & bet locking with single settlement/payout
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createRequire } from 'module';

interface SqliteStatementLike {
  run: (...params: unknown[]) => { changes?: number; lastInsertRowid?: number | bigint };
  get: (...params: unknown[]) => Record<string, unknown> | undefined;
  all: (...params: unknown[]) => Array<Record<string, unknown>>;
}

interface SqliteDatabaseLike {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatementLike;
  close: () => void;
}

export type CurrencyType = 'coins' | 'diamonds';

export interface WalletRecord {
  userId: number;
  coins: number;
  diamonds: number;
  version: number;
  updatedAt: number;
}

export interface LedgerEntryRecord {
  id: number;
  createdAt: number;
  userId: number;
  currency: CurrencyType;
  delta: number;
  balanceAfter: number;
  versionAfter: number;
  reason: string;
  refType: string | null;
  refId: string | null;
  actorUserId: number | null;
  idempotencyKey: string | null;
  meta: Record<string, unknown> | null;
}

export interface WalletDeltaRequest {
  userId: number;
  currency: CurrencyType;
  delta: number;
  reason: string;
  refType?: string | null;
  refId?: string | null;
  actorUserId?: number | null;
  idempotencyKey?: string | null;
  expectedVersion?: number | null;
  meta?: Record<string, unknown> | null;
  seedCoins?: number;
  seedDiamonds?: number;
}

export interface CoinflipRoundRecord {
  userId: number;
  roundId: string;
  betAmount: number;
  streak: number;
  hist: Array<'heads' | 'tails'>;
  active: boolean;
  createdAt: number;
}

export interface EconomyTxError extends Error {
  code: 'INSUFFICIENT_BALANCE' | 'VERSION_CONFLICT' | 'INVALID_AMOUNT' | 'ALREADY_SETTLED' | 'NOT_FOUND';
  status: number;
  balance?: number;
  version?: number;
}

function makeEconomyError(
  code: EconomyTxError['code'],
  message: string,
  status: number,
  extra?: { balance?: number; version?: number }
): EconomyTxError {
  const err = new Error(message) as EconomyTxError;
  err.code = code;
  err.status = status;
  if (extra?.balance !== undefined) err.balance = extra.balance;
  if (extra?.version !== undefined) err.version = extra.version;
  return err;
}

const DEFAULT_DB_DIR = path.join(process.cwd(), 'data');
const DEFAULT_DB_PATH = process.env.ECONOMY_DB_PATH
  ? path.resolve(process.env.ECONOMY_DB_PATH)
  : path.join(DEFAULT_DB_DIR, 'economy.sqlite');

function openSqliteDatabase(dbPath: string): SqliteDatabaseLike {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
  const reqFn = createRequire(typeof __filename !== 'undefined' ? __filename : import.meta.url);
  const sqliteMod = reqFn('node:sqlite') as { DatabaseSync: new (filePath: string) => SqliteDatabaseLike };
  return new sqliteMod.DatabaseSync(dbPath);
}

/**
 * Cryptographically strong integer in [0, max) — never uses Math.random().
 */
export function secureRandomInt(max: number): number {
  const safeMax = Math.floor(max);
  if (!Number.isFinite(safeMax) || safeMax <= 1) return 0;
  return crypto.randomInt(0, safeMax);
}

/**
 * Cryptographically strong float in [0, 1) — never uses Math.random().
 */
export function secureRandomFloat(): number {
  // 53 bits of uniform precision
  const buf = crypto.randomBytes(8);
  const high = buf.readUInt32BE(0) >>> 5; // 27 bits
  const low = buf.readUInt32BE(4) >>> 6; // 26 bits
  return (high * 67_108_864 + low) / 9_007_199_254_740_992;
}

/**
 * Server-authoritative lucky gift multiplier roll using CSPRNG.
 */
export function rollLuckyGiftMultiplierCSPRNG(): number {
  const roll = secureRandomFloat();
  if (roll < 0.0003) return 500;
  if (roll < 0.0010) return 100;
  if (roll < 0.0035) return 50;
  if (roll < 0.0115) return 10;
  if (roll < 0.0315) return 5;
  if (roll < 0.0815) return 2;
  if (roll < 0.2115) return 1;
  if (roll < 0.4715) return 0.5;
  return 0;
}

/**
 * Authoritative game definitions for server-side CSPRNG round resolution.
 * Choices & multipliers mirror the existing UI wheels accurately.
 */
export const SERVER_GAME_TABLES: Record<
  'bear-feast' | 'fruit77' | 'fruit-grid',
  {
    choices: Array<{ key: string; weight: number; mult: number; label: string; group?: 'fruit' | 'dish' }>;
  }
> = {
  'bear-feast': {
    choices: [
      { key: 'apple', weight: 24, mult: 5, label: 'تفاحة حمراء', group: 'fruit' },
      { key: 'lemon', weight: 24, mult: 5, label: 'ليمونة صفراء', group: 'fruit' },
      { key: 'strawberry', weight: 24, mult: 5, label: 'فراولة حمراء', group: 'fruit' },
      { key: 'mango', weight: 24, mult: 5, label: 'مانجو صفراء', group: 'fruit' },
      { key: 'fish', weight: 12, mult: 10, label: 'سمكة مطبوخة', group: 'dish' },
      { key: 'burger', weight: 8, mult: 15, label: 'برجر عصيري', group: 'dish' },
      { key: 'pizza', weight: 5, mult: 25, label: 'شريحة بيتزا', group: 'dish' },
      { key: 'chicken', weight: 3, mult: 45, label: 'دجاجة محمرة', group: 'dish' },
    ],
  },
  fruit77: {
    choices: [
      { key: 'watermelon', weight: 45, mult: 2, label: 'بطيخ' },
      { key: 'mango', weight: 45, mult: 2, label: 'مانجو' },
      { key: '77', weight: 10, mult: 8, label: '77 الملكية' },
    ],
  },
  'fruit-grid': {
    choices: [
      { key: 'tomato', weight: 18, mult: 5, label: 'طماطم' },
      { key: 'kiwi', weight: 18, mult: 5, label: 'كيوي' },
      { key: 'orange', weight: 18, mult: 5, label: 'برتقال' },
      { key: 'lemon', weight: 18, mult: 5, label: 'ليمون' },
      { key: 'cherry', weight: 10, mult: 10, label: 'كرز' },
      { key: 'strawberry', weight: 8, mult: 15, label: 'فراولة' },
      { key: 'grape', weight: 6, mult: 25, label: 'عنب' },
      { key: 'watermelon', weight: 4, mult: 40, label: 'بطيخ' },
    ],
  },
};

export interface GameRoundResult {
  key: string;
  mult: number;
  label: string;
  specialEvent?: 'fruit_plate' | 'pizza_plate' | null;
  winningKeys?: string[];
}

export interface SkyThroneSessionRecord {
  userId: number;
  active: boolean;
  remaining: number;
  baseBet: number;
  anteBet: boolean;
  globalMultiplier: number;
  pendingPayout: number;
  totalSpins: number;
  updatedAt: number;
}

export interface FishingSessionRecord {
  userId: number;
  spent: number;
  earned: number;
  firedBudget: number;
  pendingHookCost: number;
  pendingHookCount: number;
  pendingHookPower: number;
  pendingLaserCount: number;
  pendingLaserPower: number;
  barrelSpentProgress: number;
  barrelMaxPower: number;
  lastBarrelAt: number;
  updatedAt: number;
}

export type CrashBetStatus = 'locked' | 'active' | 'cashed' | 'crashed' | 'cancelled';

export interface CrashBetRecord {
  betId: string;
  roundId: number;
  userId: number;
  userName: string;
  userAvatar: string;
  panelId: number;
  betAmount: number;
  autoTargetMult: number | null;
  status: CrashBetStatus;
  cashoutMult: number | null;
  winAmount: number;
  createdAt: number;
  settledAt: number | null;
}

export type CrashEngineState = 'WAITING' | 'LOCKED' | 'RUNNING' | 'CRASHED' | 'SETTLED';

export interface CrashRoundRecord {
  roundId: number;
  phase: 'wait' | 'launch' | 'fly' | 'crash';
  engineState?: CrashEngineState;
  crashAt: number | null;
  serverSeed?: string | null;
  serverSeedHash?: string | null;
  clientSeed?: string | null;
  startedAt: number;
  lockedAt?: number | null;
  settledAt: number | null;
}

export function pickWeightedChoiceCSPRNG(gameKey: 'bear-feast' | 'fruit77' | 'fruit-grid'): GameRoundResult {
  const table = SERVER_GAME_TABLES[gameKey];

  if (gameKey === 'bear-feast') {
    const specialRoll = secureRandomFloat();
    if (specialRoll < 0.04) {
      const fruits = table.choices.filter((c) => c.group === 'fruit');
      const anchor = fruits[secureRandomInt(fruits.length)];
      return {
        key: anchor.key,
        mult: 5,
        label: 'صحن الفواكه',
        specialEvent: 'fruit_plate',
        winningKeys: fruits.map((f) => f.key),
      };
    }
    if (specialRoll < 0.07) {
      const dishes = table.choices.filter((c) => c.group === 'dish');
      const anchor = dishes[secureRandomInt(dishes.length)];
      return {
        key: anchor.key,
        mult: anchor.mult,
        label: 'صحن البيتزا',
        specialEvent: 'pizza_plate',
        winningKeys: dishes.map((d) => d.key),
      };
    }
  }

  const totalWeight = table.choices.reduce((sum, c) => sum + c.weight, 0);
  let ticket = secureRandomInt(totalWeight);
  for (const choice of table.choices) {
    if (ticket < choice.weight) {
      return {
        key: choice.key,
        mult: choice.mult,
        label: choice.label,
        specialEvent: null,
        winningKeys: [choice.key],
      };
    }
    ticket -= choice.weight;
  }
  const fallback = table.choices[0];
  return {
    key: fallback.key,
    mult: fallback.mult,
    label: fallback.label,
    specialEvent: null,
    winningKeys: [fallback.key],
  };
}

export class EconomyDatabase {
  private db: SqliteDatabaseLike;
  public readonly dbPath: string;

  constructor(dbPath: string = DEFAULT_DB_PATH) {
    this.dbPath = dbPath;
    this.db = openSqliteDatabase(dbPath);
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA busy_timeout = 5000;
      PRAGMA cache_size = -16000;
      PRAGMA temp_store = MEMORY;
      PRAGMA mmap_size = 67108864;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS wallets (
        user_id INTEGER PRIMARY KEY,
        coins INTEGER NOT NULL DEFAULT 0 CHECK (coins >= 0),
        diamonds INTEGER NOT NULL DEFAULT 0 CHECK (diamonds >= 0),
        version INTEGER NOT NULL DEFAULT 1,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS economy_ledger (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        currency TEXT NOT NULL CHECK (currency IN ('coins', 'diamonds')),
        delta INTEGER NOT NULL,
        balance_after INTEGER NOT NULL,
        version_after INTEGER NOT NULL,
        reason TEXT NOT NULL,
        ref_type TEXT,
        ref_id TEXT,
        actor_user_id INTEGER,
        idempotency_key TEXT,
        meta_json TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_ledger_user_id ON economy_ledger(user_id, id DESC);
      CREATE INDEX IF NOT EXISTS idx_ledger_created ON economy_ledger(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_ledger_reason ON economy_ledger(reason, id DESC);
      CREATE INDEX IF NOT EXISTS idx_ledger_idem ON economy_ledger(idempotency_key);

      CREATE TABLE IF NOT EXISTS idempotency_keys (
        idem_key TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        endpoint TEXT NOT NULL,
        response_json TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS game_rounds (
        round_key TEXT PRIMARY KEY,
        game_key TEXT NOT NULL,
        epoch INTEGER NOT NULL,
        result_json TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        settled_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS game_bets (
        bet_id TEXT PRIMARY KEY,
        game_key TEXT NOT NULL,
        epoch INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        choice_key TEXT NOT NULL,
        amount INTEGER NOT NULL CHECK (amount > 0),
        status TEXT NOT NULL,
        payout INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        settled_at INTEGER
      );

      CREATE INDEX IF NOT EXISTS idx_game_bets_round ON game_bets(game_key, epoch);
      CREATE INDEX IF NOT EXISTS idx_game_bets_user ON game_bets(user_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS sky_throne_sessions (
        user_id INTEGER PRIMARY KEY,
        active INTEGER NOT NULL DEFAULT 0,
        remaining INTEGER NOT NULL DEFAULT 0,
        base_bet INTEGER NOT NULL DEFAULT 4000,
        ante_bet INTEGER NOT NULL DEFAULT 0,
        global_multiplier INTEGER NOT NULL DEFAULT 0,
        pending_payout INTEGER NOT NULL DEFAULT 0,
        total_spins INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS fishing_sessions (
        user_id INTEGER PRIMARY KEY,
        spent INTEGER NOT NULL DEFAULT 0,
        earned INTEGER NOT NULL DEFAULT 0,
        fired_budget INTEGER NOT NULL DEFAULT 0,
        pending_hook_cost INTEGER NOT NULL DEFAULT 0,
        pending_hook_count INTEGER NOT NULL DEFAULT 0,
        pending_hook_power INTEGER NOT NULL DEFAULT 0,
        pending_laser_count INTEGER NOT NULL DEFAULT 0,
        pending_laser_power INTEGER NOT NULL DEFAULT 0,
        barrel_spent_progress INTEGER NOT NULL DEFAULT 0,
        barrel_max_power INTEGER NOT NULL DEFAULT 0,
        last_barrel_at INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS fishing_caught_fish (
        user_id INTEGER NOT NULL,
        fish_id TEXT NOT NULL,
        fish_type TEXT NOT NULL,
        payout INTEGER NOT NULL DEFAULT 0,
        caught_at INTEGER NOT NULL,
        PRIMARY KEY (user_id, fish_id)
      );

      CREATE INDEX IF NOT EXISTS idx_fishing_caught_at ON fishing_caught_fish(caught_at);

      CREATE TABLE IF NOT EXISTS crash_rounds (
        round_id INTEGER PRIMARY KEY,
        phase TEXT NOT NULL,
        crash_at REAL,
        started_at INTEGER NOT NULL,
        settled_at INTEGER
      );

      CREATE TABLE IF NOT EXISTS crash_bets (
        bet_id TEXT PRIMARY KEY,
        round_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        user_name TEXT NOT NULL,
        user_avatar TEXT NOT NULL DEFAULT '',
        panel_id INTEGER NOT NULL DEFAULT 1,
        bet_amount INTEGER NOT NULL CHECK (bet_amount > 0),
        auto_target_mult REAL,
        status TEXT NOT NULL CHECK (status IN ('locked', 'active', 'cashed', 'crashed', 'cancelled')),
        cashout_mult REAL,
        win_amount INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        settled_at INTEGER
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_crash_one_bet_per_round
        ON crash_bets(round_id, user_id) WHERE status != 'cancelled';
      CREATE INDEX IF NOT EXISTS idx_crash_bets_round ON crash_bets(round_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_crash_bets_user ON crash_bets(user_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_crash_rounds_settled ON crash_rounds(settled_at DESC);

      CREATE TABLE IF NOT EXISTS coinflip_rounds (
        user_id INTEGER PRIMARY KEY,
        round_id TEXT NOT NULL,
        bet_amount INTEGER NOT NULL,
        streak INTEGER NOT NULL DEFAULT 0,
        hist_json TEXT NOT NULL DEFAULT '[]',
        active INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL
      );
    `);

    // Safe additive migrations for pre-existing SQLite databases
    const fishingCols = new Set(
      (this.db.prepare('PRAGMA table_info(fishing_sessions)').all() as Array<{ name: string }>).map((c) => c.name)
    );
    const migrations: Array<[string, string]> = [
      ['pending_hook_power', 'ALTER TABLE fishing_sessions ADD COLUMN pending_hook_power INTEGER NOT NULL DEFAULT 0'],
      ['pending_laser_count', 'ALTER TABLE fishing_sessions ADD COLUMN pending_laser_count INTEGER NOT NULL DEFAULT 0'],
      ['pending_laser_power', 'ALTER TABLE fishing_sessions ADD COLUMN pending_laser_power INTEGER NOT NULL DEFAULT 0'],
      ['barrel_spent_progress', 'ALTER TABLE fishing_sessions ADD COLUMN barrel_spent_progress INTEGER NOT NULL DEFAULT 0'],
      ['barrel_max_power', 'ALTER TABLE fishing_sessions ADD COLUMN barrel_max_power INTEGER NOT NULL DEFAULT 0'],
      ['last_barrel_at', 'ALTER TABLE fishing_sessions ADD COLUMN last_barrel_at INTEGER NOT NULL DEFAULT 0'],
    ];
    for (const [col, sql] of migrations) {
      if (!fishingCols.has(col)) {
        this.db.exec(sql);
      }
    }

    const crashRoundCols = new Set(
      (this.db.prepare('PRAGMA table_info(crash_rounds)').all() as Array<{ name: string }>).map((c) => c.name)
    );
    const crashMigrations: Array<[string, string]> = [
      ['engine_state', "ALTER TABLE crash_rounds ADD COLUMN engine_state TEXT NOT NULL DEFAULT 'WAITING'"],
      ['locked_at', 'ALTER TABLE crash_rounds ADD COLUMN locked_at INTEGER'],
      ['server_seed', 'ALTER TABLE crash_rounds ADD COLUMN server_seed TEXT'],
      ['server_seed_hash', 'ALTER TABLE crash_rounds ADD COLUMN server_seed_hash TEXT'],
      ['client_seed', 'ALTER TABLE crash_rounds ADD COLUMN client_seed TEXT'],
    ];
    for (const [col, sql] of crashMigrations) {
      if (!crashRoundCols.has(col)) {
        this.db.exec(sql);
      }
    }
  }

  public runTransaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const result = fn();
      this.db.exec('COMMIT;');
      return result;
    } catch (err) {
      try {
        this.db.exec('ROLLBACK;');
      } catch {
        // ignore rollback error
      }
      throw err;
    }
  }

  public close(): void {
    try {
      this.db.close();
    } catch {
      // ignore close error
    }
  }

  private mapWalletRow(row: Record<string, unknown>): WalletRecord {
    return {
      userId: Number(row.user_id),
      coins: Number(row.coins),
      diamonds: Number(row.diamonds),
      version: Number(row.version),
      updatedAt: Number(row.updated_at),
    };
  }

  private ensureWalletUnsafe(userId: number, seedCoins = 0, seedDiamonds = 0): WalletRecord {
    const uid = Math.floor(Number(userId));
    const existing = this.db
      .prepare('SELECT user_id, coins, diamonds, version, updated_at FROM wallets WHERE user_id = ?')
      .get(uid);
    if (existing) {
      return this.mapWalletRow(existing);
    }
    const now = Date.now();
    const safeCoins = Math.max(0, Math.floor(Number(seedCoins) || 0));
    const safeDiamonds = Math.max(0, Math.floor(Number(seedDiamonds) || 0));
    this.db
      .prepare('INSERT INTO wallets (user_id, coins, diamonds, version, updated_at) VALUES (?, ?, ?, 1, ?)')
      .run(uid, safeCoins, safeDiamonds, now);

    if (safeCoins > 0) {
      this.insertLedgerUnsafe({
        createdAt: now,
        userId: uid,
        currency: 'coins',
        delta: safeCoins,
        balanceAfter: safeCoins,
        versionAfter: 1,
        reason: 'initial_seed',
        refType: 'migration',
        refId: String(uid),
        actorUserId: null,
        idempotencyKey: `seed:coins:${uid}`,
        meta: { source: 'registeredUsersStore' },
      });
    }
    if (safeDiamonds > 0) {
      this.insertLedgerUnsafe({
        createdAt: now,
        userId: uid,
        currency: 'diamonds',
        delta: safeDiamonds,
        balanceAfter: safeDiamonds,
        versionAfter: 1,
        reason: 'initial_seed',
        refType: 'migration',
        refId: String(uid),
        actorUserId: null,
        idempotencyKey: `seed:diamonds:${uid}`,
        meta: { source: 'registeredUsersStore' },
      });
    }

    return { userId: uid, coins: safeCoins, diamonds: safeDiamonds, version: 1, updatedAt: now };
  }

  private insertLedgerUnsafe(row: {
    createdAt: number;
    userId: number;
    currency: CurrencyType;
    delta: number;
    balanceAfter: number;
    versionAfter: number;
    reason: string;
    refType?: string | null;
    refId?: string | null;
    actorUserId?: number | null;
    idempotencyKey?: string | null;
    meta?: Record<string, unknown> | null;
  }): number {
    const info = this.db
      .prepare(
        `INSERT INTO economy_ledger
          (created_at, user_id, currency, delta, balance_after, version_after, reason, ref_type, ref_id, actor_user_id, idempotency_key, meta_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        row.createdAt,
        row.userId,
        row.currency,
        Math.trunc(row.delta),
        Math.max(0, Math.trunc(row.balanceAfter)),
        Math.max(1, Math.trunc(row.versionAfter)),
        row.reason,
        row.refType ?? null,
        row.refId ?? null,
        row.actorUserId ?? null,
        row.idempotencyKey ?? null,
        row.meta ? JSON.stringify(row.meta) : null
      );
    return Number(info.lastInsertRowid || 0);
  }

  public ensureWallet(userId: number, seedCoins = 0, seedDiamonds = 0): WalletRecord {
    return this.runTransaction(() => this.ensureWalletUnsafe(userId, seedCoins, seedDiamonds));
  }

  public getWallet(userId: number): WalletRecord | null {
    const row = this.db
      .prepare('SELECT user_id, coins, diamonds, version, updated_at FROM wallets WHERE user_id = ?')
      .get(Math.floor(Number(userId)));
    return row ? this.mapWalletRow(row) : null;
  }

  public getCachedIdempotency(idemKey: string | null | undefined, userId?: number, endpoint?: string): unknown | null {
    if (!idemKey || typeof idemKey !== 'string') return null;
    const clean = idemKey.trim();
    if (!clean) return null;
    const row = this.db
      .prepare('SELECT user_id, endpoint, response_json FROM idempotency_keys WHERE idem_key = ?')
      .get(clean);
    if (!row) return null;
    if (userId !== undefined && Number(row.user_id) !== Math.floor(userId)) {
      return null;
    }
    if (endpoint && String(row.endpoint) !== endpoint) {
      return null;
    }
    try {
      return JSON.parse(String(row.response_json));
    } catch {
      return null;
    }
  }

  public saveIdempotency(idemKey: string | null | undefined, userId: number, endpoint: string, response: unknown): void {
    if (!idemKey || typeof idemKey !== 'string') return;
    const clean = idemKey.trim();
    if (!clean) return;
    this.db
      .prepare(
        'INSERT OR IGNORE INTO idempotency_keys (idem_key, user_id, endpoint, response_json, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(clean, Math.floor(userId), endpoint, JSON.stringify(response), Date.now());
  }

  private applyDeltaUnsafe(req: WalletDeltaRequest): { wallet: WalletRecord; ledgerId: number } {
    const uid = Math.floor(Number(req.userId));
    const delta = Math.trunc(Number(req.delta));
    if (!Number.isFinite(uid) || uid <= 0) {
      throw makeEconomyError('INVALID_AMOUNT', 'معرف المستخدم غير صالح', 400);
    }
    if (!Number.isFinite(delta)) {
      throw makeEconomyError('INVALID_AMOUNT', 'قيمة العملية غير صالحة', 400);
    }

    const wallet = this.ensureWalletUnsafe(uid, req.seedCoins, req.seedDiamonds);

    if (req.expectedVersion !== undefined && req.expectedVersion !== null && wallet.version !== Math.floor(req.expectedVersion)) {
      throw makeEconomyError('VERSION_CONFLICT', 'تم تحديث الرصيد من عملية أخرى، أعد المحاولة', 409, {
        balance: req.currency === 'coins' ? wallet.coins : wallet.diamonds,
        version: wallet.version,
      });
    }

    const currentBalance = req.currency === 'coins' ? wallet.coins : wallet.diamonds;
    const nextBalance = currentBalance + delta;
    if (nextBalance < 0) {
      throw makeEconomyError('INSUFFICIENT_BALANCE', req.currency === 'coins' ? 'رصيد الكوينز غير كافٍ' : 'رصيد الألماس غير كافٍ', 400, {
        balance: currentBalance,
        version: wallet.version,
      });
    }

    const now = Date.now();
    const nextVersion = wallet.version + 1;
    const nextCoins = req.currency === 'coins' ? nextBalance : wallet.coins;
    const nextDiamonds = req.currency === 'diamonds' ? nextBalance : wallet.diamonds;

    this.db
      .prepare('UPDATE wallets SET coins = ?, diamonds = ?, version = ?, updated_at = ? WHERE user_id = ?')
      .run(nextCoins, nextDiamonds, nextVersion, now, uid);

    const ledgerId = this.insertLedgerUnsafe({
      createdAt: now,
      userId: uid,
      currency: req.currency,
      delta,
      balanceAfter: nextBalance,
      versionAfter: nextVersion,
      reason: req.reason,
      refType: req.refType ?? null,
      refId: req.refId ?? null,
      actorUserId: req.actorUserId ?? null,
      idempotencyKey: req.idempotencyKey ?? null,
      meta: req.meta ?? null,
    });

    return {
      wallet: { userId: uid, coins: nextCoins, diamonds: nextDiamonds, version: nextVersion, updatedAt: now },
      ledgerId,
    };
  }

  public applyAtomicBatch(
    ops: WalletDeltaRequest[],
    idempotency?: { key: string | null | undefined; userId: number; endpoint: string }
  ): { wallets: Map<number, WalletRecord>; ledgerIds: number[]; replayed?: boolean; cachedResponse?: unknown } {
    return this.runTransaction(() => {
      if (idempotency?.key) {
        const cached = this.getCachedIdempotency(idempotency.key, idempotency.userId, idempotency.endpoint);
        if (cached !== null) {
          return { wallets: new Map(), ledgerIds: [], replayed: true, cachedResponse: cached };
        }
      }

      const wallets = new Map<number, WalletRecord>();
      const ledgerIds: number[] = [];
      for (const op of ops) {
        if (op.delta === 0) {
          const w = this.ensureWalletUnsafe(op.userId, op.seedCoins, op.seedDiamonds);
          wallets.set(w.userId, w);
          continue;
        }
        const { wallet, ledgerId } = this.applyDeltaUnsafe(op);
        wallets.set(wallet.userId, wallet);
        ledgerIds.push(ledgerId);
      }
      return { wallets, ledgerIds, replayed: false };
    });
  }

  public setOwnerAbsoluteCoins(params: {
    userId: number;
    targetCoins: number;
    actorUserId: number;
    reason?: string;
    seedCoins?: number;
    seedDiamonds?: number;
    idempotencyKey?: string | null;
  }): { wallet: WalletRecord; delta: number; ledgerId: number } {
    return this.runTransaction(() => {
      const safeTarget = Math.max(0, Math.floor(Number(params.targetCoins) || 0));
      const w = this.ensureWalletUnsafe(params.userId, params.seedCoins, params.seedDiamonds);
      const delta = safeTarget - w.coins;
      const res = this.applyDeltaUnsafe({
        userId: params.userId,
        currency: 'coins',
        delta,
        reason: params.reason || 'owner_balance_set',
        refType: 'owner_action',
        refId: String(params.actorUserId),
        actorUserId: params.actorUserId,
        idempotencyKey: params.idempotencyKey ?? null,
        meta: { previousCoins: w.coins, targetCoins: safeTarget },
      });
      return { wallet: res.wallet, delta, ledgerId: res.ledgerId };
    });
  }

  public migrateUserId(oldUserId: number, newUserId: number): void {
    if (!oldUserId || !newUserId || oldUserId === newUserId) return;
    this.runTransaction(() => {
      const oldWallet = this.db.prepare('SELECT coins, diamonds, version FROM wallets WHERE user_id = ?').get(oldUserId) as any;
      if (oldWallet) {
        const c = Number(oldWallet.coins) || 0;
        const d = Number(oldWallet.diamonds) || 0;
        this.ensureWalletUnsafe(newUserId, c, d);
        this.db.prepare('UPDATE wallets SET coins = ?, diamonds = ?, version = version + 1 WHERE user_id = ?').run(c, d, newUserId);
        this.db.prepare('DELETE FROM wallets WHERE user_id = ?').run(oldUserId);
      }
    });
  }

  /**
   * Lock a bet inside SQLite atomically BEFORE the round outcome is generated.
   */
  public lockGameBet(params: {
    betId: string;
    gameKey: 'bear-feast' | 'fruit77' | 'fruit-grid' | 'slots-spin';
    epoch: number;
    userId: number;
    choiceKey: string;
    amount: number;
    seedCoins?: number;
    seedDiamonds?: number;
  }): { bet: Record<string, unknown>; wallet: WalletRecord; alreadyPlaced: boolean } {
    return this.runTransaction(() => {
      const safeAmt = Math.floor(Number(params.amount) || 0);
      if (!Number.isFinite(safeAmt) || safeAmt <= 0 || safeAmt > 500_000_000) {
        throw makeEconomyError('INVALID_AMOUNT', 'قيمة الرهان غير صالحة', 400);
      }
      if (params.gameKey !== 'slots-spin') {
        const table = SERVER_GAME_TABLES[params.gameKey];
        if (!table || !table.choices.some((c) => c.key === params.choiceKey)) {
          throw makeEconomyError('INVALID_AMOUNT', 'خيار الرهان غير صالح لهذه اللعبة', 400);
        }
      }

      const existingBet = this.db.prepare('SELECT * FROM game_bets WHERE bet_id = ?').get(params.betId);
      if (existingBet) {
        const wallet = this.ensureWalletUnsafe(params.userId, params.seedCoins, params.seedDiamonds);
        return { bet: existingBet, wallet, alreadyPlaced: true };
      }

      const roundKey = `${params.gameKey}:${params.epoch}`;
      const existingRound = this.db.prepare('SELECT status FROM game_rounds WHERE round_key = ?').get(roundKey);
      if (existingRound && String(existingRound.status) === 'settled') {
        throw makeEconomyError('ALREADY_SETTLED', 'انتهت هذه الجولة بالفعل', 409);
      }

      const debit = this.applyDeltaUnsafe({
        userId: params.userId,
        currency: 'coins',
        delta: -safeAmt,
        reason: `game_bet:${params.gameKey}`,
        refType: 'game_round',
        refId: roundKey,
        actorUserId: params.userId,
        idempotencyKey: `bet:${params.betId}`,
        seedCoins: params.seedCoins,
        seedDiamonds: params.seedDiamonds,
        meta: { choiceKey: params.choiceKey, epoch: params.epoch },
      });

      const now = Date.now();
      this.db
        .prepare(
          `INSERT INTO game_bets (bet_id, game_key, epoch, user_id, choice_key, amount, status, payout, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 'locked', 0, ?)`
        )
        .run(params.betId, params.gameKey, params.epoch, params.userId, params.choiceKey, safeAmt, now);

      return {
        bet: {
          bet_id: params.betId,
          game_key: params.gameKey,
          epoch: params.epoch,
          user_id: params.userId,
          choice_key: params.choiceKey,
          amount: safeAmt,
          status: 'locked',
          payout: 0,
          created_at: now,
        },
        wallet: debit.wallet,
        alreadyPlaced: false,
      };
    });
  }

  /**
   * Generate a single CSPRNG round result and atomically settle ALL locked bets ONCE.
   * Repeated calls return the exact stored result with zero duplicate payouts.
   */
  public refundGameBets(params: {
    gameKey: 'bear-feast' | 'fruit77' | 'fruit-grid';
    epoch: number;
    userId: number;
    seedCoins?: number;
    seedDiamonds?: number;
  }): { refundedAmount: number; refundedCount: number; wallet: WalletRecord } {
    return this.runTransaction(() => {
      const roundKey = `${params.gameKey}:${params.epoch}`;
      const existingRound = this.db.prepare('SELECT status FROM game_rounds WHERE round_key = ?').get(roundKey);
      if (existingRound && String(existingRound.status) === 'settled') {
        throw makeEconomyError('ALREADY_SETTLED', 'انتهت هذه الجولة ولا يمكن إلغاء الرهان', 409);
      }

      const uid = Math.floor(Number(params.userId));
      const lockedBets = this.db
        .prepare("SELECT bet_id, amount FROM game_bets WHERE game_key = ? AND epoch = ? AND user_id = ? AND status = 'locked'")
        .all(params.gameKey, params.epoch, uid);

      if (lockedBets.length === 0) {
        const wallet = this.ensureWalletUnsafe(uid, params.seedCoins, params.seedDiamonds);
        return { refundedAmount: 0, refundedCount: 0, wallet };
      }

      const now = Date.now();
      let totalRefund = 0;
      for (const bet of lockedBets) {
        const amt = Number(bet.amount) || 0;
        const upd = this.db
          .prepare("UPDATE game_bets SET status = 'refunded', payout = 0, settled_at = ? WHERE bet_id = ? AND status = 'locked'")
          .run(now, String(bet.bet_id));
        if (Number(upd.changes || 0) > 0) {
          totalRefund += amt;
        }
      }

      if (totalRefund <= 0) {
        const wallet = this.ensureWalletUnsafe(uid, params.seedCoins, params.seedDiamonds);
        return { refundedAmount: 0, refundedCount: 0, wallet };
      }

      const credited = this.applyDeltaUnsafe({
        userId: uid,
        currency: 'coins',
        delta: totalRefund,
        reason: `game_refund:${params.gameKey}`,
        refType: 'game_round',
        refId: roundKey,
        actorUserId: uid,
        idempotencyKey: `refund:${roundKey}:${uid}:${now}:${secureRandomInt(999999)}`,
        seedCoins: params.seedCoins,
        seedDiamonds: params.seedDiamonds,
        meta: { refundedCount: lockedBets.length, epoch: params.epoch },
      });

      return {
        refundedAmount: totalRefund,
        refundedCount: lockedBets.length,
        wallet: credited.wallet,
      };
    });
  }

  public getGameRound(
    gameKey: 'bear-feast' | 'fruit77' | 'fruit-grid',
    epoch: number
  ): { status: 'settled' | 'resolving' | 'pending'; result: GameRoundResult | null; settledAt: number | null } {
    const roundKey = `${gameKey}:${epoch}`;
    const row = this.db
      .prepare('SELECT result_json, status, settled_at FROM game_rounds WHERE round_key = ?')
      .get(roundKey);
    if (!row) {
      return { status: 'pending', result: null, settledAt: null };
    }
    return {
      status: String(row.status) === 'settled' ? 'settled' : 'resolving',
      result: JSON.parse(String(row.result_json)) as GameRoundResult,
      settledAt: row.settled_at ? Number(row.settled_at) : null,
    };
  }

  public getRecentGameRounds(
    gameKey: 'bear-feast' | 'fruit77' | 'fruit-grid',
    limit = 20
  ): Array<{ epoch: number; result: GameRoundResult; settledAt: number }> {
    const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));
    const rows = this.db
      .prepare(
        "SELECT epoch, result_json, settled_at FROM game_rounds WHERE game_key = ? AND status = 'settled' ORDER BY epoch DESC LIMIT ?"
      )
      .all(gameKey, safeLimit);
    return rows.map((r) => ({
      epoch: Number(r.epoch),
      result: JSON.parse(String(r.result_json)) as GameRoundResult,
      settledAt: Number(r.settled_at || 0),
    }));
  }

  public getRoundParticipantTotals(
    gameKey: 'bear-feast' | 'fruit77' | 'fruit-grid',
    epoch: number
  ): Array<{ userId: number; totalBet: number; totalPayout: number }> {
    const rows = this.db
      .prepare(
        "SELECT user_id, SUM(amount) AS total_bet, SUM(payout) AS total_payout FROM game_bets WHERE game_key = ? AND epoch = ? AND status IN ('locked', 'settled') GROUP BY user_id"
      )
      .all(gameKey, epoch);
    return rows.map((r) => ({
      userId: Number(r.user_id),
      totalBet: Number(r.total_bet || 0),
      totalPayout: Number(r.total_payout || 0),
    }));
  }

  public settleGameRound(
    gameKey: 'bear-feast' | 'fruit77' | 'fruit-grid',
    epoch: number
  ): {
    roundKey: string;
    result: GameRoundResult;
    payouts: Array<{ userId: number; totalBet: number; totalPayout: number; wallet: WalletRecord }>;
    participants: Array<{ userId: number; totalBet: number; totalPayout: number }>;
    newlySettled: boolean;
  } {
    return this.runTransaction(() => {
      const roundKey = `${gameKey}:${epoch}`;
      const existingRound = this.db.prepare('SELECT result_json, status FROM game_rounds WHERE round_key = ?').get(roundKey);

      let result: GameRoundResult;
      if (existingRound) {
        result = JSON.parse(String(existingRound.result_json));
        if (String(existingRound.status) === 'settled') {
          const participants = this.getRoundParticipantTotals(gameKey, epoch);
          return { roundKey, result, payouts: [], participants, newlySettled: false };
        }
      } else {
        result = pickWeightedChoiceCSPRNG(gameKey);
        this.db
          .prepare(
            'INSERT INTO game_rounds (round_key, game_key, epoch, result_json, status, created_at) VALUES (?, ?, ?, ?, ?, ?)'
          )
          .run(roundKey, gameKey, epoch, JSON.stringify(result), 'resolving', Date.now());
      }

      const choiceMultMap = new Map(SERVER_GAME_TABLES[gameKey].choices.map((c) => [c.key, c]));
      const winningKeysSet = new Set<string>(
        Array.isArray(result.winningKeys) && result.winningKeys.length > 0 ? result.winningKeys : [result.key]
      );

      const bets = this.db
        .prepare("SELECT bet_id, user_id, choice_key, amount FROM game_bets WHERE game_key = ? AND epoch = ? AND status = 'locked'")
        .all(gameKey, epoch);

      const now = Date.now();
      const userSummary = new Map<number, { totalBet: number; totalPayout: number }>();

      for (const bet of bets) {
        const betId = String(bet.bet_id);
        const uid = Number(bet.user_id);
        const amount = Number(bet.amount);
        const choiceKey = String(bet.choice_key);

        let payout = 0;
        if (gameKey === 'bear-feast' && result.specialEvent === 'fruit_plate') {
          const spec = choiceMultMap.get(choiceKey);
          if (spec?.group === 'fruit') payout = Math.floor(amount * 5);
        } else if (gameKey === 'bear-feast' && result.specialEvent === 'pizza_plate') {
          const spec = choiceMultMap.get(choiceKey);
          if (spec?.group === 'dish') payout = Math.floor(amount * spec.mult);
        } else if (winningKeysSet.has(choiceKey)) {
          const spec = choiceMultMap.get(choiceKey);
          payout = Math.floor(amount * (spec?.mult ?? result.mult));
        }

        this.db
          .prepare("UPDATE game_bets SET status = 'settled', payout = ?, settled_at = ? WHERE bet_id = ? AND status = 'locked'")
          .run(payout, now, betId);

        const prev = userSummary.get(uid) || { totalBet: 0, totalPayout: 0 };
        prev.totalBet += amount;
        prev.totalPayout += payout;
        userSummary.set(uid, prev);
      }

      const payouts: Array<{ userId: number; totalBet: number; totalPayout: number; wallet: WalletRecord }> = [];
      for (const [uid, info] of userSummary.entries()) {
        let wallet: WalletRecord;
        if (info.totalPayout > 0) {
          const credited = this.applyDeltaUnsafe({
            userId: uid,
            currency: 'coins',
            delta: info.totalPayout,
            reason: `game_win:${gameKey}`,
            refType: 'game_round',
            refId: roundKey,
            actorUserId: uid,
            idempotencyKey: `payout:${roundKey}:${uid}`,
            meta: {
              winningKey: result.key,
              specialEvent: result.specialEvent ?? null,
              mult: result.mult,
              totalBet: info.totalBet,
            },
          });
          wallet = credited.wallet;
        } else {
          wallet = this.ensureWalletUnsafe(uid);
        }
        payouts.push({ userId: uid, totalBet: info.totalBet, totalPayout: info.totalPayout, wallet });
      }

      this.db
        .prepare("UPDATE game_rounds SET status = 'settled', settled_at = ? WHERE round_key = ?")
        .run(now, roundKey);

      const participants = this.getRoundParticipantTotals(gameKey, epoch);
      return { roundKey, result, payouts, participants, newlySettled: true };
    });
  }

  public executeAtomicGameOps(params: {
    userId: number;
    debitAmount: number;
    creditAmount: number;
    gameKey: string;
    debitReason: string;
    creditReason: string;
    refId: string;
    idempotencyKey?: string | null;
    endpoint?: string;
    meta?: Record<string, unknown> | null;
    seedCoins?: number;
    seedDiamonds?: number;
  }): { wallet: WalletRecord; replayed: boolean; cachedResponse?: unknown } {
    return this.runTransaction(() => {
      if (params.idempotencyKey && params.endpoint) {
        const cached = this.getCachedIdempotency(params.idempotencyKey, params.userId, params.endpoint);
        if (cached !== null) {
          const wallet = this.ensureWalletUnsafe(params.userId, params.seedCoins, params.seedDiamonds);
          return { wallet, replayed: true, cachedResponse: cached };
        }
      }

      let wallet = this.ensureWalletUnsafe(params.userId, params.seedCoins, params.seedDiamonds);
      if (params.debitAmount > 0) {
        wallet = this.applyDeltaUnsafe({
          userId: params.userId,
          currency: 'coins',
          delta: -Math.floor(params.debitAmount),
          reason: params.debitReason,
          refType: 'game_round',
          refId: params.refId,
          actorUserId: params.userId,
          idempotencyKey: params.idempotencyKey ? `debit:${params.idempotencyKey}` : null,
          seedCoins: params.seedCoins,
          seedDiamonds: params.seedDiamonds,
          meta: params.meta ?? null,
        }).wallet;
      }

      if (params.creditAmount > 0) {
        wallet = this.applyDeltaUnsafe({
          userId: params.userId,
          currency: 'coins',
          delta: Math.floor(params.creditAmount),
          reason: params.creditReason,
          refType: 'game_round',
          refId: params.refId,
          actorUserId: params.userId,
          idempotencyKey: params.idempotencyKey ? `credit:${params.idempotencyKey}` : null,
          seedCoins: params.seedCoins,
          seedDiamonds: params.seedDiamonds,
          meta: params.meta ?? null,
        }).wallet;
      }

      return { wallet, replayed: false };
    });
  }

  private getSkyThroneSessionUnsafe(userId: number): SkyThroneSessionRecord {
    const uid = Math.floor(Number(userId));
    const row = this.db.prepare('SELECT * FROM sky_throne_sessions WHERE user_id = ?').get(uid);
    if (!row) {
      return {
        userId: uid,
        active: false,
        remaining: 0,
        baseBet: 4000,
        anteBet: false,
        globalMultiplier: 0,
        pendingPayout: 0,
        totalSpins: 0,
        updatedAt: 0,
      };
    }
    return {
      userId: uid,
      active: Number(row.active) === 1,
      remaining: Number(row.remaining || 0),
      baseBet: Number(row.base_bet || 4000),
      anteBet: Number(row.ante_bet) === 1,
      globalMultiplier: Number(row.global_multiplier || 0),
      pendingPayout: Number(row.pending_payout || 0),
      totalSpins: Number(row.total_spins || 0),
      updatedAt: Number(row.updated_at || 0),
    };
  }

  private saveSkyThroneSessionUnsafe(session: SkyThroneSessionRecord): void {
    this.db
      .prepare(
        `INSERT INTO sky_throne_sessions
           (user_id, active, remaining, base_bet, ante_bet, global_multiplier, pending_payout, total_spins, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           active = excluded.active,
           remaining = excluded.remaining,
           base_bet = excluded.base_bet,
           ante_bet = excluded.ante_bet,
           global_multiplier = excluded.global_multiplier,
           pending_payout = excluded.pending_payout,
           total_spins = excluded.total_spins,
           updated_at = excluded.updated_at`
      )
      .run(
        Math.floor(session.userId),
        session.active ? 1 : 0,
        Math.max(0, Math.floor(session.remaining)),
        Math.max(1, Math.floor(session.baseBet)),
        session.anteBet ? 1 : 0,
        Math.max(0, Math.floor(session.globalMultiplier)),
        Math.max(0, Math.floor(session.pendingPayout)),
        Math.max(0, Math.floor(session.totalSpins)),
        Date.now()
      );
  }

  public getSkyThroneSession(userId: number): SkyThroneSessionRecord {
    return this.getSkyThroneSessionUnsafe(userId);
  }

  public saveSkyThroneSession(session: SkyThroneSessionRecord): void {
    this.saveSkyThroneSessionUnsafe(session);
  }

  public executeSkyThroneSpinAtomic<T>(params: {
    userId: number;
    idempotencyKey: string;
    endpoint: string;
    seedCoins?: number;
    seedDiamonds?: number;
    resolveSpin: (session: SkyThroneSessionRecord) => {
      debitAmount: number;
      creditAmount: number;
      debitReason: string;
      creditReason: string;
      meta: Record<string, unknown>;
      nextSession: SkyThroneSessionRecord;
      payloadWithoutWallet: T;
    };
  }): {
    replayed: boolean;
    cachedResponse?: unknown;
    wallet: WalletRecord;
    session: SkyThroneSessionRecord;
    payloadWithoutWallet?: T;
  } {
    return this.runTransaction(() => {
      const cached = this.getCachedIdempotency(params.idempotencyKey, params.userId, params.endpoint);
      if (cached !== null) {
        const wallet = this.ensureWalletUnsafe(params.userId, params.seedCoins, params.seedDiamonds);
        const session = this.getSkyThroneSessionUnsafe(params.userId);
        return { replayed: true, cachedResponse: cached, wallet, session };
      }

      const session = this.getSkyThroneSessionUnsafe(params.userId);
      const outcome = params.resolveSpin({ ...session });

      let wallet = this.ensureWalletUnsafe(params.userId, params.seedCoins, params.seedDiamonds);
      if (outcome.debitAmount > 0) {
        wallet = this.applyDeltaUnsafe({
          userId: params.userId,
          currency: 'coins',
          delta: -Math.floor(outcome.debitAmount),
          reason: outcome.debitReason,
          refType: 'game_round',
          refId: params.idempotencyKey,
          actorUserId: params.userId,
          idempotencyKey: `debit:${params.idempotencyKey}`,
          seedCoins: params.seedCoins,
          seedDiamonds: params.seedDiamonds,
          meta: outcome.meta,
        }).wallet;
      }

      if (outcome.creditAmount > 0) {
        wallet = this.applyDeltaUnsafe({
          userId: params.userId,
          currency: 'coins',
          delta: Math.floor(outcome.creditAmount),
          reason: outcome.creditReason,
          refType: 'game_round',
          refId: params.idempotencyKey,
          actorUserId: params.userId,
          idempotencyKey: `credit:${params.idempotencyKey}`,
          seedCoins: params.seedCoins,
          seedDiamonds: params.seedDiamonds,
          meta: outcome.meta,
        }).wallet;
      }

      this.saveSkyThroneSessionUnsafe(outcome.nextSession);
      return {
        replayed: false,
        wallet,
        session: outcome.nextSession,
        payloadWithoutWallet: outcome.payloadWithoutWallet,
      };
    });
  }

  private getFishingSessionUnsafe(userId: number): FishingSessionRecord {
    const uid = Math.floor(Number(userId));
    const row = this.db.prepare('SELECT * FROM fishing_sessions WHERE user_id = ?').get(uid);
    if (!row) {
      return {
        userId: uid,
        spent: 0,
        earned: 0,
        firedBudget: 0,
        pendingHookCost: 0,
        pendingHookCount: 0,
        pendingHookPower: 0,
        pendingLaserCount: 0,
        pendingLaserPower: 0,
        barrelSpentProgress: 0,
        barrelMaxPower: 0,
        lastBarrelAt: 0,
        updatedAt: 0,
      };
    }
    return {
      userId: uid,
      spent: Number(row.spent || 0),
      earned: Number(row.earned || 0),
      firedBudget: Number(row.fired_budget || 0),
      pendingHookCost: Number(row.pending_hook_cost || 0),
      pendingHookCount: Number(row.pending_hook_count || 0),
      pendingHookPower: Number(row.pending_hook_power || 0),
      pendingLaserCount: Number(row.pending_laser_count || 0),
      pendingLaserPower: Number(row.pending_laser_power || 0),
      barrelSpentProgress: Number(row.barrel_spent_progress || 0),
      barrelMaxPower: Number(row.barrel_max_power || 0),
      lastBarrelAt: Number(row.last_barrel_at || 0),
      updatedAt: Number(row.updated_at || 0),
    };
  }

  private saveFishingSessionUnsafe(s: FishingSessionRecord): void {
    this.db
      .prepare(
        `INSERT INTO fishing_sessions
           (user_id, spent, earned, fired_budget, pending_hook_cost, pending_hook_count,
            pending_hook_power, pending_laser_count, pending_laser_power,
            barrel_spent_progress, barrel_max_power, last_barrel_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           spent = excluded.spent,
           earned = excluded.earned,
           fired_budget = excluded.fired_budget,
           pending_hook_cost = excluded.pending_hook_cost,
           pending_hook_count = excluded.pending_hook_count,
           pending_hook_power = excluded.pending_hook_power,
           pending_laser_count = excluded.pending_laser_count,
           pending_laser_power = excluded.pending_laser_power,
           barrel_spent_progress = excluded.barrel_spent_progress,
           barrel_max_power = excluded.barrel_max_power,
           last_barrel_at = excluded.last_barrel_at,
           updated_at = excluded.updated_at`
      )
      .run(
        Math.floor(s.userId),
        Math.max(0, Math.floor(s.spent)),
        Math.max(0, Math.floor(s.earned)),
        Math.max(0, Math.floor(s.firedBudget)),
        Math.max(0, Math.floor(s.pendingHookCost)),
        Math.max(0, Math.floor(s.pendingHookCount)),
        Math.max(0, Math.floor(s.pendingHookPower)),
        Math.max(0, Math.floor(s.pendingLaserCount)),
        Math.max(0, Math.floor(s.pendingLaserPower)),
        Math.max(0, Math.floor(s.barrelSpentProgress)),
        Math.max(0, Math.floor(s.barrelMaxPower)),
        Math.max(0, Math.floor(s.lastBarrelAt)),
        Date.now()
      );
  }

  public getFishingSession(userId: number): FishingSessionRecord {
    return this.getFishingSessionUnsafe(userId);
  }

  public applyFishingFire(params: {
    userId: number;
    amount: number;
    mode: 'bullet' | 'hook' | 'laser';
    shotCount: number;
    power?: number;
    seedCoins?: number;
    seedDiamonds?: number;
  }): { wallet: WalletRecord; session: FishingSessionRecord } {
    return this.runTransaction(() => {
      const safeAmt = Math.floor(Number(params.amount) || 0);
      if (!Number.isFinite(safeAmt) || safeAmt <= 0 || safeAmt > 200_000_000) {
        throw makeEconomyError('INVALID_AMOUNT', 'قيمة الطلقة غير صالحة', 400);
      }
      const safeShots = Math.max(1, Math.min(20, Math.floor(Number(params.shotCount) || 1)));
      const unitPower = Math.floor(Number(params.power) || Math.floor(safeAmt / safeShots));
      const debit = this.applyDeltaUnsafe({
        userId: params.userId,
        currency: 'coins',
        delta: -safeAmt,
        reason: `game_bet:fishing:${params.mode}`,
        refType: 'fishing_fire',
        refId: `${params.mode}:${Date.now()}`,
        actorUserId: params.userId,
        seedCoins: params.seedCoins,
        seedDiamonds: params.seedDiamonds,
        meta: { mode: params.mode, shotCount: safeShots, power: unitPower },
      });

      const sess = this.getFishingSessionUnsafe(params.userId);
      sess.spent += safeAmt;
      sess.firedBudget += safeAmt;
      const prevBarrelThreshold = Math.max(120_000, Math.max(sess.barrelMaxPower || 10_000, 10_000) * 12);
      sess.barrelSpentProgress += safeAmt;
      if (unitPower > 0 && sess.barrelSpentProgress - safeAmt < prevBarrelThreshold) {
        // Track dominant recent power without wiping an already-full 100% barrel
        sess.barrelMaxPower = sess.barrelMaxPower === 0 ? unitPower : Math.min(Math.max(sess.barrelMaxPower, unitPower), 4_000_000);
      }
      if (params.mode === 'hook') {
        sess.pendingHookCost += safeAmt;
        sess.pendingHookCount += 1;
        sess.pendingHookPower = Math.max(0, Math.floor(Number(params.power) || Math.floor(safeAmt / 5)));
      } else if (params.mode === 'laser') {
        sess.pendingLaserCount += safeShots;
        sess.pendingLaserPower = Math.max(sess.pendingLaserPower, unitPower);
      }
      this.saveFishingSessionUnsafe(sess);
      return { wallet: debit.wallet, session: sess };
    });
  }

  public applyFishingHookRefund(params: {
    userId: number;
    hookCost: number;
    seedCoins?: number;
    seedDiamonds?: number;
  }): { refunded: number; wallet: WalletRecord; session: FishingSessionRecord } {
    return this.runTransaction(() => {
      const sess = this.getFishingSessionUnsafe(params.userId);
      const requested = Math.max(0, Math.floor(Number(params.hookCost) || 0));
      const maxRefundable = Math.min(requested, sess.pendingHookCost);
      if (sess.pendingHookCount <= 0 || maxRefundable <= 0) {
        const wallet = this.ensureWalletUnsafe(params.userId, params.seedCoins, params.seedDiamonds);
        return { refunded: 0, wallet, session: sess };
      }

      sess.pendingHookCost = Math.max(0, sess.pendingHookCost - maxRefundable);
      sess.pendingHookCount = Math.max(0, sess.pendingHookCount - 1);
      if (sess.pendingHookCount === 0) sess.pendingHookPower = 0;
      sess.spent = Math.max(0, sess.spent - maxRefundable);
      sess.firedBudget = Math.max(0, sess.firedBudget - maxRefundable);
      sess.barrelSpentProgress = Math.max(0, sess.barrelSpentProgress - maxRefundable);
      this.saveFishingSessionUnsafe(sess);

      const credited = this.applyDeltaUnsafe({
        userId: params.userId,
        currency: 'coins',
        delta: maxRefundable,
        reason: 'game_refund:fishing:hook',
        refType: 'fishing_hook',
        refId: `hook:${Date.now()}`,
        actorUserId: params.userId,
        seedCoins: params.seedCoins,
        seedDiamonds: params.seedDiamonds,
      });
      return { refunded: maxRefundable, wallet: credited.wallet, session: sess };
    });
  }

  public applyFishingCatchResult(params: {
    userId: number;
    consumeBudget: number;
    payout: number;
    fishType: string;
    awardedMult: number;
    clearPendingHook?: boolean;
    consumeHookCost?: number;
    consumeLaserCount?: number;
    resetBarrel?: boolean;
    seedCoins?: number;
    seedDiamonds?: number;
  }): { wallet: WalletRecord; session: FishingSessionRecord } {
    return this.runTransaction(() => {
      const sess = this.getFishingSessionUnsafe(params.userId);
      const consume = Math.max(0, Math.floor(Number(params.consumeBudget) || 0));
      sess.firedBudget = Math.max(0, sess.firedBudget - consume);
      if (params.clearPendingHook && sess.pendingHookCount > 0) {
        const deductHookCost = Math.max(0, Math.floor(Number(params.consumeHookCost) || sess.pendingHookCost));
        sess.pendingHookCost = Math.max(0, sess.pendingHookCost - deductHookCost);
        sess.pendingHookCount = Math.max(0, sess.pendingHookCount - 1);
        if (sess.pendingHookCount === 0) {
          sess.pendingHookCost = 0;
          sess.pendingHookPower = 0;
        }
      }
      if (params.consumeLaserCount && params.consumeLaserCount > 0) {
        sess.pendingLaserCount = Math.max(0, sess.pendingLaserCount - Math.floor(params.consumeLaserCount));
        if (sess.pendingLaserCount === 0) sess.pendingLaserPower = 0;
      }
      if (params.resetBarrel) {
        sess.barrelSpentProgress = 0;
        sess.barrelMaxPower = 0;
        sess.lastBarrelAt = Date.now();
      }

      const safePayout = Math.max(0, Math.floor(Number(params.payout) || 0));
      let wallet: WalletRecord;
      if (safePayout > 0) {
        sess.earned += safePayout;
        const credited = this.applyDeltaUnsafe({
          userId: params.userId,
          currency: 'coins',
          delta: safePayout,
          reason: 'game_win:fishing',
          refType: 'fishing_catch',
          refId: params.fishType,
          actorUserId: params.userId,
          seedCoins: params.seedCoins,
          seedDiamonds: params.seedDiamonds,
          meta: { fishType: params.fishType, awardedMult: params.awardedMult },
        });
        wallet = credited.wallet;
      } else {
        wallet = this.ensureWalletUnsafe(params.userId, params.seedCoins, params.seedDiamonds);
      }
      this.saveFishingSessionUnsafe(sess);
      return { wallet, session: sess };
    });
  }

  private isFishingFishCaughtUnsafe(userId: number, fishId: string): boolean {
    const cleanId = String(fishId || '').trim();
    if (!cleanId) return false;
    const row = this.db
      .prepare('SELECT 1 AS found FROM fishing_caught_fish WHERE user_id = ? AND fish_id = ?')
      .get(Math.floor(userId), cleanId);
    return Boolean(row);
  }

  private claimFishingFishUnsafe(userId: number, fishId: string, fishType: string, payout: number): boolean {
    const cleanId = String(fishId || '').trim();
    if (!cleanId) return true;
    const res = this.db
      .prepare(
        'INSERT OR IGNORE INTO fishing_caught_fish (user_id, fish_id, fish_type, payout, caught_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(Math.floor(userId), cleanId, String(fishType || ''), Math.max(0, Math.floor(Number(payout) || 0)), Date.now());
    return Number(res.changes || 0) > 0;
  }

  /**
   * Executes an entire fishing frame step (pending fire debits + hit rolls +
   * optional verified barrel explosion) inside ONE atomic SQLite transaction
   * with idempotency-key replay protection and per-fishId single-capture guarantee.
   */
  public applyFishingAtomicStep<T>(params: {
    userId: number;
    fireDebits: Array<{ mode: 'bullet' | 'hook' | 'laser'; power: number; count: number; totalCost: number }>;
    idempotencyKey?: string | null;
    endpoint?: string;
    buildCachedResponse?: (ctx: {
      wallet: WalletRecord;
      session: FishingSessionRecord;
      charged: number;
      result: NoInfer<T>;
    }) => unknown;
    resolveWithSession: (
      sess: FishingSessionRecord,
      fishGuard: {
        isCaught: (fishId: string) => boolean;
        claim: (fishId: string, fishType: string, payout: number) => boolean;
      }
    ) => {
      consumeBudget: number;
      payout: number;
      leadFishType: string;
      topMult: number;
      consumeHookCount: number;
      consumeHookCost: number;
      consumeLaserCount: number;
      resetBarrel: boolean;
      result: T;
    };
    seedCoins?: number;
    seedDiamonds?: number;
  }): {
    wallet: WalletRecord;
    session: FishingSessionRecord;
    charged: number;
    result: T;
    replayed?: boolean;
    cachedResponse?: unknown;
  } {
    return this.runTransaction(() => {
      if (params.idempotencyKey && params.endpoint) {
        const cached = this.getCachedIdempotency(params.idempotencyKey, params.userId, params.endpoint);
        if (cached !== null) {
          const wallet = this.ensureWalletUnsafe(params.userId, params.seedCoins, params.seedDiamonds);
          const sess = this.getFishingSessionUnsafe(params.userId);
          return {
            wallet,
            session: sess,
            charged: 0,
            result: null as unknown as T,
            replayed: true,
            cachedResponse: cached,
          };
        }
      }

      const sess = this.getFishingSessionUnsafe(params.userId);
      let charged = 0;

      for (const f of params.fireDebits) {
        const safeAmt = Math.floor(Number(f.totalCost) || 0);
        const safeCount = Math.max(1, Math.min(20, Math.floor(Number(f.count) || 1)));
        const safePower = Math.floor(Number(f.power) || 0);
        if (!Number.isFinite(safeAmt) || safeAmt <= 0 || safeAmt > 200_000_000) {
          throw makeEconomyError('INVALID_AMOUNT', 'قيمة الطلقة غير صالحة', 400);
        }
        this.applyDeltaUnsafe({
          userId: params.userId,
          currency: 'coins',
          delta: -safeAmt,
          reason: `game_bet:fishing:${f.mode}`,
          refType: 'fishing_fire',
          refId: `${f.mode}:${Date.now()}`,
          actorUserId: params.userId,
          seedCoins: params.seedCoins,
          seedDiamonds: params.seedDiamonds,
          meta: { mode: f.mode, shotCount: safeCount, power: safePower },
        });
        charged += safeAmt;
        sess.spent += safeAmt;
        sess.firedBudget += safeAmt;
        const prevBarrelThreshold = Math.max(120_000, Math.max(sess.barrelMaxPower || 10_000, 10_000) * 12);
        sess.barrelSpentProgress += safeAmt;
        if (safePower > 0 && sess.barrelSpentProgress - safeAmt < prevBarrelThreshold) {
          sess.barrelMaxPower = sess.barrelMaxPower === 0 ? safePower : Math.min(Math.max(sess.barrelMaxPower, safePower), 4_000_000);
        }
        if (f.mode === 'hook') {
          sess.pendingHookCost += safeAmt;
          sess.pendingHookCount += 1;
          sess.pendingHookPower = safePower;
        } else if (f.mode === 'laser') {
          sess.pendingLaserCount += safeCount;
          sess.pendingLaserPower = Math.max(sess.pendingLaserPower, safePower);
        }
      }

      const fishGuard = {
        isCaught: (fishId: string) => this.isFishingFishCaughtUnsafe(params.userId, fishId),
        claim: (fishId: string, fishType: string, payout: number) =>
          this.claimFishingFishUnsafe(params.userId, fishId, fishType, payout),
      };

      const outcome = params.resolveWithSession({ ...sess }, fishGuard);
      const consume = Math.max(0, Math.min(sess.firedBudget, Math.floor(Number(outcome.consumeBudget) || 0)));
      sess.firedBudget = Math.max(0, sess.firedBudget - consume);

      if (outcome.consumeHookCount > 0 && sess.pendingHookCount > 0) {
        sess.pendingHookCount = Math.max(0, sess.pendingHookCount - outcome.consumeHookCount);
        sess.pendingHookCost = Math.max(0, sess.pendingHookCost - Math.max(0, outcome.consumeHookCost));
        if (sess.pendingHookCount === 0) {
          sess.pendingHookCost = 0;
          sess.pendingHookPower = 0;
        }
      }
      if (outcome.consumeLaserCount > 0 && sess.pendingLaserCount > 0) {
        sess.pendingLaserCount = Math.max(0, sess.pendingLaserCount - outcome.consumeLaserCount);
        if (sess.pendingLaserCount === 0) sess.pendingLaserPower = 0;
      }
      if (outcome.resetBarrel) {
        sess.barrelSpentProgress = 0;
        sess.barrelMaxPower = 0;
        sess.lastBarrelAt = Date.now();
      }

      const safePayout = Math.max(0, Math.floor(Number(outcome.payout) || 0));
      let wallet: WalletRecord;
      if (safePayout > 0) {
        sess.earned += safePayout;
        const credited = this.applyDeltaUnsafe({
          userId: params.userId,
          currency: 'coins',
          delta: safePayout,
          reason: 'game_win:fishing',
          refType: 'fishing_catch',
          refId: outcome.leadFishType,
          actorUserId: params.userId,
          idempotencyKey: params.idempotencyKey ? `fishing_win:${params.idempotencyKey}` : null,
          seedCoins: params.seedCoins,
          seedDiamonds: params.seedDiamonds,
          meta: { fishType: outcome.leadFishType, awardedMult: outcome.topMult },
        });
        wallet = credited.wallet;
      } else {
        wallet = this.ensureWalletUnsafe(params.userId, params.seedCoins, params.seedDiamonds);
      }
      this.saveFishingSessionUnsafe(sess);

      if (params.idempotencyKey && params.endpoint && params.buildCachedResponse) {
        const cachedPayload = params.buildCachedResponse({
          wallet,
          session: sess,
          charged,
          result: outcome.result,
        });
        this.saveIdempotency(params.idempotencyKey, params.userId, params.endpoint, cachedPayload);
      }

      return { wallet, session: sess, charged, result: outcome.result, replayed: false };
    });
  }

  public getLedgerEntries(opts: { userId?: number | null; reason?: string | null; limit?: number; offset?: number } = {}): {
    entries: LedgerEntryRecord[];
    total: number;
  } {
    const limit = Math.max(1, Math.min(200, Math.floor(opts.limit ?? 80)));
    const offset = Math.max(0, Math.floor(opts.offset ?? 0));
    const where: string[] = [];
    const params: unknown[] = [];

    if (opts.userId && Number(opts.userId) > 0) {
      where.push('user_id = ?');
      params.push(Math.floor(Number(opts.userId)));
    }
    if (opts.reason && opts.reason.trim()) {
      where.push('reason LIKE ?');
      params.push(`${opts.reason.trim()}%`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const countRow = this.db.prepare(`SELECT COUNT(*) AS cnt FROM economy_ledger ${whereSql}`).get(...params);
    const rows = this.db
      .prepare(
        `SELECT id, created_at, user_id, currency, delta, balance_after, version_after, reason, ref_type, ref_id, actor_user_id, idempotency_key, meta_json
         FROM economy_ledger ${whereSql}
         ORDER BY id DESC
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset);

    return {
      total: Number(countRow?.cnt || 0),
      entries: rows.map((r) => ({
        id: Number(r.id),
        createdAt: Number(r.created_at),
        userId: Number(r.user_id),
        currency: String(r.currency) as CurrencyType,
        delta: Number(r.delta),
        balanceAfter: Number(r.balance_after),
        versionAfter: Number(r.version_after),
        reason: String(r.reason),
        refType: r.ref_type ? String(r.ref_type) : null,
        refId: r.ref_id ? String(r.ref_id) : null,
        actorUserId: r.actor_user_id !== null && r.actor_user_id !== undefined ? Number(r.actor_user_id) : null,
        idempotencyKey: r.idempotency_key ? String(r.idempotency_key) : null,
        meta: r.meta_json ? JSON.parse(String(r.meta_json)) : null,
      })),
    };
  }

  public getLedgerSummary(): {
    totalWallets: number;
    totalCoinsInCirculation: number;
    totalDiamondsInCirculation: number;
    totalEntries: number;
    totalCoinsAdded: number;
    totalCoinsSpent: number;
  } {
    const w = this.db
      .prepare(
        'SELECT COUNT(*) AS cnt, COALESCE(SUM(coins), 0) AS coins, COALESCE(SUM(diamonds), 0) AS diamonds FROM wallets'
      )
      .get();
    const l = this.db
      .prepare(
        `SELECT COUNT(*) AS cnt,
                COALESCE(SUM(CASE WHEN currency = 'coins' AND delta > 0 THEN delta ELSE 0 END), 0) AS added,
                COALESCE(SUM(CASE WHEN currency = 'coins' AND delta < 0 THEN -delta ELSE 0 END), 0) AS spent
         FROM economy_ledger`
      )
      .get();
    return {
      totalWallets: Number(w?.cnt || 0),
      totalCoinsInCirculation: Number(w?.coins || 0),
      totalDiamondsInCirculation: Number(w?.diamonds || 0),
      totalEntries: Number(l?.cnt || 0),
      totalCoinsAdded: Number(l?.added || 0),
      totalCoinsSpent: Number(l?.spent || 0),
    };
  }

  public pruneOldIdempotencyKeys(maxAgeMs = 7 * 24 * 60 * 60 * 1000): number {
    const cutoff = Date.now() - maxAgeMs;
    const res = this.db.prepare('DELETE FROM idempotency_keys WHERE created_at < ?').run(cutoff);
    this.db.prepare('DELETE FROM fishing_caught_fish WHERE caught_at < ?').run(Date.now() - 24 * 60 * 60 * 1000);
    return Number(res.changes || 0);
  }

  // =========================================================================
  // SERVER-AUTHORITATIVE CRASH GAME — ACID PERSISTENCE
  // =========================================================================

  private mapCrashBetRow(r: Record<string, unknown>): CrashBetRecord {
    return {
      betId: String(r.bet_id),
      roundId: Number(r.round_id),
      userId: Number(r.user_id),
      userName: String(r.user_name || 'لاعب'),
      userAvatar: String(r.user_avatar || ''),
      panelId: Number(r.panel_id) === 2 ? 2 : 1,
      betAmount: Number(r.bet_amount),
      autoTargetMult: r.auto_target_mult !== null && r.auto_target_mult !== undefined ? Number(r.auto_target_mult) : null,
      status: String(r.status) as CrashBetStatus,
      cashoutMult: r.cashout_mult !== null && r.cashout_mult !== undefined ? Number(r.cashout_mult) : null,
      winAmount: Number(r.win_amount || 0),
      createdAt: Number(r.created_at),
      settledAt: r.settled_at !== null && r.settled_at !== undefined ? Number(r.settled_at) : null,
    };
  }

  public upsertCrashRound(round: {
    roundId: number;
    phase: 'wait' | 'launch' | 'fly' | 'crash';
    engineState?: CrashEngineState;
    crashAt?: number | null;
    serverSeed?: string | null;
    serverSeedHash?: string | null;
    clientSeed?: string | null;
    startedAt?: number;
    lockedAt?: number | null;
    settledAt?: number | null;
  }): void {
    const rid = Math.floor(Number(round.roundId));
    if (!Number.isFinite(rid) || rid <= 0) return;
    const now = Date.now();
    const engState: CrashEngineState =
      round.engineState ||
      (round.phase === 'wait'
        ? 'WAITING'
        : round.phase === 'launch'
          ? 'LOCKED'
          : round.phase === 'fly'
            ? 'RUNNING'
            : round.settledAt
              ? 'SETTLED'
              : 'CRASHED');
    this.db
      .prepare(
        `INSERT INTO crash_rounds (round_id, phase, engine_state, crash_at, server_seed, server_seed_hash, client_seed, started_at, locked_at, settled_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(round_id) DO UPDATE SET
           phase = excluded.phase,
           engine_state = excluded.engine_state,
           crash_at = COALESCE(excluded.crash_at, crash_rounds.crash_at),
           server_seed = COALESCE(excluded.server_seed, crash_rounds.server_seed),
           server_seed_hash = COALESCE(excluded.server_seed_hash, crash_rounds.server_seed_hash),
           client_seed = COALESCE(excluded.client_seed, crash_rounds.client_seed),
           locked_at = COALESCE(excluded.locked_at, crash_rounds.locked_at),
           settled_at = COALESCE(excluded.settled_at, crash_rounds.settled_at)`
      )
      .run(
        rid,
        round.phase,
        engState,
        round.crashAt !== undefined && round.crashAt !== null ? Number(round.crashAt) : null,
        round.serverSeed ?? null,
        round.serverSeedHash ?? null,
        round.clientSeed ?? null,
        round.startedAt ? Math.floor(round.startedAt) : now,
        round.lockedAt ? Math.floor(round.lockedAt) : null,
        round.settledAt ? Math.floor(round.settledAt) : null
      );
  }

  public getCrashRoundById(roundId: number): CrashRoundRecord | null {
    const rid = Math.floor(Number(roundId));
    if (!Number.isFinite(rid) || rid <= 0) return null;
    const r = this.db
      .prepare(
        `SELECT round_id, phase, engine_state, crash_at, server_seed, server_seed_hash, client_seed, started_at, locked_at, settled_at
         FROM crash_rounds WHERE round_id = ?`
      )
      .get(rid);
    if (!r) return null;
    const phaseVal = String(r.phase || 'wait') as CrashRoundRecord['phase'];
    const revealed = phaseVal === 'crash';
    return {
      roundId: Number(r.round_id),
      phase: phaseVal,
      engineState: (r.engine_state ? String(r.engine_state) : 'WAITING') as CrashEngineState,
      crashAt: revealed && r.crash_at !== null && r.crash_at !== undefined ? Number(r.crash_at) : null,
      serverSeed: revealed && r.server_seed ? String(r.server_seed) : null,
      serverSeedHash: r.server_seed_hash ? String(r.server_seed_hash) : null,
      clientSeed: r.client_seed ? String(r.client_seed) : null,
      startedAt: Number(r.started_at),
      lockedAt: r.locked_at !== null && r.locked_at !== undefined ? Number(r.locked_at) : null,
      settledAt: r.settled_at !== null && r.settled_at !== undefined ? Number(r.settled_at) : null,
    };
  }

  public getNextCrashRoundId(fallbackRoundId: number): number {
    const row = this.db.prepare('SELECT MAX(round_id) AS max_id FROM crash_rounds').get();
    const maxPersisted = Number(row?.max_id || 0);
    return Math.max(Math.floor(fallbackRoundId), maxPersisted + 1);
  }

  public getRecentCrashRounds(limit = 20): CrashRoundRecord[] {
    const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
    const rows = this.db
      .prepare(
        `SELECT round_id, phase, engine_state, crash_at, server_seed, server_seed_hash, client_seed, started_at, locked_at, settled_at
         FROM crash_rounds
         WHERE phase = 'crash' AND crash_at IS NOT NULL
         ORDER BY round_id DESC
         LIMIT ?`
      )
      .all(safeLimit);
    return rows
      .map((r) => ({
        roundId: Number(r.round_id),
        phase: 'crash' as const,
        engineState: (r.engine_state ? String(r.engine_state) : 'SETTLED') as CrashEngineState,
        crashAt: Number(r.crash_at),
        serverSeed: r.server_seed ? String(r.server_seed) : null,
        serverSeedHash: r.server_seed_hash ? String(r.server_seed_hash) : null,
        clientSeed: r.client_seed ? String(r.client_seed) : null,
        startedAt: Number(r.started_at),
        lockedAt: r.locked_at !== null && r.locked_at !== undefined ? Number(r.locked_at) : null,
        settledAt: r.settled_at !== null && r.settled_at !== undefined ? Number(r.settled_at) : null,
      }))
      .reverse();
  }

  public getCrashRoundBets(roundId: number): CrashBetRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM crash_bets
         WHERE round_id = ? AND status != 'cancelled'
         ORDER BY bet_amount DESC, created_at DESC`
      )
      .all(Math.floor(Number(roundId)));
    return rows.map((r) => this.mapCrashBetRow(r));
  }

  public getUserCrashBetHistory(userId: number, limit = 25): CrashBetRecord[] {
    const uid = Math.floor(Number(userId));
    const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
    const rows = this.db
      .prepare(
        `SELECT * FROM crash_bets
         WHERE user_id = ? AND status != 'cancelled'
         ORDER BY created_at DESC
         LIMIT ?`
      )
      .all(uid, safeLimit);
    return rows.map((r) => this.mapCrashBetRow(r));
  }

  public getCrashBetById(betId: string): CrashBetRecord | null {
    if (!betId) return null;
    const row = this.db.prepare('SELECT * FROM crash_bets WHERE bet_id = ?').get(betId);
    return row ? this.mapCrashBetRow(row) : null;
  }

  /**
   * Atomically verifies balance, debits wallet, logs ledger row, enforces 1-bet-per-round
   * in SQLite, and inserts the locked bet row in a SINGLE BEGIN IMMEDIATE transaction.
   */
  public placeCrashBetAtomic(params: {
    betId: string;
    roundId: number;
    userId: number;
    userName: string;
    userAvatar: string;
    panelId: number;
    betAmount: number;
    autoTargetMult: number | null;
    idempotencyKey: string;
    seedCoins?: number;
    seedDiamonds?: number;
  }): { bet: CrashBetRecord; wallet: WalletRecord; replayed: boolean } {
    return this.runTransaction(() => {
      const uid = Math.floor(Number(params.userId));
      const rid = Math.floor(Number(params.roundId));
      const amount = Math.floor(Number(params.betAmount));
      if (!Number.isFinite(uid) || uid <= 0 || !Number.isFinite(rid) || rid <= 0 || !Number.isFinite(amount) || amount <= 0) {
        throw makeEconomyError('INVALID_AMOUNT', 'بيانات الرهان غير صالحة', 400);
      }

      // Idempotent replay check
      const existingById = this.db.prepare('SELECT * FROM crash_bets WHERE bet_id = ?').get(params.betId);
      if (existingById) {
        const wallet = this.ensureWalletUnsafe(uid, params.seedCoins, params.seedDiamonds);
        return { bet: this.mapCrashBetRow(existingById), wallet, replayed: true };
      }

      // Strict 1-bet-per-round DB check (also backed by partial UNIQUE index)
      const existingRoundBet = this.db
        .prepare("SELECT bet_id, status FROM crash_bets WHERE round_id = ? AND user_id = ? AND status != 'cancelled' LIMIT 1")
        .get(rid, uid);
      if (existingRoundBet) {
        const wallet = this.ensureWalletUnsafe(uid, params.seedCoins, params.seedDiamonds);
        throw makeEconomyError('ALREADY_SETTLED', 'يمكنك وضع رهان واحد فقط في كل جولة', 409, {
          balance: wallet.coins,
          version: wallet.version,
        });
      }

      // Atomic wallet debit + immutable ledger entry (throws INSUFFICIENT_BALANCE if coins < amount)
      const { wallet } = this.applyDeltaUnsafe({
        userId: uid,
        currency: 'coins',
        delta: -amount,
        reason: 'game_bet:rsg-crash',
        refType: 'crash_bet',
        refId: params.betId,
        actorUserId: uid,
        idempotencyKey: `cr_round_${rid}_u_${uid}`,
        seedCoins: params.seedCoins,
        seedDiamonds: params.seedDiamonds,
        meta: {
          roundId: rid,
          panelId: params.panelId === 2 ? 2 : 1,
          betAmount: amount,
          autoTargetMult: params.autoTargetMult,
        },
      });

      const now = Date.now();
      this.db
        .prepare(
          `INSERT INTO crash_rounds (round_id, phase, engine_state, crash_at, started_at, locked_at, settled_at)
           VALUES (?, 'wait', 'WAITING', NULL, ?, NULL, NULL)
           ON CONFLICT(round_id) DO NOTHING`
        )
        .run(rid, now);

      this.db
        .prepare(
          `INSERT INTO crash_bets
             (bet_id, round_id, user_id, user_name, user_avatar, panel_id, bet_amount, auto_target_mult, status, cashout_mult, win_amount, created_at, settled_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'locked', NULL, 0, ?, NULL)`
        )
        .run(
          params.betId,
          rid,
          uid,
          String(params.userName || 'لاعب').slice(0, 32),
          String(params.userAvatar || '').slice(0, 500),
          params.panelId === 2 ? 2 : 1,
          amount,
          params.autoTargetMult,
          now
        );

      const saved = this.db.prepare('SELECT * FROM crash_bets WHERE bet_id = ?').get(params.betId);
      return { bet: this.mapCrashBetRow(saved!), wallet, replayed: false };
    });
  }

  public activateCrashRoundBets(roundId: number): number {
    return this.runTransaction(() => {
      const rid = Math.floor(Number(roundId));
      const res = this.db
        .prepare("UPDATE crash_bets SET status = 'active' WHERE round_id = ? AND status = 'locked'")
        .run(rid);
      this.db
        .prepare("UPDATE crash_rounds SET phase = 'fly', engine_state = 'RUNNING' WHERE round_id = ?")
        .run(rid);
      return Number(res.changes || 0);
    });
  }

  /**
   * Atomically settles a winning cashout (manual TAKE or Auto Collect) in ONE SQLite transaction.
   * Guarantees a bet can NEVER be credited twice or credited after being marked 'crashed'.
   */
  public cashoutCrashBetAtomic(params: {
    betId: string;
    userId: number;
    roundId: number;
    safeMult: number;
    seedCoins?: number;
    seedDiamonds?: number;
  }): {
    ok: boolean;
    alreadyCashed: boolean;
    bet: CrashBetRecord | null;
    winAmount: number;
    multiplier: number;
    wallet: WalletRecord;
  } {
    return this.runTransaction(() => {
      const uid = Math.floor(Number(params.userId));
      const rid = Math.floor(Number(params.roundId));
      const row = this.db
        .prepare('SELECT * FROM crash_bets WHERE bet_id = ? AND user_id = ?')
        .get(params.betId, uid);
      if (!row) {
        const wallet = this.ensureWalletUnsafe(uid, params.seedCoins, params.seedDiamonds);
        return { ok: false, alreadyCashed: false, bet: null, winAmount: 0, multiplier: 0, wallet };
      }
      const current = this.mapCrashBetRow(row);
      if (current.status === 'cashed') {
        const wallet = this.ensureWalletUnsafe(uid, params.seedCoins, params.seedDiamonds);
        return {
          ok: true,
          alreadyCashed: true,
          bet: current,
          winAmount: current.winAmount,
          multiplier: current.cashoutMult || 1,
          wallet,
        };
      }
      if (current.roundId !== rid || current.status !== 'active') {
        const wallet = this.ensureWalletUnsafe(uid, params.seedCoins, params.seedDiamonds);
        return { ok: false, alreadyCashed: false, bet: current, winAmount: 0, multiplier: 0, wallet };
      }

      const safeMult = Math.max(1.0, Math.floor(Number(params.safeMult) * 100 + 1e-9) / 100);
      const winAmount = Math.floor(current.betAmount * safeMult + 1e-9);
      const now = Date.now();

      // Atomic compare-and-swap update prevents any double payout race
      const upd = this.db
        .prepare(
          `UPDATE crash_bets
           SET status = 'cashed', cashout_mult = ?, win_amount = ?, settled_at = ?
           WHERE bet_id = ? AND status = 'active'`
        )
        .run(safeMult, winAmount, now, current.betId);
      if (Number(upd.changes || 0) === 0) {
        const latest = this.db.prepare('SELECT * FROM crash_bets WHERE bet_id = ?').get(current.betId);
        const mapped = latest ? this.mapCrashBetRow(latest) : current;
        const wallet = this.ensureWalletUnsafe(uid, params.seedCoins, params.seedDiamonds);
        return {
          ok: mapped.status === 'cashed',
          alreadyCashed: mapped.status === 'cashed',
          bet: mapped,
          winAmount: mapped.status === 'cashed' ? mapped.winAmount : 0,
          multiplier: mapped.status === 'cashed' ? (mapped.cashoutMult || 1) : 0,
          wallet,
        };
      }

      const { wallet } = this.applyDeltaUnsafe({
        userId: uid,
        currency: 'coins',
        delta: winAmount,
        reason: 'game_win:rsg-crash',
        refType: 'crash_bet',
        refId: `${current.betId}:cashout`,
        actorUserId: uid,
        idempotencyKey: `${current.betId}:cashout`,
        seedCoins: params.seedCoins,
        seedDiamonds: params.seedDiamonds,
        meta: {
          roundId: rid,
          betAmount: current.betAmount,
          multiplier: safeMult,
          winAmount,
        },
      });

      const updated: CrashBetRecord = {
        ...current,
        status: 'cashed',
        cashoutMult: safeMult,
        winAmount,
        settledAt: now,
      };
      return { ok: true, alreadyCashed: false, bet: updated, winAmount, multiplier: safeMult, wallet };
    });
  }

  /**
   * Atomically settles the crashed round and marks all remaining active/locked bets as 'crashed'.
   */
  public settleCrashRoundAtomic(
    roundId: number,
    finalCrashAt: number,
    settledAtMs = Date.now(),
    fairness?: { serverSeed?: string | null; serverSeedHash?: string | null; clientSeed?: string | null }
  ): CrashBetRecord[] {
    return this.runTransaction(() => {
      const rid = Math.floor(Number(roundId));
      const now = Math.floor(settledAtMs);
      this.db
        .prepare(
          `INSERT INTO crash_rounds (round_id, phase, engine_state, crash_at, server_seed, server_seed_hash, client_seed, started_at, settled_at)
           VALUES (?, 'crash', 'SETTLED', ?, ?, ?, ?, ?, ?)
           ON CONFLICT(round_id) DO UPDATE SET
             phase = 'crash',
             engine_state = 'SETTLED',
             crash_at = excluded.crash_at,
             server_seed = COALESCE(excluded.server_seed, crash_rounds.server_seed),
             server_seed_hash = COALESCE(excluded.server_seed_hash, crash_rounds.server_seed_hash),
             client_seed = COALESCE(excluded.client_seed, crash_rounds.client_seed),
             settled_at = excluded.settled_at`
        )
        .run(
          rid,
          Number(finalCrashAt),
          fairness?.serverSeed ?? null,
          fairness?.serverSeedHash ?? null,
          fairness?.clientSeed ?? null,
          now,
          now
        );

      const losersRows = this.db
        .prepare("SELECT * FROM crash_bets WHERE round_id = ? AND status IN ('locked', 'active')")
        .all(rid);

      if (losersRows.length > 0) {
        this.db
          .prepare(
            "UPDATE crash_bets SET status = 'crashed', win_amount = 0, settled_at = ? WHERE round_id = ? AND status IN ('locked', 'active')"
          )
          .run(now, rid);
      }

      return losersRows.map((r) => ({
        ...this.mapCrashBetRow(r),
        status: 'crashed' as const,
        winAmount: 0,
        settledAt: now,
      }));
    });
  }

  /**
   * On server restart, refund any orphaned locked/active Crash bets from interrupted rounds
   * so no player ever loses coins due to a server crash/deploy.
   */
  public recoverOrphanedCrashBets(): Array<{ bet: CrashBetRecord; wallet: WalletRecord }> {
    return this.runTransaction(() => {
      const orphanedRows = this.db
        .prepare("SELECT * FROM crash_bets WHERE status IN ('locked', 'active')")
        .all();
      const refunded: Array<{ bet: CrashBetRecord; wallet: WalletRecord }> = [];
      const now = Date.now();
      for (const r of orphanedRows) {
        const b = this.mapCrashBetRow(r);
        this.db
          .prepare("UPDATE crash_bets SET status = 'cancelled', settled_at = ? WHERE bet_id = ? AND status IN ('locked', 'active')")
          .run(now, b.betId);
        const { wallet } = this.applyDeltaUnsafe({
          userId: b.userId,
          currency: 'coins',
          delta: b.betAmount,
          reason: 'game_refund:rsg-crash:recovery',
          refType: 'crash_bet',
          refId: `${b.betId}:recovery`,
          actorUserId: b.userId,
          idempotencyKey: `credit:${b.betId}:recovery`,
          meta: { roundId: b.roundId, reason: 'server_restart_recovery' },
        });
        refunded.push({ bet: { ...b, status: 'cancelled', settledAt: now }, wallet });
      }
      return refunded;
    });
  }

  public getCoinflipRound(userId: number): CoinflipRoundRecord | null {
    const uid = Math.floor(Number(userId));
    if (!Number.isFinite(uid) || uid <= 0) return null;
    const row = this.db.prepare('SELECT * FROM coinflip_rounds WHERE user_id = ?').get(uid);
    if (!row) return null;
    let hist: Array<'heads' | 'tails'> = [];
    try {
      hist = JSON.parse(String(row.hist_json || '[]'));
    } catch {}
    return {
      userId: uid,
      roundId: String(row.round_id),
      betAmount: Math.max(0, Math.floor(Number(row.bet_amount || 0))),
      streak: Math.max(0, Math.floor(Number(row.streak || 0))),
      hist,
      active: Number(row.active) === 1,
      createdAt: Number(row.created_at || Date.now()),
    };
  }

  public saveCoinflipRound(round: CoinflipRoundRecord): void {
    const uid = Math.floor(Number(round.userId));
    if (!Number.isFinite(uid) || uid <= 0) return;
    this.db
      .prepare(
        `INSERT INTO coinflip_rounds (user_id, round_id, bet_amount, streak, hist_json, active, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           round_id = excluded.round_id,
           bet_amount = excluded.bet_amount,
           streak = excluded.streak,
           hist_json = excluded.hist_json,
           active = excluded.active,
           created_at = excluded.created_at`
      )
      .run(
        uid,
        String(round.roundId),
        Math.max(0, Math.floor(round.betAmount)),
        Math.max(0, Math.floor(round.streak)),
        JSON.stringify(round.hist || []),
        round.active ? 1 : 0,
        Math.floor(round.createdAt || Date.now())
      );
  }

  public deleteCoinflipRound(userId: number): void {
    const uid = Math.floor(Number(userId));
    if (!Number.isFinite(uid) || uid <= 0) return;
    this.db.prepare('DELETE FROM coinflip_rounds WHERE user_id = ?').run(uid);
  }

  public getAllActiveCoinflipRounds(): CoinflipRoundRecord[] {
    const rows = this.db.prepare('SELECT * FROM coinflip_rounds WHERE active = 1').all();
    return rows.map((row: any) => {
      let hist: Array<'heads' | 'tails'> = [];
      try {
        hist = JSON.parse(String(row.hist_json || '[]'));
      } catch {}
      return {
        userId: Math.floor(Number(row.user_id)),
        roundId: String(row.round_id),
        betAmount: Math.max(0, Math.floor(Number(row.bet_amount || 0))),
        streak: Math.max(0, Math.floor(Number(row.streak || 0))),
        hist,
        active: Number(row.active) === 1,
        createdAt: Number(row.created_at || Date.now()),
      };
    });
  }
}

let singletonEconomyDb: EconomyDatabase | null = null;

export function getEconomyDb(): EconomyDatabase {
  if (!singletonEconomyDb) {
    singletonEconomyDb = new EconomyDatabase();
  }
  return singletonEconomyDb;
}
