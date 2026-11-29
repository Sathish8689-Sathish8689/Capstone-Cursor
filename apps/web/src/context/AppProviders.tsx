import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import * as authApi from '../api/auth';
import {
  setConflictHandler,
  setCsrfToken,
  setLastEventId,
  setSessionExpiredHandler,
} from '../api/client';
import {
  applyDocumentTheme,
  loadStoredAppearance,
  storeAppearance,
} from '../lib/theme';
import { SseClient } from '../sse/sseClient';
import type { ApiError, Appearance, PreferencesDto, UserDto } from '../types/api';

interface AuthState {
  user: UserDto | null;
  preferences: PreferencesDto | null;
  loading: boolean;
  setSession: (user: UserDto, preferences: PreferencesDto, csrfToken?: string) => void;
  clearSession: () => void;
  refreshMe: () => Promise<void>;
  updateLocalPreferences: (prefs: PreferencesDto) => void;
  updateLocalUser: (user: UserDto) => void;
}

interface NetworkState {
  online: boolean;
}

interface ConflictState {
  error: ApiError | null;
  clear: () => void;
  present: (error: ApiError) => void;
}

interface SyncState {
  sseConnected: boolean;
  refreshKey: number;
  unreadNotificationCount: number;
  setUnreadNotificationCount: (count: number) => void;
  notificationFlash: string | null;
  clearNotificationFlash: () => void;
  requestFullRefresh: () => void;
}

const AuthContext = createContext<AuthState | null>(null);
const NetworkContext = createContext<NetworkState>({ online: true });
const ConflictContext = createContext<ConflictState | null>(null);
const SyncContext = createContext<SyncState | null>(null);

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth requires AppProviders');
  return ctx;
}

export function useNetwork(): NetworkState {
  return useContext(NetworkContext);
}

export function useConflict(): ConflictState {
  const ctx = useContext(ConflictContext);
  if (!ctx) throw new Error('useConflict requires AppProviders');
  return ctx;
}

export function useSync(): SyncState {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync requires AppProviders');
  return ctx;
}

