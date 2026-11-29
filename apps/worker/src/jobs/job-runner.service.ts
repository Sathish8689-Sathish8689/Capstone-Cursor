import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import {
  JobRunEntity,
  JobRunStatus,
  resolveSqliteDatabasePath,
} from '@task-management/database';
import { DataSource } from 'typeorm';

import { MaterializeJob } from './materialize.job';
import { OverdueJob } from './overdue.job';
import { ReminderDueJob } from './reminder-due.job';

const TICK_MS = 15_000;
const RECLAIM_MS = 5 * 60 * 1000;

@Injectable()
export class JobRunnerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(JobRunnerService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    @Inject('DATABASE_CONFIGURED')
    private readonly databaseConfigured: boolean,
    private readonly materialize: MaterializeJob,
    private readonly reminderDue: ReminderDueJob,
    private readonly overdue: OverdueJob,
    @Optional() private readonly dataSource?: DataSource,
  ) {}

  onModuleInit(): void {
    this.logger.log(
      this.databaseConfigured
        ? `Worker tick started (15s) database=${resolveSqliteDatabasePath()}`
        : 'Worker idle — database is not configured',
    );
    this.timer = setInterval(() => {
      void this.tick();
    }, TICK_MS);
    void this.tick();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick(): Promise<void> {
    if (!this.databaseConfigured || !this.dataSource) {
      this.logger.debug('Tick skipped (no database)');
      return;
    }
    try {
      await this.reclaimStale();
      await this.runOnce('materialize', 'global', () =>
        this.materialize.run(this.dataSource!),
      );
      await this.runOnce('reminder_due', 'global', () =>
        this.reminderDue.run(this.dataSource!),
      );
      await this.runOnce('overdue', 'global', () =>
        this.overdue.run(this.dataSource!),
      );
    } catch (err) {
      this.logger.warn(
        `Tick failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private async reclaimStale(): Promise<void> {
    if (!this.dataSource) return;
    const cutoff = new Date(Date.now() - RECLAIM_MS);
    await this.dataSource
      .createQueryBuilder()
      .update(JobRunEntity)
      .set({ status: JobRunStatus.Pending })
      .where('status = :status', { status: JobRunStatus.Running })
      .andWhere('created_at < :cutoff', { cutoff })
      .execute();
  }

  private async runOnce(
    jobType: string,
    partitionKey: string,
    fn: () => Promise<void>,
  ): Promise<void> {
    if (!this.dataSource) return;
    const runKey = new Date().toISOString().slice(0, 16); // minute bucket
    const repo = this.dataSource.getRepository(JobRunEntity);
    const existing = await repo.findOne({
      where: { jobType, partitionKey, runKey },
    });
    if (existing && existing.status === JobRunStatus.Completed) {
      return;
    }
    let row = existing;
    if (!row) {
      row = repo.create({
        jobType,
        partitionKey,
        runKey,
        status: JobRunStatus.Running,
      });
      try {
        await repo.save(row);
      } catch {
        return; // unique race
      }
    } else {
      row.status = JobRunStatus.Running;
      await repo.save(row);
    }
    try {
      await fn();
      row.status = JobRunStatus.Completed;
      row.completedAt = new Date();
      await repo.save(row);
    } catch (err) {
      row.status = JobRunStatus.Failed;
      await repo.save(row);
      throw err;
    }
  }
}
