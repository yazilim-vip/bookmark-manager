// The page over the local program, in headless Chrome. A stand-in with folders in memory takes the place of the program.
// Each test has the name of its scenario in the spec of local-program or bookmark-store.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { load } from './load.mjs';
import { APP, bookmark, contrast, fileOf, heading, http, openApp, openFolder, press, PRIVATE, TWO, until } from './page.mjs';
import { CONFIG, HOME, startProgram } from './program-stand-in.mjs';

const { Turkish: T, AGENT_RULES } = load(['texts', 'rules'], ['Turkish', 'AGENT_RULES']);
const get = (id) => `document.getElementById('${id}')`;
const OTHER = '/home/me/Documents/Bookmarks', THREE = fileOf(bookmark('x'), bookmark('y'), bookmark('z', { folder: ['Home'] }));
const NO_PICKER = 'delete window.showDirectoryPicker; delete Window.prototype.showDirectoryPicker;';
const LOOK = 'document.dispatchEvent(new Event("visibilitychange"))';

async function openProgram(t, options = {}, setup = '') {
  const program = await startProgram(t, { text: TWO, ...options });
  return { program, page: await openApp(t, { url: program.url, setup }) };
}
const dialog = (page) => page.run(`${get('place-dialog')}.open ? ${get('place-dialog')}.innerText : null`);
const says = (page, text) => until(async () => (await dialog(page))?.includes(text), `the dialog with ${text}`);
const shows = (page, text) => until(async () => (await page.text()).includes(text), `the page with ${text}`);
const hasBar = (page, name) => until(async () => (await page.bars()).includes(name), `the notice ${name}`);
const noBar = (page, name) => until(async () => !(await page.bars()).includes(name), `the end of the notice ${name}`);
const lists = (page, ...ids) => until(async () => (await page.titles()).join() === ids.map((id) => `Title ${id}`).join(), `the bookmarks ${ids}`);
const enter = async (page, id, text) => { await page.run(`${get(id)}.focus(); ${get(id)}.select()`); await page.type(text); };
// The user gives the path of another folder.
async function give(page, path) {
  if (await dialog(page) === null) await page.click(T.chooseOther);
  await enter(page, 'p-path', path);
  await page.click(T.place.change);
}
const edit = (page, id) => page.run(`[...out.querySelectorAll('li')].find((li) => li.querySelector('a').href === 'https://${id}.example/').querySelector('.ic').click()`);
async function retitle(page, title) {
  await enter(page, 'f-title', title);
  await press(page, 'Tab', 9);
}
const add = async (page, url) => {
  await page.click(T.edit.add);
  await enter(page, 'a-url', url);
};

// One program knows the bookmark folder

test('The first start', async (t) => {
  const { program, page } = await openProgram(t);
  assert.deepEqual([await page.screen(), await page.titles(), await page.bars()], ['list', ['Title a', 'Title b'], []]);
  assert.ok(!program.log.some((line) => line.startsWith('PUT')), 'the start changes nothing');
  await add(page, 'https://new.example/');
  await page.run(`${get('add-dialog')}.querySelector('.go').click()`);
  await until(async () => (await page.titles()).includes('new.example'), 'the new bookmark');
  assert.ok(program.text().startsWith(TWO));
  await page.click(T.edit.undo);
  await until(() => program.text() === TWO, 'the undo');
  program.put(THREE);
  await lists(page, 'z', 'x', 'y');
});

test('Another browser', async (t) => {
  const { program, page } = await openProgram(t, {}, NO_PICKER);
  assert.deepEqual([await page.screen(), await page.titles()], ['list', ['Title a', 'Title b']]);
  await edit(page, 'a');
  await retitle(page, 'New');
  await until(() => program.text() === TWO.replace('Title a', 'New'), 'the change');
});

