// The choice of the language, and each text of the English app, in headless Chrome.
// Each test has the name of its scenario in the spec of interface-language. The scenarios without a page are in language.test.mjs.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { exportOf, folder, link } from './export.mjs';
import { load } from './load.mjs';
import { APP, bookmark, fileOf, fileText, http, openApp, openFolder, press, PRIVATE, profile, TWO, until, withFile } from './page.mjs';
import { CONFIG, HOME, startProgram } from './program-stand-in.mjs';

const { English, Turkish } = load(['texts'], ['English', 'Turkish']);
const FILE = new URL('index.html', APP).href;
const GERMAN = ['de-DE', 'de'], TURKISH = ['tr-TR', 'tr', 'en'];

// The texts as the user sees them. A value that the app puts into a text is a \n here, and the text falls apart there.
const HOLE = '\n';
function partsOf(texts, path = '') {
  return Object.entries(texts).flatMap(([key, value]) => {
    const name = path ? `${path}.${key}` : key;
    if (typeof value === 'object') return partsOf(value, name);
    const all = typeof value === 'string' ? [value] : [value(1, HOLE), value(5, HOLE), value(HOLE, HOLE), value(HOLE, '').replace('“”', `“${HOLE}”`)];
    return all.flatMap((text) => text.split(/\n|\b[15]\b/)).map((text) => text.trim()).filter((text) => /\p{L}{2}/u.test(text)).map((text) => [name, text]);
  });
}
const wordsOf = (text) => text.toLocaleLowerCase('tr').match(/\p{L}+/gu) ?? [];
const vocabulary = (texts) => new Set(partsOf(texts).flatMap(([, text]) => wordsOf(text)));
// The words that show the language. A word that both languages use says nothing.
const only = (texts, other) => { const known = vocabulary(other); return new Set([...vocabulary(texts)].filter((word) => !known.has(word))); };
const onlyTurkish = only(Turkish, English), onlyEnglish = only(English, Turkish);

// Collects each text that reaches the page, also one that stays for a moment only: the content, the texts for a tooltip
// or a screen reader, and the texts in the code of the button.
const COLLECT = `
window.seen = new Set();
const collect = (node) => {
  if (node.nodeType === 3) { if (!node.parentElement?.closest('script, style')) seen.add(node.data); return; }
  if (node.nodeType !== 1) return;
  for (const name of ['title', 'aria-label', 'placeholder']) if (node.hasAttribute(name)) seen.add(node.getAttribute(name));
  if (node.id === 'a-button') Object.values(JSON.parse(decodeURIComponent(node.href).match(/\\{(?:"app":"[^"]*",)?"texts":.*\\}(?=\\);$)/)[0]).texts).forEach((text) => seen.add(text));
  node.childNodes.forEach(collect);
};
new MutationObserver((changes) => changes.forEach(({ target, addedNodes }) => { collect(target); addedNodes.forEach(collect); }))
  .observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
`;
const seen = (page) => page.run('[...seen]');
// The file of the page holds the name of the product as its title, until the app starts. One letter is the mark of a bookmark.
const foreign = (texts, words) => texts.filter((text) => text !== 'Bookmark Manager' && text.length > 1 && wordsOf(text).some((word) => words.has(word)));

const choice = (page) => page.run('(([select]) => [select.value, select.labels[0].textContent.startsWith(Texts.language.label), [...select.options].map((o) => o.text)])([...document.querySelectorAll(".lang select")].filter((e) => e.checkVisibility()))');
// Chooses a language as the user does. The browser asks only a user who did something on the page before.
const chooseLanguage = (page, code) => page.run(`(() => { const select = [...document.querySelectorAll('.lang select')].find((e) => e.checkVisibility());
  window.old = true; select.focus(); select.value = '${code}'; select.dispatchEvent(new Event('change', { bubbles: true })); })()`);
// During the start of a page, its parts are missing.
const starts = (page, name) => until(() => page.run(`!window.old && (window.full?.hidden === false ? full.dataset.screen : window.list?.hidden === false && 'list') === '${name}'`).catch(() => false), `the new start with ${name}`);
const language = (page) => page.run('[document.documentElement.lang, document.title]');
const stored = (page) => page.run('Object.entries(localStorage)');
const EN = ['en', English.title], TR = ['tr', Turkish.title];

// Follow the language of the browser

