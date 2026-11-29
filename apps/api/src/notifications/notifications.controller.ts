import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';

import { CsrfGuard } from '../auth/csrf.guard';
import { SessionGuard } from '../auth/session.guard';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { DatabaseConfiguredGuard } from '../common/database/database.guard';
import {
  MarkReadDto,
  NotificationsService,
} from './notifications.service';

@Controller('notifications')
@UseGuards(DatabaseConfiguredGuard, SessionGuard, CsrfGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.notifications.list(user.id);
  }

  @Patch(':id/read')
  markRead(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: MarkReadDto,
  ) {
    return this.notifications.markRead(user.id, id, dto);
  }
}
