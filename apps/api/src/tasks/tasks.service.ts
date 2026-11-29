import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  CategoryEntity,
  ChecklistItemEntity,
  RecurrenceFrequency,
  ReminderEntity,
  ReminderStatus,
  SeriesSkippedOccurrenceEntity,
  SseOutboxEntity,
  SubtaskEntity,
  TaskEntity,
  TaskPriority,
  TaskStatus,
  UserPreferencesEntity,
} from '@task-management/database';
import {
  checkVersion,
  compareTasks,
  FilterableTask,
  isFutureOrSelectedOccurrence,
  matchesTaskFilters,
  overdueCutoffUtc,
  planThisAndFutureDelete,
  reminderOffsetFromDueMinutes,
  resolveThisAndFutureDueIdentity,
  toCivilDateString,
  weekdaysFromCodes,
} from '@task-management/domain';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager, In } from 'typeorm';

import { assertDatabaseConfigured } from '../common/database/database.guard';
import { AppException } from '../common/errors/app.exception';
import {
  CreateTaskDto,
  DeleteTaskDto,
  ReminderWriteDto,
  TaskActionDto,
  UpdateTaskDto,
} from './dto/task.dto';
import { TaskDto, toTaskDto } from './task.mapper';

export type TaskListQuery = {
  q?: string;
  status?: string | string[];
  priority?: string | string[];
  categoryId?: string | string[];
  uncategorized?: string | boolean;
  due?: string;
  dueFrom?: string;
  dueTo?: string;
  sort?: string;
  order?: string;
  archived?: string | boolean;
  view?: string;
  limit?: string;
  offset?: string;
};

@Injectable()
export class TasksService {
  constructor(
    @Inject('DATABASE_CONFIGURED')
    private readonly databaseConfigured: boolean,
    @Optional() private readonly dataSource?: DataSource,
  ) {}

  private ds(): DataSource {
    assertDatabaseConfigured(this.databaseConfigured);
    if (!this.dataSource) throw AppException.databaseUnavailable();
    return this.dataSource;
  }

  private async timeZone(ownerId: string): Promise<string> {
    const prefs = await this.ds()
      .getRepository(UserPreferencesEntity)
      .findOne({ where: { userId: ownerId } });
    return prefs?.timeZone ?? 'UTC';
  }

  private async loadTask(
    ownerId: string,
    id: string,
  ): Promise<TaskEntity> {
    const task = await this.ds()
      .getRepository(TaskEntity)
      .findOne({
        where: { id, ownerId },
        relations: ['category', 'subtasks', 'checklistItems', 'reminders'],
      });
    if (!task) throw AppException.notFound('Task not found');
    return task;
  }

  async get(ownerId: string, id: string): Promise<TaskDto> {
    const tz = await this.timeZone(ownerId);
    return toTaskDto(await this.loadTask(ownerId, id), tz, { view: 'full' });
  }