test('A browser in Turkish', async (t) => {
  const page = await openFolder(t, '', { languages: TURKISH, setup: `folder.name = 'x';${COLLECT}` });
  await page.run('add.click()');
  const texts = await seen(page);
  assert.ok(texts.length > 30);
  assert.deepEqual([await language(page), foreign(texts, onlyEnglish), await stored(page)], [TR, [], []]);
});

test('A browser in another language', async (t) => {
  const page = await openApp(t, { languages: GERMAN });
  assert.deepEqual([await language(page), await page.buttons(), await choice(page), await stored(page)], [EN, [English.choose], ['en', true, ['English', 'Türkçe']], []]);
});

// Choose the language

test('Change the language, and the same file', async (t) => {
  // The folder is a real one in the private storage of the browser, so the app can open it again after the new start.
  const page = await openApp(t, { setup: PRIVATE });
  const file = `showDirectoryPicker().then((d) => d.getFileHandle('bookmarks.jsonl')).then((f) => f.getFile())`;
  const state = () => page.run(`${file}.then(async (f) => [await f.text(), f.lastModified])`);
  await page.run(`privateFile(${JSON.stringify(TWO)})`);

  await chooseLanguage(page, 'en');
  await starts(page, 'start');
  assert.deepEqual([await language(page), await choice(page)], [EN, ['en', true, ['English', 'Türkçe']]], 'on the start screen');
  await page.click(English.choose);
  await page.see('list');
  await page.click(English.edit.add);
  await page.run('document.getElementById("a-url").focus()');
  await page.type('https://new.example/');
  await press(page, 'Enter', 13);
  await until(async () => (await page.titles()).includes('new.example'), 'the new bookmark');
  const before = await state();

  await chooseLanguage(page, 'tr');
  await starts(page, 'list');
  assert.deepEqual([await language(page), (await page.titles()).length, await choice(page)], [TR, 3, ['tr', true, ['English', 'Türkçe']]], 'beside the list');
  assert.ok((await page.titles()).includes('new.example'));
  await chooseLanguage(page, 'en');
  await starts(page, 'list');
  assert.deepEqual(await state(), before, 'a change of the language writes nothing');

  await page.load(PRIVATE);
  assert.deepEqual([await language(page), await page.screen(), page.questions, await stored(page)], [EN, 'list', [], [['bookmark-manager.language', 'en']]], 'the next start');
});

// A page that was opened as a file has no private storage, and the browser stores only a real folder. So the database
// holds a text in place of the folder in memory. All other parts are real: the page, the reload, and both storages.
const REMEMBERS = `
const { put } = IDBObjectStore.prototype, { get } = Object.getOwnPropertyDescriptor(IDBRequest.prototype, 'result');
IDBObjectStore.prototype.put = function (value, key) { return put.call(this, value === folder ? 'the folder' : value, key); };
Object.defineProperty(IDBRequest.prototype, 'result', { get() { const value = get.call(this); return value === 'the folder' ? folder : value; } });`;

test('Change the language, in an app that was opened as a file', async (t) => {
  const page = await openFolder(t, TWO, { url: FILE, setup: REMEMBERS });
  await chooseLanguage(page, 'en');
  await starts(page, 'list');
  assert.deepEqual([await language(page), await page.titles(), await page.run('folder.asked'), page.questions], [EN, ['Title a', 'Title b'], [], []]);
  await page.load(`${withFile(TWO)}${REMEMBERS}`);
  assert.deepEqual([await language(page), await page.screen()], [EN, 'list'], 'the next start');
});

test('Text that is not saved', async (t) => {
  const page = await openFolder(t, TWO);
  await page.run('out.querySelector(".ic").click(); document.getElementById("f-url").select()');
  await page.type('example');
  const answer = async (accept) => {
    const count = page.questions.length;
    const chosen = chooseLanguage(page, 'en'); // it ends with the question
    await until(() => page.questions.length > count, 'the question of the browser');
    await page.call('Page.handleJavaScriptDialog', { accept });
    await chosen;
  };
  await answer(false);
  assert.deepEqual([page.questions, (await choice(page))[0], await language(page), await stored(page)], [['beforeunload'], 'tr', TR, []]);
  assert.equal(await page.run('document.getElementById("f-url").value'), 'example', 'the text stays');

  // The user stayed, so a later end of the page stores nothing.
  const leaving = page.call('Page.reload');
  await until(() => page.questions.length === 2, 'the second question');
  await page.call('Page.handleJavaScriptDialog', { accept: true });
  await leaving;
  await starts(page, 'start');
  assert.deepEqual([await language(page), await stored(page)], [TR, []]);

  await page.click(Turkish.choose);
  await page.see('list');
  await page.run('out.querySelector(".ic").click(); document.getElementById("f-url").select()');
  await page.type('example');
  await answer(true);
  await starts(page, 'start');
  assert.deepEqual(await language(page), EN, 'the user goes on');
});

