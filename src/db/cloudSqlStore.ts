import { and, eq, ne, notInArray, sql } from 'drizzle-orm';
import { getDb, isCloudSqlConfigured } from './index.ts';
import {
  appStateSnapshots,
  appUsers,
  banners,
  economyLedger,
  families,
  moments,
  relationships,
  rooms,
  userWallets,
  users,
} from './schema.ts';

export interface CloudSqlSyncPayload {
  registeredUsers: any[];
  wallets: Array<{
    userId: number;
    coins: number;
    diamonds: number;
    version: number;
  }>;
  rooms: any[];
  families: any[];
  relationships: any[];
  banners?: any[];
  moments?: any[];
  snapshots: Record<string, unknown>;
}

export async function getOrCreateFirebaseUser(uid: string, email: string) {
  if (!isCloudSqlConfigured()) return null;
  try {
    const db = getDb();
    const result = await db
      .insert(users)
      .values({ uid, email })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();
    return result[0] || null;
  } catch (error) {
    console.error('Cloud SQL firebase user upsert failed:', error);
    throw new Error('Database operation failed.', { cause: error });
  }
}

export async function appendLedgerEntryToCloudSql(entry: {
  ledgerId: string;
  userId: number;
  deltaCoins: number;
  deltaDiamonds: number;
  balanceAfterCoins: number;
  balanceAfterDiamonds: number;
  reason: string;
  meta?: Record<string, unknown> | null;
}) {
  if (!isCloudSqlConfigured()) return;
  try {
    const db = getDb();
    await db
      .insert(economyLedger)
      .values({
        ledgerId: entry.ledgerId,
        userId: Math.floor(Number(entry.userId) || 0),
        deltaCoins: Math.trunc(Number(entry.deltaCoins) || 0),
        deltaDiamonds: Math.trunc(Number(entry.deltaDiamonds) || 0),
        balanceAfterCoins: Math.max(0, Math.trunc(Number(entry.balanceAfterCoins) || 0)),
        balanceAfterDiamonds: Math.max(0, Math.trunc(Number(entry.balanceAfterDiamonds) || 0)),
        reason: String(entry.reason || 'unknown').slice(0, 120),
        metaJson: entry.meta || null,
      })
      .onConflictDoNothing({ target: economyLedger.ledgerId });
  } catch (error) {
    console.error('Cloud SQL ledger append failed:', error);
    throw new Error('Database operation failed.', { cause: error });
  }
}

