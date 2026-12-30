// The changes of the user and their way back, without a browser.
// Each test has the name of its scenario in the spec of edit-bookmarks. The scenarios of the page are in edit-page.test.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const { Format, Browse, Edit } = load(['format', 'importer', 'browse', 'edit'], ['Format', 'Browse', 'Edit']);

const plain = (value) => JSON.parse(JSON.stringify(value));
const bookmark = (id, more = {}) => ({ id, url: `https://${id}.example/`, title: `Title ${id}`, folder: ['Work'], ...more });
const fileOf = (...records) => records.map((r) => `${typeof r === 'string' ? r : JSON.stringify(r)}\n`).join('');
const shownIn = (text, id) => Format.parse(text).records.find((r) => r.raw.id === id);
const raw = (text, id) => plain(shownIn(text, id).raw);
const folders = (text) => plain(Format.parse(text).folders);
const places = (text) => Object.fromEntries(Format.parse(text).records.map((r) => [r.raw.id, plain(r.folder)]));
const back = (result, now = result.text) => Edit.undo(now, result.undo);
const TWO = fileOf(bookmark('a'), bookmark('b', { folder: ['Home'] }));

// Add a bookmark

test('Add to the open folder', () => {
  const now = new Date('2026-05-01T10:00:00Z');
  const { text, added: [record] } = Edit.add(TWO, { url: 'https://example.com/guide', folder: ['Work'] }, () => 'n', now);
  assert.equal(record.id, 'n');
  assert.equal(text, TWO + fileOf({ id: 'n', url: 'https://example.com/guide', title: '', folder: ['Work'], tags: [], note: '', created: '2026-05-01T10:00:00.000Z' }));
});

test('A wrong address', () => {
  for (const url of ['', 'example', 'example.com', 'javascript:alert(1)', 'http:example', 'https://', 'https:///x', 'file:///x', ' https://a.example']) {
    assert.equal(Edit.add(TWO, { url }).status, 'invalid', url);
    assert.equal(Edit.change(TWO, shownIn(TWO, 'a'), { url }).status, 'invalid', url);
  }
  for (const url of ['http://localhost:80/x', 'HTTPS://C.example', 'https://örnek.example/?q=a b']) assert.ok(Edit.add(TWO, { url }).text, url);
});

test('The address exists', () => {
  const text = fileOf(bookmark('a', { url: 'https://a.example/x' }), bookmark('gone', { deleted: true }), bookmark('b'), bookmark('twin', { url: 'https://b.example/' }));
  const found = Edit.add(text, { url: 'https://A.example:443/x' });
  assert.deepEqual([found.status, found.record.id, found.text], ['exists', 'a', undefined]);
  assert.ok(Edit.add(text, { url: 'https://gone.example/' }).text, 'a deleted bookmark does not count');
  assert.equal(Edit.change(text, shownIn(text, 'b'), { url: 'https://a.example/x' }).record.id, 'a');
  assert.ok(Edit.change(text, shownIn(text, 'a'), { url: 'https://a.example:443/x' }).text, 'its own address is no other one');
  assert.ok(Edit.change(text, shownIn(text, 'b'), { title: 'New' }).text, 'the other fields of a double address can change');
});

// Edit a bookmark

test('Change the title', () => {
  const text = fileOf(bookmark('a', { stars: 5, tags: ['x'] }), bookmark('b'));
  const result = Edit.change(text, shownIn(text, 'a'), { title: 'New' });
  assert.equal(result.text, text.replace('Title a', 'New'));
  assert.equal(back(result).text, text);
  assert.equal(Edit.change(text, shownIn(text, 'a'), { title: 'Title a' }).status, 'unchanged');
});

test('A field that was missing is missing again after the undo', () => {
  const text = fileOf({ id: 'a', url: 'https://a.example/' });
  const result = Edit.change(text, shownIn(text, 'a'), { note: 'New' });
  assert.deepEqual([raw(result.text, 'a').note, back(result).text], ['New', text]);
});

