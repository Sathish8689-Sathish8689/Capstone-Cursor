import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TaskEntity, UserPreferencesEntity } from '@task-management/database';

import { AuthModule } from '../auth/auth.module';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

const dbConfigured = !!process.env.DATABASE_URL?.trim();

@Module({
  imports: [
    AuthModule,
    ...(dbConfigured
      ? [TypeOrmModule.forFeature([TaskEntity, UserPreferencesEntity])]
      : []),
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