test('The program is not running', async (t) => {
  const { program, page } = await openProgram(t);
  await page.run('window.isSame = true');
  await edit(page, 'a');
  await enter(page, 'f-title', 'Mine');
  await program.stop();
  await hasBar(page, 'down');
  assert.match(await page.text(), /Uygulama, programına ulaşamıyor\. Hiçbir şey kaydedilmiyor\./);
  await press(page, 'Tab', 9);
  await shows(page, T.form.failed);
  assert.deepEqual([program.text(), await page.run(`${get('f-title')}.value`)], [TWO, 'Mine']);

  // The page does not go away for another language, because it could not come back.
  await page.run(`(([select]) => { select.value = 'en'; select.dispatchEvent(new Event('change')); })([...document.querySelectorAll('.lang select')].filter((e) => e.checkVisibility()))`);
  await until(() => page.run(`toast.textContent.includes(${JSON.stringify(T.program.noReload)})`), 'the message');

  const { value } = program;
  await program.start();
  assert.notEqual(program.value, value);
  await noBar(page, 'down');
  assert.deepEqual([await page.run('isSame'), await page.run(`${get('f-title')}.value`), program.text()], [true, 'Mine', TWO]);
  await page.run(`${get('f-title')}.focus()`);
  await press(page, 'Tab', 9);
  await until(() => program.text() === TWO.replace('Title a', 'Mine'), 'the save after the new start');
  await until(async () => !(await page.bars()).length, 'the end of all notices');

  // A new start between two looks has only a new value.
  await program.restart();
  await add(page, 'https://new.example/');
  await page.run(`${get('add-dialog')}.querySelector('.go').click()`);
  await until(() => program.text().includes('https://new.example/'), 'the save with the new value');
});

test('The program is not running, and a new bookmark waits in its dialog', async (t) => {
  const { program, page } = await openProgram(t);
  await add(page, 'https://new.example/');
  await program.stop();
  const save = `${get('add-dialog')}.querySelector('.go').click()`;
  await page.run(save);
  await until(() => page.run(`${get('add-dialog')}.innerText.includes(${JSON.stringify(T.program.notSaved.down)})`), 'the reason');
  assert.equal(await page.run(`${get('a-url')}.value`), 'https://new.example/');
  await program.start();
  await page.run(save);
  await until(() => program.text().includes('https://new.example/'), 'the save');
});

test('The program does not answer at the start of the page', async (t) => {
  const { page } = await openProgram(t, {}, 'window.works = fetch; window.fetch = async () => { throw new TypeError("no"); };');
  assert.equal(await page.screen(), 'down');
  await page.click(T.retry);
  await sleep(200);
  assert.equal(await page.screen(), 'down');
  await page.run('fetch = works');
  await page.see('list');
  assert.deepEqual(await page.titles(), ['Title a', 'Title b']);
});

test('The version changed with a new start', async (t) => {
  const { program, page } = await openProgram(t);
  await program.restart({ version: '99.0.0\n' });
  await hasBar(page, 'outdated');
  assert.deepEqual([await page.titles(), await page.bars()], [['Title a', 'Title b'], ['outdated']], 'the page works until then');
  await page.run('window.old = true');
  await page.click(T.program.outdated.load);
  await until(() => page.run('!window.old && !list.hidden').catch(() => false), 'the new page');
  assert.deepEqual(await page.bars(), []);
});

test('The config is missing', async (t) => {
  const { program, page } = await openProgram(t, {});
  program.config = CONFIG;
  await page.see('config');
  assert.ok((await page.text()).includes(CONFIG));
  assert.deepEqual(await page.buttons(), [T.retry]);
  await page.load('');
  assert.equal(await page.screen(), 'config', 'at the start of the page');
  program.config = null;
  await page.click(T.retry);
  await page.see('list');
  assert.equal(program.text(), TWO);
});

// The user changes the folder in the app

