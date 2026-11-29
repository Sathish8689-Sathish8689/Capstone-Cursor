import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SessionEntity } from '@task-management/database';

import {
  requestPath,
  touchSessionActivity,
} from '../auth/session-activity';

function makeSession(lastActivityAt: Date): SessionEntity {
  const session = new SessionEntity();
  session.id = 'session-1';
  session.userId = 'user-1';
  session.csrfSecret = 'secret';
  session.lastActivityAt = lastActivityAt;
  session.createdAt = lastActivityAt;
  return session;
}

describe('touchSessionActivity (CR-01 / SEC-01)', () => {
  it('refreshes lastActivityAt for authenticated REST on allowlist', async () => {
    const prior = new Date('2026-11-29T10:00:00.000Z');
    const now = new Date('2026-11-29T10:05:00.000Z');
    const session = makeSession(prior);
    let saved: SessionEntity | undefined;
    const repo = {
      async save(s: SessionEntity): Promise<SessionEntity> {
        saved = s;
        return s;
      },
    };

    const touched = await touchSessionActivity(
      session,
      repo,
      'GET',
      '/api/tasks',
      now,
    );

    assert.equal(touched, true);
    assert.equal(session.lastActivityAt.toISOString(), now.toISOString());
    assert.ok(saved);
    assert.equal(saved!.lastActivityAt.toISOString(), now.toISOString());
  });

  it('does not refresh lastActivityAt for SSE', async () => {
    const prior = new Date('2026-11-29T10:00:00.000Z');
    const now = new Date('2026-11-29T10:05:00.000Z');
    const session = makeSession(prior);
    let saveCalls = 0;
    const repo = {
      async save(s: SessionEntity): Promise<SessionEntity> {
        saveCalls += 1;
        return s;
      },
    };

    const touched = await touchSessionActivity(
      session,
      repo,
      'GET',
      '/sse',
      now,
    );

    assert.equal(touched, false);
    assert.equal(saveCalls, 0);
    assert.equal(session.lastActivityAt.toISOString(), prior.toISOString());
  });

  it('does not refresh for health or OPTIONS', async () => {
    const prior = new Date('2026-11-29T10:00:00.000Z');
    const session = makeSession(prior);
    let saveCalls = 0;
    const repo = {
      async save(s: SessionEntity): Promise<SessionEntity> {
        saveCalls += 1;
        return s;
      },
    };

    assert.equal(
      await touchSessionActivity(session, repo, 'GET', '/api/health'),
      false,
    );
    assert.equal(
      await touchSessionActivity(session, repo, 'OPTIONS', '/api/tasks'),
      false,
    );
    assert.equal(saveCalls, 0);
    assert.equal(session.lastActivityAt.toISOString(), prior.toISOString());
  });

  it('requestPath prefers originalUrl', () => {
    assert.equal(
      requestPath({ originalUrl: '/api/tasks?x=1', url: '/api/tasks' }),
      '/api/tasks?x=1',
    );
    assert.equal(requestPath({ url: '/api/me' }), '/api/me');
  });
});
