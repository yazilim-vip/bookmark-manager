// The import of the export file of Chrome, without a browser.
// Each test has the name of its scenario in the spec of chrome-import. The scenarios of the page are in browser.test.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { bar, exportOf, folder, FULL, ICON, link, SPECIAL } from './export.mjs';

for (const name of ['format', 'importer']) {
  const file = new URL(`../app/${name}.js`, import.meta.url);
  vm.runInThisContext(readFileSync(file, 'utf8'), { filename: file.pathname });
}
const { Format, Importer } = vm.runInThisContext('({ Format, Importer })');

const plain = (value) => JSON.parse(JSON.stringify(value));
const run = (text, html) => Importer.add(text, Importer.read(html));
const first = (html) => run('', html).text;
const places = (text) => Format.parse(text).bookmarks.map((b) => [Format.site(b.url).replace('.example', ''), b.folder]);
const counts = ({ added, known, folders }) => [added, known, folders];
const lineOf = (text, part) => text.split('\n').find((line) => line.includes(part));

// Import the export file of Chrome

test('The first import', () => {
  const result = run('', FULL);
  assert.deepEqual(counts(result), [34, 0, 1]);
  const { bookmarks, broken, records } = Format.parse(result.text);
  assert.deepEqual([bookmarks.length, broken.length, records.length], [34, 0, 35]);
  assert.equal(new Set(records.map((r) => r.id)).size, 35);
  const { id, ...record } = bookmarks[1].raw;
  assert.deepEqual(plain(record), { url: 'https://pipeline.example/', title: 'Title pipeline', folder: ['Work', 'CI/CD'], tags: [], note: '', created: '2026-01-01T00:00:00.000Z' });
  assert.ok(!result.text.includes('base64'), 'no picture reaches the bookmark file');
});

test('Special characters', () => {
  const { bookmarks: [b] } = Format.parse(first(exportOf(folder(SPECIAL, link('a', { title: SPECIAL, icon: ICON })))));
  assert.deepEqual([b.title, plain(b.folder)], [SPECIAL, [SPECIAL]]);
  for (const title of ["It's", '&amp; stays', '&#39;', '</A><DL>', '😀', ' x ']) {
    assert.equal(Importer.read(exportOf(link('a', { title }))).bookmarks[0].title, title);
  }
  const numbers = exportOf(link('a', { title: 'X' })).replace('>X<', '>&#286;&#x11F;&#xD800;&#0;&#99999999;<');
  assert.equal(Importer.read(numbers).bookmarks[0].title, 'Ğğ\ufffd\ufffd\ufffd');
});

test('An address stays as Chrome wrote it', () => {
  for (const url of ['https://a.example', 'https://a.example/?a=1&copy=2&amp;b=3&lt;', 'https://a.example/#a>b', 'https://a.example/#"x"']) {
    assert.equal(Importer.read(exportOf(link('a', { url }))).bookmarks[0].url, url);
  }
});

test('A bookmark without a title', () => {
  const [b] = Format.parse(first(exportOf(link('a', { title: '' })))).bookmarks;
  assert.deepEqual([b.title, Format.site(b.url)], ['', 'a.example']);
});

test('A time that is not known stays away', () => {
  for (const added of ['0', '', 'x', '-5', '99999999999999999']) {
    assert.ok(!('created' in Importer.read(exportOf(link('a', { added }))).bookmarks[0]), added);
  }
});

// Folders keep their structure

test('Folders inside folders', () => {
  const html = exportOf(bar(folder('Work', folder('CI/CD', link('a')), link('b'), folder('Next', link('c'))), link('d')), folder('Home', link('e')));
  assert.deepEqual(places(first(html)), [['a', ['Work', 'CI/CD']], ['b', ['Work']], ['c', ['Work', 'Next']], ['d', []], ['e', ['Home']]]);
});

test('A bookmark directly on the bar', () => {
  assert.deepEqual(places(first(exportOf(bar(link('a'))))), [['a', []]]);
});

test('An empty folder', () => {
  const html = exportOf(bar(folder('Travel', folder('Plans')), folder('Work', link('a')), folder('Work')));
  const result = run('', html);
  assert.deepEqual([counts(result), Format.parse(result.text).folders], [[1, 0, 1], [['Work'], ['Travel'], ['Travel', 'Plans']]]);
  assert.equal(run('{"folder":["Travel","Plans"]}\n', html).folders, 0);
});

test('A folder that held only skipped addresses stays as an empty folder', () => {
  const html = exportOf(folder('Chrome', { url: 'chrome://flags/', title: 'Flags' }));
  const result = run('', html);
  assert.deepEqual([counts(result), Format.parse(result.text).folders], [[0, 0, 1], [['Chrome']]]);
  assert.equal(run(result.text, html).status, 'unchanged');
});

