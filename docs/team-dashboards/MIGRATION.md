# v1.1.1 storage and identity review

**Decision** — Retain the SQLite preview. No provider switch, live connection, second production database, new Admin route or data import is part of this review.

## What the two systems actually share

| Question | Finding |
| --- | --- |
| Storage boundary | Express hands a transaction-scoped repository to authentication, authorization and command handlers. SQL, JSON extraction, PRAGMAs, triggers and row ordering stay in the SQLite adapter and migrations. The contract is structural JavaScript. Tests also use direct SQLite calls to exercise invalidation. |
| Reuse | Users, dated memberships, sessions, scoped storage, history and workflow rules are reusable. The local entry point still chooses SQLite, the server selects Technical, and Technical owns its categories, resource types and review gates. A future route must inject a trusted scope and policy. Do not take team or role from a request body. |
| IDs | Work entities use application UUIDs and references. Seed identities are stable fictional strings. Notices have deterministic composite IDs. No ObjectId or SQLite rowid crosses the workspace API. Preserve IDs as strings, including notice IDs. The public Mongoose TeamMember document's _id and free-text role have no authority here. |
| Can MongoDB replace SQLite? | Feasible without changing the React screens or workflow commands. It requires a real adapter, indexes, transaction and revocation parity, ordering, connection configuration and validation. This is untested. The previous synchronous assumption would have committed before a promise settled. This iteration awaits reads, writes and commit with transaction-bound methods. SQLite serializes asynchronous callbacks on its single connection. |
| Identity and duplication | Admin data uses Mongoose. Admin login in backend/routes/admin.js checks ADMIN_USERNAME and ADMIN_PASSWORD_HASH and issues the gdg_admin_session JWT via middleware/adminAuth.js. There is no matching Admin user table to copy. The workspace uses permanent users, a gdg_workspace opaque session and dated memberships. A person needs one identity, with separate grants per scope and tenure. |
| Integration effort | Shared identity and Admin authorization are substantial backend work. Task, review and resource features can remain intact. Provisioning, policy ownership, session revocation and controlled binding to public records are prerequisites. Never infer membership from a public listing or an application. |

## Proposed migration runbook

These steps are future work requiring separate authorization. Use synthetic records in an isolated rehearsal. Never promote this preview's seed accounts, sessions, hashes or example work into a live deployment.

1. **Inventory and freeze.** Pin the source revision and schema version. Verify that the intended existing Mongo deployment supports multi-document transactions and has sufficient capacity. Stop if it does not. Test restoration first. During the approved cutover, pause workspace writes including reminder generation. Take a cold SQLite backup, verify integrity and foreign keys and capture per-scope record counts, hashes, latest versions and completed counts. Keep the previous application and source available read-only.
2. **Implement the adapter.** Keep provider selection at the composition root. Implement transaction(work) using a database session and a transaction-local tx. Implement user, directory, session, issue, revoke and the synchronous scoped(scope) factory. Its list, get, insert and update operations may return promises. Return plain DTOs, preserve dates as YYYY-MM-DD and instants as UTC ISO strings. Project approved directory fields only. Serialize conflicting commands by task version and use the same transaction for events, evidence and notices. Recheck authorization on transaction retry. Use a shared scope revision or equivalent serialization guard for cross-document checks such as archive versus task creation and membership revocation versus approval.
3. **Create versioned indexes in the intended existing database.** Keep workspace collections distinct from public models. Use the following mapping. Mongo internal IDs stay private.

| Source | Target and constraints |
| --- | --- |
| users | users with unique application id and normalized login, plus a unique verified issuer and subject mapping for shared sign-in |
| tenures | tenures with unique id, active flag and chapter start and end dates |
| memberships | memberships with unique id and unique (userId, team, tenure), current role and profile. Index team, tenure and active. |
| sessions | Start empty. Store unique token digest and expiry, check expiry on access and revoke when identity, membership or tenure changes. |
| records | workspaceRecords with kind, id, team, tenure, data and sequence. Unique (kind,id). Index (team,tenure,kind,sequence descending). Carry source insertion order into sequence because multiple events can share a timestamp. |
| task, submission, review, event, notice | Partial unique indexes for task requestId when present, submission (taskId,number), review submissionId and event (taskId,version). Keep the notice id unique. Enforce immutable submissions, reviews and events in the adapter and database permissions. |

4. **Bind identity deliberately.** Establish one canonical user per verified subject. Require a reviewed mapping for any existing operator. Resolve collisions manually. Record an explicit organization Admin grant separately from team memberships. Keep public profiles linked only through an optional reviewed mapping. Adapt each authentication method to a common principal and resolve privileges server-side on every request. Preserve the current Admin flow until independently tested. Invalidate old sessions at handoff. Never treat a Technical lead as an administrator.
5. **Copy and reconcile.** Export authorized source data into a versioned manifest. Load identities and tenures, memberships, projects, resources and requests, tasks, submissions, decisions, events and notices. Resolve request-to-task and latest-submission back-references in a second validation pass. Make reruns idempotent by application ID and reject differing payloads. Verify every reference, role, scope, contiguous submission number, latest decision, event version, deduplication key and completion count. Compare canonical per-record hashes and per-scope totals with zero unexplained differences.
6. **Validate and switch.** Run the same API, repository, concurrent-command, denial, restart, keyboard and public isolation tests against an isolated Mongo adapter. Test transaction retries, simultaneous revocation, migration reruns and recovery. Require passing results before routing reads to the target. Validate read-only results, then enable a single writer. Never dual-write from the browser.
7. **Rollback.** Before new writes, restore the old provider configuration and original source, revoke sessions and repeat smoke tests. After new writes, freeze both sides, preserve the target, export the post-cutover delta, replay it by application ID and version into a restored copy and repeat reconciliation before reopening. If reconciliation fails, keep writes paused. Do not silently discard new work.

## Remaining decisions

Confirm the identity issuer, who authorizes Admin grants, how overlapping tenures are resolved, whether historical access is permitted and how long to retain evidence. The local flow denies ambiguous memberships and self-review. Full snapshot reads and on-read reminders are acceptable for this preview. Introduce scoped queries, paging and background delivery only when usage warrants them.