  async list(
    ownerId: string,
    query: TaskListQuery,
  ): Promise<{ items: TaskDto[]; page: { total: number; limit: number; offset: number } }> {
    const tz = await this.timeZone(ownerId);
    const archived = parseBool(query.archived, false);
    const view = query.view === 'full' ? 'full' : 'summary';
    const limit = Math.min(Number(query.limit ?? 50) || 50, 200);
    const offset = Math.max(Number(query.offset ?? 0) || 0, 0);

    const tasks = await this.ds()
      .getRepository(TaskEntity)
      .find({
        where: { ownerId, archived },
        relations: ['category', 'subtasks', 'checklistItems', 'reminders'],
      });

    const today = civilTodayInTz(tz);
    const filterable: FilterableTask[] = tasks.map((t) => {
      const dto = toTaskDto(t, tz, { view: 'full' });
      return {
        id: t.id,
        title: t.title,
        description: t.description,
        status: t.status,
        priority: t.priority,
        categoryId: t.categoryId,
        categoryName: t.category?.name ?? null,
        dueDate: t.dueDate,
        archived: t.archived,
        isOverdue: dto.isOverdue,
      };
    });

    const criteria = {
      q: query.q,
      status: asArray(query.status),
      priority: asArray(query.priority),
      categoryIds: asArray(query.categoryId),
      uncategorized: parseBool(query.uncategorized, false),
      due: (query.due as 'overdue' | 'today' | 'next7' | 'none' | 'custom') || null,
      dueFrom: query.dueFrom,
      dueTo: query.dueTo,
      archived,
    };

    const matched = filterable.filter((t) =>
      matchesTaskFilters(t, criteria, today),
    );
    const sort = (query.sort as 'due' | 'status' | 'priority' | 'category') || 'due';
    const order = (query.order as 'asc' | 'desc') || 'asc';
    matched.sort((a, b) => compareTasks(a, b, sort, order));

    const total = matched.length;
    const pageIds = matched.slice(offset, offset + limit).map((t) => t.id);
    const byId = new Map(tasks.map((t) => [t.id, t]));
    const items = pageIds
      .map((id) => byId.get(id))
      .filter((t): t is TaskEntity => !!t)
      .map((t) => toTaskDto(t, tz, { view }));

    return { items, page: { total, limit, offset } };
  }

  async create(ownerId: string, dto: CreateTaskDto): Promise<TaskDto> {
    this.validateRecurrence(dto);
    if (dto.reminders && dto.reminders.length > 5) {
      throw AppException.validation('At most 5 reminders allowed');
    }
    if (dto.categoryId) {
      await this.requireCategory(ownerId, dto.categoryId);
    }
    const tz = await this.timeZone(ownerId);
    const ds = this.ds();

    return ds.transaction(async (manager) => {
      const seriesId = dto.recurrence ? randomUUID() : null;
      const occurrenceKey = dto.recurrence && dto.dueDate ? dto.dueDate : null;
      const task = manager.create(TaskEntity, {
        ownerId,
        title: dto.title.trim(),
        description: dto.description ?? null,
        status: (dto.status as TaskStatus) ?? TaskStatus.Pending,
        priority: (dto.priority as TaskPriority) ?? TaskPriority.Medium,
        categoryId: dto.categoryId ?? null,
        dueDate: dto.dueDate ?? null,
        dueTime: dto.dueTime ?? null,
        archived: false,
        recurrenceFrequency: (dto.recurrence?.frequency as RecurrenceFrequency) ?? null,
        recurrenceInterval: dto.recurrence?.interval ?? (dto.recurrence ? 1 : null),
        recurrenceWeekdays: dto.recurrence
          ? weekdaysFromCodes(dto.recurrence.weekdays ?? null)
          : null,
        recurrenceEndDate: dto.recurrence?.endDate ?? null,
        seriesId,
        occurrenceKey,
        version: 1,
      });
      await manager.save(task);

      const reminderResult = await this.replaceChildren(
        manager,
        task,
        dto,
        tz,
        true,
      );

      const full = await this.reloadInTx(manager, task.id, ownerId);
      const payload = toTaskDto(full, tz, {
        view: 'full',
        remindersRemovedOnSave: reminderResult.removed,
        remindersRemovedMessage: reminderResult.message,
      });
      await manager.save(
        manager.create(SseOutboxEntity, {
          userId: ownerId,
          eventType: 'task.created',
          payload: payload as unknown as Record<string, unknown>,
        }),
      );
      return payload;
    });
  }

