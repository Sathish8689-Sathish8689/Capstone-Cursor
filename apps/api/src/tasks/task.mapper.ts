import {
  ChecklistItemEntity,
  ReminderEntity,
  ReminderStatus,
  SubtaskEntity,
  TaskEntity,
  TaskPriority,
  TaskStatus,
} from '@task-management/database';
import {
  isOverdue,
  weekdaysToCodes,
} from '@task-management/domain';

export type TaskDto = {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  categoryId: string | null;
  categoryName: string | null;
  dueDate: string | null;
  dueTime: string | null;
  archived: boolean;
  recurrence: {
    frequency: string;
    interval: number;
    weekdays: string[] | null;
    endDate: string | null;
    seriesId: string;
    occurrenceKey: string;
  } | null;
  subtasks: Array<{
    id: string;
    title: string;
    description: string | null;
    completed: boolean;
    dueDate: string | null;
    dueTime: string | null;
    sortOrder: number;
  }>;
  checklistItems: Array<{
    id: string;
    text: string;
    completed: boolean;
    sortOrder: number;
  }>;
  reminders: Array<{
    id: string;
    remindAt: string;
    offsetFromDueMinutes: number;
    status: ReminderStatus;
  }>;
  version: number;
  createdAt: string;
  updatedAt: string;
  isOverdue: boolean;
  remindersRemovedOnSave: boolean;
  remindersRemovedMessage: string | null;
};

function formatDueTime(raw: string | null): string | null {
  if (!raw) return null;
  // TIME may come as HH:mm:ss
  return raw.slice(0, 5);
}

function subtaskCivil(dueAt: Date | null): {
  dueDate: string | null;
  dueTime: string | null;
} {
  if (!dueAt) return { dueDate: null, dueTime: null };
  const iso = dueAt.toISOString();
  return { dueDate: iso.slice(0, 10), dueTime: iso.slice(11, 16) };
}

export function toTaskDto(
  task: TaskEntity,
  timeZone: string,
  options?: {
    remindersRemovedOnSave?: boolean;
    remindersRemovedMessage?: string | null;
    view?: 'summary' | 'full';
  },
): TaskDto {
  const view = options?.view ?? 'full';
  const overdue = isOverdue({
    dueDate: task.dueDate,
    dueTime: formatDueTime(task.dueTime),
    timeZone,
    status: task.status,
    archived: task.archived,
  });

  const recurrence =
    task.recurrenceFrequency && task.seriesId && task.occurrenceKey
      ? {
          frequency: task.recurrenceFrequency,
          interval: task.recurrenceInterval ?? 1,
          weekdays: weekdaysToCodes(task.recurrenceWeekdays),
          endDate: task.recurrenceEndDate,
          seriesId: task.seriesId,
          occurrenceKey: task.occurrenceKey,
        }
      : null;

  const subtasks =
    view === 'summary'
      ? []
      : (task.subtasks ?? [])
          .slice()
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((s: SubtaskEntity) => {
            const civil = subtaskCivil(s.dueAt);
            return {
              id: s.id,
              title: s.title,
              description: s.description,
              completed: s.completed,
              dueDate: civil.dueDate,
              dueTime: civil.dueTime,
              sortOrder: s.sortOrder,
            };
          });

  const checklistItems =
    view === 'summary'
      ? []
      : (task.checklistItems ?? [])
          .slice()
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((c: ChecklistItemEntity) => ({
            id: c.id,
            text: c.text,
            completed: c.completed,
            sortOrder: c.sortOrder,
          }));

  const reminders =
    view === 'summary'
      ? []
      : (task.reminders ?? []).map((r: ReminderEntity) => ({
          id: r.id,
          remindAt: r.remindAt.toISOString(),
          offsetFromDueMinutes: r.offsetFromDueMinutes,
          status: r.status,
        }));

  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    categoryId: task.categoryId,
    categoryName: task.category?.name ?? null,
    dueDate: task.dueDate,
    dueTime: formatDueTime(task.dueTime),
    archived: task.archived,
    recurrence,
    subtasks,
    checklistItems,
    reminders,
    version: task.version,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
    isOverdue: overdue,
    remindersRemovedOnSave: options?.remindersRemovedOnSave ?? false,
    remindersRemovedMessage: options?.remindersRemovedMessage ?? null,
  };
}
