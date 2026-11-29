import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as authApi from '../api/auth';
import { TextInput } from '../components/FormField';
import { useAuth } from '../context/AppProviders';
import { ApiError } from '../types/api';

export function ProfilePage(): React.ReactElement {
  const { user, updateLocalUser, clearSession } = useAuth();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [newEmail, setNewEmail] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [delEmail, setDelEmail] = useState('');
  const [delPassword, setDelPassword] = useState('');
  const [delConfirm, setDelConfirm] = useState(false);

  if (!user) return <p role="status">No profile loaded.</p>;

  const saveProfile = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const updated = await authApi.updateProfile({
        version: user.version,
        displayName,
      });
      updateLocalUser(updated);
      setStatus('Profile saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  const onPicture = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await authApi.uploadPicture(file);
      updateLocalUser(updated);
      setStatus('Picture updated.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  };

  const requestEmail = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await authApi.requestEmailChange(newEmail);
      setStatus('Confirmation sent to the new email address.');
      setNewEmail('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Email change request failed');
    } finally {
      setBusy(false);
    }
  };

  const deleteAccount = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (!delConfirm) {
      setError('Confirm account deletion to continue.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { reauthToken } = await authApi.reauthenticate(delEmail, delPassword);
      await authApi.deleteAccount({
        email: delEmail,
        password: delPassword,
        confirm: true,
        reauthToken,
      });
      clearSession();
      navigate('/sign-in', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Account delete failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <h1>Profile</h1>
      {status ? (
        <p className="form-success" role="status">
          {status}
        </p>
      ) : null}
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}

      <section className="panel" aria-labelledby="profile-basics">
        <h2 id="profile-basics">Basics</h2>
        <div className="profile-row">
          {user.pictureUrl ? (
            <img
              src={user.pictureUrl}
              alt=""
              className="avatar"
              width={64}
              height={64}
            />
          ) : (
            <div className="avatar avatar--placeholder" aria-hidden="true">
              {user.displayName.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div>
            <p>
              <strong>{user.email}</strong>
            </p>
            <label className="file-label">
              <span className="btn btn--secondary">Upload picture</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(ev) => void onPicture(ev.target.files?.[0])}
              />
            </label>
            <p className="form-hint">JPG, PNG, or WebP · max 2 MB</p>
          </div>
        </div>
        <form onSubmit={(e) => void saveProfile(e)}>
          <TextInput
            label="Display name"
            name="displayName"
            required
            value={displayName}
            onChange={(ev) => setDisplayName(ev.target.value)}
          />
          <button type="submit" className="btn btn--primary" disabled={busy}>
            Save profile
          </button>
        </form>
      </section>

      <section className="panel" aria-labelledby="email-change">
        <h2 id="email-change">Change email</h2>
        <form onSubmit={(e) => void requestEmail(e)}>
          <TextInput
            label="New email"
            type="email"
            name="newEmail"
            required
            value={newEmail}
            onChange={(ev) => setNewEmail(ev.target.value)}
          />
          <button type="submit" className="btn btn--secondary" disabled={busy}>
            Request email change
          </button>
        </form>
      </section>

      <section className="panel panel--danger" aria-labelledby="delete-account">
        <h2 id="delete-account">Delete account</h2>
        <p>Permanently removes your account and all data. This cannot be undone.</p>
        <form onSubmit={(e) => void deleteAccount(e)}>
          <TextInput
            label="Confirm email"
            type="email"
            name="delEmail"
            required
            value={delEmail}
            onChange={(ev) => setDelEmail(ev.target.value)}
          />
          <TextInput
            label="Password"
            type="password"
            name="delPassword"
            required
            value={delPassword}
            onChange={(ev) => setDelPassword(ev.target.value)}
          />
          <label className="check-row">
            <input
              type="checkbox"
              checked={delConfirm}
              onChange={(ev) => setDelConfirm(ev.target.checked)}
            />
            I understand this deletes all my data
          </label>
          <button type="submit" className="btn btn--danger" disabled={busy}>
            Delete account
          </button>
        </form>
      </section>
    </div>
  );
}
