const bcrypt = require('bcryptjs');
const { file, team, today, addDays, assertLocal } = require('./config');
const { openRepository } = require('./sqlite');
const { identity } = require('./auth');
const { execute } = require('./service');
const { options } = require('./validation');

function seed(repo) {
  assertLocal();
  return repo.transaction(() => {
    if (repo.user('head')) return false;
    const date = (n) => addDays(today(), n);
    repo.addTenure('current', date(-120), date(245));
    repo.addTenure('previous', date(-500), date(-121));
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
      repo.addUser({
        id,
        login: id,
        name,
        hash: bcrypt.hashSync('local-' + id + '-26', 10),
        active: id !== 'inactive',
      });
      repo.addMembership({
        id: 'membership-' + id,
        userId: id,
        role,
        team: id === 'outside' ? 'other' : team,
        tenure: id === 'expired' ? 'previous' : 'current',
        profile: { specialization, skills, github: id === 'member' ? 'https://github.com/example' : '' },
      });
    }
    const head = identity(repo, 'head');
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
    const lab = project(
      'Cloud study jam',
      'Prepare a hands-on introduction to cloud services.',
      'cohead',
      8,
    );
    const web = project(
      'Chapter website',
      'Make the next event easier to find and register for.',
      'head',
      15,
    );
    function task(title, project, owner, due, category, brief, criteria, stage) {
      let row = make('task', {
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
      const member = identity(repo, owner);
      const act = (ctx, command, data = {}) =>
        (row = execute(ctx, 'task', row.id, command, {
          version: row.version,
          submissionId: row.latestId,
          ...data,
        }));
      if (stage === 'declined')
        return act(member, 'decline', { reason: 'Lab duty overlaps the rehearsal. Please reassign.' });
      if (stage === 'assigned') return;
      act(member, 'accept');
      act(member, 'start');
      if (stage === 'active') return;
      act(member, 'submit', {
        notes: 'Checked the workshop build on desktop and mobile.',
        evidenceType: 'Testing evidence',
        evidence: 'https://example.org/checks',
        test: 'Passed',
        testNotes: 'Manual walkthrough at 390 and 1440 pixels.',
      });
      if (stage === 'submitted') return;
      act(head, 'review');
      if (stage === 'review') return;
      if (stage === 'revision')
        return act(head, 'revise', {
          reason: 'Add a keyboard-only run and include the focus order in your notes.',
        });
      act(head, 'approve');
      act(head, 'complete');
    }
    task(
      'Publish the local setup checklist',
      lab,
      'member',
      -3,
      'Documentation',
      'Document the local tools.',
      'Include versions and a smoke test.',
      'completed',
    );
    task(
      'Check the event filter on small screens',
      web,
      'peer',
      -1,
      'Frontend',
      'Check the month selector.',
      'No horizontal scrolling at 390 px.',
      'active',
    );
    task(
      'Rehearse the workshop demo',
      lab,
      'peer',
      4,
      'Workshop preparation',
      'Walk through the sample app.',
      'Run from a clean profile.',
      'declined',
    );
    task(
      'Test keyboard access to the event form',
      web,
      'member',
      1,
      'Testing',
      'Check every field with the keyboard.',
      'Reach submit and return to the first field.',
      'revision',
    );
    task(
      'Review the cloud lab prerequisites',
      lab,
      'member',
      2,
      'Documentation',
      'Verify the tools on the lab machines.',
      'List missing packages and minimum versions.',
      'assigned',
    );
    task(
      'Validate the schedule endpoint',
      web,
      'peer',
      2,
      'Backend',
      'Verify event times.',
      'Check empty, upcoming and past schedules.',
      'review',
    );
    task(
      'Check sign-in on lab machines',
      lab,
      'member',
      0,
      'Testing',
      'Try the workshop sign-in flow in a clean browser.',
      'Record the redirect and the landing page.',
      'submitted',
    );
    make('request', {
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
      make('resource', {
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
  try {
    console.log(seed(repo) ? 'Fictional workspace created.' : 'Seed already present. No changes.', file);
  } finally {
    repo.close();
  }
}
module.exports = { seed };
