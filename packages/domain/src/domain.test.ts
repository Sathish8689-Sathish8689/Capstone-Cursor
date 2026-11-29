import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { shouldCountSessionActivity } from './activity';
import { computeDashboardAggregates } from './dashboard';
import { filterAndSortTasks } from './filter';
import {
  addCivilDays,
  canMaterializeOccurrence,
  dayBefore,
  isFutureOrSelectedOccurrence,
  materializeNextOccurrences,
  occurrenceKeyFromDueDate,
  planThisAndFutureDelete,
  resolveThisAndFutureDueIdentity,
} from './recurrence';
import { isOverdue, overdueCutoffUtc, reminderOffsetFromDueMinutes } from './overdue';
import { isPasswordLengthValid, PASSWORD_MIN_LENGTH } from './password';
import { checkVersion, nextVersion } from './version';

describe('password', () => {
  it('enforces min length 15', () => {
    assert.equal(PASSWORD_MIN_LENGTH, 15);
    assert.equal(isPasswordLengthValid('short'), false);
    assert.equal(isPasswordLengthValid('a'.repeat(15)), true);
  });
});

describe('version', () => {
  it('detects missing and mismatch', () => {
    assert.equal(checkVersion(1, undefined).ok, false);
    assert.equal(checkVersion(2, 1).ok, false);
    assert.equal(checkVersion(3, 3).ok, true);
    assert.equal(nextVersion(3), 4);
  });
});

describe('activity taxonomy', () => {
  it('does not count SSE', () => {
    assert.equal(shouldCountSessionActivity('GET', '/sse'), false);
    assert.equal(shouldCountSessionActivity('GET', '/sse?x=1'), false);
  });
  it('counts task REST', () => {
    assert.equal(shouldCountSessionActivity('GET', '/api/tasks'), true);
    assert.equal(shouldCountSessionActivity('POST', '/api/tasks/1/complete'), true);
  });
  it('does not count health', () => {
    assert.equal(shouldCountSessionActivity('GET', '/api/health'), false);
  });
});

describe('overdue cutoff', () => {
  it('date-only uses end of civil day in TZ', () => {
    const cutoff = overdueCutoffUtc('2026-11-29', null, 'UTC');
    assert.ok(cutoff);
    assert.equal(cutoff!.toISOString(), '2026-11-29T23:59:59.000Z');
  });

  it('with dueTime uses that local instant', () => {
    const cutoff = overdueCutoffUtc('2026-11-29', '15:30', 'UTC');
    assert.ok(cutoff);
    assert.equal(cutoff!.toISOString(), '2026-11-29T15:30:00.000Z');
  });

  it('isOverdue respects status and archive', () => {
    const now = new Date('2026-11-30T00:00:00.000Z');
    assert.equal(
      isOverdue({
        dueDate: '2026-11-29',
        dueTime: null,
        timeZone: 'UTC',
        status: 'pending',
        archived: false,
        now,
      }),
      true,
    );
    assert.equal(
      isOverdue({
        dueDate: '2026-11-29',
        dueTime: null,
        timeZone: 'UTC',
        status: 'completed',
        archived: false,
        now,
      }),
      false,
    );
  });

  it('computes reminder offsets', () => {
    const cutoff = new Date('2026-11-29T23:59:59.000Z');
    const remind = new Date('2026-11-29T22:59:59.000Z');
    assert.equal(reminderOffsetFromDueMinutes(cutoff, remind), -60);
  });
});

