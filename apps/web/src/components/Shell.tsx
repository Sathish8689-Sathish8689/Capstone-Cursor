import { Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom';
import * as authApi from '../api/auth';
import { useAuth, useSync } from '../context/AppProviders';
import { ConflictDialog } from './ConflictDialog';
import { NetworkBanner } from './NetworkBanner';

const navClass = ({ isActive }: { isActive: boolean }): string =>
  isActive ? 'nav__link nav__link--active' : 'nav__link';

export function Shell(): React.ReactElement {
  const { user, clearSession } = useAuth();
  const { sseConnected } = useSync();
  const navigate = useNavigate();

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
