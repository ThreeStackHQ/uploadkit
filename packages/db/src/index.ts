import { drizzle } from 'drizzle-orm/neon-http';
import { neon } from '@neondatabase/serverless';
import * as schema from './schema';

let _db: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function getDb() {
  if (!_db) {
    const sql = neon(process.env.DATABASE_URL!);
    _db = drizzle(sql, { schema });
  }
  return _db;
}

type DbType = ReturnType<typeof drizzle<typeof schema>>;

export const db = new Proxy({} as DbType, {
  get(_target, prop: string | symbol) {
    return getDb()[prop as keyof DbType];
  },
});

export { schema };
export * from './schema';

// Re-export drizzle helpers so consumers use the same drizzle-orm instance
export {
  eq, and, or, not, ne,
  gt, gte, lt, lte,
  desc, asc,
  sql,
  inArray, notInArray,
  isNull, isNotNull,
  like, ilike,
  count,
} from 'drizzle-orm';
