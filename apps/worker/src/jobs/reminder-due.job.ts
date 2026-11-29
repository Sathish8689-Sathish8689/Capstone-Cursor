import { Injectable, Logger } from '@nestjs/common';
import {
  NotificationEntity,
  NotificationType,
  ReminderEntity,
  ReminderStatus,
  SseOutboxEntity,
  TaskEntity,
  UserPreferencesEntity,
} from '@task-management/database';
import { DataSource, LessThanOrEqual } from 'typeorm';

@Injectable()
export class ReminderDueJob {
  private readonly logger = new Logger(ReminderDueJob.name);

  async run(ds: DataSource): Promise<void> {
    const now = new Date();
    const due = await ds.getRepository(ReminderEntity).find({
      where: {
        status: ReminderStatus.Pending,
        remindAt: LessThanOrEqual(now),
      },
      take: 200,
    });

    for (const reminder of due) {
      const task = await ds.getRepository(TaskEntity).findOne({
        where: { id: reminder.taskId },
      });
      if (!task || task.archived || task.status !== 'pending') {
        reminder.status = ReminderStatus.Cancelled;
        await ds.getRepository(ReminderEntity).save(reminder);
        continue;
      }

      const prefs = await ds.getRepository(UserPreferencesEntity).findOne({
        where: { userId: task.ownerId },
      });
      if (prefs?.muteReminderDue) {
        reminder.status = ReminderStatus.Delivered;
        await ds.getRepository(ReminderEntity).save(reminder);
        continue;
      }

      const dedupeKey = `reminder_due:${reminder.id}`;
      const existing = await ds.getRepository(NotificationEntity).findOne({
        where: { dedupeKey },
      });
      if (!existing) {
        const notification = ds.getRepository(NotificationEntity).create({
          userId: task.ownerId,
          type: NotificationType.ReminderDue,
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
              title: `Reminder due: ${task.title}`,
            },
          }),
        );
      }
      reminder.status = ReminderStatus.Delivered;
      await ds.getRepository(ReminderEntity).save(reminder);
      this.logger.log(`Reminder due delivered for task ${task.id}`);
    }
  }
}
