import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SseOutboxEntity, UserEntity } from '@task-management/database';

import { AuthModule } from '../auth/auth.module';
import { ProfileController } from './profile.controller';
import { ProfileService } from './profile.service';

const dbConfigured = !!process.env.DATABASE_URL?.trim();

@Module({
  imports: [
    AuthModule,
    ...(dbConfigured
      ? [TypeOrmModule.forFeature([UserEntity, SseOutboxEntity])]
      : []),
  ],
  controllers: [ProfileController],
  providers: [ProfileService],
})
export class ProfileModule {}