test('An agent wrote the same value', () => {
  const now = TWO.replace('Title a', 'New');
  assert.equal(Edit.change(now, shownIn(TWO, 'a'), { title: 'New' }).status, 'unchanged');
  assert.deepEqual(plain(Edit.change(now, shownIn(TWO, 'a'), { title: 'Other' })), { status: 'conflict', field: 'title', value: 'New' });
});

test('The text of the field for tags', () => {
  assert.deepEqual(plain(Edit.tags(' web , a b,,web, ')), ['web', 'a b']);
  assert.deepEqual(plain(Edit.tags('')), []);
});

test('A bookmark without an id keeps its way back', () => {
  const text = fileOf({ url: 'https://a.example/', title: 'Old' }, { url: 'https://a.example/', title: 'Old' });
  const [, second] = Format.parse(text).records;
  const result = Edit.change(text, second, { title: 'New' }, () => 'n');
  const again = Edit.change(result.text, result.changed[0].after, { note: 'N' });
  assert.deepEqual(Format.parse(Edit.undo(again.text, result.undo).text).records.map((r) => [r.title, r.note]).sort(), [['Old', ''], ['Old', 'N']]);
});

// Delete and restore

test('Delete a bookmark, and restore it', () => {
  const text = fileOf(bookmark('a'), bookmark('b'));
  const gone = Edit.remove(text, shownIn(text, 'a'));
  assert.deepEqual([raw(gone.text, 'a').deleted, Format.parse(gone.text).records.length], [true, 2]);
  assert.equal(Edit.remove(gone.text, shownIn(gone.text, 'a')).status, 'unchanged');
  const restored = Edit.restore(gone.text, shownIn(gone.text, 'a'));
  assert.deepEqual([restored.text, back(restored).text], [text, gone.text]);
});

test('A bookmark whose line is gone comes back with every field', () => {
  const text = fileOf(bookmark('a', { stars: 5, deleted: true }));
  const { text: next, added: [{ id }] } = Edit.addAgain('', shownIn(text, 'a'));
  assert.deepEqual(raw(next, id), { ...bookmark(id, { stars: 5 }), url: 'https://a.example/', title: 'Title a' });
});

test('The last bookmark of a folder', () => {
  const kept = [['Home'], ['Work']];
  for (const change of [(t, s) => Edit.remove(t, s), (t, s) => Edit.change(t, s, { folder: ['Home'] })]) {
    const result = change(TWO, shownIn(TWO, 'a'));
    assert.deepEqual([folders(result.text).sort(), Format.parse(result.text).records.length], [kept, 3]);
    assert.equal(back(result).text, TWO, 'the undo takes the record of the folder out again');
  }
  for (const more of [bookmark('c'), { id: 'f', folder: ['Work'] }, bookmark('c', { folder: ['Work', 'Deep'] })]) {
    const text = TWO + fileOf(more);
    assert.equal(Format.parse(Edit.remove(text, shownIn(text, 'a')).text).records.length, 3, 'something else keeps the folder');
  }
  const loose = fileOf(bookmark('a', { folder: [] }));
  assert.equal(Format.parse(Edit.remove(loose, shownIn(loose, 'a')).text).records.length, 1);
});

// Undo

test('Undo a new bookmark', () => {
  const result = Edit.add(TWO, { url: 'https://n.example/', folder: ['New'] });
  assert.equal(back(result).text, TWO);
  const now = result.text.replace('"note":""', '"note":"By the agent"');
  assert.deepEqual(plain(back(result, now)), { status: 'unchanged', stayed: 1 });
  assert.deepEqual(plain(back(result, TWO)), { status: 'unchanged', stayed: 0 });
});

test('Undo several changes', () => {
  const one = Edit.change(TWO, shownIn(TWO, 'a'), { title: 'New' });
  const two = Edit.change(one.text, shownIn(one.text, 'a'), { folder: ['Home'] });
  assert.equal(Edit.undo(back(two).text, one.undo).text, TWO);
});

