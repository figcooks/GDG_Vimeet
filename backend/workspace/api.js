const express = require('express');
const cookieParser = require('cookie-parser');
const { createRateLimiter } = require('../middleware/rateLimit');
const { authorize, login, digest } = require('./auth');
const { check, WorkspaceError } = require('./validation');
const { execute, snapshot } = require('./service');
const { find } = require('./workflow');
const { base, cookie, ttl, host, port } = require('./config');

function workspaceApi(repo, serverPort = port) {
  const api = express.Router();
  const options = { httpOnly: true, sameSite: 'strict', path: base };
  api.use(
    (req, res, next) => {
      res.set('Cache-Control', 'no-store');
      if (req.headers.origin)
        check(req.headers.origin === 'http://' + host + ':' + serverPort, 403, 'Invalid origin.');
      if (req.method !== 'GET') check(req.is('application/json'), 415, 'JSON required.');
      next();
    },
    express.json({ limit: '32kb' }),
    cookieParser(),
  );
  api.post(
    '/login',
    createRateLimiter({ windowMs: 60000, windowMax: 25, message: 'Try again in a minute.' }),
    async (req, res) => {
      const token = await repo.transaction((tx) => login(tx, req.body));
      res.cookie(cookie, token, { ...options, maxAge: ttl }).json({ ok: true });
    },
  );
  api.post('/logout', async (req, res) => {
    if (req.cookies[cookie]) await repo.transaction((tx) => tx.revoke(digest(req.cookies[cookie])));
    res.clearCookie(cookie, options).json({ ok: true });
  });
  function route(handler) {
    return async (req, res) =>
      res.json(
        await repo.transaction(async (tx) =>
          handler(await authorize(tx, req.cookies[cookie]), req.params, req.body),
        ),
      );
  }
  // The sign-in screen can check for a session without an expected HTTP error.
  api.get('/session', (req, res) => {
    if (!req.cookies[cookie]) return res.json({ authenticated: false });
    return route(async (ctx) => ({ authenticated: true, ...(await snapshot(ctx)) }))(req, res);
  });
  api.get('/', route(snapshot));
  api.get(
    '/task/:id',
    route((ctx, p) => find(ctx, 'task', p.id)),
  );
  api.post(
    ['/:kind', '/:kind/:id/:command'],
    route((ctx, p, body) => execute(ctx, p.kind, p.id, p.command, body)),
  );
  api.use((req, res) => res.status(404).json({ error: 'Unknown workspace route.' }));
  api.use((err, req, res, next) => {
    if (err instanceof WorkspaceError) return res.status(err.status).json({ error: err.message });
    if (err.status === 413 || err.status === 400)
      return res.status(err.status).json({ error: 'Invalid or oversized data.' });
    console.error('Workspace operation failed', err.code);
    res.status(500).json({ error: 'Could not save or load the workspace. Try again.' });
  });
  return api;
}
module.exports = { workspaceApi };
