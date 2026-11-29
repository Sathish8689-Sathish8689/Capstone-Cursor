import { describe, expect, it } from 'vitest';
import { buildTaskListParams, filterAndSortTasks } from './taskFilters';
import type { TaskDto } from '../types/api';

function task(partial: Partial<TaskDto> & Pick<TaskDto, 'id' | 'title'>): TaskDto {
  return {
    description: null,
    status: 'pending',
    priority: 'medium',
    categoryId: null,
    categoryName: null,
    dueDate: null,
    dueTime: null,
    archived: false,
    recurrence: null,
    subtasks: [],
    checklistItems: [],
    reminders: [],
    version: 1,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    isOverdue: false,
    ...partial,
  };
}

describe('buildTaskListParams', () => {
  it('sets archived default false and sort defaults', () => {
    const params = buildTaskListParams({});
    expect(params.get('archived')).toBe('false');
    expect(params.get('sort')).toBe('due');
    expect(params.get('order')).toBe('asc');
    expect(params.get('view')).toBe('summary');
  });

  it('repeats multi-value filters', () => {
    const params = buildTaskListParams({
      status: ['pending', 'completed'],
      priority: ['high'],
      archived: true,
      q: '  hello ',
    });
    expect(params.getAll('status')).toEqual(['pending', 'completed']);
    expect(params.getAll('priority')).toEqual(['high']);
    expect(params.get('archived')).toBe('true');
    expect(params.get('q')).toBe('hello');
  });
});

describe('filterAndSortTasks', () => {
  const sample = [
    task({ id: '1', title: 'Alpha', dueDate: '2026-03-10', priority: 'low' }),
    task({ id: '2', title: 'Beta buy milk', dueDate: null, priority: 'high', description: 'groceries' }),
    task({ id: '3', title: 'Gamma', dueDate: '2026-03-01', status: 'completed', priority: 'medium' }),
    task({ id: '4', title: 'Archived', archived: true, dueDate: '2026-02-01' }),
  ];

  it('excludes archived by default and searches title/description', () => {
    const result = filterAndSortTasks(sample, { q: 'milk' });
    expect(result.map((t) => t.id)).toEqual(['2']);
  });

  it('sorts by due with nulls last either direction', () => {
    const asc = filterAndSortTasks(sample, { sort: 'due', order: 'asc' });
    expect(asc.map((t) => t.id)).toEqual(['3', '1', '2']);
    const desc = filterAndSortTasks(sample, { sort: 'due', order: 'desc' });
    expect(desc.map((t) => t.id)).toEqual(['1', '3', '2']);
  });

  it('filters archived view', () => {
    const result = filterAndSortTasks(sample, { archived: true });
    expect(result.map((t) => t.id)).toEqual(['4']);
  });
});
