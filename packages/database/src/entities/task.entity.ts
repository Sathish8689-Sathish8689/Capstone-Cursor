import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { RecurrenceFrequency, TaskPriority, TaskStatus } from '../enums';
import { CategoryEntity } from './category.entity';
import { ChecklistItemEntity } from './checklist-item.entity';
import { ReminderEntity } from './reminder.entity';
import { SubtaskEntity } from './subtask.entity';
import { UserEntity } from './user.entity';

@Entity({ name: 'tasks' })
export class TaskEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'owner_id', type: 'uuid' })
  ownerId!: string;

  @ManyToOne(() => UserEntity, (user) => user.tasks, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'owner_id' })
  owner!: UserEntity;

  @Column({ type: 'varchar', length: 200 })
  title!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ type: 'varchar', length: 16, default: TaskStatus.Pending })
  status!: TaskStatus;

  @Column({ type: 'varchar', length: 16, default: TaskPriority.Medium })
  priority!: TaskPriority;

  @Column({ name: 'category_id', type: 'uuid', nullable: true })
  categoryId!: string | null;

  @ManyToOne(() => CategoryEntity, (category) => category.tasks, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  @JoinColumn({ name: 'category_id' })
  category!: CategoryEntity | null;

  @Column({ name: 'due_date', type: 'date', nullable: true })
  dueDate!: string | null;

  @Column({ name: 'due_time', type: 'time', nullable: true })
  dueTime!: string | null;

  @Column({ type: 'boolean', default: false })
  archived!: boolean;

  @Column({
    name: 'recurrence_frequency',
    type: 'varchar',
    length: 16,
    nullable: true,
  })
  recurrenceFrequency!: RecurrenceFrequency | null;

  @Column({ name: 'recurrence_interval', type: 'int', nullable: true })
  recurrenceInterval!: number | null;

  /** Weekday ordinals with Monday = 1 (architecture BR-24). Stored as JSON text on SQLite. */
  @Column({ name: 'recurrence_weekdays', type: 'simple-json', nullable: true })
  recurrenceWeekdays!: number[] | null;

  @Column({ name: 'recurrence_end_date', type: 'date', nullable: true })
  recurrenceEndDate!: string | null;

  @Column({ name: 'series_id', type: 'uuid', nullable: true })
  seriesId!: string | null;

  @Column({ name: 'occurrence_key', type: 'text', nullable: true })
  occurrenceKey!: string | null;

  @Column({ type: 'int', default: 1 })
  version!: number;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt!: Date;

  @OneToMany(() => SubtaskEntity, (subtask) => subtask.task)
  subtasks?: SubtaskEntity[];

  @OneToMany(() => ChecklistItemEntity, (item) => item.task)
  checklistItems?: ChecklistItemEntity[];

  @OneToMany(() => ReminderEntity, (reminder) => reminder.task)
  reminders?: ReminderEntity[];
}
