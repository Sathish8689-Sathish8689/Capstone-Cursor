import 'reflect-metadata';

import { DataSource } from 'typeorm';

import { createTypeOrmOptions } from './typeorm.config';

/** CLI entry. Opening the DataSource creates the SQLite file and runs pending migrations. */
export default new DataSource(createTypeOrmOptions());
