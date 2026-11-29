import { describe, expect, it } from 'vitest';
import {
  applyNotificationReadState,
  countUnreadNotifications,
} from './notifications';
import type { NotificationDto } from '../types/api';

function note(
  id: string,
  readAt: string | null,
): NotificationDto {
  return {
    id,
    type: 'reminder_due',
    taskId: 'task-1',
    title: `Reminder due: ${id}`,
    createdAt: '2026-11-29T14:17:00.000Z',
    readAt,
  };
}

describe('countUnreadNotifications', () => {
  it('returns 0 for an empty list', () => {
    expect(countUnreadNotifications([])).toBe(0);
  });

  it('counts only notifications without readAt', () => {
    expect(
      countUnreadNotifications([
        note('a', null),
        note('b', '2026-11-29T14:20:00.000Z'),
        note('c', null),
      ]),
    ).toBe(2);
  });
});

describe('applyNotificationReadState', () => {
  it('updates the matching notification and drops the unread badge count immediately', () => {
    const items = [note('a', null), note('b', null)];
    const updated = note('a', '2026-11-29T14:20:00.000Z');

    const result = applyNotificationReadState(items, updated);

    expect(result.items).toEqual([updated, note('b', null)]);
    expect(result.unreadCount).toBe(1);
  });

  it('clears the badge when the last unread notification is marked read', () => {
    const items = [note('only', null)];
    const updated = note('only', '2026-11-29T14:20:00.000Z');

    const result = applyNotificationReadState(items, updated);

    expect(result.unreadCount).toBe(0);
    expect(result.items[0]?.readAt).toBe('2026-11-29T14:20:00.000Z');
  });

  it('restores unread count when a notification is marked unread again', () => {
    const items = [note('a', '2026-11-29T14:20:00.000Z')];
    const updated = note('a', null);

    const result = applyNotificationReadState(items, updated);

    expect(result.unreadCount).toBe(1);
  });
});
