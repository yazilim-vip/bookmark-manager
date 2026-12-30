// The button for the bookmarks bar, the data after the `#`, and the paste, in headless Chrome.
// Each test has the name of its scenario in the spec of bookmarklet-capture. The scenarios without a page are in capture.test.mjs.
// The clipboard here belongs to this headless Chrome. It is not the one of the computer.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { APP, bookmark, contrast, fileOf, fileText, flags, focused, http, openApp, openFolder, press, PRIVATE, send, TWO, until } from './page.mjs';

// Chrome finds each invented name on this computer. `localhost` is secure without https, and `plain.example` is not.
flags.push('--host-resolver-rules=MAP *.example 127.0.0.1');

const TITLE = 'Guide "A & B"';
const GUIDE = 'https://example.com/guide';
const PASTED = 'Sayfa kopyalandı. Yer imleri uygulamasına dön ve yapıştır.';
const FILE = new URL('index.html', APP).href;
const hashOf = (url, title = '') => `#${new URLSearchParams({ url, title })}`;
const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

// The app and the pages of other sites. `asked` holds each request with its headers.
let server, port, app;
const asked = [];
const SITES = {
  '/guide': {},
  '/strict': { 'Content-Security-Policy': "default-src 'none'; require-trusted-types-for 'script'", 'Cross-Origin-Opener-Policy': 'same-origin' },
  '/no-tabs': { 'Content-Security-Policy': 'sandbox allow-scripts allow-same-origin' },
};
before(async () => {
  server = createServer(({ url, headers }, response) => {
    asked.push(JSON.stringify([url, headers]));
    const { pathname, searchParams } = new URL(url, 'http://x');
    if (SITES[pathname]) {
      // The worst policy for the referrer: the page sends its whole address to each server.
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Referrer-Policy': 'unsafe-url', ...SITES[pathname] });
      response.end(`<!DOCTYPE html><title>${escape(searchParams.get('t') ?? TITLE)}</title><p>An invented page</p><input id="field">`);
      return;
    }
    const name = pathname.slice(1) || 'index.html', type = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript' }[name.split('.').at(-1)];
    try { response.writeHead(200, { 'Content-Type': type }).end(readFileSync(new URL(name, APP))); } catch { response.writeHead(404).end(); }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = server.address().port;
  app = `http://localhost:${port}/`;
});
after(() => { server.closeAllConnections(); server.close(); });

// A tab beside the app, with the same storage, and without the stand-in for the folder.
async function attach(targetId) {
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const call = (method, params) => send(method, params, sessionId);
  const run = async (expression) => {
    const { result, exceptionDetails } = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  return { call, run };
}
const contextOf = async (page) => (await page.tabs())[0].browserContextId;
async function openSite(page, url) {
  const { targetId } = await send('Target.createTarget', { url, browserContextId: await contextOf(page) });
  const site = await attach(targetId);
  await until(() => site.run('document.readyState === "complete" && location.href !== "about:blank"'), 'the page of the site');
  await site.call('Page.bringToFront');
  return site;
}
const note = (site) => site.run('document.querySelector("[data-bookmark-manager]")?.textContent ?? ""');
const says = (site, text) => until(async () => (await note(site)) === text, `the note ${text}`);

// The code of the button in the dialog, as Chrome runs it: without the scheme, and with the percent signs decoded.
async function codeOf(page) {
  await page.click('Ekle');
  const href = await page.run('document.getElementById("a-button").href');
  await press(page, 'Escape', 27);
  assert.match(href, /^javascript:/);
  return decodeURIComponent(href.slice('javascript:'.length));
}
// Runs the code in a page, and checks that the page stays as it is.
async function clickIn(site, code) {
  const state = 'JSON.stringify([location.href, document.title, Object.getOwnPropertyNames(window)])';
  const before = await site.run(state);
  assert.equal(await site.run(code), undefined);
  assert.equal(await site.run(state), before, 'the same page, and no global name');
}

const allowClipboard = async (page) => send('Browser.grantPermissions', { browserContextId: await contextOf(page), permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] });
const clipboard = async (page) => {
  await page.call('Page.bringToFront');
  return page.run('navigator.clipboard.readText()');
};
const pasteKey = async (page) => {
  for (const type of ['keyDown', 'keyUp']) await page.call('Input.dispatchKeyEvent', { type, key: 'v', code: 'KeyV', windowsVirtualKeyCode: 86, modifiers: 2, commands: type === 'keyDown' ? ['paste'] : [] });
};
async function paste(page, text) {
  await allowClipboard(page);
  await page.call('Page.bringToFront');
  await page.run(`navigator.clipboard.writeText(${JSON.stringify(text)})`);
  await pasteKey(page);
}

const get = (id) => `document.getElementById('${id}')`;
const dialog = (page) => page.run(`${get('add-dialog')}.open && [${get('a-url')}.value, ${get('a-title')}.value]`);
const opens = (page, url, title) => until(async () => JSON.stringify(await dialog(page)) === JSON.stringify([url, title]), `the dialog with ${url}`);
const toast = (page) => page.run('toast.hidden ? "" : toast.innerText');
const enter = async (page, id, text) => { await page.run(`${get(id)}.focus()`); await page.type(text); };
const arrive = (page, url, title) => page.run(`location.hash = ${JSON.stringify(hashOf(url, title))}`);
const address = (page) => page.run('location.href');

// Offer the button

for (const [name, url, text] of [['The app runs over http', () => app, /bir kez tıkla, uygulama dolu formla açılır/], ['The app was opened as a file', () => FILE, /uygulamaya dön ve yapıştır/]]) {
  test(name, async (t) => {
    const page = await openFolder(t, TWO, { url: url() });
    await page.clickAt('#add');
    assert.match(await page.run(`${get('a-how')}.innerText`), text);
    assert.match(await page.run(`${get('a-how')}.innerText`), /Ctrl\+Shift\+B, Mac'te Cmd\+Shift\+B/);
    const code = decodeURIComponent(await page.run(`${get('a-button')}.href`));
    assert.equal(code.includes(JSON.stringify(app)), url() === app);
    assert.equal(code.includes('clipboard'), url() === FILE);

    // What a drag carries: the code, and the name for the bookmarks bar.
    await page.run(`addEventListener('dragstart', (e) => { window.dragged = [e.dataTransfer.getData('text/uri-list'), e.dataTransfer.getData('text/html')]; e.preventDefault(); })`);
    const [x, y] = await page.run(`(({ x, y, width, height }) => [x + width / 2, y + height / 2])(${get('a-button')}.getBoundingClientRect())`);
    await page.call('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    for (const step of [5, 15, 30]) await page.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + step, y, button: 'left', buttons: 1 });
    await page.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x + 30, y, button: 'left', clickCount: 1 });
    const [uri, html] = await until(() => page.run('window.dragged'), 'the drag');
    assert.equal(uri, await page.run(`${get('a-button')}.href`));
    assert.match(html, /Yer imlerime ekle/);
    assert.equal(await page.run(`${get('a-button')}.textContent`), 'Yer imlerime ekle');
  });
}

test('A click on the button in the app', async (t) => {
  const page = await openFolder(t, TWO, { url: app });
  await page.clickAt('#add');
  await enter(page, 'a-url', GUIDE);
  const hint = () => page.run(`${get('a-hint')}.innerText`);
  assert.equal(await hint(), '');
  await page.clickAt('#a-button');
  assert.equal(await hint(), 'Düğme burada çalışmaz. Onu yer imleri çubuğuna sürükle.');
  await page.call('Emulation.setDeviceMetricsOverride', { width: 1100, height: 500, deviceScaleFactor: 1, mobile: false });
  await page.run(`${get('a-button')}.scrollIntoView({ block: 'end' })`);
  await page.clickAt('#a-button');
  assert.ok(await page.run(`${get('a-hint')}.getBoundingClientRect().bottom <= innerHeight`), 'the hint is on a low screen');
  await page.call('Emulation.clearDeviceMetricsOverride');
  await press(page, 'Escape', 27);
  await page.clickAt('#add');
  assert.equal(await hint(), '');
  await enter(page, 'a-url', GUIDE);
  await page.run(`${get('a-button')}.focus()`);
  await press(page, 'Enter', 13);
  assert.match(await hint(), /sürükle/);
  const [x, y] = await page.run(`(({ x, y }) => [x + 9, y + 9])(${get('a-button')}.getBoundingClientRect())`);
  for (const type of ['mousePressed', 'mouseReleased']) await page.call('Input.dispatchMouseEvent', { type, x, y, button: 'middle', clickCount: 1 });
  await sleep(200);
  assert.deepEqual([await dialog(page), (await page.tabs()).length, await fileText(page)], [[GUIDE, ''], 1, TWO]);
});

// Open the app with the page

// The folder of these tests is a real one in the private storage of the browser, so a new tab opens it again.
async function openPrivate(t, setup = '') {
  const page = await openApp(t, { url: app, setup: PRIVATE + setup });
  await page.run(`privateFile(${JSON.stringify(TWO)})`);
  await page.click('Klasör seç');
  await page.see('list');
  return page;
}
const PRIVATE_TEXT = `navigator.storage.getDirectory().then((d) => d.getDirectoryHandle('Yer imlerim')).then((d) => d.getFileHandle('bookmarks.jsonl')).then((f) => f.getFile()).then((f) => f.text())`;
async function newTab(page, known) {
  const info = await until(async () => (await page.tabs()).find((tab) => !known.includes(tab.targetId) && tab.url.startsWith(app)), 'the new tab');
  const tab = await attach(info.targetId);
  await until(() => tab.run(`!!${get('add-dialog')}`), 'the start of the app');
  return tab;
}

for (const [kind, path] of [['a plain page', '/guide'], ['a strict page', '/strict']]) {
  test(`Save the open page, and no request holds the page (${kind})`, async (t) => {
    const page = await openPrivate(t);
    const code = await codeOf(page);
    const url = `http://site.example:${port}${path}?secret=1#part`;
    const site = await openSite(page, url);
    const known = (await page.tabs()).map((tab) => tab.targetId);
    asked.length = 0;
    await clickIn(site, code);
    const tab = await newTab(page, known);
    await opens(tab, url, TITLE);
    assert.deepEqual([await tab.run('opener'), await tab.run('document.referrer'), await address(tab), await note(site)], [null, '', app, '']);
    assert.ok(asked.length > 10, 'the new tab loaded the app');
    for (const request of asked) assert.doesNotMatch(request, /secret|site\.example|Guide/);
    const { entries } = await tab.call('Page.getNavigationHistory');
    for (const entry of entries) assert.doesNotMatch(entry.url, /secret/);

    assert.equal(await tab.run(PRIVATE_TEXT), TWO, 'nothing is saved yet');
    await tab.run(`${get('add-dialog')}.querySelector('.go').click()`);
    // Chrome refuses a read at the moment when the save replaces the file. Then the next look finds it.
    const text = () => tab.run(PRIVATE_TEXT).catch((error) => { if (/NotReadableError/.test(error)) return TWO; throw error; });
    await until(async () => (await text()) !== TWO, 'the save');
    const { url: saved, title } = JSON.parse((await tab.run(PRIVATE_TEXT)).trim().split('\n').at(-1));
    assert.deepEqual([saved, title], [url, TITLE]);
  });
}

test('The browser refuses the new tab', async (t) => {
  const page = await openPrivate(t);
  const code = await codeOf(page);
  const site = await openSite(page, `http://site.example:${port}/no-tabs`);
  const count = (await page.tabs()).length;
  await clickIn(site, code);
  await says(site, 'Tarayıcı yeni sekmeyi açmadı. Bu sitede açılır pencerelere izin ver ve yeniden dene.');
  assert.equal((await page.tabs()).length, count);
});

test('The folder is not open yet', async (t) => {
  const page = await openApp(t, { url: `${app}${hashOf(GUIDE, TITLE)}`, setup: `folder.put('bookmarks.jsonl', ${JSON.stringify(TWO)});` });
  assert.deepEqual([await page.screen(), await address(page), await dialog(page)], ['start', app, false]);
  await page.click('Klasör seç');
  await opens(page, GUIDE, TITLE);
  assert.equal(await fileText(page), TWO);
});

test('The folder is not open yet, because Chrome asks for the permission', async (t) => {
  const page = await openPrivate(t, `
    FileSystemHandle.prototype.queryPermission = async () => localStorage.asks && !window.allowed ? 'prompt' : 'granted';
    FileSystemHandle.prototype.requestPermission = async () => { window.allowed = true; return 'granted'; };`);
  await page.run('localStorage.asks = 1');
  await page.call('Page.reload');
  await until(async () => (await page.run('window.full?.dataset.screen')) === 'again', 'the question');
  await arrive(page, GUIDE, TITLE);
  await until(async () => (await address(page)) === app, 'the clean address');
  assert.equal(await dialog(page), false);
  await page.click('İzin ver');
  await opens(page, GUIDE, TITLE);
});

test('Data that is not a web address', async (t) => {
  const page = await openFolder(t, TWO, { url: `${app}${hashOf('javascript:alert(1)', TITLE)}` });
  assert.deepEqual([await address(page), await dialog(page)], [app, false]);
  for (const hash of ['url=%E0%A4%A', '%', 'url=1&title=%ff', `url=${'x'.repeat(100000)}`]) {
    await page.run(`location.hash = ${JSON.stringify(hash)}`);
    await until(async () => (await address(page)) === app, 'the clean address');
    assert.equal(await page.run(`${get('add-dialog')}.open`), false, hash.slice(0, 20));
  }
  assert.deepEqual([await page.titles(), await fileText(page), page.questions], [['Title a', 'Title b'], TWO, []]);
});

test('The text of a page stays text', async (t) => {
  const page = await openFolder(t, TWO, { url: app });
  const title = '<img src=x onerror=alert(1)>';
  await arrive(page, GUIDE, title);
  await opens(page, GUIDE, title);
  await arrive(page, 'https://other.example/', title);
  await until(() => page.run(`${get('a-next')}.textContent.includes('<img')`), 'the sign');
  assert.equal(await page.run('document.querySelectorAll("img").length'), 0);
});

test('A reload does not open the dialog again', async (t) => {
  const page = await openPrivate(t);
  await arrive(page, GUIDE, TITLE);
  await opens(page, GUIDE, TITLE);
  await press(page, 'Escape', 27);
  await page.run('window.old = true');
  await page.call('Page.reload');
  await until(() => page.run('!window.old && !!window.list && !list.hidden'), 'the list');
  assert.deepEqual([await address(page), await dialog(page)], [app, false]);
});

test('A second page does not replace the text of the user', async (t) => {
  const page = await openFolder(t, TWO, { url: app });
  const asks = () => page.run('(() => { const e = new Event("beforeunload", { cancelable: true }); dispatchEvent(e); return e.defaultPrevented; })()');
  await page.clickAt('#add');
  assert.equal(await asks(), false);
  await arrive(page, GUIDE, TITLE);
  await opens(page, GUIDE, TITLE);
  assert.equal(await asks(), true, 'a filled dialog holds text');
  await page.run(`${get('a-title')}.select()`);
  await enter(page, 'a-title', 'Mine');
  await arrive(page, 'https://second.example/', 'Second');
  await until(async () => (await page.run(`${get('a-next')}.innerText`)) === '“Second” sayfası da geldi. Bu pencere kapanınca açılacak.', 'the sign');
  assert.deepEqual([await dialog(page), await address(page)], [[GUIDE, 'Mine'], app]);
  await page.run(`${get('add-dialog')}.querySelector('.go').click()`);
  await opens(page, 'https://second.example/', 'Second');
  assert.deepEqual([await page.run(`${get('a-next')}.innerText`), (await fileText(page)).includes('"Mine"')], ['', true]);
  await press(page, 'Escape', 27);
  assert.equal(await dialog(page), false);
  await until(async () => (await asks()) === false, 'no question');
});

test('A page waits for the end of another dialog', async (t) => {
  const page = await openFolder(t, TWO, { url: app });
  await page.click('İçe aktar');
  await arrive(page, GUIDE, TITLE);
  await until(async () => (await address(page)) === app, 'the clean address');
  assert.equal(await dialog(page), false);
  await press(page, 'Escape', 27);
  await opens(page, GUIDE, TITLE);
});

// Copy the page

async function copyApp(t) {
  const page = await openFolder(t, TWO, { url: FILE });
  await allowClipboard(page);
  return { page, code: await codeOf(page) };
}

for (const [name, host, path, isSecure] of [['Copy the open page', 'localhost', '/guide', true], ['Copy the open page (a strict page)', 'localhost', '/strict', true],
  ['A page without https', 'plain.example', '/guide', false], ['A page without https (a strict page)', 'plain.example', '/strict', false]]) {
  test(name, async (t) => {
    const { page, code } = await copyApp(t);
    const url = `http://${host}:${port}${path}?a=1&b=%20`;
    const site = await openSite(page, url);
    assert.equal(await site.run('isSecureContext && !!navigator.clipboard'), isSecure);
    await site.run('field.focus(); window.nodes = document.querySelectorAll("*").length');
    await clickIn(site, code);
    await says(site, PASTED);
    assert.deepEqual(await site.run('[document.activeElement.id, document.querySelectorAll("*").length - nodes, document.querySelector("[data-bookmark-manager]").getAttribute("role")]'), ['field', 1, 'status']);
    assert.equal(await clipboard(page), `${TITLE}\n${url}`);
  });
}

test('The copy of a page without a title, and of one that changes each copy', async (t) => {
  const { page, code } = await copyApp(t);
  const url = `http://plain.example:${port}/guide?t=`;
  const site = await openSite(page, url);
  await site.run('document.addEventListener("copy", (e) => { e.clipboardData.setData("text/plain", "advertisement"); e.preventDefault(); }, true)');
  await clickIn(site, code);
  await says(site, PASTED);
  assert.equal(await clipboard(page), url);
});

test('The copy works under an open dialog, and when the first way fails', async (t) => {
  const { page, code } = await copyApp(t);
  const url = `http://localhost:${port}/guide`;
  const site = await openSite(page, url);
  await site.run('navigator.clipboard.writeText = async () => { throw new Error("no"); }; const d = document.createElement("dialog"); d.append(document.createElement("input")); document.body.append(d); d.showModal()');
  await clickIn(site, code);
  await says(site, PASTED);
  assert.equal(await clipboard(page), `${TITLE}\n${url}`);
});

test('The copy fails', async (t) => {
  const { page, code } = await copyApp(t);
  const site = await openSite(page, `http://localhost:${port}/guide`);
  await site.run('navigator.clipboard.writeText = async () => { throw new Error("no"); }; document.execCommand = () => false');
  await clickIn(site, code);
  await says(site, 'Sayfa kopyalanamadı. Adresi adres çubuğundan kopyalayabilirsin.');
  assert.equal(await site.run('document.querySelectorAll("textarea").length'), 0);
});

test('The note is readable on any page, does not stack, and goes away', async (t) => {
  const { page, code } = await copyApp(t);
  const site = await openSite(page, `http://localhost:${port}/guide`);
  await site.call('Emulation.setDeviceMetricsOverride', { width: 360, height: 600, deviceScaleFactor: 1, mobile: false });
  await site.run(`(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(':not(html) { color: #fff !important; background: #fff !important; font-size: 3px !important; display: none !important; opacity: 0 !important }');
    window.sheet = sheet;
    document.adoptedStyleSheets = [sheet];
  })()`);
  await clickIn(site, code);
  await clickIn(site, code);
  await says(site, PASTED);
  const seen = await site.run(`(() => {
    const all = document.querySelectorAll('[data-bookmark-manager]'), { color, backgroundColor, fontSize, opacity } = getComputedStyle(all[0]);
    const { left, right, height } = all[0].getBoundingClientRect();
    return [all.length, color, backgroundColor, fontSize, opacity, left >= 16, right <= 344, height > 40, all[0].matches(':popover-open')];
  })()`);
  assert.deepEqual(seen, [1, 'rgb(255, 255, 255)', 'rgb(23, 24, 28)', '16px', '1', true, true, true, true]);
  await until(() => site.run('!document.querySelector("[data-bookmark-manager]")'), 'the end of the note', 9000);
});

// Paste a page

for (const [place, url] of [['http', () => http], ['file', () => FILE]]) {
  test(`Paste the copy of the button (${place})`, async (t) => {
    const page = await openFolder(t, TWO, { url: url() });
    await page.open(['Work']);
    await paste(page, `${TITLE}\r\n${GUIDE}\r\n`);
    await opens(page, GUIDE, TITLE);
    assert.equal(await page.run(`${get('a-folder')}.value`), '["Work"]');
    await press(page, 'Enter', 13);
    await until(async () => (await focused(page)) === GUIDE, 'the focus on the new bookmark');
    const { url: saved, title, folder } = JSON.parse((await fileText(page)).trim().split('\n').at(-1));
    assert.deepEqual([saved, title, folder], [GUIDE, TITLE, ['Work']]);
  });
}

test('Paste only an address', async (t) => {
  const page = await openFolder(t, TWO);
  await page.run('out.querySelector("a").focus()');
  await paste(page, GUIDE);
  await opens(page, GUIDE, '');
  assert.equal(await focused(page), 'a-title');
  await press(page, 'Escape', 27);
  await until(async () => (await focused(page)) === 'https://a.example/', 'the focus on the row again');
});

test('Paste before the folder is open', async (t) => {
  const page = await openApp(t, { setup: `folder.put('bookmarks.jsonl', ${JSON.stringify(TWO)});` });
  await paste(page, GUIDE);
  assert.equal(await dialog(page), false);
  await page.click('Klasör seç');
  await opens(page, GUIDE, '');
});

test('Paste into the address field', async (t) => {
  const page = await openFolder(t, TWO);
  await page.clickAt('#add');
  await paste(page, `${TITLE}\n${GUIDE}`);
  assert.deepEqual([await dialog(page), await focused(page)], [[GUIDE, TITLE], 'a-url']);
  await page.run(`${get('a-title')}.select()`);
  await enter(page, 'a-title', 'Mine');
  await page.run(`${get('a-url')}.focus()`);
  await paste(page, 'Other\nhttps://other.example/');
  assert.deepEqual(await dialog(page), ['https://other.example/', 'Mine']);
  await page.run(`${get('a-url')}.select()`);
  await paste(page, `${GUIDE}\n`);
  assert.deepEqual(await dialog(page), [GUIDE, 'Mine'], 'an address alone pastes as usual');
  await page.run(`${get('a-note')}.focus()`);
  await paste(page, `${TITLE}\n${GUIDE}`);
  assert.deepEqual([await dialog(page), await page.run(`${get('a-note')}.value`)], [[GUIDE, 'Mine'], `${TITLE}\n${GUIDE}`]);
  await page.run(`${get('a-button')}.focus()`);
  await paste(page, 'https://other.example/');
  assert.deepEqual([await dialog(page), await toast(page)], [[GUIDE, 'Mine'], '']);
});

test('Paste in a text field', async (t) => {
  const page = await openFolder(t, TWO);
  await page.run('q.focus()');
  await paste(page, GUIDE);
  assert.deepEqual([await page.run('q.value'), await dialog(page)], [GUIDE, false]);
  await page.search('');
  await page.run('clear.click(); out.querySelector(".ic").click()');
  await page.run(`${get('f-note')}.focus()`);
  await paste(page, `${TITLE}\n${GUIDE}`);
  assert.deepEqual([await page.run(`${get('f-note')}.value`), await dialog(page), await toast(page)], [`${TITLE}\n${GUIDE}`, false, '']);
});

test('Paste something else', async (t) => {
  const page = await openFolder(t, TWO);
  await paste(page, `Look at ${GUIDE} today`);
  await until(async () => (await toast(page)) === 'Yapıştırdığın metin bir web adresi değil.', 'the message');
  assert.deepEqual([await dialog(page), await fileText(page)], [false, TWO]);
});

test('The app can only read', async (t) => {
  const page = await openFolder(t, TWO, { url: `${app}${hashOf(GUIDE, TITLE)}`, setup: 'folder.permission.readwrite = "denied";' });
  await paste(page, GUIDE);
  await sleep(200);
  assert.deepEqual([await dialog(page), await page.bars(), await toast(page), await address(page)], [false, ['read-only'], '', app]);
  await page.run('folder.permission.readwrite = "granted"');
  await page.click('Yeniden dene');
  await until(async () => !(await page.bars()).length, 'the permission');
  assert.equal(await dialog(page), false, 'the app dropped the page');
});

// Contrast, room, and keyboard

test('The filled dialog has enough contrast and room, and the keyboard reaches the button', async (t) => {
  const page = await openFolder(t, TWO + fileOf(bookmark('c')), { url: app });
  const long = 'x'.repeat(300);
  await arrive(page, `https://example.com/${long}`, long);
  await opens(page, `https://example.com/${long}`, long);
  await arrive(page, `https://second.example/${long}`, long);
  await page.run(`${get('a-button')}.click()`);
  for (const width of [1100, 500, 360]) {
    await page.call('Emulation.setDeviceMetricsOverride', { width, height: 700, deviceScaleFactor: 1, mobile: false });
    assert.equal(await page.run(`${get('a-button')}.checkVisibility()`), width !== 360, 'no button where no bookmarks bar is');
    for (const scheme of ['light', 'dark']) {
      await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
      const { text, control } = await page.run(contrast(get('add-dialog')));
      t.diagnostic(`${width}, ${scheme}: text ${text.toFixed(2)}, control ${control.toFixed(2)}`);
      assert.ok(text >= 4.5 && control >= 3, `${width}, ${scheme}: ${text} ${control}`);
    }
    assert.deepEqual(await page.run(`[document.documentElement, ${get('add-dialog')}].map((e) => e.scrollWidth - e.clientWidth)`), [0, 0], String(width));
    const stops = [];
    await page.run(`${get('a-note')}.focus()`);
    for (let i = 0; i < 3; i++) { await press(page, 'Tab', 9); stops.push(await page.run('document.activeElement.textContent')); }
    assert.deepEqual(stops.slice(0, 2), ['Vazgeç', 'Kaydet'], 'the save comes first');
    assert.equal(stops[2] === 'Yer imlerime ekle', width !== 360);
    if (width !== 360) assert.equal(await page.run('getComputedStyle(document.activeElement).outlineWidth'), '2px');
  }
});
