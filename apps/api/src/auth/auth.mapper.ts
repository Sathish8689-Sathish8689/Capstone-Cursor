import {
  AppearanceMode,
  TimeFormat,
  UserEntity,
  UserPreferencesEntity,
} from '@task-management/database';

export function toUserDto(user: UserEntity): {
  id: string;
  email: string;
  displayName: string;
  pictureUrl: string | null;
  version: number;
} {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName ?? '',
    pictureUrl: user.pictureKey
      ? `/uploads/${user.pictureKey.replace(/\\/g, '/')}`
      : null,
    version: user.version,
  };
}

export function toPreferencesDto(prefs: UserPreferencesEntity): {
  appearance: AppearanceMode;
  timeZone: string;
  dateFormat: string;
  timeFormat: TimeFormat;
  muteReminderDue: boolean;
  version: number;
} {
  return {
    appearance: prefs.appearance,
    timeZone: prefs.timeZone,
    dateFormat: prefs.dateFormat,
    timeFormat: prefs.timeFormat,
    muteReminderDue: prefs.muteReminderDue,
    version: prefs.version,
  };
}
