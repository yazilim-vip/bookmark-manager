// The app in headless Chrome. The scenarios of edit-bookmarks are in edit-page.test.mjs.
// Each test has the name of its scenario in the spec of bookmark-store, chrome-import, or browse-and-search.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { bar, exportOf, folder, FULL, link, SPECIAL } from './export.mjs';
import { APP, bookmark, contrast, fileOf, fileText, focused, focusedText, heading, http, MANY, openApp, openFolder, press, PRIVATE, profile, send, short, TWO, until, withFile } from './page.mjs';

// The user chooses the bookmark folder

for (const [place, url] of [['http', () => http], ['file', () => new URL('index.html', APP).href]]) {
  test(`An empty folder (${place})`, async (t) => {
    const page = await openApp(t, { url: url() });
    assert.equal(await page.screen(), 'start');
    await page.click('Klasör seç');
    await page.see('list');
    assert.match(await page.text(), /Henüz yer imi yok/);
    assert.deepEqual(await page.run('Object.keys(folder.files).sort()'), ['AGENTS.md', 'bookmarks.jsonl']);
    assert.equal(await page.run('folder.files["bookmarks.jsonl"].text'), '');
    assert.ok(await page.run('folder.files["AGENTS.md"].text === AGENT_RULES'));
    assert.deepEqual(await page.bars(), ['agent']);
    assert.equal(await page.run('pickerOptions.mode'), 'readwrite');
  });

  test(`An agent adds a bookmark, and no request leaves the page (${place})`, async (t) => {
    const page = await openFolder(t, TWO, { url: url() });
    await page.put(TWO + fileOf(bookmark('c')));
    await until(async () => (await page.titles()).includes('Title c'), 'the bookmark of the agent');
    assert.equal(await page.run('getComputedStyle(list).display'), 'grid', 'the style sheet is loaded');
    assert.ok(page.requests.some((r) => r.endsWith('/app.js')), 'the test sees the requests');
  });
}

test('The policy of the page blocks a connection, also to its own server', async (t) => {
  const page = await openApp(t);
  assert.equal(await page.run('fetch("index.html").then(() => "sent", () => "blocked")'), 'blocked');
  assert.match(await page.run('violations.splice(0).join()'), /^connect-src/);
  assert.ok(!page.requests.slice(1).some((r) => r.endsWith('index.html')));
});

test('A folder with bookmarks', async (t) => {
  const page = await openFolder(t, TWO, { setup: 'folder.put("other.txt", "mine");' });
  assert.deepEqual(await page.titles(), ['Title a', 'Title b']);
  assert.deepEqual(await page.run('[folder.files["bookmarks.jsonl"].text, folder.files["other.txt"].text, folder.writes]'),
    [TWO, 'mine', ['AGENTS.md', 'AGENTS.md']], 'the app wrote only its rules');
});

test('The user closes the choice', async (t) => {
  const page = await openApp(t, { setup: 'showDirectoryPicker = async () => { throw new DOMException("closed", "AbortError"); };' });
  await page.click('Klasör seç');
  await sleep(200);
  assert.equal(await page.screen(), 'start');

  const open = await openFolder(t, TWO);
  await open.run('showDirectoryPicker = async () => { throw new DOMException("closed", "AbortError"); }');
  await open.click('Başka klasör seç');
  await open.click('Başka klasör seç'); // in the dialog
  await sleep(200);
  assert.deepEqual([await open.titles(), await open.bars()], [['Title a', 'Title b'], []]);
});

// The app remembers the folder. IndexedDB takes only a real handle, so the folder is in the private storage
// of the browser. The permission of such a folder never ends, so the tests replace the two methods.

const NEEDS_PERMISSION = `
let permission = 'prompt'; window.asked = [];
FileSystemHandle.prototype.queryPermission = async () => permission;
FileSystemHandle.prototype.requestPermission = async ({ mode }) => { asked.push(mode); return permission = 'granted'; };`;

async function rememberFolder(t) {
  const page = await openApp(t, { setup: PRIVATE });
  await page.run(`privateFile(${JSON.stringify(TWO)})`);
  await page.click('Klasör seç');
  await page.see('list');
  return page;
}

test('Permission is still valid', async (t) => {
  const page = await rememberFolder(t);
  await page.load(PRIVATE);
  assert.equal(await page.screen(), 'list');
  assert.deepEqual(await page.titles(), ['Title a', 'Title b']);
  const stored = await page.run(`(async () => {
    const names = (await indexedDB.databases()).map((d) => d.name);
    const db = await new Promise((ok) => { const r = indexedDB.open(names[0]); r.onsuccess = () => ok(r.result); });
    const store = db.transaction('folder').objectStore('folder');
    const values = await new Promise((ok) => { const r = store.getAll(); r.onsuccess = () => ok(r.result); });
    return [names, [...db.objectStoreNames], values.map((v) => v.constructor.name), localStorage.length, sessionStorage.length];
  })()`);
  assert.deepEqual(stored, [['bookmark-manager'], ['folder'], ['FileSystemDirectoryHandle'], 0, 0], 'no bookmark is in the browser');
});

test('Permission is needed again', async (t) => {
  const page = await rememberFolder(t);
  await page.load(PRIVATE + NEEDS_PERMISSION);
  assert.equal(await page.screen(), 'again');
  assert.match(await page.text(), /“Yer imlerim”/);
  assert.deepEqual(await page.buttons(), ['İzin ver', 'Başka klasör seç']);
  assert.deepEqual(await page.run('asked'), []);
  await page.click('İzin ver');
  await page.see('list');
  assert.deepEqual([await page.titles(), await page.run('asked')], [['Title a', 'Title b'], ['readwrite']]);
});

test('The folder is gone', async (t) => {
  const page = await rememberFolder(t);
  await page.run('navigator.storage.getDirectory().then((root) => root.removeEntry("Yer imlerim", { recursive: true }))');
  await page.see('gone');
  await page.load(PRIVATE);
  assert.equal(await page.screen(), 'gone');
  assert.match(await page.text(), /“Yer imlerim” klasörü taşınmış veya silinmiş/);
  assert.equal((await page.buttons())[0], 'Klasör seç');
  assert.deepEqual(await page.run('navigator.storage.getDirectory().then((root) => Array.fromAsync(root.keys()))'), []);
});

const APP_FILES = 'for (const name of ["index.html", "format.js", "folder.js"]) folder.put(name, "app");';