test('A save that runs ends before the new start', async (t) => {
  const page = await openFolder(t, TWO);
  await page.run('folder.slow = 300; out.querySelector(".ic").click(); document.getElementById("f-title").select()');
  await page.type('Mine');
  // The page goes away with its file, so the end of the save leaves a sign in the storage.
  await page.run('addEventListener("pagehide", () => { sessionStorage.text = folder.files["bookmarks.jsonl"].text; })');
  await chooseLanguage(page, 'en');
  await starts(page, 'start');
  assert.deepEqual([page.questions, /"Mine"/.test(await page.run('sessionStorage.text')), await language(page)], [[], true, EN]);
});

test('The browser refuses the storage', async (t) => {
  for (const setup of ['Object.defineProperty(window, "localStorage", { get() { throw new DOMException("refused", "SecurityError"); } });',
    'Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); };']) {
    const page = await openApp(t, { languages: GERMAN, setup });
    await chooseLanguage(page, 'tr');
    await until(() => page.run(`!toast.hidden && toast.textContent.includes(${JSON.stringify(English.language.notStored)})`), 'the message');
    assert.deepEqual([(await choice(page))[0], await page.run('old'), await language(page)], ['en', true, EN], 'no new start');
    await page.click(English.choose);
    await page.see('list');
    assert.equal(await page.text().then((text) => text.includes(English.empty.title)), true, 'the app works');
  }
});

test('A page that waits for the folder stays after a change of the language', async (t) => {
  const page = await openApp(t, { setup: PRIVATE });
  await page.run('location.hash = new URLSearchParams({ url: "https://guide.example/", title: "Guide" })');
  await until(async () => (await page.run('location.href')) === http, 'the clean address');
  await chooseLanguage(page, 'en');
  await starts(page, 'start');
  assert.equal(await page.run('location.href'), http);
  await page.click(English.choose);
  await until(() => page.run('document.getElementById("a-title").value === "Guide"'), 'the filled dialog');
});

test('A key opens the choice of the language, and changes nothing', async (t) => {
  const page = await openApp(t);
  await page.run('window.opened = 0; HTMLSelectElement.prototype.showPicker = () => { opened++; }; document.querySelector(".lang select").focus()');
  await press(page, 'ArrowUp', 38);
  await press(page, 'e', 69);
  assert.deepEqual([await page.run('opened'), (await choice(page))[0]], [2, 'tr']);
});

// Complete texts

// What does not fit into the page or into its own place. The names and the addresses of bookmarks can be cut.
const TOO_WIDE = `(() => {
  const visible = [...document.querySelectorAll('body, body *')].filter((e) => e.checkVisibility({ visibilityProperty: true }));
  const name = (e) => (e.id || e.className || e.localName) + ': ' + (e.placeholder || e.textContent).slice(0, 60);
  const pen = document.createElement('canvas').getContext('2d');
  const hidden = (e) => getComputedStyle(e).clipPath !== 'none';
  const own = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
  return [
    ...[document.documentElement, ...visible.filter((e) => e.matches('#full, #list, nav, #tree, main, #out, #bars, #form, #toast, dialog'))].filter((e) => e.scrollWidth > e.clientWidth).map((e) => 'scrolls ' + name(e)),
    ...visible.filter((e) => own(e) && !hidden(e) && !e.matches('option, code, .link *') && getComputedStyle(e).display !== 'inline')
      .filter((e) => { const r = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth || (getComputedStyle(e).overflowY === 'hidden' && e.scrollHeight > e.clientHeight + 1) || r.left < 0 || r.right > innerWidth; }).map((e) => 'cut ' + name(e)),
    ...visible.filter((e) => e.placeholder && !e.value).filter((e) => {
      const s = getComputedStyle(e);
      pen.font = s.font;
      return pen.measureText(e.placeholder).width > e.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    }).map((e) => 'cut ' + name(e)),
  ];
})()`;

