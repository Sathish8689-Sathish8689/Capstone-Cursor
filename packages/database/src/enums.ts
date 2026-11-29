/** Domain enums aligned with architecture §6 / impl-plan DTOs. */

export enum AppearanceMode {
  System = 'system',
  Light = 'light',
  Dark = 'dark',
}

export enum TimeFormat {
  TwelveHour = '12-hour',
  TwentyFourHour = '24-hour',
}

export enum TaskStatus {
  Pending = 'pending',
  Completed = 'completed',
}

export enum TaskPriority {
  Low = 'low',
  Medium = 'medium',
  High = 'high',
}

export enum RecurrenceFrequency {
  Daily = 'daily',
  Weekly = 'weekly',
  Monthly = 'monthly',
  Yearly = 'yearly',
}

export enum ReminderStatus {
  Pending = 'pending',
  Cancelled = 'cancelled',
  Delivered = 'delivered',
}

export enum NotificationType {
  ReminderDue = 'reminder_due',
  Overdue = 'overdue',
}

export enum AuthTokenPurpose {
  PasswordReset = 'reset',
  EmailChange = 'email_change',
}

export enum JobRunStatus {
  Pending = 'pending',
  Running = 'running',
  Completed = 'completed',
  Failed = 'failed',
}
