import type {
  DueFilter,
  Priority,
  SortField,
  SortOrder,
  TaskDto,
  TaskListQuery,
  TaskStatus,
} from '../types/api';

/** Build query-string params for GET /api/tasks from a TaskListQuery. */
export function buildTaskListParams(query: TaskListQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.q?.trim()) params.set('q', query.q.trim());
  if (query.status?.length) {
    for (const s of query.status) params.append('status', s);
  }
  if (query.priority?.length) {
    for (const p of query.priority) params.append('priority', p);
  }
  if (query.categoryId?.length) {
    for (const id of query.categoryId) params.append('categoryId', id);
  }
  if (query.uncategorized) params.set('uncategorized', 'true');
  if (query.due) params.set('due', query.due);
  if (query.dueFrom) params.set('dueFrom', query.dueFrom);
  if (query.dueTo) params.set('dueTo', query.dueTo);
  params.set('sort', query.sort ?? 'due');
  params.set('order', query.order ?? 'asc');
  params.set('archived', String(query.archived ?? false));
  params.set('view', query.view ?? 'summary');
  if (query.limit != null) params.set('limit', String(query.limit));
  if (query.offset != null) params.set('offset', String(query.offset));
  return params;
}

const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

/** Client-side filter/sort helper for optimistic local lists and unit tests. */
export function filterAndSortTasks(
  tasks: TaskDto[],
  opts: {
    q?: string;
    status?: TaskStatus[];
    priority?: Priority[];
    due?: DueFilter;
    sort?: SortField;
    order?: SortOrder;
    archived?: boolean;
    today?: string;
  },
): TaskDto[] {
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  const archived = opts.archived ?? false;
  let result = tasks.filter((t) => t.archived === archived);

  const q = opts.q?.trim().toLowerCase();
  if (q) {
    result = result.filter((t) => {
      const hay = `${t.title} ${t.description ?? ''} ${t.categoryName ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }

  if (opts.status?.length) {
    const set = new Set(opts.status);
    result = result.filter((t) => set.has(t.status));
  }

  if (opts.priority?.length) {
    const set = new Set(opts.priority);
    result = result.filter((t) => set.has(t.priority));
  }

  if (opts.due) {
    result = result.filter((t) => matchDueFilter(t, opts.due!, today));
  }

  const sort = opts.sort ?? 'due';
  const order = opts.order ?? 'asc';
  const dir = order === 'asc' ? 1 : -1;

  result = [...result].sort((a, b) => {
    if (sort === 'due') {
      if (a.dueDate == null && b.dueDate == null) {
        return a.title.localeCompare(b.title);
      }
      // Null due dates last either direction (BR-15)
      if (a.dueDate == null) return 1;
      if (b.dueDate == null) return -1;
      const dueCmp = a.dueDate.localeCompare(b.dueDate) * dir;
      return dueCmp !== 0 ? dueCmp : a.title.localeCompare(b.title);
    }
    const cmp = compareTasks(a, b, sort) * dir;
    return cmp !== 0 ? cmp : a.title.localeCompare(b.title);
  });

  return result;
}

function matchDueFilter(task: TaskDto, due: DueFilter, today: string): boolean {
  if (due === 'none') return task.dueDate == null;
  if (task.dueDate == null) return false;
  if (due === 'overdue') return task.dueDate < today && task.status === 'pending';
  if (due === 'today') return task.dueDate === today;
  if (due === 'next7') {
    const end = addDays(today, 7);
    return task.dueDate >= today && task.dueDate <= end;
  }
  return true;
}

function compareTasks(a: TaskDto, b: TaskDto, sort: SortField): number {
  if (sort === 'status') return a.status.localeCompare(b.status);
  if (sort === 'priority') return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  const ca = a.categoryName ?? '';
  const cb = b.categoryName ?? '';
  return ca.localeCompare(cb);
}

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function toggleStatusInList(status: TaskStatus[]): TaskStatus[] {
  const set = new Set(status);
  if (set.has('pending') && set.has('completed')) return [];
  if (set.has('pending')) return ['pending', 'completed'];
  if (set.has('completed')) return [];
  return ['pending'];
}
