import { FormEvent, useEffect, useState } from 'react';
import * as authApi from '../api/auth';
import { SelectField } from '../components/FormField';
import { useAuth } from '../context/AppProviders';
import { applyDocumentTheme } from '../lib/theme';
import {
  ApiError,
  type Appearance,
  type DateFormat,
  type PreferencesDto,
  type TimeFormat,
} from '../types/api';

const APPEARANCE_OPTIONS: { value: Appearance; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export function PreferencesPage(): React.ReactElement {
  const { preferences, updateLocalPreferences } = useAuth();
  const [draft, setDraft] = useState<PreferencesDto | null>(preferences);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDraft(preferences);
  }, [preferences]);

  if (!draft || !preferences) {
    return <p role="status">Loading preferences…</p>;
  }

  const setAppearanceLive = (appearance: Appearance): void => {
    setDraft((d) => (d ? { ...d, appearance } : d));
    applyDocumentTheme(appearance);
  };

  const onSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const previous = preferences;
    setBusy(true);
    setError(null);
    setStatus(null);
    // Optimistic UI for appearance
    updateLocalPreferences(draft);
    try {
      const saved = await authApi.updatePreferences(draft, {
        suppressConflictUi: true,
      });
      updateLocalPreferences(saved);
      setDraft(saved);
      setStatus('Preferences saved.');
    } catch (err) {
      // FR-18 / AC-17: revert appearance UI + stored value unchanged on failure
      updateLocalPreferences(previous);
      setDraft(previous);
      applyDocumentTheme(previous.appearance);
      if (err instanceof ApiError && err.isConflict) {
        setError(
          err.message ||
            'Preferences changed elsewhere. Reloaded stored values; review and retry.',
        );
        if (err.latest && typeof err.latest === 'object') {
          const latest = err.latest as PreferencesDto;
          updateLocalPreferences(latest);
          setDraft(latest);
        }
      } else {
        setError(err instanceof ApiError ? err.message : 'Save failed');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <h1>Preferences</h1>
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

      <form className="panel" onSubmit={(e) => void onSubmit(e)}>
        <fieldset className="fieldset">
          <legend>Appearance</legend>
          <div className="radio-group" role="radiogroup" aria-label="Appearance">
            {APPEARANCE_OPTIONS.map((opt) => (
              <label key={opt.value} className="radio-row">
                <input
                  type="radio"
                  name="appearance"
                  value={opt.value}
                  checked={draft.appearance === opt.value}
                  onChange={() => setAppearanceLive(opt.value)}
                />
                {opt.label}
              </label>
            ))}
          </div>
          <p className="form-hint">
            Theme applies immediately (≤200 ms). System follows OS preference live.
          </p>
        </fieldset>

        <SelectField
          label="Time zone"
          name="timeZone"
          value={draft.timeZone}
          onChange={(ev) => setDraft({ ...draft, timeZone: ev.target.value })}
        >
          {commonTimeZones().map((tz) => (
            <option key={tz} value={tz}>
              {tz}
            </option>
          ))}
        </SelectField>

        <fieldset className="fieldset">
          <legend>Date format</legend>
          <div className="radio-group" role="radiogroup" aria-label="Date format">
            {(['DD/MM/YYYY', 'MM/DD/YYYY'] as DateFormat[]).map((fmt) => (
              <label key={fmt} className="radio-row">
                <input
                  type="radio"
                  name="dateFormat"
                  value={fmt}
                  checked={draft.dateFormat === fmt}
                  onChange={() => setDraft({ ...draft, dateFormat: fmt })}
                />
                {fmt}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="fieldset">
          <legend>Time format</legend>
          <div className="radio-group" role="radiogroup" aria-label="Time format">
            {(['12-hour', '24-hour'] as TimeFormat[]).map((fmt) => (
              <label key={fmt} className="radio-row">
                <input
                  type="radio"
                  name="timeFormat"
                  value={fmt}
                  checked={draft.timeFormat === fmt}
                  onChange={() => setDraft({ ...draft, timeFormat: fmt })}
                />
                {fmt}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="check-row">
          <input
            type="checkbox"
            checked={draft.muteReminderDue}
            onChange={(ev) =>
              setDraft({ ...draft, muteReminderDue: ev.target.checked })
            }
          />
          Mute reminder-due notifications
        </label>

        <button type="submit" className="btn btn--primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save preferences'}
        </button>
      </form>
    </div>
  );
}

function commonTimeZones(): string[] {
  const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const base = [
    'UTC',
    'America/New_York',
    'America/Chicago',
    'America/Denver',
    'America/Los_Angeles',
    'Europe/London',
    'Europe/Paris',
    'Asia/Kolkata',
    'Asia/Tokyo',
    'Australia/Sydney',
  ];
  if (detected && !base.includes(detected)) base.unshift(detected);
  return base;
}
