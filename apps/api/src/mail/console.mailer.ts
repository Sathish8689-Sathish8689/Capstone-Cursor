import { Injectable, Logger } from '@nestjs/common';

import { MailMessage, MailPort } from './mail.port';

/**
 * Dev/Path-1 mailer — logs envelope metadata instead of SMTP (SMTP deferred).
 * SEC-02: never log message body — may contain raw reset / email-change tokens.
 */
@Injectable()
export class ConsoleMailer implements MailPort {
  private readonly logger = new Logger(ConsoleMailer.name);

  async send(message: MailMessage): Promise<void> {
    this.logger.log(
      `[ConsoleMailer] to=${message.to} subject=${message.subject}`,
    );
  }
}
