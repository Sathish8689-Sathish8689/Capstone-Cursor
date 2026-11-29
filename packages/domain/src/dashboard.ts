export interface DashboardTaskInput {
  status: string;
  archived: boolean;
  dueDate: string | null;
  isOverdue: boolean;
}

export interface DashboardAggregates {
  totalActive: number;
  pending: number;
  completed: number;
  overdue: number;
  upcoming: number;
  completionPercent: number;
}

/**
 * Dashboard formulas (FR-49 / BR-23). Archived excluded.
 * upcoming = pending, not overdue, due within next 7 civil days (inclusive of today).
 */
export function computeDashboardAggregates(
  tasks: DashboardTaskInput[],
  todayCivil: string,
  next7Civil: string,
): DashboardAggregates {
  const active = tasks.filter((t) => !t.archived);
  const pending = active.filter((t) => t.status === 'pending');
  const completed = active.filter((t) => t.status === 'completed');
  const overdue = pending.filter((t) => t.isOverdue);
  const upcoming = pending.filter((t) => {
    if (t.isOverdue) return false;
    if (!t.dueDate) return false;
    return t.dueDate >= todayCivil && t.dueDate <= next7Civil;
  });

  const totalActive = active.length;
  const completionPercent =
    totalActive === 0
      ? 0
      : Math.round((completed.length / totalActive) * 100);

  return {
    totalActive,
    pending: pending.length,
    completed: completed.length,
    overdue: overdue.length,
    upcoming: upcoming.length,
    completionPercent,
  };
}

