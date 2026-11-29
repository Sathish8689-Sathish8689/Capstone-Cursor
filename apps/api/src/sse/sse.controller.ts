import {
  Controller,
  Get,
  Headers,
  Inject,
  Optional,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { SseOutboxEntity } from '@task-management/database';
import { Request, Response } from 'express';
import { DataSource } from 'typeorm';

import { SessionGuard } from '../auth/session.guard';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { DatabaseConfiguredGuard } from '../common/database/database.guard';
import { AppException } from '../common/errors/app.exception';
import { SseHub } from './sse.hub';

const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

@Controller()
export class SseController {
  constructor(
    private readonly hub: SseHub,
    @Inject('DATABASE_CONFIGURED')
    private readonly databaseConfigured: boolean,
    @Optional() private readonly dataSource?: DataSource,
  ) {}

  @Get('sse')
  @UseGuards(DatabaseConfiguredGuard, SessionGuard)
  async stream(
    @CurrentUser() user: AuthUser,
    @Headers('last-event-id') lastEventId: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    if (!this.dataSource) throw AppException.databaseUnavailable();

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const client = { userId: user.id, res };
    this.hub.add(client);

    const heartbeat = setInterval(() => {
      this.hub.writeHeartbeat(res);
    }, 15_000);

    const cleanup = () => {
      clearInterval(heartbeat);
      this.hub.remove(client);
    };
    req.on('close', cleanup);

    const since = new Date(Date.now() - RETENTION_MS);
    const repo = this.dataSource.getRepository(SseOutboxEntity);

    if (lastEventId) {
      const n = BigInt(lastEventId);
      const anchor = await repo
        .createQueryBuilder('o')
        .where('o.user_id = :userId', { userId: user.id })
        .andWhere('o.id = :id', { id: lastEventId })
        .getOne();

      if (!anchor) {
        const oldest = await repo
          .createQueryBuilder('o')
          .where('o.user_id = :userId', { userId: user.id })
          .andWhere('o.created_at >= :since', { since })
          .orderBy('o.id', 'ASC')
          .getOne();
        if (!oldest || BigInt(oldest.id) > n) {
          this.hub.writeEvent(res, {
            event: 'sync.full_refresh',
            data: { reason: 'gap_too_old' },
          });
        }
      }

      const replay = await repo
        .createQueryBuilder('o')
        .where('o.user_id = :userId', { userId: user.id })
        .andWhere('o.id > :id', { id: lastEventId })
        .andWhere('o.created_at >= :since', { since })
        .orderBy('o.id', 'ASC')
        .getMany();

      for (const row of replay) {
        this.hub.writeEvent(res, {
          id: String(row.id),
          event: row.eventType,
          data: row.payload,
        });
      }
    }
  }
}