test('The folder of the app', async (t) => {
  const page = await openApp(t, { setup: APP_FILES });
  await page.click('Klasör seç');
  await page.see('app');
  assert.match(await page.text(), /Bu, uygulamanın kendi klasörü/);
  assert.deepEqual([await page.buttons(), await page.run('folder.writes')], [['Başka klasör seç'], []], 'nothing is created');
  await page.load(APP_FILES);
  assert.equal(await page.screen(), 'start', 'the app does not remember it');
  await page.run('for (const name in folder.files) delete folder.files[name]');
  await page.click('Klasör seç');
  await page.see('list');
  assert.deepEqual(await page.bars(), ['agent']);
});

test('Bookmarks in the folder of the app', async (t) => {
  const page = await openFolder(t, TWO, { setup: APP_FILES });
  assert.deepEqual([await page.titles(), await page.bars()], [['Title a', 'Title b'], ['app-folder']]);
  assert.match(await page.text(), /Güncelleme onları silebilir/);
  assert.equal(await page.run('folder.files["bookmarks.jsonl"].text'), TWO);
});

// Access problems are explained

test('Access refused', async (t) => {
  const page = await openApp(t, { setup: `${withFile(TWO)} folder.permission = { read: 'prompt', readwrite: 'prompt' }; folder.answer = { read: 'denied', readwrite: 'denied' };` });
  await page.click('Klasör seç');
  await page.see('refused');
  assert.match(await page.text(), /Klasör açılamadı/);
  assert.deepEqual(await page.buttons(), ['Yeniden dene', 'Başka klasör seç']);
  await page.run('folder.permission = { read: "prompt", readwrite: "prompt" }; folder.answer = { read: "granted", readwrite: "granted" }');
  await page.click('Yeniden dene');
  await page.see('list');
  assert.deepEqual(await page.titles(), ['Title a', 'Title b']);
});

test('Access refused by a policy', async (t) => {
  const page = await openApp(t, { setup: 'showDirectoryPicker = async () => { throw new DOMException("policy", "NotAllowedError"); };' });
  await page.click('Klasör seç');
  await page.see('refused');
  await page.run('showDirectoryPicker = async () => folder');
  await page.click('Yeniden dene');
  await page.see('list');
});

test('Unsupported browser', async (t) => {
  const page = await openApp(t, { setup: 'delete window.showDirectoryPicker; delete Window.prototype.showDirectoryPicker;' });
  assert.equal(await page.screen(), 'unsupported');
  assert.match(await page.text(), /Chrome veya Edge/);
  assert.deepEqual(await page.buttons(), []);
});

test('Read access only', async (t) => {
  const page = await openFolder(t, TWO, { setup: 'folder.permission = { read: "prompt", readwrite: "denied" }; folder.answer = { read: "granted" };' });
  assert.deepEqual([await page.titles(), await page.bars()], [['Title a', 'Title b'], ['read-only']]);
  assert.match(await page.text(), /Yalnızca okuyabiliyorsun/);
  await page.put(TWO + fileOf(bookmark('c')));
  await until(async () => (await page.titles()).length === 3, 'the bookmark of the agent');
  assert.equal(await page.run('App.save((text) => Format.add(text, [{ url: "https://n.example/" }])).then((r) => r.status)'), 'failed');
  assert.deepEqual([await page.run('folder.writes'), await page.bars()], [[], ['not-saved', 'read-only']]);
});

// What the list shows

test('The records of the file on the page', async (t) => {
  const line = '{"url":"javascript:alert(1)","title":"Bad"}';
  const page = await openFolder(t, fileOf(
    bookmark('a', { folder: ['Work', 'CI/CD'], tags: ['x'], note: 'n', created: '2026-01-01T00:00:00Z' }),
    { url: 'https://www.only.example/' }, { id: 'f1', folder: ['Travel', 'Plans'] }, bookmark('gone', { deleted: true }), line));
  assert.deepEqual(await page.headings(), ['Work / CI/CD', 'Klasörsüz']);
  assert.deepEqual(await page.titles(), ['Title a', 'only.example']);
  assert.deepEqual(await page.run('[...document.querySelectorAll("#out a")].map((a) => [a.getAttribute("href"), a.target, a.rel])'),
    [['https://a.example/', '_blank', 'noopener noreferrer'], ['https://www.only.example/', '_blank', 'noopener noreferrer']]);
  assert.equal(await page.run('document.querySelector(".bar code").textContent'), `5: ${line}`);
  await page.open(['Travel']);
  await page.open(['Travel', 'Plans']);
  assert.equal(await page.run('title.textContent'), 'Travel / Plans 0');
  assert.match(await page.run('out.innerText'), /Bu klasör boş/);
});

test('Half a line', async (t) => {
  const half = '{"url":"https://half.example/","title":"Half a li';
  const good = 'abcdefg'.split('').map((id) => bookmark(id));
  const page = await openFolder(t, fileOf(...good.slice(0, 6), half, good[6]));
  assert.equal((await page.titles()).length, 7);
  assert.match(await page.text(), /1 satır okunamadı/);
  assert.equal(await page.run('document.querySelector(".bar code").textContent'), `7: ${half}`);
  await page.put(fileOf(...good));
  await until(async () => !(await page.bars()).length, 'the repaired line');
});

test('Markup in a title', async (t) => {
  const markup = '<img src=x onerror=alert(1)>';
  const page = await openFolder(t, fileOf(bookmark('a', { title: markup, folder: [markup] }), `{"url":"${markup.replaceAll('"', '')}`));
  assert.deepEqual(await page.titles(), [markup]);
  assert.equal(await page.run('document.querySelectorAll("img").length'), 0);
});

test('A narrow screen does not scroll sideways', async (t) => {
  const long = 'x'.repeat(300);
  const page = await openFolder(t, fileOf(bookmark('a', { title: long, url: `https://a.example/${long}`, folder: [long, long] }), long));
  await page.call('Emulation.setDeviceMetricsOverride', { width: 360, height: 700, deviceScaleFactor: 1, mobile: false });
  await page.run('document.querySelector("details").open = true');
  assert.deepEqual(await page.run('[document.documentElement, list, out, bars].map((e) => e.scrollWidth - e.clientWidth)'), [0, 0, 0, 0]);
});

// A change by an agent appears without a reload