test('A folder with bookmarks', async (t) => {
  const { program, page } = await openProgram(t, { folders: { [OTHER]: { bytes: Buffer.from(THREE), rules: 'own' } } });
  await edit(page, 'a');
  await retitle(page, 'New');
  await until(() => program.text().includes('"New"'), 'a change with an undo');
  const old = program.text();
  await page.run('navigator.clipboard.writeText = async (text) => { window.copied = text; }');
  await page.click(T.chooseOther);
  await says(page, HOME);
  await page.click(T.place.copyPath);
  await says(page, T.place.copied);
  assert.equal(await page.run('copied'), HOME, 'the full path');

  await give(page, `"${OTHER}"`);
  await lists(page, 'z', 'x', 'y');
  assert.deepEqual([program.folder, program.text(HOME), program.text(OTHER), await dialog(page)], [OTHER, old, THREE, null]);
  await until(() => page.run(`toast.textContent.includes(${JSON.stringify(T.place.changed)})`), 'the message');
  assert.ok((await page.run('other.title')).includes(OTHER));
  await page.run('document.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true }))');
  await until(() => page.run(`toast.textContent.includes(${JSON.stringify(T.edit.nothingToUndo)})`), 'no undo of the old folder');
  assert.deepEqual([program.text(HOME), program.text(OTHER)], [old, THREE]);
});

test('A folder without bookmarks', async (t) => {
  const { program, page } = await openProgram(t, { folders: { [OTHER]: {} } });
  await give(page, OTHER);
  await says(page, T.place.empty.title);
  const text = await dialog(page);
  assert.ok(text.includes(OTHER) && text.includes(HOME), 'the new and the old place');
  assert.deepEqual([program.folder, program.folders[OTHER].bytes], [HOME, undefined], 'nothing changed before the answer');
  await page.click(T.place.empty.back);
  assert.equal(await page.run(`${get('p-path')}.value`), OTHER);
  await page.click(T.place.change);
  await says(page, T.place.empty.title);
  await page.click(T.place.empty.start);
  await until(async () => (await heading(page)) === `${T.all} 0`, 'the empty list');
  assert.deepEqual([program.folder, program.text(), program.text(HOME)], [OTHER, '', TWO]);
});

test('A folder that cannot be used', async (t) => {
  const { program, page } = await openProgram(t, { folders: {
    '/file': { isFile: true }, '/closed': { canWrite: false }, '/app': { isApp: true }, '/linked': { link: 'bookmarks.jsonl' }, '/late': {} } });
  const { errors, noPath } = T.place;
  await page.click(T.chooseOther);
  await page.click(T.place.change);
  await says(page, noPath);
  for (const [path, code] of [['Documents', 'relative'], ['/none', 'missing'], ['/file', 'not-a-folder'], ['/closed', 'not-writable'], ['/app', 'app'], ['/linked', 'link']]) {
    await give(page, path);
    await says(page, errors[code](path));
    assert.deepEqual(await page.run(`[document.activeElement.id, ${get('p-path')}.value, ${get('p-path')}.ariaInvalid]`), ['p-path', path, 'true']);
  }
  program.refuse('PUT', '/api/folder', 500, 'config', { path: CONFIG });
  await give(page, OTHER);
  await says(page, errors.config(CONFIG));
  program.refuse('PUT', '/api/folder', 500, 'something');
  await give(page, OTHER);
  await says(page, errors.failed());

  // The folder can become a wrong one while the dialog asks.
  await give(page, '/late');
  await says(page, T.place.empty.title);
  delete program.folders['/late'];
  await page.click(T.place.empty.start);
  await says(page, errors.missing('/late'));

  await program.stop();
  await give(page, OTHER);
  await says(page, errors.down());
  await program.start();
  await press(page, 'Escape', 27);
  await noBar(page, 'down');
  assert.deepEqual([program.folder, program.text(), await page.titles()], [HOME, TWO, ['Title a', 'Title b']]);
});

