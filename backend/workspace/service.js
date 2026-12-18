const { randomUUID } = require('node:crypto');
const { check, text, link, choice, options } = require('./validation');
const { zone, today, addDays } = require('./config');
const {
  find,
  current,
  common,
  owner,
  visible,
  closed,
  reminders,
  draft,
  transition,
  now,
} = require('./workflow');

async function snapshot(ctx) {
  const { actor, lead, people, store } = ctx;
  const tasks = (await store.list('task')).filter((t) => visible(ctx, t));
  const ids = new Set(tasks.map((t) => t.id));
  const related = async (kind) => (await store.list(kind)).filter((row) => ids.has(row.taskId));
  await reminders(ctx, tasks);
  return {
    actor,
    lead,
    people,
    options,
    zone,
    today: today(),
    weekEnd: addDays(today(), 6),
    tasks,
    projects: await store.list('project'),
    resources: await store.list('resource'),
    requests: (await store.list('request'))
      .filter((r) => lead || r.author === actor.id)
      .map((r) => ({ ...r, converted: Boolean(r.taskId), taskId: ids.has(r.taskId) ? r.taskId : null })),
    submissions: await related('submission'),
    reviews: await related('review'),
    events: await related('event'),
    notices: (await related('notice')).filter((n) => n.recipient === actor.id),
  };
}
async function execute(ctx, kind, id, command, b) {
  const { store, actor, lead } = ctx;
  check(b && typeof b === 'object' && !Array.isArray(b));
  if (kind === 'task') return id ? transition(ctx, id, command, b) : draft(ctx, b);
  if (kind === 'notice' && command === 'read') {
    const notice = await find(ctx, kind, id);
    check(notice.recipient === actor.id, 403);
    await find(ctx, 'task', notice.taskId);
    return store.update(kind, { ...notice, read: true });
  }
  check(['project', 'resource', 'request'].includes(kind), 404, 'Unknown workspace item.');
  check(lead || (kind === 'request' && !id), 403, 'Leadership access required.');
  const existing = id ? await find(ctx, kind, id) : null;
  const row = existing
    ? { ...existing, version: existing.version + 1 }
    : { id: randomUUID(), version: 1, author: actor.id };
  if (existing) current(existing, b);
  row.updatedAt = now();
  if (kind === 'project') {
    check(!row.archived, 409, 'This project is archived.');
    if (command === 'archive') {
      check(
        !(await store.list('task')).some((t) => t.projectId === id && !closed(t)),
        409,
        'Finish open work before archiving.',
      );
      row.archived = true;
    } else {
      check(!id || command === 'edit');
      check(Array.isArray(b.contributors));
      Object.assign(row, common(ctx, b), {
        objective: text(b.objective, 'an objective'),
        contributors: [...new Set(b.contributors.map((uid) => owner(ctx, uid)))],
        repository: b.repository ? link(b.repository, 'Repository') : '',
        documentation: b.documentation ? link(b.documentation) : '',
      });
    }
  } else if (kind === 'resource') {
    check(!id || command === 'edit');
    Object.assign(row, {
      title: text(b.title, 'a title', 180),
      topic: choice(b.topic, options.topic, 'topic'),
      owner: owner(ctx, b.owner),
      url: link(b.url),
      tags: text(b.tags, 'tags', 200),
    });
  } else if (!existing) {
    Object.assign(row, {
      title: text(b.title, 'a title', 180),
      type: choice(b.type, options.type, 'request type'),
      brief: text(b.brief, 'details'),
      issue: b.issue ? link(b.issue, 'Issue') : '',
      priority: 'Normal',
    });
  } else {
    check(!row.taskId, 409, 'This request already has a task.');
    if (command === 'evaluate') {
      row.evaluation = text(b.evaluation, 'an evaluation');
      row.priority = choice(b.priority, options.priority, 'priority');
    } else {
      check(command === 'convert' && row.evaluation, 409, 'Evaluate the request before conversion.');
      const task = await draft(ctx, b, row);
      await store.update(kind, { ...row, taskId: task.id });
      return task;
    }
  }
  return existing ? store.update(kind, row) : store.insert(kind, row);
}
module.exports = { snapshot, execute };