export async function syncAppDataToCloudSql(payload: CloudSqlSyncPayload): Promise<{
  usersSynced: number;
  walletsSynced: number;
  roomsSynced: number;
  familiesSynced: number;
  relationshipsSynced: number;
  bannersSynced: number;
  momentsSynced: number;
  snapshotsSynced: number;
}> {
  if (!isCloudSqlConfigured()) {
    return {
      usersSynced: 0,
      walletsSynced: 0,
      roomsSynced: 0,
      familiesSynced: 0,
      relationshipsSynced: 0,
      bannersSynced: 0,
      momentsSynced: 0,
      snapshotsSynced: 0,
    };
  }

  try {
    const db = getDb();
    const now = new Date();
    let usersSynced = 0;
    let walletsSynced = 0;
    let roomsSynced = 0;
    let familiesSynced = 0;
    let relationshipsSynced = 0;
    let bannersSynced = 0;
    let momentsSynced = 0;
    let snapshotsSynced = 0;

    // 1. Permanent user accounts: pre-collect valid IDs & prune deleted/migrated IDs FIRST
    // so unique constraints (like firebase_uid) never collide with a migrated old userId.
    const validUserIds = new Set<number>();
    const preparedUsers: Array<{
      userId: number;
      firebaseUid: string | null;
      email: string | null;
      rawEntry: any;
    }> = [];
    for (const rawEntry of payload.registeredUsers || []) {
      const u = rawEntry?.user;
      const userId = Math.floor(Number(u?.id || 0));
      if (!Number.isFinite(userId) || userId <= 0 || validUserIds.has(userId)) continue;
      validUserIds.add(userId);
      const email = typeof rawEntry?.email === 'string' && rawEntry.email.trim()
        ? rawEntry.email.trim().toLowerCase()
        : (typeof u?.email === 'string' && u.email.trim() ? u.email.trim().toLowerCase() : null);
      const firebaseUid = typeof rawEntry?.firebaseUid === 'string' && rawEntry.firebaseUid.trim()
        ? rawEntry.firebaseUid.trim()
        : null;
      preparedUsers.push({ userId, firebaseUid, email, rawEntry });
    }

    if (validUserIds.size > 0) {
      await db.delete(appUsers).where(notInArray(appUsers.userId, Array.from(validUserIds)));
    }

    for (const item of preparedUsers) {
      const { userId, firebaseUid, email, rawEntry } = item;
      const u = rawEntry.user;
      if (firebaseUid) {
        await db
          .update(appUsers)
          .set({ firebaseUid: null })
          .where(and(eq(appUsers.firebaseUid, firebaseUid), ne(appUsers.userId, userId)));
      }

      await db
        .insert(appUsers)
        .values({
          userId,
          firebaseUid,
          email,
          name: String(u?.name || `عضو #${userId}`).slice(0, 120),
          avatar: typeof u?.avatar === 'string' ? u.avatar : null,
          role: typeof u?.role === 'string' ? u.role : 'member',
          vipLevel: Math.max(0, Math.floor(Number(u?.vipLevel || 0))),
          wealthLevel: Math.max(1, Math.floor(Number(u?.wealthLevel || u?.level || 1))),
          wealthXp: Math.max(0, Math.trunc(Number(u?.wealthXp || 0))),
          charismaLevel: Math.max(1, Math.floor(Number(u?.charismaLevel || 1))),
          charismaXp: Math.max(0, Math.trunc(Number(u?.charismaXp || 0))),
          familyId: u?.familyId ? Math.floor(Number(u.familyId)) || null : null,
          profileJson: rawEntry,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: appUsers.userId,
          set: {
            firebaseUid: sql`excluded.firebase_uid`,
            email: sql`excluded.email`,
            name: sql`excluded.name`,
            avatar: sql`excluded.avatar`,
            role: sql`excluded.role`,
            vipLevel: sql`excluded.vip_level`,
            wealthLevel: sql`excluded.wealth_level`,
            wealthXp: sql`excluded.wealth_xp`,
            charismaLevel: sql`excluded.charisma_level`,
            charismaXp: sql`excluded.charisma_xp`,
            familyId: sql`excluded.family_id`,
            profileJson: sql`excluded.profile_json`,
            updatedAt: now,
          },
        });
      usersSynced++;
    }

    // 2. Authoritative wallets (FK safe: only for existing synced users)
    for (const w of payload.wallets || []) {
      const userId = Math.floor(Number(w?.userId || 0));
      if (!validUserIds.has(userId)) continue;
      await db
        .insert(userWallets)
        .values({
          userId,
          coins: Math.max(0, Math.trunc(Number(w.coins || 0))),
          diamonds: Math.max(0, Math.trunc(Number(w.diamonds || 0))),
          version: Math.max(1, Math.floor(Number(w.version || 1))),
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: userWallets.userId,
          set: {
            coins: sql`excluded.coins`,
            diamonds: sql`excluded.diamonds`,
            version: sql`excluded.version`,
            updatedAt: now,
          },
        });
      walletsSynced++;
    }

    // 3. Rooms
    const validRoomIds: number[] = [];
    for (const r of payload.rooms || []) {
      const roomId = Math.floor(Number(r?.id || 0));
      if (!Number.isFinite(roomId) || roomId <= 0) continue;
      validRoomIds.push(roomId);
      await db
        .insert(rooms)
        .values({
          roomId,
          ownerId: Math.floor(Number(r?.ownerId || 0)),
          name: String(r?.name || `غرفة #${roomId}`).slice(0, 120),
          category: typeof r?.category === 'string' ? r.category.slice(0, 60) : 'chat',
          isLocked: Boolean(r?.isLocked),
          dataJson: r,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: rooms.roomId,
          set: {
            ownerId: sql`excluded.owner_id`,
            name: sql`excluded.name`,
            category: sql`excluded.category`,
            isLocked: sql`excluded.is_locked`,
            dataJson: sql`excluded.data_json`,
            updatedAt: now,
          },
        });
      roomsSynced++;
    }
    // Prune deleted rooms from database so they do not resurrect on restart
    if (validRoomIds.length > 0) {
      await db.delete(rooms).where(notInArray(rooms.roomId, validRoomIds));
    } else if (Array.isArray(payload.rooms) && payload.rooms.length === 0) {
      await db.delete(rooms);
    }

    // 4. Families
    for (const f of payload.families || []) {
      const familyId = Math.floor(Number(f?.id || 0));
      if (!Number.isFinite(familyId) || familyId <= 0) continue;
      await db
        .insert(families)
        .values({
          familyId,
          ownerId: Math.floor(Number(f?.ownerId || f?.leaderId || 0)),
          name: String(f?.name || `عائلة #${familyId}`).slice(0, 120),
          badge: typeof f?.badge === 'string' ? f.badge.slice(0, 40) : null,
          dataJson: f,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: families.familyId,
          set: {
            ownerId: sql`excluded.owner_id`,
            name: sql`excluded.name`,
            badge: sql`excluded.badge`,
            dataJson: sql`excluded.data_json`,
            updatedAt: now,
          },
        });
      familiesSynced++;
    }

    // 5. Relationships
    for (const rel of payload.relationships || []) {
      const relId = typeof rel?.id === 'string' && rel.id.trim() ? rel.id.trim() : '';
      if (!relId) continue;
      await db
        .insert(relationships)
        .values({
          relationshipId: relId,
          userAId: Math.floor(Number(rel?.userA?.userId || 0)),
          userBId: Math.floor(Number(rel?.userB?.userId || 0)),
          type: String(rel?.type || 'friend').slice(0, 40),
          dataJson: rel,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: relationships.relationshipId,
          set: {
            userAId: sql`excluded.user_a_id`,
            userBId: sql`excluded.user_b_id`,
            type: sql`excluded.type`,
            dataJson: sql`excluded.data_json`,
            updatedAt: now,
          },
        });
      relationshipsSynced++;
    }

    // 6. Dedicated banners & moments tables (keeps banner/moment images individually stored & queryable)
    if (Array.isArray(payload.banners)) {
      const validBannerIds: string[] = [];
      for (let i = 0; i < payload.banners.length; i++) {
        const b = payload.banners[i];
        const bId = typeof b?.id === 'string' && b.id.trim() ? b.id.trim() : '';
        const img = typeof b?.image === 'string' ? b.image : '';
        if (!bId || !img) continue;
        validBannerIds.push(bId);
        await db
          .insert(banners)
          .values({
            bannerId: bId,
            sortOrder: i,
            title: typeof b?.title === 'string' ? b.title.slice(0, 160) : null,
            imageUrl: img,
            linkUrl: typeof b?.link === 'string' ? b.link.slice(0, 500) : null,
            dataJson: b,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: banners.bannerId,
            set: {
              sortOrder: sql`excluded.sort_order`,
              title: sql`excluded.title`,
              imageUrl: sql`excluded.image_url`,
              linkUrl: sql`excluded.link_url`,
              dataJson: sql`excluded.data_json`,
              updatedAt: now,
            },
          });
        bannersSynced++;
      }
      if (validBannerIds.length > 0) {
        await db.delete(banners).where(notInArray(banners.bannerId, validBannerIds));
      }
    }

    if (Array.isArray(payload.moments)) {
      const validMomentIds: string[] = [];
      for (const m of payload.moments.slice(0, 200)) {
        const mId = typeof m?.id === 'string' && m.id.trim() ? m.id.trim() : '';
        if (!mId) continue;
        validMomentIds.push(mId);
        await db
          .insert(moments)
          .values({
            momentId: mId,
            authorId: Math.floor(Number(m?.authorId || 0)),
            text: typeof m?.text === 'string' ? m.text.slice(0, 600) : '',
            imageUrl: typeof m?.imageUrl === 'string' ? m.imageUrl : null,
            createdAtMs: Math.max(0, Math.floor(Number(m?.createdAt || 0))),
            dataJson: m,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: moments.momentId,
            set: {
              authorId: sql`excluded.author_id`,
              text: sql`excluded.text`,
              imageUrl: sql`excluded.image_url`,
              createdAtMs: sql`excluded.created_at_ms`,
              dataJson: sql`excluded.data_json`,
              updatedAt: now,
            },
          });
        momentsSynced++;
      }
      if (validMomentIds.length > 0) {
        await db.delete(moments).where(notInArray(moments.momentId, validMomentIds));
      }
    }

    // 7. Compact state snapshots (store config, banners, custom items, cleaned room details/chats)
    for (const [key, value] of Object.entries(payload.snapshots || {})) {
      if (!key || value === undefined) continue;
      await db
        .insert(appStateSnapshots)
        .values({
          key,
          payloadJson: value as any,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: appStateSnapshots.key,
          set: {
            payloadJson: sql`excluded.payload_json`,
            updatedAt: now,
          },
        });
      snapshotsSynced++;
    }

    return {
      usersSynced,
      walletsSynced,
      roomsSynced,
      familiesSynced,
      relationshipsSynced,
      bannersSynced,
      momentsSynced,
      snapshotsSynced,
    };
  } catch (error) {
    console.error('Cloud SQL sync failed:', error);
    throw new Error('Database operation failed.', { cause: error });
  }
}

