import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

function getValidatedDatabaseUrl(): string | null {
  const raw = process.env['DATABASE_URL']?.trim().replace(/^["']|["']$/g, '');
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'postgres:' || parsed.protocol === 'postgresql:') {
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}

export const createPool = () => {
  if (!global._postgresPool) {
    const hasCloudSqlEnv = Boolean(
      process.env['SQL_HOST'] && process.env['SQL_USER'] && process.env['SQL_DB_NAME'],
    );
    const databaseUrl = hasCloudSqlEnv ? null : getValidatedDatabaseUrl();

    global._postgresPool = databaseUrl
      ? new Pool({
          connectionString: databaseUrl,
          ssl: { rejectUnauthorized: false },
          max: 5,
          connectionTimeoutMillis: 15000,
        })
      : new Pool({
          host: process.env['SQL_HOST'],
          user: process.env['SQL_USER'],
          password: process.env['SQL_PASSWORD'],
          database: process.env['SQL_DB_NAME'],
          max: 10,
          connectionTimeoutMillis: 15000,
        });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
