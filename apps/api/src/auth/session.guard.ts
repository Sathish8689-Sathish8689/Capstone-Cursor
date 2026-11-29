import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Optional,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SessionEntity, UserEntity } from '@task-management/database';
import { Request, Response } from 'express';
import { DataSource } from 'typeorm';

import { AuthUser } from '../common/decorators/current-user.decorator';
import { IS_PUBLIC_KEY } from '../common/decorators/public.decorator';
import { AppException } from '../common/errors/app.exception';
import { assertDatabaseConfigured } from '../common/database/database.guard';
import { SESSION_COOKIE, SESSION_INACTIVITY_MS } from './auth.constants';
import { requestPath, touchSessionActivity } from './session-activity';

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject('DATABASE_CONFIGURED')
    private readonly databaseConfigured: boolean,
    @Optional() private readonly dataSource?: DataSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    assertDatabaseConfigured(this.databaseConfigured);
    if (!this.dataSource) throw AppException.databaseUnavailable();

    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();
    const sessionId = req.cookies?.[SESSION_COOKIE] as string | undefined;
    if (!sessionId) {
      throw AppException.unauthorized();
    }

    const sessionRepo = this.dataSource.getRepository(SessionEntity);
    const session = await sessionRepo.findOne({ where: { id: sessionId } });
    if (!session) {
      clearSessionCookie(res);
      throw AppException.unauthorized('Session expired');
    }

    const idle = Date.now() - session.lastActivityAt.getTime();
    if (idle > SESSION_INACTIVITY_MS) {
      await sessionRepo.delete({ id: session.id });
      clearSessionCookie(res);
      throw AppException.unauthorized('Session expired due to inactivity');
    }

    const userRepo = this.dataSource.getRepository(UserEntity);
    const user = await userRepo.findOne({ where: { id: session.userId } });
    if (!user) {
      await sessionRepo.delete({ id: session.id });
      clearSessionCookie(res);
      throw AppException.unauthorized();
    }

    // CR-01 / SEC-01: bump after auth (middleware ran before SessionGuard set req.user)
    await touchSessionActivity(
      session,
      sessionRepo,
      req.method,
      requestPath(req),
    );

    const authUser: AuthUser = {
      id: user.id,
      email: user.email,
      sessionId: session.id,
      csrfSecret: session.csrfSecret,
    };
    (req as Request & { user: AuthUser }).user = authUser;
    return true;
  }
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    secure: cookieSecure(),
    sameSite: 'lax',
    path: '/',
  });
}

export function setSessionCookie(res: Response, sessionId: string): void {
  res.cookie(SESSION_COOKIE, sessionId, {
    httpOnly: true,
    secure: cookieSecure(),
    sameSite: 'lax',
    path: '/',
  });
}

function cookieSecure(): boolean {
  return process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production';
}