test('An agent deletes and restores', async (t) => {
  const page = await openFolder(t, TWO);
  await page.run('document.querySelector("a.link").focus()');
  await page.put(fileOf(bookmark('a'), bookmark('b', { deleted: true })));
  await until(async () => (await page.titles()).length === 1, 'the deletion');
  assert.equal(await page.run('document.activeElement.href'), 'https://a.example/', 'the focus stays on the bookmark');
  await page.put(TWO);
  await until(async () => (await page.titles()).length === 2, 'the return');
});

test('The user returns to the page', async (t) => {
  const page = await openFolder(t, TWO);
  await page.run('Object.defineProperty(document, "visibilityState", { configurable: true, get: () => window.hiddenNow ? "hidden" : "visible" }); window.hiddenNow = true');
  await page.put(TWO + fileOf(bookmark('c')));
  await sleep(2500);
  assert.equal((await page.titles()).length, 2, 'a hidden page reads nothing');
  await page.run('window.hiddenNow = false; document.dispatchEvent(new Event("visibilitychange"))');
  await until(async () => (await page.titles()).length === 3, 'the change at once', 1000);
});

test('A file that is missing for a moment does not empty the list', async (t) => {
  const page = await openFolder(t, TWO);
  await page.run('delete folder.files["bookmarks.jsonl"]');
  await until(async () => (await page.bars()).includes('unreadable'), 'the notice');
  assert.equal((await page.titles()).length, 2);
  await page.put(TWO);
  await until(async () => !(await page.bars()).length, 'the end of the notice');
});

// The answer of the app to a save

const saveTitle = (title) => `App.save((text) => Format.change(text, shown, { title: '${title}' })).then((r) => r.status)`;
const SHOWN = `window.shown = Format.parse(${JSON.stringify(TWO)}).records[0];`;

test('The save fails', async (t) => {
  const page = await openFolder(t, TWO, { setup: 'addEventListener("load", () => {' + SHOWN + '});' });
  await page.run('folder.writeError = "QuotaExceededError"');
  assert.equal(await page.run(saveTitle('New')), 'failed');
  assert.match(await page.text(), /Değişiklik kaydedilmedi/);
  assert.equal(await page.run('folder.files["bookmarks.jsonl"].text'), TWO);
  await page.run('folder.writeError = null');
  assert.equal(await page.run(saveTitle('New')), 'saved');
  assert.deepEqual([await page.titles(), await page.bars()], [['New', 'Title b'], []]);
});

test('The same field', async (t) => {
  const page = await openFolder(t, TWO, { setup: 'addEventListener("load", () => {' + SHOWN + '});' });
  await page.put(TWO.replace('Title a', 'By the agent'));
  assert.equal(await page.run(saveTitle('By the app')), 'conflict');
  assert.match(await page.text(), /Değişiklik kaydedilmedi.*“By the agent”/);
  assert.deepEqual(await page.titles(), ['By the agent', 'Title b']);
});

test('The folder has an AGENTS.md of its own', async (t) => {
  const page = await openFolder(t, TWO, { setup: 'folder.put("AGENTS.md", "# My project");' });
  assert.deepEqual([await page.run('folder.files["AGENTS.md"].text'), await page.bars()], ['# My project', ['foreign-rules']]);
  assert.match(await page.text(), /Agent bu klasörde yer imi kurallarını bulamaz/);

  const known = await openFolder(t, TWO, { setup: 'folder.put("AGENTS.md", "See bookmarks.jsonl");' });
  assert.deepEqual([await known.run('folder.files["AGENTS.md"].text'), await known.bars()], ['See bookmarks.jsonl', []]);
});

// The import of the export file of Chrome

const OPENERS = { empty: "Chrome'dan içe aktar", list: 'İçe aktar' };
const dialog = (page) => page.run('dialog.open ? dialog.innerText : null');
const sees = (page, text) => until(async () => (await dialog(page))?.match(text), `the dialog with ${text}`);

let chosen = 0;
// Gives the file to the open dialog, as the choice of the user does. Returns its path.
async function give(page, content, name = 'bookmarks.html') {
  const path = join(profile, `${++chosen}-${name}`);
  writeFileSync(path, content);
  const { result } = await page.call('Runtime.evaluate', { expression: 'document.getElementById("file")' });
  await page.call('DOM.setFileInputFiles', { files: [path], objectId: result.objectId });
  return path;
}
async function importInto(page, content, opener = OPENERS.empty) {
  await page.click(opener);
  return give(page, content);
}

for (const [place, url] of [['http', () => http], ['file', () => new URL('index.html', APP).href]]) {
  test(`The first import, and the export file stays as it is (${place})`, async (t) => {
    const page = await openFolder(t, '', { url: url() });
    const path = await importInto(page, FULL);
    await sees(page, /İçe aktarma bitti/);
    assert.match(await dialog(page), /34\s+yer imi eklendi\s+0\s+zaten vardı, yeniden eklenmedi\s+1\s+boş klasör korundu\s+1\s+yer imi alınmadı/);
    const titles = await page.titles();
    assert.deepEqual([titles.length, titles.includes(SPECIAL), titles.includes('untitled.example')], [34, true, true]);
    assert.deepEqual(await page.headings(), [SPECIAL, 'Work', 'Work / CI/CD', 'Klasörsüz']);
    assert.deepEqual(await page.tree(), ['Tümü 34', 'Later 0', `${SPECIAL} 1`, 'Work 22', '- CI/CD 1', 'Klasörsüz 11']);
    assert.equal(await page.run('folder.writes.filter((name) => name === "bookmarks.jsonl").length'), 1, 'one import is one save');
    assert.equal(readFileSync(path, 'utf8'), FULL);
    await page.click('Tamam');
    await until(async () => (await focusedText(page)) === OPENERS.list, 'the focus beside the list, because the first button is gone');
    await page.open(['Later']);
    assert.match(await page.run('out.innerText'), /Bu klasör boş/);
  });
}

test('The same file again', async (t) => {
  const page = await openFolder(t, '');
  await importInto(page, FULL);
  await sees(page, /İçe aktarma bitti/);
  const before = await fileText(page);
  await page.click('Tamam');
  await importInto(page, FULL, OPENERS.list);
  await sees(page, /Yeni yer imi yok/);
  assert.match(await dialog(page), /0\s+yer imi eklendi\s+34\s+zaten vardı/);
  assert.deepEqual([await fileText(page), await page.bars()], [before, []]);
  assert.deepEqual(await page.run('[...document.querySelectorAll("#dialog-actions button")].map((b) => b.textContent)'), ['Tamam']);
});