export async function syncBannersToCloudSql(list: any[]): Promise<void> {
  if (!isCloudSqlConfigured() || !Array.isArray(list)) return;
  try {
    const db = getDb();
    const now = new Date();
    const validIds: string[] = [];
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      const bId = typeof b?.id === 'string' && b.id.trim() ? b.id.trim() : '';
      const img = typeof b?.image === 'string' ? b.image : '';
      if (!bId || !img) continue;
      validIds.push(bId);
      await db
        .insert(banners)
        .values({
          bannerId: bId,
          sortOrder: i,
          title: typeof b?.title === 'string' ? b.title.slice(0, 160) : null,
          imageUrl: img,
          linkUrl: typeof b?.link === 'string' ? b.link.slice(0, 500) : null,
          dataJson: b,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: banners.bannerId,
          set: {
            sortOrder: sql`excluded.sort_order`,
            title: sql`excluded.title`,
            imageUrl: sql`excluded.image_url`,
            linkUrl: sql`excluded.link_url`,
            dataJson: sql`excluded.data_json`,
            updatedAt: now,
          },
        });
    }
    if (validIds.length > 0) {
      await db.delete(banners).where(notInArray(banners.bannerId, validIds));
    } else {
      await db.delete(banners);
    }
  } catch (error) {
    console.error('Cloud SQL banners sync failed:', error);
  }
}