let files = 0;
// Goes through every screen, dialog, notice, and message of the app, with its texts `T`. visit(page, name) runs at each
// stop. Returns all texts that were on a page. Each part has a test of its own, so its tab closes before the next one
// opens. Chrome can hide one of several tabs, and a hidden page does not look at the file.
async function tour(t, T, options, visit) {
  const get = (id) => `document.getElementById('${id}')`;
  const texts = [];
  const start = async (t, more = {}) => {
    const page = await openApp(t, { ...options, ...more, setup: `folder.name = 'x';${COLLECT}${more.setup ?? ''}` });
    if (options.narrow) await page.narrow();
    page.stop = (name) => visit(page, name);
    page.says = async (text) => { await until(() => page.run(`!toast.hidden && toast.innerText.includes(${JSON.stringify(text)})`), `the message ${text}`); await page.stop(text); };
    page.shows = (id, text) => until(() => page.run(`${get(id)}.textContent.includes(${JSON.stringify(text)})`), `${text} in ${id}`);
    page.enter = async (id, text) => { await page.run(`${get(id)}.focus(); ${get(id)}.select()`); if (text) await page.type(text); else await press(page, 'Backspace', 8); };
    page.pick = (id, value) => page.run(`(() => { const e = ${get(id)}; e.focus(); e.value = ${JSON.stringify(value)}; e.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    page.edit = (id) => page.run(`[...out.querySelectorAll('li')].find((li) => li.querySelector('a').href === 'https://${id}.example/').querySelector('.ic').click()`);
    page.undo = () => page.run('document.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true }))');
    page.give = async (content) => {
      const path = join(profile, `language-${++files}.html`);
      writeFileSync(path, content);
      const { result } = await page.call('Runtime.evaluate', { expression: get('file') });
      await page.call('DOM.setFileInputFiles', { files: [path], objectId: result.objectId });
    };
    // The message of a save comes before its list, so an agent waits for the end of the save.
    const { agent } = page;
    page.agent = async (text) => { await page.run('App.save(() => ({ status: "unchanged" })).then(() => 0)'); await agent(text); };
    page.look = () => page.run('document.dispatchEvent(new Event("visibilitychange"))');
    page.save = () => page.run('document.querySelector("dialog[open] .btn.go").click()');
    return page;
  };
  const part = (name, run) => t.test(name, async (t) => { texts.push(...await seen(await run(t))); });
  const open = async (t, text, more = {}) => {
    const page = await start(t, { ...more, setup: `folder.put('bookmarks.jsonl', ${JSON.stringify(text)});${more.setup ?? ''}` });
    await page.click(T.choose);
    await page.see('list');
    return page;
  };

  await part('no access to a folder', async (t) => {
    const none = await start(t, { setup: 'delete window.showDirectoryPicker; delete Window.prototype.showDirectoryPicker; Object.defineProperty(window, "isSecureContext", { value: false });' });
    await none.stop('unsupported');
    return none;
  });
  await part('the screens', async (t) => {
    const screens = await start(t, { setup: 'showDirectoryPicker = async () => { throw new DOMException("policy", "NotAllowedError"); };' });
    await screens.stop('start');
    await screens.click(T.choose);
    await screens.see('refused');
    await screens.stop('refused');
    await screens.run('showDirectoryPicker = async () => folder');
    await screens.click(T.retry);
    await screens.see('list');
    await screens.stop('no bookmarks');
    await screens.run('folder.permission = { read: "prompt", readwrite: "prompt" }');
    await screens.look();
    await screens.see('again');
    await screens.stop('again');
    await screens.run('folder.answer = { read: "granted", readwrite: "granted" }');
    await screens.click(T.allow);
    await screens.see('list');
    await screens.run('folder.gone = true');
    await screens.look();
    await screens.see('gone');
    await screens.stop('gone');
    await screens.run('folder.gone = false; for (const name of ["index.html", "format.js", "folder.js"]) folder.put(name, "app"); delete folder.files["bookmarks.jsonl"]');
    await screens.click(T.choose);
    await screens.see('app');
    await screens.stop('the folder of the app');
    return screens;
  });
  await part('the notices, and the app that can only read', async (t) => {
    const reader = await open(t, 'half\n', { setup: 'folder.permission.readwrite = "denied"; for (const name of ["AGENTS.md", "index.html", "format.js", "folder.js"]) folder.put(name, "mine");' });
    await reader.run('document.querySelector("summary").click()');
    await reader.stop('the notices');
    await reader.agent('half\nline\n');
    await reader.stop('two broken lines');
    await reader.agent(fileOf({ id: 'f', folder: ['Home'] }, bookmark('g', { deleted: true })));
    await reader.open(['Home']);
    await reader.stop('an empty folder without the access to write');
    return reader;
  });
  await part('the folder for the agent, without the program', async (t) => {
    const page = await open(t, TWO);
    await page.stop('the notice for the agent');
    await page.click(T.newPlace.show);
    await page.stop('the text for the agent');
    for (const [works, text] of [[true, T.place.copied], [false, T.place.notCopied]]) {
      await page.run(`navigator.clipboard.writeText = async () => { if (!${works}) throw new Error('no'); }`);
      await page.click(T.place.copyText);
      await page.shows('place-dialog', text);
      await page.stop(text);
    }
    return page;
  });
  await part('the local program', async (t) => {
    const other = '/home/me/Documents/Bookmarks', unused = { '/file': { isFile: true }, '/closed': { canWrite: false }, '/app': { isApp: true }, '/linked': { link: 'x' }, '/new': {} };
    const program = await startProgram(t, { text: TWO, folders: { [other]: { bytes: Buffer.from(TWO), rules: 'own' }, ...unused } });
    // The browser remembers a folder. The database holds only its name, as the app needs it.
    const page = await start(t, { url: program.url, setup: `
      indexedDB.databases = async () => [{ name: 'bookmark-manager' }];
      Object.defineProperty(IDBRequest.prototype, 'result', { get() { const value = result.get.call(this); return value === undefined && this instanceof IDBRequest && !(this instanceof IDBOpenDBRequest) ? { name: 'x' } : value; } });
    `.replace('Object.define', "const result = Object.getOwnPropertyDescriptor(IDBRequest.prototype, 'result'); Object.define") });
    const screen = async (name) => { await page.see(name); await page.stop(`the screen ${name}`); };
    const bar = async (name) => { await until(async () => (await page.bars()).includes(name), `the notice ${name}`); await page.stop(`the notice ${name}`); };
    const again = async () => { await page.click(T.retry); await page.see('list'); };
    await bar('remembered');

    // The dialog for the folder
    await page.click(T.chooseOther);
    await page.stop('the dialog for the folder');
    await page.click(T.place.change);
    await page.stop('no path');
    await page.click(T.place.copyPath);
    const give = async (path, text) => {
      await page.enter('p-path', path);
      await page.click(T.place.change);
      await page.shows('place-dialog', text);
      await page.stop(text);
    };
    const { errors } = T.place;
    for (const [path, code] of [['x', 'relative'], ['/none', 'missing'], ['/file', 'not-a-folder'], ['/closed', 'not-writable'], ['/app', 'app'], ['/linked', 'link']]) await give(path, errors[code](path));
    program.refuse('PUT', '/api/folder', 500, 'config', { path: CONFIG });
    await give(other, errors.config(CONFIG));
    program.refuse('PUT', '/api/folder', 500, 'x');
    await give(other, errors.failed());
    await give('/new', T.place.empty.title);
    await page.click(T.place.empty.back);
    await page.enter('p-path', other);
    await page.click(T.place.change);
    await page.says(T.place.changed);

    // The program goes away and comes back with another version and another folder
    await program.stop();
    await page.click(T.chooseOther);
    await give(HOME, errors.down());
    await page.click(T.place.close);
    await page.run('add.click()');
    await page.enter('a-url', 'https://new.example/');
    await page.enter('a-title', 'Guide');
    await page.save();
    await page.shows('add-dialog', T.program.notSaved.down);
    await bar('down');
    await press(page, 'Escape', 27);
    await chooseLanguage(page, T === English ? 'tr' : 'en');
    await page.says(T.program.noReload);
    await program.start({ version: '99.0.0', folder: HOME });
    await bar('outdated');
    await bar('moved');
    await page.run('add.click()');
    await page.enter('a-url', 'https://new.example/');
    await page.enter('a-title', 'Guide');
    program.folder = other;
    await page.save();
    await page.shows('add-dialog', T.program.notSaved.moved);
    await page.stop('a new bookmark after a change of the folder');
    await press(page, 'Escape', 27);
    for (const code of ['busy', 'too-large']) {
      program.refuse('PUT', '/api/bookmarks', 503, code);
      await page.run('App.save((text) => Format.add(text, [{ url: "https://n.example/" }])).then(() => 0)');
      await page.stop(`the notice for ${code}`);
    }

    // The folder that cannot be opened
    const folder = program.folders[other];
    folder.isLocked = true;
    await page.look();
    await bar('unreadable');
    folder.isLocked = false;
    folder.link = 'bookmarks.jsonl';
    await screen('link');
    Object.assign(folder, { link: null, canWrite: false });
    await again();
    await bar('read-only');
    program.config = CONFIG;
    await screen('config');
    Object.assign(program, { config: null, folder: '/new' });
    await page.click(T.retry);
    await screen('noFile');
    program.folder = other;
    folder.isLocked = true;
    await page.click(T.retry);
    await screen('unreadable');
    await program.stop();
    await page.click(T.retry);
    await screen('down');
    folder.isLocked = false;
    await program.start({ place: '/home/me/Bookmarks' });
    await page.see('list');
    await page.click(T.chooseOther);
    await page.stop('the dialog for the folder in a container');
    return page;
  });
  await part('a folder with bookmarks', async (t) => {
    const page = await open(t, TWO + fileOf(bookmark('loose', { folder: [] }), { id: 'f', folder: ['Home', 'Tea'] }, bookmark('g', { deleted: true })));
    await page.stop('the list');
    const twin = JSON.stringify(bookmark('a'));
    for (const result of ['{ status: "failed" }', '{ status: "invalid" }', '{ status: "gone" }', '{ status: "not-empty" }', '{ status: "folder-exists", folder: ["Work"] }', '{ status: "conflict" }',
      '{ status: "conflict", field: "title", value: "Guide" }', `{ status: "exists", record: ${twin} }`, `{ status: "exists", record: { ...${twin}, folder: [] } }`]) {
      await page.run(`App.save(() => (${result})).then(() => 0)`);
      await page.stop(`the notice for ${result}`);
    }
    await page.run('window.kept = folder.files["bookmarks.jsonl"]; delete folder.files["bookmarks.jsonl"]');
    await page.look();
    await until(async () => (await page.bars()).includes('unreadable'), 'the notice');
    await page.stop('a file that is missing');
    await page.run('folder.files["bookmarks.jsonl"] = kept');

    // The folders, the search, and the deleted bookmarks
    if (options.narrow) {
      await page.run('cur.click()');
      await page.stop('the open folders');
      await page.run('cur.click()');
    }
    await page.open(null);
    await page.stop('the bookmarks without a folder');
    await page.open(['Home']);
    await page.stop('an empty folder');
    await page.search('nowhere');
    await page.stop('nothing found');
    await page.search('title a');
    await page.stop('one result');
    await page.search('title');
    await page.stop('several results');
    await page.run('clear.click(); bin.click()');
    await page.stop('the deleted bookmarks');
    await page.run('out.querySelector("button").click()');
    await page.says(T.bin.restored('Title g'));
    await page.stop('no deleted bookmark');

    // Undo
    await page.click(T.edit.undo);
    await page.shows('bin', '1');
    await page.undo();
    await page.says(T.edit.nothingToUndo);
    const rename = async (to) => {
      await page.run('rename.click()');
      await page.stop('the folder');
      await page.enter('d-name', to);
      await page.save();
      await page.says(T.folderEdit.changed);
    };
    await page.open(['Work']);
    await rename('Office');
    await page.undo();
    await page.says(T.edit.undone);
    const change = (from, to) => page.run(`folder.put('bookmarks.jsonl', folder.files['bookmarks.jsonl'].text.replace(/(${from})(".*?"folder":\\[")Office/g, '$1$2${to}'))`);
    for (const [from, message] of [['Title a', T.edit.undonePartly(1)], ['Title [ab]', T.edit.undonePartly(2)], ['Title [abg]', T.edit.notUndone]]) {
      await page.open(['Work']);
      await rename('Office');
      await change(from, 'Work');
      await page.undo();
      await page.says(message);
    }
    await page.open(['Work']);
    await rename('Office');
    await page.run('folder.writeError = "NoSpace"');
    await page.undo();
    await page.says(T.edit.undoFailed);
    await page.run('folder.writeError = null');
    await page.undo();
    await page.says(T.edit.undone);

    // A folder
    await page.run('document.getElementById("new-folder").click()');
    await page.save();
    await page.stop('a folder without a name');
    await page.enter('d-name', 'Empty');
    await page.save();
    await page.says(T.folderEdit.added);
    await page.stop('an empty folder that can be deleted');
    await page.run('document.getElementById("remove-folder").click()');
    await page.says(T.folderEdit.removed('Empty'));

    // A new bookmark
    const capture = async (url, title = '') => page.run(`location.hash = new URLSearchParams(${JSON.stringify({ url, title })})`);
    await page.run('add.click()');
    await page.save();
    await page.shows('add-dialog', T.notSaved.invalid);
    await page.run(`${get('a-button')}.click()`);
    await capture('https://other.example/', 'Guide');
    await until(() => page.run(`${get('a-title')}.value === 'Guide'`), 'the first page');
    await page.stop('the dialog for a bookmark');
    await page.enter('a-url', 'https://new.example/');
    await capture('https://second.example/', 'Second');
    await page.shows('a-next', 'Second');
    await page.stop('a page that waits');
    await page.run('folder.writeError = "NoSpace"');
    await page.save();
    await page.shows('add-dialog', T.edit.failed);
    await page.stop('a bookmark that is not saved');
    await page.run('folder.writeError = null');
    await page.save();
    await until(() => page.run(`toast.textContent.includes(${JSON.stringify(T.edit.added('Guide'))})`), 'the message for the new bookmark');
    await until(() => page.run(`${get('a-title')}.value === 'Second' && ${get('add-dialog')}.open`), 'the second page');
    await press(page, 'Escape', 27);
    await page.run('(() => { const data = new DataTransfer(); data.setData("text/plain", "no address"); document.body.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true })); })()');
    await page.says(T.capture.noAddress);

    // The form
    await page.agent(TWO.replace('"title":"Title a"', '"title":"Title a","created":"2026-12-30T12:00:00Z"') + fileOf(bookmark('c', { folder: ['Home'] })));
    await page.edit('a');
    await page.stop('the form');
    for (const works of [true, false]) {
      await page.run(`navigator.clipboard.writeText = async () => { if (!${works}) throw new Error('no'); }; copy.click()`);
      await page.says(works ? T.form.copied : T.form.notCopied);
    }
    for (const [k, text] of Object.entries({ title: 'Mine', url: 'https://mine.example/', tags: 'x', note: 'n' })) {
      await page.enter(`f-${k}`, text);
      await press(page, 'Tab', 9);
      await page.says(T.form.saved(T.fields[k]));
    }
    await page.agent((await fileText(page)).replace('"Mine"', '"Theirs"'));
    await page.shows('form', T.form.refreshed);
    await page.stop('a field that an agent changed');
    await page.enter('f-title', 'Mine');
    await page.agent((await fileText(page)).replace('"Theirs"', '"Other"'));
    await page.shows('form', T.form.take);
    await page.stop('two values');
    await page.click(T.form.take);
    await page.enter('f-url', 'example');
    await press(page, 'Tab', 9);
    await page.shows('form', T.form.notSaved);
    await page.stop('a wrong address');
    await page.enter('f-url', 'https://mine.example/');
    await page.run('folder.writeError = "NoSpace"');
    await page.enter('f-title', 'Lost');
    await press(page, 'Tab', 9);
    await page.shows('form', T.form.failed);
    await page.stop('a field that is not saved');
    await page.run(`${get('close')}.click()`);
    await page.says(T.form.dropped(T.fields.title, 'Lost'));
    await page.run('folder.writeError = null');
    await page.edit('b');
    for (const [path, message] of [[['Home'], T.edit.moved('Title b', 'Home')], [[], T.edit.moved('Title b')]]) {
      await page.pick('f-folder', JSON.stringify(path));
      await page.says(message);
      await page.open([]);
      await page.edit('b');
    }
    await page.agent((await fileText(page)).split('\n').filter((line) => !line.includes('Title b')).join('\n'));
    await page.shows('lost', T.form.back);
    await page.stop('a bookmark that is gone');
    await page.run('back.click()');
    await page.says(T.form.isBack);
    await page.run('remove.click()');
    await page.says(T.edit.removed('Title b'));

    // The import
    const summary = async (text) => { await page.shows('dialog', text); await page.stop(text); };
    await page.agent('');
    await page.click(T.importer.title);
    await page.stop('the steps of the import');
    for (const [content, problem] of [['x', T.importer.problems.other], [exportOf(), T.importer.problems.empty]]) {
      await page.give(content);
      await summary(problem);
    }
    await page.run('window.blobText = Blob.prototype.text; Blob.prototype.text = async () => { throw new Error("no"); }');
    await page.give('x');
    await summary(T.importer.problems.unreadable);
    await page.run('Blob.prototype.text = blobText; folder.writeError = "NoSpace"');
    const local = (n) => ({ url: `chrome://settings/${n}`, title: 'x' });
    await page.give(exportOf(link('i1')));
    await summary(T.importer.problems.failed);
    await page.run('folder.writeError = null');
    await page.give(exportOf(link('i1'), folder('Later'), local(1)));
    await summary(T.importer.skipped(1));
    await page.run('folder.writeError = "NoSpace"');
    await page.click(T.importer.undo);
    await summary(T.importer.problems.undoFailed);
    await page.run('folder.writeError = null');
    await page.run(`folder.put('bookmarks.jsonl', folder.files['bookmarks.jsonl'].text.replace('Title i1', 'New'))`);
    await page.click(T.importer.undo);
    await summary(T.importer.stayed(1));
    await page.click(T.importer.done);
    await page.agent('');
    await page.click(T.importer.title);
    const many = exportOf(link('i1'), link('i2'), link('i3'), folder('Later'), folder('Never'), local(1), local(2));
    await page.give(many);
    await summary(T.importer.added(3));
    await page.click(T.importer.done);
    await page.click(T.importer.open);
    await page.give(many);
    await summary(T.importer.nothingNew);
    await page.click(T.importer.done);
    await page.run(`folder.put('bookmarks.jsonl', folder.files['bookmarks.jsonl'].text.replace(/Title i[12]/g, 'New'))`);
    await page.undo();
    await page.says(T.edit.undonePartly(2));
    await page.agent('');
    await page.click(T.importer.title);
    await page.give(many);
    await summary(T.importer.added(3));
    await page.run(`folder.put('bookmarks.jsonl', folder.files['bookmarks.jsonl'].text.replace(/Title i[12]/g, 'New'))`);
    await page.click(T.importer.undo);
    await summary(T.importer.stayed(2));
    return page;
  });
  return texts;
}