test('An address of Chrome itself', async (t) => {
  const page = await openFolder(t, '');
  await importInto(page, exportOf(link('a'), { url: 'chrome://settings/', title: 'Settings' }));
  await sees(page, /1\s+yer imi alınmadı/);
  assert.match(await dialog(page), /chrome:\/\/settings\//);
  assert.equal(await page.run('dialog.querySelectorAll("a").length'), 0);
});

test('Undo directly after the import', async (t) => {
  const page = await openFolder(t, '');
  await importInto(page, FULL);
  await sees(page, /İçe aktarma bitti/);
  await page.click('Geri al');
  await sees(page, /İçe aktarma geri alındı\s+35\s+kayıt çıkarıldı/);
  assert.deepEqual([await fileText(page), await page.titles()], ['', []]);
  await page.click('Tamam');
  await until(async () => (await focusedText(page)) === OPENERS.empty, 'the focus on the new button in the empty list');
});

test('An agent worked in between', async (t) => {
  const page = await openFolder(t, '');
  await importInto(page, exportOf(link('a'), link('b'), link('c')));
  await sees(page, /İçe aktarma bitti/);
  await page.put((await fileText(page)).replace('Title b', 'By the agent') + fileOf(bookmark('new')));
  await page.click('Geri al');
  await sees(page, /2\s+kayıt çıkarıldı\s+1\s+kayıt sonradan değiştiği için kaldı/);
  assert.deepEqual(await page.titles(), ['Title new', 'By the agent']);
});

test('An undo that cannot be saved can be tried again', async (t) => {
  const page = await openFolder(t, '');
  await importInto(page, exportOf(link('a')));
  await sees(page, /İçe aktarma bitti/);
  await page.run('folder.writeError = "QuotaExceededError"');
  await page.click('Geri al');
  await sees(page, /Geri alınamadı/);
  assert.deepEqual(await page.titles(), ['Title a']);
  await page.run('folder.writeError = null');
  await page.click('Geri al');
  await sees(page, /İçe aktarma geri alındı/);
  assert.equal(await fileText(page), '');
});

test('Another file, and an export without bookmarks', async (t) => {
  const page = await openFolder(t, TWO);
  await page.click(OPENERS.list);
  await give(page, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0xff, 0x00]), 'picture.png');
  await sees(page, /Bu dosya bir Chrome yer imi dosyası değil\. Hiçbir şey eklenmedi/);
  await give(page, exportOf(bar()));
  await sees(page, /Bu dosyada hiç yer imi yok\. Hiçbir şey eklenmedi/);
  await give(page, '<!DOCTYPE html><title>Page</title><a href="https://x.example/">x</a>');
  await sees(page, /Bu dosya bir Chrome yer imi dosyası değil/);
  assert.equal(await page.run('dialog.querySelectorAll("[role=alert]").length'), 1);
  assert.deepEqual([await fileText(page), await focusedText(page)], [TWO, 'Dosya seç']);
});

test('No write access', async (t) => {
  const readOnly = 'folder.permission = { read: "granted", readwrite: "denied" };';
  const visible = '[...document.querySelectorAll("button:not(#tree button)")].filter((b) => b.checkVisibility()).map((b) => b.textContent)';
  for (const text of ['', TWO]) {
    const page = await openFolder(t, text, { setup: readOnly });
    assert.deepEqual(await page.run(visible), ['Başka klasör seç', 'Yeniden dene']);
    assert.ok(await page.run('[...tree.querySelectorAll("button")].every((b) => b.dataset.path)'), 'the other buttons only open a folder');
  }
});

test('The dialog closes when the folder is gone', async (t) => {
  const page = await openFolder(t, TWO);
  await page.click(OPENERS.list);
  await page.run('folder.gone = true');
  await page.see('gone');
  assert.equal(await dialog(page), null);
  assert.equal(await focusedText(page), 'Klasör seç');
});

test('The save of an import fails', async (t) => {
  const page = await openFolder(t, TWO);
  await page.run('folder.writeError = "QuotaExceededError"');
  await importInto(page, FULL, OPENERS.list);
  await sees(page, /Yer imleri kaydedilemedi\. Hiçbir şey eklenmedi/);
  assert.deepEqual([await fileText(page), await page.titles()], [TWO, ['Title a', 'Title b']]);
});

