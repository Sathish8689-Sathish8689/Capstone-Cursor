import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { CategoryEntity } from './category.entity';
import { NotificationEntity } from './notification.entity';
import { SessionEntity } from './session.entity';
import { TaskEntity } from './task.entity';
import { UserPreferencesEntity } from './user-preferences.entity';

@Entity({ name: 'users' })
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 320, unique: true })
  email!: string;

  @Column({ name: 'password_hash', type: 'text' })
  passwordHash!: string;

  @Column({ name: 'display_name', type: 'varchar', length: 100, nullable: true })
  displayName!: string | null;

  @Column({ name: 'picture_key', type: 'varchar', length: 512, nullable: true })
  pictureKey!: string | null;

  @Column({ type: 'int', default: 1 })
  version!: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToOne(() => UserPreferencesEntity, (prefs) => prefs.user)
  preferences?: UserPreferencesEntity;

  @OneToMany(() => SessionEntity, (session) => session.user)
  sessions?: SessionEntity[];

  @OneToMany(() => CategoryEntity, (category) => category.owner)
  categories?: CategoryEntity[];

  @OneToMany(() => TaskEntity, (task) => task.owner)
  tasks?: TaskEntity[];

  @OneToMany(() => NotificationEntity, (notification) => notification.user)
  notifications?: NotificationEntity[];
}
