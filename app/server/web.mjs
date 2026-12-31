// The web part: the files of the app, and the bookmarks for its own page. The spec local-program holds the rules that
// keep other sites away, and docs/privacy.md says what they do not stop.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, read, save } from './bookmarks.mjs';
import { choose } from './folder.mjs';
import { Problem } from './problem.mjs';
import { APP } from './rules.mjs';

const LIMIT = { bookmarks: 64 * 1024 * 1024, folder: 64 * 1024 };
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', txt: 'text/plain' };
const STATUS = {
  request: 400, refused: 403, 'not-readable': 403, 'not-found': 404, 'no-file': 404, method: 405,
  'no-bookmarks': 409, link: 409, gone: 410, changed: 412, 'too-large': 413, host: 421,
  relative: 422, missing: 422, 'not-a-folder': 422, 'not-writable': 422, app: 422, config: 500, 'not-saved': 500, busy: 503,
};
const PROTECTION = {
  'Content-Security-Policy': "frame-ancestors 'none'", 'X-Frame-Options': 'DENY',
  'Cross-Origin-Resource-Policy': 'same-origin', 'X-Content-Type-Options': 'nosniff',
};

// Puts the random value into the page, and lets the page send requests to this program.
export function markPage(html, value) {
  const marked = html.replace(/^.*http-equiv="Content-Security-Policy".*connect-src 'none'.*$/m, (line) => (
    `${line.replace("connect-src 'none'", "connect-src 'self'")}\n<meta name="program" content="${value}">`));
  if (marked === html) throw new Error('The file index.html has no rule connect-src, so the app is not complete.');
  return marked;
}

// The fixed list of files: what the page loads, and the version. They stay in memory, so an update of the folder never
// mixes two versions in one page.
function appFiles(value) {
  const html = readFileSync(join(APP, 'index.html'), 'utf8');
  const names = Array.from(html.matchAll(/(?:<script[^>]* src|<link[^>]* href)="([\w-]+\.(?:js|css))"/g), ([, name]) => name);
  const files = new Map([...names, 'version.txt'].map((name) => [`/${name}`, { name, body: readFileSync(join(APP, name)) }]));
  const page = { name: 'index.html', body: Buffer.from(value ? markPage(html, value) : html) };
  return files.set('/', page).set('/index.html', page);
}

async function bodyOf(request, limit) {
  const parts = [];
  let size = 0;
  // The rest of a body that is too large is read and dropped, because a browser reads no answer before the end.
  for await (const part of request) if ((size += part.length) <= limit) parts.push(part);
  if (size > limit) throw new Problem('too-large');
  return Buffer.concat(parts);
}

const hash = (text) => createHash('sha256').update(text).digest();
const inHeader = (path) => encodeURIComponent(path.toWellFormed());

