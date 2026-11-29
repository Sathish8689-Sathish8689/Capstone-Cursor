import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as tasksApi from '../api/tasks';
import { useSync } from '../context/AppProviders';
import {
  WEEKDAY_LABELS,
  buildMonthGrid,
  buildWeekDays,
  toIsoDate,
} from '../lib/calendar';
import type { TaskDto } from '../types/api';
import { ApiError } from '../types/api';

type ViewMode = 'month' | 'week';

export function CalendarPage(): React.ReactElement {
  const { refreshKey } = useSync();
  const navigate = useNavigate();
  const [mode, setMode] = useState<ViewMode>('month');
  const [cursor, setCursor] = useState(() => new Date());
  const [tasks, setTasks] = useState<TaskDto[]>([]);
  const [error, setError] = useState<string | null>(null);

  const todayIso = toIsoDate(new Date());
  const year = cursor.getUTCFullYear();
  const month = cursor.getUTCMonth();
  const focusIso = toIsoDate(
    new Date(Date.UTC(year, month, cursor.getUTCDate() || 1, 12)),
  );

  const days = useMemo(
    () =>
      mode === 'month'
        ? buildMonthGrid(year, month, todayIso)
        : buildWeekDays(focusIso, todayIso),
    [mode, year, month, focusIso, todayIso],
  );

  const load = useCallback(async (): Promise<void> => {
    setError(null);
    try {
      const res = await tasksApi.listTasks({
        archived: false,
        view: 'summary',
        limit: 500,
        sort: 'due',
        order: 'asc',
      });
      setTasks(res.items.filter((t) => t.dueDate != null));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load calendar');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const byDate = useMemo(() => {
    const map = new Map<string, TaskDto[]>();
    for (const t of tasks) {
      if (!t.dueDate) continue;
      const list = map.get(t.dueDate) ?? [];
      list.push(t);
      map.set(t.dueDate, list);
    }
    return map;
  }, [tasks]);

  const shift = (delta: number): void => {
    const next = new Date(cursor);
    if (mode === 'month') {
      next.setUTCMonth(next.getUTCMonth() + delta);
    } else {
      next.setUTCDate(next.getUTCDate() + delta * 7);
    }
    setCursor(next);
  };

  const onDayClick = (date: string): void => {
    navigate(`/tasks/new?dueDate=${encodeURIComponent(date)}`);
  };

  const title =
    mode === 'month'
      ? cursor.toLocaleString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' })
      : `Week of ${days[0]?.date ?? ''}`;

  return (
    <div className="page">
      <div className="page-header">
        <h1>Calendar</h1>
        <div className="btn-row" role="group" aria-label="Calendar view">
          <button
            type="button"
            className={mode === 'month' ? 'btn btn--primary' : 'btn btn--secondary'}
            aria-pressed={mode === 'month'}
            onClick={() => setMode('month')}
          >
            Month
          </button>
          <button
            type="button"
            className={mode === 'week' ? 'btn btn--primary' : 'btn btn--secondary'}
            aria-pressed={mode === 'week'}
            onClick={() => setMode('week')}
          >
            Week
          </button>
        </div>
      </div>

      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="cal-toolbar">
        <button type="button" className="btn btn--ghost" onClick={() => shift(-1)} aria-label="Previous">
          ‹
        </button>
        <h2 className="cal-title">{title}</h2>
        <button type="button" className="btn btn--ghost" onClick={() => shift(1)} aria-label="Next">
          ›
        </button>
        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => setCursor(new Date())}
        >
          Today
        </button>
      </div>

      <p className="form-hint">Week starts Monday. Click a day to create a task with that due date.</p>

      <div className="cal-grid" role="grid" aria-label={`${mode} calendar`}>
        {WEEKDAY_LABELS.map((label) => (
          <div key={label} className="cal-dow" role="columnheader">
            {label}
          </div>
        ))}
        {days.map((day) => {
          const dayTasks = byDate.get(day.date) ?? [];
          return (
            <button
              key={day.date}
              type="button"
              role="gridcell"
              className={[
                'cal-day',
                day.inMonth ? '' : 'cal-day--muted',
                day.isToday ? 'cal-day--today' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => onDayClick(day.date)}
              aria-label={`${day.date}${dayTasks.length ? `, ${dayTasks.length} tasks` : ''}. Create task.`}
            >
              <span className="cal-day__num">{Number(day.date.slice(8, 10))}</span>
              <ul className="cal-day__tasks">
                {dayTasks.slice(0, 3).map((t) => (
                  <li key={t.id}>
                    <Link
                      to={`/tasks/${t.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="cal-day__link"
                    >
                      {t.title}
                    </Link>
                  </li>
                ))}
                {dayTasks.length > 3 ? (
                  <li className="cal-day__more">+{dayTasks.length - 3} more</li>
                ) : null}
              </ul>
            </button>
          );
        })}
      </div>
    </div>
  );
}
