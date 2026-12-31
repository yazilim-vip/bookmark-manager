// The container image, with Docker, and with the commands of docs/install.md as they stand there. Only the name, the port,
// and the image are others, because the ones of the documents can belong to the user of this computer.
// A test has the name of its scenario in the specs of packaging, local-program, and agent-tools.
// Without Docker the tests are skipped, because a contributor needs only Node.js and Chrome. In the workflow they fail.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { agent, bookmark, everything, fileOf, freePort, openPage, send, temporary, until } from './program/program.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url)), TAG = `bookmark-manager-test:${process.pid}`;
const NAME = 'bookmark-manager', IMAGE = `ghcr.io/yazilim-vip/${NAME}`;
const execute = (program, args, env = process.env) => execFileSync(program, args, { cwd: ROOT, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const docker = (...args) => execute('docker', args);
const HTML = readFileSync(join(ROOT, 'app/index.html'), 'utf8');

const document = readFileSync(join(ROOT, 'docs/install.md'), 'utf8');
const [START] = document.match(/^docker run -d .* --user .*$/m), [CHECK] = document.match(/^docker exec .* check$/m);
const { mcpServers: { bookmarks: TOOLS } } = JSON.parse(document.match(/^\{.*"command": "docker".*\}$/m)[0]);

let skip = false;
try { docker('version'); } catch { skip = process.env.CI ? false : 'Docker does not run on this computer'; }

before(() => { if (!skip) docker('build', '--quiet', '--tag', TAG, '.'); });
after(() => { if (!skip) docker('image', 'rm', '--force', TAG); });

let last = 0;
const newName = () => `${NAME}-test-${process.pid}-${++last}`;
function replace(text, from, to) {
  assert.ok(text.includes(from), `${from} in: ${text}`);
  return text.replace(from, () => to);
}
const removeLater = (t, name) => t.after(() => { try { docker('rm', '--force', name); } catch { /* it is gone already */ } });
const answers = (port) => until(() => send(port, '/').then(({ status }) => status === 200, () => false), 'start of the container');

// Starts a container with the documented command. `more` changes the command.
async function start(t, folder, { name = newName(), port, more = (command) => command } = {}) {
  port ??= await freePort();
  removeLater(t, name);
  let command = replace(START, `--name ${NAME} `, `--name ${name} `);
  // As the documents say it for another port.
  command = replace(command, '-p 127.0.0.1:8080:8080', `-p 127.0.0.1:${port}:8080 -e BOOKMARKS_PORT=${port}`);
  command = more(command.replace(/ghcr\.io\S+$/, () => TAG));
  assert.ok(command.endsWith(TAG) && !command.includes(` ${NAME} `) && !command.includes(':8080:8080'), command);
  execute('sh', ['-c', command], { ...process.env, FOLDER: folder });
  return { name, port };
}
const toolsOf = (name) => [TOOLS.command, ...TOOLS.args.map((part) => (part === NAME ? name : part))];
const check = (name) => JSON.parse(execute('sh', ['-c', replace(CHECK, ` ${NAME} `, ` ${name} `)]));
function newFolder(t, content) {
  const folder = join(temporary(t), 'My marks');
  mkdirSync(folder);
  if (content) writeFileSync(join(folder, 'bookmarks.jsonl'), content);
  return folder;
}
const inFolder = (folder) => readFileSync(join(folder, 'bookmarks.jsonl'), 'utf8');

test('A container', { skip }, async (t) => {
  const folder = newFolder(t, fileOf(bookmark('a'))), { name, port } = await start(t, folder);
  await answers(port);
  const page = await openPage(port), info = { folder: '/data', place: folder, canChange: false, canWrite: true, chosen: false, rules: 'own' };
  assert.deepEqual((await page.folder()).json, info, 'with the place on the computer');
  assert.equal((await page.read()).text, fileOf(bookmark('a')));
  assert.equal((await page.choose('/tmp', true)).status, 404, 'the page cannot change the folder');
  for (const [, file] of HTML.matchAll(/(?:<script[^>]* src|<link[^>]* href)="([^"]+)"/g)) {
    const { status, bytes } = await send(port, `/${file}`);
    assert.ok(status === 200 && bytes.equals(readFileSync(join(ROOT, 'app', file))), file);
  }
  assert.equal((await send(port, '/server/main.mjs')).status, 404);
  const { ok, tools, web } = check(name);
  assert.deepEqual([ok, tools.count, tools.place, web.address], [true, 7, folder, `http://localhost:${port}`]);
});

test('A container with an empty folder', { skip }, async (t) => {
  const folder = newFolder(t), { port } = await start(t, folder);
  await answers(port);
  assert.deepEqual(Object.keys(everything(folder)), ['AGENTS.md', 'bookmarks.jsonl'].map((name) => join(folder, name)));
  assert.equal((await (await openPage(port)).read()).text, '');
});

test('What the container can do', { skip }, async (t) => {
  // Without a network, there is no port on the computer. So the check in the container says that both parts work.
  const more = (command) => replace(command, /-p \S+/.exec(command)[0], '--network none');
  const { name } = await start(t, newFolder(t), { more });
  await until(() => { try { return check(name).ok; } catch { return false; } }, 'start without a network');
  assert.notEqual(docker('exec', name, 'id', '-u'), '0');
  const [{ Mounts: mounts, HostConfig: host, Config: config }] = JSON.parse(docker('inspect', name));
  assert.deepEqual(mounts.map(({ Destination, RW }) => [Destination, RW]), [['/data', true]]);
  assert.deepEqual([host.ReadonlyRootfs, host.CapDrop, host.CapAdd, host.Privileged], [true, ['ALL'], null, false]);
  assert.throws(() => docker('exec', name, 'touch', '/srv/app/x'), /Read-only file system/);
  assert.equal(JSON.parse(docker('image', 'inspect', TAG))[0].Config.User, 'node', 'no root rights without --user either');
  assert.deepEqual(config.Entrypoint, ['node', '/srv/app/server/main.mjs', 'serve']);
});

test('The files belong to the user', { skip: skip || (process.platform !== 'linux' && 'Docker maps the owner itself on this system') }, async (t) => {
  const folder = newFolder(t), { name, port } = await start(t, folder);
  await answers(port);
  const tools = await agent(t, {}, { command: toolsOf(name), env: process.env });
  await tools.call('add_bookmarks', { bookmarks: [{ url: 'https://a.example/' }] });
  for (const path of Object.keys(everything(folder))) assert.deepEqual([statSync(path).uid, statSync(path).gid], [process.getuid(), process.getgid()], path);
});

test('The terminal closes or the computer starts again', { skip }, async (t) => {
  const folder = newFolder(t), { name, port } = await start(t, folder);
  await answers(port);
  const [{ HostConfig: { RestartPolicy: policy } }] = JSON.parse(docker('inspect', name));
  assert.equal(policy.Name, 'unless-stopped');
  const { value } = await openPage(port);
  docker('restart', name);
  await answers(port);
  assert.notEqual((await openPage(port)).value, value);
});

test('A newer image', { skip }, async (t) => {
  const { port } = await start(t, newFolder(t));
  await answers(port);
  assert.equal((await send(port, '/')).headers['cache-control'], 'no-store');
  for (const file of ['app.js', 'style.css']) assert.equal((await send(port, `/${file}`)).headers['cache-control'], 'no-cache', file);
});

test('A change in the container', { skip }, async (t) => {
  const old = newFolder(t, fileOf(bookmark('old'))), next = newFolder(t), { name, port } = await start(t, old), command = toolsOf(name);
  await answers(port);
  const first = await agent(t, {}, { command, env: process.env });
  assert.deepEqual(await first.call('bookmark_place'), { file: join(old, 'bookmarks.jsonl'), folder: old, broken: 0 });
  await first.call('add_bookmarks', { bookmarks: [{ url: 'https://one.example/' }] });
  assert.match(inFolder(old), /one\.example/);
  const page = await openPage(port), { etag } = (await page.read()).headers, before = everything(old);

  docker('rm', '--force', name);
  await start(t, next, { name, port });
  await answers(port);
  const second = await agent(t, {}, { command, env: process.env });
  assert.equal((await second.call('bookmark_place')).folder, next);
  await second.call('add_bookmarks', { bookmarks: [{ url: 'https://two.example/' }] });
  assert.match(inFolder(next), /two\.example/);
  assert.equal((await (await openPage(port)).save(etag, 'lost')).status, 412, 'a page of the old container saves nothing');
  assert.deepEqual(everything(old), before);
});

test('A container without a folder', { skip }, async (t) => {
  // The command of v0.4.1, in the background, and with a name to find it.
  const name = newName(), port = await freePort();
  removeLater(t, name);
  docker('run', '--rm', '--detach', '--name', name, '-p', `127.0.0.1:${port}:8080`, TAG);
  await answers(port);
  assert.equal((await send(port, '/')).text, HTML, 'the page of the package, without a mark');
  for (const path of ['/api/folder', '/api/bookmarks']) assert.equal((await send(port, path)).status, 404);
  const tools = await agent(t, {}, { command: toolsOf(name), env: process.env });
  for (const [tool, input] of [['bookmark_place', {}], ['add_bookmarks', { bookmarks: [{ url: 'https://a.example/' }] }]]) {
    assert.match((await tools.call(tool, input)).error, /No folder is mounted/);
  }
  assert.throws(() => check(name), 'the check says that something is missing');
  assert.equal(docker('diff', name), '', 'nothing is written into the container');
});

test('The container ends at once', { skip }, async (t) => {
  for (const more of [undefined, (command) => replace(command, '--mount "type=bind,source=$FOLDER,target=/data" ', '')]) {
    const { name, port } = await start(t, newFolder(t), more && { more });
    await answers(port);
    const since = performance.now();
    docker('stop', name);
    assert.ok(performance.now() - since < 2000, `${Math.round(performance.now() - since)} ms`);
    assert.equal(docker('inspect', '--format', '{{.State.ExitCode}}', name), '0');
  }
});

test('The documents name the image of this version', () => {
  const version = readFileSync(join(ROOT, 'app/version.txt'), 'utf8').trim();
  assert.equal(START, 'docker run -d --name bookmark-manager --restart unless-stopped --user "$(id -u):$(id -g)" --read-only --tmpfs /tmp --cap-drop ALL '
    + '--security-opt no-new-privileges -p 127.0.0.1:8080:8080 -e BOOKMARKS_PLACE="$FOLDER" --mount "type=bind,source=$FOLDER,target=/data" '
    + `${IMAGE}:${version}`);
});
