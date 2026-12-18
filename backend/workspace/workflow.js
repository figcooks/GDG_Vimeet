const { randomUUID } = require('node:crypto');
const { check, text, date, choice, link, options } = require('./validation');
const { isLead } = require('./auth');
const { today, addDays } = require('./config');
const now = () => new Date().toISOString();
const closed = (t) => ['Completed', 'Withdrawn'].includes(t.status);
const visible = (ctx, t) => ctx.lead || (ctx.actor.id === t.owner && t.status !== 'Draft');

async function find(ctx, kind, id) {
  const row = typeof id === 'string' && (await ctx.store.get(kind, id));
  check(row && (kind !== 'task' || visible(ctx, row)), 404, 'This item is unavailable.');
  return row;
}
function current(row, body) {
  check(row.version === body.version, 409, 'This item has changed. Reload to see the latest version.');
}
function owner(ctx, id) {
  check(
    ctx.people.some((p) => p.id === id),
    400,
    'Choose an active team member.',
  );
  return id;
}
function common(ctx, b) {
  return {
    title: text(b.title, 'a title', 180),
    priority: choice(b.priority, options.priority, 'priority'),
    due: date(b.due),
    owner: owner(ctx, b.owner),
  };
}
async function notify(store, recipient, t, event, key) {
  const id = [recipient, t.id, key].join(':');
  if (!(await store.get('notice', id)))
    await store.insert('notice', { id, recipient, taskId: t.id, event, at: now(), read: false });
}
async function reminders(ctx, tasks) {
  const day = today(),
    end = addDays(day, 2);
  for (const t of tasks) {
    if (!closed(t) && !['Draft', 'Declined'].includes(t.status) && t.due >= day && t.due <= end)
      await notify(ctx.store, ctx.actor.id, t, 'Due soon', 'due-' + t.due);
  }
}

const transitions = {
  assign: ['Draft', 'Assigned', 'lead'],
  accept: ['Assigned', 'Accepted', 'owner'],
  decline: ['Assigned', 'Declined', 'owner'],
  reassign: ['Declined', 'Assigned', 'lead'],
  withdraw: ['Declined', 'Withdrawn', 'lead'],
  start: ['Accepted', 'In progress', 'owner'],
  submit: ['In progress', 'Submitted', 'owner'],
  review: ['Submitted', 'Under review', 'lead'],
  revise: ['Under review', 'In progress', 'lead'],
  approve: ['Under review', 'Approved', 'lead'],
  complete: ['Approved', 'Completed', 'lead'],
};
async function record(ctx, task, from, reason = '') {
  const { store, actor, people } = ctx;
  const { id: taskId, version, status: to, owner, updatedAt: at } = task;
  const event = from === 'Under review' && to === 'In progress' ? 'Revision requested' : to;
  await store.insert('event', {
    id: randomUUID(),
    taskId,
    actor: actor.id,
    owner,
    from,
    to,
    version,
    reason,
    event,
    at,
    submissionId: task.latestId,
  });
  const recipients = new Set();
  if (['Declined', 'Submitted', 'Completed'].includes(to))
    people.filter(isLead).forEach((p) => recipients.add(p.id));
  if (['Assigned', 'Approved', 'Completed', 'Revision requested'].includes(event)) recipients.add(owner);
  for (const id of recipients) await notify(store, id, task, event, version);
}
async function transition(ctx, id, command, b) {
  const task = await find(ctx, 'task', id);
  const rule = Object.hasOwn(transitions, command) && transitions[command];
  check(rule, 400, 'Unknown task command.');
  const [from, to, authority] = rule;
  check(
    authority === 'lead' ? ctx.lead : ctx.actor.id === task.owner,
    403,
    'This action is restricted.',
  );
  current(task, b);
  check(task.status === from, 409, 'This task cannot take that step.');
  let reason = '';
  if (command === 'decline' || command === 'revise')
    reason = text(b.reason, command === 'decline' ? 'a decline reason' : 'revision feedback');
  if (command === 'reassign') task.owner = owner(ctx, b.owner);
  if (command === 'submit') {
    const evidenceType = choice(b.evidenceType, options.evidenceType, 'link type');
    const test = choice(b.test, options.test, 'manual test result');
    const submission = await ctx.store.insert('submission', {
      id: randomUUID(),
      taskId: id,
      number: task.submissions + 1,
      actor: ctx.actor.id,
      at: now(),
      notes: text(b.notes, 'delivery notes'),
      evidenceType,
      evidence: link(b.evidence, evidenceType),
      test,
      testNotes: test === 'Not recorded' ? '' : text(b.testNotes, 'manual test details'),
    });
    task.latestId = submission.id;
    task.submissions = submission.number;
    task.revision = false;
  }
  if (['review', 'revise', 'approve'].includes(command)) {
    const latest = await find(ctx, 'submission', task.latestId);
    check(
      b.submissionId === latest.id && latest.taskId === task.id && latest.number === task.submissions,
      409,
      'Review the newest submission first.',
    );
    check(latest.actor !== ctx.actor.id, 403, 'Another lead must review your work.');
    if (command === 'approve') {
      check(
        latest.test !== 'Failed' && (!task.testsRequired || latest.test === 'Passed'),
        409,
        'Required manual tests must pass before approval.',
      );
      if (b.reason) reason = text(b.reason, 'a review note');
    }
    if (command !== 'review') {
      task.revision = command === 'revise';
      await ctx.store.insert('review', {
        id: randomUUID(),
        submissionId: latest.id,
        actor: ctx.actor.id,
        taskId: id,
        at: now(),
        decision: task.revision ? 'Revision requested' : 'Approved',
        reason,
      });
    }
  }
  task.version++;
  task.status = to;
  task.updatedAt = now();
  await ctx.store.update('task', task);
  await record(ctx, task, from, reason);
  return task;
}
async function draft(ctx, b, request) {
  check(ctx.lead, 403, 'Leadership access required.');
  const project = await find(ctx, 'project', b.projectId);
  check(!project.archived, 409, 'Choose an active project.');
  check(typeof b.testsRequired === 'boolean' && typeof b.assign === 'boolean', 400);
  const task = await ctx.store.insert('task', {
    ...common(ctx, b),
    id: randomUUID(),
    status: 'Draft',
    version: 1,
    updatedAt: now(),
    projectId: project.id,
    brief: text(b.brief, 'a brief'),
    criteria: text(b.criteria, 'acceptance criteria'),
    category: choice(b.category, options.category, 'category'),
    reference: b.reference ? link(b.reference) : '',
    testsRequired: b.testsRequired,
    submissions: 0,
    requestId: request?.id,
  });
  await record(ctx, task, null);
  return b.assign ? transition(ctx, task.id, 'assign', { version: 1 }) : task;
}
module.exports = { find, current, common, owner, visible, closed, reminders, draft, transition, now };
