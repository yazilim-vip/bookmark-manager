// The form, the dialogs, the deleted bookmarks, and the undo, in headless Chrome.
// Each test has the name of its scenario in the spec of edit-bookmarks. The scenarios without a page are in edit.test.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { exportOf, link } from './export.mjs';
import { APP, bookmark, contrast, fileOf, fileText, focused, heading, http, MANY, openApp, openFolder, press, PRIVATE, short, TWO, until } from './page.mjs';

const THREE = TWO + fileOf(bookmark('c'));
const UNDO = 'Geri al';
const records = async (page) => Object.fromEntries((await fileText(page)).split('\n').filter(Boolean).map((line) => JSON.parse(line)).map((r) => [r.id, r]));
const until2 = (page, id, check, what) => until(async () => { const r = (await records(page))[id]; return r && check(r); }, what);
const value = (page, k) => page.run(`document.getElementById('f-${k}').value`);
const message = (page, k) => page.run(`document.getElementById('mf-${k}').innerText`);
const toast = (page) => page.run('toast.hidden ? "" : toast.innerText');
const says = (page, text) => until(async () => (await toast(page)).match(text), `the message ${text}`);
const formOpen = (page) => page.run('!form.hidden');
const enter = async (page, id, text) => {
  await page.run(`(() => { const e = document.getElementById('${id}'); e.focus(); e.select(); })()`);
  if (text) await page.type(text); else await press(page, 'Backspace', 8);
};
const write = (page, k, text) => enter(page, `f-${k}`, text);
const leave = (page) => press(page, 'Tab', 9);
const choose = (page, id, path) => page.run(`(() => { const e = document.getElementById('${id}'); e.focus(); e.value = ${JSON.stringify(typeof path === 'string' ? path : JSON.stringify(path))}; e.dispatchEvent(new Event('change', { bubbles: true })); })()`);
const edit = (page, id) => page.run(`[...out.querySelectorAll('li')].find((li) => li.querySelector('a').href === 'https://${id}.example/').querySelector('.ic').click()`);
const undoKey = async (page, modifiers = 2) => {
  for (const type of ['keyDown', 'keyUp']) await page.call('Input.dispatchKeyEvent', { type, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers, commands: type === 'keyDown' ? ['undo'] : [] });
};
// The file and the page have nothing left to do.
const settled = (page) => page.run('App.save(() => ({ status: "unchanged" })).then(() => 0)');
const saves = (page) => page.run('folder.writes.filter((name) => name === "bookmarks.jsonl").length');
const mouse = async (page, type, selector) => {
  const [x, y] = await page.run(`(({ x, y, width, height }) => [x + width / 2, y + height / 2])(document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect())`);
  await page.call('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
};

// Add a bookmark

test('Add to the open folder', async (t) => {
  const page = await openFolder(t, TWO + fileOf(bookmark('h', { folder: ['Home'] })));
  await page.open(['Work']);
  await page.clickAt('#add');
  assert.deepEqual([await focused(page), await page.run('document.getElementById("a-folder").value')], ['a-url', '["Work"]']);
  await page.type('https://example.com/guide');
  await enter(page, 'a-tags', 'web, web, a b');
  await press(page, 'Enter', 13);
  await until(async () => (await focused(page)) === 'https://example.com/guide', 'the focus on the new bookmark');
  assert.deepEqual([await heading(page), await short(page)], ['Work 3', ['example.com', 'a', 'b']]);
  const added = Object.values(await records(page)).at(-1);
  assert.deepEqual([added.folder, added.tags, added.id.length, Date.now() - Date.parse(added.created) < 10000], [['Work'], ['web', 'a b'], 36, true]);
  assert.match(await toast(page), /example\.com eklendi\s+Geri al/);
});

test('Add to another folder, and to a new one', async (t) => {
  const page = await openFolder(t, TWO + fileOf(bookmark('h', { folder: ['Home'] })));
  await page.open(['Home']);
  await page.click('Ekle');
  await enter(page, 'a-url', 'https://n.example/');
  await choose(page, 'a-folder', '+');
  await enter(page, 'd-name', 'work');
  await press(page, 'Enter', 13);
  assert.match(await page.run('document.getElementById("folder-dialog").innerText'), /“Work” klasörü zaten var/);
  await enter(page, 'd-name', 'CI/CD');
  await choose(page, 'd-parent', ['Work']);
  await page.run('document.getElementById("folder-dialog").querySelector(".go").click()');
  assert.deepEqual([await saves(page), await page.run('document.getElementById("a-url").value')], [0, 'https://n.example/'], 'one save for both');
  await page.run('document.getElementById("add-dialog").querySelector(".go").click()');
  await until(async () => (await focused(page)) === 'https://n.example/', 'the focus on the new bookmark');
  assert.deepEqual([await heading(page), await page.tree()], ['Work / CI/CD 1', ['Tümü 4', 'Home 1', 'Work 3', '- CI/CD 1']]);
});

test('A wrong address, and an address that exists', async (t) => {
  const page = await openFolder(t, TWO);
  await page.clickAt('#add');
  await enter(page, 'a-title', 'My title');
  const error = () => page.run('document.getElementById("ma-url").textContent');
  for (const url of ['example', 'javascript:alert(1)']) {
    await enter(page, 'a-url', url);
    await press(page, 'Enter', 13);
    assert.equal(await error(), 'Adres http:// veya https:// ile başlamalı.');
  }
  await enter(page, 'a-url', 'https://A.example');
  await press(page, 'Enter', 13);
  await until(async () => (await error()).match(/Bu adres zaten var: “Title a”, Work klasöründe\./), 'the name of the bookmark');
  assert.deepEqual(await page.run('[document.getElementById("add-dialog").open, document.getElementById("a-title").value, document.activeElement.id]'), [true, 'My title', 'a-url']);
  assert.equal(await fileText(page), TWO);
  await page.run('folder.writeError = "QuotaExceededError"');
  await enter(page, 'a-url', 'https://n.example/');
  await press(page, 'Enter', 13);
  await until(async () => (await error()).match(/Kaydedilemedi/), 'the reason');
  await press(page, 'Escape', 27);
  await until(async () => (await focused(page)) === 'add', 'the focus on the button');
});

// Edit a bookmark

for (const [place, url] of [['http', () => http], ['file', () => new URL('index.html', APP).href]]) {
  test(`Change the title (${place})`, async (t) => {
    const page = await openFolder(t, fileOf(bookmark('a', { stars: 5, tags: ['x'] }), bookmark('b')), { url: url() });
    await page.clickAt('#out li .ic');
    assert.deepEqual([await focused(page), await value(page, 'title'), await value(page, 'tags')], ['f-title', 'Title a', 'x']);
    await write(page, 'title', 'New  title ');
    await leave(page);
    await says(page, /Başlık kaydedildi/);
    assert.deepEqual((await records(page)).a, bookmark('a', { stars: 5, tags: ['x'], title: 'New title' }));
    await until(async () => (await short(page)).includes('New title'), 'the title in the list');
    assert.deepEqual([await focused(page), await value(page, 'title'), await message(page, 'title')], ['f-url', 'New title', '']);
    await leave(page);
    await settled(page);
    assert.equal(await saves(page), 1, 'a field without a change saves nothing');
  });
}

test('Give up a change', async (t) => {
  const page = await openFolder(t, TWO);
  await edit(page, 'a');
  await write(page, 'title', 'Other');
  await press(page, 'Escape', 27);
  assert.deepEqual([await value(page, 'title'), await formOpen(page)], ['Title a', true]);
  await leave(page);
  await settled(page);
  assert.equal(await fileText(page), TWO);
});

test('A wrong address in the form', async (t) => {
  const page = await openFolder(t, TWO);
  await edit(page, 'a');
  await write(page, 'url', 'example');
  await leave(page);
  assert.match(await message(page, 'url'), /Kaydedilmedi\. Adres http:\/\/ veya https:\/\/ ile başlamalı/);
  assert.equal(await page.run('document.getElementById("f-url").getAttribute("aria-invalid")'), 'true');
  await write(page, 'url', 'https://b.example');
  await leave(page);
  await until(async () => (await message(page, 'url')).match(/“Title b”, Work klasöründe/), 'the bookmark that has the address');
  assert.deepEqual([await fileText(page), await value(page, 'url')], [TWO, 'https://b.example']);
});

test('Two fields quickly', async (t) => {
  // The line has no id, so only the save before tells the next one which line it is.
  const page = await openFolder(t, fileOf({ url: 'https://a.example/', title: 'Old', folder: ['Work'] }));
  await page.run('folder.slow = 300');
  await edit(page, 'a');
  await write(page, 'title', 'One');
  await leave(page);
  await write(page, 'title', 'Two');
  await write(page, 'note', 'My note');
  await leave(page);
  await settled(page);
  const [record] = Object.values(await records(page));
  assert.deepEqual([record.title, record.note, await page.bars()], ['Two', 'My note', []]);
  assert.deepEqual([await message(page, 'title'), await message(page, 'note'), await value(page, 'title')], ['', '', 'Two']);
});

test('Typing goes on while a save runs', async (t) => {
  const page = await openFolder(t, TWO);
  await page.run('folder.slow = 300');
  await edit(page, 'a');
  await write(page, 'title', 'One');
  await press(page, 'Enter', 13);
  await page.type(' more');
  await page.run('document.getElementById("f-title").setSelectionRange(1, 2)');
  await settled(page);
  assert.deepEqual(await page.run('(({ value, selectionStart, selectionEnd }) => [value, selectionStart, selectionEnd])(document.getElementById("f-title"))'), ['One more', 1, 2]);
  await leave(page);
  await until2(page, 'a', (r) => r.title === 'One more', 'the second save');
});

test('Move to another folder', async (t) => {
  const page = await openFolder(t, THREE + fileOf({ id: 'f', folder: ['Home'] }));
  await page.open(['Work']);
  await edit(page, 'b');
  await choose(page, 'f-folder', ['Home']);
  await until(async () => (await value(page, 'title')) === 'Title c', 'the next bookmark in the form');
  assert.deepEqual([(await records(page)).b.folder, await heading(page), await short(page), await focused(page)], [['Home'], 'Work 2', ['a', 'c'], 'f-folder']);
  await says(page, /Title b, Home klasörüne taşındı/);
  await page.open([]);
  await choose(page, 'f-folder', []);
  await says(page, /Title c klasörden çıkarıldı/);
  await settled(page);
  assert.equal(await value(page, 'title'), 'Title c', 'the bookmark is still in the list, so the form keeps it');
});

test('Move to a new folder', async (t) => {
  const page = await openFolder(t, TWO);
  await edit(page, 'a');
  await choose(page, 'f-folder', '+');
  await enter(page, 'd-name', 'Plans');
  await press(page, 'Enter', 13);
  await until2(page, 'a', (r) => r.folder[0] === 'Plans', 'the move');
  assert.equal(await saves(page), 1);
});

test('The save fails', async (t) => {
  const page = await openFolder(t, TWO);
  await edit(page, 'a');
  await page.run('folder.writeError = "QuotaExceededError"');
  await write(page, 'title', 'Mine');
  await leave(page);
  await until(async () => (await message(page, 'title')).match(/Kaydedilmedi/), 'the reason');
  assert.deepEqual([await value(page, 'title'), await fileText(page)], ['Mine', TWO]);
  await page.run('folder.writeError = null; document.getElementById("f-title").focus()');
  await leave(page);
  await until2(page, 'a', (r) => r.title === 'Mine', 'the second try');
  assert.equal(await message(page, 'title'), '');
});

test('Close the page with text that is not saved', async (t) => {
  const page = await openFolder(t, TWO);
  const asks = () => page.run('(() => { const e = new Event("beforeunload", { cancelable: true }); dispatchEvent(e); return e.defaultPrevented; })()');
  await edit(page, 'a');
  assert.equal(await asks(), false);
  await write(page, 'title', 'Mine');
  assert.equal(await asks(), true);
  const leaving = page.call('Page.navigate', { url: 'about:blank' });
  await until(() => page.questions.length, 'the question of the browser');
  assert.deepEqual(page.questions, ['beforeunload']);
  await page.call('Page.handleJavaScriptDialog', { accept: false });
  await leaving;
  assert.equal(await value(page, 'title'), 'Mine', 'the page stays');
  // On Linux the question takes the focus away from the field, and the app saves the field then. So start again from here.
  await settled(page);
  await write(page, 'title', 'Another');
  assert.equal(await asks(), true, 'after the question');
  await press(page, 'Escape', 27);
  assert.equal(await asks(), false);
  assert.equal(await formOpen(page), true);
  await write(page, 'url', 'example');
  await leave(page);
  assert.equal(await asks(), true, 'a refused address');
  await write(page, 'url', 'https://new.example/');
  await leave(page);
  await settled(page);
  assert.equal(await asks(), false);
});

test('A tag that holds a comma stays until the user changes the field', async (t) => {
  const page = await openFolder(t, fileOf(bookmark('a', { tags: ['a, b', 'c'] })));
  await edit(page, 'a');
  await write(page, 'note', 'N');
  await leave(page);
  await settled(page);
  assert.deepEqual((await records(page)).a.tags, ['a, b', 'c']);
  await write(page, 'tags', 'a, b, c, c');
  await leave(page);
  await settled(page);
  assert.deepEqual((await records(page)).a.tags, ['a', 'b', 'c']);
});

// A click that leaves a field

test('A click on a button saves the field first, and still works', async (t) => {
  const page = await openFolder(t, THREE);
  await page.run('folder.slow = 100');
  await edit(page, 'a');
  await write(page, 'note', 'Mine');
  await page.clickAt('#remove');
  await until2(page, 'a', (r) => r.deleted, 'the deletion');
  await until(async () => !(await formOpen(page)), 'the end of the form');
  assert.equal((await records(page)).a.note, 'Mine');

  await edit(page, 'b');
  await write(page, 'title', 'Mine');
  await page.clickAt('#out li:last-child .ic');
  await until2(page, 'b', (r) => r.title === 'Mine', 'the save');
  await until(async () => (await value(page, 'title')) === 'Title c', 'the other bookmark');

  await write(page, 'note', 'For c');
  await page.clickAt('#tree button[title=Work]');
  await until2(page, 'c', (r) => r.note === 'For c', 'the save');
  assert.match(await heading(page), /^Work/);

  await write(page, 'note', 'Again');
  await page.clickAt('#close');
  await until2(page, 'c', (r) => r.note === 'Again', 'the save');
  assert.equal(await formOpen(page), false);
});

test('A wrong address does not vanish without a sign', async (t) => {
  const page = await openFolder(t, THREE);
  // The form is so low that the message moves the buttons.
  await page.call('Emulation.setDeviceMetricsOverride', { width: 1100, height: 420, deviceScaleFactor: 1, mobile: false });
  await edit(page, 'a');
  await write(page, 'url', 'example');
  await page.run('form.scrollTop = 1000');
  await page.clickAt('#remove');
  await says(page, /Adres kaydedilmedi: “example”\s+Title a silindi/);
  await until(async () => !(await formOpen(page)), 'the end of the form');
  await edit(page, 'b');
  await write(page, 'url', 'example2');
  await page.clickAt('#out li:last-child .ic');
  await until(async () => (await value(page, 'title')) === 'Title c', 'the other bookmark');
  await says(page, /Adres kaydedilmedi: “example2”/);
  assert.equal((await records(page)).b.url, 'https://b.example/');
});

test('A change of the file takes no click away', async (t) => {
  const page = await openFolder(t, TWO);
  await page.call('Page.bringToFront');
  await mouse(page, 'mousePressed', '#out li .ic');
  await page.put(THREE);
  await page.run('document.dispatchEvent(new Event("visibilitychange"))');
  await sleep(300);
  assert.equal((await short(page)).length, 2, 'the list waits');
  await mouse(page, 'mouseReleased', '#out li .ic');
  await until(async () => (await short(page)).length === 3, 'the new list');
  assert.deepEqual([await formOpen(page), await value(page, 'title')], [true, 'Title a']);
});

test('Copy the address, and open it', async (t) => {
  const page = await openFolder(t, TWO);
  await edit(page, 'a');
  await page.run('navigator.clipboard.writeText = async (text) => { window.copied = text; }');
  await page.clickAt('#copy');
  await says(page, /Adres kopyalandı/);
  assert.equal(await page.run('copied'), 'https://a.example/');
  await page.run('navigator.clipboard.writeText = async () => { throw new Error("no"); }');
  await page.clickAt('#copy');
  await says(page, /Adres kopyalanamadı/);
  assert.deepEqual(await page.run('(({ localName, href, target, rel }) => [localName, href, target, rel])(document.getElementById("open"))'), ['a', 'https://a.example/', '_blank', 'noopener noreferrer']);
});

// An agent changes the same bookmark

test('An untouched field', async (t) => {
  const page = await openFolder(t, TWO);
  await edit(page, 'a');
  await write(page, 'title', 'Mine');
  await page.agent(TWO.replace('"Title a"', '"Title a","note":"By the agent"'));
  assert.deepEqual([await value(page, 'note'), await message(page, 'note')], ['By the agent', 'Dosyada değişti, güncellendi.']);
  assert.deepEqual([await value(page, 'title'), await focused(page)], ['Mine', 'f-title'], 'the typed text and the focus stay');
  await leave(page);
  await settled(page);
  assert.deepEqual([(await records(page)).a.title, (await records(page)).a.note], ['Mine', 'By the agent']);
});

test('A field with text that is not saved', async (t) => {
  const page = await openFolder(t, TWO);
  const agent = TWO.replace('Title a', 'By the agent');
  await edit(page, 'a');
  await write(page, 'title', 'Mine');
  await page.agent(agent);
  assert.deepEqual([await value(page, 'title'), await message(page, 'title')], ['Mine', 'Dosyada değişti: “By the agent” Dosyadakini alBenimkini tut']);
  await leave(page);
  await settled(page);
  assert.equal(await fileText(page), agent);
  await page.click('Benimkini tut');
  await until2(page, 'a', (r) => r.title === 'Mine', 'the own title');

  await write(page, 'title', 'Again');
  await page.agent(agent);
  await page.click('Dosyadakini al');
  await settled(page);
  assert.deepEqual([await value(page, 'title'), await message(page, 'title'), await fileText(page)], ['By the agent', '', agent]);
});

test('An agent changes the field just before the save', async (t) => {
  const page = await openFolder(t, TWO);
  await edit(page, 'a');
  await write(page, 'title', 'Mine');
  await page.put(TWO.replace('Title a', 'By the agent'));
  await leave(page);
  await until(async () => (await message(page, 'title')).match(/“By the agent”/), 'both titles');
  assert.deepEqual([(await records(page)).a.title, await value(page, 'title'), await page.bars()], ['By the agent', 'Mine', []]);
});

test('The agent deletes the bookmark', async (t) => {
  const page = await openFolder(t, TWO);
  await edit(page, 'a');
  await page.agent(TWO.replace('"Title a"', '"Title a","deleted":true'));
  const state = () => page.run('[lost.checkVisibility(), document.getElementById("f-title").disabled, document.getElementById("acts").checkVisibility()]');
  assert.deepEqual([await state(), await focused(page)], [[true, true, false], 'back']);
  await page.click('Geri ekle');
  await until2(page, 'a', (r) => !('deleted' in r), 'the return');
  await until(async () => (await focused(page)) === 'f-title', 'the focus in the form');
  assert.deepEqual(await state(), [false, false, true]);

  await page.agent(fileOf(bookmark('b')));
  assert.deepEqual(await state(), [true, true, false], 'also when the line is gone');
  await page.click('Geri ekle');
  await until(async () => (await short(page)).includes('a'), 'the bookmark in the list');
  assert.deepEqual([await state(), await value(page, 'title')], [[false, false, true], 'Title a']);
});

// Delete and restore

test('Delete a bookmark', async (t) => {
  const page = await openFolder(t, THREE);
  await edit(page, 'b');
  await page.clickAt('#remove');
  await until(async () => (await focused(page)) === 'https://c.example/', 'the focus on the next bookmark');
  assert.deepEqual([await short(page), (await records(page)).b.deleted, await formOpen(page)], [['a', 'c'], true, false]);
  assert.match(await toast(page), /Title b silindi/);
});

test('Restore a bookmark', async (t) => {
  const page = await openFolder(t, TWO + fileOf(bookmark('g', { folder: ['Home', 'Deep'], note: 'N', deleted: true }), bookmark('k', { deleted: true })));
  await page.click('Silinenler2');
  assert.deepEqual([await heading(page), await page.run('[...out.querySelectorAll("li")].map((li) => [...li.querySelectorAll("b, small, button")].map((e) => e.textContent))')],
    ['Silinenler', [['Title g', 'Home / Deep', 'Geri yükle'], ['Title k', 'Work', 'Geri yükle']]]);
  await page.run('sort.focus(); out.querySelector("button").focus()');
  await press(page, 'ArrowDown', 40);
  assert.equal(await page.run('document.activeElement.ariaLabel'), 'Geri yükle: Title k', 'the arrow keys move through the list');
  await press(page, 'ArrowUp', 38);
  await press(page, 'Enter', 13);
  await until(async () => (await page.run('document.activeElement.ariaLabel')) === 'Geri yükle: Title k', 'the focus on the next one');
  await says(page, /Title g geri yüklendi/);
  assert.deepEqual((await records(page)).g, bookmark('g', { folder: ['Home', 'Deep'], note: 'N' }));
  await page.open(['Home']);
  assert.deepEqual(await short(page), ['g']);
});

test('The last bookmark of a folder', async (t) => {
  const page = await openFolder(t, TWO + fileOf(bookmark('h', { folder: ['Home'] })));
  await page.open(['Home']);
  await edit(page, 'h');
  await page.clickAt('#remove');
  await until(async () => (await heading(page)) === 'Home 0', 'the empty folder');
  assert.deepEqual([await page.tree(), await focused(page), await saves(page)], [['Tümü 2', 'Home 0', 'Work 2'], 'q', 1]);
});

// Undo

test('Undo from the message', async (t) => {
  const page = await openFolder(t, THREE);
  await edit(page, 'b');
  await page.clickAt('#remove');
  await says(page, /silindi/);
  await page.click(UNDO);
  await until(async () => (await focused(page)) === 'https://b.example/', 'the focus on the bookmark');
  assert.deepEqual([await short(page), await fileText(page), await toast(page)], [['a', 'b', 'c'], THREE, 'Geri alındı']);
});

for (const [name, modifiers] of [['Ctrl', 2], ['Cmd', 4]]) {
  test(`Undo several changes by keyboard (${name})`, async (t) => {
    const page = await openFolder(t, TWO + fileOf({ id: 'f', folder: ['Home'] }));
    await page.open(['Work']);
    await edit(page, 'a');
    await write(page, 'title', 'New');
    await leave(page);
    await choose(page, 'f-folder', ['Home']);
    await until2(page, 'a', (r) => r.folder[0] === 'Home', 'the move');
    await page.run('document.getElementById("close").focus()');
    await undoKey(page, modifiers);
    await undoKey(page, modifiers);
    await until2(page, 'a', (r) => r.title === 'Title a', 'both undos');
    await settled(page);
    assert.deepEqual([(await records(page)).a, await short(page)], [bookmark('a'), ['a', 'b']]);
    await undoKey(page, modifiers);
    await says(page, /Geri alınacak bir şey yok/);
  });
}

test('An undo that follows the change at once waits for it', async (t) => {
  const page = await openFolder(t, TWO);
  await page.run('folder.slow = 200');
  await edit(page, 'a');
  await write(page, 'title', 'New');
  await press(page, 'Enter', 13);
  await page.run('document.getElementById("close").focus()');
  await undoKey(page);
  await settled(page);
  assert.deepEqual([await fileText(page), await value(page, 'title'), await message(page, 'title')], [TWO, 'Title a', '']);
});

test('Undo a new bookmark', async (t) => {
  const page = await openFolder(t, TWO);
  await page.click('Ekle');
  await enter(page, 'a-url', 'https://n.example/');
  await press(page, 'Enter', 13);
  await says(page, /eklendi/);
  await page.run('out.querySelector(".ic").focus()');
  await edit(page, 'n');
  await page.click(UNDO);
  await until(async () => (await fileText(page)) === TWO, 'the old file');
  await settled(page);
  assert.deepEqual([await formOpen(page), await short(page)], [false, ['a', 'b']]);
});

test('An agent changed the same field', async (t) => {
  const page = await openFolder(t, TWO);
  await edit(page, 'a');
  await write(page, 'title', 'Mine');
  await leave(page);
  await says(page, /kaydedildi/);
  await settled(page);
  const agent = (await fileText(page)).replace('Mine', 'By the agent');
  await page.put(agent);
  await page.click(UNDO);
  await says(page, /Geri alınmadı, çünkü dosyada sonradan değişmiş/);
  assert.equal(await fileText(page), agent);
});

test('An undo that leaves one of several records says so', async (t) => {
  const page = await openFolder(t, TWO);
  await page.open(['Work']);
  await page.clickAt('#rename');
  await enter(page, 'd-name', 'Job');
  await press(page, 'Enter', 13);
  await says(page, /Klasör güncellendi/);
  await settled(page);
  await page.put((await fileText(page)).replace('"Title b","folder":["Job"]', '"Title b","folder":["Else"]'));
  await page.click(UNDO);
  await says(page, /Geri alındı\. 1 kayıt dosyada sonradan değiştiği için kaldı/);
  assert.deepEqual([(await records(page)).a.folder, (await records(page)).b.folder], [['Work'], ['Else']]);
});

test('Undo while typing', async (t) => {
  const page = await openFolder(t, TWO);
  await edit(page, 'a');
  await write(page, 'title', 'New');
  await leave(page);
  await settled(page);
  const saved = await fileText(page);
  await write(page, 'note', 'typed');
  await undoKey(page);
  await settled(page);
  assert.deepEqual([await value(page, 'note'), await fileText(page)], ['', saved]);
  await undoKey(page);
  await settled(page);
  assert.deepEqual([await value(page, 'title'), await fileText(page)], ['New', saved], 'one key more takes nothing else back');
  await page.search('tit');
  await undoKey(page);
  await settled(page);
  assert.equal(await fileText(page), saved);
});

test('The undo of an import is one of the undos, and runs once', async (t) => {
  const page = await openFolder(t, TWO);
  await edit(page, 'a');
  await write(page, 'title', 'New');
  await leave(page);
  await settled(page);
  const before = await fileText(page);
  const add = async () => {
    await page.run(`(() => { const data = new DataTransfer(); data.items.add(new File([${JSON.stringify(exportOf(link('i'), link('j')))}], 'x.html')); file.files = data.files; file.onchange(); })()`);
    await until(() => page.run('dialog.open'), 'the summary');
  };
  await add();
  assert.equal(await toast(page), '', 'the message with the undo of the title is gone');
  await page.run('[...dialog.querySelectorAll("button")].find((b) => b.textContent === "Geri al").click()');
  await until(async () => (await page.run('dialog.innerText')).match(/geri alındı/), 'the undo in the summary');
  assert.equal(await fileText(page), before);
  await page.click('Tamam');
  await add();
  await page.click('Tamam');
  await page.run('sort.focus()');
  await undoKey(page);
  await until(async () => (await fileText(page)) === before, 'the undo of the import');
  await undoKey(page);
  await until(async () => (await fileText(page)) === TWO, 'then the undo of the title');
});

test('Another folder on the disk has no undo of the old one', async (t) => {
  const page = await openFolder(t, TWO);
  await edit(page, 'a');
  await write(page, 'title', 'New');
  await leave(page);
  await settled(page);
  assert.deepEqual(await page.run('[other.title, other.ariaLabel, other.textContent]'), ['Başka klasör seç. Açık klasör: “Yer imlerim”', 'Başka klasör seç. Açık klasör: “Yer imlerim”', 'Başka klasör seç']);
  await page.run(`window.old = folder; window.folder = Object.assign(Object.create(old), { name: 'İkinci', files: {} }); folder.put('bookmarks.jsonl', ${JSON.stringify(THREE)})`);
  await page.click('Başka klasör seç');
  await page.click('Başka klasör seç'); // in the dialog
  await until(async () => (await page.run('other.title')).includes('“İkinci”'), 'the other folder');
  assert.deepEqual([await formOpen(page), await toast(page)], [false, '']);
  await page.run('sort.focus()');
  await undoKey(page);
  await says(page, /Geri alınacak bir şey yok/);
  assert.equal(await fileText(page), THREE);
});

// Change the folders

const DEEP = fileOf(bookmark('w'), bookmark('c', { folder: ['Work', 'CI/CD'] }), bookmark('g', { deleted: true }), bookmark('h', { folder: ['Home'] }), { id: 'f', folder: ['Travel'] });

test('A new folder, and a slash in a new name', async (t) => {
  const page = await openFolder(t, DEEP);
  await page.open(['Travel']);
  await page.clickAt('#new-folder');
  assert.deepEqual([await focused(page), await page.run('document.getElementById("d-parent").value')], ['d-name', '["Travel"]']);
  await press(page, 'Enter', 13);
  assert.match(await page.run('document.getElementById("folder-dialog").innerText'), /Klasöre bir ad ver/);
  await page.type('Plans');
  await press(page, 'Enter', 13);
  await until(async () => (await heading(page)) === 'Travel / Plans 0', 'the new folder');
  assert.equal(await page.run('document.activeElement.title'), 'Plans');
  await page.click('Yeni klasör');
  await page.type('CI/CD');
  await choose(page, 'd-parent', []);
  await page.run('document.getElementById("folder-dialog").querySelector(".go").click()');
  await until(async () => (await heading(page)) === 'CI/CD 0', 'one folder with a slash');
  assert.deepEqual(await page.tree(), ['Tümü 3', 'CI/CD 0', 'Home 1', 'Travel 0', '- Plans 0', 'Work 2', '- CI/CD 1']);
  await page.click(UNDO);
  await until(async () => !(await page.tree()).includes('CI/CD 0'), 'the undo');
});

test('Rename a folder, and restore into it', async (t) => {
  const page = await openFolder(t, DEEP);
  await page.open(['Work', 'CI/CD']);
  await page.open(['Work']);
  await edit(page, 'w');
  const colours = () => page.run('Object.fromEntries([...document.querySelectorAll(".node")].map((n) => [n.querySelector("b").textContent, n.style.getPropertyValue("--c")]))');
  const before = await colours();
  await page.clickAt('#rename');
  await enter(page, 'd-name', 'hôme');
  await press(page, 'Enter', 13);
  await until(async () => (await page.run('document.getElementById("folder-dialog").innerText')).match(/“Home” klasörü zaten var/), 'the folder that exists');
  assert.equal(await fileText(page), DEEP);
  await enter(page, 'd-name', 'Job');
  await press(page, 'Enter', 13);
  await until(async () => (await heading(page)) === 'Job 2', 'the new name');
  assert.deepEqual([await fileText(page), await saves(page)], [DEEP.replaceAll('"Work"', '"Job"'), 1]);
  const after = await colours();
  assert.deepEqual([after.Job, after.Home], [before.Work, before.Home]);
  assert.deepEqual([await page.run('document.getElementById("f-folder").value'), await message(page, 'folder')], ['["Job"]', ''], 'the form follows');
  await page.run('bin.click(); out.querySelector("button").click()');
  await until2(page, 'g', (r) => !r.deleted && r.folder[0] === 'Job', 'the bookmark in the renamed folder');
});

test('Move a folder', async (t) => {
  const page = await openFolder(t, DEEP);
  await page.open(['Work', 'CI/CD']);
  await page.clickAt('#rename');
  assert.ok(!(await page.run('[...document.getElementById("d-parent").options].map((o) => o.value)')).includes('["Work","CI/CD"]'));
  await choose(page, 'd-parent', []);
  await page.run('document.getElementById("folder-dialog").querySelector(".go").click()');
  await until(async () => (await heading(page)) === 'CI/CD 1', 'the folder at the top');
  assert.deepEqual(await page.tree(), ['Tümü 3', 'CI/CD 1', 'Home 1', 'Travel 0', 'Work 1']);
  await page.click(UNDO);
  await until(async () => (await heading(page)) === 'Work / CI/CD 1', 'the old place');
  assert.equal(await fileText(page), DEEP);
});

test('Delete a folder, and a folder with bookmarks', async (t) => {
  const text = fileOf(bookmark('w'), { id: 'f', folder: ['Travel', 'Plans', 'Deep'] });
  const page = await openFolder(t, text);
  const offered = () => page.run('document.getElementById("remove-folder").checkVisibility()');
  assert.equal(await offered(), false);
  await page.open(['Work']);
  assert.equal(await offered(), false);
  await page.open(['Travel']);
  await page.open(['Travel', 'Plans']);
  assert.equal(await offered(), true);
  await page.clickAt('#remove-folder');
  await until(async () => (await heading(page)) === 'Travel 0', 'the folder above');
  assert.deepEqual([await page.tree(), await page.run('document.activeElement.title')], [['Tümü 1', 'Travel 0', 'Work 1'], 'Travel']);
  await page.click(UNDO);
  await until(async () => (await heading(page)) === 'Travel / Plans 0', 'the folder again');
  assert.equal(await fileText(page), text);
});

// Keyboard and narrow screens of the form

test('Open and close the form by keyboard', async (t) => {
  const page = await openFolder(t, TWO);
  await page.search('title');
  await press(page, 'ArrowDown', 40);
  await press(page, 'ArrowDown', 40);
  for (const [key, code] of [['F2', 113], ['ArrowRight', 39]]) {
    await press(page, key, code);
    assert.deepEqual([await focused(page), await value(page, 'title')], ['f-title', 'Title b'], key);
    await press(page, 'Escape', 27);
    assert.deepEqual([await formOpen(page), await focused(page), await page.run('q.value')], [false, 'https://b.example/', 'title'], key);
  }
});

test('The form on a narrow screen', async (t) => {
  const page = await openFolder(t, TWO);
  for (const width of [360, 900]) {
    await page.call('Emulation.setDeviceMetricsOverride', { width, height: 700, deviceScaleFactor: 1, mobile: false });
    await edit(page, 'a');
    const box = await page.run('(({ left, right }) => [left, right])(form.getBoundingClientRect())');
    assert.deepEqual(box, width === 360 ? [8, 352] : [528, 888]);
    const stops = [];
    for (let i = 0; i < 9; i++) { stops.push(await focused(page)); await press(page, 'Tab', 9); }
    assert.deepEqual(stops, ['f-title', 'f-url', 'f-folder', 'f-tags', 'f-note', 'https://a.example/', 'copy', 'remove', 'close']);
    assert.equal(await focused(page), 'f-title', 'the Tab key goes around');
    await page.run('document.getElementById("close").focus()');
    await page.call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: 8 });
    assert.equal(await focused(page), 'remove');
    await press(page, 'Escape', 27);
    assert.deepEqual([await formOpen(page), await focused(page)], [false, 'https://a.example/']);
  }
});

