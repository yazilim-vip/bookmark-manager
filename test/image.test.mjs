// The container image, with Docker. It belongs to the specs of packaging and contributing.
// Without Docker the tests are skipped, because a contributor needs only Node.js and Chrome. In the workflow they fail.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
const docker = (...args) => execFileSync('docker', args, { cwd: fileURLToPath(ROOT), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const TAG = `bookmark-manager-test:${process.pid}`;

let skip = false;
try { docker('version'); } catch { skip = process.env.CI ? false : 'Docker does not run on this computer'; }

let container, address;
before(async () => {
  if (skip) return;
  docker('build', '--quiet', '--tag', TAG, '.');
  container = docker('run', '--detach', '--rm', '--read-only', '--tmpfs', '/tmp', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges', '--publish', '127.0.0.1::8080', TAG);
  address = `http://${docker('port', container, '8080').split('\n')[0]}/`;
  for (let left = 50; ; left--) {
    try { await fetch(address); return; } catch (error) { if (!left) throw error; }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
});
after(() => {
  if (container) docker('rm', '--force', container);
  if (!skip) docker('image', 'rm', '--force', TAG);
});

test('A container', { skip }, async () => {
  const names = readdirSync(new URL('app/', ROOT));
  assert.ok(names.includes('index.html'));
  for (const name of names) {
    const answer = await fetch(address + name);
    assert.equal(answer.status, 200, name);
    assert.ok(Buffer.from(await answer.arrayBuffer()).equals(readFileSync(new URL(`app/${name}`, ROOT))), name);
  }
  const start = await fetch(address);
  assert.match(start.headers.get('content-type'), /^text\/html/);
  assert.equal(await start.text(), readFileSync(new URL('app/index.html', ROOT), 'utf8'));
  assert.equal((await fetch(`${address}no-such-file`)).status, 404);
});

// The container of this test runs with a read-only file system and without any right of the system.
test('What the container can do', { skip }, () => {
  assert.notEqual(docker('exec', container, 'id', '-u'), '0');
  assert.deepEqual(JSON.parse(docker('inspect', '--format', '{{json .Mounts}}', container)), []);
});

test('A newer image', { skip }, async () => {
  for (const name of ['', 'app.js', 'style.css']) assert.equal((await fetch(address + name)).headers.get('cache-control'), 'no-cache', name);
});
