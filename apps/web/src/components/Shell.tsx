import { useEffect } from 'react';
import { Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom';
import * as authApi from '../api/auth';
import * as notificationsApi from '../api/notifications';
import { useAuth, useSync } from '../context/AppProviders';
import { countUnreadNotifications } from '../lib/notifications';
import { ConflictDialog } from './ConflictDialog';
import { NetworkBanner } from './NetworkBanner';

const navClass = ({ isActive }: { isActive: boolean }): string =>
  isActive ? 'nav__link nav__link--active' : 'nav__link';

export function Shell(): React.ReactElement {
  const { user, clearSession } = useAuth();
  const {
    sseConnected,
    refreshKey,
    unreadNotificationCount,
    setUnreadNotificationCount,
    notificationFlash,
    clearNotificationFlash,
  } = useSync();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) {
      setUnreadNotificationCount(0);
      return;
    }
    let cancelled = false;
    void notificationsApi
      .listNotifications()
      .then((res) => {
        if (cancelled) return;
        setUnreadNotificationCount(countUnreadNotifications(res.items));
      })
      .catch(() => {
        /* keep the last known badge count on transient fetch errors */
      });
    return () => {
      cancelled = true;
    };
  }, [user, refreshKey, setUnreadNotificationCount]);

  const onLogout = async (): Promise<void> => {
    try {
      await authApi.logout();
    } catch {
      /* still clear local session */
    }
    clearSession();
    navigate('/sign-in', { replace: true });
  };

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <NetworkBanner />
      {user && notificationFlash ? (
        <div className="banner banner--info" role="status" aria-live="polite">
          <span>{notificationFlash}</span>{' '}
          <NavLink to="/notifications" onClick={clearNotificationFlash}>
            View notifications
          </NavLink>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={clearNotificationFlash}
            aria-label="Dismiss notification banner"
          >
            Dismiss
          </button>
        </div>
      ) : null}
      <header className="app-header" role="banner">
        <div className="app-header__brand">
          <span className="brand">Task Management</span>
          {user ? (
            <span className="app-header__user" title={user.email}>
              {user.displayName}
            </span>
          ) : null}
        </div>
        {user ? (
          <nav className="nav" aria-label="Primary">
            <NavLink to="/tasks" className={navClass} end>
              Tasks
            </NavLink>
            <NavLink to="/calendar" className={navClass}>
              Calendar
            </NavLink>
            <NavLink to="/dashboard" className={navClass}>
              Dashboard
            </NavLink>
            <NavLink to="/notifications" className={navClass}>
              Notifications
              {unreadNotificationCount > 0 ? (
                <span
                  className="nav__badge"
                  aria-label={`${unreadNotificationCount} unread`}
                >
                  {unreadNotificationCount}
                </span>
              ) : null}
            </NavLink>
            <NavLink to="/archive" className={navClass}>
              Archive
            </NavLink>
            <NavLink to="/profile" className={navClass}>
              Profile
            </NavLink>
            <NavLink to="/preferences" className={navClass}>
              Preferences
            </NavLink>
            <button type="button" className="btn btn--ghost" onClick={() => void onLogout()}>
              Sign out
            </button>
          </nav>
        ) : null}
        {user ? (
          <p className="sse-status" role="status" aria-live="polite">
            <span
              className={sseConnected ? 'dot dot--ok' : 'dot dot--warn'}
              aria-hidden="true"
            />
            {sseConnected ? 'Live sync on' : 'Reconnecting…'}
          </p>
        ) : null}
      </header>
      <main id="main-content" className="app-main" tabIndex={-1}>
        <Outlet />
      </main>
      <ConflictDialog />
    </div>
  );
}

export function ProtectedRoute({ children }: { children: React.ReactNode }): React.ReactElement {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <p className="status-line" role="status">
        Loading session…
      </p>
    );
  }

  if (!user) {
    return <Navigate to="/sign-in" replace />;
  }

  return <>{children}</>;
}
