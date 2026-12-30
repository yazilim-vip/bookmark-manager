// The folder tree, the search, and the order of the list, without a browser.
// Each test has the name of its scenario in the spec of browse-and-search. The scenarios of the page are in browser.test.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const { Format, Browse } = load(['format', 'browse'], ['Format', 'Browse']);

const record = (id, folder, more = {}) => ({ id, url: `https://${id}.example/`, title: `Title ${id}`, folder, ...more });
const open = (...records) => Browse.open(Format.parse(records.map((r) => `${typeof r === 'string' ? r : JSON.stringify(r)}\n`).join('')));
const names = (items) => items.map((i) => i.name.replace('Title ', ''));
const show = (browse, path, more = {}) => names(browse.list({ path, ...more }));
const find = (browse, search, more = {}) => names(browse.list({ search, ...more }));
const treeOf = (folders) => folders.map((f) => [f.name, f.count, ...(f.folders.length ? [treeOf(f.folders)] : [])]);

// Browse by folder

test('A folder with folders in it', () => {
  const browse = open(record('a', ['Work', 'CI/CD']), record('b', ['Work', 'CI/CD']), record('c', ['Work', 'CI/CD']),
    record('y', ['Work']), record('z', ['Work']), record('h', ['Home']));
  assert.deepEqual(treeOf(browse.tree), [['Home', 1], ['Work', 5, [['CI/CD', 3]]]]);
  const items = browse.list({ path: ['Work'] });
  assert.deepEqual(items.map((i) => [i.name, i.folder.name]),
    [['Title y', 'Work'], ['Title z', 'Work'], ['Title a', 'CI/CD'], ['Title b', 'CI/CD'], ['Title c', 'CI/CD']]);
  assert.deepEqual([show(browse, ['Work', 'CI/CD']), browse.total], [['a', 'b', 'c'], 6]);
});

test('An empty folder', () => {
  const browse = open({ id: 'f', folder: ['Travel', 'Plans'] }, record('a', ['Work']));
  assert.deepEqual(treeOf(browse.tree), [['Travel', 0, [['Plans', 0]]], ['Work', 1]]);
  assert.deepEqual([show(browse, ['Travel']), show(browse, ['Travel', 'Plans'])], [[], []]);
});

test('Bookmarks without a folder', () => {
  const browse = open(record('a', []), record('b', ['Klasörsüz']), record('c', ['null']), { url: 'https://only.example/' });
  assert.deepEqual([browse.loose.count, show(browse, null), show(browse, ['Klasörsüz'])], [2, ['only.example', 'a'], ['b']]);
  assert.deepEqual(show(browse, []), ['b', 'c', 'only.example', 'a'], 'they stand below the folders');
  assert.equal(open(record('a', [])).loose, null, 'without a folder in the file, all bookmarks are without one');
  assert.equal(open(record('a', ['Work'])).loose, null);
});

test('Two folders with the same name', () => {
  const browse = open(record('a', ['Work', 'Tools']), record('b', ['Home', 'Tools']));
  assert.deepEqual([show(browse, ['Work', 'Tools']), show(browse, ['Home', 'Tools'])], [['a'], ['b']]);
});

test('A slash in a name makes no level', () => {
  const browse = open(record('a', ['Work', 'CI/CD']), record('b', ['Work', 'CI', 'CD']), record('c', ['Work/CI']));
  assert.deepEqual(treeOf(browse.tree), [['Work', 2, [['CI', 1, [['CD', 1]]], ['CI/CD', 1]]], ['Work/CI', 1]]);
  assert.deepEqual([show(browse, ['Work', 'CI/CD']), show(browse, ['Work', 'CI'])], [['a'], ['b']]);
});

test('The order and the colour of the folders', () => {
  const folders = [['Şarkı'], ['Zar'], ['Sanat'], ['Çizim', 'Örnek'], ['Çizim', 'Oyun'], ['Cam']];
  const before = open(...folders.map((path, i) => record(`${i}`, path)));
  assert.deepEqual(before.tree.map((f) => f.name), ['Cam', 'Çizim', 'Sanat', 'Şarkı', 'Zar']);
  assert.deepEqual(before.tree[1].folders.map((f) => f.name), ['Oyun', 'Örnek']);
  const colours = (browse) => Object.fromEntries(browse.tree.map((f) => [f.name, f.colour]));
  assert.deepEqual(colours(before), { Şarkı: 0, Zar: 1, Sanat: 2, Çizim: 3, Cam: 4 });
  assert.deepEqual(before.tree[1].folders.map((f) => f.colour), [3, 3], 'a folder has the colour of its top-level folder');
  const after = open(...folders.map((path, i) => record(`${i}`, path)), record('new', ['Ada']));
  assert.deepEqual(colours(after), { ...colours(before), Ada: 5 }, 'a new folder at the end changes no other colour');
});

