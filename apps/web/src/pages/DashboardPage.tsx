import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as tasksApi from '../api/tasks';
import { useSync } from '../context/AppProviders';
import type { DashboardDto } from '../types/api';
import { ApiError } from '../types/api';

export function DashboardPage(): React.ReactElement {
  const { refreshKey } = useSync();
  const [data, setData] = useState<DashboardDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      setData(await tasksApi.getDashboard());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load dashboard');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  return (
    <div className="page">
      <div className="page-header">
        <h1>Dashboard</h1>
        <button type="button" className="btn btn--secondary" onClick={() => void load()} disabled={busy}>
          Refresh
        </button>
      </div>

      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}

      {data ? (
        <div className="dash-grid" role="list" aria-label="Task counts">
          <Stat label="Active" value={data.totalActive} to="/tasks" />
          <Stat label="Pending" value={data.pending} to="/tasks?due=" />
          <Stat label="Completed" value={data.completed} to="/tasks" />
          <Stat label="Overdue" value={data.overdue} to="/tasks" tone="warn" />
          <Stat label="Upcoming (7d)" value={data.upcoming} to="/calendar" />
          <Stat
            label="Completion"
            value={`${data.completionPercent}%`}
            to="/dashboard"
          />
        </div>
      ) : (
        <p role="status">{busy ? 'Loading…' : 'No data'}</p>
      )}

      <section className="panel" aria-labelledby="dash-actions">
        <h2 id="dash-actions">Quick actions</h2>
        <div className="btn-row">
          <Link className="btn btn--primary" to="/tasks/new">
            New task
          </Link>
          <Link className="btn btn--secondary" to="/tasks">
            Task list
          </Link>
          <Link className="btn btn--secondary" to="/calendar">
            Calendar
          </Link>
          <Link className="btn btn--secondary" to="/archive">
            Archive
          </Link>
        </div>
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  to,
  tone,
}: {
  label: string;
  value: number | string;
  to: string;
  tone?: 'warn';
}): React.ReactElement {
  return (
    <Link
      to={to}
      className={tone === 'warn' ? 'dash-stat dash-stat--warn' : 'dash-stat'}
      role="listitem"
    >
      <span className="dash-stat__value">{value}</span>
      <span className="dash-stat__label">{label}</span>
    </Link>
  );
}
