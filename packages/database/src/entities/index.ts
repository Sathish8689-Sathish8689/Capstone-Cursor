import { AuthTokenEntity } from './auth-token.entity';
import { CategoryEntity } from './category.entity';
import { ChecklistItemEntity } from './checklist-item.entity';
import { JobRunEntity } from './job-run.entity';
import { NotificationEntity } from './notification.entity';
import { ReminderEntity } from './reminder.entity';
import { SeriesSkippedOccurrenceEntity } from './series-skipped-occurrence.entity';
import { SessionEntity } from './session.entity';
import { SseOutboxEntity } from './sse-outbox.entity';
import { SubtaskEntity } from './subtask.entity';
import { TaskEntity } from './task.entity';
import { UserPreferencesEntity } from './user-preferences.entity';
import { UserEntity } from './user.entity';

export const ALL_ENTITIES = [
  UserEntity,
  SessionEntity,
  UserPreferencesEntity,
  CategoryEntity,
  TaskEntity,
  SubtaskEntity,
  ChecklistItemEntity,
  ReminderEntity,
  NotificationEntity,
  AuthTokenEntity,
  JobRunEntity,
  SseOutboxEntity,
  SeriesSkippedOccurrenceEntity,
] as const;

export {
  AuthTokenEntity,
  CategoryEntity,
  ChecklistItemEntity,
  JobRunEntity,
  NotificationEntity,
  ReminderEntity,
  SeriesSkippedOccurrenceEntity,
  SessionEntity,
  SseOutboxEntity,
  SubtaskEntity,
  TaskEntity,
  UserPreferencesEntity,
  UserEntity,
};
