# Departmental foundation and Technical permissions

## Boundary

The existing npm workspaces use React 19, React Router 6, Vite 6, Tailwind, Express 5, bcrypt, cookies and Mongoose. The public TeamMember collection represents published profiles. Admin has an environment-backed identity and a signed Admin cookie. Neither provides a private member directory, tenure authorization or a departmental task store. There was no departmental migration runner.

The explicit local entry point in `backend/workspace/local.js` mounts Express before the Vite proxy. The browser route lives outside RootLayout, and only the technical mode imports the private shell. Its CSS, native dialogs, typography and focus rules are scoped under `[data-team-workspace]`. The shell reuses local Inter, the existing GDG symbol and line icons. Public navigation, Admin, fonts, deployment configuration and API handlers stay independent.

## Identity and permissions

Persistent users have independent memberships. A Technical membership references a dated tenure, a role and team-specific profile fields. Sign-in verifies bcrypt and requires exactly one eligible Technical membership. The HTTP-only SameSite Strict cookie holds an opaque random token. Its digest is stored with a 12-hour expiry and a membership snapshot. Every protected read and command checks current account, membership, team, role, tenure dates and status, and compares the session snapshot. Logout revokes the token. Admin tokens confer no workspace access. JSON writes have a size cap and an origin check. No client role or team field grants authority.

| Capability | Member | Head and Co-Head |
| --- | --- | --- |
| View tasks, evidence, activity and progress | Own assigned work and its history | Current team and tenure |
| Accept, decline, start, submit or resubmit | Own assignment | Own assignment |
| Create drafts, assign, resolve declines, review and complete | Denied | Allowed within scope. A different lead must review a lead's own submission |
| Read project metadata and tagged resources | Current Technical tenure | Same |
| Create, change or archive projects and maintain resources | Denied | Allowed. Finish or withdraw all tasks before archiving |
| Submit and track requests | Own requests | All scoped requests, including evaluation and conversion |
| Read directory | Active Technical profiles and own work | Active Technical profiles and team work |
| Notifications | Own visible records | Own visible records |
| Manage roles, publish, merge or deploy | Denied | Denied |

A request author can see that the request was converted. The linked task ID is withheld if the assignee is someone else. Task lists, events, submissions, review notes and notification links are filtered on the server. The client derives counts from this authorized snapshot. Completion counts only Completed tasks, with withdrawn work excluded from the denominator.

## Commands and consistency

The API prefix is `/api/workspace`. POST login and logout manage the local cookie. GET session indicates signed-out status or returns an authorized snapshot. GET at the prefix requires a session, as does GET task/:id. POST project, request, resource and task accept validated fields. POST :kind/:id/:command handles edits, archive, request evaluation and conversion, marking a notice read and the explicit task commands in `workflow.js`. The service ignores authority fields and validates ownership references against the current directory. Errors use 400 for invalid input, 401 for invalid sessions, 403 for denied actions, 404 for invisible tasks and 409 for stale versions or invalid transitions.

Draft → Assigned → Accepted → In progress → Submitted → Under review → Approved → Completed. A reasoned decline requires leadership reassignment with fresh acceptance or withdrawal. Requesting changes requires feedback and returns work to In progress. The next delivery appends a numbered version. Review commands require the exact current task version and latest submission ID. Manual test failures block approval. Missing results block it when required. A chapter decision conveys no external test, merge or deployment status. References are validated without network requests.

`api.js` starts a transaction before authorization and dispatches to `service.js` and `workflow.js`. The adapter serializes writers with BEGIN IMMEDIATE. A successful command commits the task, event, evidence or review and in-app notification records together. Notifications only become visible after commit. Event rows include the actor, owner, task ID, previous and next state, reason, timestamp and version. Unique keys prevent duplicate conversions, version numbers, reviews and repeated notice delivery. Due-soon reminders are generated on authenticated reads for today through the next two chapter dates. There is no background sender. Instants use UTC ISO strings, deadlines use calendar dates and CHAPTER_TIMEZONE defaults to Asia/Kolkata.

## Adapter and migration guide

SQLite was available locally while MongoDB was unavailable. `001.sql` installs schema version 1. `002.sql` revokes sessions when the underlying account, membership or tenure changes. The adapter checks user_version and refuses unknown versions. It separates users, memberships, tenures and sessions from scoped records. Each project, request, resource, task, submission, review, event and notice is an individual record with an application ID and JSON payload. Append-only history is protected against updates by a trigger. This implementation reads the current team snapshot in memory per request. It is intended for small local datasets.

1. Back up a stopped workspace and record schema version, counts by kind and scope, task versions and completed counts. Preserve the source read-only during migration.
2. Implement the repository interface exposed by `sqlite.js`. Supply a transaction callback, user and directory lookups, session issuance, lookup and revocation, seed insertions and scoped list, get, insert and update operations. From v1.1.1 the transaction supplies a transaction-bound repository. Service calls await data operations and commit. See [the migration runbook](MIGRATION.md) for isolation, identity and cutover requirements.
3. Map application IDs unchanged. Keep provider IDs inside the adapter. Import users and tenures before memberships, then projects and requests, tasks, submissions, reviews, events and notices. Preserve scope, UTC instants, calendar dates, links and unique keys. Revoke sessions on cutover. Do not import fictional credentials into a live system.
4. Verify foreign keys, missing owners, project and request links, unique task-to-request conversion, contiguous submission numbers, latest IDs, decision references and event versions. Compare totals and completed counts to the source. Run the repository contract, access, concurrency, restart and browser checks against an isolated copy.
5. Cut over only after validation. If validation fails, stop writes, retain the failed copy for reconciliation and reopen the untouched original with the matching application version. For a local rollback, stop the preview and restore the backed-up SQLite file before restarting.

SQLite was tested through restart, migration from version 1 to 2 and a cold backup restored into a separate file. Other providers remain unverified. A future shared identity provider, appointment and tenure management, account recovery, retention, historical grants, multi-membership rules and final self-review policy require chapter decisions. Future Admin services would supply authenticated identity, active memberships and tenure lifecycle changes. This iteration adds no Admin integration.
