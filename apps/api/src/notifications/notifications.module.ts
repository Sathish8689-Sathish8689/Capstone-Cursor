import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationEntity } from '@task-management/database';

import { AuthModule } from '../auth/auth.module';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

const dbConfigured = !!process.env.DATABASE_URL?.trim();

@Module({
  imports: [
    AuthModule,
    ...(dbConfigured ? [TypeOrmModule.forFeature([NotificationEntity])] : []),
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService],
})
export class NotificationsModule {}
