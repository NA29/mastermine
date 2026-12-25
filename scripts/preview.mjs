// The built game and its server on this machine, the way they run once deployed. PORT and DATA are for the tests.
import { spawn, spawnSync } from 'node:child_process';
const port = process.env.PORT ?? '4199', data = process.env.DATA ?? '.wrangler/preview';
const at = ['--persist-to', data], opts = { stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' } };
const made = spawnSync('npx', ['wrangler', 'd1', 'execute', 'determine', '--local', ...at, '--file', 'server/schema.sql'], { ...opts, stdio: ['ignore', 'ignore', 'inherit'] });
if (made.status) process.exit(made.status);
const w = spawn('npx', ['wrangler', 'dev', '--port', port, ...at, ...(process.env.ADMIN_KEY ? ['--var', `ADMIN_KEY:${process.env.ADMIN_KEY}`] : [])], opts);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => w.kill(s));
w.on('exit', (c) => process.exit(c ?? 0));
