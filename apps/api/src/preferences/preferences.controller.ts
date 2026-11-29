import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';

import { CsrfGuard } from '../auth/csrf.guard';
import { SessionGuard } from '../auth/session.guard';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { DatabaseConfiguredGuard } from '../common/database/database.guard';
import { UpdatePreferencesDto } from './dto/preferences.dto';
import { PreferencesService } from './preferences.service';

@Controller('preferences')
@UseGuards(DatabaseConfiguredGuard, SessionGuard, CsrfGuard)
export class PreferencesController {
  constructor(private readonly preferences: PreferencesService) {}

  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.preferences.get(user.id);
  }

  @Put()
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdatePreferencesDto) {
    return this.preferences.update(user.id, dto);
  }
}
