import { Inject, Injectable, Optional } from '@nestjs/common';
import { IsBoolean } from 'class-validator';
import { NotificationEntity } from '@task-management/database';
import { DataSource } from 'typeorm';

import { assertDatabaseConfigured } from '../common/database/database.guard';
import { AppException } from '../common/errors/app.exception';

export class MarkReadDto {
  @IsBoolean()
  read!: boolean;
}

export type NotificationDto = {
  id: string;
  type: string;
  taskId: string | null;
  title: string;
  createdAt: string;
  readAt: string | null;
};

@Injectable()
export class NotificationsService {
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

  toDto(n: NotificationEntity): NotificationDto {
    const taskTitle = n.task?.title?.trim();
    const base = n.type === 'overdue' ? 'Task overdue' : 'Reminder due';
    return {
      id: n.id,
      type: n.type,
      taskId: n.taskId,
      title: taskTitle ? `${base}: ${taskTitle}` : base,
      createdAt: n.createdAt.toISOString(),
      readAt: n.readAt ? n.readAt.toISOString() : null,
    };
  }

  async list(userId: string): Promise<{ items: NotificationDto[] }> {
    const rows = await this.ds()
      .getRepository(NotificationEntity)
      .find({
        where: { userId },
        relations: { task: true },
        order: { createdAt: 'DESC' },
        take: 100,
      });
    return { items: rows.map((r) => this.toDto(r)) };
  }

  async markRead(
    userId: string,
    id: string,
    dto: MarkReadDto,
  ): Promise<NotificationDto> {
    const row = await this.ds()
      .getRepository(NotificationEntity)
      .findOne({ where: { id, userId }, relations: { task: true } });
    if (!row) throw AppException.notFound('Notification not found');
    row.readAt = dto.read ? new Date() : null;
    await this.ds().getRepository(NotificationEntity).save(row);
    return this.toDto(row);
  }
}
