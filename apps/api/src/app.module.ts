import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

import { AuthModule } from './auth/auth.module';
import { CategoriesModule } from './categories/categories.module';
import { AppExceptionFilter } from './common/filters/app-exception.filter';
import { SessionActivityMiddleware } from './common/middleware/session-activity.middleware';
import { DashboardModule } from './dashboard/dashboard.module';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { MailModule } from './mail/mail.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PreferencesModule } from './preferences/preferences.module';
import { ProfileModule } from './profile/profile.module';
import { SseModule } from './sse/sse.module';
import { StorageModule } from './storage/storage.module';
import { TasksModule } from './tasks/tasks.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 120,
      },
    ]),
    DatabaseModule.forRoot(),
    MailModule,
    StorageModule,
    HealthModule,
    AuthModule,
    CategoriesModule,
    TasksModule,
    DashboardModule,
    PreferencesModule,
    ProfileModule,
    NotificationsModule,
    SseModule,
  ],
  providers: [
    SessionActivityMiddleware,
    { provide: APP_FILTER, useClass: AppExceptionFilter },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(SessionActivityMiddleware).forRoutes('{*path}');
  }
}
