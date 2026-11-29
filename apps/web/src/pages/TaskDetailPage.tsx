import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import * as tasksApi from '../api/tasks';
import { SelectField, TextInput } from '../components/FormField';
import { useConflict, useSync } from '../context/AppProviders';
import type {
  ChecklistItemDto,
  DeleteScope,
  EditScope,
  Priority,
  RecurrenceFrequency,
  ReminderWrite,
  SubtaskDto,
  TaskDto,
  TaskStatus,
  TaskWritePayload,
  Weekday,
} from '../types/api';
import { ApiError } from '../types/api';

const emptySubtask = (order: number): SubtaskDto => ({
  id: null,
  title: '',
  description: null,
  completed: false,
  dueDate: null,
  dueTime: null,
  sortOrder: order,
});

const emptyChecklist = (order: number): ChecklistItemDto => ({
  id: null,
  text: '',
  completed: false,
  sortOrder: order,
});

interface FormState {
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  dueDate: string;
  dueTime: string;
  categoryId: string;
  subtasks: SubtaskDto[];
  checklistItems: ChecklistItemDto[];
  reminders: ReminderWrite[];
  recurring: boolean;
  frequency: RecurrenceFrequency;
  interval: number;
  weekdays: Weekday[];
  endDate: string;
  version: number;
  editScope: EditScope;
}

function taskToForm(task: TaskDto): FormState {
  return {
    title: task.title,
    description: task.description ?? '',
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate ?? '',
    dueTime: task.dueTime ?? '',
    categoryId: task.categoryId ?? '',
    subtasks: task.subtasks?.length ? task.subtasks : [],
    checklistItems: task.checklistItems?.length ? task.checklistItems : [],
    reminders: (task.reminders ?? []).map((r) => ({ id: r.id, remindAt: r.remindAt })),
    recurring: !!task.recurrence,
    frequency: task.recurrence?.frequency ?? 'weekly',
    interval: task.recurrence?.interval ?? 1,
    weekdays: task.recurrence?.weekdays ?? [],
    endDate: task.recurrence?.endDate ?? '',
    version: task.version,
    editScope: 'this',
  };
}

function formToPayload(form: FormState, includeVersion: boolean): TaskWritePayload {
  const payload: TaskWritePayload = {
    title: form.title.trim(),
    description: form.description.trim() || null,
    status: form.status,
    priority: form.priority,
    categoryId: form.categoryId || null,
    dueDate: form.dueDate || null,
    dueTime: form.dueTime || null,
    subtasks: form.subtasks.map((s, i) => ({ ...s, sortOrder: i })),
    checklistItems: form.checklistItems.map((c, i) => ({ ...c, sortOrder: i })),
    reminders: form.reminders,
    recurrence: form.recurring
      ? {
          frequency: form.frequency,
          interval: form.interval,
          weekdays: form.frequency === 'weekly' ? form.weekdays : null,
          endDate: form.endDate || null,
        }
      : null,
  };
  if (includeVersion) {
    payload.version = form.version;
    if (form.recurring) payload.editScope = form.editScope;
  }
  return payload;
}

