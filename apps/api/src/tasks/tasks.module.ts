import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  CategoryEntity,
  ChecklistItemEntity,
  ReminderEntity,
  SeriesSkippedOccurrenceEntity,
  SseOutboxEntity,
  SubtaskEntity,
  TaskEntity,
  UserPreferencesEntity,
} from '@task-management/database';

import { AuthModule } from '../auth/auth.module';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

const dbConfigured = !!process.env.DATABASE_URL?.trim();

@Module({
  imports: [
    AuthModule,
    ...(dbConfigured
      ? [
          TypeOrmModule.forFeature([
            TaskEntity,
            SubtaskEntity,
            ChecklistItemEntity,
            ReminderEntity,
            CategoryEntity,
            UserPreferencesEntity,
            SeriesSkippedOccurrenceEntity,
            SseOutboxEntity,
          ]),
        ]
      : []),
  ],
  controllers: [TasksController],
  providers: [TasksService],
  exports: [TasksService],
})
export class TasksModule {}
