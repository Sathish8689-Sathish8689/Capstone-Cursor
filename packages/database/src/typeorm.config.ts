import type { DataSourceOptions } from 'typeorm';

import { ALL_ENTITIES } from './entities';
import { ALL_MIGRATIONS } from './migrations';
import { NodeSqliteDatabase } from './node-sqlite-driver';
import { resolveSqliteDatabasePath } from './sqlite-path';

/**
 * Shared TypeORM options for Nest apps and the CLI DataSource.
 * synchronize is always false — schema changes go through migrations.
 * The driver is Node's built-in `node:sqlite` (no native addon).
 */
export function createTypeOrmOptions(): DataSourceOptions {
  return {
    type: 'better-sqlite3',
    database: resolveSqliteDatabasePath(),
    driver: NodeSqliteDatabase,
    entities: [...ALL_ENTITIES],
    migrations: [...ALL_MIGRATIONS],
    synchronize: false,
    migrationsRun: true,
    enableWAL: true,
    logging: process.env.TYPEORM_LOGGING === 'true',
  };
}