  async update(
    ownerId: string,
    id: string,
    dto: UpdateTaskDto,
  ): Promise<TaskDto> {
    this.validateRecurrence(dto);
    const existing = await this.loadTask(ownerId, id);
    const check = checkVersion(existing.version, dto.version);
    if (!check.ok) {
      const tz = await this.timeZone(ownerId);
      if (check.reason === 'missing') {
        throw AppException.validation('version is required');
      }
      throw AppException.versionConflict(toTaskDto(existing, tz));
    }
    if (dto.categoryId) {
      await this.requireCategory(ownerId, dto.categoryId);
    }
    const tz = await this.timeZone(ownerId);
    const isRecurring = !!existing.recurrenceFrequency;
    if (isRecurring && !dto.editScope) {
      throw AppException.validation('editScope is required for recurring tasks', [
        { field: 'editScope', code: 'REQUIRED', message: 'editScope is required' },
      ]);
    }

    return this.ds().transaction(async (manager) => {
      if (isRecurring && dto.editScope === 'this_and_future') {
        await this.splitSeries(manager, existing, dto, tz);
      } else if (isRecurring && dto.editScope === 'this') {
        this.applyScalarFields(existing, dto, false);
      } else {
        this.applyScalarFields(existing, dto, true);
      }
      existing.version += 1;
      await manager.save(existing);

      const reminderResult = await this.replaceChildren(
        manager,
        existing,
        dto,
        tz,
        false,
      );

      const full = await this.reloadInTx(manager, existing.id, ownerId);
      const payload = toTaskDto(full, tz, {
        view: 'full',
        remindersRemovedOnSave: reminderResult.removed,
        remindersRemovedMessage: reminderResult.message,
      });
      await manager.save(
        manager.create(SseOutboxEntity, {
          userId: ownerId,
          eventType: 'task.updated',
          payload: payload as unknown as Record<string, unknown>,
        }),
      );
      return payload;
    });
  }

