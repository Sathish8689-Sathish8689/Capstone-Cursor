import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  SseOutboxEntity,
  UserEntity,
} from '@task-management/database';
import { checkVersion } from '@task-management/domain';
import * as argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';

import { AuthService } from '../auth/auth.service';
import { toUserDto } from '../auth/auth.mapper';
import { assertDatabaseConfigured } from '../common/database/database.guard';
import { AppException } from '../common/errors/app.exception';
import { STORAGE_PORT, StoragePort } from '../storage/storage.port';
import { DeleteAccountDto, UpdateProfileDto } from '../auth/dto/auth.dto';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BYTES = 2 * 1024 * 1024;

@Injectable()
export class ProfileService {
  constructor(
    @Inject('DATABASE_CONFIGURED')
    private readonly databaseConfigured: boolean,
    @Inject(STORAGE_PORT) private readonly storage: StoragePort,
    private readonly authService: AuthService,
    @Optional() private readonly dataSource?: DataSource,
  ) {}

  private ds(): DataSource {
    assertDatabaseConfigured(this.databaseConfigured);
    if (!this.dataSource) throw AppException.databaseUnavailable();
    return this.dataSource;
  }

  async get(userId: string) {
    const user = await this.require(userId);
    return toUserDto(user);
  }

  async update(userId: string, dto: UpdateProfileDto) {
    const user = await this.require(userId);
    const check = checkVersion(user.version, dto.version);
    if (!check.ok) {
      if (check.reason === 'missing') {
        throw AppException.validation('version is required');
      }
      throw AppException.versionConflict(toUserDto(user));
    }
    return this.ds().transaction(async (manager) => {
      user.displayName = dto.displayName;
      user.version += 1;
      await manager.save(user);
      const payload = toUserDto(user);
      await manager.save(
        manager.create(SseOutboxEntity, {
          userId,
          eventType: 'profile.updated',
          payload: payload as unknown as Record<string, unknown>,
        }),
      );
      return payload;
    });
  }

  async uploadPicture(
    userId: string,
    file: Express.Multer.File | undefined,
  ) {
    if (!file) {
      throw AppException.validation('file is required', [
        { field: 'file', code: 'REQUIRED', message: 'file is required' },
      ]);
    }
    if (!ALLOWED_MIME.has(file.mimetype)) {
      throw AppException.validation('Only JPG, PNG, or WebP allowed');
    }
    if (file.size > MAX_BYTES) {
      throw AppException.validation('Picture must be ≤ 2 MB');
    }
    const user = await this.require(userId);
    const ext =
      file.mimetype === 'image/png'
        ? 'png'
        : file.mimetype === 'image/webp'
          ? 'webp'
          : 'jpg';
    const key = `profiles/${userId}/${randomUUID()}.${ext}`;
    if (user.pictureKey) {
      await this.storage.deleteObject(user.pictureKey);
    }
    await this.storage.putObject(key, file.buffer, file.mimetype);
    return this.ds().transaction(async (manager) => {
      user.pictureKey = key;
      user.version += 1;
      await manager.save(user);
      const payload = toUserDto(user);
      await manager.save(
        manager.create(SseOutboxEntity, {
          userId,
          eventType: 'profile.updated',
          payload: payload as unknown as Record<string, unknown>,
        }),
      );
      return payload;
    });
  }

  async deleteAccount(userId: string, dto: DeleteAccountDto): Promise<void> {
    if (!dto.confirm) {
      throw AppException.validation('confirm must be true');
    }
    if (!this.authService.consumeReauthToken(dto.reauthToken, userId)) {
      throw AppException.forbidden('Valid reauthentication required');
    }
    const user = await this.require(userId);
    if (user.email.toLowerCase() !== dto.email.toLowerCase()) {
      throw AppException.unauthorized('Email mismatch');
    }
    const ok = await argon2.verify(user.passwordHash, dto.password);
    if (!ok) throw AppException.unauthorized('Invalid credentials');

    if (user.pictureKey) {
      await this.storage.deleteObject(user.pictureKey);
    }
    // Cascade deletes related rows via FK
    await this.ds().getRepository(UserEntity).delete({ id: userId });
  }

  private async require(userId: string): Promise<UserEntity> {
    const user = await this.ds()
      .getRepository(UserEntity)
      .findOne({ where: { id: userId } });
    if (!user) throw AppException.notFound('User not found');
    return user;
  }
}
