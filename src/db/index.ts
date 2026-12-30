import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export function isCloudSqlConfigured(): boolean {
  return Boolean(
    process.env['SQL_HOST'] &&
      process.env['SQL_USER'] &&
      process.env['SQL_PASSWORD'] &&
      process.env['SQL_DB_NAME']
  );
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env['SQL_HOST'],
      user: process.env['SQL_USER'],
      password: process.env['SQL_PASSWORD'],
      database: process.env['SQL_DB_NAME'],
      max: 10,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 15000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    });

    global._postgresPool.on('error', (err: NodeJS.ErrnoException & { code?: string }) => {
      const code = err?.code || '';
      const message = err?.message || String(err);
      const isExpectedIdleDisconnect =
        code === '57P01' ||
        code === '57P02' ||
        code === '57P03' ||
        code === '08006' ||
        code === 'ECONNRESET' ||
        code === 'EPIPE' ||
        /terminating connection due to administrator command/i.test(message);

      if (isExpectedIdleDisconnect) {
        // pg.Pool automatically removes the terminated idle client and opens a fresh one lazily on the next query.
        console.info('[Cloud SQL] Idle pool client closed by server; a new connection will be opened on the next query.');
        return;
      }

      console.error('[Cloud SQL] Unexpected error on idle SQL pool client:', code || 'UNKNOWN', message);
    });
  }
  return global._postgresPool;
};

let _dbInstance: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function getDb() {
  if (!isCloudSqlConfigured()) {
    throw new Error('Cloud SQL environment variables are not configured.');
  }
  if (!_dbInstance) {
    _dbInstance = drizzle(createPool(), { schema });
  }
  return _dbInstance;
}
