import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from 'typeorm';

import { AppearanceMode, TimeFormat } from '../enums';
import { UserEntity } from './user.entity';

@Entity({ name: 'user_preferences' })
export class UserPreferencesEntity {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @OneToOne(() => UserEntity, (user) => user.preferences, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: UserEntity;

  @Column({
    type: 'varchar',
    length: 16,
    default: AppearanceMode.System,
  })
  appearance!: AppearanceMode;

  @Column({ name: 'time_zone', type: 'varchar', length: 64 })
  timeZone!: string;

  @Column({ name: 'date_format', type: 'varchar', length: 32, default: 'DD/MM/YYYY' })
  dateFormat!: string;

  @Column({
    name: 'time_format',
    type: 'varchar',
    length: 16,
    default: TimeFormat.TwelveHour,
  })
  timeFormat!: TimeFormat;

  @Column({ name: 'mute_reminder_due', type: 'boolean', default: false })
  muteReminderDue!: boolean;

  @Column({ type: 'int', default: 1 })
  version!: number;
}