test('Two open pages', async (t) => {
  const { program, page: first } = await openProgram(t, { folders: { [OTHER]: { bytes: Buffer.from(THREE), rules: 'own' } } });
  // The second page does not look at the file by itself, so its save is the first request after the change.
  const second = await openApp(t, { url: program.url, setup: 'window.setInterval = () => 0;' });
  await edit(second, 'a');
  await retitle(second, 'New');
  await until(() => program.text().includes('"New"'), 'a change with an undo');
  const old = program.text();
  await add(second, 'https://new.example/');
  await give(first, OTHER);
  await lists(first, 'z', 'x', 'y');

  await second.run(`${get('add-dialog')}.querySelector('.go').click()`);
  await hasBar(second, 'moved');
  await lists(second, 'z', 'x', 'y');
  assert.deepEqual([program.text(HOME), program.text(OTHER)], [old, THREE], 'nothing is saved');
  assert.ok((await second.text()).includes(OTHER));
  assert.ok(await second.run(`${get('add-dialog')}.open && ${get('add-dialog')}.innerText.includes(${JSON.stringify(T.program.notSaved.moved)})`), 'the dialog says why');
  assert.deepEqual(await second.run(`[${get('a-url')}.value, [...${get('a-folder')}.options].some((o) => o.value === '["Home"]')]`), ['https://new.example/', true], 'the text stays, with the new folders');
  await second.run(`${get('add-dialog')}.querySelector('.go').click()`);
  await until(() => program.text(OTHER).includes('https://new.example/'), 'the save into the folder that the page shows now');
  await second.click(T.edit.undo);
  await until(() => program.text(OTHER) === THREE, 'the undo');
  await second.run('document.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true }))');
  await until(() => second.run(`toast.textContent.includes(${JSON.stringify(T.edit.nothingToUndo)})`), 'no undo of the old folder');
  await second.click(T.program.moved.close);
  assert.deepEqual([await second.bars(), program.text(HOME)], [[], old]);

  // An open form says which text goes away with it.
  await edit(first, 'x');
  await enter(first, 'f-title', 'Lost');
  await give(second, HOME);
  await until(() => first.run(`toast.textContent.includes(${JSON.stringify(T.form.dropped(T.fields.title, 'Lost'))})`), 'the text that is not saved');
  await hasBar(first, 'moved');
  assert.deepEqual([program.text(HOME), program.text(OTHER), await first.titles()], [old, THREE, ['New', 'Title b']]);
});

test('A link in place of the file', async (t) => {
  const { program, page } = await openProgram(t);
  program.folders[HOME].link = 'bookmarks.jsonl';
  await page.see('link');
  const text = await page.text();
  assert.ok(text.includes(HOME) && text.includes('bookmarks.jsonl'));
  assert.deepEqual(await page.buttons(), [T.retry, T.chooseOther]);
  await page.load('');
  assert.equal(await page.screen(), 'link', 'at the start of the page');
  assert.equal(program.text(), TWO);
  program.folders[HOME].link = null;
  await page.click(T.retry);
  await page.see('list');
});

test('The folder disappears', async (t) => {
  const { program, page } = await openProgram(t, { folders: { '/new': {}, [OTHER]: { bytes: Buffer.from(THREE), rules: 'own' } } });
  delete program.folders[HOME];
  await page.see('gone');
  assert.ok((await page.text()).includes(HOME));
  await page.load('');
  assert.equal(await page.screen(), 'gone', 'at the start of the page');
  assert.deepEqual([program.folders[HOME], program.log.some((line) => line.startsWith('PUT'))], [undefined, false], 'nothing is created');
  await page.run('[...full.querySelectorAll("button")].at(-1).focus()');
  await page.click(T.chooseOther);
  await page.click(T.place.close);
  assert.equal(await page.run('document.activeElement.textContent'), T.chooseOther, 'the focus returns to the button');
  await give(page, '/new');
  await says(page, T.place.empty.title);
  assert.ok(!(await dialog(page)).includes(HOME), 'no old bookmarks are there any more');
  await page.click(T.place.empty.back);
  await give(page, OTHER);
  await page.see('list');
  await lists(page, 'z', 'x', 'y');
});

test('The bookmark file is missing', async (t) => {
  const { program, page } = await openProgram(t);
  delete program.folders[HOME].bytes;
  await hasBar(page, 'unreadable');
  assert.deepEqual(await page.titles(), ['Title a', 'Title b'], 'the open list stays');
  await page.load('');
  assert.equal(await page.screen(), 'noFile');
  assert.equal(program.folders[HOME].bytes, undefined, 'nothing is created');
  await page.click(T.program.startEmpty);
  await page.see('list');
  assert.equal(program.text(), '');
});

test('The program may not read the file', async (t) => {
  const { program, page } = await openProgram(t);
  program.folders[HOME].isLocked = true;
  await hasBar(page, 'unreadable');
  assert.ok((await page.text()).includes(HOME));
  await page.load('');
  assert.equal(await page.screen(), 'unreadable');
  assert.ok((await page.text()).includes(HOME));
  program.folders[HOME].isLocked = false;
  await page.click(T.retry);
  await page.see('list');
});

