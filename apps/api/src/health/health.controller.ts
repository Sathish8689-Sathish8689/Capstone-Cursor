import { Controller, Get, Inject, Optional } from '@nestjs/common';

import { Public } from '../common/decorators/public.decorator';

@Controller('health')
export class HealthController {
  constructor(
    @Optional()
    @Inject('DATABASE_CONFIGURED')
    private readonly databaseConfigured: boolean | undefined,
  ) {}

  @Public()
  @Get()
  check(): {
    status: string;
    service: string;
    database: 'configured' | 'not_configured';
  } {
    return {
      status: 'ok',
      service: 'api',
      database: this.databaseConfigured === true ? 'configured' : 'not_configured',
    };
  }
}