export async function upsertMomentToCloudSql(post: any): Promise<void> {
  if (!isCloudSqlConfigured() || !post?.id) return;
  try {
    const db = getDb();
    const now = new Date();
    const mId = String(post.id).trim();
    if (!mId) return;
    await db
      .insert(moments)
      .values({
        momentId: mId,
        authorId: Math.floor(Number(post.authorId || 0)),
        text: typeof post.text === 'string' ? post.text.slice(0, 600) : '',
        imageUrl: typeof post.imageUrl === 'string' ? post.imageUrl : null,
        createdAtMs: Math.max(0, Math.floor(Number(post.createdAt || 0))),
        dataJson: post,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: moments.momentId,
        set: {
          authorId: sql`excluded.author_id`,
          text: sql`excluded.text`,
          imageUrl: sql`excluded.image_url`,
          createdAtMs: sql`excluded.created_at_ms`,
          dataJson: sql`excluded.data_json`,
          updatedAt: now,
        },
      });
  } catch (error) {
    console.error('Cloud SQL moment upsert failed:', error);
  }
}

export async function getServerSecretFromCloudSql(key: string): Promise<string | null> {
  if (!isCloudSqlConfigured()) return null;
  try {
    const db = getDb();
    const rows = await db
      .select({ payloadJson: appStateSnapshots.payloadJson })
      .from(appStateSnapshots)
      .where(eq(appStateSnapshots.key, key))
      .limit(1);
    const val = rows[0]?.payloadJson as { secret?: unknown } | string | undefined;
    if (typeof val === 'string' && val.trim().length >= 32) return val.trim();
    if (val && typeof val === 'object' && typeof val.secret === 'string' && val.secret.trim().length >= 32) {
      return val.secret.trim();
    }
    return null;
  } catch (error) {
    console.error('Cloud SQL session secret read failed:', error);
    return null;
  }
}

