// The save of the program, with real processes. A test has the name of its scenario in the spec of local-program.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { save } from '../../app/server/bookmarks.mjs';
import { withLock } from '../../app/server/lock.mjs';
import { Format } from '../../app/server/rules.mjs';
import { fromConfig } from '../../app/server/source.mjs';
import { agent, bookmark, fileOf, install, isWindows, serve, temporary, until } from './program.mjs';

const add = (tools, name) => tools.call('add_bookmarks', { bookmarks: [{ url: `https://${name}.example/` }] });

// A bookmark folder and its source, without a process.
function folder(t, content) {
  const root = temporary(t), config = join(root, 'config.json'), file = join(root, 'marks', 'bookmarks.jsonl');
  mkdirSync(join(root, 'marks'));
  writeFileSync(file, content);
  writeFileSync(config, JSON.stringify({ folder: join(root, 'marks') }));
  return { root, file, source: fromConfig(config), names: () => readdirSync(join(root, 'marks')) };
}
const append = (text) => ({ bytes }) => ({ bytes: Buffer.concat([bytes, Buffer.from(text)]) });

test('Two processes save', { timeout: 120000 }, async (t) => {
  const pc = await install(t, fileOf(bookmark('a'), 'a broken line'));
  const both = await Promise.all([agent(t, pc), agent(t, pc)]);
  await Promise.all(both.map(async (tools, who) => {
    for (let i = 0; i < 100; i++) assert.equal((await add(tools, `p${who}-${i}`)).added?.length, 1);
  }));
  const { bookmarks, broken } = Format.parse(pc.text());
  assert.equal(bookmarks.length, 201);
  assert.equal(new Set(bookmarks.map(({ id }) => id)).size, 201);
  assert.deepEqual(broken.map(({ text }) => text), ['a broken line']);
  assert.deepEqual(readdirSync(pc.setup.folder).sort(), ['AGENTS.md', 'bookmarks.jsonl']);
  assert.ok(!existsSync(`${pc.setup.config}.lock`));
});

test('The page and an agent save at the same time', { timeout: 120000 }, async (t) => {
  const pc = await install(t), { page } = await serve(t, pc), tools = await agent(t, pc);
  async function pageAdds(name) {
    for (;;) {
      const { headers, bytes } = await page.read();
      const { text } = Format.add(Format.decode(bytes), [{ url: `https://${name}.example/` }]);
      const { status } = await page.save(headers.etag, Buffer.from(Format.encode(text)));
      if (status === 204) return;
      assert.equal(status, 412);
    }
  }
  await Promise.all([
    (async () => { for (let i = 0; i < 30; i++) await pageAdds(`page-${i}`); })(),
    (async () => { for (let i = 0; i < 30; i++) await add(tools, `agent-${i}`); })(),
  ]);
  assert.equal(Format.parse(pc.text()).bookmarks.length, 60);
});

test('A process ends during a save', { timeout: 120000 }, async (t) => {
  const start = fileOf(...Array.from({ length: 3000 }, (_, i) => bookmark(`b${i}`))), pc = await install(t, start);
  const lock = `${pc.setup.config}.lock`;
  let killed = 0;
  for (let i = 0; i < 6; i++) {
    const tools = await agent(t, pc);
    for (let n = 0; n < 50; n++) tools.write(JSON.stringify({ jsonrpc: '2.0', id: 1000 + n, method: 'tools/call', params: { name: 'add_bookmarks', arguments: { bookmarks: [{ url: `https://k${i}-${n}.example/` }] } } }));
    // The lock exists only during a save.
    await until(() => existsSync(lock), 'lock');
    await sleep(i);
    tools.child.kill('SIGKILL');
    await tools.done;
    if (existsSync(lock)) killed++;
    const text = pc.text();
    assert.ok(text.startsWith(start) && text.endsWith('\n'));
    assert.deepEqual(Format.parse(text).broken, []);
    if (killed) break;
  }
  assert.ok(killed, 'one process ended with the lock');
  assert.equal((await add(await agent(t, pc), 'next')).added?.length, 1);
  assert.match(pc.text(), /https:\/\/next\.example\/.*\n$/);
});

test('Two processes find an old lock at once', { timeout: 60000 }, async (t) => {
  const pc = await install(t), lock = `${pc.setup.config}.lock`;
  const all = await Promise.all([1, 2, 3, 4].map(() => agent(t, pc)));
  writeFileSync(lock, '1 a process that ended');
  const results = await Promise.all(all.flatMap((tools, who) => [1, 2, 3].map((i) => add(tools, `w${who}-${i}`))));
  assert.ok(results.every(({ added }) => added?.length === 1));
  assert.equal(Format.parse(pc.text()).bookmarks.length, 12);
  assert.ok(!existsSync(lock) && !existsSync(`${lock}.old`));
});

test('A lock that its holder renews is not old', async (t) => {
  const path = join(temporary(t), 'x.lock'), order = [];
  await Promise.all([
    withLock(path, async () => { await sleep(5000); order.push('first'); }, { old: 3500 }),
    sleep(200).then(() => withLock(path, async () => { order.push('second'); }, { old: 3500 })),
  ]);
  assert.deepEqual(order, ['first', 'second']);
  writeFileSync(path, 'another process');
  await assert.rejects(withLock(path, () => {}, { old: 5000, patience: 300 }), { code: 'busy' });
  assert.equal(readFileSync(path, 'utf8'), 'another process');
});

