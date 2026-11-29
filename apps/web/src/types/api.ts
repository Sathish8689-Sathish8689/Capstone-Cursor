export type Appearance = 'system' | 'light' | 'dark';
export type DateFormat = 'DD/MM/YYYY' | 'MM/DD/YYYY';
export type TimeFormat = '12-hour' | '24-hour';
export type TaskStatus = 'pending' | 'completed';
export type Priority = 'high' | 'medium' | 'low';
export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';
export type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type ReminderStatus = 'pending' | 'cancelled' | 'delivered';
export type DueFilter = 'overdue' | 'today' | 'next7' | 'none' | 'custom';
export type SortField = 'due' | 'status' | 'priority' | 'category';
export type SortOrder = 'asc' | 'desc';
export type DeleteScope = 'this' | 'this_and_future';
export type EditScope = 'this' | 'this_and_future';

export interface UserDto {
  id: string;
  email: string;
  displayName: string;
  pictureUrl: string | null;
  version: number;
}

export interface PreferencesDto {
  appearance: Appearance;
  timeZone: string;
  dateFormat: DateFormat;
  timeFormat: TimeFormat;
  muteReminderDue: boolean;
  version: number;
}

export interface AuthSessionDto {
  user: UserDto;
  csrfToken: string;
  preferences: PreferencesDto;
}

export interface MeResponse {
  user: UserDto;
  preferences: PreferencesDto;
}

export interface CategoryDto {
  id: string;
  name: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface SubtaskDto {
  id: string | null;
  title: string;
  description: string | null;
  completed: boolean;
  dueDate: string | null;
  dueTime: string | null;
  sortOrder: number;
}

export interface ChecklistItemDto {
  id: string | null;
  text: string;
  completed: boolean;
  sortOrder: number;
}

export interface ReminderDto {
  id: string;
  remindAt: string;
  offsetFromDueMinutes: number;
  status: ReminderStatus;
}

export interface ReminderWrite {
  id: string | null;
  remindAt: string;
}

export interface RecurrenceDto {
  frequency: RecurrenceFrequency;
  interval: number;
  weekdays: Weekday[] | null;
  endDate: string | null;
  seriesId?: string;
  occurrenceKey?: string;
}

export interface TaskDto {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: Priority;
  categoryId: string | null;
  categoryName: string | null;
  dueDate: string | null;
  dueTime: string | null;
  archived: boolean;
  recurrence: RecurrenceDto | null;
  subtasks: SubtaskDto[];
  checklistItems: ChecklistItemDto[];
  reminders: ReminderDto[];
  version: number;
  createdAt: string;
  updatedAt: string;
  isOverdue: boolean;
  remindersRemovedOnSave?: boolean;
  remindersRemovedMessage?: string | null;
}

export interface TaskListResponse {
  items: TaskDto[];
  page: { total: number; limit: number; offset: number };
}

export interface DashboardDto {
  totalActive: number;
  pending: number;
  completed: number;
  overdue: number;
  upcoming: number;
  completionPercent: number;
}

export interface NotificationDto {
  id: string;
  type: 'reminder_due' | 'overdue';
  taskId: string | null;
  title: string;
  createdAt: string;
  readAt: string | null;
}

export interface FieldError {
  field: string;
  code: string;
  message: string;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  fields?: FieldError[];
  latest?: unknown;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: FieldError[];
  readonly latest: unknown;

  constructor(status: number, body: ApiErrorBody) {
    super(body.message || `Request failed (${status})`);
    this.name = 'ApiError';
    this.status = status;
    this.code = body.code;
    this.fields = body.fields ?? [];
    this.latest = body.latest;
  }

  get isConflict(): boolean {
    return this.status === 409 || this.code === 'VERSION_CONFLICT';
  }

  get isUnauthorized(): boolean {
    return this.status === 401 || this.code === 'UNAUTHORIZED';
  }
}

export interface TaskListQuery {
  q?: string;
  status?: TaskStatus[];
  priority?: Priority[];
  categoryId?: string[];
  uncategorized?: boolean;
  due?: DueFilter;
  dueFrom?: string;
  dueTo?: string;
  sort?: SortField;
  order?: SortOrder;
  archived?: boolean;
  view?: 'summary' | 'full';
  limit?: number;
  offset?: number;
}

export interface TaskWritePayload {
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: Priority;
  categoryId?: string | null;
  dueDate?: string | null;
  dueTime?: string | null;
  recurrence?: Omit<RecurrenceDto, 'seriesId' | 'occurrenceKey'> | null;
  subtasks?: SubtaskDto[];
  checklistItems?: ChecklistItemDto[];
  reminders?: ReminderWrite[];
  version?: number;
  editScope?: EditScope;
}
