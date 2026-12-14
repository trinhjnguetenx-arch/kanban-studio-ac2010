import test from 'node:test';
import assert from 'node:assert/strict';
import { groupByDeadline, matchesFilters } from '../js/filters.js';

test('Group by local deadline, separate completed tasks and preserve board order', () => {
  const entry = (dueDate, priority = 'low', isDone = false) => ({ task: { dueDate, priority }, column: { isDone } });
  const rows = [entry(''), entry('2026-12-15'), entry('2026-12-14'), entry('2026-12-13'),
    entry('2026-12-15', 'high'), entry('2026-12-12', 'low', true), entry('2026-12-16','high')];
  const groups = groupByDeadline(rows, '2026-12-14');
  assert.deepEqual(groups.map(g => g.items.map(x => rows.indexOf(x))), [[3],[2],[4,1,6],[0],[5]]);
  assert.equal(rows[0].task.dueDate, '');
  assert.deepEqual(groupByDeadline([]), []);
});

test('Search Vietnamese descriptions together with priority', () => {
  const task = { title: 'UI', description: 'Điện thoại', priority: 'high', tags: [] };
  const filters = { search: 'dien thoai', priority: 'high', due: 'all' };
  assert.ok(matchesFilters(task, {}, filters));
  assert.ok(!matchesFilters(task, {}, { ...filters, priority: 'low' }));
});

test('Quick filters separate open tasks due today from completed tasks', () => {
  const now = new Date(2026, 11, 14, 10);
  const task = { dueDate: '2026-12-14' };
  const matches = (isDone, due) => matchesFilters(task, { isDone }, { priority: 'all', due }, now);
  assert.ok(matches(false, 'open-today'));
  assert.ok(!matches(true, 'open-today'));
  assert.ok(matches(true, 'done'));
  assert.ok(!matches(false, 'done'));
  assert.ok(matches(true, 'today'));
});