test('An agent worked in between', () => {
  const result = Edit.change(TWO, shownIn(TWO, 'a'), { title: 'New' });
  const agent = (text) => fileOf(bookmark('c')) + text.replace('"Title a"', '"Title a","note":"N"').replace('"New"', '"New","note":"N"');
  assert.equal(back(result, agent(result.text)).text, agent(TWO));
});

test('An agent changed the same field', () => {
  const result = Edit.change(TWO, shownIn(TWO, 'a'), { title: 'New' });
  assert.deepEqual(plain(back(result, result.text.replace('New', 'By the agent'))), { status: 'unchanged', stayed: 1 });
  assert.equal(back(result, result.text.replace('"New"', '"New","deleted":true')).stayed, 1, 'nor in a bookmark that is deleted');
  assert.equal(back(result, fileOf(bookmark('b'))).stayed, 1);
});

test('A folder that an undo cannot fill again stays', () => {
  const result = Edit.change(TWO, shownIn(TWO, 'a'), { folder: ['Home'] });
  const now = result.text.replace('"folder":["Home"]', '"folder":["Travel"]');
  assert.equal(back(result, now).status, 'unchanged');
  assert.ok(folders(now).some(([name]) => name === 'Work'));
});

// Change the folders

test('A new folder', () => {
  const text = TWO + fileOf({ id: 'f', folder: ['Travel'] });
  const result = Edit.addFolder(text, ['Travel', 'Plans']);
  assert.deepEqual([folders(result.text).at(-1), back(result).text], [['Travel', 'Plans'], text]);
});

const DEEP = fileOf(bookmark('w'), bookmark('c', { folder: ['Work', 'CI/CD'] }), bookmark('t', { folder: ['Work', 'Tools'] }),
  bookmark('gone', { deleted: true }), { id: 'f', folder: ['Work', 'Empty'] }, bookmark('h', { folder: ['Home'] }), bookmark('x', { folder: ['Workshop'] }), 'half');

test('Rename a folder', () => {
  const result = Edit.moveFolder(DEEP, ['Work'], ['Job']);
  assert.equal(result.text, DEEP.replaceAll('"Work"', '"Job"'));
  assert.equal(back(result).text, DEEP);
  const open = (text, old) => Browse.open(Format.parse(text), old);
  const colour = (browse, name) => browse.tree.find((f) => f.name === name).colour;
  const before = open(DEEP), after = open(result.text, before);
  assert.deepEqual([colour(after, 'Job'), colour(after, 'Home')], [colour(before, 'Work'), colour(before, 'Home')]);
  assert.equal(colour(open(result.text), 'Job'), colour(before, 'Work'), 'also after a reload');
});

test('The folders keep their colours when a bookmark leaves the first place of the file', () => {
  const colours = (browse) => Object.fromEntries(browse.colours);
  const before = Browse.open(Format.parse(DEEP));
  const { text } = Edit.change(DEEP, shownIn(DEEP, 'w'), { folder: ['Workshop'] });
  assert.deepEqual(colours(Browse.open(Format.parse(text), before)), colours(before));
});

test('Rename while an agent adds a bookmark', () => {
  const now = DEEP + fileOf(bookmark('new'));
  assert.deepEqual(places(Edit.moveFolder(now, ['Work'], ['Job']).text).new, ['Job']);
  assert.equal(Edit.moveFolder(DEEP.replaceAll('"Work"', '"Office"'), ['Work'], ['Job']).status, 'gone');
});

test('Restore into a renamed folder', () => {
  const { text } = Edit.moveFolder(DEEP, ['Work'], ['Job']);
  assert.deepEqual(places(Edit.restore(text, shownIn(text, 'gone')).text).gone, ['Job']);
});

