// The web part, with real requests. The tests of the page itself run in Chrome.
// A test has the name of its scenario in the spec of local-program.
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { connect, createServer as createPlain } from 'node:net';
import { networkInterfaces } from 'node:os';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { examine, pathFrom } from '../../app/server/folder.mjs';
import { whoHas } from '../../app/server/port.mjs';
import { stop } from '../../app/server/running.mjs';
import { fromConfig, fromContainer } from '../../app/server/source.mjs';
import { createWeb, markPage } from '../../app/server/web.mjs';
import { APP, bookmark, changeConfig, computer, everything, fileOf, freePort, install, isWindows, openPage, run, send, serve, temporary } from './program.mjs';

const HTML = readFileSync(join(APP, 'index.html'), 'utf8');

test('The first start', async (t) => {
  const pc = await install(t), { page, port } = await serve(t, pc);
  assert.match(readFileSync(join(pc.setup.folder, 'AGENTS.md'), 'utf8'), /bookmarks\.jsonl/);
  const { status, json } = await page.folder();
  assert.equal(status, 200);
  assert.deepEqual(json, { folder: pc.setup.folder, place: pc.setup.folder, canChange: true, canWrite: true, chosen: false, rules: 'own' });
  const first = await page.read();
  assert.deepEqual([first.status, first.text, first.headers['x-folder']], [200, '', encodeURIComponent(pc.setup.folder)]);
  assert.equal(first.headers['content-type'], 'application/octet-stream');

  const { text } = await send(port, '/');
  assert.equal(text, HTML.replace("connect-src 'none'", "connect-src 'self'").replace(/(http-equiv.*\n)/, `$1<meta name="program" content="${page.value}">\n`));
});

test('A save of the page', async (t) => {
  const pc = await install(t), { page } = await serve(t, pc), before = (await page.read()).headers.etag;
  assert.match(before, /^"[\da-f]{64}"$/);
  const same = await page.read(before);
  assert.deepEqual([same.status, same.text, same.headers.etag], [304, '', before]);

  const saved = await page.save(before, fileOf(bookmark('a')));
  assert.deepEqual([saved.status, saved.text, saved.headers['x-folder']], [204, '', encodeURIComponent(pc.setup.folder)]);
  assert.notEqual(saved.headers.etag, before);
  assert.equal(pc.text(), fileOf(bookmark('a')));
  assert.equal((await page.read(saved.headers.etag)).status, 304);

  for (const stamp of [before, saved.headers.etag.replaceAll('"', ''), undefined]) {
    const { status, json } = await page.send('PUT', '/api/bookmarks', { headers: stamp && { 'If-Match': stamp }, body: 'lost' });
    assert.deepEqual([status, json], [412, { error: 'changed' }]);
  }
  assert.equal(pc.text(), fileOf(bookmark('a')));
});

test('The size of a request has a limit', { timeout: 60000 }, async (t) => {
  const pc = await install(t), { page } = await serve(t, pc), { headers: { etag } } = await page.read();
  const large = await page.save(etag, Buffer.alloc(64 * 1024 * 1024 + 1, 'x'));
  assert.deepEqual([large.status, large.json], [413, { error: 'too-large' }]);
  assert.equal((await page.choose('x'.repeat(70000))).status, 413);
  assert.equal(pc.text(), '');
});

test('The errors of the file', async (t) => {
  const pc = await install(t), { page } = await serve(t, pc), { etag } = (await page.read()).headers;
  if (!isWindows && process.getuid() !== 0) {
    chmodSync(pc.file, 0o400);
    assert.equal((await page.folder()).json.canWrite, false);
    assert.deepEqual((await page.save(etag, 'x')).json, { error: 'not-saved', folder: pc.setup.folder });
    chmodSync(pc.file, 0);
    const { status, json } = await page.read();
    assert.deepEqual([status, json], [403, { error: 'not-readable', folder: pc.setup.folder }]);
    chmodSync(pc.file, 0o600);
  }
  writeFileSync(pc.setup.config, '{');
  for (const answer of [await page.read(), await page.folder(), await page.save(etag, 'x'), await page.choose(pc.setup.folder)]) {
    assert.deepEqual([answer.status, answer.json], [500, { error: 'config', path: pc.setup.config }]);
  }
  assert.equal(pc.text(), '');
});

