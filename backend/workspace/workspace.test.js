const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const express = require('express');
const { openRepository } = require('./sqlite');
const { seed } = require('./seed');
const { workspaceApi } = require('./api');
const { identity, digest, authorize } = require('./auth');
const { link, date } = require('./validation');
const { today, base } = require('./config');
const { DatabaseSync } = require('node:sqlite');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gdg-technical-'));
const file = path.join(dir, 'test.sqlite');
let repo, server, url;
const cookies = {};
// Exercise the same API suite with delayed provider calls bound to each transaction.
function delayed(source) {
  return new Proxy(source, {
    get(target, key) {
      if (key === 'scoped') return (scope) => delayed(target.scoped(scope));
      return async (...args) => {
        await new Promise((resolve) => setImmediate(resolve));
        return target[key](...args);
      };
    },
  });
}
async function open() {
  repo = openRepository(file);
  const app = express();
  app.use(base, workspaceApi({ transaction: (work) => repo.transaction((tx) => work(delayed(tx))) }));
  app.use('/api/teams', require('../routes/teams'));
  app.use('/api/faculty', require('../routes/faculty'));
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  url = 'http://127.0.0.1:' + server.address().port + base;
}
async function close() {
  await new Promise((resolve) => server.close(resolve));
  repo.close();
}
async function call(who, route = '', data, status = 200) {
  const res = await fetch(url + route, {
    method: data ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', cookie: cookies[who] || '' },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  assert.equal(res.status, status, who + ' ' + route + ' ' + JSON.stringify(json).slice(0, 200));
  if (route === '/login' && res.ok) {
    const header = res.headers.get('set-cookie');
    assert.match(header, /HttpOnly.*SameSite=Strict/);
    cookies[who] = header.split(';')[0];
  }
  return json;
}
const sign = (login, status) =>
  call(login, '/login', { login, password: 'local-' + login + '-26' }, status);
const project = {
  title: 'Google Cloud workshop',
  owner: 'cohead',
  contributors: ['member'],
  due: today(),
  priority: 'High',
  objective: 'Prepare the registration page.',
};
const draft = {
  ...project,
  owner: 'member',
  title: 'Check registration page on mobile',
  brief: 'Check on Chrome',
  criteria: 'No clipping',
  category: 'Testing',
  testsRequired: true,
  assign: true,
};
const evidence = {
  evidence: 'https://github.com/example/demo/pull/1',
  evidenceType: 'Pull request',
  notes: 'Phone checked',
  test: 'Passed',
  testNotes: 'Manual at 390px',
};
before(async () => {
  await open();
  assert.ok(await seed(repo));
  assert.equal(await seed(repo), false);
  for (const id of ['head', 'cohead', 'member', 'peer']) await sign(id);
});
after(async () => {
  await close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('validation rejects malformed links, github impostors and impossible dates', () => {
  for (const value of [
    'bad',
    'javascript:alert(1)',
    'http://example.org',
    'https://user@github.com/org/demo/issues/1',
    'https://github.com.evil.net/org/demo/issues/1',
    'https://github.com/org/demo/pull/3',
  ])
    assert.throws(() => link(value, 'Issue'));
  assert.throws(() => date('2027-02-29'));
  assert.equal(link('https://github.com/a/b/issues/1', 'Issue'), 'https://github.com/a/b/issues/1');
});
test('repository contract: isolation, rollback, immutability and durable reload', async () => {
  const scoped = (await identity(repo, 'head')).store;
  const record = scoped.list('event')[0];
  assert.throws(() => scoped.update('event', record));
  for (const scope of [
    { team: 'other', tenure: 'current' },
    { team: 'technical', tenure: 'previous' },
  ]) {
    const other = repo.scoped(scope);
    assert.equal(other.get('event', record.id), undefined);
    assert.deepEqual(other.list('event'), []);
    assert.throws(() => other.update('event', record));
  }
  await assert.rejects(() =>
    repo.transaction(() => {
      scoped.insert('project', { id: 'rollback' });
      throw Error('abort');
    }),
  );
  await close();
  await open();
  const reopened = (await identity(repo, 'head')).store;
  assert.deepEqual(reopened.get('event', record.id), record);
  assert.equal(reopened.get('project', 'rollback'), undefined);
});
test('asynchronous failure rolls back before another transaction enters', async () => {
  const scope = { team: 'technical', tenure: 'current' };
  const failure = repo.transaction(async (tx) => {
    tx.scoped(scope).insert('project', { id: 'async-rollback' });
    await new Promise((resolve) => setImmediate(resolve));
    throw Error('rejected write');
  });
  const next = repo.transaction((tx) => tx.scoped(scope).get('project', 'async-rollback'));
  await assert.rejects(failure, /rejected write/);
  assert.equal(await next, undefined);
});
test('directory allowlist keeps future identity fields private', async () => {
  const context = await identity(
    {
      directory: async () =>
        repo.directory('technical', today()).map((p) => ({ ...p, privateEmail: 'fixture' })),
      scoped: repo.scoped,
    },
    'head',
  );
  assert.ok(context.people.every((p) => !('privateEmail' in p)));
});
test('denied logins, direct reads and forged permissions', async () => {
  const id = (await call('head')).tasks.find((t) => t.owner === 'peer').id;
  await call('unknown', '/login', { login: 'head', password: 'bad' }, 401);
  for (const who of ['inactive', 'expired', 'outside']) {
    await sign(who, 403);
    await call(who, '/task/' + id, undefined, 401);
  }
  await call('anon', '', undefined, 401);
  await call('member', '/task/' + id, undefined, 404);
  await call('member', '/task/' + id + '/accept', { role: 'Head' }, 404);
  await call('member', '/project', { ...project, role: 'Head', team: 'technical' }, 403);
  await call('head', '/project', { ...project, owner: 'outside' }, 400);
  const member = await call('member');
  assert.ok(member.tasks.every((t) => t.owner === 'member'));
  assert.ok(!JSON.stringify(member).includes(id));
  assert.ok(member.people.every((p) => !p.hash && p.team === 'technical'));
  assert.equal(
    (
      await fetch(url + '/project', {
        method: 'POST',
        headers: { origin: 'https://example.org', 'Content-Type': 'application/json' },
        body: '{}',
      })
    ).status,
    403,
  );
});
test('identity and session expiry rechecked after login', async () => {
  const db = new DatabaseSync(file);
  const owned = (await call('peer')).tasks[0].id;
  for (const [set, reset] of [
    ["users SET active=0 WHERE id='peer'", "users SET active=1 WHERE id='peer'"],
    [
      "memberships SET team='other' WHERE userId='peer'",
      "memberships SET team='technical' WHERE userId='peer'",
    ],
    [
      "memberships SET role='Head' WHERE userId='peer'",
      "memberships SET role='Member' WHERE userId='peer'",
    ],
    [
      "memberships SET tenure='previous' WHERE userId='peer'",
      "memberships SET tenure='current' WHERE userId='peer'",
    ],
  ]) {
    db.exec('UPDATE ' + set);
    try {
      await call('peer', '/task/' + owned, undefined, 401);
    } finally {
      db.exec('UPDATE ' + reset);
    }
    await call('peer', '', undefined, 401);
    await sign('peer');
  }
  db.close();
  const actor = (await identity(repo, 'peer')).actor;
  repo.issue(digest('expired'), actor, 1);
  await assert.rejects(() => authorize(repo, 'expired'), { status: 401 });
  await call('peer', '/logout', {});
  await call('peer', '', undefined, 401);
  await sign('peer');
});
test('cold backup restores history, assignment scope and membership rules', async () => {
  const original = await call('member');
  const backup = path.join(dir, 'restored.sqlite');
  await close();
  try {
    fs.copyFileSync(file, backup, fs.constants.COPYFILE_EXCL);
    const restored = openRepository(backup);
    try {
      const { snapshot } = require('./service');
      const copy = await restored.transaction(async (tx) => snapshot(await identity(tx, 'member')));
      assert.deepEqual(copy.tasks, original.tasks);
      assert.deepEqual(copy.events, original.events);
      assert.deepEqual(copy.submissions, original.submissions);
      for (const id of ['outside', 'inactive', 'expired']) {
        await assert.rejects(() => identity(restored, id), { status: 403 });
      }
    } finally {
      restored.close();
    }
  } finally {
    await open();
  }
});
test('public API only reads its public collections, even with a workspace session', async (t) => {
  const privateData = await call('head');
  for (const [route, model] of [
    ['teams', 'TeamMember'],
    ['faculty', 'FacultyMember'],
  ]) {
    t.mock.method(require('../models/' + model), 'find', () => ({
      sort: () => ({ lean: async () => [{ name: 'Public fixture', teamName: 'Technical' }] }),
    }));
    const response = await fetch(new URL('/api/' + route, url), { headers: { cookie: cookies.head } });
    const payload = await response.text();
    assert.equal(response.status, 200);
    assert.ok(payload.includes('Public fixture'));
    for (const row of [...privateData.tasks, ...privateData.projects, ...privateData.submissions]) {
      assert.ok(!payload.includes(row.id) && !payload.includes(row.title || row.notes));
    }
  }
});
test('project and resource edits are leadership-only and reject concurrent changes', async () => {
  const p = await call('cohead', '/project', project);
  const change = {
    ...project,
    title: 'Revised plan',
    version: p.version,
    documentation: 'https://example.org/setup',
  };
  await call('head', '/project/' + p.id + '/edit', change);
  await call('cohead', '/project/' + p.id + '/edit', change, 409);
  const resource = {
    title: 'Guide',
    url: 'https://example.org/setup',
    tags: 'workshop',
    topic: 'Handover',
    owner: 'member',
  };
  await call('member', '/resource', resource, 403);
  const r = await call('head', '/resource', resource);
  await call('member', '/resource/' + r.id + '/edit', { ...r, owner: 'peer' }, 403);
  await call('cohead', '/resource/' + r.id + '/edit', { ...r, owner: 'peer' });
  assert.equal((await call('member')).resources.find((x) => x.id === r.id).owner, 'peer');
});
test('workshop, revision, latest review, concurrent duplicate, persisted completion and notifications', async () => {
  const p = await call('head', '/project', project);
  let t = await call('head', '/task', { ...draft, projectId: p.id });
  const act = async (who, cmd, extra = {}, code = 200) => {
    const result = await call(
      who,
      '/task/' + t.id + '/' + cmd,
      { version: t.version, submissionId: t.latestId, ...extra },
      code,
    );
    if (code === 200) t = result;
  };
  await act('member', 'start', {}, 409);
  await act('member', 'accept');
  await act('member', 'start');
  await act('member', 'submit', { ...evidence, evidence: '' }, 400);
  await act('member', 'submit', { ...evidence, evidence: 'javascript:1' }, 400);
  const duplicate = () =>
    fetch(url + '/task/' + t.id + '/submit', {
      method: 'POST',
      headers: { cookie: cookies.member, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...evidence, version: t.version }),
    });
  const results = await Promise.all([duplicate(), duplicate()]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  t = await results.find((r) => r.ok).json();
  const first = t.latestId;
  await act('head', 'approve', {}, 409);
  await act('head', 'review');
  await act('member', 'approve', {}, 403);
  await act('head', 'revise', { reason: ' ' }, 400);
  await act('head', 'revise', { reason: 'Also check tablet' });
  await act('member', 'submit', { ...evidence, notes: 'Tablet verified' });
  await act('cohead', 'review', { submissionId: first }, 409);
  await act('cohead', 'review');
  await act('cohead', 'approve', { submissionId: first }, 409);
  await act('cohead', 'approve');
  await act('cohead', 'complete');
  await close();
  await open();
  const data = await call('member');
  const match = (row) => row.taskId === t.id;
  assert.equal(
    data.tasks.filter((task) => task.projectId === p.id && task.status === 'Completed').length,
    1,
  );
  assert.deepEqual(
    data.events.filter(match).map((e) => e.version),
    [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1],
  );
  assert.deepEqual(
    data.submissions.filter(match).map((s) => s.notes),
    ['Tablet verified', 'Phone checked'],
  );
  assert.equal(data.reviews.find((r) => r.submissionId === first).reason, 'Also check tablet');
  assert.deepEqual(
    data.notices.filter(match).map((n) => n.event),
    ['Completed', 'Approved', 'Revision requested', 'Assigned'],
  );
  assert.equal(
    (await call('head')).notices.filter((n) => match(n) && n.event === 'Submitted').length,
    2,
  );
  const n = data.notices.find(match);
  await call('peer', '/notice/' + n.id + '/read', {}, 403);
  await call('member', '/notice/' + n.id + '/read', {});
  assert.ok((await call('member')).notices.find((r) => r.id === n.id).read);
});
for (const lead of ['head', 'cohead'])
  test(lead + ' can evaluate, convert exactly once, reassign, withdraw and archive', async () => {
    const p = await call(lead, '/project', project);
    const r = await call('member', '/request', { title: 'Calendar', type: 'Bug', brief: 'Offset' });
    await call(lead, '/request/' + r.id + '/evaluate', {
      version: 1,
      priority: 'High',
      evaluation: 'Reproduced',
    });
    const input = { ...draft, projectId: p.id, version: 2 };
    const route = '/request/' + r.id + '/convert';
    const t = await call(lead, route, input);
    await call(lead, route, input, 409);
    await call(lead, route, { ...input, version: 3 }, 409);
    const path = '/task/' + t.id + '/';
    await call('member', path + 'decline', { version: 2 }, 400);
    await call('member', path + 'decline', { version: 2, reason: 'Exams' });
    assert.ok((await call(lead)).notices.some((n) => n.taskId === t.id && n.event === 'Declined'));
    await call(lead, path + 'reassign', { version: 3, owner: 'peer' });
    await call('member', path + 'accept', { version: 4 }, 404);
    await call('peer', path + 'start', { version: 4 }, 409);
    await call(lead, '/project/' + p.id + '/archive', { version: 1 }, 409);
    await call('peer', path + 'decline', { version: 4, reason: 'Away' });
    await call(lead, path + 'withdraw', { version: 5 });
    await call(lead, '/project/' + p.id + '/archive', { version: 1 });
    await call(lead, '/task', input, 409);
  });
test('self-review blocked, failing and missing manual results block approval, reminders deduplicated', async () => {
  const p = await call('cohead', '/project', project);
  const t = await call('head', '/task', { ...draft, projectId: p.id, owner: 'head', assign: false });
  const path = '/task/' + t.id + '/';
  await call('cohead', path + 'assign', { version: 1 });
  await call('head', path + 'accept', { version: 2 });
  await call('head', path + 'start', { version: 3 });
  for (const test of ['Failed', 'Not recorded', 'Passed']) {
    const task = await call('head', '/task/' + t.id);
    const s = await call('head', path + 'submit', { ...evidence, test, version: task.version });
    const body = { version: s.version, submissionId: s.latestId };
    await call('head', path + 'review', body, 403);
    await call('cohead', path + 'review', body);
    body.version++;
    await call('head', path + 'approve', body, 403);
    if (test === 'Passed') await call('cohead', path + 'approve', body);
    else {
      await call('cohead', path + 'approve', body, 409);
      await call('cohead', path + 'revise', { ...body, reason: 'Test again' });
    }
  }
  await call('head');
  assert.equal(
    (await call('head')).notices.filter((n) => n.taskId === t.id && n.event === 'Due soon').length,
    1,
  );
});
