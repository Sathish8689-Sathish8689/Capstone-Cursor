import { Controller, Get, UseGuards } from '@nestjs/common';

import { CsrfGuard } from '../auth/csrf.guard';
import { SessionGuard } from '../auth/session.guard';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { DatabaseConfiguredGuard } from '../common/database/database.guard';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
@UseGuards(DatabaseConfiguredGuard, SessionGuard, CsrfGuard)
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.dashboard.get(user.id);
  }
}
