// The places of the files, the commands that the user keeps, and the entry for the start with the session.
// A test has the name of its scenario in the spec of local-program.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { delimiter, join } from 'node:path';
import { test } from 'node:test';
import { stableNode } from '../../app/server/node.mjs';
import { places } from '../../app/server/places.mjs';
import { whoHas } from '../../app/server/port.mjs';
import { portFor } from '../../app/server/setup.mjs';
import { launchAgent, startEntry, systemdUnit, windowsScript } from '../../app/server/start.mjs';
import { agent, APP, bookmark, changeConfig, computer, everything, fileOf, freePort, install, isWindows, MAIN, openPage, run, serve, temporary, until } from './program.mjs';

const unix = (platform, env) => places({ platform, env, home: '/home/ada' });
const windows = (env) => places({ platform: 'win32', env, home: 'C:\\Users\\Ada' });

test('No variable is set', async (t) => {
  for (const platform of ['linux', 'darwin']) {
    const { config, folder } = unix(platform, {});
    assert.equal(config, '/home/ada/.config/bookmark-manager/config.json');
    assert.equal(folder, '/home/ada/.local/share/bookmark-manager/bookmarks');
  }
  const found = windows({ APPDATA: 'D:\\Roaming', LOCALAPPDATA: 'D:\\Local' });
  assert.equal(found.config, 'D:\\Roaming\\bookmark-manager\\config.json');
  assert.equal(found.folder, 'D:\\Local\\bookmark-manager\\bookmarks');
  assert.equal(windows({}).folder, 'C:\\Users\\Ada\\AppData\\Local\\bookmark-manager\\bookmarks');

  const { home, setup, text } = await install(t);
  assert.equal(setup.config, isWindows ? join(home, 'AppData', 'Roaming', 'bookmark-manager', 'config.json') : join(home, '.config', 'bookmark-manager', 'config.json'));
  assert.equal(setup.folder, isWindows ? join(home, 'AppData', 'Local', 'bookmark-manager', 'bookmarks') : join(home, '.local', 'share', 'bookmark-manager', 'bookmarks'));
  assert.equal(text(), '');
});

test('A variable is set', async (t) => {
  assert.equal(unix('linux', { XDG_DATA_HOME: '/data/x' }).folder, '/data/x/bookmark-manager/bookmarks');
  assert.equal(unix('darwin', { XDG_CONFIG_HOME: '/etc/x' }).config, '/etc/x/bookmark-manager/config.json');
  assert.equal(windows({ XDG_DATA_HOME: 'E:\\x', LOCALAPPDATA: 'D:\\Local' }).folder, 'E:\\x\\bookmark-manager\\bookmarks');

  const data = join(temporary(t), 'data');
  const { setup } = await install(t, '', { env: { XDG_DATA_HOME: data } });
  assert.equal(setup.folder, join(data, 'bookmark-manager', 'bookmarks'));
});

test('A relative path', () => {
  assert.equal(unix('linux', { XDG_DATA_HOME: 'x', XDG_CONFIG_HOME: './y' }).folder, '/home/ada/.local/share/bookmark-manager/bookmarks');
  assert.equal(unix('linux', { XDG_DATA_HOME: 'x', XDG_CONFIG_HOME: '' }).config, '/home/ada/.config/bookmark-manager/config.json');
  // This path has no drive, so it depends on the current folder.
  assert.equal(windows({ XDG_DATA_HOME: '\\x', LOCALAPPDATA: 'D:\\Local' }).folder, 'D:\\Local\\bookmark-manager\\bookmarks');
});

