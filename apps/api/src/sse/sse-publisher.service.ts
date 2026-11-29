import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { SseOutboxEntity } from '@task-management/database';
import { DataSource, IsNull } from 'typeorm';

import { SseHub } from './sse.hub';

@Injectable()
export class SsePublisherService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SsePublisherService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    @Inject('DATABASE_CONFIGURED')
    private readonly databaseConfigured: boolean,
    private readonly hub: SseHub,
    @Optional() private readonly dataSource?: DataSource,
  ) {}

  onModuleInit(): void {
    if (!this.databaseConfigured || !this.dataSource) {
      this.logger.log('SSE publisher idle (database is not configured)');
      return;
    }
    this.timer = setInterval(() => {
      void this.publishPending();
    }, 1000);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async publishPending(): Promise<void> {
    if (!this.dataSource) return;
    try {
      const repo = this.dataSource.getRepository(SseOutboxEntity);
      const pending = await repo.find({
        where: { publishedAt: IsNull() },
        order: { id: 'ASC' },
        take: 100,
      });
      for (const row of pending) {
        const clients = this.hub.clientsFor(row.userId);
        for (const client of clients) {
          this.hub.writeEvent(client.res, {
            id: String(row.id),
            event: row.eventType,
            data: row.payload,
          });
        }
        // Mark published on first fan-out attempt (including zero clients)
        row.publishedAt = new Date();
        await repo.save(row);
      }
    } catch (err) {
      this.logger.warn(
        `SSE publish tick failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}