test('A file that stays blocked', async (t) => {
  const pc = await install(t), port = await freePort(), source = fromConfig(pc.setup.config);
  // The lock of a process that lives and never ends its save.
  writeFileSync(source.lock, '0');
  const timer = setInterval(() => writeFileSync(source.lock, `${Math.random()}`), 200), start = Date.now();
  t.after(() => clearInterval(timer));
  const page = await inProcess(t, source, port), { etag } = (await page.read()).headers;
  const { status, json } = await page.save(etag, 'x');
  assert.deepEqual([status, json], [503, { error: 'busy', folder: pc.setup.folder }]);
  assert.ok(Date.now() - start < 40000);
  assert.equal(pc.text(), '');
});

// The change of the folder

test('A folder with bookmarks', async (t) => {
  const pc = await install(t, fileOf(bookmark('old'))), { page } = await serve(t, pc), old = everything(pc.setup.folder);
  const folder = join(pc.root, 'Mine & yours');
  mkdirSync(folder);
  writeFileSync(join(folder, 'bookmarks.jsonl'), fileOf(bookmark('new')));
  changeConfig(pc.setup.config, { mine: 1 });
  const { status, json } = await page.choose(` "${folder}" `);
  assert.deepEqual([status, json], [200, { folder, place: folder, canChange: true, canWrite: true, chosen: true, rules: 'own' }]);
  assert.equal((await page.read()).text, fileOf(bookmark('new')));
  assert.deepEqual(everything(pc.setup.folder), old);
  assert.deepEqual(JSON.parse(readFileSync(pc.setup.config)), { folder, port: page.port, chosen: true, mine: 1 });
});

test('A folder without bookmarks', async (t) => {
  const pc = await install(t), { page } = await serve(t, pc, pc.env), folder = join(pc.home, 'Empty');
  mkdirSync(folder);
  writeFileSync(join(folder, 'AGENTS.md'), 'Rules of another project');
  const config = readFileSync(pc.setup.config, 'utf8');
  const { status, json } = await page.choose('~/Empty');
  assert.deepEqual([status, json], [409, { error: 'no-bookmarks', folder }]);
  assert.deepEqual(Object.keys(everything(folder)), [join(folder, 'AGENTS.md')]);
  assert.equal(readFileSync(pc.setup.config, 'utf8'), config);

  const begun = await page.choose(folder, true);
  assert.deepEqual([begun.status, begun.json.folder, begun.json.rules], [200, folder, 'foreign']);
  assert.equal(readFileSync(join(folder, 'AGENTS.md'), 'utf8'), 'Rules of another project');
  assert.equal(readFileSync(join(folder, 'bookmarks.jsonl'), 'utf8'), '');
});

test('The folder in use again', async (t) => {
  const pc = await install(t, fileOf(bookmark('a'))), { page } = await serve(t, pc), before = everything(pc.setup.folder);
  const stay = await page.choose(pc.setup.folder, false);
  assert.deepEqual([stay.status, stay.json.folder, stay.json.chosen], [200, pc.setup.folder, true]);
  assert.deepEqual(everything(pc.setup.folder), before);

  rmSync(pc.file);
  assert.equal((await page.read()).json.error, 'no-file');
  assert.deepEqual((await page.choose(pc.setup.folder, false)).json, { error: 'no-bookmarks', folder: pc.setup.folder });
  assert.equal((await page.choose(pc.setup.folder, true)).status, 200);
  const { status, text, headers } = await page.read();
  assert.deepEqual([status, text, headers['x-folder']], [200, '', encodeURIComponent(pc.setup.folder)]);
});

test('A folder that cannot be used', async (t) => {
  const pc = await install(t), { page } = await serve(t, pc), before = everything(pc.root), copy = join(pc.root, 'copy');
  const cases = [
    ['Documents/marks', 'relative'], ['', 'relative'], [join(pc.root, 'none'), 'missing'], [join(pc.file, 'x'), 'missing'],
    [pc.file, 'not-a-folder'], [APP, 'app'], [join(APP, 'server'), 'app'], [join(APP, '..'), 'app'],
  ];
  mkdirSync(join(copy, 'below'), { recursive: true });
  for (const name of ['index.html', 'format.js', 'folder.js']) { writeFileSync(join(copy, name), ''); before[join(copy, name)] = ''; }
  cases.push([copy, 'app'], [join(copy, 'below'), 'app']);
  if (!isWindows && process.getuid() !== 0) {
    mkdirSync(join(pc.root, 'closed'), { mode: 0o500 });
    cases.push([join(pc.root, 'closed'), 'not-writable']);
  }
  for (const [path, error] of cases) {
    const { status, json } = await page.choose(path, true);
    assert.deepEqual([status, json.error], [422, error], path);
    assert.equal(json.folder, path.replace(/[\\/]$/, ''));
  }
  for (const body of ['{', '[]', '{"folder":1}']) {
    const { status, json } = await page.send('PUT', '/api/folder', { headers: { 'Content-Type': 'application/json' }, body });
    assert.deepEqual([status, json], [400, { error: 'request' }]);
  }
  assert.deepEqual(everything(pc.root), before);
  assert.equal((await page.folder()).json.folder, pc.setup.folder);
});

