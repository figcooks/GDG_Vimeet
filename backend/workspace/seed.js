const bcrypt = require('bcryptjs');
const { file, team, today, addDays, assertLocal } = require('./config');
const { openRepository } = require('./sqlite');
const { identity } = require('./auth');
const { execute } = require('./service');
const { options } = require('./validation');

function seed(repo) {
  assertLocal();
  return repo.transaction(async (repo) => {
    if (await repo.user('head')) return false;
    const date = (n) => addDays(today(), n);
    await repo.addTenure('current', date(-120), date(245));
    await repo.addTenure('previous', date(-500), date(-121));
    const accounts = [
      ['head', 'Mira Vale', 'Head', 'Platform', 'Node.js, testing'],
      ['cohead', 'Kai River', 'Co-Head', 'Infrastructure', 'Cloud, SQL'],
      ['member', 'Anya Finch', 'Member', 'Web development', 'React, accessibility'],
      ['peer', 'Dev Lake', 'Member', 'Quality', 'Playwright, APIs'],
      ['inactive', 'Inactive fixture'],
      ['expired', 'Expired fixture'],
      ['outside', 'Other team fixture'],
    ];
    for (const [id, name, role = 'Member', specialization = '', skills = ''] of accounts) {
      await repo.addUser({
        id,
        login: id,
        name,
        hash: bcrypt.hashSync('local-' + id + '-26', 10),
        active: id !== 'inactive',
      });
      await repo.addMembership({
        id: 'membership-' + id,
        userId: id,
        role,
        team: id === 'outside' ? 'other' : team,
        tenure: id === 'expired' ? 'previous' : 'current',
        profile: { specialization, skills, github: id === 'member' ? 'https://github.com/example' : '' },
      });
    }
    const head = await identity(repo, 'head');
    const make = (kind, body) => execute(head, kind, null, null, body);
    const project = (title, objective, owner, due) =>
      make('project', {
        title,
        objective,
        owner,
        contributors: ['member', 'peer'],
        priority: 'High',
        due: date(due),
        documentation: 'https://example.org/brief',
        repository: 'https://github.com/example/workshop',
      });
    const lab = await project(
      'Cloud study jam',
      'Prepare a hands-on introduction to cloud services.',
      'cohead',
      8,
    );
    const web = await project(
      'Chapter website',
      'Make the next event easier to find and register for.',
      'head',
      15,
    );
    async function task(title, project, owner, due, category, brief, criteria, stage) {
      let row = await make('task', {
        title,
        projectId: project.id,
        owner,
        due: date(due),
        priority: due <= 1 ? 'High' : 'Normal',
        category,
        brief,
        criteria,
        assign: true,
        testsRequired: true,
      });
      const member = await identity(repo, owner);
      const act = async (ctx, command, data = {}) =>
        (row = await execute(ctx, 'task', row.id, command, {
          version: row.version,
          submissionId: row.latestId,
          ...data,
        }));
      if (stage === 'declined')
        return act(member, 'decline', { reason: 'Lab duty overlaps the rehearsal. Please reassign.' });
      if (stage === 'assigned') return;
      await act(member, 'accept');
      await act(member, 'start');
      if (stage === 'active') return;
      await act(member, 'submit', {
        notes: 'Checked the workshop build on desktop and mobile.',
        evidenceType: 'Testing evidence',
        evidence: 'https://example.org/checks',
        test: 'Passed',
        testNotes: 'Manual walkthrough at 390 and 1440 pixels.',
      });
      if (stage === 'submitted') return;
      await act(head, 'review');
      if (stage === 'review') return;
      if (stage === 'revision')
        return act(head, 'revise', {
          reason: 'Add a keyboard-only run and include the focus order in your notes.',
        });
      await act(head, 'approve');
      await act(head, 'complete');
    }
    await task(
      'Publish the local setup checklist',
      lab,
      'member',
      -3,
      'Documentation',
      'Document the local tools.',
      'Include versions and a smoke test.',
      'completed',
    );
    await task(
      'Check the event filter on small screens',
      web,
      'peer',
      -1,
      'Frontend',
      'Check the month selector.',
      'No horizontal scrolling at 390 px.',
      'active',
    );
    await task(
      'Rehearse the workshop demo',
      lab,
      'peer',
      4,
      'Workshop preparation',
      'Walk through the sample app.',
      'Run from a clean profile.',
      'declined',
    );
    await task(
      'Test keyboard access to the event form',
      web,
      'member',
      1,
      'Testing',
      'Check every field with the keyboard.',
      'Reach submit and return to the first field.',
      'revision',
    );
    await task(
      'Review the cloud lab prerequisites',
      lab,
      'member',
      2,
      'Documentation',
      'Verify the tools on the lab machines.',
      'List missing packages and minimum versions.',
      'assigned',
    );
    await task(
      'Validate the schedule endpoint',
      web,
      'peer',
      2,
      'Backend',
      'Verify event times.',
      'Check empty, upcoming and past schedules.',
      'review',
    );
    await task(
      'Check sign-in on lab machines',
      lab,
      'member',
      0,
      'Testing',
      'Try the workshop sign-in flow in a clean browser.',
      'Record the redirect and the landing page.',
      'submitted',
    );
    await make('request', {
      title: 'Fix the workshop calendar offset',
      brief: 'The calendar entry opens at the wrong hour on mobile.',
      type: 'Bug',
    });
    for (const [i, title] of [
      'First contribution',
      'Run the site locally',
      'Event response fields',
      'Membership schema',
      'Review checklist',
      'Resolve login redirects',
      'Cloud lab guide',
      'Tenure transfer notes',
    ].entries()) {
      await make('resource', {
        title,
        owner: i % 2 ? 'cohead' : 'head',
        topic: options.topic[i],
        tags: i % 2 ? 'setup, reference' : 'chapter, guide',
        url: 'https://example.org/guide/' + i,
      });
    }
    return true;
  });
}
if (require.main === module) {
  assertLocal();
  const repo = openRepository(file);
  seed(repo)
    .then((created) =>
      console.log(created ? 'Fictional workspace created.' : 'Seed already present.', file),
    )
    .finally(() => repo.close());
}
module.exports = { seed };
