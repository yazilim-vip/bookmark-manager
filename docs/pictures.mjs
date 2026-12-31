// Makes every picture of the documents again, from the real app and with invented bookmarks:
//
//   node docs/pictures.mjs
//
// It starts the app as the page tests do, in headless Chrome and with a stand-in for the local program that holds its
// folders in memory. So no real bookmark and no real path can get into a picture. It writes `docs/images/` only when each picture succeeded, and removes the pictures that it did not make.
// Each scene waits for what it shows, and all names, dates, and orders are fixed. So a second run gives the same view.
import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { exportOf, folder } from '../test/export.mjs';
import { load } from '../test/load.mjs';
import { fileOf, openApp, profile, until } from '../test/page.mjs';
import { startProgram } from '../test/program-stand-in.mjs';

const IMAGES = new URL('images/', import.meta.url);
const WIDTH = 1280, HEIGHT = 800;
const { English: T } = load(['texts'], ['English']);

// The invented bookmarks: [folder, title, address, tags, note]. The addresses are public documentation and `example` domains.
const PLATFORM = ['Work', 'Platform'], LATER = ['Reading list'];
const BOOKMARKS = [
  [PLATFORM, 'Docker: Building best practices', 'https://docs.docker.com/build/building/best-practices/', ['containers']],
  [PLATFORM, 'Prometheus: Alerting rules', 'https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/', ['monitoring']],
  [['Work', 'Databases'], 'PostgreSQL: Using EXPLAIN', 'https://www.postgresql.org/docs/current/using-explain.html', ['sql', 'performance'], 'Read this before you add an index'],
  [['Work', 'Databases'], 'PostgreSQL: Index types', 'https://www.postgresql.org/docs/current/indexes-types.html', ['sql']],
  [['Work', 'Databases'], 'SQLite: Appropriate uses', 'https://www.sqlite.org/whentouse.html', ['sql']],
  [['Work'], 'Team handbook', 'https://handbook.example.com/', ['team']],
  [['Work'], 'On-call calendar', 'https://calendar.example.com/on-call', ['team']],
  [['Work'], 'Travel expenses', 'https://expenses.example.com/new', ['forms']],
  [['Reference', 'Web'], 'MDN: CSS grid layout', 'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout', ['css']],
  [['Reference', 'Web'], 'MDN: HTTP response status codes', 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status', ['http']],
  [['Reference', 'Web'], 'How to meet WCAG', 'https://www.w3.org/WAI/WCAG22/quickref/', ['accessibility']],
  [['Reference', 'Standards'], 'RFC 9110: HTTP semantics', 'https://www.rfc-editor.org/rfc/rfc9110', ['http']],
  [['Reference', 'Standards'], 'RFC 8259: The JSON format', 'https://www.rfc-editor.org/rfc/rfc8259', ['json']],
  [['Learning'], 'The Python tutorial', 'https://docs.python.org/3/tutorial/', ['python']],
  [['Learning'], 'The Rust book', 'https://doc.rust-lang.org/book/', ['rust']],
  [['Learning'], 'Pro Git: Rebasing', 'https://git-scm.com/book/en/v2/Git-Branching-Rebasing', ['git']],
  [LATER, 'Kubernetes: Configure probes', 'https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/', ['kubernetes']],
  [LATER, 'Kubernetes: Network policies', 'https://kubernetes.io/docs/concepts/services-networking/network-policies/', ['kubernetes']],
  [LATER, 'Kubernetes: Resource quotas', 'https://kubernetes.io/docs/concepts/policy/resource-quotas/', ['kubernetes']],
  [LATER, 'A short history of fonts', 'https://magazine.example.org/history-of-fonts', ['design']],
  [['Home'], 'Lentil soup in 30 minutes', 'https://recipes.example.org/lentil-soup', ['dinner']],
  [['Home'], 'Sourdough for beginners', 'https://recipes.example.org/sourdough', ['baking']],
  [['Home'], 'Herbs on a balcony', 'https://garden.example.org/balcony-herbs', ['spring']],
  [['Travel'], 'Night trains in Europe', 'https://trains.example.net/night', ['train']],
  [['Travel'], 'Packing list for a weekend', 'https://travel.example.net/packing', ['list']],
];
const DAY = 24 * 60 * 60 * 1000, FIRST_DAY = Date.UTC(2026, 0, 12, 12);
const RECORDS = BOOKMARKS.map(([path, title, url, tags, note = ''], i) => ({
  id: `bookmark-${i + 1}`, url, title, folder: path, tags, note, created: new Date(FIRST_DAY + i * DAY).toISOString(),
}));
const urlOf = (title) => RECORDS.find((record) => record.title === title).url;
const changed = (isMeant, change) => fileOf(...RECORDS.map((record) => (isMeant(record) ? { ...record, ...change } : record)));

// The same bookmarks as an export of Chrome, with one address that the app leaves out.
function chromeExport() {
  const top = folder('');
  for (const { url, title, folder: path } of RECORDS) {
    const place = path.reduce((parent, name) => {
      let next = parent.items.find((item) => item.name === name);
      if (!next) parent.items.push(next = folder(name));
      return next;
    }, top);
    place.items.push({ url, title });
  }
  return exportOf({ name: 'Bookmarks bar', bar: true, items: [...top.items, { url: 'chrome://settings/', title: 'Settings' }] });
}

const get = (id) => `document.getElementById('${id}')`;
const pictures = new Map();

async function start(t, { scheme = 'light', url = undefined } = {}) {
  const page = await openApp(t, { url, languages: ['en-US', 'en'], width: WIDTH });
  await page.call('Page.bringToFront');
  await page.call('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 2, mobile: false });
  await page.call('Emulation.setScrollbarsHidden', { hidden: true });
  await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
  // No text cursor. The policy of the page allows a style sheet that a script makes.
  await page.run(`(() => { const sheet = new CSSStyleSheet(); sheet.replaceSync('* { caret-color: transparent !important }'); document.adoptedStyleSheets = [sheet]; })()`);
  return page;
}
// The app over the local program. `page.change` is a change by the tools, without the wait for the next look.
async function openList(t, { records = RECORDS, ...options } = {}) {
  const program = await startProgram(t, { text: fileOf(...records) }), page = await start(t, { url: program.url, ...options });
  await page.see('list');
  return Object.assign(page, {
    async change(text) {
      program.put(text);
      await page.run('window.before = out.firstChild; document.dispatchEvent(new Event("visibilitychange"))');
      await until(() => page.run('before !== out.firstChild'), 'the new list');
    },
  });
}
const editForm = async (page, title) => {
  await page.run(`[...out.querySelectorAll('li')].find((li) => li.querySelector('a').href === ${JSON.stringify(urlOf(title))}).querySelector('.ic').click()`);
  await until(() => page.run(`!${get('form')}.hidden && ${get('f-title')}.value === ${JSON.stringify(title)}`), `the form of ${title}`);
};
const shows = (page, id, text) => until(() => page.run(`${get(id)}.checkVisibility() && ${get(id)}.innerText.includes(${JSON.stringify(text)})`), `${text} in ${id}`);

// Takes the picture `name`. `clip` is a part of the window: { x, y, width, height }.
async function picture(page, name, clip = {}) {
  await page.run('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))');
  assert.deepEqual(await page.run('document.getAnimations().length'), 0, `${name}: nothing moves`);
  const { data } = await page.call('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1, ...clip } });
  pictures.set(`${name}.png`, Buffer.from(data, 'base64'));
}
// The part of the window with an element, and some room around it.
const around = (page, selector, room = 40) => page.run(`(({ x, y, width, height }) => {
  const left = Math.max(0, Math.floor(x - ${room})), top = Math.max(0, Math.floor(y - ${room}));
  return { x: left, y: top, width: Math.min(${WIDTH}, Math.ceil(x + width + ${room})) - left, height: Math.min(${HEIGHT}, Math.ceil(y + height + ${room})) - top };
})(document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect())`);

const scenes = [
  ['The start screen', async (t) => {
    const page = await start(t);
    await picture(page, 'start-screen', { x: 240, y: 150, width: 800, height: 500 });
  }],
  ['The import and its result', async (t) => {
    const page = await openList(t, { records: RECORDS.slice(0, 1) });
    await page.click(T.importer.open);
    await shows(page, 'dialog', T.importer.before);
    await picture(page, 'import-steps', await around(page, '#dialog'));
    const path = join(profile, 'bookmarks.html');
    writeFileSync(path, chromeExport());
    const { result } = await page.call('Runtime.evaluate', { expression: get('file') });
    await page.call('DOM.setFileInputFiles', { files: [path], objectId: result.objectId });
    await shows(page, 'dialog', T.importer.finished);
    await picture(page, 'import-result', await around(page, '#dialog', 100));
  }],
  ['The list with the folders', async (t) => {
    const page = await openList(t);
    assert.equal((await page.titles()).length, RECORDS.length);
    assert.equal(await page.run(`${get('tree')}.scrollHeight - ${get('tree')}.clientHeight`), 0, 'each folder is in the picture');
    await page.run('document.activeElement.blur()');
    await picture(page, 'list-with-folders');
  }],
  ['The search', async (t) => {
    const page = await openList(t);
    await page.search('post');
    await shows(page, 'title', T.search.everywhere);
    await picture(page, 'search', { height: 420 });
  }],
  ['The form beside the list', async (t) => {
    const page = await openList(t);
    await page.open(['Work']);
    await editForm(page, 'PostgreSQL: Using EXPLAIN');
    await picture(page, 'edit-form');
  }],
  ['The message with the undo, and the deleted bookmarks', async (t) => {
    const page = await openList(t);
    for (const title of ['Travel expenses', 'A short history of fonts']) {
      await editForm(page, title);
      await page.run(`${get('remove')}.click()`);
      await shows(page, 'toast', T.edit.removed(title));
      await until(() => page.run(`${get('form')}.hidden && !document.body.innerText.includes(${JSON.stringify(`${title}\n`)})`), `the list without ${title}`);
    }
    await page.run('document.activeElement.blur()');
    await picture(page, 'message-with-undo', { y: 400, height: 400 });
    await page.run(`${get('bin')}.click()`);
    await shows(page, 'out', T.bin.restore);
    // The message goes away by itself, and this picture is not about it.
    await until(() => page.run('toast.hidden'), 'the end of the message', 15000);
    await page.run('document.activeElement.blur()');
    await picture(page, 'deleted-bookmarks');
  }],
  ['The dialog with the button for the bookmarks bar', async (t) => {
    // At an address, as the local program serves it. The text below the button differs for an opened file.
    const page = await openList(t);
    await page.open(['Travel']);
    await page.run(`${get('add')}.click()`);
    await shows(page, 'add-dialog', T.capture.opens);
    await picture(page, 'add-dialog-with-button', await around(page, '#add-dialog', 24));
  }],
  ['The dialog for the bookmark folder', async (t) => {
    const page = await openList(t);
    await page.click(T.chooseOther);
    await shows(page, 'place-dialog', T.place.stays);
    await picture(page, 'folder-dialog', await around(page, '#place-dialog', 24));
  }],
  ['A change by an agent', async (t) => {
    const page = await openList(t);
    await page.open(LATER);
    await editForm(page, 'Kubernetes: Configure probes');
    await page.change(changed(({ title }) => title.startsWith('Kubernetes'), { folder: PLATFORM }));
    await page.open(PLATFORM);
    await until(async () => (await page.titles()).length === 5, 'the moved bookmarks');
    await shows(page, 'form', T.form.refreshed);
    await page.run('document.activeElement.blur()');
    await picture(page, 'change-by-agent');
  }],
  ['The choice after a change by an agent', async (t) => {
    const page = await openList(t);
    await page.open(PLATFORM);
    const title = 'Prometheus: Alerting rules';
    await editForm(page, title);
    await page.run(`${get('f-title')}.select()`);
    await page.type('Alerting rules, with examples');
    await page.change(changed((record) => record.title === title, { title: 'Writing alerting rules' }));
    await shows(page, 'form', T.form.keep);
    await picture(page, 'choice-after-agent');
  }],
  ['Dark', async (t) => {
    const page = await openList(t, { scheme: 'dark' });
    await page.open(['Reference']);
    await editForm(page, 'MDN: CSS grid layout');
    await picture(page, 'dark');
  }],
];

let done = 0;
for (const [name, scene] of scenes) test(name, async (t) => { await scene(t); done++; });

test('Write the pictures', (t) => {
  assert.equal(done, scenes.length, 'a scene failed, so the old pictures stay');
  mkdirSync(IMAGES, { recursive: true });
  for (const name of readdirSync(IMAGES)) if (!pictures.has(name)) rmSync(new URL(name, IMAGES));
  for (const [name, content] of pictures) {
    writeFileSync(new URL(name, IMAGES), content);
    t.diagnostic(`${name}: ${content.readUInt32BE(16)} x ${content.readUInt32BE(20)}, ${Math.round(content.length / 1024)} KB`);
  }
});