const LONG = 'x'.repeat(300);
const show = {
  form: async (page) => { await edit(page, 'a'); await write(page, 'url', 'example'); await leave(page); },
  choice: async (page) => { await write(page, 'title', 'Mine'); await page.agent((await fileText(page)).replace('Title a', LONG)); },
  lost: async (page) => { await page.agent((await fileText(page)).replace(LONG, `${LONG}","deleted":true,"x":"`));
    assert.equal(await page.run('[...form.querySelectorAll(".msg button")].some((b) => b.checkVisibility())'), false, 'no dead button'); },
  add: async (page) => { await page.run('document.getElementById("close").click(); add.click()'); await press(page, 'Enter', 13); },
  folder: async (page) => { await choose(page, 'a-folder', '+'); await press(page, 'Enter', 13); },
  bin: async (page) => { await page.run('document.querySelectorAll("dialog[open]").forEach((d) => d.close()); bin.click()'); },
  message: async (page) => { await page.run('out.querySelector("button").click()'); await says(page, /geri yüklendi/); },
};
const ROOT = { add: 'document.getElementById("add-dialog")', folder: 'document.getElementById("folder-dialog")', message: 'document.body' };

test('The form, the dialogs, and the messages have enough contrast and room', async (t) => {
  const page = await openFolder(t, TWO + fileOf(bookmark('g', { title: LONG, folder: [LONG], deleted: true })));
  await page.narrow();
  for (const [name, action] of Object.entries(show)) {
    await action(page);
    const root = ROOT[name] ?? (name === 'bin' ? 'list' : 'form'), seen = new Set();
    for (const scheme of ['light', 'dark']) {
      await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
      const { text, control, panel } = await page.run(contrast(root));
      t.diagnostic(`${name}, ${scheme}: text ${text.toFixed(2)}, control ${control.toFixed(2)}`);
      assert.ok(text >= 4.5 && control >= 3, `${name}, ${scheme}: ${text} ${control}`);
      seen.add(panel);
    }
    assert.equal(seen.size, 2, 'both themes were measured');
    assert.deepEqual(await page.run(`[document.documentElement, list, out, form, toast, ${root}].map((e) => e.scrollWidth - e.clientWidth)`), [0, 0, 0, 0, 0, 0], name);
    const small = await page.run(`[...${root}.querySelectorAll('button, input, select, textarea, summary, a')].filter((e) => e.checkVisibility({ visibilityProperty: true }))
      .map((e) => [e.id || e.title || e.textContent, e.getBoundingClientRect()]).filter(([, r]) => r.height < 44 || r.width < 44).map(([n, r]) => [n, r.width, r.height])`);
    assert.deepEqual(small, [], name);
  }
});

