// What the page tests share: the app in headless Chrome, through the Chrome DevTools protocol. No package is needed.
// Each test file that imports this one gets a browser of its own.
// CHROME names another browser than the one in the default place of macOS.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { after, before } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const APP = new URL('../app/', import.meta.url);
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript' };

// More options for Chrome. A test file adds them before its first test runs.
export const flags = [];

// On Linux, the system font can be any font, and a wide one leaves less room than the system fonts of macOS and Windows.
// So the tests take one that comes with Google Chrome there, and the room for a text is the same on each computer.
const FONTS = `<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd"><fontconfig>
<include>/etc/fonts/fonts.conf</include>
${['system-ui', 'sans', 'sans-serif'].map((name) => `<match target="pattern"><test name="family"><string>${name}</string></test>
<edit name="family" mode="prepend" binding="strong"><string>Liberation Sans</string></edit></match>`).join('\n')}
</fontconfig>`;

let chrome, server;
export let profile, http, send;
const pages = new Map();

export async function until(check, what, limit = 5000) {
  const end = Date.now() + limit;
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() > end) assert.fail(`not within ${limit} ms: ${what}`);
    await sleep(50);
  }
}

before(async () => {
  server = createServer((request, response) => {
    const name = basename(new URL(request.url, 'http://x').pathname) || 'index.html';
    try {
      const body = readFileSync(new URL(name, APP));
      response.writeHead(200, { 'Content-Type': TYPES[name.split('.').at(-1)] }).end(body);
    } catch { response.writeHead(404).end(); }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  http = `http://127.0.0.1:${server.address().port}/`;

  profile = mkdtempSync(join(tmpdir(), 'bookmark-manager-'));
  const env = { ...process.env };
  if (process.platform === 'linux') {
    env.FONTCONFIG_FILE = join(profile, 'fonts.conf');
    writeFileSync(env.FONTCONFIG_FILE, FONTS);
  }
  chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run',
    '--disable-background-networking', '--disable-component-update', '--disable-sync',
    // Most tests look for Turkish texts, so the app starts in Turkish. A test names other languages in openApp().
    '--accept-lang=tr-TR,tr,en-US,en', ...flags, 'about:blank'], { stdio: 'ignore', env });
  process.on('exit', () => chrome.kill('SIGKILL'));
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(1));
  await new Promise((resolve, reject) => { chrome.once('spawn', resolve); chrome.once('error', reject); });
  const [port, path] = await until(() => {
    try { return readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').match(/^(\d+)\n(\S+)/)?.slice(1); }
    catch { return null; }
  }, 'the start of Chrome', 20000);

  const socket = new WebSocket(`ws://127.0.0.1:${port}${path}`);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  const waiting = new Map();
  let last = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) { waiting.get(message.id)(message); waiting.delete(message.id); }
    else pages.get(message.sessionId)?.(message);
  };
  send = async (method, params = {}, sessionId = undefined) => {
    const answer = await new Promise((resolve) => {
      waiting.set(++last, resolve);
      socket.send(JSON.stringify({ id: last, method, params, sessionId }));
    });
    if (answer.error) throw new Error(`${method}: ${answer.error.message}`);
    return answer.result;
  };
});

