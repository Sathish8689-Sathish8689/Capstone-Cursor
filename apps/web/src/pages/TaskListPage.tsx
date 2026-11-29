import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import * as tasksApi from '../api/tasks';
import { SelectField, TextInput } from '../components/FormField';
import { useSync } from '../context/AppProviders';
import type {
  DueFilter,
  Priority,
  SortField,
  SortOrder,
  TaskDto,
  TaskStatus,
} from '../types/api';
import { ApiError } from '../types/api';

interface ListFilters {
  q: string;
  status: TaskStatus[];
  priority: Priority[];
  due: DueFilter | '';
  sort: SortField;
  order: SortOrder;
}

const defaultFilters: ListFilters = {
  q: '',
  status: [],
  priority: [],
  due: '',
  sort: 'due',
  order: 'asc',
};

export function TaskListPage({ archived = false }: { archived?: boolean }): React.ReactElement {
  const { refreshKey } = useSync();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [filters, setFilters] = useState<ListFilters>(defaultFilters);
  const [items, setItems] = useState<TaskDto[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      const res = await tasksApi.listTasks({
        q: filters.q || undefined,
        status: filters.status.length ? filters.status : undefined,
        priority: filters.priority.length ? filters.priority : undefined,
        due: filters.due || undefined,
        sort: filters.sort,
        order: filters.order,
        archived,
        view: 'summary',
      });
      setItems(res.items);
      setTotal(res.page.total);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load tasks');
    } finally {
      setBusy(false);
    }
  }, [filters, archived]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  useEffect(() => {
    const duePrefill = searchParams.get('dueDate');
    if (duePrefill && !archived) {
      // Calendar day click may land here with create intent via /tasks/new
    }
  }, [searchParams, archived]);

  const toggleComplete = async (task: TaskDto): Promise<void> => {
    setError(null);
    try {
      const updated =
        task.status === 'completed'
          ? await tasksApi.pendingTask(task.id, task.version)
          : await tasksApi.completeTask(task.id, task.version);
      setItems((prev) => prev.map((t) => (t.id === task.id ? { ...t, ...updated } : t)));
      setStatusMsg(
        updated.status === 'completed' ? `Completed “${updated.title}”` : `Reopened “${updated.title}”`,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Update failed');
    }
  };

  const archive = async (task: TaskDto): Promise<void> => {
    try {
      await tasksApi.archiveTask(task.id, task.version);
      setItems((prev) => prev.filter((t) => t.id !== task.id));
      setStatusMsg(`Archived “${task.title}”`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Archive failed');
    }
  };

  const restore = async (task: TaskDto): Promise<void> => {
    try {
      await tasksApi.restoreTask(task.id, task.version);
      setItems((prev) => prev.filter((t) => t.id !== task.id));
      setStatusMsg(`Restored “${task.title}”`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Restore failed');
    }
  };

  const onFilterSubmit = (e: FormEvent): void => {
    e.preventDefault();
    void load();
  };

  const toggleMulti = <T extends string>(arr: T[], value: T): T[] =>
    arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value];

  return (
    <div className="page">
      <div className="page-header">
        <h1>{archived ? 'Archive' : 'Tasks'}</h1>
        {!archived ? (
          <Link className="btn btn--primary" to="/tasks/new">
            New task
          </Link>
        ) : null}
      </div>

      {statusMsg ? (
        <p className="form-success" role="status">
          {statusMsg}
        </p>
      ) : null}
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}

      <form className="filters panel" onSubmit={onFilterSubmit} aria-label="Task filters">
        <TextInput
          label="Search"
          name="q"
          value={filters.q}
          onChange={(ev) => setFilters({ ...filters, q: ev.target.value })}
          hint="Title, description, or category"
        />
        <fieldset className="fieldset">
          <legend>Status</legend>
          {(['pending', 'completed'] as TaskStatus[]).map((s) => (
            <label key={s} className="check-row">
              <input
                type="checkbox"
                checked={filters.status.includes(s)}
                onChange={() =>
                  setFilters({ ...filters, status: toggleMulti(filters.status, s) })
                }
              />
              {s}
            </label>
          ))}
        </fieldset>
        <fieldset className="fieldset">
          <legend>Priority</legend>
          {(['high', 'medium', 'low'] as Priority[]).map((p) => (
            <label key={p} className="check-row">
              <input
                type="checkbox"
                checked={filters.priority.includes(p)}
                onChange={() =>
                  setFilters({ ...filters, priority: toggleMulti(filters.priority, p) })
                }
              />
              {p}
            </label>
          ))}
        </fieldset>
        <SelectField
          label="Due"
          name="due"
          value={filters.due}
          onChange={(ev) =>
            setFilters({ ...filters, due: ev.target.value as DueFilter | '' })
          }
        >
          <option value="">Any</option>
          <option value="overdue">Overdue</option>
          <option value="today">Today</option>
          <option value="next7">Next 7 days</option>
          <option value="none">No due date</option>
        </SelectField>
        <SelectField
          label="Sort by"
          name="sort"
          value={filters.sort}
          onChange={(ev) =>
            setFilters({ ...filters, sort: ev.target.value as SortField })
          }
        >
          <option value="due">Due</option>
          <option value="status">Status</option>
          <option value="priority">Priority</option>
          <option value="category">Category</option>
        </SelectField>
        <SelectField
          label="Order"
          name="order"
          value={filters.order}
          onChange={(ev) =>
            setFilters({ ...filters, order: ev.target.value as SortOrder })
          }
        >
          <option value="asc">Ascending</option>
          <option value="desc">Descending</option>
        </SelectField>
        <button type="submit" className="btn btn--secondary" disabled={busy}>
          Apply
        </button>
      </form>

      <p className="meta" role="status">
        {busy ? 'Loading…' : `${total} task${total === 1 ? '' : 's'}`}
      </p>

      <ul className="task-list" aria-label={archived ? 'Archived tasks' : 'Active tasks'}>
        {items.map((task) => (
          <li key={task.id} className="task-list__item">
            {!archived ? (
              <input
                type="checkbox"
                checked={task.status === 'completed'}
                aria-label={`Mark “${task.title}” ${task.status === 'completed' ? 'pending' : 'completed'}`}
                onChange={() => void toggleComplete(task)}
              />
            ) : null}
            <div className="task-list__body">
              <Link to={`/tasks/${task.id}`} className="task-list__title">
                {task.title}
              </Link>
              <p className="task-list__meta">
                <span className={`badge badge--${task.priority}`}>{task.priority}</span>
                {task.dueDate ? <span>Due {task.dueDate}</span> : <span>No due date</span>}
                {task.categoryName ? <span>{task.categoryName}</span> : null}
                {task.isOverdue ? <span className="overdue">Overdue</span> : null}
              </p>
            </div>
            <div className="task-list__actions">
              {!archived && task.status === 'completed' ? (
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => void archive(task)}
                >
                  Archive
                </button>
              ) : null}
              {archived ? (
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => void restore(task)}
                >
                  Restore
                </button>
              ) : null}
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => navigate(`/tasks/${task.id}`)}
              >
                Open
              </button>
            </div>
          </li>
        ))}
      </ul>
      {!busy && items.length === 0 ? (
        <p className="empty">No tasks match these filters.</p>
      ) : null}
    </div>
  );
}

export function ArchivePage(): React.ReactElement {
  return <TaskListPage archived />;
}
