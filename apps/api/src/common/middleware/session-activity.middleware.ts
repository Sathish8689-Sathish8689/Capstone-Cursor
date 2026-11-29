import { Inject, Injectable, NestMiddleware, Optional } from '@nestjs/common';
import { shouldCountSessionActivity } from '@task-management/domain';
import { NextFunction, Request, Response } from 'express';
import { DataSource } from 'typeorm';
import { SessionEntity } from '@task-management/database';

import { AuthUser } from '../decorators/current-user.decorator';

const SESSION_INACTIVITY_MS = 30 * 60 * 1000;

@Injectable()
export class SessionActivityMiddleware implements NestMiddleware {
  constructor(
    @Inject('DATABASE_CONFIGURED')
    private readonly databaseConfigured: boolean,
    @Optional() private readonly dataSource?: DataSource,
  ) {}

  async use(req: Request, res: Response, next: NextFunction): Promise<void> {
    void res;
    try {
      if (!this.databaseConfigured || !this.dataSource) {
        next();
        return;
      }
      const path = req.originalUrl || req.url || '';
      if (!shouldCountSessionActivity(req.method, path)) {
        next();
        return;
      }
      const user = (req as Request & { user?: AuthUser }).user;
      if (!user?.sessionId) {
        next();
        return;
      }
      const repo = this.dataSource.getRepository(SessionEntity);
      const session = await repo.findOne({ where: { id: user.sessionId } });
      if (!session) {
        next();
        return;
      }
      const idle = Date.now() - session.lastActivityAt.getTime();
      if (idle > SESSION_INACTIVITY_MS) {
        await repo.delete({ id: session.id });
        next();
        return;
      }
      session.lastActivityAt = new Date();
      await repo.save(session);
    } catch {
      // Never block request on activity bookkeeping
    }
    next();
  }
}
