import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { createTypeOrmOptions } from '@task-management/database';

/**
 * Registers TypeORM when DATABASE_URL is set.
 * Without DATABASE_URL (local Path-1 / no Postgres), the API still boots for health checks.
 */
@Module({})
export class DatabaseModule {
  static forRoot(): DynamicModule {
    const databaseUrl = process.env.DATABASE_URL?.trim();
    if (!databaseUrl) {
      return {
        module: DatabaseModule,
        global: true,
        providers: [
          {
            provide: 'DATABASE_CONFIGURED',
            useValue: false,
          },
        ],
        exports: ['DATABASE_CONFIGURED'],
      };
    }

    const options = createTypeOrmOptions(databaseUrl);

    return {
      module: DatabaseModule,
      global: true,
      imports: [
        TypeOrmModule.forRoot({
          ...options,
          autoLoadEntities: false,
          migrationsRun: false,
          retryAttempts: 3,
          retryDelay: 1000,
        }),
      ],
      providers: [
        {
          provide: 'DATABASE_CONFIGURED',
          useValue: true,
        },
      ],
      exports: ['DATABASE_CONFIGURED', TypeOrmModule],
    };
  }
}
