import { Injectable, Logger } from '@nestjs/common';

import { MailMessage, MailPort } from './mail.port';

/** Dev/Path-1 mailer — logs instead of SMTP (SMTP deferred). */
@Injectable()
export class ConsoleMailer implements MailPort {
  private readonly logger = new Logger(ConsoleMailer.name);

  async send(message: MailMessage): Promise<void> {
    this.logger.log(
      `[ConsoleMailer] to=${message.to} subject=${message.subject}`,
    );
    this.logger.debug(message.text);
  }
}
