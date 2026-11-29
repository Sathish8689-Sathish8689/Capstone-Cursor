import { FormEvent, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import * as authApi from '../api/auth';
import { TextInput } from '../components/FormField';
import { useAuth } from '../context/AppProviders';
import { ApiError } from '../types/api';

export function RegisterPage(): React.ReactElement {
  const { user, setSession } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [timeZone, setTimeZone] = useState(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/tasks" replace />;

  const onSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (password.length < 15) {
      setError('Password must be at least 15 characters');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const session = await authApi.register({
        email,
        password,
        displayName,
        timeZone,
      });
      setSession(session.user, session.preferences, session.csrfToken);
      navigate('/tasks', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-panel" aria-labelledby="register-title">
      <h1 id="register-title">Create account</h1>
      <form onSubmit={(e) => void onSubmit(e)} noValidate>
        <TextInput
          label="Display name"
          name="displayName"
          required
          value={displayName}
          onChange={(ev) => setDisplayName(ev.target.value)}
        />
        <TextInput
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          required
          value={email}
          onChange={(ev) => setEmail(ev.target.value)}
        />
        <TextInput
          label="Password"
          type="password"
          name="password"
          autoComplete="new-password"
          required
          hint="Minimum 15 characters"
          value={password}
          onChange={(ev) => setPassword(ev.target.value)}
        />
        <TextInput
          label="Time zone"
          name="timeZone"
          required
          value={timeZone}
          onChange={(ev) => setTimeZone(ev.target.value)}
        />
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="btn btn--primary" disabled={busy}>
          {busy ? 'Creating…' : 'Register'}
        </button>
      </form>
      <p className="auth-links">
        <Link to="/sign-in">Already have an account? Sign in</Link>
      </p>
    </section>
  );
}