export function TaskDetailPage(): React.ReactElement {
  const { id } = useParams<{ id: string }>();
  const isNew = id === 'new' || !id;
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshKey } = useSync();
  const { present: presentConflict } = useConflict();

  const [form, setForm] = useState<FormState>(() => ({
    title: '',
    description: '',
    status: 'pending',
    priority: 'medium',
    dueDate: searchParams.get('dueDate') ?? '',
    dueTime: '',
    categoryId: '',
    subtasks: [],
    checklistItems: [],
    reminders: [],
    recurring: false,
    frequency: 'weekly',
    interval: 1,
    weekdays: [],
    endDate: '',
    version: 0,
    editScope: 'this',
  }));
  const [loaded, setLoaded] = useState(isNew);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [completeWarn, setCompleteWarn] = useState(false);

  const load = useCallback(async (): Promise<void> => {
    if (isNew || !id) return;
    setError(null);
    try {
      const task = await tasksApi.getTask(id);
      setForm(taskToForm(task));
      setLoaded(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load task');
    }
  }, [id, isNew]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const incompleteChildren =
    form.subtasks.some((s) => !s.completed) ||
    form.checklistItems.some((c) => !c.completed);

  const save = async (e?: FormEvent): Promise<void> => {
    e?.preventDefault();
    if (!form.title.trim()) {
      setError('Title is required');
      return;
    }
    setBusy(true);
    setError(null);
    setStatusMsg(null);
    try {
      if (isNew) {
        const created = await tasksApi.createTask(formToPayload(form, false));
        setStatusMsg('Task created.');
        navigate(`/tasks/${created.id}`, { replace: true });
      } else if (id) {
        const updated = await tasksApi.updateTask(id, formToPayload(form, true), {
          suppressConflictUi: true,
        });
        setForm(taskToForm(updated));
        setStatusMsg(
          updated.remindersRemovedOnSave
            ? updated.remindersRemovedMessage || 'Reminders adjusted on save.'
            : 'Task saved.',
        );
      }
    } catch (err) {
      if (err instanceof ApiError && err.isConflict) {
        presentConflict(err);
        if (err.latest && typeof err.latest === 'object' && 'id' in (err.latest as object)) {
          setForm(taskToForm(err.latest as TaskDto));
        }
        setError('Version conflict — review latest and retry.');
      } else {
        setError(err instanceof ApiError ? err.message : 'Save failed');
      }
    } finally {
      setBusy(false);
    }
  };

  const tryComplete = async (): Promise<void> => {
    if (!id || isNew) return;
    if (incompleteChildren && form.status === 'pending') {
      setCompleteWarn(true);
      return;
    }
    await doComplete();
  };

  const doComplete = async (): Promise<void> => {
    if (!id || isNew) return;
    setCompleteWarn(false);
    setBusy(true);
    setError(null);
    try {
      const updated = await tasksApi.completeTask(id, form.version);
      setForm(taskToForm(updated));
      setStatusMsg('Marked completed.');
    } catch (err) {
      if (err instanceof ApiError && err.isConflict) presentConflict(err);
      setError(err instanceof ApiError ? err.message : 'Complete failed');
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async (scope?: DeleteScope): Promise<void> => {
    if (!id || isNew) return;
    if (form.recurring && !scope) {
      setError('Choose Delete this occurrence or Delete this and future.');
      return;
    }
    const confirmed = window.confirm(
      scope === 'this_and_future'
        ? 'Delete this occurrence and all future occurrences in the series?'
        : scope === 'this'
          ? 'Delete only this occurrence?'
          : 'Delete this task?',
    );
    if (!confirmed) return;
    setBusy(true);
    setError(null);
    try {
      await tasksApi.deleteTask(id, {
        version: form.version,
        deleteScope: form.recurring ? scope : undefined,
      });
      navigate('/tasks', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.isConflict) presentConflict(err);
      setError(err instanceof ApiError ? err.message : 'Delete failed');
    } finally {
      setBusy(false);
    }
  };

  if (!loaded && !isNew) {
    return <p role="status">Loading task…</p>;
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>{isNew ? 'New task' : 'Task detail'}</h1>
        <Link to="/tasks" className="btn btn--ghost">
          Back to list
        </Link>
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

      {completeWarn ? (
        <div className="banner banner--warn" role="alertdialog" aria-labelledby="fr34-title">
          <p id="fr34-title">
            This task still has incomplete subtasks or checklist items. Complete parent anyway?
          </p>
          <div className="btn-row">
            <button type="button" className="btn btn--secondary" onClick={() => setCompleteWarn(false)}>
              Cancel
            </button>
            <button type="button" className="btn btn--primary" onClick={() => void doComplete()}>
              Complete parent
            </button>
          </div>
        </div>
      ) : null}

      <form className="panel" onSubmit={(e) => void save(e)}>
        <TextInput
          label="Title"
          name="title"
          required
          value={form.title}
          onChange={(ev) => setForm({ ...form, title: ev.target.value })}
        />
        <label className="form-field">
          Description
          <textarea
            name="description"
            rows={3}
            value={form.description}
            onChange={(ev) => setForm({ ...form, description: ev.target.value })}
          />
        </label>
        <div className="form-row">
          <SelectField
            label="Status"
            name="status"
            value={form.status}
            onChange={(ev) => setForm({ ...form, status: ev.target.value as TaskStatus })}
          >
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
          </SelectField>
          <SelectField
            label="Priority"
            name="priority"
            value={form.priority}
            onChange={(ev) => setForm({ ...form, priority: ev.target.value as Priority })}
          >
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </SelectField>
        </div>
        <div className="form-row">
          <TextInput
            label="Due date"
            type="date"
            name="dueDate"
            value={form.dueDate}
            onChange={(ev) => setForm({ ...form, dueDate: ev.target.value })}
          />
          <TextInput
            label="Due time"
            type="time"
            name="dueTime"
            value={form.dueTime}
            onChange={(ev) => setForm({ ...form, dueTime: ev.target.value })}
          />
        </div>

        <fieldset className="fieldset">
          <legend>Subtasks</legend>
          {form.subtasks.map((s, i) => (
            <div key={i} className="nested-row">
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={s.completed}
                  onChange={(ev) => {
                    const subtasks = [...form.subtasks];
                    subtasks[i] = { ...s, completed: ev.target.checked };
                    setForm({ ...form, subtasks });
                  }}
                  aria-label={`Subtask ${i + 1} completed`}
                />
              </label>
              <input
                type="text"
                value={s.title}
                placeholder="Subtask title"
                aria-label={`Subtask ${i + 1} title`}
                onChange={(ev) => {
                  const subtasks = [...form.subtasks];
                  subtasks[i] = { ...s, title: ev.target.value };
                  setForm({ ...form, subtasks });
                }}
              />
              <button
                type="button"
                className="btn btn--ghost"
                aria-label={`Remove subtask ${i + 1}`}
                onClick={() =>
                  setForm({
                    ...form,
                    subtasks: form.subtasks.filter((_, j) => j !== i),
                  })
                }
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() =>
              setForm({
                ...form,
                subtasks: [...form.subtasks, emptySubtask(form.subtasks.length)],
              })
            }
          >
            Add subtask
          </button>
        </fieldset>

        <fieldset className="fieldset">
          <legend>Checklist</legend>
          {form.checklistItems.map((c, i) => (
            <div key={i} className="nested-row">
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={c.completed}
                  onChange={(ev) => {
                    const checklistItems = [...form.checklistItems];
                    checklistItems[i] = { ...c, completed: ev.target.checked };
                    setForm({ ...form, checklistItems });
                  }}
                  aria-label={`Checklist item ${i + 1} completed`}
                />
              </label>
              <input
                type="text"
                value={c.text}
                placeholder="Checklist item"
                aria-label={`Checklist item ${i + 1}`}
                onChange={(ev) => {
                  const checklistItems = [...form.checklistItems];
                  checklistItems[i] = { ...c, text: ev.target.value };
                  setForm({ ...form, checklistItems });
                }}
              />
              <button
                type="button"
                className="btn btn--ghost"
                aria-label={`Remove checklist item ${i + 1}`}
                onClick={() =>
                  setForm({
                    ...form,
                    checklistItems: form.checklistItems.filter((_, j) => j !== i),
                  })
                }
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() =>
              setForm({
                ...form,
                checklistItems: [
                  ...form.checklistItems,
                  emptyChecklist(form.checklistItems.length),
                ],
              })
            }
          >
            Add checklist item
          </button>
        </fieldset>

        <fieldset className="fieldset">
          <legend>Reminders (max 5)</legend>
          {form.reminders.map((r, i) => (
            <div key={i} className="nested-row">
              <input
                type="datetime-local"
                value={toLocalInput(r.remindAt)}
                aria-label={`Reminder ${i + 1}`}
                onChange={(ev) => {
                  const reminders = [...form.reminders];
                  reminders[i] = {
                    ...r,
                    remindAt: fromLocalInput(ev.target.value),
                  };
                  setForm({ ...form, reminders });
                }}
              />
              <button
                type="button"
                className="btn btn--ghost"
                aria-label={`Remove reminder ${i + 1}`}
                onClick={() =>
                  setForm({
                    ...form,
                    reminders: form.reminders.filter((_, j) => j !== i),
                  })
                }
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn btn--secondary"
            disabled={form.reminders.length >= 5}
            onClick={() =>
              setForm({
                ...form,
                reminders: [
                  ...form.reminders,
                  { id: null, remindAt: new Date().toISOString() },
                ],
              })
            }
          >
            Add reminder
          </button>
        </fieldset>

        <fieldset className="fieldset">
          <legend>Recurrence</legend>
          <label className="check-row">
            <input
              type="checkbox"
              checked={form.recurring}
              onChange={(ev) => setForm({ ...form, recurring: ev.target.checked })}
            />
            Recurring task
          </label>
          {form.recurring ? (
            <>
              <SelectField
                label="Frequency"
                name="frequency"
                value={form.frequency}
                onChange={(ev) =>
                  setForm({
                    ...form,
                    frequency: ev.target.value as RecurrenceFrequency,
                  })
                }
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </SelectField>
              <TextInput
                label="Interval"
                type="number"
                name="interval"
                min={1}
                value={String(form.interval)}
                onChange={(ev) =>
                  setForm({ ...form, interval: Number(ev.target.value) || 1 })
                }
              />
              {form.frequency === 'weekly' ? (
                <div className="chip-row" role="group" aria-label="Weekdays">
                  {(
                    ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as Weekday[]
                  ).map((d) => (
                    <label key={d} className="check-row">
                      <input
                        type="checkbox"
                        checked={form.weekdays.includes(d)}
                        onChange={() => {
                          const weekdays = form.weekdays.includes(d)
                            ? form.weekdays.filter((w) => w !== d)
                            : [...form.weekdays, d];
                          setForm({ ...form, weekdays });
                        }}
                      />
                      {d}
                    </label>
                  ))}
                </div>
              ) : null}
              <TextInput
                label="End date"
                type="date"
                name="endDate"
                value={form.endDate}
                onChange={(ev) => setForm({ ...form, endDate: ev.target.value })}
              />
              {!isNew ? (
                <SelectField
                  label="Edit scope"
                  name="editScope"
                  value={form.editScope}
                  onChange={(ev) =>
                    setForm({ ...form, editScope: ev.target.value as EditScope })
                  }
                >
                  <option value="this">This occurrence</option>
                  <option value="this_and_future">This and future</option>
                </SelectField>
              ) : null}
            </>
          ) : null}
        </fieldset>

        <div className="btn-row">
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </button>
          {!isNew ? (
            <>
              <button
                type="button"
                className="btn btn--secondary"
                disabled={busy || form.status === 'completed'}
                onClick={() => void tryComplete()}
              >
                Mark complete
              </button>
              {form.recurring ? (
                <>
                  <button
                    type="button"
                    className="btn btn--danger"
                    disabled={busy}
                    onClick={() => void onDelete('this')}
                  >
                    Delete this occurrence
                  </button>
                  <button
                    type="button"
                    className="btn btn--danger"
                    disabled={busy}
                    onClick={() => void onDelete('this_and_future')}
                  >
                    Delete this and future
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn--danger"
                  disabled={busy}
                  onClick={() => void onDelete()}
                >
                  Delete
                </button>
              )}
            </>
          ) : null}
        </div>
      </form>
    </div>
  );
}

function toLocalInput(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return '';
  }
}

function fromLocalInput(local: string): string {
  if (!local) return new Date().toISOString();
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}
