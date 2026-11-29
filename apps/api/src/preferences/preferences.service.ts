import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  AppearanceMode,
  SseOutboxEntity,
  TimeFormat,
  UserPreferencesEntity,
} from '@task-management/database';
import { checkVersion } from '@task-management/domain';
import { DataSource } from 'typeorm';

import { toPreferencesDto } from '../auth/auth.mapper';
import { assertDatabaseConfigured } from '../common/database/database.guard';
import { AppException } from '../common/errors/app.exception';
import { UpdatePreferencesDto } from './dto/preferences.dto';

@Injectable()
export class PreferencesService {
  constructor(
    @Inject('DATABASE_CONFIGURED')
    private readonly databaseConfigured: boolean,
    @Optional() private readonly dataSource?: DataSource,
  ) {}

  private ds(): DataSource {
    assertDatabaseConfigured(this.databaseConfigured);
    if (!this.dataSource) throw AppException.databaseUnavailable();
    return this.dataSource;
  }

  async get(userId: string) {
    const prefs = await this.require(userId);
    return toPreferencesDto(prefs);
  }

  async update(userId: string, dto: UpdatePreferencesDto) {
    const prefs = await this.require(userId);
    const check = checkVersion(prefs.version, dto.version);
    if (!check.ok) {
      if (check.reason === 'missing') {
        throw AppException.validation('version is required');
      }
      throw AppException.versionConflict(toPreferencesDto(prefs));
    }
    return this.ds().transaction(async (manager) => {
      prefs.appearance = dto.appearance as AppearanceMode;
      prefs.timeZone = dto.timeZone;
      prefs.dateFormat = dto.dateFormat;
      prefs.timeFormat = dto.timeFormat as TimeFormat;
      prefs.muteReminderDue = dto.muteReminderDue;
      prefs.version += 1;
      await manager.save(prefs);
      const payload = toPreferencesDto(prefs);
      await manager.save(
        manager.create(SseOutboxEntity, {
          userId,
          eventType: 'preference.updated',
          payload: payload as unknown as Record<string, unknown>,
        }),
      );
      return payload;
    });
  }

  private async require(userId: string): Promise<UserPreferencesEntity> {
    const prefs = await this.ds()
      .getRepository(UserPreferencesEntity)
      .findOne({ where: { userId } });
    if (!prefs) throw AppException.notFound('Preferences not found');
    return prefs;
  }
}