test('In a container', async (t) => {
  const place = '/Users/me/Bookmarks';
  const { program, page } = await openProgram(t, { place });
  await page.run('navigator.clipboard.writeText = async (text) => { window.copied = text; }');
  await page.click(T.chooseOther);
  await says(page, place);
  assert.ok(!(await dialog(page)).includes('/data'));
  assert.equal(await page.run(get('p-path')), null, 'no field');
  await page.click(T.place.copyText);
  assert.equal(await until(() => page.run('window.copied'), 'the copy'), T.place.forContainer);
  await page.click(T.place.close);

  // Another container with another folder. Inside of it, the folder has the same name.
  await edit(page, 'a');
  await enter(page, 'f-title', 'Mine');
  await program.stop();
  program.put(THREE);
  await program.start({ place: '/Users/me/Other' });
  await press(page, 'Tab', 9);
  await hasBar(page, 'moved');
  assert.deepEqual([program.text(), await page.titles()], [THREE, ['Title z', 'Title x', 'Title y']], 'the text for the old folder is not saved');
  assert.ok((await page.text()).includes('/Users/me/Other'));
});

test('A container without a folder', async (t) => {
  const program = await startProgram(t, { isMounted: false });
  const page = await openFolder(t, TWO, { url: program.url });
  assert.deepEqual([await page.titles(), program.text()], [['Title a', 'Title b'], '']);
  assert.equal(await page.run('fetch("version.txt").then(() => "sent", () => "blocked")'), 'blocked');
  await page.run('violations.length = 0');
  assert.deepEqual(program.log.filter((line) => line.includes('/api/') || line.includes('version')), []);
});

// A user of an older version finds the bookmarks

test('The same address as before', async (t) => {
  const program = await startProgram(t, { isMounted: false });
  const page = await openApp(t, { url: program.url, setup: PRIVATE });
  await page.run(`privateFile(${JSON.stringify(THREE)})`);
  await page.click(T.choose);
  await page.see('list');

  await program.restart({ isMounted: true, folders: { ...program.folders, [OTHER]: { bytes: Buffer.from(THREE), rules: 'own' } } });
  await page.load('');
  await hasBar(page, 'remembered');
  assert.ok((await page.text()).includes(T.program.remembered.title('Yer imlerim')));
  assert.deepEqual(await page.titles(), []);
  await page.run(`document.querySelector('[data-bar=remembered] button').click()`);
  await enter(page, 'p-path', OTHER);
  await page.click(T.place.change);
  await lists(page, 'z', 'x', 'y');
  assert.deepEqual([program.chosen, await page.bars()], [true, []]);
  await page.load('');
  assert.deepEqual(await page.bars(), [], 'at the next start');

  // The user can also stay, and a container only knows it until the next start of the page.
  Object.assign(program, { folder: HOME, chosen: false });
  await page.load('');
  await hasBar(page, 'remembered');
  await page.click(T.program.remembered.keep);
  await noBar(page, 'remembered');
  assert.deepEqual([program.folder, program.chosen], [HOME, true]);
  Object.assign(program, { chosen: false, place: '/Users/me/New' });
  await page.load('');
  await page.click(T.program.remembered.keep);
  await noBar(page, 'remembered');
  program.place = '/Users/me/Yer imlerim';
  await page.load('');
  assert.deepEqual(await page.bars(), [], 'the container has the old folder');
});

// Changes at the same time lose nothing

test('Another program writes the file', async (t) => {
  const { program, page } = await openProgram(t);
  program.beforeSave = () => { program.beforeSave = null; program.put(TWO + fileOf(bookmark('c'))); };
  await edit(page, 'a');
  await retitle(page, 'New');
  await until(() => program.text() === TWO.replace('Title a', 'New') + fileOf(bookmark('c')), 'both changes');
  assert.equal(program.log.filter((line) => line === 'PUT /api/bookmarks').length, 2);

  // A file that never rests is not saved.
  let n = 0;
  program.beforeSave = () => program.put(TWO + fileOf(bookmark(`n${++n}`)));
  assert.equal(await page.run('App.save((text) => Format.add(text, [{ url: "https://n.example/" }])).then((r) => r.status)'), 'failed');
  assert.deepEqual([n, program.text().includes('https://n.example/')], [5, false]);
});

