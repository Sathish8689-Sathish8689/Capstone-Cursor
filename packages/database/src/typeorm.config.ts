import type { DataSourceOptions } from 'typeorm';

import { ALL_ENTITIES } from './entities';
import { ALL_MIGRATIONS } from './migrations';

/**
 * Shared TypeORM options for Nest apps and the CLI DataSource.
 * synchronize is always false — schema changes go through migrations.
 */
export function createTypeOrmOptions(databaseUrl: string): DataSourceOptions {
  return {
    type: 'postgres',
    url: databaseUrl,
    entities: [...ALL_ENTITIES],
    migrations: [...ALL_MIGRATIONS],
    synchronize: false,
    logging: process.env.TYPEORM_LOGGING === 'true',
  };
}
