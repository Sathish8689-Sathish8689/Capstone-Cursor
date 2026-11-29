import type {
  CategoryDto,
  DashboardDto,
  DeleteScope,
  TaskDto,
  TaskListQuery,
  TaskListResponse,
  TaskWritePayload,
} from '../types/api';
import { buildTaskListParams } from '../lib/taskFilters';
import { apiRequest, ensureCsrf } from './client';

export async function listTasks(query: TaskListQuery = {}): Promise<TaskListResponse> {
  const params = buildTaskListParams(query);
  return apiRequest<TaskListResponse>(`/api/tasks?${params.toString()}`);
}

export async function getTask(id: string): Promise<TaskDto> {
  return apiRequest<TaskDto>(`/api/tasks/${id}`);
}

export async function createTask(body: TaskWritePayload): Promise<TaskDto> {
  await ensureCsrf();
  return apiRequest<TaskDto>('/api/tasks', { method: 'POST', body });
}

export async function updateTask(
  id: string,
  body: TaskWritePayload,
  opts?: { suppressConflictUi?: boolean },
): Promise<TaskDto> {
  await ensureCsrf();
  return apiRequest<TaskDto>(`/api/tasks/${id}`, {
    method: 'PUT',
    body,
    suppressConflictUi: opts?.suppressConflictUi,
  });
}

export async function deleteTask(
  id: string,
  body: { version: number; deleteScope?: DeleteScope },
): Promise<void> {
  await ensureCsrf();
  await apiRequest<void>(`/api/tasks/${id}`, { method: 'DELETE', body });
}

async function taskAction(
  id: string,
  action: 'complete' | 'pending' | 'archive' | 'restore',
  version: number,
): Promise<TaskDto> {
  await ensureCsrf();
  return apiRequest<TaskDto>(`/api/tasks/${id}/${action}`, {
    method: 'POST',
    body: { version },
  });
}

export const completeTask = (id: string, version: number): Promise<TaskDto> =>
  taskAction(id, 'complete', version);
export const pendingTask = (id: string, version: number): Promise<TaskDto> =>
  taskAction(id, 'pending', version);
export const archiveTask = (id: string, version: number): Promise<TaskDto> =>
  taskAction(id, 'archive', version);
export const restoreTask = (id: string, version: number): Promise<TaskDto> =>
  taskAction(id, 'restore', version);

export async function getDashboard(): Promise<DashboardDto> {
  return apiRequest<DashboardDto>('/api/dashboard');
}

export async function listCategories(): Promise<{ items: CategoryDto[] }> {
  return apiRequest<{ items: CategoryDto[] }>('/api/categories');
}
