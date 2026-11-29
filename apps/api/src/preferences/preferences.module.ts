import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  SseOutboxEntity,
  UserPreferencesEntity,
} from '@task-management/database';

import { AuthModule } from '../auth/auth.module';
import { PreferencesController } from './preferences.controller';
import { PreferencesService } from './preferences.service';

const dbConfigured = !!process.env.DATABASE_URL?.trim();

@Module({
  imports: [
    AuthModule,
    ...(dbConfigured
      ? [TypeOrmModule.forFeature([UserPreferencesEntity, SseOutboxEntity])]
      : []),
  ],
  controllers: [PreferencesController],
  providers: [PreferencesService],
})
export class PreferencesModule {}
