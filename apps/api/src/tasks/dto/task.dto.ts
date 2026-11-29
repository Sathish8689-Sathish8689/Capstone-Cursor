import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class SubtaskWriteDto {
  @IsOptional()
  @IsUUID()
  id?: string | null;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsBoolean()
  completed?: boolean;

  @IsOptional()
  @IsString()
  dueDate?: string | null;

  @IsOptional()
  @IsString()
  dueTime?: string | null;

  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class ChecklistWriteDto {
  @IsOptional()
  @IsUUID()
  id?: string | null;

  @IsString()
  @MinLength(1)
  @MaxLength(500)
  text!: string;

  @IsOptional()
  @IsBoolean()
  completed?: boolean;

  @IsOptional()
  @IsInt()
  sortOrder?: number;
}

export class ReminderWriteDto {
  @IsOptional()
  @IsUUID()
  id?: string | null;

  @IsString()
  remindAt!: string;
}

export class RecurrenceWriteDto {
  @IsIn(['daily', 'weekly', 'monthly', 'yearly'])
  frequency!: 'daily' | 'weekly' | 'monthly' | 'yearly';

  @IsOptional()
  @IsInt()
  @Min(1)
  interval?: number;

  @IsOptional()
  weekdays?: Array<'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'> | null;

  @IsOptional()
  @IsString()
  endDate?: string | null;
}

export class CreateTaskDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsIn(['pending', 'completed'])
  status?: 'pending' | 'completed';

  @IsOptional()
  @IsIn(['high', 'medium', 'low'])
  priority?: 'high' | 'medium' | 'low';

  @IsOptional()
  @IsUUID()
  categoryId?: string | null;

  @IsOptional()
  @IsString()
  dueDate?: string | null;

  @IsOptional()
  @IsString()
  dueTime?: string | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => RecurrenceWriteDto)
  recurrence?: RecurrenceWriteDto | null;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SubtaskWriteDto)
  subtasks?: SubtaskWriteDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChecklistWriteDto)
  checklistItems?: ChecklistWriteDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReminderWriteDto)
  reminders?: ReminderWriteDto[];
}

export class UpdateTaskDto extends CreateTaskDto {
  @IsInt()
  version!: number;

  @IsOptional()
  @IsIn(['this', 'this_and_future'])
  editScope?: 'this' | 'this_and_future';
}

export class DeleteTaskDto {
  @IsInt()
  version!: number;

  @IsOptional()
  @IsIn(['this', 'this_and_future'])
  deleteScope?: 'this' | 'this_and_future';
}

export class TaskActionDto {
  @IsInt()
  version!: number;
}
