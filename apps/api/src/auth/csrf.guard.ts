import {
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { Request } from 'express';

import { AuthUser } from '../common/decorators/current-user.decorator';
import {
  IS_PUBLIC_KEY,
  SKIP_CSRF_KEY,
} from '../common/decorators/public.decorator';
import { AppException } from '../common/errors/app.exception';
import { CSRF_HEADER } from './auth.constants';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_CSRF_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skip) return true;

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const req = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(req.method.toUpperCase())) return true;

    // Public mutating endpoints that bootstrap auth (login/register/reset)
    // still need CSRF when a session cookie exists; without session, skip.
    const user = (req as Request & { user?: AuthUser }).user;
    if (!user) {
      if (isPublic) return true;
      throw AppException.csrfInvalid();
    }

    const header = req.header(CSRF_HEADER);
    if (!header || !verifyCsrfToken(user.csrfSecret, header)) {
      throw AppException.csrfInvalid();
    }
    return true;
  }
}

export function issueCsrfToken(csrfSecret: string): string {
  const nonce = createHmac('sha256', csrfSecret)
    .update('csrf')
    .digest('hex')
    .slice(0, 32);
  const sig = createHmac('sha256', csrfSecret).update(nonce).digest('hex');
  return `${nonce}.${sig}`;
}

export function verifyCsrfToken(csrfSecret: string, token: string): boolean {
  const [nonce, sig] = token.split('.');
  if (!nonce || !sig) return false;
  const expected = createHmac('sha256', csrfSecret).update(nonce).digest('hex');
  try {
    return timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  } catch {
    return false;
  }
}