test('A folder above the app that holds bookmarks already', async (t) => {
  // Older versions allowed this folder, so an update must find the bookmarks in it.
  const folder = join(temporary(t), 'x');
  mkdirSync(folder);
  writeFileSync(join(folder, 'bookmarks.jsonl'), '');
  assert.deepEqual(await examine(folder), { folder, exists: true, hasBookmarks: true });
  await assert.rejects(examine(join(APP, 'new'), { mayBeMissing: true }), { code: 'app' });
});

test('A link in place of a file of another folder', { skip: isWindows && 'a link needs a right on Windows' }, async (t) => {
  const pc = await install(t), { page } = await serve(t, pc), secret = join(pc.root, 'secret');
  writeFileSync(secret, 'secret');
  for (const name of ['bookmarks.jsonl', 'AGENTS.md']) {
    const folder = join(pc.root, `with ${name}`);
    mkdirSync(folder);
    symlinkSync(secret, join(folder, name));
    const { status, json } = await page.choose(folder, true);
    assert.deepEqual([status, json], [422, { error: 'link', folder, name }]);
  }
  assert.equal(readFileSync(secret, 'utf8'), 'secret');
  // A link to a folder is a place like any other.
  symlinkSync(pc.setup.folder, join(pc.root, 'way'));
  assert.equal((await page.choose(join(pc.root, 'way'))).status, 200);
});

test('Two open pages', async (t) => {
  const pc = await install(t, fileOf(bookmark('a'))), { page } = await serve(t, pc), other = join(pc.root, 'other');
  const { etag } = (await page.read()).headers;
  mkdirSync(other);
  // The same bytes in another folder are another state.
  writeFileSync(join(other, 'bookmarks.jsonl'), pc.text());
  await page.choose(other);
  assert.equal((await page.save(etag, 'x')).status, 412);
  const now = await page.read(etag);
  assert.deepEqual([now.status, now.headers['x-folder']], [200, encodeURIComponent(other)]);
  assert.equal(pc.text(), fileOf(bookmark('a')));
});

test('The path of a folder as people paste it', () => {
  assert.equal(pathFrom(' "/a b" '), '/a b');
  assert.equal(pathFrom("'/a'"), '/a');
  assert.equal(pathFrom('"/a'), '"/a');
  assert.equal(relative(pathFrom('~'), pathFrom('~/x')), 'x');
  assert.equal(pathFrom('~ada/x'), '~ada/x');
});

// The protection

// Each request for bookmarks or the folder that the program must refuse, with a check that nothing changed.
async function refused(t, cases) {
  const pc = await install(t, fileOf(bookmark('secret-title'))), { page, port, state } = await serve(t, pc), before = everything(pc.root);
  const { etag } = (await page.read()).headers;
  for (const [name, method, change, status = 403] of cases) {
    for (const path of ['/api/bookmarks', '/api/folder']) {
      const headers = { ...page.headers(method), 'If-Match': etag, 'Content-Type': 'application/json', ...change(page.value, port) };
      for (const k of Object.keys(headers)) if (headers[k] === undefined) delete headers[k];
      const answer = await send(port, path, { method, headers, body: method === 'GET' ? undefined : JSON.stringify({ folder: pc.root, start: true }) });
      assert.equal(answer.status, status, `${name}: ${method} ${path}`);
      assert.deepEqual(answer.json, { error: status === 421 ? 'host' : 'refused' });
      assert.ok(!Object.keys(answer.headers).some((header) => header.startsWith('access-control')));
    }
  }
  assert.deepEqual(everything(pc.root), before);
  assert.ok(!(state.out + state.errors).includes(page.value), 'the value is in no log');
}