test('Move a folder', () => {
  const result = Edit.moveFolder(DEEP, ['Work', 'Tools'], ['Tools']);
  assert.deepEqual(places(result.text), { ...places(DEEP), t: ['Tools'] });
  const only = fileOf(bookmark('t', { folder: ['Work', 'Tools'] }));
  const moved = Edit.moveFolder(only, ['Work', 'Tools'], ['Tools']);
  assert.deepEqual([folders(moved.text), back(moved).text], [[['Tools'], ['Work']], only], 'the folder above it stays');
  assert.equal(Edit.moveFolder(DEEP, ['Work'], ['Work', 'Deep']).status, 'invalid', 'a folder cannot go into itself');
});

test('A name that exists', () => {
  const text = fileOf(bookmark('a', { folder: ['İş'] }), bookmark('b', { folder: ['Ev'] }), bookmark('c', { folder: ['Ev', 'Araç'] }));
  for (const name of ['İş', 'iş', 'IS', 'ıs']) {
    assert.deepEqual(plain(Edit.moveFolder(text, ['Ev'], [name])), { status: 'folder-exists', folder: ['İş'] }, name);
    assert.equal(Edit.addFolder(text, [name]).status, 'folder-exists', name);
  }
  assert.equal(Edit.addFolder(text, ['Ev', 'arac']).status, 'folder-exists');
  assert.ok(Edit.addFolder(text, ['Araç']).text, 'another place');
  assert.deepEqual(folders(Edit.moveFolder(text, ['İş'], ['IS']).text)[0], ['IS'], 'the folder itself is no other folder');
});

test('A slash in a new name', () => {
  assert.deepEqual(folders(Edit.addFolder('', ['CI/CD']).text), [['CI/CD']]);
  assert.equal(Edit.addFolder('', ['']).status, 'invalid');
});

test('Delete a folder', () => {
  const text = fileOf({ id: '1', folder: ['Travel', 'Plans'] }, { id: '2', folder: ['Travel', 'Plans', 'Deep'] }, bookmark('gone', { folder: ['Travel', 'Plans'], deleted: true }));
  const result = Edit.removeFolder(text, ['Travel', 'Plans']);
  assert.deepEqual([folders(result.text), back(result).text], [[['Travel']], text]);
  assert.equal(raw(result.text, '1').deleted, true);
});

test('A folder with bookmarks', () => {
  assert.equal(Edit.removeFolder(DEEP, ['Work']).status, 'not-empty');
  assert.equal(Edit.removeFolder(DEEP, ['Nowhere']).status, 'gone');
});

test('An undo puts back the other records when an agent changed one of them', () => {
  const result = Edit.moveFolder(DEEP, ['Work'], ['Job']);
  const now = result.text.replace('"id":"c","url":"https://c.example/","title":"Title c","folder":["Job","CI/CD"]', '"id":"c","url":"https://c.example/","title":"Title c","folder":["Else"]');
  assert.notEqual(now, result.text);
  const undone = back(result, now);
  assert.deepEqual([undone.stayed, places(undone.text)], [1, { ...places(DEEP), c: ['Else'] }]);
  const deleted = result.text.replace('{"id":"w",', '{"id":"w","deleted":true,');
  assert.deepEqual([back(result, deleted).stayed, places(back(result, deleted).text).w], [0, ['Work']], 'a deleted bookmark goes back with its folder');
});

test('A rename of a folder with 5000 bookmarks takes less than one second', (t) => {
  const text = fileOf(...Array.from({ length: 5000 }, (_, i) => bookmark(`b${i}`, { folder: ['Work', `F${i % 50}`], note: 'An invented note' })));
  const measure = (what, action) => {
    const start = performance.now(), result = action(), time = performance.now() - start;
    t.diagnostic(`${what} of a folder with 5000 bookmarks took ${Math.round(time)} ms`);
    assert.ok(time < 1000, `${what}: ${time} ms`);
    return result;
  };
  const result = measure('the rename', () => Edit.moveFolder(text, ['Work'], ['Job']));
  assert.equal(result.text, text.replaceAll('"Work"', '"Job"'));
  assert.equal(measure('the undo', () => back(result)).text, text);
});
