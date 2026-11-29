import { Injectable, Logger } from '@nestjs/common';
import {
  ReminderEntity,
  ReminderStatus,
  SeriesSkippedOccurrenceEntity,
  SseOutboxEntity,
  TaskEntity,
  TaskStatus,
  UserPreferencesEntity,
} from '@task-management/database';
import {
  materializeNextOccurrences,
  overdueCutoffUtc,
  remindAtFromOffset,
  toCivilDateString,
} from '@task-management/domain';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';

@Injectable()
export class MaterializeJob {
  private readonly logger = new Logger(MaterializeJob.name);

  async run(ds: DataSource): Promise<void> {
    const seriesRows = await ds
      .getRepository(TaskEntity)
      .createQueryBuilder('t')
      .where('t.recurrence_frequency IS NOT NULL')
      .andWhere('t.series_id IS NOT NULL')
      .andWhere('t.archived = false')
      .getMany();

    const bySeries = new Map<string, TaskEntity[]>();
    for (const t of seriesRows) {
      if (!t.seriesId) continue;
      const list = bySeries.get(t.seriesId) ?? [];
      list.push(t);
      bySeries.set(t.seriesId, list);
    }

    const horizon = new Date();
    horizon.setUTCDate(horizon.getUTCDate() + 14);
    const horizonCivil = horizon.toISOString().slice(0, 10);

    for (const [seriesId, tasks] of bySeries) {
      const template = tasks
        .slice()
        .sort((a, b) =>
          (toCivilDateString(b.dueDate) ?? '').localeCompare(
            toCivilDateString(a.dueDate) ?? '',
          ),
        )[0];
      if (!template?.dueDate || !template.recurrenceFrequency) continue;

      const existing = new Set(
        tasks
          .map((t) => toCivilDateString(t.occurrenceKey ?? t.dueDate))
          .filter((k): k is string => !!k),
      );
      const skippedRows = await ds.getRepository(SeriesSkippedOccurrenceEntity).find({
        where: { seriesId },
      });
      const skipped = new Set(
        skippedRows
          .map((s) => toCivilDateString(s.occurrenceKey))
          .filter((k): k is string => !!k),
      );

      const latestDue = tasks
        .map((t) => toCivilDateString(t.dueDate))
        .filter((d): d is string => !!d)
        .sort()
        .at(-1)!;

      // Prefer the earliest inclusive end among series rows (this-and-future
      // delete truncates remaining earlier occurrences).
      const seriesEndDate =
        tasks
          .map((t) => toCivilDateString(t.recurrenceEndDate))
          .filter((d): d is string => !!d)
          .sort()[0] ?? toCivilDateString(template.recurrenceEndDate);

      const candidates = materializeNextOccurrences({
        frequency: template.recurrenceFrequency,
        interval: template.recurrenceInterval ?? 1,
        weekdays: template.recurrenceWeekdays,
        endDate: seriesEndDate,
        fromDueDate: latestDue,
        existingOccurrenceKeys: existing,
        skippedOccurrenceKeys: skipped,
        horizonDate: horizonCivil,
      });

      const prefs = await ds.getRepository(UserPreferencesEntity).findOne({
        where: { userId: template.ownerId },
      });
      const tz = prefs?.timeZone ?? 'UTC';

      for (const c of candidates) {
        await ds.transaction(async (manager) => {
          const created = manager.create(TaskEntity, {
            ownerId: template.ownerId,
            title: template.title,
            description: template.description,
            status: TaskStatus.Pending,
            priority: template.priority,
            categoryId: template.categoryId,
            dueDate: c.dueDate,
            dueTime: template.dueTime,
            archived: false,
            recurrenceFrequency: template.recurrenceFrequency,
            recurrenceInterval: template.recurrenceInterval,
            recurrenceWeekdays: template.recurrenceWeekdays,
            recurrenceEndDate: seriesEndDate,
            seriesId,
            occurrenceKey: c.occurrenceKey,
            version: 1,
          });
          await manager.save(created);

          const sourceReminders = await manager.find(ReminderEntity, {
            where: { taskId: template.id },
          });
          const cutoff = overdueCutoffUtc(c.dueDate, template.dueTime, tz);
          for (const r of sourceReminders) {
            if (!cutoff) break;
            await manager.save(
              manager.create(ReminderEntity, {
                taskId: created.id,
                offsetFromDueMinutes: r.offsetFromDueMinutes,
                remindAt: remindAtFromOffset(cutoff, r.offsetFromDueMinutes),
                status: ReminderStatus.Pending,
              }),
            );
          }

          await manager.save(
            manager.create(SseOutboxEntity, {
              userId: template.ownerId,
              eventType: 'task.created',
              payload: { id: created.id, version: 1 },
            }),
          );
        });
        this.logger.log(
          `Materialized ${seriesId} @ ${c.occurrenceKey} (${randomUUID().slice(0, 8)})`,
        );
      }
    }
  }
}
