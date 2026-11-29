import type { NotificationDto } from '../types/api';

/** Count notifications that are still unread. */
export function countUnreadNotifications(
  items: ReadonlyArray<Pick<NotificationDto, 'readAt'>>,
): number {
  return items.reduce((count, item) => (item.readAt ? count : count + 1), 0);
}

/**
 * Apply a mark-read / mark-unread result to a notification list.
 * Returns the next list and the derived unread count for badge sync.
 */
export function applyNotificationReadState(
  items: ReadonlyArray<NotificationDto>,
  updated: NotificationDto,
): { items: NotificationDto[]; unreadCount: number } {
  const next = items.map((item) => (item.id === updated.id ? updated : item));
  return {
    items: next,
    unreadCount: countUnreadNotifications(next),
  };
}
