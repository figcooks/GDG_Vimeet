# Technical implementation and acceptance log

## Scope and sequence

The Technical Dashboard implementation prompt governs this local iteration. The architecture PDF supplies workflows and proposed contracts. The customized scoped brief takes precedence over the original IBM marketing reference.

1. Inspected the repository on main and recorded checkpoint `codex/technical-checkpoint` at `95153f3`. Created `codex/technical-dashboard`. Left the pre-existing untracked skills and skills lock alone.
2. Captured the baseline with Chrome. Frontend lint and build passed and the backend passed 96 tests. Local MongoDB was unavailable. No deployment credentials or production data were used.
3. Installed Interface Design for Codex globally and Impeccable 4.13.16 for Codex in the project. Declined hooks. Used the local skill files for the queue design, critique, accessibility checks, simplification and visual refinement. Kept the brief and design decisions here. No root design initialization.
4. Added the isolated SQLite adapter, authenticated command API, repeatable seed and repository tests in `backend/workspace` and two local commands in `package.json`. Added the private React shell in `frontend/src/workspace` and a mode-gated route in `frontend/src/main.jsx`.
5. Verified the browser flows and reviewed the rendered layout. Kept evidence beside the criteria, split overdue dates onto intentional lines, restored focus when closing an editor, added unread filtering and preserved form values after failed saves. Added session revocation, backup recovery coverage and bug resolution visibility during the architecture cross-check.

## Architecture v2 cross-check

| PDF sections and diagrams | Application to Technical |
| --- | --- |
| §2.2, S2 on page 19 | Validate credentials, active account, membership, role, team and tenure before opening the shell. Revalidate in each protected transaction. |
| §2.2, S3 and S4 on pages 20–21 | Use the corrected review branch on page 5. A revision returns to work and fresh review. A decline retains its reason until leadership resolves the assignment. |
| §2.3, S5 on page 22 | Requirements and bugs share evaluation, priority, assignment, evidence, testing and chapter approval. Resolution follows completion. GitHub retains code review, merges and deployment. Documentation and handover references live in the knowledge base. |
| §4 and S1 on page 18 | The server scopes membership and records. Head and Co-Head use the same policy. There are no implicit Admin grants. |
| §§6 and 9 | Separate permanent users, dated tenures, memberships, scoped work, immutable evidence and decision records. |
| §§13.1–13.4 | Explicit commands, optimistic versions, atomic history and persisted notices. Exercise access denial, conflicts, rollback, restart, isolated restoration and privacy. |
| §13.5 | The local defaults and remaining organizational choices are recorded in [Architecture](ARCHITECTURE.md). |

The diagram's wider roadmap does not authorize other departments, cross-team sharing, Admin integration, publication, deployments, GitHub automation or AI access in this iteration.

## Acceptance results

| Check | Status | Evidence |
| --- | --- | --- |
| Frontend lint and standard build | PASS | ESLint passed. The default build kept baseline `index-w2awF2zO.js` and `index-B-Cdh_DP.css` and omitted workspace assets. |
| Technical build | PASS | Vite mode technical produced separate workspace JS and CSS chunks. |
| Type checking | UNVERIFIED | This JavaScript repository has no configured type-check command. |
| Backend and repository contracts | PASS | 107 passed, 0 failed. Eleven workspace tests cover validation, scope, atomic rollback, immutability, workflow, concurrency, restore and persistence. The existing email script skipped sending with absent credentials. |
| Google Cloud workshop | PASS | Three separate signed-in Chrome contexts. Head created a project and assigned registration testing. Member accepted, started, submitted, received feedback and resubmitted. Co-Head reviewed v2, approved and completed. [Review](screenshots/review.png) |
| Restart, migration and restore | PASS | After server restart the workshop retained 11 events, two submissions, leadership notifications and one completed task out of one. Seed rerun preserved work. Schema 1 upgraded to 2. SQLite integrity returned ok with zero foreign-key failures. A cold test restore preserved history and access boundaries. |
| Leadership and intake | PASS | Both roles evaluated, prioritized, converted once, reassigned, withdrew and archived in API tests. Project and resource edits enforced scope. Chrome fixtures checked linked bug statuses and hidden task links. |
| Workflow gates | PASS | Rejected missing decline reasons, blank feedback, malformed URLs, missing evidence, absent required tests, failures, self-review, member approval, skipped steps and stale decisions. Concurrent duplicate submit yielded one success and one conflict. |
| Direct access | PASS | Anonymous, inactive, expired, wrong-team and another member's known task ID denied. Existing sessions revoked after account or membership changes. Direct task navigation showed the denied state. |
| Private content isolation | PASS | Public team and faculty route tests with fixture collections excluded private IDs, titles and notes even with the workspace cookie. No public backend handler changed. |
| Keyboard and forms | PASS | A repeatable Chrome test used Tab, Enter and keyboard input through a complete revision and approval cycle. Tested Escape, drawer, dialog focus return, native select, empty results, filters and scroll restoration. Invalid saves and a real two-session [conflict](screenshots/conflict.png) preserved input. |
| Responsive layout | PASS | No horizontal overflow detected at [390×844](screenshots/member-390.png), [768×1024](screenshots/head-768.png), [1440×900](screenshots/head-1440.png) and [1920×1080](screenshots/head-1920.png). Also checked 320 px, an injected long title and [200% Chrome zoom](screenshots/nativeZoom.png). At 200% the first task ended at 387 px in a 402 px high viewport. |
| Contrast and accessibility | PASS | Rendered primary 6.39, hover 9.14, [disabled approval](screenshots/blocked.png) 6.87, muted text 6.33, amber 6.17, red 5.55 and selected 7.98 to 1. Focus showed a 2 px blue outline. Axe WCAG A/AA checks reported zero violations on the eight authenticated views and task editor. No unexpected console exceptions in the verified flows. |
| Impeccable detector | PASS | The requested scoped command scanned seven files and emitted no findings. Its regex-only mode omitted parsed-page rules. Browser measurements and axe supplied separate evidence. |
| Public and Admin visual regression | PASS | All six 1440×900 reduced-motion captures were byte-identical before and after. Authenticated Admin used a fictional local account. Team, faculty and application reads used empty fixtures. |
| Live Mongo-backed Admin records | BLOCKED | Local MongoDB refused the connection. Production was excluded. |
| Future provider migration | UNVERIFIED | Only the local SQLite adapter was exercised. |
| Scope and Git | PASS | No deployment, push, PR, CI changes, external messages, other dashboards or Admin integration. |

### Baseline screenshot hashes

The first 12 SHA-256 characters matched for each before and after pair.

| Route | Hash prefix |
| --- | --- |
| / | 3617A428E81F |
| /events | CA904F9C64AE |
| /team | C7E278A7F3CB |
| /contact | 6BD449B85A60 |
| /admin | 3F54626B8F77 |
| /admin/dashboard | B34E46F3AF97 |

See [local setup](README.md) for credentials, startup, browser test commands and scope limitations.
