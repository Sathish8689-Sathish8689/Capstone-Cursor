import { Injectable, Logger } from '@nestjs/common';
import {
  NotificationEntity,
  NotificationType,
  SseOutboxEntity,
  TaskEntity,
  TaskStatus,
  UserPreferencesEntity,
} from '@task-management/database';
import { isOverdue } from '@task-management/domain';
import { DataSource } from 'typeorm';

@Injectable()
export class OverdueJob {
  private readonly logger = new Logger(OverdueJob.name);

  async run(ds: DataSource): Promise<void> {
    const tasks = await ds.getRepository(TaskEntity).find({
      where: { status: TaskStatus.Pending, archived: false },
      take: 500,
    });

    for (const task of tasks) {
      if (!task.dueDate) continue;
      const prefs = await ds.getRepository(UserPreferencesEntity).findOne({
        where: { userId: task.ownerId },
      });
      const timeZone = prefs?.timeZone ?? 'UTC';
      const overdue = isOverdue({
        dueDate: task.dueDate,
        dueTime: task.dueTime ? task.dueTime.slice(0, 5) : null,
        timeZone,
        status: task.status,
        archived: task.archived,
      });
      if (!overdue) continue;

      const dedupeKey = `overdue:${task.id}:${task.dueDate}`;
      const existing = await ds.getRepository(NotificationEntity).findOne({
        where: { dedupeKey },
      });
      if (existing) continue;

      const notification = ds.getRepository(NotificationEntity).create({
        userId: task.ownerId,
        type: NotificationType.Overdue,
        taskId: task.id,
        dedupeKey,
      });
      await ds.getRepository(NotificationEntity).save(notification);
      await ds.getRepository(SseOutboxEntity).save(
        ds.getRepository(SseOutboxEntity).create({
          userId: task.ownerId,
          eventType: 'notification.created',
          payload: {
            id: notification.id,
            type: notification.type,
            taskId: task.id,
          },
        }),
      );
      this.logger.log(`Overdue notification for task ${task.id}`);
    }
  }
}
