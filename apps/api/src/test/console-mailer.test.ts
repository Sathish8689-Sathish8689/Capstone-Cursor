import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ConsoleMailer } from '../mail/console.mailer';

describe('ConsoleMailer (SEC-02)', () => {
  it('logs envelope only — never message body with tokens', async () => {
    const mailer = new ConsoleMailer();
    const lines: string[] = [];
    const logger = {
      log: (msg: unknown) => {
        lines.push(String(msg));
      },
      debug: (msg: unknown) => {
        lines.push(`DEBUG:${String(msg)}`);
      },
      error: (msg: unknown) => {
        lines.push(`ERROR:${String(msg)}`);
      },
      warn: (msg: unknown) => {
        lines.push(`WARN:${String(msg)}`);
      },
    };
    (mailer as unknown as { logger: typeof logger }).logger = logger;

    const rawToken = 'raw-reset-token-SHOULD-NOT-APPEAR';
    await mailer.send({
      to: 'user@example.com',
      subject: 'Password reset',
      text: `Reset link: https://app.example/reset?token=${rawToken}`,
    });

    assert.ok(lines.length >= 1, 'expected at least one log line');
    assert.ok(
      lines.some((l) => l.includes('user@example.com')),
      'expected recipient in log',
    );
    assert.ok(
      lines.some((l) => l.includes('Password reset')),
      'expected subject in log',
    );
    for (const line of lines) {
      assert.equal(
        line.includes(rawToken),
        false,
        `token leaked into log: ${line}`,
      );
      assert.equal(
        line.includes('token='),
        false,
        `token query leaked into log: ${line}`,
      );
      assert.equal(
        line.startsWith('DEBUG:'),
        false,
        'debug body logging must remain disabled',
      );
    }
  });
});
