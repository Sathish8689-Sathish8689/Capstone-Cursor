import { Inject, Injectable, Optional } from '@nestjs/common';
import { TaskEntity, UserPreferencesEntity } from '@task-management/database';
import {
  addCivilDays,
  computeDashboardAggregates,
  isOverdue,
} from '@task-management/domain';
import { DataSource } from 'typeorm';

import { assertDatabaseConfigured } from '../common/database/database.guard';
import { AppException } from '../common/errors/app.exception';

@Injectable()
export class DashboardService {
  constructor(
    @Inject('DATABASE_CONFIGURED')
    private readonly databaseConfigured: boolean,
    @Optional() private readonly dataSource?: DataSource,
  ) {}

  async get(ownerId: string) {
    assertDatabaseConfigured(this.databaseConfigured);
    if (!this.dataSource) throw AppException.databaseUnavailable();

    const prefs = await this.dataSource
      .getRepository(UserPreferencesEntity)
      .findOne({ where: { userId: ownerId } });
    const timeZone = prefs?.timeZone ?? 'UTC';
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());

    const tasks = await this.dataSource.getRepository(TaskEntity).find({
      where: { ownerId },
    });

    return computeDashboardAggregates(
      tasks.map((t) => ({
        status: t.status,
        archived: t.archived,
        dueDate: t.dueDate,
        isOverdue: isOverdue({
          dueDate: t.dueDate,
          dueTime: t.dueTime ? t.dueTime.slice(0, 5) : null,
          timeZone,
          status: t.status,
          archived: t.archived,
        }),
      })),
      today,
      addCivilDays(today, 7),
    );
  }
}