test('A page of another site', (t) => refused(t, ['GET', 'PUT', 'POST', 'DELETE'].flatMap((method) => [
  ['another site', method, () => ({ Origin: 'https://evil.example', 'Sec-Fetch-Site': 'cross-site', 'X-Bookmark-Manager': undefined })],
  ['with the value', method, () => ({ Origin: 'https://evil.example', 'Sec-Fetch-Site': undefined })],
  ['another port', method, (_, port) => ({ Origin: `http://localhost:${port + 1}`, 'Sec-Fetch-Site': 'same-site' })],
])));

test('A request without the value of the page', (t) => refused(t, ['GET', 'PUT'].flatMap((method) => [
  ['no value', method, () => ({ 'X-Bookmark-Manager': undefined })],
  ['an empty value', method, () => ({ 'X-Bookmark-Manager': '' })],
  ['a wrong value', method, () => ({ 'X-Bookmark-Manager': 'a'.repeat(64) })],
  ['two values', method, (value) => ({ 'X-Bookmark-Manager': [value, value] })],
  ['a part of the value', method, (value) => ({ 'X-Bookmark-Manager': value.slice(0, 63) })],
])));

test('A change from another origin', (t) => refused(t, [
  ['no origin', 'PUT', () => ({ Origin: undefined })],
  ['the origin null', 'PUT', () => ({ Origin: 'null' })],
  ['https', 'PUT', (_, port) => ({ Origin: `https://localhost:${port}` })],
  ['a number', 'PUT', (_, port) => ({ Origin: `http://127.0.0.1:${port}` })],
  ['no port', 'PUT', () => ({ Origin: 'http://localhost' })],
  ['cross-site', 'PUT', () => ({ 'Sec-Fetch-Site': 'cross-site' })],
  ['same-site', 'PUT', () => ({ 'Sec-Fetch-Site': 'same-site' })],
  ['none', 'GET', () => ({ 'Sec-Fetch-Site': 'none' })],
]));

test('Another name for this computer', async (t) => {
  await refused(t, [
    ['another name', 'GET', () => ({ Host: 'evil.example' }), 421],
    ['another name with the port', 'PUT', (_, port) => ({ Host: `evil.example:${port}` }), 421],
    ['another port', 'GET', (_, port) => ({ Host: `localhost:${port + 1}` }), 421],
    ['no port', 'GET', () => ({ Host: 'localhost' }), 421],
    ['a dot at the end', 'GET', (_, port) => ({ Host: `localhost.:${port}` }), 421],
    ['a name below', 'GET', (_, port) => ({ Host: `x.localhost:${port}` }), 421],
    ['all addresses', 'GET', (_, port) => ({ Host: `0.0.0.0:${port}` }), 421],
    ['no host', 'GET', () => ({ Host: null }), 421],
  ]);
  const pc = await install(t), { port, page } = await serve(t, pc);
  assert.equal((await send(port, '/', { headers: { Host: 'evil.example' } })).status, 421);
  for (const [host, name] of [['127.0.0.1', '127.0.0.1'], ...(await hasIpv6() ? [['::1', '[::1]']] : [])]) {
    const start = await send(port, '/', { host, headers: { Host: `${name}:${port}` } });
    assert.deepEqual([start.status, start.headers.location, start.text], [307, `http://localhost:${port}/`, '']);
    assert.equal((await send(port, '/app.js', { host, headers: { Host: `${name}:${port}` } })).status, 200);
    assert.ok((await send(port, '/', { host })).text.includes(page.value), 'both addresses have the same value');
  }
});

const hasIpv6 = () => new Promise((resolve) => {
  const server = createPlain().once('error', () => resolve(false));
  server.listen(0, '::1', () => server.close(() => resolve(true)));
});

test('Another computer', async (t) => {
  const { port } = await serve(t, await install(t));
  const outside = Object.values(networkInterfaces()).flat().filter(({ internal, family }) => !internal && family === 'IPv4');
  for (const { address } of outside) {
    await assert.rejects(new Promise((resolve, reject) => {
      const socket = connect({ host: address, port, timeout: 1000 }, resolve);
      socket.on('error', reject).on('timeout', () => socket.destroy(new Error('no connection')));
    }), address);
  }
});