test('Another program holds the file', async (t) => {
  const { program, page } = await openProgram(t);
  await edit(page, 'a');
  for (const [status, code, reason] of [[503, 'busy', T.program.notSaved.busy], [413, 'too-large', T.program.notSaved['too-large']], [500, 'not-saved', T.notSaved.failed]]) {
    program.refuse('PUT', '/api/bookmarks', status, code);
    assert.equal(await page.run('App.save((text) => Format.add(text, [{ url: "https://n.example/" }])).then((r) => r.status)'), 'failed');
    assert.ok((await page.text()).includes(`${T.notSaved.title} ${reason}`), code);
    assert.equal(program.text(), TWO);
  }
  await retitle(page, 'New');
  await until(async () => !(await page.bars()).length, 'the next save');
});

test('A line that is not UTF-8', async (t) => {
  const latin = Buffer.concat([Buffer.from('{"url":"https://l.example/","title":"'), Buffer.from([0xfe, 0xf0, 0xe7]), Buffer.from('"}\n')]);
  const { program, page } = await openProgram(t);
  program.put(Buffer.concat([latin, Buffer.from(TWO)]));
  await hasBar(page, 'broken');
  await edit(page, 'a');
  await retitle(page, 'Çöp');
  await until(() => program.text().includes('Çöp'), 'the change');
  assert.deepEqual(program.folders[HOME].bytes, Buffer.concat([latin, Buffer.from(TWO.replace('Title a', 'Çöp'))]));
});

// The bookmark store

test('An empty folder', async (t) => {
  const { page } = await openProgram(t, { text: '' });
  assert.deepEqual([await page.screen(), await page.bars()], ['list', []]);
  assert.ok((await page.text()).includes(T.empty.title));
});

test('Without the local program', async (t) => {
  for (const url of [http, new URL('index.html', APP).href]) {
    const page = await openFolder(t, TWO, { url, isTold: false });
    assert.deepEqual(await page.bars(), ['agent']);
    assert.ok((await page.text()).includes(T.newPlace.title));
    await page.run('navigator.clipboard.writeText = async (text) => { window.copied = text; }');
    await page.click(T.newPlace.show);
    await says(page, '“Yer imlerim”');
    await page.click(T.place.copyText);
    const text = await until(() => page.run('window.copied'), 'the copy');
    assert.ok(text.includes('<klasörün yolu>') && text.includes('AGENTS.md'), 'a text with a place for the path');
    await page.run('navigator.clipboard.writeText = async () => { throw new Error("no"); }');
    await page.click(T.place.copyText);
    await says(page, T.place.notCopied);
    await page.click(T.place.close);
    assert.deepEqual([await page.bars(), await page.run('localStorage.length')], [[], 0], 'the user saw it, and nothing is stored');

    await page.click(T.chooseOther);
    assert.equal(await dialog(page).then((shown) => shown.includes(T.place.notFound)), true);
    await page.run(`window.old = folder; window.folder = Object.assign(Object.create(old), { name: 'İkinci', files: {} }); folder.put('bookmarks.jsonl', ${JSON.stringify(THREE)})`);
    await page.click(T.chooseOther);
    await lists(page, 'z', 'x', 'y');
    assert.deepEqual(await page.bars(), ['agent'], 'the next choice says it again');
  }
});

test('Read access only', async (t) => {
  const { program, page } = await openProgram(t, { folders: { [HOME]: { bytes: Buffer.from(TWO), rules: 'own', canWrite: false } } });
  assert.deepEqual([await page.titles(), await page.bars()], [['Title a', 'Title b'], ['read-only']]);
  assert.ok((await page.text()).includes(T.program.readOnly(HOME)));
  program.put(THREE);
  await lists(page, 'z', 'x', 'y');
  program.folders[HOME].canWrite = true;
  await page.click(T.retry);
  await noBar(page, 'read-only');
  assert.equal(await page.run('add.checkVisibility()'), true);
});

