// A small stand-in for the local program, for the page tests. It follows the contract of the program for the page: the
// mark, the checks of a request, the stamps, and each error. A test in program-page.test.mjs compares both. Its folders are in memory, so it touches no real file.
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { APP } from './page.mjs';

const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', txt: 'text/plain; charset=utf-8', md: 'text/plain; charset=utf-8' };
const NO_CONNECTION = "connect-src 'none'", CSP = /(<meta http-equiv="Content-Security-Policy"[^>]*>)/;
export const HOME = '/home/me/.local/share/bookmark-manager/bookmarks', CONFIG = '/home/me/.config/bookmark-manager/config.json';

// `folders` holds the folders of the computer by their paths. A folder is { bytes, rules, canWrite, link, isApp, isFile, isLocked },
// and without `bytes` it has no bookmark file. `place` is the folder on the computer of a container. With `isMounted: false`,
// the container has no folder, so it only serves the app.
export async function startProgram(t, { text = '', folders = {}, place = null, isMounted = true } = {}) {
  const program = {
    folders: { [HOME]: { bytes: Buffer.from(text), rules: 'own' }, ...folders },
    folder: HOME, place, isMounted, chosen: false, config: null, version: null,
    value: null, log: [], next: null, beforeSave: null,
  };
  const now = () => program.folders[program.folder];
  program.text = (path = program.folder) => program.folders[path].bytes.toString();
  program.put = (content, path = program.folder) => { program.folders[path].bytes = Buffer.from(content); };
  // The next request with this method and path gets the error.
  program.refuse = (method, path, status, error, more = {}) => { program.next = { method, path, status, body: { error, ...more } }; };

  const stamp = () => createHash('sha256').update(program.folder).update('\0').update(now().bytes).digest('hex');
  const shownPlace = () => program.place ?? program.folder;
  const info = () => ({ folder: program.place ? '/data' : program.folder, place: shownPlace(), canChange: !program.place, canWrite: now()?.canWrite !== false && !!now(), chosen: program.chosen, rules: now()?.rules ?? 'missing' });
  const named = () => ({ folder: info().folder });

  function serve(name, answer, none) {
    if (name === 'index.html') {
      let page = readFileSync(new URL(name, APP), 'utf8');
      if (!page.includes(NO_CONNECTION)) throw new Error('the page of the package allows a connection');
      if (program.isMounted) page = page.replace(NO_CONNECTION, "connect-src 'self'").replace(CSP, `$1\n<meta name="program" content="${program.value}">`);
      return answer(200, page, { 'Content-Type': TYPES.html, 'X-Frame-Options': 'DENY' });
    }
    if (name === 'version.txt' && program.version) return answer(200, program.version, { 'Content-Type': TYPES.txt });
    if (!/^[\w-]+\.\w+$/.test(name)) return none();
    try { return answer(200, readFileSync(new URL(name, APP)), { 'Content-Type': TYPES[name.split('.').at(-1)] ?? 'text/plain' }); }
    catch { return none(); }
  }

  // What is wrong with the folder in use, for a request of the bookmarks.
  function fault() {
    if (program.config) return [500, 'config', { path: program.config }];
    const folder = now();
    if (!folder) return [410, 'gone', named()];
    if (folder.link) return [409, 'link', { ...named(), name: folder.link }];
    if (folder.isLocked) return [403, 'not-readable'];
    return folder.bytes ? null : [404, 'no-file', named()];
  }

  function changeFolder(body, fail, json) {
    if (program.place) return fail(404, 'not-found');
    const { folder: pasted, start } = JSON.parse(body), path = pasted.replace(/^(["'])(.*)\1$/, '$2').replace(/^~(?=\/|$)/, '/home/me');
    const folder = program.folders[path];
    const error = !path.startsWith('/') ? 'relative' : !folder ? 'missing' : folder.isFile ? 'not-a-folder' : folder.canWrite === false ? 'not-writable'
      : folder.isApp ? 'app' : folder.link ? 'link' : null;
    if (error) return fail(422, error, { folder: path, ...(error === 'link' && { name: folder.link }) });
    if (!folder.bytes) {
      if (!start) return fail(409, 'no-bookmarks', { folder: path });
      folder.bytes = Buffer.alloc(0);
    }
    folder.rules ??= 'own';
    Object.assign(program, { folder: path, chosen: true });
    return json(200, info());
  }

  async function handle(request, response) {
    const { method, headers } = request, address = new URL(request.url, 'http://x').pathname;
    const answer = (status, body = '', more = {}) => { response.writeHead(status, { 'Cache-Control': 'no-store', ...more }).end(body); };
    const json = (status, body) => answer(status, JSON.stringify(body), { 'Content-Type': 'application/json; charset=utf-8' });
    const fail = (status, error, more = {}) => json(status, { error, ...more });
    const none = () => fail(404, 'not-found'), parts = [];
    for await (const part of request) parts.push(part);
    const body = Buffer.concat(parts);
    program.log.push(`${method} ${address}`);

    if (!['localhost', '127.0.0.1'].includes(headers.host?.split(':')[0]) || !headers.host.endsWith(`:${program.port}`)) return fail(421, 'host');
    if (!address.startsWith('/api/')) return serve(address.slice(1) || 'index.html', answer, none);
    if (!program.isMounted) return none();
    if (headers['x-bookmark-manager'] !== program.value || ![undefined, 'same-origin'].includes(headers['sec-fetch-site'])
      || (method !== 'GET' && headers.origin !== `http://${headers.host}`)) return fail(403, 'refused');
    const { next } = program;
    if (next && next.method === method && next.path === address) { program.next = null; return json(next.status, next.body); }

    if (address === '/api/folder') {
      if (program.config) return fail(500, 'config', { path: program.config });
      if (method === 'GET') return json(200, info());
      return method === 'PUT' && headers['content-type'] === 'application/json' ? changeFolder(body, fail, json) : fail(400, 'type');
    }
    if (address !== '/api/bookmarks') return none();
    if (method === 'PUT') program.beforeSave?.();
    const wrong = fault();
    if (wrong) return fail(...wrong);
    const marks = () => ({ ETag: `"${stamp()}"`, 'X-Folder': encodeURIComponent(info().folder) });
    if (method === 'GET') {
      if (headers['if-none-match'] === `"${stamp()}"`) return answer(304, undefined, marks());
      return answer(200, now().bytes, { ...marks(), 'Content-Type': 'application/octet-stream' });
    }
    if (headers['content-type'] !== 'application/octet-stream') return fail(400, 'type');
    if (headers['if-match'] !== `"${stamp()}"`) return fail(412, 'changed');
    now().bytes = body;
    return answer(204, undefined, marks());
  }

  // A new start has a new value and the same port.
  let server;
  program.start = async (changes = {}) => {
    Object.assign(program, changes, { value: randomBytes(32).toString('hex') });
    server = createServer((request, response) => {
      handle(request, response).catch((error) => { console.error(error); response.destroy(); });
    });
    server.listen(program.port ?? 0, '127.0.0.1');
    await once(server, 'listening');
    program.port = server.address().port;
    program.url = `http://localhost:${program.port}/`;
  };
  program.stop = async () => {
    if (!server) return;
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    server = null;
    await closed;
  };
  program.restart = async (changes) => { await program.stop(); await program.start(changes); };
  t.after(program.stop);
  await program.start();
  return program;
}