describe('recurrence skip registry', () => {
  it('blocks skipped and existing keys', () => {
    assert.equal(
      canMaterializeOccurrence(
        's1',
        '2026-12-01',
        null,
        new Set(['2026-12-01']),
        new Set(),
      ),
      false,
    );
    assert.equal(
      canMaterializeOccurrence(
        's1',
        '2026-12-01',
        null,
        new Set(),
        new Set(['2026-12-01']),
      ),
      false,
    );
    assert.equal(
      canMaterializeOccurrence('s1', '2026-12-01', '2026-11-30', new Set(), new Set()),
      false,
    );
  });

  it('materialize skips deleted occurrence keys', () => {
    const skipped = new Set(['2026-12-02']);
    const next = materializeNextOccurrences({
      frequency: 'daily',
      interval: 1,
      weekdays: null,
      endDate: null,
      fromDueDate: '2026-12-01',
      existingOccurrenceKeys: new Set(['2026-12-01']),
      skippedOccurrenceKeys: skipped,
      horizonDate: '2026-12-04',
    });
    assert.deepEqual(
      next.map((n) => n.occurrenceKey),
      ['2026-12-03', '2026-12-04'],
    );
  });

  it('dayBefore and occurrence key helpers', () => {
    assert.equal(dayBefore('2026-12-01'), '2026-11-30');
    assert.equal(occurrenceKeyFromDueDate('2026-12-01'), '2026-12-01');
  });

  it('this-and-future includes selected and later dates only', () => {
    assert.equal(isFutureOrSelectedOccurrence('2026-11-28', '2026-11-29'), false);
    assert.equal(isFutureOrSelectedOccurrence('2026-11-29', '2026-11-29'), true);
    assert.equal(isFutureOrSelectedOccurrence('2026-11-30', '2026-11-29'), true);
  });

  it('this-and-future keeps previously modified future due dates', () => {
    const selected = resolveThisAndFutureDueIdentity({
      isSelectedOccurrence: true,
      editedDueDate: '2026-11-29',
      existingDueDate: '2026-11-29',
      existingOccurrenceKey: '2026-11-29',
    });
    assert.deepEqual(selected, {
      dueDate: '2026-11-29',
      occurrenceKey: '2026-11-29',
    });

    const previouslyModifiedFuture = resolveThisAndFutureDueIdentity({
      isSelectedOccurrence: false,
      editedDueDate: '2026-11-29',
      existingDueDate: '2026-11-30',
      existingOccurrenceKey: '2026-11-30',
    });
    assert.deepEqual(previouslyModifiedFuture, {
      dueDate: '2026-11-30',
      occurrenceKey: '2026-11-30',
    });
  });

  it('this-and-future delete truncates end date and skips all later keys', () => {
    const plan = planThisAndFutureDelete({
      selectedDueDate: '2026-11-30',
      existingOccurrenceKeys: [
        '2026-11-29',
        '2026-11-30',
        '2026-12-01',
        '2026-12-02',
      ],
      previousRecurrenceEndDate: '2026-12-02',
    });

    assert.equal(plan.recurrenceEndDateForRemaining, '2026-11-29');
    assert.deepEqual(plan.occurrenceKeysToDelete, [
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
    ]);
    assert.deepEqual(plan.skipOccurrenceKeys, [
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
    ]);

    const regenerated = materializeNextOccurrences({
      frequency: 'daily',
      interval: 1,
      weekdays: null,
      endDate: plan.recurrenceEndDateForRemaining,
      fromDueDate: '2026-11-29',
      existingOccurrenceKeys: new Set(['2026-11-29']),
      skippedOccurrenceKeys: new Set(plan.skipOccurrenceKeys),
      horizonDate: '2026-12-10',
    });
    assert.deepEqual(regenerated, []);
  });

  it('this-and-future delete normalizes Date-valued civil fields', () => {
    const plan = planThisAndFutureDelete({
      selectedDueDate: new Date('2026-11-30T00:00:00.000Z'),
      existingOccurrenceKeys: [
        new Date('2026-11-29T00:00:00.000Z'),
        new Date('2026-11-30T00:00:00.000Z'),
        new Date('2026-12-01T00:00:00.000Z'),
        new Date('2026-12-02T00:00:00.000Z'),
      ],
      previousRecurrenceEndDate: new Date('2026-12-02T00:00:00.000Z'),
    });

    assert.equal(plan.recurrenceEndDateForRemaining, '2026-11-29');
    assert.deepEqual(plan.occurrenceKeysToDelete, [
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
    ]);
    assert.ok(isFutureOrSelectedOccurrence(new Date('2026-12-01T00:00:00.000Z'), '2026-11-30'));
  });
});

describe('filter AND/OR', () => {
  const tasks = [
    {
      id: '1',
      title: 'Alpha',
      description: 'one',
      status: 'pending',
      priority: 'high',
      categoryId: 'c1',
      categoryName: 'Work',
      dueDate: '2026-11-29',
      archived: false,
      isOverdue: true,
    },
    {
      id: '2',
      title: 'Beta',
      description: 'two',
      status: 'completed',
      priority: 'low',
      categoryId: null,
      categoryName: null,
      dueDate: null,
      archived: false,
      isOverdue: false,
    },
    {
      id: '3',
      title: 'Gamma Work',
      description: null,
      status: 'pending',
      priority: 'medium',
      categoryId: 'c2',
      categoryName: 'Home',
      dueDate: '2026-12-01',
      archived: true,
      isOverdue: false,
    },
  ];

  it('ANDs filter types and ORs within type', () => {
    const result = filterAndSortTasks(
      tasks,
      {
        status: ['pending', 'completed'],
        priority: ['high'],
        archived: false,
      },
      '2026-11-29',
    );
    assert.equal(result.length, 1);
    assert.equal(result[0].id, '1');
  });

  it('defaults archived false', () => {
    const result = filterAndSortTasks(tasks, { q: 'Work' }, '2026-11-29');
    assert.equal(result.length, 1);
    assert.equal(result[0].id, '1');
  });

  it('sorts null due last', () => {
    const result = filterAndSortTasks(
      tasks.filter((t) => !t.archived),
      {},
      '2026-11-29',
      'due',
      'asc',
    );
    assert.equal(result[result.length - 1].dueDate, null);
  });
});

describe('dashboard aggregates', () => {
  it('computes counts and 0% when empty', () => {
    assert.deepEqual(
      computeDashboardAggregates([], '2026-11-29', addCivilDays('2026-11-29', 7)),
      {
        totalActive: 0,
        pending: 0,
        completed: 0,
        overdue: 0,
        upcoming: 0,
        completionPercent: 0,
      },
    );
  });

  it('excludes archived and computes percent', () => {
    const today = '2026-11-29';
    const agg = computeDashboardAggregates(
      [
        {
          status: 'pending',
          archived: false,
          dueDate: '2026-11-28',
          isOverdue: true,
        },
        {
          status: 'completed',
          archived: false,
          dueDate: null,
          isOverdue: false,
        },
        {
          status: 'pending',
          archived: true,
          dueDate: today,
          isOverdue: false,
        },
        {
          status: 'pending',
          archived: false,
          dueDate: '2026-12-01',
          isOverdue: false,
        },
      ],
      today,
      addCivilDays(today, 7),
    );
    assert.equal(agg.totalActive, 3);
    assert.equal(agg.pending, 2);
    assert.equal(agg.completed, 1);
    assert.equal(agg.overdue, 1);
    assert.equal(agg.upcoming, 1);
    assert.equal(agg.completionPercent, 33);
  });
});
