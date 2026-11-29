import type { NotificationDto } from '../types/api';
import { apiRequest, ensureCsrf } from './client';

export async function listNotifications(): Promise<{ items: NotificationDto[] }> {
  return apiRequest<{ items: NotificationDto[] }>('/api/notifications');
}

export async function markNotificationRead(
  id: string,
  read: boolean,
): Promise<NotificationDto> {
  await ensureCsrf();
  return apiRequest<NotificationDto>(`/api/notifications/${id}/read`, {
    method: 'PATCH',
    body: { read },
  });
}
