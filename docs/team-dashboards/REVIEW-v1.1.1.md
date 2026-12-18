# Technical Dashboard v1.1.1

[Local preview](http://127.0.0.1:5175/workspace/technical) · [Screenshot gallery](review-v1.1.1/index.html) · [Database assessment and migration plan](MIGRATION.md) · [Accounts and test commands](README.md)

## Decision

Keep the current SQLite preview. The adapter and scoped records can support further departments after their policies and trusted routes are defined. This review changes no schema and moves no records. Admin authentication and user provisioning still require a separately authorized backend project. Existing public member documents are unsuitable as authorization records.

## Confirmed defects and changes

- The SQLite transaction committed immediately if the callback returned a promise. A later rejection could leave a partial write. Transactions now pass their own repository into the callback, await it and serialize access on the single SQLite connection. Services await data calls. The new delayed-provider tests exercise the same API and a rejection followed by a concurrent read.
- The directory passed through arbitrary profile properties. The identity service now returns only explicit display and membership fields. A regression test injects a private field.
- The review total included the lead's own submissions while the queue mixed reviews, declines and overdue work. The counter, filter and queue now share one eligibility check. Follow-up work has a separate list.
- An accepted assignment could disappear from a member's immediate queue. Continue working surfaces accepted and in-progress assignments. Waiting states explain who acts next.
- Starting work or starting review required confirmation without collecting data. Both now take one action and retain server version checks. Approval, decline, withdrawal, revision and completion remain deliberate decisions.

## Visual review by section

Interface Design guided the role and action hierarchy. Impeccable guided the critique, simplification, source scan and rendered checks. The scoped brief governs color, local Inter and density. IBM contributed grid alignment and restrained separators. No public style changes were necessary.

| Section | Finding and action |
| --- | --- |
| Head | Reviewable versions come first, followed by declined, overdue and pending work. The count opens the same review set. |
| Co-Head | Identical authority and ordering. The role is visible in the header even with the sidebar closed. A lead needs another reviewer for their own delivery. |
| Member | Assignments and revision requests lead. Accepted work remains reachable on the overview. The next action identifies whether to respond, start, submit or revise. |
| Sidebar and overview | The repeated page title in the header now identifies the role. The rail retains eight destinations and account controls. No decorative charts, hero text or added navigation groups. Removed redundant count backgrounds and card outlines from the secondary column. |
| Projects and detail | Progress counts completed tasks within the viewer's scope. Preserve objectives, people, links and deadlines. Keep archive secondary. Sparse projects do not need filler metrics. |
| Task management | Added desktop column headings and tighter rows. Replaced repeated status badge backgrounds in lists with colored text. On phones, search and status stay visible while additional filters collapse behind a count. |
| Task detail | Keep the status label and acceptance criteria. Empty assignment panels now explain pending owner or lead action. |
| Requests | Make Evaluate the first action on new intake. Keep conversion linked to one task. A bug tracks team resolution without claiming that GitHub closed anything. |
| Submissions and review | Version, test record and evidence stay beside acceptance criteria on desktop. The mobile screenshots include the evidence and decision area. Prior versions remain folded. |
| Knowledge base | Search by topic, owner and tags supports handover. Keep references external and edit secondary. |
| Team | Roles, expertise and permitted task links support assignment decisions. Keep role administration outside the directory. |
| Activity | Repeated titles obscured consecutive changes. The event and actor now lead each row, followed by task and time. |
| Notifications | Retain unread filtering and individual acknowledgement. Activity is the shared work record. Notifications are personal reminders. |
| Editors and empty states | Native forms, keyboard focus and save errors remain. Long forms scroll inside the dialog. The empty task search offers reset without inventing sample results. |

## GitHub and remaining priorities

No code editor, mirrored issue lifecycle, diff viewer, automated CI status, OAuth or release control was present. Removing project repositories, optional issue references or PR evidence would break the organizational handoff. Retain those links and the chapter acceptance record. Neither manual tests nor a completed task proves a merge or deployment.

**Essential before shared use** — Agree on identity binding and access revocation, replace fictional onboarding with verified accounts, establish recovery and retention ownership, and validate the selected provider's transaction and backup behavior. If a Mongo adapter is selected, follow the separate rehearsal and rollback plan. Current reads load the whole authorized snapshot and check deadlines on demand.

**Optional improvements** — Add saved personal views, bulk read controls and paging when list sizes justify them. Keep all of these separate from GitHub code review.

## Regression evidence

| Check | Result |
| --- | --- |
| Backend | PASS · 109/109 including the original suite, delayed adapter operations, rollback ordering and profile allowlisting |
| Keyboard workflow | PASS · separate Member, Head and Co-Head Chrome sessions, two submission versions, approval and completion |
| Lint and both builds | PASS · standard main JS and CSS retained their baseline hashes. No standalone type checker configured |
| Authenticated accessibility | PASS · axe reported zero violations on eight views and a task editor. Sampled text contrast ranged from 6.33 to 15.65 to 1. Focus outline was 2 px. Automated checks do not establish complete accessibility conformance |
| Impeccable | PASS · seven dashboard files scanned without reported findings. Source matching only, supplemented by browser review |
| Public and Admin regression | PASS · six images matched the baseline byte for byte with local Admin sign-in and empty Mongo list fixtures |
| Live MongoDB and shared Admin integration | UNVERIFIED · no live connection, migration, second production database or Admin change |

## Screenshot index

Chrome captured fictional workspace data at 1920×1080 and 390×844. Open the gallery locally to switch between the original and refined views. Some mobile detail shots are scrolled to the decision area.

| Screen | Desktop | Mobile |
| --- | --- | --- |
| Head overview | [Desktop](review-v1.1.1/final/desktop/head-overview.png) | [Mobile](review-v1.1.1/final/mobile/head-overview.png) |
| Co-Head overview | [Desktop](review-v1.1.1/final/desktop/cohead-overview.png) | [Mobile](review-v1.1.1/final/mobile/cohead-overview.png) |
| Member overview | [Desktop](review-v1.1.1/final/desktop/member-overview.png) | [Mobile](review-v1.1.1/final/mobile/member-overview.png) |
| Projects | [Desktop](review-v1.1.1/final/desktop/projects.png) | [Mobile](review-v1.1.1/final/mobile/projects.png) |
| Project details | [Desktop](review-v1.1.1/final/desktop/project-detail.png) | [Mobile](review-v1.1.1/final/mobile/project-detail.png) |
| Task management | [Desktop](review-v1.1.1/final/desktop/tasks.png) | [Mobile](review-v1.1.1/final/mobile/tasks.png) |
| Member assignment | [Desktop](review-v1.1.1/final/desktop/task-detail.png) | [Mobile](review-v1.1.1/final/mobile/task-detail.png) |
| Technical requests | [Desktop](review-v1.1.1/final/desktop/requests.png) | [Mobile](review-v1.1.1/final/mobile/requests.png) |
| Submitted work | [Desktop](review-v1.1.1/final/desktop/submission.png) | [Mobile](review-v1.1.1/final/mobile/submission.png) |
| Chapter review | [Desktop](review-v1.1.1/final/desktop/review.png) | [Mobile](review-v1.1.1/final/mobile/review.png) |
| Revision feedback | [Desktop](review-v1.1.1/final/desktop/revision.png) | [Mobile](review-v1.1.1/final/mobile/revision.png) |
| Resubmit work | [Desktop](review-v1.1.1/final/desktop/submit.png) | [Mobile](review-v1.1.1/final/mobile/submit.png) |
| Request changes | [Desktop](review-v1.1.1/final/desktop/feedback.png) | [Mobile](review-v1.1.1/final/mobile/feedback.png) |
| Knowledge base | [Desktop](review-v1.1.1/final/desktop/knowledge.png) | [Mobile](review-v1.1.1/final/mobile/knowledge.png) |
| Team directory | [Desktop](review-v1.1.1/final/desktop/team.png) | [Mobile](review-v1.1.1/final/mobile/team.png) |
| Activity | [Desktop](review-v1.1.1/final/desktop/activity.png) | [Mobile](review-v1.1.1/final/mobile/activity.png) |
| Notifications | [Desktop](review-v1.1.1/final/desktop/inbox.png) | [Mobile](review-v1.1.1/final/mobile/inbox.png) |
| Create project | [Desktop](review-v1.1.1/final/desktop/new-project.png) | [Mobile](review-v1.1.1/final/mobile/new-project.png) |
| Edit project | [Desktop](review-v1.1.1/final/desktop/edit-project.png) | [Mobile](review-v1.1.1/final/mobile/edit-project.png) |
| Create task | [Desktop](review-v1.1.1/final/desktop/new-task.png) | [Mobile](review-v1.1.1/final/mobile/new-task.png) |
| Create request | [Desktop](review-v1.1.1/final/desktop/new-request.png) | [Mobile](review-v1.1.1/final/mobile/new-request.png) |
| Evaluate request | [Desktop](review-v1.1.1/final/desktop/evaluate.png) | [Mobile](review-v1.1.1/final/mobile/evaluate.png) |
| Create resource | [Desktop](review-v1.1.1/final/desktop/new-resource.png) | [Mobile](review-v1.1.1/final/mobile/new-resource.png) |
| Edit resource | [Desktop](review-v1.1.1/final/desktop/edit-resource.png) | [Mobile](review-v1.1.1/final/mobile/edit-resource.png) |
| Empty task search | [Desktop](review-v1.1.1/final/desktop/empty.png) | [Mobile](review-v1.1.1/final/mobile/empty.png) |
