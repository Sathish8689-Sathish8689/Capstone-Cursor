export type DueFilter = 'overdue' | 'today' | 'next7' | 'none' | 'custom';
export type SortField = 'due' | 'status' | 'priority' | 'category';
export type SortOrder = 'asc' | 'desc';

export interface TaskFilterCriteria {
  q?: string | null;
  status?: string[];
  priority?: string[];
  categoryIds?: Array<string | null>;
  uncategorized?: boolean;
  due?: DueFilter | null;
  dueFrom?: string | null;
  dueTo?: string | null;
  archived?: boolean;
}

export interface FilterableTask {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  categoryId: string | null;
  categoryName: string | null;
  dueDate: string | null;
  archived: boolean;
  isOverdue?: boolean;
}

/**
 * Filter types combine with AND; values within a type use OR (DR-10).
 */
export function matchesTaskFilters(
  task: FilterableTask,
  criteria: TaskFilterCriteria,
  todayCivil: string,
): boolean {
  const archived = criteria.archived ?? false;
  if (task.archived !== archived) return false;

  if (criteria.q && criteria.q.trim()) {
    const needle = criteria.q.trim().toLowerCase();
    const hay = [
      task.title,
      task.description ?? '',
      task.categoryName ?? '',
    ]
      .join(' ')
      .toLowerCase();
    if (!hay.includes(needle)) return false;
  }

  if (criteria.status && criteria.status.length > 0) {
    if (!criteria.status.includes(task.status)) return false;
  }

  if (criteria.priority && criteria.priority.length > 0) {
    if (!criteria.priority.includes(task.priority)) return false;
  }

  if (criteria.uncategorized) {
    if (task.categoryId !== null) return false;
  } else if (criteria.categoryIds && criteria.categoryIds.length > 0) {
    const ids = criteria.categoryIds;
    const hit = ids.some((id) =>
      id === null || id === ''
        ? task.categoryId === null
        : task.categoryId === id,
    );
    if (!hit) return false;
  }

  if (criteria.due) {
    if (!matchesDueFilter(task, criteria.due, todayCivil, criteria.dueFrom, criteria.dueTo)) {
      return false;
    }
  }

  return true;
}

function matchesDueFilter(
  task: FilterableTask,
  due: DueFilter,
  todayCivil: string,
  dueFrom?: string | null,
  dueTo?: string | null,
): boolean {
  switch (due) {
    case 'none':
      return task.dueDate === null;
    case 'overdue':
      return task.isOverdue === true;
    case 'today':
      return task.dueDate === todayCivil;
    case 'next7': {
      if (!task.dueDate) return false;
      const end = addDays(todayCivil, 7);
      return task.dueDate >= todayCivil && task.dueDate <= end;
    }
    case 'custom': {
      if (!task.dueDate) return false;
      if (dueFrom && task.dueDate < dueFrom) return false;
      if (dueTo && task.dueDate > dueTo) return false;
      return true;
    }
    default:
      return true;
  }
}

function addDays(civil: string, days: number): string {
  const [y, m, d] = civil.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

const PRIORITY_RANK: Record<string, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

const STATUS_RANK: Record<string, number> = {
  pending: 0,
  completed: 1,
};

export function compareTasks(
  a: FilterableTask,
  b: FilterableTask,
  sort: SortField = 'due',
  order: SortOrder = 'asc',
): number {
  const dir = order === 'desc' ? -1 : 1;
  if (sort === 'due') {
    // Null due dates last in either direction (DR-10).
    if (a.dueDate === null && b.dueDate === null) return 0;
    if (a.dueDate === null) return 1;
    if (b.dueDate === null) return 1;
    const cmp = a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0;
    return cmp * dir;
  }
  let cmp = 0;
  switch (sort) {
    case 'status':
      cmp =
        (STATUS_RANK[a.status] ?? 99) - (STATUS_RANK[b.status] ?? 99);
      break;
    case 'priority':
      cmp =
        (PRIORITY_RANK[a.priority] ?? 99) -
        (PRIORITY_RANK[b.priority] ?? 99);
      break;
    case 'category':
      cmp = (a.categoryName ?? '').localeCompare(b.categoryName ?? '');
      break;
    default:
      cmp = 0;
  }
  return cmp * dir;
}

export function filterAndSortTasks(
  tasks: FilterableTask[],
  criteria: TaskFilterCriteria,
  todayCivil: string,
  sort: SortField = 'due',
  order: SortOrder = 'asc',
): FilterableTask[] {
  return tasks
    .filter((t) => matchesTaskFilters(t, criteria, todayCivil))
    .sort((a, b) => compareTasks(a, b, sort, order));
}