// No write access, no change

test('Read access only', async (t) => {
  const page = await openFolder(t, TWO + fileOf({ id: 'f', folder: ['Home'] }, bookmark('g', { deleted: true })), { setup: 'folder.permission.readwrite = "denied";' });
  const buttons = () => page.run('[...document.querySelectorAll("button:not(#tree .node button)")].filter((b) => b.checkVisibility()).map((b) => b.title || b.textContent)');
  const calm = ['Silinenler', 'Başka klasör seç. Açık klasör: “Yer imlerim”', 'Yeniden dene'];
  assert.deepEqual(await buttons(), calm);
  await page.open(['Home']);
  assert.deepEqual(await buttons(), calm);
  await page.open(['Work']);
  await page.run('out.querySelector("a").focus()');
  await press(page, 'F2', 113);
  await press(page, 'ArrowRight', 39);
  await undoKey(page);
  assert.deepEqual([await formOpen(page), await toast(page)], [false, '']);
  await page.run('bin.click()');
  assert.deepEqual([await buttons(), await page.run('out.textContent')], [calm, 'TTitle gWork']);
  assert.deepEqual(await page.run('folder.writes'), []);
});

test('The form closes when the access ends', async (t) => {
  const page = await openFolder(t, TWO);
  await edit(page, 'a');
  await page.run('folder.writeError = "NotAllowedError"; folder.permission.readwrite = "denied"');
  await write(page, 'title', 'Mine');
  await leave(page);
  await until(async () => !(await formOpen(page)), 'the end of the form');
  await says(page, /Başlık kaydedilmedi: “Mine”/);
  assert.deepEqual([await page.bars(), await page.run('document.getElementById("add").checkVisibility()'), await page.run('document.querySelector("main").inert')], [['read-only'], false, false]);
});

// Many bookmarks

test('A field saves quickly in a list of 5000 bookmarks', async (t) => {
  const page = await openApp(t, { setup: PRIVATE });
  await page.run(`privateFile(${JSON.stringify(MANY)})`);
  await page.click('Klasör seç');
  await page.see('list');
  await page.run('out.querySelector(".ic").click()');
  await write(page, 'note', 'Mine');
  const time = await page.run(`(async () => { const start = performance.now(); document.getElementById('f-title').focus(); await App.save(() => ({ status: 'unchanged' })); return performance.now() - start; })()`);
  t.diagnostic(`the save of a field and the new list took ${Math.round(time)} ms`);
  assert.ok(time < 1000, `${time} ms`);
});
