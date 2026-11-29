import { CanActivate, Inject, Injectable } from '@nestjs/common';

import { AppException } from '../errors/app.exception';

@Injectable()
export class DatabaseConfiguredGuard implements CanActivate {
  constructor(
    @Inject('DATABASE_CONFIGURED')
    private readonly databaseConfigured: boolean,
  ) {}

  canActivate(): boolean {
    if (!this.databaseConfigured) {
      throw AppException.databaseUnavailable();
    }
    return true;
  }
}

export function assertDatabaseConfigured(configured: boolean): void {
  if (!configured) {
    throw AppException.databaseUnavailable();
  }
}