test('Two processes with different variables', async (t) => {
  const pc = await install(t, fileOf(bookmark('a'))), other = temporary(t);
  const { page } = await serve(t, pc, { ...pc.env, XDG_CONFIG_HOME: join(other, 'one'), XDG_DATA_HOME: join(other, 'two') });
  const tools = await agent(t, pc, { env: { ...pc.env, XDG_CONFIG_HOME: join(other, 'three'), XDG_DATA_HOME: join(other, 'four') } });
  assert.equal((await tools.call('bookmark_place')).folder, pc.setup.folder);
  assert.equal((await page.folder()).json.folder, pc.setup.folder);
  await tools.call('add_bookmarks', { bookmarks: [{ url: 'https://b.example/' }] });
  assert.match((await page.read()).text, /https:\/\/b\.example\//);
  assert.deepEqual(everything(other), {}, 'no file at another place');
});

test('With a path for the config, no XDG variable counts', async (t) => {
  const pc = computer(t), config = join(pc.root, 'my config', 'c.json');
  const env = { ...pc.env, XDG_CONFIG_HOME: join(pc.root, 'x'), XDG_DATA_HOME: join(pc.root, 'y') };
  const { code, out } = await run(t, ['setup', '--config', config, '--port', `${await freePort()}`], env);
  assert.equal(code, 0);
  const setup = JSON.parse(out);
  assert.equal(setup.config, config);
  assert.ok(setup.folder.startsWith(pc.home), setup.folder);
  assert.equal(everything(join(pc.root, 'x')), null);
  assert.equal(everything(join(pc.root, 'y')), null);
});

test('The config is missing', async (t) => {
  const pc = await install(t), before = everything(pc.root), folder = pc.setup.folder;
  const bad = join(pc.root, 'bad.json'), port = await freePort();
  const cases = {
    missing: null, 'not JSON': '{"folder":', 'no folder': '{"port":1}', 'a relative folder': '{"folder":"x"}', 'no object': 'null',
    'a wrong port': JSON.stringify({ folder, port: '80' }),
  };
  for (const [name, content] of Object.entries(cases)) {
    if (content !== null) writeFileSync(bad, content);
    const setup = { ...pc.setup, tools: { args: [MAIN, 'mcp', '--config', bad] } };
    const web = await run(t, ['serve', '--config', bad], pc.env);
    assert.equal(web.code, 1, name);
    assert.ok(web.errors.includes(bad), name);
    const tools = await agent(t, { setup }, { env: pc.env });
    for (const [tool, input] of [['bookmark_place', {}], ['add_bookmarks', { bookmarks: [{ url: 'https://a.example/' }] }]]) {
      const { error } = await tools.call(tool, input);
      assert.ok(error?.includes(bad), `${name}: ${error}`);
    }
    await tools.end();
    if (content !== null) {
      const again = await run(t, ['setup', '--config', bad, '--port', `${port}`], pc.env);
      assert.equal(again.code, 1, `${name}: setup keeps it too`);
      assert.equal(readFileSync(bad, 'utf8'), content);
      writeFileSync(bad, '');
    }
  }
  const after = everything(pc.root);
  delete after[bad];
  assert.deepEqual(after, before);
});

test('An installation keeps what exists', async (t) => {
  const pc = await install(t, fileOf(bookmark('a')));
  changeConfig(pc.setup.config, { mine: { a: 1 }, chosen: true });
  const before = everything(pc.root);
  const again = await run(t, ['setup', '--port', '9', '--folder', join(pc.root, 'other')], pc.env);
  assert.equal(again.code, 0);
  assert.equal(JSON.parse(again.out).address, pc.setup.address);
  assert.match(again.errors, /stay/);
  assert.deepEqual(everything(pc.root), before);

  // A folder that the user chose can be on a disk that is not connected.
  const gone = join(pc.root, 'gone');
  changeConfig(pc.setup.config, { folder: gone });
  const without = await run(t, ['setup'], pc.env);
  assert.equal(without.code, 0);
  assert.match(without.errors, /does not exist/);
  assert.equal(everything(gone), null);
});

test('An installation with a folder of the user', async (t) => {
  const pc = computer(t), folder = join(pc.root, 'My & "own" marks'.replaceAll(isWindows ? '"' : '', ''));
  const port = `${await freePort()}`;
  const { out } = await run(t, ['setup', '--folder', `"${folder}"`, '--port', port], pc.env);
  assert.equal(JSON.parse(out).folder, folder);
  for (const wrong of ['relative', join(APP, 'marks'), APP]) {
    const config = join(pc.root, 'second.json');
    const { code, errors } = await run(t, ['setup', '--config', config, '--folder', wrong, '--port', port], pc.env);
    assert.equal(code, 1, wrong);
    assert.match(errors, /not a full path|folder of the app/);
    assert.equal(everything(pc.root)[config], undefined);
  }
});

test('The rights of new files', { skip: isWindows && 'Windows has other rights' }, async (t) => {
  const pc = await install(t), mode = (path) => (statSync(path).mode & 0o777).toString(8);
  const tools = await agent(t, pc);
  await tools.call('add_bookmarks', { bookmarks: Array.from({ length: 11 }, (_, i) => ({ url: `https://${i}.example/` })) });
  const { bookmarks } = await tools.call('search_bookmarks');
  const { copy } = await tools.call('delete_bookmarks', { refs: bookmarks.map(({ ref }) => ref) });
  for (const path of [pc.file, copy, join(pc.setup.folder, 'AGENTS.md'), pc.setup.config]) assert.equal(mode(path), '600', path);
  for (const path of [pc.setup.folder, join(pc.setup.config, '..'), join(pc.home, '.local')]) assert.equal(mode(path), '700', path);

  chmodSync(pc.file, 0o640);
  await tools.call('add_bookmarks', { bookmarks: [{ url: 'https://new.example/' }] });
  assert.equal(mode(pc.file), '640', 'a save keeps the rights of the file');
});

test('The port of a new installation', async (t) => {
  const port = await freePort(), folder = join(temporary(t), 'x');
  assert.equal(await portFor(folder, port), port);
  const other = createServer((_, response) => response.end('another program'));
  await new Promise((resolve) => { other.listen(port, '127.0.0.1', resolve); });
  t.after(() => other.close());
  assert.ok(await portFor(folder, port) > port);

  const pc = await install(t), { port: own } = await serve(t, pc);
  assert.equal(await portFor(pc.setup.folder, own), own, 'the same app keeps its port');
  assert.ok(await portFor(folder, own) > own, 'the app of another folder is another program');
});

// The path of Node.js

test('The path of Node.js stays valid after an update', { skip: isWindows && 'a link needs a right on Windows' }, (t) => {
  const root = temporary(t), make = (...parts) => { mkdirSync(join(root, ...parts.slice(0, -1)), { recursive: true }); return join(root, ...parts); };
  const real = make('Cellar', 'node', '26.5.1', 'bin', 'node'), stable = make('bin', 'node'), short = make('fnm_multishells', '12_3', 'bin', 'node');
  const shim = make('shims', 'node');
  for (const path of [real, shim]) writeFileSync(path, '#!/bin/sh\n', { mode: 0o755 });
  for (const path of [stable, short]) symlinkSync(real, path);
  const search = [shim, short, real, stable].map((path) => join(path, '..')).join(delimiter);
  assert.equal(stableNode({ running: real, search, places: [] }), stable);
  assert.equal(stableNode({ running: real, search: '', places: [stable] }), stable);
  assert.equal(stableNode({ running: real, search: join(shim, '..'), places: [shim, join(root, 'none')] }), real, 'no other way');
  assert.equal(stableNode({ running: stable, search: '', places: [] }), stable);
});

// The start with the session. Each test runs on each system, because the texts need no system.

const HARD = ['/opt/a & b/node', '/home/Jörg "x" 100%/$HOME/main.mjs', 'serve', '--config', "/tmp/<it's>\\c.json"];

test('The entry for macOS', () => {
  const content = launchAgent(HARD);
  assert.ok(content.includes('<string>/opt/a &amp; b/node</string>'));
  assert.ok(content.includes('<string>/home/Jörg "x" 100%/$HOME/main.mjs</string>'));
  assert.ok(content.includes("<string>/tmp/&lt;it's&gt;\\c.json</string>"));
  if (process.platform === 'darwin') {
    const json = execFileSync('plutil', ['-convert', 'json', '-o', '-', '-'], { input: content, encoding: 'utf8' });
    assert.deepEqual(JSON.parse(json).ProgramArguments, HARD);
  }
  const entry = startEntry({ platform: 'darwin', env: {}, home: '/Users/ada', uid: 501, command: HARD });
  assert.equal(entry.path, '/Users/ada/Library/LaunchAgents/vip.yazilim.bookmark-manager.plist');
  assert.deepEqual(entry.activate, ['launchctl', 'bootstrap', 'gui/501', entry.path]);
  assert.deepEqual(entry.restart, ['launchctl', 'kickstart', '-k', 'gui/501/vip.yazilim.bookmark-manager']);
});

test('The entry for Linux', () => {
  const line = systemdUnit(HARD).split('\n').find((text) => text.startsWith('ExecStart='));
  assert.equal(line, 'ExecStart="/opt/a & b/node" "/home/Jörg \\"x\\" 100%%/$$HOME/main.mjs" "serve" "--config" "/tmp/<it\'s>\\\\c.json"');
  assert.ok(systemdUnit(['/a$b/node', 'x']).includes('ExecStart="/a$b/node" "x"'), 'the program is no place for a variable');
  const { units } = unix('linux', { XDG_CONFIG_HOME: '/etc/x' });
  const { path, restart } = startEntry({ platform: 'linux', env: {}, home: '/home/ada', units, command: HARD });
  assert.equal(path, '/etc/x/systemd/user/bookmark-manager.service');
  assert.deepEqual(restart, ['systemctl', '--user', 'restart', 'bookmark-manager.service']);
});

test('The entry for Windows', () => {
  const command = ['C:\\Program Files\\nodejs\\node.exe', 'C:\\Users\\Jörg & Co\\100%\\main.mjs', 'serve', 'C:\\x\\'];
  const lines = windowsScript(command).split('\r\n');
  assert.equal(lines[2], 'start "Bookmark Manager" /min "C:\\Program Files\\nodejs\\node.exe" "C:\\Users\\Jörg & Co\\100%%\\main.mjs" "serve" "C:\\x\\\\"');
  assert.equal(lines[1], 'chcp 65001 >nul');
  const stop = ['node.exe', 'main.mjs', 'stop'];
  const { path, activate, restart } = startEntry({ platform: 'win32', env: { APPDATA: 'D:\\Roaming' }, home: 'C:\\Users\\Ada', command, stop });
  assert.deepEqual(restart, [stop, activate], 'one command after the other');
  assert.equal(path, 'D:\\Roaming\\Microsoft\\Windows\\Start Menu\\Programs\\Startup\\Bookmark Manager.cmd');
});

// Only this system has no command that starts a program again, so the entry and the two commands run here.
test('The entry for Windows starts the program, also again after an update', { skip: !isWindows && 'only Windows can run it', timeout: 60000 }, async (t) => {
  const pc = await install(t, fileOf(bookmark('a'))), { start, stop, address } = pc.setup, port = Number(new URL(address).port);
  mkdirSync(join(start.path, '..'), { recursive: true });
  writeFileSync(start.path, start.content);
  const execute = ([program, ...args]) => execFileSync(program, args, { env: pc.env, stdio: 'ignore', windowsHide: true, timeout: 30000 });
  const answers = () => until(() => whoHas(port).then((found) => found?.isApp && found.place === pc.setup.folder), 'start of the program');
  // Not in t.after: that would run after the one of install(), which removes the config that this command reads.
  try {
    execute(start.activate);
    await answers();
    const { value } = await openPage(port);
    for (const command of start.restart) execute(command);
    await answers();
    assert.notEqual((await openPage(port)).value, value, 'a new program');
  } finally { execute(stop); }
  assert.equal(await whoHas(port), null, 'the command stop ended it');
});

test('The installation only prints the entry for the start', async (t) => {
  const { home, setup } = await install(t);
  const { path, content } = setup.start;
  assert.ok(path.startsWith(home) && content.includes('serve'));
  assert.equal(everything(home)[path], undefined);
  assert.deepEqual(setup.serve, [setup.node, MAIN, 'serve', '--config', setup.config]);
  assert.deepEqual(setup.stop, [setup.node, MAIN, 'stop', '--config', setup.config]);
  assert.deepEqual(setup.tools, { name: 'bookmarks', command: setup.node, args: [MAIN, 'mcp', '--config', setup.config] });
});