test('A path outside of the app', async (t) => {
  const { port, page } = await serve(t, await install(t));
  const paths = [
    '/../AGENTS.md', '/..%2fAGENTS.md', '/%2e%2e/AGENTS.md', '/..\\AGENTS.md', '/server/main.mjs', '/server/', '/server', '/INSTALL.md', '//app.js',
    '/%61pp.js', '/app.js/', '/APP.JS', '/constructor', '/__proto__', '/apix', 'http://localhost/app.js', '/api/', '/api/x', '/api/constructor',
  ];
  for (const path of paths) {
    const { status, text } = await page.send('GET', path);
    assert.deepEqual([status, text], [404, '{"error":"not-found"}'], path);
  }
  const loaded = Array.from(HTML.matchAll(/(?:src|href)="([\w-]+\.\w+)"/g), ([, name]) => name);
  for (const name of [...loaded, 'version.txt']) {
    const { status, bytes, headers } = await send(port, `/${name}?x`);
    assert.equal(status, 200, name);
    assert.ok(bytes.equals(readFileSync(join(APP, name))));
    assert.equal(headers['cache-control'], 'no-cache');
    assert.match(headers['content-type'], name.endsWith('.js') ? /^text\/javascript; charset=utf-8$/ : /^text\/(css|plain); charset=utf-8$/);
  }
  assert.equal((await send(port, '/app.js', { method: 'HEAD' })).status, 200);
  assert.equal((await send(port, '/app.js', { method: 'POST', body: 'x' })).status, 405);
  assert.equal((await page.send('DELETE', '/api/bookmarks')).status, 405);
});

test('A question for a permission', async (t) => {
  const { port } = await serve(t, await install(t));
  for (const path of ['/', '/app.js', '/api/bookmarks', '/api/folder']) {
    const { status, headers } = await send(port, path, { method: 'OPTIONS', headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'PUT', 'Access-Control-Request-Headers': 'x-bookmark-manager' } });
    assert.ok(status >= 400, path);
    assert.deepEqual(Object.keys(headers).filter((name) => name.startsWith('access-control')), []);
  }
});

test('Where the random value is', async (t) => {
  const pc = await install(t), { port, page } = await serve(t, pc);
  for (const path of ['/app.js', '/style.css', '/version.txt', '/none', '/api/folder', '/api/bookmarks']) {
    for (const answer of [await send(port, path), await page.send('GET', path)]) {
      assert.ok(!(answer.text + JSON.stringify(answer.headers)).includes(page.value), path);
      assert.equal(answer.headers['cross-origin-resource-policy'], 'same-origin');
      assert.equal(answer.headers['x-content-type-options'], 'nosniff');
    }
  }
  const start = await send(port, '/');
  assert.equal(start.text.split(page.value).length, 2, 'once in the page');
  assert.match(start.headers['content-type'], /^text\/html/);
  assert.ok(!Object.values(everything(pc.root)).some((content) => content.includes(page.value)));
  const again = await serve(t, await install(t));
  assert.notEqual(again.page.value, page.value, 'new with each start');
});

test('The app in a frame', async (t) => {
  const { port, page } = await serve(t, await install(t));
  const answers = [await send(port, '/'), await send(port, '/index.html'), await send(port, '/app.js'), await send(port, '/x'), await send(port, '/', { headers: { Host: 'x' } }), await page.folder(), await send(port, '/api/folder')];
  for (const { headers } of answers) {
    assert.match(headers['content-security-policy'], /frame-ancestors 'none'/);
    assert.equal(headers['x-frame-options'], 'DENY');
  }
  for (const path of ['/', '/api/folder', '/api/bookmarks']) assert.equal((await page.send('GET', path)).headers['cache-control'], 'no-store');
});

// The port

test('The port is in use', async (t) => {
  const pc = await install(t), before = everything(pc.root), port = Number(new URL(pc.setup.address).port), serveArgs = pc.setup.serve.slice(2);
  for (const host of ['127.0.0.1', '0.0.0.0', ...(await hasIpv6() ? ['::1'] : [])]) {
    for (const make of [() => createServer((_, response) => response.end('<title>Another</title>')), () => createPlain((socket) => { socket.on('error', () => {}).resume().end('no http\n'); })]) {
      const other = make();
      await new Promise((resolve) => { other.listen(port, host, resolve); });
      const { code, errors } = await run(t, serveArgs, pc.env);
      assert.equal(code, 1, host);
      assert.match(errors, /Another program has the port/);
      await new Promise((resolve) => { other.close(resolve); other.closeAllConnections?.(); });
    }
  }
  await serve(t, pc);
  const running = everything(pc.root), { code, out } = await run(t, serveArgs, pc.env);
  assert.equal(code, 0);
  assert.ok(out.includes('already') && out.includes(pc.setup.folder));
  assert.deepEqual(everything(pc.root), running);
  assert.deepEqual(Object.keys(running), [...Object.keys(before), noteOf(pc)].sort());
});