test('The folder has an AGENTS.md of its own', async (t) => {
  const { page } = await openProgram(t, { folders: { [HOME]: { bytes: Buffer.from(TWO), rules: 'foreign' } } });
  assert.deepEqual(await page.bars(), ['foreign-rules']);
});

test('The app remembers the folder in the program, and nothing in the browser', async (t) => {
  const { page } = await openProgram(t);
  assert.deepEqual(await page.run('indexedDB.databases().then((all) => [all.length, localStorage.length, sessionStorage.length])'), [0, 0, 0]);
});

test('Use without a request', async (t) => {
  const { program, page } = await openProgram(t);
  program.put(THREE);
  await lists(page, 'z', 'x', 'y');
  assert.ok(page.requests.every((address) => address.startsWith(program.url)), 'only to the program');
  assert.ok(page.requests.includes(`${program.url}api/bookmarks`), 'the test sees the requests');
});

test('Markup in a title', async (t) => {
  const markup = '<img src=x onerror=alert(1)>', path = `/home/${markup}`;
  const { page } = await openProgram(t, { text: fileOf(bookmark('a', { title: markup })), folders: { [path]: {} } });
  assert.deepEqual(await page.titles(), [markup]);
  await give(page, path);
  await says(page, path);
  assert.equal(await page.run('document.querySelectorAll("img").length'), 0);
});

test('Another web server', async (t) => {
  const page = await openFolder(t, TWO);
  await page.run(LOOK);
  await page.run('App.save((text) => Format.add(text, [{ url: "https://n.example/" }]))');
  assert.ok(!page.requests.some((address) => /api|version/.test(address)), 'no request in the background');
});

test('The rules name the tools of the program', () => {
  const [start] = AGENT_RULES.split('## The format');
  assert.match(start, /`search_bookmarks`, `add_bookmarks`.*use them in place of a direct change of the file/);
});

// Room, contrast, and the size of each control

test('The dialog and the notices with a very long path', async (t) => {
  const long = `/home/me/${'x'.repeat(400)}/${'folder/'.repeat(60)}end`;
  const { program, page } = await openProgram(t, { folders: { [long]: { bytes: Buffer.from(TWO), rules: 'own', canWrite: false }, [`${long}2`]: {} } });
  program.folder = long;
  await hasBar(page, 'moved');
  const check = async (what, root) => {
    for (const width of [1100, 360]) {
      await page.call('Emulation.setDeviceMetricsOverride', { width, height: 700, deviceScaleFactor: 1, mobile: false });
      assert.deepEqual(await page.run(`[document.documentElement, ${root}, ...${root}.querySelectorAll('.bar, .given p, .path, form')].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.className || e.localName)`), [], `${what}, ${width}`);
      const box = await page.run(`(({ left, right, top, bottom }) => [left >= 0, right <= innerWidth, top >= 0, bottom <= innerHeight])(${root}.getBoundingClientRect())`);
      assert.deepEqual(box, [true, true, true, true], `${what}, ${width}`);
      for (const scheme of ['light', 'dark']) {
        await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
        const { text, control } = await page.run(contrast(root));
        assert.ok(text >= 4.5 && control >= 3, `${what}, ${width}, ${scheme}: ${text} ${control}`);
      }
    }
    assert.deepEqual(await page.run(`[...${root}.querySelectorAll('button, input')].filter((e) => e.checkVisibility()).map((e) => [e.id || e.textContent, e.getBoundingClientRect().height]).filter(([, height]) => height < 44)`), [], what);
  };
  await check('the notices', 'bars');
  await page.click(T.chooseOther);
  await check('the dialog', get('place-dialog'));
  await give(page, `${long}2`);
  await says(page, T.place.empty.title);
  await check('the question', get('place-dialog'));
  await page.click(T.place.empty.back);
  await page.click(T.place.close);
  delete program.folders[long];
  await page.see('gone');
  assert.deepEqual(await page.run('[document.documentElement, full].map((e) => e.scrollWidth - e.clientWidth)'), [0, 0]);
});