// `port` is the one in the address of the user. Without `hasFolder`, as in a container without a mount, the program
// serves the app only, and the browser opens the folder. It then takes each port, because it does not know the one that
// the start command published. Returns the function that answers a request of a server of node:http.
export function createWeb(source, { port, hasFolder = true }) {
  const value = hasFolder ? randomBytes(32).toString('hex') : null, wanted = value && hash(value);
  const files = appFiles(value);
  // A browser leaves out the port 80.
  const names = ['localhost', '127.0.0.1', '[::1]'].map((name) => (port === 80 ? name : `${name}:${port}`));
  const origin = `http://${names[0]}`;
  const isHost = (host) => (hasFolder ? names.includes(host) : /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host));

  // Whether a request comes from the page of this program.
  function isOwn({ method, headersDistinct: headers }) {
    const { origin: from, 'sec-fetch-site': site, 'x-bookmark-manager': given } = headers;
    if (site && !(site.length === 1 && site[0] === 'same-origin')) return false;
    if (from ? !(from.length === 1 && from[0] === origin) : method !== 'GET') return false;
    return given?.length === 1 && timingSafeEqual(hash(given[0]), wanted);
  }

  const sendJson = (response, status, content) => {
    response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify(content));
  };
  function refuse(response, { code, details }, status = STATUS[code] ?? 500) {
    const { folder, name, path } = details;
    sendJson(response, status, { error: code, folder, name, path });
  }
  const headersOf = (folder, stamp) => ({ ETag: `"${stamp}"`, 'X-Folder': inHeader(folder) });

  const sendFolder = async (response) => sendJson(response, 200, { ...await describe(await source.read()), canChange: !source.container });

  async function changeFolder(request, response) {
    let wish;
    const body = await bodyOf(request, LIMIT.folder);
    try { wish = JSON.parse(body.toString()); } catch { /* the next line refuses it */ }
    const isJson = /^application\/json\s*(?:;|$)/i.test(request.headers['content-type'] ?? '');
    if (!isJson || typeof wish?.folder !== 'string') throw new Problem('request');
    await choose(source, wish.folder, wish.start === true);
    await sendFolder(response);
  }

  async function sendBookmarks(request, response) {
    const now = await source.read(), { bytes, stamp } = await read(now), headers = headersOf(now.folder, stamp);
    if (request.headers['if-none-match'] === headers.ETag) { response.writeHead(304, headers).end(); return; }
    response.writeHead(200, { ...headers, 'Content-Type': 'application/octet-stream' }).end(bytes);
  }

  async function saveBookmarks(request, response) {
    const body = await bodyOf(request, LIMIT.bookmarks), known = request.headers['if-match'];
    const { now, stamp } = await save(source, (before) => {
      if (known !== `"${before.stamp}"`) throw new Problem('changed');
      return { bytes: body };
    });
    response.writeHead(204, headersOf(now.folder, stamp)).end();
  }

  const routes = {
    '/api/folder': { GET: (_, response) => sendFolder(response), ...(!source.container && { PUT: changeFolder }) },
    '/api/bookmarks': { GET: sendBookmarks, PUT: saveBookmarks },
  };

  async function answerApi(request, response, path) {
    if (!hasFolder) throw new Problem('not-found');
    if (!isOwn(request)) throw new Problem('refused');
    const route = Object.hasOwn(routes, path) ? routes[path] : null;
    // In a container, the change of the folder does not exist.
    if (!route || (request.method === 'PUT' && !route.PUT)) throw new Problem('not-found');
    if (!Object.hasOwn(route, request.method)) throw new Problem('method');
    await route[request.method](request, response);
  }

  async function answer(request, response) {
    for (const [name, content] of Object.entries(PROTECTION)) response.setHeader(name, content);
    response.setHeader('Cache-Control', 'no-store');
    const hosts = request.headersDistinct.host ?? [], [path] = request.url.split('?');
    if (hosts.length !== 1 || !isHost(hosts[0])) throw new Problem('host');
    if (path === '/api' || path.startsWith('/api/')) return answerApi(request, response, path);
    if (request.method !== 'GET' && request.method !== 'HEAD') throw new Problem('method');
    const file = files.get(path);
    if (!file) throw new Problem('not-found');
    const isPage = file.name === 'index.html';
    // The app has one address, because the browser keeps its choice of the language for each one.
    if (isPage && hasFolder && hosts[0] !== names[0]) return response.writeHead(307, { Location: `${origin}/` }).end();
    if (!isPage) response.setHeader('Cache-Control', 'no-cache');
    response.writeHead(200, { 'Content-Type': `${TYPES[file.name.split('.').at(-1)]}; charset=utf-8`, 'Content-Length': file.body.length });
    return response.end(request.method === 'HEAD' ? undefined : file.body);
  }

  return (request, response) => {
    answer(request, response).catch((error) => {
      if (response.headersSent) { response.destroy(); return; }
      // Another folder in the request is a wrong request. The folder in use is a conflict.
      const isChoice = error.code === 'link' && request.method === 'PUT' && request.url.startsWith('/api/folder');
      refuse(response, error instanceof Problem ? error : new Problem('not-saved'), isChoice ? 422 : undefined);
    });
  };
}