test('The program ends when the system asks for it', { skip: isWindows && 'Windows has no such signal' }, async (t) => {
  const { child, done, port } = await serve(t, await install(t));
  child.kill('SIGTERM');
  assert.equal((await done).code, 0);
  assert.equal(await whoHas(port), null);
});

// The end by the command `stop`. An update needs it, because the old code stays in memory.

const noteOf = (pc) => `${pc.setup.config}.running`;

test('The command stop ends the program of its config, and no other one', async (t) => {
  const pc = await install(t, fileOf(bookmark('a'))), other = await install(t), before = everything(pc.root);
  const [first, second] = [await serve(t, pc), await serve(t, other)], note = JSON.parse(readFileSync(noteOf(pc), 'utf8'));
  assert.equal(note.pid, first.child.pid);
  assert.ok(!JSON.stringify(note).includes(first.page.value), 'the note does not hold the value of the page');
  if (!isWindows) assert.equal(statSync(noteOf(pc)).mode & 0o777, 0o600);

  const { code, out } = await run(t, pc.setup.stop.slice(2), {});
  assert.deepEqual([code, (await first.done).code], [0, 0]);
  assert.match(out, /ended/);
  assert.equal(await whoHas(first.port), null);
  assert.deepEqual(everything(pc.root), before, 'the note is gone too');
  assert.equal((await second.page.read()).status, 200, 'the other one still runs');

  // The new start has the same port at once.
  const again = await serve(t, pc);
  assert.notEqual(again.page.value, first.page.value);
});

test('The command stop without a program', async (t) => {
  const pc = await install(t), before = everything(pc.root), args = pc.setup.stop.slice(2);
  const ends = async () => {
    const { code, out } = await run(t, args, {});
    assert.equal(code, 0);
    assert.match(out, /does not run/);
    assert.deepEqual(everything(pc.root), before);
  };
  await ends();
  // A process that ended without a word left its note, and its number belongs to nobody, or to another program.
  const { child, done } = await serve(t, pc);
  child.kill('SIGKILL');
  await done;
  assert.ok(everything(pc.root)[noteOf(pc)]);
  await ends();
  writeFileSync(noteOf(pc), JSON.stringify({ pid: process.pid, name: 'x' }));
  assert.equal(await stop(pc.setup.config, { folder: pc.setup.folder, port: Number(new URL(pc.setup.address).port) }, 300), false);
  assert.deepEqual(everything(pc.root), before);
});

test('The command stop ends a program that lost its note', async (t) => {
  const pc = await install(t), { done } = await serve(t, pc);
  rmSync(noteOf(pc));
  assert.equal((await run(t, pc.setup.stop.slice(2), {})).code, 0);
  assert.equal((await done).code, 0);
});

test('The command stop says when the program does not end', async (t) => {
  // The app of a container, or of another config with the same folder, does not look at this note.
  const pc = await install(t), port = Number(new URL(pc.setup.address).port);
  await inProcess(t, fromConfig(pc.setup.config), port);
  await assert.rejects(stop(pc.setup.config, { folder: pc.setup.folder, port }, 300), /wrong/);
  assert.equal(everything(pc.root)[noteOf(pc)], undefined);
  // Another program on the port is none of its business.
  assert.equal(await stop(pc.setup.config, { folder: `${pc.setup.folder}2`, port }, 300), false);
});

test('A stop during a save', async (t) => {
  const pc = await install(t), { page, done } = await serve(t, pc), { etag } = (await page.read()).headers;
  const text = fileOf(...Array.from({ length: 20000 }, (_, i) => bookmark(`b${i}`)));
  const saves = page.save(etag, text).then(({ status }) => status, () => 'no answer');
  await Promise.all([saves, run(t, pc.setup.stop.slice(2), {})]);
  assert.equal((await done).code, 0);
  assert.ok(['', text].includes(pc.text()), 'the file is complete');
  assert.deepEqual(Object.keys(everything(pc.root)).filter((path) => /\.(tmp|lock|running)$/.test(path)), []);
});