after(async () => {
  if (chrome?.exitCode === null && chrome.pid) {
    const exited = new Promise((resolve) => { chrome.once('exit', resolve); });
    if (send) await send('Browser.close').catch(() => {}); else chrome.kill();
    await exited;
  }
  server?.close();
  if (profile) rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

// This code runs in the page before the scripts of the app. A person must choose a real folder, so an object
// in memory with the same interface stands in for it.
const STAND_IN = `
window.violations = [];
document.addEventListener('securitypolicyviolation', (e) => violations.push(e.violatedDirective + ' ' + e.blockedURI));
window.folder = {
  name: 'Yer imlerim', files: {}, time: 1, writes: [], gone: false, writeError: null, slow: 0,
  permission: { read: 'granted', readwrite: 'granted' }, answer: {}, asked: [],
  put(name, text) { this.files[name] = { text, time: ++this.time }; },
  async queryPermission({ mode }) { return this.permission[mode]; },
  async requestPermission({ mode }) { this.asked.push(mode); Object.assign(this.permission, this.answer); return this.permission[mode]; },
  keys() { const names = Object.keys(this.files); return { next: async () => { this.check(); return { value: names[0], done: !names.length }; } }; },
  check() {
    if (this.gone) throw new DOMException('gone', 'NotFoundError');
    if (this.permission.read !== 'granted') throw new DOMException('refused', 'NotAllowedError');
  },
  async getFileHandle(name, { create = false } = {}) {
    this.check();
    if (!this.files[name]) {
      if (!create) throw new DOMException('missing', 'NotFoundError');
      if (this.permission.readwrite !== 'granted') throw new DOMException('refused', 'NotAllowedError');
      this.writes.push(name);
      this.put(name, '');
    }
    return {
      getFile: async () => { const f = this.files[name]; return new File([f.text], name, { lastModified: f.time }); },
      createWritable: async () => {
        let next;
        return {
          write: async (data) => { next = typeof data === 'string' ? data : new TextDecoder().decode(data); },
          close: async () => { if (this.slow) await new Promise((ok) => setTimeout(ok, this.slow)); if (this.writeError) throw new DOMException('stopped', this.writeError); this.writes.push(name); this.put(name, next); },
          abort: async () => {},
        };
      },
    };
  },
};
window.showDirectoryPicker = async (options) => { window.pickerOptions = options; return folder; };
`;

// Opens the app in a browser context of its own, so no test sees the storage of another one.
export async function openApp(t, { url = http, setup = '', width = 1100, languages = null } = {}) {
  const { browserContextId } = await send('Target.createBrowserContext');
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId, width, height: 800 });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const requests = [], errors = [], questions = [];
  let loaded = () => {};
  pages.set(sessionId, ({ method, params }) => {
    if (method === 'Network.requestWillBeSent') requests.push(params.request.url);
    if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
    if (method === 'Page.javascriptDialogOpening') questions.push(params.type);
    if (method === 'Page.loadEventFired') loaded();
  });
  const call = (method, params) => send(method, params, sessionId);
  for (const domain of ['Page', 'Runtime', 'Network']) await call(`${domain}.enable`);

  if (languages) {
    const { userAgent } = await send('Browser.getVersion');
    await call('Emulation.setUserAgentOverride', { userAgent, acceptLanguage: languages.join(',') });
  }

  const run = async (expression) => {
    const { result, exceptionDetails } = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  let script;
  const load = async (code) => {
    if (script) await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: script });
    ({ identifier: script } = await call('Page.addScriptToEvaluateOnNewDocument', { source: `${STAND_IN};${code}` }));
    const done = new Promise((resolve) => { loaded = resolve; });
    await call('Page.navigate', { url });
    await done;
    await until(() => run('!full.hidden || !list.hidden'), 'the first screen');
  };
  const page = {
    run, load, call, requests, questions,
    // Waits for the new page. A question to the page in the middle of a reload fails.
    reload: async () => {
      const done = new Promise((resolve) => { loaded = resolve; });
      await call('Page.reload');
      await done;
    },
    screen: () => run('full.hidden ? "list" : full.dataset.screen'),
    see: (name) => until(async () => (await page.screen()) === name, `the screen ${name}`),
    text: () => run('(full.hidden ? list : full).innerText'),
    // An open dialog is the only place where the user can click.
    click: (label) => run(`[...([...document.querySelectorAll('dialog[open]')].at(-1) ?? document).querySelectorAll('button')].find((b) => b.checkVisibility() && b.textContent === ${JSON.stringify(label)}).click()`),
    buttons: () => run('[...document.querySelectorAll("#full button")].map((b) => b.textContent)'),
    titles: () => run('[...document.querySelectorAll("a.link b")].map((b) => b.textContent)'),
    headings: () => run('[...document.querySelectorAll("#out h3 div")].map((h) => h.textContent)'),
    // Each folder on the screen with its count, and a dash for each level.
    tree: () => run(`[...document.querySelectorAll('.node')].map((n) => '- '.repeat(n.style.getPropertyValue('--d'))
      + n.querySelector('b').textContent + ' ' + n.querySelector('span').textContent)`),
    // Clicks a folder of the tree, or its small toggle. [] is the entry for all, and null the one without a folder.
    open: (path) => run(`[...tree.querySelectorAll('button:not(.tog)')].find((b) => b.dataset.path === ${JSON.stringify(JSON.stringify(path))}).click()`),
    toggle: (path) => run(`[...tree.querySelectorAll('.tog')].find((b) => b.dataset.path === ${JSON.stringify(JSON.stringify(path))}).click()`),
    type: (text) => call('Input.insertText', { text }),
    search: async (text) => { await run('q.focus(); q.select()'); await call('Input.insertText', { text }); },
    // What the user sees after an agent changed the file, without the wait for the next look.
    agent: async (text) => {
      await run(`folder.put('bookmarks.jsonl', ${JSON.stringify(text)}); window.before = out.firstChild; document.dispatchEvent(new Event('visibilitychange'))`);
      await until(() => run('before !== out.firstChild'), 'the new list');
    },
    // The tabs of this test, with the page itself.
    tabs: async () => (await send('Target.getTargets')).targetInfos.filter((i) => i.type === 'page' && i.browserContextId === browserContextId),
    // A new row takes a click only after it was on the screen for one frame.
    clickAt: async (selector) => {
      await call('Page.bringToFront');
      await run('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))');
      const [x, y] = await run(`(({ x, y, width, height }) => [x + width / 2, y + height / 2])(document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect())`);
      for (const type of ['mousePressed', 'mouseReleased']) await call('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    },
    narrow: () => call('Emulation.setDeviceMetricsOverride', { width: 360, height: 700, deviceScaleFactor: 1, mobile: false }),
    bars: () => run('[...document.querySelectorAll(".bar")].map((b) => b.dataset.bar)'),
    // What an agent does: it changes the file, and the page knows nothing about it.
    put: (text) => run(`folder.put('bookmarks.jsonl', ${JSON.stringify(text)})`),
  };
  t.after(async () => {
    const violations = await run('violations');
    pages.delete(sessionId);
    await send('Target.disposeBrowserContext', { browserContextId });
    assert.deepEqual(errors, [], 'no error in the page');
    assert.deepEqual(violations, [], 'the content security policy blocks nothing that the app needs');
    const base = new URL('.', url).href;
    assert.deepEqual(requests.filter((r) => !r.startsWith(base)), [], 'no request to another site');
  });
  await load(setup);
  return page;
}

export const bookmark = (id, more = {}) => ({ id, url: `https://${id}.example/`, title: `Title ${id}`, folder: ['Work'], ...more });
export const fileOf = (...records) => records.map((r) => `${typeof r === 'string' ? r : JSON.stringify(r)}\n`).join('');
export const TWO = fileOf(bookmark('a'), bookmark('b'));
export const withFile = (text) => `folder.put('bookmarks.jsonl', ${JSON.stringify(text)});`;

// The user chooses the folder. With `isTold`, the user also opened and closed the text for the agent, which each choice of
// a folder offers, and the focus is where it was.
export async function openFolder(t, text, { isTold = true, ...options } = {}) {
  const page = await openApp(t, { ...options, setup: withFile(text) + (options.setup ?? '') });
  await page.run('full.querySelector("button").click()');
  await page.see('list');
  if (isTold) {
    await page.run(`(() => { const { activeElement } = document; document.querySelector('[data-bar=agent] button').click();
      document.getElementById('place-dialog').close(); activeElement.focus(); })()`);
  }
  return page;
}

export const fileText = (page) => page.run('folder.files["bookmarks.jsonl"].text');
export const focusedText = (page) => page.run('document.activeElement.textContent');
export const heading = (page) => page.run('title.textContent');
export const short = async (page) => (await page.titles()).map((title) => title.replace('Title ', ''));
export const focused = (page) => page.run('document.activeElement.href ?? document.activeElement.id');
export async function press(page, key, code) {
  const text = key === 'Enter' ? '\r' : undefined;
  await page.call('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code, text });
  await page.call('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code });
}

// A folder in the private storage of the browser, because IndexedDB takes only a real handle.
export const PRIVATE = `
showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Yer imlerim', { create: true });
window.privateFile = async (text) => {
  const file = await (await showDirectoryPicker()).getFileHandle('bookmarks.jsonl', { create: true });
  const writer = await file.createWritable(); await writer.write(text); await writer.close();
};`;

// The contrast of each text and each control in an element against what is behind it.
export const contrast = (root) => `(() => {
  const root = ${root};
  const rgb = (c) => c.match(/[\\d.]+/g).map(Number);
  const light = (c) => { const [r, g, b] = rgb(c).map((v) => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const ratio = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const clear = (c) => rgb(c)[3] === 0;
  const behind = (e) => {
    const [r, g, b, alpha = 1] = rgb(getComputedStyle(e).backgroundColor);
    if (alpha === 1) return \`rgb(\${r}, \${g}, \${b})\`;
    const under = rgb(behind(e.parentElement));
    return \`rgb(\${[r, g, b].map((v, i) => v * alpha + under[i] * (1 - alpha)).join(', ')})\`;
  };
  const all = [...root.querySelectorAll('*')].filter((e) => e.checkVisibility({ visibilityProperty: true }));
  const texts = all.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())).map((e) => ratio(getComputedStyle(e).color, behind(e)));
  const placeholders = all.filter((e) => e.placeholder).map((e) => ratio(getComputedStyle(e, '::placeholder').color, behind(e)));
  // A control shows by its border or its fill, or else by its picture.
  const controls = all.filter((e) => e.matches('.btn, .find, .f, .msg button')).map((e) => {
    const style = getComputedStyle(e);
    return ratio(style.borderTopWidth !== '0px' && !clear(style.borderTopColor) ? style.borderTopColor : style.backgroundColor, behind(e.parentElement));
  });
  // The picture of a folder shows by its line or its fill.
  const pictures = all.filter((e) => e.matches('button svg')).map((e) => {
    const { stroke, fill } = getComputedStyle(e);
    return Math.max(ratio(stroke, behind(e)), e.matches('.fold') ? ratio(fill, behind(e)) : 0);
  });
  return { text: Math.min(...texts, ...placeholders), control: Math.min(...controls, ...pictures), panel: behind(root) };
})()`;

// 5000 bookmarks in 100 folders.
const kinds = ['Guide', 'Report', 'Recipe', 'Çizim', 'İnceleme'];
const paths = Array.from({ length: 10 }, (_, a) => [[a], ...[0, 1, 2].flatMap((b) => [[a, b], [a, b, 0], [a, b, 1]])]).flat()
  .map((path) => path.map((n, depth) => `${['Area', 'Topic', 'Part'][depth]} ${n}`));
assert.equal(paths.length, 100);
export const MANY = fileOf(...Array.from({ length: 5000 }, (_, i) => ({
  id: `id-${i}`, url: `https://site${i % 700}.example/section/page-${i}?q=${i}`, title: `${kinds[i % 5]} number ${i} about something`,
  folder: paths[i % 100], tags: ['reference', `tag${i % 40}`], note: i % 3 ? '' : 'An invented note with some words in it', created: new Date(17e11 + i * 1e7).toISOString(),
})));