export async function saveServerSecretToCloudSql(key: string, secret: string): Promise<void> {
  if (!isCloudSqlConfigured() || !secret || secret.trim().length < 32) return;
  try {
    const db = getDb();
    const now = new Date();
    await db
      .insert(appStateSnapshots)
      .values({
        key,
        payloadJson: { secret: secret.trim() },
        updatedAt: now,
      })
      .onConflictDoNothing({ target: appStateSnapshots.key });
  } catch (error) {
    console.error('Cloud SQL session secret write failed:', error);
  }
}

export async function deleteMomentFromCloudSql(momentId: string): Promise<void> {
  if (!isCloudSqlConfigured()) return;
  const mId = String(momentId || '').trim();
  if (!mId) return;
  try {
    const db = getDb();
    await db.delete(moments).where(eq(moments.momentId, mId));
  } catch (error) {
    console.error('Cloud SQL moment delete failed:', error);
  }
}

export async function loadAppDataFromCloudSql(): Promise<{
  registeredUsers: any[];
  wallets: Array<{ userId: number; coins: number; diamonds: number; version: number }>;
  rooms: any[];
  families: any[];
  relationships: any[];
  banners: any[];
  moments: any[];
  snapshots: Record<string, any>;
} | null> {
  if (!isCloudSqlConfigured()) return null;
  try {
    const db = getDb();
    const [userRows, walletRows, roomRows, familyRows, relRows, bannerRows, momentRows, snapRows] =
      await Promise.all([
        db.select().from(appUsers),
        db.select().from(userWallets),
        db.select().from(rooms),
        db.select().from(families),
        db.select().from(relationships),
        db.select().from(banners),
        db.select().from(moments),
        db.select().from(appStateSnapshots),
      ]);

    if (
      userRows.length === 0 &&
      roomRows.length === 0 &&
      familyRows.length === 0 &&
      bannerRows.length === 0 &&
      momentRows.length === 0 &&
      snapRows.length === 0
    ) {
      return null;
    }

    const snapshots: Record<string, any> = {};
    for (const row of snapRows) {
      snapshots[row.key] = row.payloadJson;
    }

    bannerRows.sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0));
    momentRows.sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));

    return {
      registeredUsers: userRows.map((r) => r.profileJson).filter(Boolean),
      wallets: walletRows.map((w) => ({
        userId: w.userId,
        coins: Number(w.coins || 0),
        diamonds: Number(w.diamonds || 0),
        version: Number(w.version || 1),
      })),
      rooms: roomRows.map((r) => r.dataJson).filter(Boolean),
      families: familyRows.map((f) => f.dataJson).filter(Boolean),
      relationships: relRows.map((rel) => rel.dataJson).filter(Boolean),
      banners: bannerRows.map((b) => b.dataJson).filter(Boolean),
      moments: momentRows.map((m) => m.dataJson).filter(Boolean),
      snapshots,
    };
  } catch (error) {
    console.error('Cloud SQL load failed:', error);
    throw new Error('Database operation failed.', { cause: error });
  }
}

