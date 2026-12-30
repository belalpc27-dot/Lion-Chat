import {
  bigint,
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const appUsers = pgTable('app_users', {
  userId: integer('user_id').primaryKey(),
  firebaseUid: text('firebase_uid').unique(),
  email: text('email'),
  name: text('name').notNull(),
  avatar: text('avatar'),
  role: text('role').default('member'),
  vipLevel: integer('vip_level').default(0).notNull(),
  wealthLevel: integer('wealth_level').default(1).notNull(),
  wealthXp: bigint('wealth_xp', { mode: 'number' }).default(0).notNull(),
  charismaLevel: integer('charisma_level').default(1).notNull(),
  charismaXp: bigint('charisma_xp', { mode: 'number' }).default(0).notNull(),
  familyId: integer('family_id'),
  profileJson: jsonb('profile_json').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userWallets = pgTable('user_wallets', {
  userId: integer('user_id')
    .primaryKey()
    .references(() => appUsers.userId, { onDelete: 'cascade' }),
  coins: bigint('coins', { mode: 'number' }).default(0).notNull(),
  diamonds: bigint('diamonds', { mode: 'number' }).default(0).notNull(),
  version: integer('version').default(1).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const economyLedger = pgTable('economy_ledger', {
  id: serial('id').primaryKey(),
  ledgerId: text('ledger_id').notNull().unique(),
  userId: integer('user_id').notNull(),
  deltaCoins: bigint('delta_coins', { mode: 'number' }).default(0).notNull(),
  deltaDiamonds: bigint('delta_diamonds', { mode: 'number' }).default(0).notNull(),
  balanceAfterCoins: bigint('balance_after_coins', { mode: 'number' }).default(0).notNull(),
  balanceAfterDiamonds: bigint('balance_after_diamonds', { mode: 'number' }).default(0).notNull(),
  reason: text('reason').notNull(),
  metaJson: jsonb('meta_json'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const rooms = pgTable('rooms', {
  roomId: integer('room_id').primaryKey(),
  ownerId: integer('owner_id').notNull(),
  name: text('name').notNull(),
  category: text('category').default('chat'),
  isLocked: boolean('is_locked').default(false).notNull(),
  dataJson: jsonb('data_json').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const families = pgTable('families', {
  familyId: integer('family_id').primaryKey(),
  ownerId: integer('owner_id').notNull(),
  name: text('name').notNull(),
  badge: text('badge'),
  dataJson: jsonb('data_json').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const relationships = pgTable('relationships', {
  relationshipId: text('relationship_id').primaryKey(),
  userAId: integer('user_a_id').notNull(),
  userBId: integer('user_b_id').notNull(),
  type: text('type').notNull(),
  dataJson: jsonb('data_json').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const appStateSnapshots = pgTable('app_state_snapshots', {
  key: text('key').primaryKey(),
  payloadJson: jsonb('payload_json').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const banners = pgTable('banners', {
  bannerId: text('banner_id').primaryKey(),
  sortOrder: integer('sort_order').default(0).notNull(),
  title: text('title'),
  imageUrl: text('image_url').notNull(),
  linkUrl: text('link_url'),
  dataJson: jsonb('data_json').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const moments = pgTable('moments', {
  momentId: text('moment_id').primaryKey(),
  authorId: integer('author_id').notNull(),
  text: text('text').default('').notNull(),
  imageUrl: text('image_url'),
  createdAtMs: bigint('created_at_ms', { mode: 'number' }).default(0).notNull(),
  dataJson: jsonb('data_json').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