test('First use', async (t) => {
  const page = await openApp(t);
  assert.match(await page.text(), /Chrome'daki yer imlerini sonraki adımda getirebilirsin/);
  await page.click('Klasör seç');
  await page.see('list');
  await page.click(OPENERS.empty);
  assert.match(await dialog(page), /chrome:\/\/bookmarks adresini aç[^]*Yer işaretlerini dışa aktar[^]*Kaydettiğin dosyayı burada seç/);
  assert.equal(await page.run('file.accept'), '.html,.htm');
  await page.run('file.click = () => { window.choices = (window.choices ?? 0) + 1; }');
  await page.click('Dosya seç');
  assert.equal(await page.run('choices'), 1, 'the button opens the choice of a file');
});

test('By keyboard', async (t) => {
  const page = await openFolder(t, '');
  await page.run('document.getElementById("import-empty").focus()');
  await press(page, 'Enter', 13);
  await sees(page, /Önce Chrome'da/);
  assert.equal(await focusedText(page), 'Dosya seç');

  // An agent changes the file, so the list and its button are new. The dialog stays as it is.
  await page.run('window.oldButton = document.getElementById("import-empty")');
  await page.put(fileOf({ id: 'f1', folder: ['Travel'] }));
  await until(() => page.run('!oldButton.isConnected'), 'a new list');
  assert.deepEqual([await page.run('dialog.open'), await focusedText(page)], [true, 'Dosya seç']);
  await press(page, 'Escape', 27);
  await until(() => page.run('!dialog.open && document.activeElement.id === "import-empty"'), 'the focus on the button in the list');

  // The button keeps the focus when the list becomes a new one.
  await page.put('');
  await until(() => page.run('!tree.textContent.includes("Travel")'), 'a new list');
  assert.equal(await page.run('document.activeElement.id'), 'import-empty');

  await page.run('document.getElementById("import").focus()');
  await press(page, 'Enter', 13);
  await sees(page, /Önce Chrome'da/);
  await press(page, 'Escape', 27);
  await until(() => page.run('!dialog.open && document.activeElement.id === "import"'), 'the focus on the button beside the list');
});


test('The dialog has enough contrast in both themes and does not scroll sideways', async (t) => {
  const page = await openFolder(t, '');
  await page.call('Emulation.setDeviceMetricsOverride', { width: 360, height: 700, deviceScaleFactor: 1, mobile: false });
  const wide = 'dialog.scrollWidth - dialog.clientWidth + document.documentElement.scrollWidth - document.documentElement.clientWidth';
  const panels = [];
  const measure = async (what) => {
    for (const value of ['light', 'dark']) {
      await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
      const { text, control, panel } = await page.run(contrast('dialog'));
      t.diagnostic(`${what}, ${value}: text ${text.toFixed(2)}, control ${control.toFixed(2)}`);
      assert.ok(text >= 4.5 && control >= 3, `${what}, ${value}: ${text} ${control}`);
      panels.push(panel);
    }
    assert.equal(await page.run(wide), 0, what);
    const box = await page.run('(({ left, right, top, bottom }) => [left, right, top, bottom])(dialog.getBoundingClientRect())');
    assert.ok(box[0] >= 0 && box[1] <= 360 && box[2] >= 0 && box[3] <= 700, `${what}: ${box}`);
  };
  await page.click(OPENERS.empty);
  await give(page, 'x');
  await sees(page, /dosyası değil/);
  await measure('the steps with a message');
  const long = Array.from({ length: 40 }, (_, i) => ({ url: `javascript:${'x'.repeat(300)}${i}` }));
  await give(page, exportOf(folder('Later'), link('a'), ...long));
  await sees(page, /40\s+yer imi alınmadı/);
  await measure('the summary');
  assert.equal(new Set(panels).size, 2, 'both themes were measured');
  await page.click('Tamam');
  assert.deepEqual(await page.run('[document.documentElement, list, out].map((e) => e.scrollWidth - e.clientWidth)'), [0, 0, 0]);
  assert.ok(await page.run('title.scrollWidth <= title.clientWidth'), 'the name of the folder has room beside the buttons');
});

// Browse by folder

const MIXED = fileOf(
  bookmark('w1'), bookmark('w2'), ...['c1', 'c2', 'c3'].map((id) => bookmark(id, { folder: ['Work', 'CI/CD'] })),
  bookmark('wt', { folder: ['Work', 'Tools'] }), bookmark('ht', { folder: ['Home', 'Tools'] }),
  { id: 'f1', folder: ['Travel'] }, bookmark('loose', { folder: [] }));
const TREE = ['Tümü 8', 'Home 1', '- Tools 1', 'Travel 0', 'Work 6', '- CI/CD 3', '- Tools 1', 'Klasörsüz 1'];

for (const [place, url] of [['http', () => http], ['file', () => new URL('index.html', APP).href]]) {
  test(`A folder with folders in it (${place})`, async (t) => {
    const page = await openFolder(t, MIXED, { url: url() });
    assert.deepEqual([await page.tree(), await heading(page), (await page.titles()).length], [TREE, 'Tümü 8', 8]);
    await page.open(['Work']);
    assert.deepEqual([await short(page), await page.headings(), await heading(page)],
      [['w1', 'w2', 'c1', 'c2', 'c3', 'wt'], ['Work', 'Work / CI/CD', 'Work / Tools'], 'Work 6']);
    assert.deepEqual(await page.run('[...tree.querySelectorAll("[aria-pressed=true]")].map((b) => b.title)'), ['Work']);
    const colours = await page.run('[...document.querySelectorAll(".node, #out section")].map((n) => n.style.getPropertyValue("--c"))');
    assert.deepEqual(colours, ['', '#c3a6ff', '#c3a6ff', '#ffc53d', '#7cc4ff', '#7cc4ff', '#7cc4ff', '', '#7cc4ff', '#7cc4ff', '#7cc4ff']);
  });
}

test('Close and open a part of the tree', async (t) => {
  const page = await openFolder(t, MIXED);
  await page.open(['Work', 'CI/CD']);
  const list = await short(page);
  await page.run('window.toggle = () => [...document.querySelectorAll(".tog")].find((b) => b.getAttribute("aria-label") === "Work alt klasörleri"); toggle().focus()');
  await page.toggle(['Work']);
  assert.deepEqual([await page.tree(), await short(page)], [TREE.toSpliced(5, 2), list]);
  assert.deepEqual(await page.run('[toggle().ariaExpanded, toggle() === document.activeElement]'), ['false', true]);
  await page.agent(MIXED + fileOf(bookmark('new', { folder: ['Home'] })));
  assert.equal(await page.run('toggle().ariaExpanded'), 'false', 'a change of the file opens nothing');
  await page.toggle(['Work']);
  assert.equal((await page.tree()).length, TREE.length);
});

test('An empty folder says that it is empty', async (t) => {
  const page = await openFolder(t, MIXED);
  await page.open(['Travel']);
  assert.deepEqual([await heading(page), await page.titles()], ['Travel 0', []]);
  assert.match(await page.run('out.innerText'), /Bu klasör boş\s+Ekle düğmesiyle ilk yer imini ekleyebilirsin\./);
});

test('Bookmarks without a folder', async (t) => {
  const page = await openFolder(t, MIXED + fileOf(bookmark('named', { folder: ['Klasörsüz'] })));
  assert.deepEqual((await page.tree()).filter((f) => f.startsWith('Klasörsüz')), ['Klasörsüz 1', 'Klasörsüz 1']);
  await page.open(null);
  assert.deepEqual([await short(page), await heading(page)], [['loose'], 'Klasörsüz 1']);
  assert.equal(await page.run('tree.querySelectorAll("[aria-pressed=true]").length'), 1);
  await page.open(['Klasörsüz']);
  assert.deepEqual(await short(page), ['named']);
  await page.open(null);
  await page.agent(TWO);
  assert.deepEqual([await heading(page), await page.tree()], ['Tümü 2', ['Tümü 2', 'Work 2']], 'without such a bookmark, the entry is gone');
});

test('Two folders with the same name', async (t) => {
  const page = await openFolder(t, MIXED);
  await page.open(['Home', 'Tools']);
  assert.deepEqual([await short(page), await heading(page)], [['ht'], 'Home / Tools 1']);
  await page.open(['Work', 'Tools']);
  assert.deepEqual([await short(page), await heading(page)], [['wt'], 'Work / Tools 1']);
  await page.open([]);
  assert.deepEqual((await page.headings()).filter((h) => h.endsWith('Tools')), ['Home / Tools', 'Work / Tools']);
});

// Open a bookmark

test('Open a site', async (t) => {
  const page = await openFolder(t, fileOf(bookmark('a', { url: `${http}site` }), bookmark('h', { folder: ['Home'] })));
  await page.open(['Work']);
  await page.clickAt('a.link b');
  const tab = await until(async () => (await page.tabs()).find((i) => i.url === `${http}site`), 'the new tab');
  const { sessionId } = await send('Target.attachToTarget', { targetId: tab.targetId, flatten: true });
  const { result } = await send('Runtime.evaluate', { expression: 'String(opener) + document.referrer' }, sessionId);
  assert.equal(result.value, 'null');
  assert.deepEqual([await heading(page), await page.screen()], ['Work 1', 'list']);

  await page.search('site');
  await page.clickAt('a.link .mark');
  await until(async () => (await page.tabs()).length === 3, 'the tab from the tile');
  assert.deepEqual([await page.run('q.value'), await heading(page)], ['site', '1 sonuç tüm klasörlerde']);
});

// Search in every folder

test('Search while a folder is open, and the end of the search', async (t) => {
  const page = await openFolder(t, MIXED);
  await page.open(['Home']);
  await page.search('tools');
  assert.deepEqual([await short(page), await heading(page), await page.headings()], [['ht', 'wt'], '2 sonuç tüm klasörlerde', ['Home / Tools', 'Work / Tools']]);
  assert.equal(await page.run('tree.querySelector("[aria-pressed=true]").title'), 'Tümü');
  await page.clickAt('#clear');
  assert.deepEqual([await page.run('q.value'), await heading(page), await short(page), await focused(page)], ['', 'Home 1', ['ht'], 'q']);
  assert.deepEqual(await page.run('[clear.checkVisibility(), slash.checkVisibility()]'), [false, true]);
});

test('Nothing found', async (t) => {
  const page = await openFolder(t, MIXED);
  await page.search('nowhere');
  assert.equal(await heading(page), '0 sonuç tüm klasörlerde');
  assert.match(await page.run('out.innerText'), /Eşleşen yer imi yok\s+Tüm klasörlere bakıldı/);
});

test('The newest first', async (t) => {
  const page = await openFolder(t, fileOf(bookmark('a'), bookmark('b', { created: '2026-01-01T00:00:00Z' }), bookmark('c', { created: '2026-02-01T00:00:00Z' })));
  assert.deepEqual(await short(page), ['a', 'b', 'c']);
  await page.run('sort.value = "newest"; sort.dispatchEvent(new Event("change"))');
  assert.deepEqual(await short(page), ['c', 'b', 'a']);
  await page.agent(fileOf(bookmark('a'), bookmark('b', { created: '2026-03-01T00:00:00Z' }), bookmark('c', { created: '2026-02-01T00:00:00Z' })));
  assert.deepEqual([await short(page), await page.run('sort.value')], [['b', 'c', 'a'], 'newest']);
});

// A change by an agent keeps the view

test('An agent adds a bookmark during a search', async (t) => {
  const page = await openFolder(t, fileOf(bookmark('a', { tags: ['deploy'] }), bookmark('b')));
  await page.open(['Work']);
  await page.search('deploy');
  await page.run('q.setSelectionRange(2, 4)');
  await page.agent(fileOf(bookmark('a', { tags: ['deploy'] }), bookmark('b'), bookmark('c', { folder: ['Home'], note: 'Deploy' })));
  assert.deepEqual([await short(page), await heading(page)], [['c', 'a'], '2 sonuç tüm klasörlerde']);
  assert.deepEqual(await page.run('[document.activeElement.id, q.value, q.selectionStart, q.selectionEnd]'), ['q', 'deploy', 2, 4]);
});

test('An agent moves the focused bookmark', async (t) => {
  const page = await openFolder(t, fileOf(bookmark('a'), bookmark('b'), bookmark('c')));
  await page.open(['Work']);
  await page.run('out.querySelectorAll("a")[1].focus()');
  await page.agent(fileOf(bookmark('a'), bookmark('b', { folder: ['Home'] }), bookmark('c')));
  assert.deepEqual([await short(page), await focused(page)], [['a', 'c'], 'https://c.example/']);
  await page.agent(fileOf(bookmark('a'), bookmark('c', { title: 'A new title', url: 'https://new.example/' })));
  assert.equal(await focused(page), 'https://new.example/', 'the focus follows the id');
  await page.agent(fileOf({ id: 'f1', folder: ['Work'] }));
  assert.equal(await focused(page), 'q', 'an empty list has no place for the focus');
});

test('The open folder is gone', async (t) => {
  const page = await openFolder(t, MIXED);
  await page.open(['Work', 'CI/CD']);
  await page.run('[...tree.querySelectorAll("button")].find((b) => b.title === "CI/CD").focus()');
  await page.agent(MIXED.replaceAll('CI/CD', 'Builds'));
  assert.equal(await heading(page), 'Work 6');
  assert.equal(await page.run('document.activeElement.title'), 'Work', 'the focus in the tree goes there too');
  await page.agent(MIXED.replaceAll('Work', 'Office'));
  assert.deepEqual([await heading(page), await page.run('document.activeElement.title')], ['Tümü 8', 'Tümü']);
});

test('The list keeps its place', async (t) => {
  const many = Array.from({ length: 200 }, (_, i) => bookmark(`m${String(i).padStart(3, '0')}`));
  const page = await openFolder(t, fileOf(...many));
  const first = `(() => { const top = out.getBoundingClientRect().top;
    const a = [...out.querySelectorAll('a')].find((a) => a.getBoundingClientRect().bottom > top); return [a.href, Math.round(a.getBoundingClientRect().top - top)]; })()`;
  await page.run('out.scrollTop = 3000');
  const place = await page.run(first);
  await page.agent(fileOf(bookmark('new', { title: 'A new one' }), ...many));
  assert.deepEqual(await page.run(first), place, 'a new bookmark above moves nothing on the screen');

  // The same text with a new time, as after a copy of the file.
  await page.run(`window.changes = 0; new MutationObserver(() => changes++).observe(list, { childList: true, subtree: true, attributes: true });
    folder.files['bookmarks.jsonl'].time++; document.dispatchEvent(new Event('visibilitychange'))`);
  await sleep(300);
  assert.equal(await page.run('changes'), 0, 'an equal file draws nothing');
});

test('An open notice stays open', async (t) => {
  const page = await openFolder(t, TWO + fileOf('half'));
  await page.run('document.querySelector("summary").click(); document.querySelector("summary").focus()');
  await page.agent(TWO + fileOf('half', bookmark('c')));
  await page.agent(TWO + fileOf('half', 'another half', bookmark('c')));
  assert.deepEqual(await page.run('[document.querySelector("details").open, document.activeElement.localName]'), [true, 'summary']);
});

test('After an import, the view shows all bookmarks', async (t) => {
  const page = await openFolder(t, MIXED);
  await page.open(['Home']);
  await page.search('tools');
  await importInto(page, exportOf(folder('Later', link('n'))), OPENERS.list);
  await sees(page, /İçe aktarma bitti/);
  assert.deepEqual([await page.run('q.value'), await heading(page), (await page.titles()).includes('Title n')], ['', 'Tümü 9', true]);
  assert.equal(await focusedText(page), 'Tamam', 'the focus stays in the dialog');
});

// Use the keyboard

const sites = () => fileOf(...['one', 'two', 'three'].map((id) => bookmark(id, { url: `${http}${id}` })));
const slash = (page) => page.call('Input.dispatchKeyEvent', { type: 'keyDown', key: '/', code: 'Slash', windowsVirtualKeyCode: 191, text: '/' });

test('Find and open', async (t) => {
  const page = await openFolder(t, sites());
  await slash(page);
  assert.deepEqual([await focused(page), await page.run('q.value')], ['q', '']);
  await page.type('t');
  assert.deepEqual([await page.titles(), await page.run('out.querySelector(".first kbd").textContent')], [['Title one', 'Title three', 'Title two'], 'Enter']);
  await page.type('wo');
  await press(page, 'Enter', 13);
  await until(async () => (await page.tabs()).some((i) => i.url === `${http}two`), 'the first result');
  await page.run('q.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, isComposing: true }))');
  await page.run('q.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, repeat: true }))');
  await sleep(200);
  assert.equal((await page.tabs()).length, 2, 'no tab for the Enter of an input method, or for a key that stays down');
  await slash(page);
  assert.equal(await page.run('q.value'), 'two/', 'in a field, the key writes its sign');
});

test('Enter without a result', async (t) => {
  const page = await openFolder(t, sites());
  for (const text of ['nowhere', ' ']) {
    await page.search(text);
    await press(page, 'Enter', 13);
  }
  await sleep(200);
  assert.equal((await page.tabs()).length, 1);
});

test('The dialog keeps the key of the search', async (t) => {
  const page = await openFolder(t, TWO);
  await page.search('title');
  await page.click(OPENERS.list);
  await slash(page);
  assert.equal(await focusedText(page), 'Dosya seç');
  await press(page, 'Escape', 27);
  await until(() => page.run('!dialog.open'), 'the end of the dialog');
  assert.equal(await page.run('q.value'), 'title', 'Escape closed only the dialog');
});

test('Move through the list', async (t) => {
  const many = Array.from({ length: 60 }, (_, i) => bookmark(`m${String(i).padStart(2, '0')}`));
  const page = await openFolder(t, fileOf(...many));
  // The row is inside the list and below the name of the folder that stays at the top.
  const visible = `(() => { const a = document.activeElement.getBoundingClientRect(), o = out.getBoundingClientRect(), h = out.querySelector('h3')?.getBoundingClientRect();
    return a.top >= (h?.bottom ?? o.top) && a.bottom <= o.bottom; })()`;
  await page.search('title');
  await press(page, 'ArrowDown', 40);
  await press(page, 'ArrowDown', 40);
  assert.deepEqual([await focused(page), await page.run(visible)], ['https://m01.example/', true]);
  for (let i = 0; i < 40; i++) await press(page, 'ArrowDown', 40);
  assert.deepEqual([await focused(page), await page.run(visible)], ['https://m41.example/', true]);
  for (let i = 0; i < 30; i++) await press(page, 'ArrowUp', 38);
  assert.deepEqual([await focused(page), await page.run(visible)], ['https://m11.example/', true]);
  for (let i = 0; i < 12; i++) await press(page, 'ArrowUp', 38);
  assert.equal(await focused(page), 'q', 'above the first bookmark is the search');
});

test('The list is one stop of the Tab key', async (t) => {
  const page = await openFolder(t, MIXED);
  await page.run('q.focus()');
  await press(page, 'ArrowDown', 40);
  await press(page, 'ArrowDown', 40);
  const marked = await focused(page);
  await press(page, 'Tab', 9);
  assert.equal(await page.run('out.contains(document.activeElement)'), false);
  await page.run('sort.focus()');
  await press(page, 'Tab', 9);
  assert.equal(await focused(page), marked, 'the list remembers its bookmark');
  // Without a mouse, each folder has a stop too.
  await page.run('[...tree.querySelectorAll("button")][0].focus()');
  const stops = [];
  for (let i = 0; i < 12; i++) { stops.push(await page.run('document.activeElement.ariaLabel ?? document.activeElement.title')); await press(page, 'Tab', 9); }
  assert.deepEqual(stops, ['Tümü', 'Home', 'Home alt klasörleri', 'Tools', 'Travel', 'Work', 'Work alt klasörleri', 'CI/CD', 'Tools', 'Klasörsüz', 'Yeni klasör', 'İçe aktar']);
});

test('Leave the search', async (t) => {
  const page = await openFolder(t, MIXED);
  await page.open(['Home']);
  await page.search('title');
  await press(page, 'ArrowDown', 40);
  await press(page, 'Escape', 27);
  assert.deepEqual([await page.run('q.value'), await focused(page), await heading(page)], ['', 'q', 'Home 1']);
});

// Narrow screens

const menu = (page) => page.run('[cur.ariaExpanded, tree.checkVisibility({ visibilityProperty: true })]');

test('Choose a folder on a narrow screen', async (t) => {
  const page = await openFolder(t, MIXED);
  await page.narrow();
  assert.deepEqual([await menu(page), await page.run('cur.innerText.split(/\\s+/)')], [['false', false], ['Tümü', '8']]);
  await page.clickAt('#cur');
  assert.deepEqual(await menu(page), ['true', true]);
  await page.toggle(['Home']);
  await page.agent(MIXED + fileOf(bookmark('new')));
  assert.deepEqual([await menu(page), (await page.tree()).includes('- Tools 1')], [['true', true], true], 'the folders stay open');
  await page.open(['Work', 'CI/CD']);
  assert.deepEqual([await menu(page), await page.run('cur.innerText.split(/\\s+/)'), await focused(page), await short(page)],
    [['false', false], ['CI/CD', '3'], 'cur', ['c1', 'c2', 'c3']]);
});

test('Close the folders', async (t) => {
  const page = await openFolder(t, MIXED);
  await page.narrow();
  await page.search('title');
  await page.clickAt('#cur');
  await press(page, 'Tab', 9);
  assert.ok(await page.run('tree.contains(document.activeElement)'));
  await press(page, 'Escape', 27);
  assert.deepEqual([await menu(page), await focused(page), await page.run('q.value')], [['false', false], 'cur', 'title'], 'the search stays');
  await press(page, 'Escape', 27);
  assert.deepEqual([await focused(page), await page.run('q.value')], ['q', '']);
  await page.clickAt('#cur');
  await page.clickAt('#sort-label');
  assert.deepEqual(await menu(page), ['false', false], 'a click beside the folders closes them');
});

test('A narrow screen has room for each control, and nothing scrolls sideways', async (t) => {
  const deep = Array.from({ length: 9 }, (_, i) => `Folder ${i}`), long = 'x'.repeat(300);
  const page = await openFolder(t, MIXED + fileOf(bookmark('deep', { folder: deep }), bookmark('long', { title: long, folder: [long] }), long));
  await page.narrow();
  for (let i = 1; i < deep.length; i++) await page.open(deep.slice(0, i));
  await page.search('t');
  await page.run('cur.click(); document.querySelector("summary").click()');
  const small = `[...document.querySelectorAll('button, input, select, summary, a')].filter((e) => e.checkVisibility({ visibilityProperty: true }))
    .map((e) => [e.id || e.title || e.className, e.getBoundingClientRect()])
    .filter(([name, r]) => r.height < 44 || r.width < (name === 'tog' ? 24 : 44)).map(([name, r]) => [name, r.width, r.height])`;
  assert.deepEqual(await page.run(small), []);
  assert.deepEqual(await page.run('[document.documentElement, list, nav, tree, out, bars, document.querySelector("main")].map((e) => e.scrollWidth - e.clientWidth)'), [0, 0, 0, 0, 0, 0, 0]);
  assert.ok(await page.run('[...tree.querySelectorAll(".node b")].every((b) => b.clientWidth >= 60 || b.scrollWidth <= b.clientWidth)'), 'a deep folder keeps room for its name');
  assert.deepEqual(await page.run('[...document.querySelectorAll(".foot button")].map((b) => [b.innerText.trim(), b.title])'),
    [['İçe aktar', 'İçe aktar'], ['Silinenler', 'Silinenler'], ['Başka klasör seç', 'Başka klasör seç. Açık klasör: “Yer imlerim”']]);
});

test('The page has enough contrast in both themes', async (t) => {
  const page = await openFolder(t, MIXED + fileOf('half'), { setup: 'folder.permission.readwrite = "denied";' });
  const measure = async (what) => {
    const panels = [];
    for (const value of ['light', 'dark']) {
      await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
      const { text, control, panel } = await page.run(contrast('list'));
      t.diagnostic(`${what}, ${value}: text ${text.toFixed(2)}, control ${control.toFixed(2)}`);
      assert.ok(text >= 4.5 && control >= 3, `${what}, ${value}: ${text} ${control}`);
      panels.push(panel);
    }
    assert.equal(new Set(panels).size, 2, 'both themes were measured');
  };
  await page.open(['Work']);
  await measure('a folder with notices');
  await page.search('title');
  await measure('a search');
  await page.search('nowhere');
  await measure('no result');
  await page.narrow();
  await page.run('cur.click()');
  await measure('the open folders on a narrow screen');
});

// Many bookmarks

test('Type in the search, with 5000 bookmarks in 100 folders', async (t) => {
  const page = await openApp(t, { setup: PRIVATE });
  await page.run(`privateFile(${JSON.stringify(MANY)})`);
  await page.click('Klasör seç');
  await page.see('list');
  // A message that an animation frame sends arrives after the frame is on the screen.
  const PAINTED = 'const painted = () => new Promise((ok) => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = () => ok(performance.now()); c.port2.postMessage(0); }));';
  const firsts = [];
  for (let i = 0; i < 3; i++) {
    await page.load(`${PRIVATE}${PAINTED} window.first = new Promise((ok) => addEventListener('DOMContentLoaded', () => {
      new MutationObserver((_, o) => { if (document.querySelector('a.link')) { o.disconnect(); painted().then(ok); } }).observe(out, { childList: true }); }));`);
    firsts.push(await page.run('first'));
    assert.equal(await heading(page), 'Tümü 5000');
  }
  t.diagnostic(`the first view, from the start of the page: ${firsts.map(Math.round).join(', ')} ms`);

  await page.run(`window.times = []; q.addEventListener('input', (e) => { painted().then((end) => times.push(end - e.timeStamp)); }, true); q.focus()`);
  const all = [];
  const measure = async (what, action, count) => {
    const done = await page.run('times.length') + 1;
    await action();
    await until(() => page.run(`times.length >= ${done}`), 'the next frame');
    const time = await page.run('times.at(-1)'), results = await page.run('parseInt(title.textContent.replace("Tümü ", ""))');
    all.push(time);
    return `${what} ${Math.round(time)} ms (${results})`;
  };
  for (const word of ['number', 'page-4999', 'çizim']) {
    const parts = [];
    for (const letter of word) parts.push(await measure(letter, () => page.type(letter)));
    await page.run('q.select()');
    parts.push(await measure('cleared', () => press(page, 'Backspace', 8)));
    t.diagnostic(`${word}: ${parts.join(', ')}`);
  }
  assert.equal((await page.titles()).length, 5000);
  t.diagnostic(`the slowest letter: ${Math.round(Math.max(...all))} ms`);
  // The spec sets the limits for the computer of the developer. A shared CI machine is slower, so there
  // the test finds only a large loss of speed.
  const slower = process.env.CI ? 5 : 1;
  assert.ok(Math.max(...firsts) < 1000 * slower, `the first view: ${firsts}`);
  assert.ok(Math.max(...all) < 200 * slower, `a letter: ${all}`);
});
