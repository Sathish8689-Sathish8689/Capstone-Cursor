import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SseOutboxEntity } from '@task-management/database';

import { AuthModule } from '../auth/auth.module';
import { SseController } from './sse.controller';
import { SseHub } from './sse.hub';
import { SsePublisherService } from './sse-publisher.service';

const dbConfigured = !!process.env.DATABASE_URL?.trim();

@Module({
  imports: [
    AuthModule,
    ...(dbConfigured ? [TypeOrmModule.forFeature([SseOutboxEntity])] : []),
  ],
  controllers: [SseController],
  providers: [SseHub, SsePublisherService],
  exports: [SseHub],
})
export class SseModule {}