test('No Turkish text stays in the English app', async (t) => {
  const toured = await tour(t, English, { languages: GERMAN }, async () => {});
  const file = await openFolder(t, '', { url: FILE, languages: GERMAN, setup: COLLECT });
  await until(() => file.run('seen.size > 30'), 'the app that was opened as a file');
  const refused = await openApp(t, { languages: GERMAN, setup: `${COLLECT} Storage.prototype.setItem = () => { throw new Error('no'); };` });
  await chooseLanguage(refused, 'tr');
  await until(() => refused.run('!toast.hidden'), 'the message');

  const texts = [...toured, ...await seen(file), ...await seen(refused)];
  // The name of the folder in memory, and the date of a bookmark, are no texts of the app.
  assert.deepEqual(foreign(texts.map((text) => text.replaceAll('Yer imlerim', '')), onlyTurkish), []);
  assert.ok(texts.some((text) => text.includes(English.form.created('December 30, 2026').trim())), 'the date');

  // The tour is complete when each text of the app was on the page.
  const missing = partsOf(English).filter(([, part]) => !texts.some((text) => text.includes(part)));
  assert.deepEqual(missing, []);
  t.diagnostic(`${partsOf(English).length} parts of texts, ${onlyTurkish.size} Turkish words`);
});

for (const [name, T, languages] of [['English', English, GERMAN], ['Turkish', Turkish, TURKISH]]) {
  test(`Nothing scrolls sideways or is cut at 360 pixels (${name})`, async (t) => {
    let stops = 0;
    await tour(t, T, { languages, narrow: true }, async (page, stop) => {
      stops++;
      assert.deepEqual(await page.run(TOO_WIDE), [], stop);
    });
    t.diagnostic(`${stops} stops`);
  });
}
