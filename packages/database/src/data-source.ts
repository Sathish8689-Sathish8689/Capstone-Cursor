import 'reflect-metadata';

import { DataSource } from 'typeorm';

import { createTypeOrmOptions } from './typeorm.config';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL is required to run TypeORM CLI migrations. See README § WU-02 deferred migrate.',
  );
}

export default new DataSource(createTypeOrmOptions(databaseUrl));
