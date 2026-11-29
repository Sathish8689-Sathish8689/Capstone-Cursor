import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

import { JobRunStatus } from '../enums';

@Entity({ name: 'job_runs' })
@Unique('uq_job_runs_ledger', ['jobType', 'partitionKey', 'runKey'])
export class JobRunEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'job_type', type: 'varchar', length: 64 })
  jobType!: string;

  @Column({ name: 'partition_key', type: 'varchar', length: 256 })
  partitionKey!: string;

  @Column({ name: 'run_key', type: 'varchar', length: 256 })
  runKey!: string;

  @Column({ type: 'varchar', length: 16, default: JobRunStatus.Pending })
  status!: JobRunStatus;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
