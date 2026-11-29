import { FormEvent, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import * as authApi from '../api/auth';
import { TextInput } from '../components/FormField';
import { useAuth } from '../context/AppProviders';
import { ApiError } from '../types/api';

export function PasswordResetRequestPage(): React.ReactElement {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await authApi.requestPasswordReset(email);
      setMessage('If that email is registered, a reset link was sent.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-panel" aria-labelledby="reset-title">
      <h1 id="reset-title">Reset password</h1>
      <form onSubmit={(e) => void onSubmit(e)}>
        <TextInput
          label="Email"
          type="email"
          name="email"
          required
          value={email}
          onChange={(ev) => setEmail(ev.target.value)}
        />
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className="form-success" role="status">
            {message}
          </p>
        ) : null}
        <button type="submit" className="btn btn--primary" disabled={busy}>
          {busy ? 'Sending…' : 'Send reset link'}
        </button>
      </form>
      <p className="auth-links">
        <Link to="/sign-in">Back to sign in</Link>
      </p>
    </section>
  );
}

export function PasswordResetConfirmPage(): React.ReactElement {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (newPassword.length < 15) {
      setError('Password must be at least 15 characters');
      return;
    }
    if (!token) {
      setError('Missing reset token');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await authApi.confirmPasswordReset(token, newPassword);
      setMessage('Password updated. You can sign in now.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Reset failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-panel" aria-labelledby="reset-confirm-title">
      <h1 id="reset-confirm-title">Choose a new password</h1>
      <form onSubmit={(e) => void onSubmit(e)}>
        <TextInput
          label="New password"
          type="password"
          name="newPassword"
          autoComplete="new-password"
          required
          hint="Minimum 15 characters"
          value={newPassword}
          onChange={(ev) => setNewPassword(ev.target.value)}
        />
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className="form-success" role="status">
            {message} <Link to="/sign-in">Sign in</Link>
          </p>
        ) : null}
        <button type="submit" className="btn btn--primary" disabled={busy || !!message}>
          {busy ? 'Saving…' : 'Update password'}
        </button>
      </form>
    </section>
  );
}

export function EmailChangeConfirmPage(): React.ReactElement {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { updateLocalUser } = useAuth();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onConfirm = async (): Promise<void> => {
    if (!token) {
      setError('Missing confirmation token');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const user = await authApi.confirmEmailChange(token);
      updateLocalUser(user);
      setMessage(`Email updated to ${user.email}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Confirmation failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-panel" aria-labelledby="email-confirm-title">
      <h1 id="email-confirm-title">Confirm email change</h1>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="form-success" role="status">
          {message} <Link to="/profile">Go to profile</Link>
        </p>
      ) : (
        <button
          type="button"
          className="btn btn--primary"
          disabled={busy}
          onClick={() => void onConfirm()}
        >
          {busy ? 'Confirming…' : 'Confirm new email'}
        </button>
      )}
      <p className="auth-links">
        <Link to="/sign-in">Sign in</Link>
      </p>
    </section>
  );
}
