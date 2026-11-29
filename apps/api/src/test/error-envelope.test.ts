import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HttpStatus } from '@nestjs/common';

import { AppException } from '../common/errors/app.exception';

describe('error envelope', () => {
  it('emits stable codes', () => {
    const e = AppException.databaseUnavailable();
    assert.equal(e.getStatus(), HttpStatus.SERVICE_UNAVAILABLE);
    const body = e.getResponse() as { code: string };
    assert.equal(body.code, 'DATABASE_UNAVAILABLE');
  });

  it('version conflict includes latest', () => {
    const e = AppException.versionConflict({ id: '1', version: 2 });
    assert.equal(e.getStatus(), HttpStatus.CONFLICT);
    const body = e.getResponse() as { code: string; latest: { version: number } };
    assert.equal(body.code, 'VERSION_CONFLICT');
    assert.equal(body.latest.version, 2);
  });
});
