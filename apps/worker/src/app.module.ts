import { Module } from '@nestjs/common';

import { DatabaseModule } from './database/database.module';
import { JobsModule } from './jobs/jobs.module';

@Module({
  imports: [DatabaseModule.forRoot(), JobsModule],
})
export class AppModule {}