// Search in every folder

test('Words in different fields', () => {
  const browse = open(record('a', ['Work'], { title: 'Pipelines', tags: ['x', 'deploy'] }), record('b', ['Work'], { title: 'Pipelines' }));
  assert.deepEqual(find(browse, 'deploy pipe'), ['Pipelines']);
  const one = open(record('a', ['Work', 'CI/CD'], { url: 'https://site.example/some/path?q=1', tags: ['tag'], note: 'first line\nsecond' }));
  for (const word of ['title', 'site.example', 'path?q=1', 'tag', 'work', 'ci/cd', 'second', '  second   first ', 'SECOND']) {
    assert.equal(one.list({ search: word }).length, 1, word);
  }
  for (const word of ['title missing', 'tagfirst', 'linesecond']) assert.equal(one.list({ search: word }).length, 0, word);
});

test('Search while a folder is open', () => {
  const browse = open(record('a', ['Work'], { note: 'deploy' }), record('b', ['Home'], { note: 'deploy' }), record('c', []));
  assert.deepEqual(find(browse, 'deploy', { path: ['Home'] }), ['b', 'a']);
  assert.deepEqual(find(browse, 'title', { path: null }), ['b', 'a', 'c']);
});

test('End of the search', () => {
  const browse = open(record('a', ['Work']), record('b', ['Home']));
  for (const search of ['', '  ', '\u0301']) assert.deepEqual(find(browse, search, { path: ['Home'] }), ['b']);
});

test('A deleted bookmark does not match', () => {
  assert.deepEqual(find(open(record('a', ['Work'], { deleted: true }), record('b', ['Work'])), 'title'), ['b']);
});

test('Special characters', () => {
  const browse = open(record('a', [], { title: 'C++ (draft)' }), record('b', [], { title: 'C (draft)' }), record('c', [], { title: 'c draft' }));
  assert.deepEqual(find(browse, 'c++ (draft)'), ['C++ (draft)']);
  for (const search of ['.*', '[', '\\', '$&']) assert.deepEqual(find(browse, search), [], search);
});

test('A word in the path of an address', () => {
  const at = (path) => open(record('a', [], { url: `https://a.example/${path}` }));
  assert.equal(at('%C4%B0%C5%9F-ba%C5%9Fvurusu').list({ search: 'iş başvurusu' }).length, 1);
  assert.equal(at('%C4%B0%C5%9F').list({ search: '%c4%b0' }).length, 1, 'also as it is in the file');
  assert.equal(at('100%/%ff/%C5%9Fehir').list({ search: 'sehir' }).length, 1, 'beside a percent sign that is no code');
});

// Turkish letters

test('Typed without Turkish letters', () => {
  assert.deepEqual(find(open(record('a', [], { title: 'İş Başvurusu' })), 'is basvurusu'), ['İş Başvurusu']);
});

test('Typed with Turkish letters', () => {
  assert.deepEqual(find(open(record('a', [], { title: 'ISTANBUL Ulasim' })), 'ıstanbul ulaşım'), ['ISTANBUL Ulasim']);
  for (const title of ['is', 'iş', 'IS', 'İŞ', 'ıs', 'I\u0307S\u0327']) {
    const browse = open(record('a', [], { title }));
    for (const search of ['is', 'iş', 'IS', 'İŞ', 'ış']) assert.equal(browse.list({ search }).length, 1, `${title} ${search}`);
  }
});

// Sort the list

test('The list starts with the names, in the order of the Turkish alphabet', () => {
  const browse = open(...['Zar', 'şeker', 'Su', 'Irmak', 'İnce', 'çay', 'Cam', 'dağ'].map((title, i) => record(`${i}`, ['Work'], { title })),
    { id: 'x', url: 'https://www.elma.example/', folder: ['Work'] });
  assert.deepEqual(show(browse, []), ['Cam', 'çay', 'dağ', 'elma.example', 'Irmak', 'İnce', 'Su', 'şeker', 'Zar']);
});

test('The newest first', () => {
  const browse = open(record('none', ['Work']), record('old', ['Work'], { created: '2026-01-01T00:00:00Z' }), record('bad', ['Work'], { created: 'soon' }),
    record('new', ['Work'], { created: '2026-03-01T01:00:00+03:00' }), record('mid', ['Work'], { created: '2026-02-28T21:59:00Z' }),
    record('home', ['Home'], { created: '2020-01-01' }));
  assert.deepEqual(show(browse, [], { sort: 'newest' }), ['home', 'new', 'mid', 'old', 'bad', 'none']);
});

