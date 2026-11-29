import { useConflict } from '../context/AppProviders';

export function ConflictDialog(): React.ReactElement | null {
  const { error, clear } = useConflict();
  if (!error) return null;

  const latest = error.latest;
  const latestJson =
    latest !== undefined ? JSON.stringify(latest, null, 2) : null;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) clear();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="conflict-title"
        aria-describedby="conflict-desc"
      >
        <h2 id="conflict-title">Version conflict</h2>
        <p id="conflict-desc">
          {error.message ||
            'This record changed. Review the latest version and retry.'}
        </p>
        {latestJson ? (
          <details className="conflict-latest">
            <summary>Review latest server version</summary>
            <pre className="conflict-pre" tabIndex={0}>
              {latestJson}
            </pre>
          </details>
        ) : null}
        <div className="modal__actions">
          <button type="button" className="btn btn--secondary" onClick={clear}>
            Dismiss
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              clear();
              window.location.reload();
            }}
          >
            Reload &amp; retry
          </button>
        </div>
      </div>
    </div>
  );
}