export async function getCloudSqlCounts() {
  if (!isCloudSqlConfigured()) {
    return {
      configured: false,
      users: 0,
      wallets: 0,
      rooms: 0,
      families: 0,
      relationships: 0,
      banners: 0,
      moments: 0,
      snapshots: 0,
    };
  }
  try {
    const db = getDb();
    const [u, w, r, f, rel, b, m, s] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(appUsers),
      db.select({ count: sql<number>`count(*)::int` }).from(userWallets),
      db.select({ count: sql<number>`count(*)::int` }).from(rooms),
      db.select({ count: sql<number>`count(*)::int` }).from(families),
      db.select({ count: sql<number>`count(*)::int` }).from(relationships),
      db.select({ count: sql<number>`count(*)::int` }).from(banners),
      db.select({ count: sql<number>`count(*)::int` }).from(moments),
      db.select({ count: sql<number>`count(*)::int` }).from(appStateSnapshots),
    ]);
    return {
      configured: true,
      users: u[0]?.count || 0,
      wallets: w[0]?.count || 0,
      rooms: r[0]?.count || 0,
      families: f[0]?.count || 0,
      relationships: rel[0]?.count || 0,
      banners: b[0]?.count || 0,
      moments: m[0]?.count || 0,
      snapshots: s[0]?.count || 0,
    };
  } catch (error) {
    console.error('Cloud SQL counts query failed:', error);
    throw new Error('Database operation failed.', { cause: error });
  }
}

export async function deleteRoomFromCloudSql(roomId: number) {
  if (!isCloudSqlConfigured()) return;
  try {
    const db = getDb();
    await db.delete(rooms).where(eq(rooms.roomId, Math.floor(Number(roomId) || 0)));
  } catch (error) {
    console.error('Cloud SQL room delete failed:', error);
    throw new Error('Database operation failed.', { cause: error });
  }
}

export async function deleteUserFromCloudSql(userId: number) {
  if (!isCloudSqlConfigured()) return;
  const cleanId = Math.floor(Number(userId) || 0);
  if (!cleanId || cleanId <= 0) return;
  try {
    const db = getDb();
    await db.delete(appUsers).where(eq(appUsers.userId, cleanId));
  } catch (error) {
    console.error('Cloud SQL user delete failed:', error);
    throw new Error('Database operation failed.', { cause: error });
  }
}

export async function migrateUserIdInCloudSql(oldId: number, newId: number) {
  if (!isCloudSqlConfigured()) return;
  const oldNum = Math.floor(Number(oldId) || 0);
  const newNum = Math.floor(Number(newId) || 0);
  if (!oldNum || !newNum || oldNum === newNum) return;
  try {
    const db = getDb();
    await db.delete(appUsers).where(eq(appUsers.userId, oldNum));
    await db.update(economyLedger).set({ userId: newNum }).where(eq(economyLedger.userId, oldNum));
    await db.update(rooms).set({ ownerId: newNum }).where(eq(rooms.ownerId, oldNum));
    await db.update(families).set({ ownerId: newNum }).where(eq(families.ownerId, oldNum));
    await db.update(relationships).set({ userAId: newNum }).where(eq(relationships.userAId, oldNum));
    await db.update(relationships).set({ userBId: newNum }).where(eq(relationships.userBId, oldNum));
  } catch (error) {
    console.error('Cloud SQL user ID migration failed:', error);
    throw new Error('Database operation failed.', { cause: error });
  }
}

