import { Global, Module } from '@nestjs/common';

import { ConsoleMailer } from './console.mailer';
import { MAIL_PORT } from './mail.port';

@Global()
@Module({
  providers: [
    ConsoleMailer,
    { provide: MAIL_PORT, useExisting: ConsoleMailer },
  ],
  exports: [MAIL_PORT],
})
export class MailModule {}