// The container. The image has a test of its own, so these run the same parts with another folder.

async function inProcess(t, source, port, hasFolder = true) {
  const server = createServer({ requireHostHeader: false }, createWeb(source, { port, hasFolder }));
  await new Promise((resolve) => { server.listen(port, '127.0.0.1', resolve); });
  t.after(() => { server.closeAllConnections(); server.close(); });
  return hasFolder ? openPage(port) : null;
}
const mount = (path) => `36 35 98:0 /root ${path.replace(/[\\ ]/g, (sign) => `\\${sign.charCodeAt(0).toString(8).padStart(3, '0')}`)} rw,noatime - ext4 /dev/root rw\n`;

test('In a container', async (t) => {
  const { root } = computer(t), folder = join(root, 'data folder'), table = join(root, 'mountinfo'), port = await freePort();
  mkdirSync(folder);
  writeFileSync(join(folder, 'bookmarks.jsonl'), fileOf(bookmark('a')));
  writeFileSync(table, `1 2 0:1 / / rw - overlay overlay rw\n${mount(folder)}`);
  const env = { BOOKMARKS_PLACE: 'C:\\Users\\Ada\\marks', BOOKMARKS_PORT: `${port}` };
  const source = fromContainer(env, { folder, table, lock: join(root, 'lock') });
  const page = await inProcess(t, source, port);
  assert.deepEqual((await page.folder()).json, { folder, place: 'C:\\Users\\Ada\\marks', canChange: false, canWrite: true, chosen: false, rules: 'missing' });
  const { status, json } = await page.choose(root, true);
  assert.deepEqual([status, json], [404, { error: 'not-found' }]);
  assert.equal((await page.save((await page.read()).headers.etag, 'x\n')).status, 204);
  assert.equal(readFileSync(join(folder, 'bookmarks.jsonl'), 'utf8'), 'x\n');
});

test('A new start of the container with another folder', async (t) => {
  const { root } = computer(t), folder = join(root, 'data'), table = join(root, 'mountinfo');
  mkdirSync(folder);
  writeFileSync(join(folder, 'bookmarks.jsonl'), fileOf(bookmark('a')));
  writeFileSync(table, mount(folder));
  const startAt = async (place) => {
    const port = await freePort();
    return inProcess(t, fromContainer({ BOOKMARKS_PLACE: place, BOOKMARKS_PORT: `${port}` }, { folder, table, lock: join(root, 'lock') }), port);
  };
  const { etag } = (await (await startAt('/home/ada/one')).read()).headers, page = await startAt('/home/ada/two');
  const { status, json } = await page.save(etag, 'x');
  assert.deepEqual([status, json], [412, { error: 'changed' }]);
  assert.equal((await page.read(etag)).status, 200);
  assert.equal(readFileSync(join(folder, 'bookmarks.jsonl'), 'utf8'), fileOf(bookmark('a')));
});

test('A container without a folder', async (t) => {
  const { root } = computer(t), folder = join(root, 'data'), table = join(root, 'mountinfo'), port = await freePort();
  mkdirSync(folder);
  for (const content of [null, '1 2 0:1 / / rw - overlay overlay rw\n', mount(`${folder}/below`)]) {
    if (content) writeFileSync(table, content);
    const source = fromContainer({}, { folder, table });
    assert.equal(await source.hasFolder(), false);
    await assert.rejects(source.read(), { code: 'not-mounted' });
  }
  await inProcess(t, fromContainer({}, { folder, table }), port, false);
  // The start command of v0.4.1 can publish another port, and the program does not know it.
  for (const host of [`localhost:${port}`, 'localhost:9', '127.0.0.1:9', 'localhost']) {
    const start = await send(port, '/', { headers: { Host: host } });
    assert.deepEqual([start.status, start.text], [200, HTML], host);
  }
  assert.equal((await send(port, '/', { headers: { Host: 'evil.example' } })).status, 421);
  for (const method of ['GET', 'PUT']) for (const path of ['/api/folder', '/api/bookmarks']) assert.equal((await send(port, path, { method })).status, 404);
  assert.deepEqual(everything(folder), {});
});

test('A page without the rule for requests is not served', () => {
  assert.throws(() => markPage('<html></html>', 'x'), /not complete/);
  assert.ok(markPage(HTML.replaceAll('\n', '\r\n'), 'x').includes('<meta name="program" content="x">'));
});
