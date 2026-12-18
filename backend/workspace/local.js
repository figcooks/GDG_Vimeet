// Explicit local entry point. Never imported by the public API.
const path = require('node:path');
const express = require('express');
const { assertLocal, file, host, port, base } = require('./config');
const { openRepository } = require('./sqlite');
const { workspaceApi } = require('./api');

async function start(database = file, serverPort = port) {
  assertLocal();
  const { createServer } = await import('vite');
  const repo = openRepository(database);
  if (!repo.user('head')) throw Error('Run npm run seed:technical first.');
  const api = express();
  api.disable('x-powered-by');
  api.use(base, workspaceApi(repo, serverPort));
  const server = await createServer({
    root: path.resolve(__dirname, '../../frontend'),
    mode: 'technical',
    server: {
      host,
      port: serverPort,
      strictPort: true,
      cors: false,
      fs: {
        allow: [
          path.resolve(__dirname, '../../frontend'),
          path.resolve(__dirname, '../../node_modules'),
        ],
        deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/*.sqlite*', '**/backend/data/**'],
      },
    },
    plugins: [
      {
        name: 'technical-local',
        configureServer(vite) {
          vite.middlewares.use((req, res, next) => {
            if (req.headers.host !== host + ':' + serverPort) return res.writeHead(403).end();
            if (req.url.startsWith(base)) return api(req, res);
            next();
          });
          vite.httpServer.once('close', () => repo.close());
        },
      },
    ],
  });
  await server.listen();
  console.log('Technical workspace at http://' + host + ':' + serverPort + '/workspace/technical');
  return server;
}
if (require.main === module)
  start().catch((err) => {
    console.error(err);
    process.exit(1);
  });
module.exports = { start };
