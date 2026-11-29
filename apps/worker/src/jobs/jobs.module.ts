import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  JobRunEntity,
  NotificationEntity,
  ReminderEntity,
  SeriesSkippedOccurrenceEntity,
  SseOutboxEntity,
  TaskEntity,
  UserPreferencesEntity,
} from '@task-management/database';

import { JobRunnerService } from './job-runner.service';
import { MaterializeJob } from './materialize.job';
import { OverdueJob } from './overdue.job';
import { ReminderDueJob } from './reminder-due.job';

const dbConfigured = !!process.env.DATABASE_URL?.trim();

@Module({
  imports: dbConfigured
    ? [
        TypeOrmModule.forFeature([
          JobRunEntity,
          TaskEntity,
          ReminderEntity,
          NotificationEntity,
          SeriesSkippedOccurrenceEntity,
          SseOutboxEntity,
          UserPreferencesEntity,
        ]),
      ]
    : [],
  providers: [
    MaterializeJob,
    ReminderDueJob,
    OverdueJob,
    JobRunnerService,
  ],
})
export class JobsModule {}