test('The content of a folder without a name moves up', () => {
  assert.deepEqual(places(first(exportOf(folder('Work', folder('', link('a')))))), [['a', ['Work']]]);
});

// A second import adds no duplicate

test('The same file again', () => {
  const result = run(first(FULL), FULL);
  assert.deepEqual([result.status, result.text, counts(result)], ['unchanged', undefined, [0, 34, 0]]);
});

test('A bookmark that moved', () => {
  const html = exportOf(folder('Work', link('a')));
  const moved = first(html).replace('["Work"]', '["Home"]');
  assert.equal(run(moved, html).status, 'unchanged');
});

test('A deleted bookmark', () => {
  const html = exportOf(folder('Work', link('a')));
  const deleted = first(html).replace('}\n', ',"deleted":true}\n');
  assert.equal(Format.parse(deleted).bookmarks.length, 0);
  assert.equal(run(deleted, html).status, 'unchanged');
});

test('One address in two folders of Chrome', () => {
  const result = run('', exportOf(folder('Work', link('a')), folder('Home', link('a'))));
  assert.deepEqual([counts(result), places(result.text)], [[2, 0, 0], [['a', ['Work']], ['a', ['Home']]]]);
});

test('One address twice in one folder', () => {
  const twice = exportOf(folder('Work', link('a', { url: 'https://a.example' }), link('a')));
  assert.deepEqual(counts(run('', twice)), [1, 1, 0]);
  assert.equal(run('{"url":"https://A.example:443"}\n', twice).status, 'unchanged', 'the browser writes these addresses the same way');
});

test('The import runs again on a file that changed during the save', () => {
  const found = Importer.read(exportOf(link('a'), link('b')));
  assert.deepEqual(counts(Importer.add('', found)), [2, 0, 0]);
  const agent = '{"id":"x","url":"https://a.example/"}';
  const again = Importer.add(agent, found);
  assert.deepEqual([counts(again), again.lines.length], [[1, 1, 0], 1]);
  assert.equal(again.text, `${agent}\n${again.lines[0]}\n`);
});

// The summary names what did not come in

test('An address of Chrome itself', () => {
  const script = 'javascript:alert("1 > 0")';
  assert.deepEqual(plain(Importer.read(exportOf(link('a'), { url: 'chrome://settings/' }, { url: script })).skipped), ['chrome://settings/', script]);
});

// An import can be undone

test('Undo directly after the import', () => {
  const { text, lines } = run('', FULL);
  assert.deepEqual(plain(Importer.undo(text, lines)), { text: '', removed: 35, stayed: 0 });
  for (const before of ['\ufeff', '\ufeff{"id":"x","url":"https://x.example/"}\r\n', 'half a line\n']) {
    const result = run(before, FULL);
    assert.equal(Importer.undo(result.text, result.lines).text, before);
  }
});

test('An agent worked in between', () => {
  const { text, lines } = run('', exportOf(link('a'), link('b'), link('c')));
  const added = '{"id":"new","url":"https://new.example/"}';
  const changed = lineOf(text, 'Title b').replace('Title b', 'By the agent');
  const now = `${text.replace(lineOf(text, 'Title b'), changed)}${added}\n`;
  assert.deepEqual(plain(Importer.undo(now, lines)), { text: `${changed}\n${added}\n`, removed: 2, stayed: 1 });
  assert.deepEqual(plain(Importer.undo(added, lines)), { status: 'unchanged', removed: 0, stayed: 0 });
});

// A wrong file changes nothing

test('Another file', () => {
  for (const text of ['', '\ufffdPNG\r\n\u001a\n', '<!DOCTYPE html><title>Page</title><a href="https://a.example/">a</a>', FULL.slice(40)]) {
    assert.deepEqual(plain(Importer.read(text)), { problem: 'other' });
  }
});

test('An export without bookmarks', () => {
  assert.deepEqual(plain(Importer.read(exportOf(bar()))), { problem: 'empty' });
  assert.deepEqual(plain(Importer.read(exportOf())), { problem: 'empty' });
});

test('An import of 5000 bookmarks takes less than one second', (t) => {
  const many = Array.from({ length: 50 }, (_, f) => folder(`Folder ${f}`, ...Array.from({ length: 100 }, (_, i) => link(`s${f}-${i}`, { icon: ICON.repeat(10) }))));
  const html = exportOf(bar(...many));
  const start = performance.now();
  const result = run('', html);
  const time = performance.now() - start;
  assert.equal(result.added, 5000);
  t.diagnostic(`the import of 5000 bookmarks took ${Math.round(time)} ms`);
  assert.ok(time < 1000, `${time} ms`);
});
