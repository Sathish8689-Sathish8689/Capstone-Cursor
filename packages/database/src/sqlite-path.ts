import path from 'node:path';

/**
 * Repository root. This module is compiled to `packages/database/dist`
 * and the sources live in `packages/database/src`, so three levels up is the repo.
 * API and worker npm scripts run with different working directories; the default
 * database file must still be the same path for both processes.
 */
function repositoryRoot(): string {
  return path.resolve(__dirname, '..', '..', '..');
}

function resolveDatabaseFile(raw: string): string {
  if (raw === ':memory:') {
    return raw;
  }
  return path.isAbsolute(raw) ? raw : path.resolve(repositoryRoot(), raw);
}

/**
 * Earlier workspace launches created a per-app file under `apps/api/.data`
 * or `apps/worker/.data`. Those paths are not the shared database.
 */
function isLegacyAppDataFile(filePath: string): boolean {
  const normalized = path.normalize(filePath);
  return (
    normalized.includes(`${path.sep}apps${path.sep}`) &&
    normalized.includes(`${path.sep}.data${path.sep}`)
  );
}

/** Default file created automatically when SQLITE_PATH and DATABASE_URL are unset. */
export function resolveSqliteDatabasePath(): string {
  const explicit = process.env.SQLITE_PATH?.trim();
  if (explicit) {
    const resolved = resolveDatabaseFile(explicit);
    if (resolved !== ':memory:' && !isLegacyAppDataFile(resolved)) {
      return resolved;
    }
  }

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (databaseUrl?.startsWith('sqlite:')) {
    const raw = databaseUrl.slice('sqlite:'.length).replace(/^\/\//, '');
    if (raw.length === 0) {
      return ':memory:';
    }
    return resolveDatabaseFile(raw);
  }

  return path.resolve(repositoryRoot(), '.data', 'task-management.sqlite');
}
