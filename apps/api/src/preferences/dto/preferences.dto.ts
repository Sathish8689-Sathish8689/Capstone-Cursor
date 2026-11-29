import { IsBoolean, IsIn, IsInt, IsString, MinLength } from 'class-validator';

export class UpdatePreferencesDto {
  @IsInt()
  version!: number;

  @IsIn(['system', 'light', 'dark'])
  appearance!: 'system' | 'light' | 'dark';

  @IsString()
  @MinLength(1)
  timeZone!: string;

  @IsIn(['DD/MM/YYYY', 'MM/DD/YYYY'])
  dateFormat!: string;

  @IsIn(['12-hour', '24-hour'])
  timeFormat!: '12-hour' | '24-hour';

  @IsBoolean()
  muteReminderDue!: boolean;
}