  async remove(
    ownerId: string,
    id: string,
    dto: DeleteTaskDto,
    ifMatch?: string,
  ): Promise<void> {
    const expected =
      dto?.version ??
      (ifMatch ? Number(String(ifMatch).replace(/"/g, '')) : undefined);
    const existing = await this.loadTask(ownerId, id);
    const check = checkVersion(existing.version, expected);
    if (!check.ok) {
      const tz = await this.timeZone(ownerId);
      if (check.reason === 'missing') {
        throw AppException.validation('version is required');
      }
      throw AppException.versionConflict(toTaskDto(existing, tz));
    }
    const isRecurring = !!existing.recurrenceFrequency && !!existing.seriesId;
    if (isRecurring && !dto.deleteScope) {
      throw AppException.validation('deleteScope is required for recurring tasks');
    }

    await this.ds().transaction(async (manager) => {
      const deletedIds: string[] = [];

      if (isRecurring && dto.deleteScope === 'this_and_future') {
        const selectedDue = toCivilDateString(existing.dueDate);
        if (!selectedDue || !existing.seriesId) {
          throw AppException.validation(
            'Recurring this-and-future delete requires due date and series',
          );
        }
        const seriesId = existing.seriesId;
        const siblings = await manager.find(TaskEntity, {
          where: { ownerId, seriesId },
        });
        const siblingEnds = siblings
          .map((t) => toCivilDateString(t.recurrenceEndDate))
          .filter((d): d is string => !!d)
          .sort();
        const plan = planThisAndFutureDelete({
          selectedDueDate: selectedDue,
          existingOccurrenceKeys: siblings.map(
            (t) => t.occurrenceKey ?? t.dueDate,
          ),
          previousRecurrenceEndDate:
            toCivilDateString(existing.recurrenceEndDate) ??
            siblingEnds.at(-1) ??
            null,
        });

        for (const key of plan.skipOccurrenceKeys) {
          const already = await manager.findOne(SeriesSkippedOccurrenceEntity, {
            where: { seriesId, occurrenceKey: key },
          });
          if (already) continue;
          await manager.save(
            manager.create(SeriesSkippedOccurrenceEntity, {
              seriesId,
              occurrenceKey: key,
              skippedAt: new Date(),
            }),
          );
        }

        const deleteKeySet = new Set(plan.occurrenceKeysToDelete);
        const earlier = siblings.filter((t) => {
          const due = toCivilDateString(t.dueDate);
          return !!due && due < selectedDue;
        });
        for (const t of earlier) {
          t.recurrenceEndDate = plan.recurrenceEndDateForRemaining;
          await manager.save(t);
        }

        const toDelete = siblings.filter((t) => {
          const key =
            toCivilDateString(t.occurrenceKey) ?? toCivilDateString(t.dueDate);
          return (
            !!key &&
            (deleteKeySet.has(key) ||
              isFutureOrSelectedOccurrence(t.dueDate, selectedDue))
          );
        });
        deletedIds.push(...toDelete.map((t) => t.id));
        if (deletedIds.length) {
          await manager.delete(TaskEntity, { id: In(deletedIds) });
        }
      } else if (isRecurring && dto.deleteScope === 'this') {
        const occurrenceKey =
          toCivilDateString(existing.occurrenceKey) ??
          toCivilDateString(existing.dueDate);
        if (occurrenceKey && existing.seriesId) {
          await manager.save(
            manager.create(SeriesSkippedOccurrenceEntity, {
              seriesId: existing.seriesId,
              occurrenceKey,
              skippedAt: new Date(),
            }),
          );
        }
        deletedIds.push(existing.id);
        await manager.delete(TaskEntity, { id: existing.id });
      } else {
        deletedIds.push(existing.id);
        await manager.delete(TaskEntity, { id: existing.id });
      }

      for (const deletedId of deletedIds) {
        await manager.save(
          manager.create(SseOutboxEntity, {
            userId: ownerId,
            eventType: 'task.deleted',
            payload: { id: deletedId },
          }),
        );
      }
    });
  }

  async complete(ownerId: string, id: string, dto: TaskActionDto): Promise<TaskDto> {
    return this.mutateStatus(ownerId, id, dto, async (task, manager) => {
      task.status = TaskStatus.Completed;
      await this.cancelPendingReminders(manager, task.id);
    });
  }

  async pending(ownerId: string, id: string, dto: TaskActionDto): Promise<TaskDto> {
    return this.mutateStatus(ownerId, id, dto, async (task) => {
      task.status = TaskStatus.Pending;
      task.archived = false;
    });
  }

  async archive(ownerId: string, id: string, dto: TaskActionDto): Promise<TaskDto> {
    return this.mutateStatus(ownerId, id, dto, async (task, manager) => {
      if (task.status !== TaskStatus.Completed) {
        throw AppException.businessRule('Only completed tasks can be archived');
      }
      task.archived = true;
      await this.cancelPendingReminders(manager, task.id);
    });
  }

  async restore(ownerId: string, id: string, dto: TaskActionDto): Promise<TaskDto> {
    return this.mutateStatus(ownerId, id, dto, async (task) => {
      task.archived = false;
    });
  }

  private async mutateStatus(
    ownerId: string,
    id: string,
    dto: TaskActionDto,
    apply: (task: TaskEntity, manager: EntityManager) => Promise<void>,
  ): Promise<TaskDto> {
    const existing = await this.loadTask(ownerId, id);
    const check = checkVersion(existing.version, dto.version);
    if (!check.ok) {
      const tz = await this.timeZone(ownerId);
      if (check.reason === 'missing') {
        throw AppException.validation('version is required');
      }
      throw AppException.versionConflict(toTaskDto(existing, tz));
    }
    const tz = await this.timeZone(ownerId);
    return this.ds().transaction(async (manager) => {
      await apply(existing, manager);
      existing.version += 1;
      await manager.save(existing);
      const full = await this.reloadInTx(manager, id, ownerId);
      const payload = toTaskDto(full, tz);
      await manager.save(
        manager.create(SseOutboxEntity, {
          userId: ownerId,
          eventType: 'task.updated',
          payload: payload as unknown as Record<string, unknown>,
        }),
      );
      return payload;
    });
  }

  private applyScalarFields(
    task: TaskEntity,
    dto: CreateTaskDto | UpdateTaskDto,
    updateRecurrence: boolean,
  ): void {
    task.title = dto.title.trim();
    task.description = dto.description ?? null;
    if (dto.status) task.status = dto.status as TaskStatus;
    if (dto.priority) task.priority = dto.priority as TaskPriority;
    task.categoryId = dto.categoryId ?? null;
    task.dueDate = dto.dueDate ?? null;
    task.dueTime = dto.dueTime ?? null;
    if (updateRecurrence) {
      if (dto.recurrence) {
        task.recurrenceFrequency = dto.recurrence.frequency as RecurrenceFrequency;
        task.recurrenceInterval = dto.recurrence.interval ?? 1;
        task.recurrenceWeekdays = weekdaysFromCodes(dto.recurrence.weekdays ?? null);
        task.recurrenceEndDate = dto.recurrence.endDate ?? null;
        if (!task.seriesId) task.seriesId = randomUUID();
        if (task.dueDate) task.occurrenceKey = task.dueDate;
      } else {
        task.recurrenceFrequency = null;
        task.recurrenceInterval = null;
        task.recurrenceWeekdays = null;
        task.recurrenceEndDate = null;
        task.seriesId = null;
        task.occurrenceKey = null;
      }
    } else if (task.dueDate) {
      task.occurrenceKey = task.dueDate;
    }
  }

  /**
   * FR-41 / architecture §6.6: edit selected + all future occurrences.
   * Earlier occurrences keep the old series_id and are left unchanged.
   * Previously modified future occurrences are still future occurrences and
   * receive the same field updates; each keeps its own due date / occurrence key.
   */
  private async splitSeries(
    manager: EntityManager,
    task: TaskEntity,
    dto: UpdateTaskDto,
    timeZone: string,
  ): Promise<void> {
    const newSeriesId = randomUUID();
    const siblings = await manager.find(TaskEntity, {
      where: { ownerId: task.ownerId, seriesId: task.seriesId! },
    });
    const future = siblings.filter((t) =>
      isFutureOrSelectedOccurrence(t.dueDate, task.dueDate),
    );
    for (const t of future) {
      const isSelected = t.id === task.id;
      const dueIdentity = resolveThisAndFutureDueIdentity({
        isSelectedOccurrence: isSelected,
        editedDueDate: dto.dueDate ?? null,
        existingDueDate: t.dueDate,
        existingOccurrenceKey: t.occurrenceKey,
      });

      this.applyScalarFields(t, dto, true);
      t.seriesId = newSeriesId;
      t.dueDate = dueIdentity.dueDate;
      t.occurrenceKey = dueIdentity.occurrenceKey;

      if (!isSelected) {
        t.version += 1;
        await manager.save(t);

        const full = await this.reloadInTx(manager, t.id, task.ownerId);
        await manager.save(
          manager.create(SseOutboxEntity, {
            userId: task.ownerId,
            eventType: 'task.updated',
            payload: toTaskDto(full, timeZone, {
              view: 'full',
            }) as unknown as Record<string, unknown>,
          }),
        );
      } else {
        await manager.save(t);
      }
    }
    Object.assign(task, future.find((t) => t.id === task.id) ?? task);
  }

  private async replaceChildren(
    manager: EntityManager,
    task: TaskEntity,
    dto: CreateTaskDto | UpdateTaskDto,
    timeZone: string,
    isCreate: boolean,
  ): Promise<{ removed: boolean; message: string | null }> {
    void isCreate;
    await manager.delete(SubtaskEntity, { taskId: task.id });
    await manager.delete(ChecklistItemEntity, { taskId: task.id });

    for (const [i, s] of (dto.subtasks ?? []).entries()) {
      let dueAt: Date | null = null;
      if (s.dueDate) {
        const cutoff = overdueCutoffUtc(s.dueDate, s.dueTime ?? null, timeZone);
        dueAt = cutoff;
      }
      await manager.save(
        manager.create(SubtaskEntity, {
          taskId: task.id,
          title: s.title,
          description: s.description ?? null,
          completed: s.completed ?? false,
          dueAt,
          sortOrder: s.sortOrder ?? i,
        }),
      );
    }

    for (const [i, c] of (dto.checklistItems ?? []).entries()) {
      await manager.save(
        manager.create(ChecklistItemEntity, {
          taskId: task.id,
          text: c.text,
          completed: c.completed ?? false,
          sortOrder: c.sortOrder ?? i,
        }),
      );
    }

    return this.replaceReminders(manager, task, dto.reminders ?? [], timeZone);
  }

  private async replaceReminders(
    manager: EntityManager,
    task: TaskEntity,
    reminders: ReminderWriteDto[],
    timeZone: string,
  ): Promise<{ removed: boolean; message: string | null }> {
    if (reminders.length > 5) {
      throw AppException.validation('At most 5 reminders allowed');
    }
    await manager.delete(ReminderEntity, { taskId: task.id });
    const cutoff = overdueCutoffUtc(task.dueDate, task.dueTime, timeZone);
    const now = Date.now();
    let removed = 0;
    for (const r of reminders) {
      const remindAt = new Date(r.remindAt);
      if (Number.isNaN(remindAt.getTime())) {
        throw AppException.validation('Invalid remindAt');
      }
      if (remindAt.getTime() <= now) {
        removed += 1;
        continue;
      }
      const offset = cutoff
        ? reminderOffsetFromDueMinutes(cutoff, remindAt)
        : 0;
      await manager.save(
        manager.create(ReminderEntity, {
          taskId: task.id,
          remindAt,
          offsetFromDueMinutes: offset,
          status: ReminderStatus.Pending,
        }),
      );
    }
    if (removed > 0) {
      return {
        removed: true,
        message: `${removed} reminder(s) were removed because they were no longer in the future.`,
      };
    }
    return { removed: false, message: null };
  }

  private async cancelPendingReminders(
    manager: EntityManager,
    taskId: string,
  ): Promise<void> {
    await manager
      .createQueryBuilder()
      .update(ReminderEntity)
      .set({ status: ReminderStatus.Cancelled })
      .where('task_id = :taskId', { taskId })
      .andWhere('status = :status', { status: ReminderStatus.Pending })
      .execute();
  }

  private async reloadInTx(
    manager: EntityManager,
    id: string,
    ownerId: string,
  ): Promise<TaskEntity> {
    const task = await manager.findOne(TaskEntity, {
      where: { id, ownerId },
      relations: ['category', 'subtasks', 'checklistItems', 'reminders'],
    });
    if (!task) throw AppException.notFound('Task not found');
    return task;
  }

  private async requireCategory(ownerId: string, categoryId: string): Promise<void> {
    const cat = await this.ds()
      .getRepository(CategoryEntity)
      .findOne({ where: { id: categoryId, ownerId } });
    if (!cat) {
      throw AppException.validation('Invalid category', [
        { field: 'categoryId', code: 'NOT_FOUND', message: 'Category not found' },
      ]);
    }
  }

  private validateRecurrence(dto: CreateTaskDto | UpdateTaskDto): void {
    if (dto.recurrence && !dto.dueDate) {
      throw AppException.validation('Recurring tasks require dueDate', [
        { field: 'dueDate', code: 'REQUIRED', message: 'dueDate required for recurrence' },
      ]);
    }
    if (
      dto.recurrence?.frequency === 'weekly' &&
      (!dto.recurrence.weekdays || dto.recurrence.weekdays.length === 0)
    ) {
      throw AppException.validation('Weekly recurrence requires weekdays', [
        { field: 'recurrence.weekdays', code: 'REQUIRED', message: 'weekdays required' },
      ]);
    }
  }
}

function asArray(v: string | string[] | undefined): string[] | undefined {
  if (v === undefined) return undefined;
  if (Array.isArray(v)) return v;
  return v.split(',').map((s) => s.trim()).filter(Boolean);
}

function parseBool(
  v: string | boolean | undefined,
  defaultValue: boolean,
): boolean {
  if (v === undefined) return defaultValue;
  if (typeof v === 'boolean') return v;
  return v === 'true' || v === '1';
}

function civilTodayInTz(timeZone: string): string {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return fmt.format(new Date());
}