test('A process that lost its lock saves again', async (t) => {
  const { file, source } = folder(t, 'a\n');
  let runs = 0;
  await save(source, ({ bytes }) => {
    if (!runs++) writeFileSync(source.lock, 'another process took it');
    return { bytes: Buffer.concat([bytes, Buffer.from('b\n')]) };
  });
  assert.equal(runs, 2);
  assert.equal(readFileSync(file, 'utf8'), 'a\nb\n');
});

test('Another program writes the file', async (t) => {
  const { file, source, names } = folder(t, 'a\n');
  let runs = 0;
  await save(source, ({ bytes }) => {
    if (!runs++) writeFileSync(file, 'a\neditor\n');
    return { bytes: Buffer.concat([bytes, Buffer.from('b\n')]), copy: true };
  });
  assert.equal(readFileSync(file, 'utf8'), 'a\neditor\nb\n');
  const copies = names().filter((name) => name.startsWith('bookmarks.backup-'));
  assert.equal(copies.length, 1);
  assert.equal(readFileSync(join(file, '..', copies[0]), 'utf8'), 'a\neditor\n', 'the copy is the content before the change');
});

test('Another program holds the file', async (t) => {
  const { file, source, names } = folder(t, 'a\n');
  const blocked = Object.assign(new Error('blocked'), { code: 'EPERM' });
  let tries = 0;
  await save(source, append('b\n'), { rename: (...paths) => { if (++tries < 4) throw blocked; renameSync(...paths); } });
  assert.equal(readFileSync(file, 'utf8'), 'a\nb\n');
  await assert.rejects(save(source, append('c\n'), { rename: () => { throw blocked; } }), { code: 'busy' });
  assert.equal(readFileSync(file, 'utf8'), 'a\nb\n');
  assert.deepEqual(names(), ['bookmarks.jsonl'], 'nothing stays beside it');
});

test('A new file of a process that ended goes with a later save', async (t) => {
  const { file, source, names } = folder(t, ''), left = `${file}.0123456789abcdef.tmp`, other = `${file}.mine.tmp`;
  for (const path of [left, other]) { writeFileSync(path, ''); utimesSync(path, 1, 1); }
  await save(source, append('a\n'));
  assert.deepEqual(names().sort(), ['bookmarks.jsonl', 'bookmarks.jsonl.mine.tmp']);
});

test('A line that is not UTF-8', async (t) => {
  const pc = await install(t), odd = Buffer.concat([Buffer.from('{"url":"https://x.example/","title":"'), Buffer.from([0xe7, 0xff, 0x80]), Buffer.from('"}\r\n')]);
  writeFileSync(pc.file, Buffer.concat([Buffer.from(fileOf(bookmark('a'))), odd, Buffer.from(fileOf(bookmark('b')))]));
  const tools = await agent(t, pc);
  assert.equal((await tools.call('bookmark_place')).broken, 1);
  await tools.call('change_bookmarks', { changes: [{ ref: 'a', title: 'New' }] });
  const { page } = await serve(t, pc), { headers, bytes } = await page.read();
  assert.ok(bytes.includes(odd));
  const text = Format.decode(bytes), [a] = Format.parse(text).records;
  assert.equal((await page.save(headers.etag, Buffer.from(Format.encode(Format.change(text, a, { title: 'Newer' }).text)))).status, 204);
  const after = readFileSync(pc.file);
  assert.ok(after.includes(odd));
  assert.ok(after.includes('"Newer"'));
});

test('A link in place of the file', { skip: isWindows && 'a link needs a right on Windows' }, async (t) => {
  const pc = await install(t), secret = join(pc.root, 'secret.txt');
  writeFileSync(secret, fileOf(bookmark('secret')));
  rmSync(pc.file);
  symlinkSync(secret, pc.file);
  const tools = await agent(t, pc), { page } = await serve(t, pc);
  for (const [name, input] of [['search_bookmarks', {}], ['add_bookmarks', { bookmarks: [{ url: 'https://a.example/' }] }]]) {
    assert.match((await tools.call(name, input)).error, /bookmarks\.jsonl in .* is a link/);
  }
  const answer = await page.read();
  assert.deepEqual([answer.status, answer.json], [409, { error: 'link', folder: pc.setup.folder, name: 'bookmarks.jsonl' }]);
  assert.equal((await page.save('"x"', 'text')).status, 409);
  assert.equal(readFileSync(secret, 'utf8'), fileOf(bookmark('secret')));
});

test('The folder disappears', async (t) => {
  const pc = await install(t), tools = await agent(t, pc), { page } = await serve(t, pc), { folder: path } = pc.setup;
  rmSync(pc.file);
  assert.match((await tools.call('search_bookmarks')).error, /holds no bookmarks\.jsonl/);
  assert.deepEqual((await page.read()).json, { error: 'no-file', folder: path });
  renameSync(path, `${path}-moved`);
  for (const [name, input] of [['bookmark_place', {}], ['add_bookmarks', { bookmarks: [{ url: 'https://a.example/' }] }]]) {
    const { error } = await tools.call(name, input);
    assert.ok(error.includes(path) && error.includes('does not exist'), error);
  }
  const answer = await page.read();
  assert.deepEqual([answer.status, answer.json], [410, { error: 'gone', folder: path }]);
  assert.equal((await page.save('"x"', 'text')).status, 410);
  assert.deepEqual((await page.folder()).json, { folder: path, place: path, canWrite: false, chosen: false, rules: 'missing', canChange: true });
  assert.ok(!existsSync(path));
});
