// The parts that the tests of the local program share: a computer of its own for each test, the commands as real
// processes, requests, and an agent. No test touches the real home folder or the port 8080.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const MAIN = fileURLToPath(new URL('../../app/server/main.mjs', import.meta.url));
export const APP = fileURLToPath(new URL('../../app/', import.meta.url));
export const isWindows = process.platform === 'win32';

export const bookmark = (id, more = {}) => ({ id, url: `https://${id}.example/`, title: `Title ${id}`, folder: ['Work'], ...more });
export const fileOf = (...records) => records.map((r) => `${typeof r === 'string' ? r : JSON.stringify(r)}\n`).join('');

// A folder with a space and a letter that is not ASCII in its name. It goes away after the test.
export function temporary(t) {
  const path = realpathSync.native(mkdtempSync(join(tmpdir(), 'bookmark program ü ')));
  t.after(() => rmSync(path, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));
  return path;
}

export async function freePort() {
  const server = createServer();
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const { port } = server.address();
  await new Promise((resolve) => { server.close(resolve); });
  return port === 8080 ? freePort() : port;
}

// Everything that a system needs to start a program, and no variable of the user.
const SYSTEM = Object.fromEntries(['SystemRoot', 'SystemDrive', 'windir', 'TEMP', 'TMP', 'ProgramFiles', 'PATH', 'Path']
  .filter((name) => process.env[name]).map((name) => [name, process.env[name]]));

// Starts a command of the program, or another program. `done` gives { code, out, errors } at its end.
export function start(t, args, env = {}, [program, ...first] = [process.execPath, MAIN]) {
  const child = spawn(program, [...first, ...args], { env, stdio: 'pipe', windowsHide: true });
  const state = { out: '', errors: '' };
  child.stdout.setEncoding('utf8').on('data', (part) => { state.out += part; });
  child.stderr.setEncoding('utf8').on('data', (part) => { state.errors += part; });
  child.stdin.on('error', () => {});
  const done = new Promise((resolve) => { child.on('close', (code) => resolve({ code, ...state })); });
  t.after(async () => { child.kill('SIGKILL'); await done; });
  return { child, state, done };
}
export function run(t, args, env) {
  const { child, done } = start(t, args, env);
  child.stdin.end();
  return done;
}

export async function until(check, what, time = 15000) {
  for (const end = Date.now() + time; Date.now() < end;) {
    const found = await check();
    if (found) return found;
    await new Promise((resolve) => { setTimeout(resolve, 20); });
  }
  throw new Error(`No ${what} in time`);
}

// A computer with an own home folder. `env` are its variables, with no XDG variable.
export function computer(t) {
  const root = temporary(t), home = join(root, 'home');
  mkdirSync(home);
  return { root, home, env: { ...SYSTEM, HOME: home, USERPROFILE: home, APPDATA: join(home, 'AppData', 'Roaming'), LOCALAPPDATA: join(home, 'AppData', 'Local') } };
}

// An installation, with the content of the bookmark file. `file` is that file, and `setup` is what the command printed.
export async function install(t, content = '', { args = [], ...more } = {}) {
  const pc = computer(t), env = { ...pc.env, ...more.env };
  const { code, out, errors } = await run(t, ['setup', '--port', `${await freePort()}`, ...args], env);
  if (code !== 0) throw new Error(errors);
  const setup = JSON.parse(out), file = join(setup.folder, 'bookmarks.jsonl');
  if (content) writeFileSync(file, content);
  return { ...pc, env, setup, file, text: () => readFileSync(file, 'utf8') };
}
export function changeConfig(path, fields) {
  writeFileSync(path, JSON.stringify({ ...JSON.parse(readFileSync(path, 'utf8')), ...fields }));
}

// Sends one request, with only the given headers. `Host` is the one of the address when it is missing.
export function send(port, path, { method = 'GET', headers = {}, body, host = '127.0.0.1' } = {}) {
  return new Promise((resolve, reject) => {
    const all = { Host: `localhost:${port}`, ...headers };
    if (all.Host === null) delete all.Host;
    if (body !== undefined) all['Content-Length'] = Buffer.byteLength(body);
    const sent = request({ host, port, path, method, headers: all, setHost: false, agent: false }, (response) => {
      const parts = [];
      response.on('data', (part) => parts.push(part));
      response.on('error', reject);
      response.on('end', () => {
        const bytes = Buffer.concat(parts), text = bytes.toString();
        const isJson = response.headers['content-type']?.startsWith('application/json');
        resolve({ status: response.statusCode, headers: response.headers, bytes, text, json: isJson ? JSON.parse(text) : null });
      });
    });
    sent.on('error', reject);
    sent.end(body);
  });
}

// What the page does: it reads its random value, and sends it with each request.
export async function openPage(port) {
  const value = async () => (await send(port, '/')).text.match(/<meta name="program" content="([\da-f]{64})">/)[1];
  const page = {
    port, value: await value(),
    headers: (method, more) => ({ 'X-Bookmark-Manager': page.value, 'Sec-Fetch-Site': 'same-origin', ...(method !== 'GET' && { Origin: `http://localhost:${port}` }), ...more }),
    send: (method, path, { headers, body } = {}) => send(port, path, { method, body, headers: page.headers(method, headers) }),
    read: (stamp) => page.send('GET', '/api/bookmarks', { headers: stamp && { 'If-None-Match': stamp } }),
    save: (stamp, body) => page.send('PUT', '/api/bookmarks', { headers: { 'If-Match': stamp, 'Content-Type': 'application/octet-stream' }, body }),
    folder: () => page.send('GET', '/api/folder'),
    choose: (folder, begin) => page.send('PUT', '/api/folder', { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ folder, start: begin }) }),
  };
  return page;
}

// Starts the web part with the command of the installation.
export async function serve(t, { setup }, env = {}) {
  const [, , ...args] = setup.serve, started = start(t, args, env), port = Number(new URL(setup.address).port);
  await until(() => { if (started.child.exitCode !== null) throw new Error(started.state.errors); return started.state.out.includes('runs at') && existsSync(`${setup.config}.running`); }, 'start');
  return { ...started, port, page: await openPage(port) };
}

// An agent that starts the tools with the command of the installation, or with `command`, a list.
export async function agent(t, { setup }, { env = {}, handshake = true, command } = {}) {
  const { child, state, done } = command ? start(t, [], env, command) : start(t, setup.tools.args.slice(1), env);
  let last = 0;
  const write = (text) => child.stdin.write(`${text}\n`);
  const lines = () => state.out.split('\n').slice(0, -1).map((line) => JSON.parse(line));
  async function ask(method, params) {
    const id = ++last;
    write(JSON.stringify({ jsonrpc: '2.0', id, method, params }));
    return until(() => lines().find((line) => line.id === id), `answer to ${method}`, 60000);
  }
  const tell = (method) => write(JSON.stringify({ jsonrpc: '2.0', method }));
  async function call(name, input = {}) {
    const { result } = await ask('tools/call', { name, arguments: input });
    const [{ text }] = result.content;
    return result.isError ? { error: text } : JSON.parse(text);
  }
  if (handshake) {
    await ask('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
    tell('notifications/initialized');
  }
  return { child, done, write, lines, ask, tell, call, end: () => { child.stdin.end(); return done; } };
}

// Every file below a folder, with its content, to show that nothing changed.
export const everything = (folder) => (existsSync(folder) ? Object.fromEntries(readdirSync(folder, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name)).sort().map((path) => [path, readFileSync(path, 'latin1')])) : null);
