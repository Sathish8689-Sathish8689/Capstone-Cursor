import { SessionEntity } from '@task-management/database';
import { shouldCountSessionActivity } from '@task-management/domain';

/** Minimal repo surface for unit tests (avoids full TypeORM Repository). */
export type SessionActivityRepo = {
  save(session: SessionEntity): Promise<SessionEntity>;
};

/**
 * Bump session lastActivityAt when the request is user-initiated REST
 * per domain activity taxonomy. SSE / health / OPTIONS / HEAD do not bump.
 * Returns true when a write was performed.
 */
export async function touchSessionActivity(
  session: SessionEntity,
  repo: SessionActivityRepo,
  method: string,
  path: string,
  now: Date = new Date(),
): Promise<boolean> {
  if (!shouldCountSessionActivity(method, path)) {
    return false;
  }
  session.lastActivityAt = now;
  await repo.save(session);
  return true;
}

export function requestPath(req: {
  originalUrl?: string;
  url?: string;
}): string {
  return req.originalUrl || req.url || '';
}
