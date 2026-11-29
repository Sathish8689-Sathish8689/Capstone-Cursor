import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { createTypeOrmOptions } from '@task-management/database';

/**
 * Opens the SQLite file (creating it when missing) and runs pending migrations.
 */
@Module({})
export class DatabaseModule {
  static forRoot(): DynamicModule {
    const options = createTypeOrmOptions();

    return {
      module: DatabaseModule,
      global: true,
      imports: [
        TypeOrmModule.forRoot({
          ...options,
          autoLoadEntities: false,
          migrationsRun: true,
          retryAttempts: 10,
          retryDelay: 500,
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
