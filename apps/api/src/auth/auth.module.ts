import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  AuthTokenEntity,
  SessionEntity,
  UserEntity,
  UserPreferencesEntity,
} from '@task-management/database';

import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { CsrfGuard } from './csrf.guard';
import { SessionGuard } from './session.guard';

const dbConfigured = !!process.env.DATABASE_URL?.trim();

@Module({
  imports: dbConfigured
    ? [
        TypeOrmModule.forFeature([
          UserEntity,
          SessionEntity,
          UserPreferencesEntity,
          AuthTokenEntity,
        ]),
      ]
    : [],
  controllers: [AuthController],
  providers: [AuthService, SessionGuard, CsrfGuard],
  exports: [AuthService, SessionGuard, CsrfGuard],
})
export class AuthModule {}
