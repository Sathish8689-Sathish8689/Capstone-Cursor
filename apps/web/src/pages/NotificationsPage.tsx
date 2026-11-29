import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as notificationsApi from '../api/notifications';
import { useSync } from '../context/AppProviders';
import {
  applyNotificationReadState,
  countUnreadNotifications,
} from '../lib/notifications';
import type { NotificationDto } from '../types/api';
import { ApiError } from '../types/api';

function formatWhen(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function NotificationsPage(): React.ReactElement {
  const { refreshKey, setUnreadNotificationCount } = useSync();
  const [items, setItems] = useState<NotificationDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      const res = await notificationsApi.listNotifications();
      setItems(res.items);
      setUnreadNotificationCount(countUnreadNotifications(res.items));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load notifications');
    } finally {
      setBusy(false);
    }
  }, [setUnreadNotificationCount]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const onMarkRead = async (item: NotificationDto): Promise<void> => {
    try {
      const updated = await notificationsApi.markNotificationRead(item.id, true);
      const next = applyNotificationReadState(items, updated);
      setItems(next.items);
      setUnreadNotificationCount(next.unreadCount);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to mark notification read');
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1>Notifications</h1>
        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => void load()}
          disabled={busy}
        >
          Refresh
        </button>
      </div>

      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}

      {items.length === 0 ? (
        <p role="status">{busy ? 'Loading…' : 'No notifications yet.'}</p>
      ) : (
        <ul className="notice-list" aria-label="Notifications">
          {items.map((item) => (
            <li
              key={item.id}
              className={
                item.readAt
                  ? 'notice-list__item'
                  : 'notice-list__item notice-list__item--unread'
              }
            >
              <div className="notice-list__body">
                <p className="notice-list__title">{item.title}</p>
                <p className="notice-list__meta">{formatWhen(item.createdAt)}</p>
              </div>
              <div className="btn-row">
                {item.taskId ? (
                  <Link className="btn btn--secondary" to={`/tasks/${item.taskId}`}>
                    Open task
                  </Link>
                ) : null}
                {!item.readAt ? (
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => void onMarkRead(item)}
                  >
                    Mark read
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
