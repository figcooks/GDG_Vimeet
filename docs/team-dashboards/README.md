# Technical Team Dashboard

[Open the local workspace](http://127.0.0.1:5175/workspace/technical) · [Architecture and permissions](ARCHITECTURE.md) · [Verification log](ACCEPTANCE.md) · [Interface decisions](INTERFACE.md) · [Design brief](DESIGN.md)

## Local setup

Use Node 22.16 or a compatible version with the built-in SQLite module. The development runner uses Vite and Express on one loopback origin. It loads no Mongo connection or Admin credentials. Use the numeric host in the link because the runner checks the Host header.

From the repository root, install the locked dependencies with `npm ci` on a fresh clone. Then run

```sh
npm run seed:technical
npm run dev:technical
```

The seed creates fictional accounts, projects, requests, resources and tasks in `backend/data/technical.sqlite`, which Git ignores. It leaves an existing seed intact. Node 22.16 prints an experimental SQLite warning. Stop a foreground preview with Ctrl+C. Restart with the same development command. For a fresh scenario, stop the server and back up the database under another name before seeding again. Never use a live database or real credentials for this preview.

| Local username | Local password | Expected result |
| --- | --- | --- |
| head | local-head-26 | Technical Head |
| cohead | local-cohead-26 | Technical Co-Head |
| member | local-member-26 | Member with assignments and a revision |
| peer | local-peer-26 | Member with different tasks |
| inactive | local-inactive-26 | Access denied |
| expired | local-expired-26 | Access denied |
| outside | local-outside-26 | Access denied |

Use separate browser profiles to keep sessions independent. Two tabs in the same profile share the session cookie. Use Refresh after a change in another session. The workspace also refreshes on window focus outside an editor. The example evidence and resource links are illustrative.

## Try a review

1. As Head, create a project under Projects, open it and choose New task. Assign a testing task to Anya Finch, provide acceptance criteria and keep passing tests required.
2. As Member, accept the assignment, start work and submit notes, an HTTPS reference and a manual test result.
3. As Head, start review and request changes with specific feedback. As Member, submit a new version.
4. As Co-Head, open the latest evidence, start review, approve the deliverable and complete it. Check Previous submissions, History, Notifications and the project completion count.

## Repeatable checks

```sh
npm run lint -w frontend
node --test backend/workspace/workspace.test.js
npm run build -w frontend
```

For the separate Technical build, run `../node_modules/.bin/vite.cmd build --mode technical --outDir dist/technical` from `frontend` in PowerShell. The normal site build omits the workspace. The existing backend-wide suite is `npm test -w backend`. Run it only in a credential-free test environment because the existing discovery pattern includes a standalone email script.

The optional keyboard check uses installed Chrome and Playwright Core as isolated test tooling. It seeds a temporary SQLite file, starts port 5176, drives three separate browser contexts, then closes the server and discards its temporary fixture. From the repository root in PowerShell run

```powershell
npm install --prefix node_modules/technical-checks --no-audit --no-fund playwright-core@1.66.1
$env:NODE_PATH = (Resolve-Path node_modules/technical-checks/node_modules).Path
node backend/workspace/keyboard-check.js
```

For the design source scan run `npx impeccable detect frontend/src/workspace`. Check authenticated states in a browser separately.
