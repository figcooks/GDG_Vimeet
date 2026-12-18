import test from 'node:test';
import assert from 'node:assert/strict';
import {
  projectMatches,
  projectProgress,
  taskPreset,
  recentCompletions,
  timestamp,
} from '../src/workspace/model.js';

test('delivery excludes withdrawals and requires work, active delivery does not close a project', () => {
  const p = { id: 'a' },
    tasks = [
      { projectId: 'a', status: 'Withdrawn' },
      { projectId: 'b', status: 'Assigned' },
    ];
  assert.equal(projectMatches(p, tasks, 'Fully delivered'), false);
  tasks.push({ projectId: 'a', status: 'Completed' });
  assert.deepEqual(projectProgress(p, tasks), { done: 1, total: 1, delivered: true });
  assert.ok(projectMatches(p, tasks, 'Active'));
  assert.equal(projectMatches({ ...p, archived: true }, tasks, 'Fully delivered'), false);
  tasks.push({ projectId: 'a', status: 'Approved' });
  assert.equal(projectMatches(p, tasks, 'Fully delivered'), false);
});
test('shortcuts replace status and deadline but keep search, project, owner and sort', () => {
  const p = { q: 'lab', owner: 'peer', projectId: 'a', sort: 'Title' };
  const overdue = taskPreset({ ...p, status: 'Completed' }, 'Overdue');
  assert.deepEqual(overdue, { ...p, deadline: 'Overdue' });
  assert.deepEqual(taskPreset(overdue, 'Needs review'), { ...p, status: 'Review queue' });
  assert.deepEqual(taskPreset(overdue, 'All'), p);
});
test('recent completions follow chapter-local event time, never the deadline', () => {
  const tasks = ['a', 'b', 'c'].map((id) => ({ id, status: 'Completed', due: '2030-01-01' }));
  const rows = recentCompletions(tasks, [
    { taskId: 'a', to: 'Completed', at: '2026-12-03T12:00:00Z' },
    { taskId: 'b', to: 'Completed', at: '2026-12-03T20:00:00Z' },
  ]);
  assert.deepEqual(
    rows.map((t) => t.id),
    ['b', 'a', 'c'],
  );
  assert.match(timestamp(rows[0].completedAt, 'Asia/Kolkata'), /4 Dec 2026/);
  assert.equal(rows[2].completedAt, undefined);
});