function ThemeBootstrap({ appearance }: { appearance: Appearance }): null {
  useEffect(() => {
    applyDocumentTheme(appearance);
    storeAppearance(appearance);
  }, [appearance]);

  useEffect(() => {
    if (appearance !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (): void => {
      applyDocumentTheme('system');
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [appearance]);

  return null;
}

export function AppProviders({ children }: { children: ReactNode }): React.ReactElement {
  const navigate = useNavigate();
  const [user, setUser] = useState<UserDto | null>(null);
  const [preferences, setPreferences] = useState<PreferencesDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [conflictError, setConflictError] = useState<ApiError | null>(null);
  const [sseConnected, setSseConnected] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [notificationFlash, setNotificationFlash] = useState<string | null>(null);
  const sseRef = useRef<SseClient | null>(null);

  const clearNotificationFlash = useCallback(() => {
    setNotificationFlash(null);
  }, []);

  const appearance: Appearance =
    preferences?.appearance ?? loadStoredAppearance() ?? 'system';

  const clearSession = useCallback(() => {
    setUser(null);
    setPreferences(null);
    setUnreadNotificationCount(0);
    setNotificationFlash(null);
    setCsrfToken(null);
    sseRef.current?.stop();
    sseRef.current = null;
  }, []);

  const handleSessionExpired = useCallback(() => {
    clearSession();
    navigate('/sign-in', { replace: true, state: { reason: 'session_expired' } });
  }, [clearSession, navigate]);

  const requestFullRefresh = useCallback(() => {
    setLastEventId(null);
    setRefreshKey((k) => k + 1);
  }, []);

  const setSession = useCallback(
    (nextUser: UserDto, nextPrefs: PreferencesDto, csrfToken?: string) => {
      setUser(nextUser);
      setPreferences(nextPrefs);
      if (csrfToken) setCsrfToken(csrfToken);
      applyDocumentTheme(nextPrefs.appearance);
      storeAppearance(nextPrefs.appearance);
    },
    [],
  );

  const refreshMe = useCallback(async () => {
    const me = await authApi.fetchMe();
    setSession(me.user, me.preferences);
  }, [setSession]);

  const updateLocalPreferences = useCallback((prefs: PreferencesDto) => {
    setPreferences(prefs);
    applyDocumentTheme(prefs.appearance);
    storeAppearance(prefs.appearance);
  }, []);

  const updateLocalUser = useCallback((u: UserDto) => {
    setUser(u);
  }, []);

  // Bootstrap session
  useEffect(() => {
    let cancelled = false;
    const boot = async (): Promise<void> => {
      const stored = loadStoredAppearance();
      if (stored) applyDocumentTheme(stored);
      else applyDocumentTheme('system');

      try {
        const me = await authApi.fetchMe();
        if (!cancelled) {
          setUser(me.user);
          setPreferences(me.preferences);
          applyDocumentTheme(me.preferences.appearance);
          storeAppearance(me.preferences.appearance);
        }
      } catch {
        if (!cancelled) {
          setUser(null);
          setPreferences(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  // Network banner
  useEffect(() => {
    const onOnline = (): void => setOnline(true);
    const onOffline = (): void => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // API handlers
  useEffect(() => {
    setSessionExpiredHandler(handleSessionExpired);
    setConflictHandler((err) => setConflictError(err));
    return () => {
      setSessionExpiredHandler(null);
      setConflictHandler(null);
    };
  }, [handleSessionExpired]);

  // SSE when authenticated
  useEffect(() => {
    if (!user) {
      sseRef.current?.stop();
      sseRef.current = null;
      setSseConnected(false);
      return;
    }

    const client = new SseClient({
      onConnectionChange: setSseConnected,
      onSessionExpired: handleSessionExpired,
      onFullRefresh: () => requestFullRefresh(),
      onEvent: (ev) => {
        if (ev.type === 'preference.updated') {
          try {
            const prefs = JSON.parse(String(ev.data)) as PreferencesDto;
            updateLocalPreferences(prefs);
          } catch {
            /* ignore */
          }
        }
        if (ev.type === 'profile.updated') {
          try {
            const u = JSON.parse(String(ev.data)) as UserDto;
            updateLocalUser(u);
          } catch {
            /* ignore */
          }
        }
        if (ev.type === 'notification.created') {
          try {
            const payload = JSON.parse(String(ev.data)) as {
              title?: string;
              type?: string;
            };
            setNotificationFlash(
              payload.title ??
                (payload.type === 'overdue' ? 'Task overdue' : 'Reminder due'),
            );
          } catch {
            setNotificationFlash('Reminder due');
          }
          setUnreadNotificationCount((count) => count + 1);
          setRefreshKey((k) => k + 1);
          return;
        }
        if (
          ev.type === 'task.created' ||
          ev.type === 'task.updated' ||
          ev.type === 'task.deleted' ||
          ev.type === 'category.created' ||
          ev.type === 'category.updated' ||
          ev.type === 'category.deleted'
        ) {
          setRefreshKey((k) => k + 1);
        }
      },
    });
    sseRef.current = client;
    client.start();
    return () => {
      client.stop();
      if (sseRef.current === client) sseRef.current = null;
    };
  }, [
    user,
    handleSessionExpired,
    requestFullRefresh,
    updateLocalPreferences,
    updateLocalUser,
  ]);

  const authValue = useMemo<AuthState>(
    () => ({
      user,
      preferences,
      loading,
      setSession,
      clearSession,
      refreshMe,
      updateLocalPreferences,
      updateLocalUser,
    }),
    [
      user,
      preferences,
      loading,
      setSession,
      clearSession,
      refreshMe,
      updateLocalPreferences,
      updateLocalUser,
    ],
  );

  const conflictValue = useMemo<ConflictState>(
    () => ({
      error: conflictError,
      clear: () => setConflictError(null),
      present: (error: ApiError) => setConflictError(error),
    }),
    [conflictError],
  );

  const syncValue = useMemo<SyncState>(
    () => ({
      sseConnected,
      refreshKey,
      unreadNotificationCount,
      setUnreadNotificationCount,
      notificationFlash,
      clearNotificationFlash,
      requestFullRefresh,
    }),
    [
      sseConnected,
      refreshKey,
      unreadNotificationCount,
      notificationFlash,
      clearNotificationFlash,
      requestFullRefresh,
    ],
  );

  return (
    <AuthContext.Provider value={authValue}>
      <NetworkContext.Provider value={{ online }}>
        <ConflictContext.Provider value={conflictValue}>
          <SyncContext.Provider value={syncValue}>
            <ThemeBootstrap appearance={appearance} />
            {children}
          </SyncContext.Provider>
        </ConflictContext.Provider>
      </NetworkContext.Provider>
    </AuthContext.Provider>
  );
}