test('The order by name', () => {
  const inLanguage = (code) => {
    const app = load(['format', 'browse'], ['Format', 'Browse'], { languages: [code] });
    const lines = ['Çay', 'Dal', 'Cuma'].map((name) => JSON.stringify(record(name, [name], { title: name })));
    const browse = app.Browse.open(app.Format.parse(`${lines.join('\n')}\n`));
    const inOne = app.Browse.open(app.Format.parse(`${lines.join('\n').replaceAll(/"folder":\[".*?"\]/g, '"folder":["Work"]')}\n`));
    return [names(inOne.list({ path: ['Work'] })), browse.tree.map((folder) => folder.name)];
  };
  assert.deepEqual(inLanguage('tr'), [['Cuma', 'Çay', 'Dal'], ['Cuma', 'Çay', 'Dal']]);
  assert.deepEqual(inLanguage('en'), [['Çay', 'Cuma', 'Dal'], ['Çay', 'Cuma', 'Dal']]);
});

test('The search finds the same in both languages', () => {
  const titles = ['IŞIK', 'ışık', 'Isik', 'İstanbul', 'istanbul', 'ISTANBUL', 'Çizim', 'cizim', 'Title', 'TITLE'];
  const lines = titles.map((title, i) => JSON.stringify(record(`r${i}`, ['Work'], { title }))).join('\n');
  const found = ['tr', 'en'].map((code) => {
    const { Format: format, Browse: browse } = load(['format', 'browse'], ['Format', 'Browse'], { languages: [code] });
    const open = browse.open(format.parse(`${lines}\n`));
    return titles.map((search) => open.list({ search }).map((i) => i.record.id).sort());
  });
  assert.deepEqual(found[0], found[1]);
  assert.deepEqual(found[1].map((ids) => ids.length), [3, 3, 3, 3, 3, 3, 2, 2, 2, 2]);
});

// A change by an agent keeps the view

test('The open folder is gone', () => {
  const browse = open(record('a', ['Work', 'CI/CD']), record('b', ['Work']));
  assert.deepEqual(browse.nearest(['Work', 'CI/CD', 'Old']), ['Work', 'CI/CD']);
  assert.deepEqual(browse.nearest(['Work', 'Old', 'CI/CD']), ['Work']);
  assert.deepEqual([browse.nearest(['Gone', 'CI/CD']), browse.nearest([]), browse.nearest(null)], [[], [], []]);
  assert.equal(open(record('a', []), record('b', ['Work'])).nearest(null), null);
});

test('An agent moves the focused bookmark', () => {
  const path = ['Work'];
  const follow = (before, after, id, view = { path }) => {
    const old = open(...before).list(view);
    return Browse.follow(open(...after).list(view), old, old.find((i) => i.name === `Title ${id}`))?.name.replace('Title ', '');
  };
  const [a, b, c] = ['a', 'b', 'c'].map((id) => record(id, path));
  const away = (r) => ({ ...r, folder: ['Home'] });
  assert.equal(follow([a, b, c], [a, away(b), c], 'b'), 'c', 'the next one takes its place');
  assert.equal(follow([a, b, c], [a, b, away(c)], 'c'), 'b', 'after the last one comes the one before');
  assert.equal(follow([a, b, c], [a, away(b), away(c)], 'b'), 'a');
  assert.equal(follow([a, b, c], [away(a), away(b), away(c)], 'b'), undefined);
  assert.equal(follow([a, b, c], [a, { ...b, title: 'Title z' }, c], 'b'), 'z', 'a new title keeps the focus');
});

test('The focus follows a record without an id, and one with a shared id', () => {
  const at = (lines, index) => {
    const old = open(...lines).list();
    return (after) => {
      const list = open(...after).list();
      return list.indexOf(Browse.follow(list, old, old[index]));
    };
  };
  const free = (title, url = title) => ({ title, url: `https://${url}.example/` });
  assert.equal(at([free('a'), free('b')], 1)([free('0'), free('a'), free('b')]), 2, 'the same line');
  assert.equal(at([free('a'), free('b')], 0)([free('z', 'a'), free('b')]), 1, 'the same address');
  // The second record with an id counts as one without. When the lines change places, the other one gets the id.
  const one = { id: 'x', ...free('a') }, two = { id: 'x', ...free('b') };
  assert.equal(at([one, two], 0)([two, one]), 0);
  assert.equal(at([one, two], 1)([two, one]), 1);
  // Of three equal lines, the focus stays on the same one.
  assert.equal(at([one, one, one], 1)([free('0'), one, one, one]), 2);
  assert.equal(at([one, one, one], 2)([one, one]), 1);
});
