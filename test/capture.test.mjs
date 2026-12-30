// The paste, the data after the `#`, and the code of the button, without a browser.
// Each test has the name of its scenario in the spec of bookmarklet-capture. The scenarios of the page are in capture-page.test.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { load } from './load.mjs';

const { Capture } = load(['format', 'importer', 'edit', 'capture'], ['Capture']);

const URL1 = 'https://example.com/guide';
const TITLE = 'Guide "A & B"';
const TEXTS = { copied: 'Kopyalandı “a” \'b\' %41', notCopied: 'no', blocked: 'blocked' };
const plain = (value) => value && { ...value };
const read = (text) => plain(Capture.read(text));
const fromHash = (hash) => plain(Capture.fromHash(hash));
const hashOf = (url, title) => `#${new URLSearchParams({ url, title })}`;

// Runs the code as Chrome does: without the scheme, and with the percent signs decoded.
// The page is a stand-in that knows only what the button for http uses.
function click(code, { href = URL1, title = TITLE, open } = {}) {
  assert.match(code, /^javascript:[\w%.!~*'()-]+$/, 'no character that an address or a bookmark changes');
  const tab = { opener: 'the page', document: { createElement: () => ({ click() { tab.opened = this; } }), documentElement: { append() {} } } };
  const context = vm.createContext({ URLSearchParams, location: { href }, document: { title }, window: { open: open ?? (() => tab) } });
  const names = Object.keys(context);
  assert.equal(vm.runInContext(decodeURIComponent(code.slice('javascript:'.length)), context), undefined, 'the page stays');
  assert.deepEqual(Object.keys(context), names, 'no global name');
  return tab;
}

// Offer the button

test('The app runs over http', () => {
  for (const app of ['http://localhost:8080/', 'https://me.example:8443/a%20b/%C3%A7/index.html', 'http://localhost/it\'s/"q"/%22%27);alert(1)//?x=%25#old']) {
    assert.equal(Capture.opensApp(app), true);
    const { opened, opener } = click(Capture.code(app, TEXTS));
    assert.deepEqual([opened.href.split('#')[0], opened.rel, opener], [app.split('#')[0], 'noopener noreferrer', null]);
  }
});

test('The app was opened as a file', () => {
  const app = 'file:///Users/me/My%20app/index.html';
  assert.equal(Capture.opensApp(app), false);
  const code = decodeURIComponent(Capture.code(app, TEXTS));
  assert.match(code, /clipboard\.writeText/);
  assert.doesNotMatch(code, /window\.open|file:|My%20app/, 'the page does not see where the app is');
  assert.ok(code.includes(JSON.stringify(TEXTS)));
});

// Open the app with the page

test('Save the open page', () => {
  const code = Capture.code('http://localhost:8080/', TEXTS);
  for (const [href, title] of [[URL1, TITLE], ['https://example.com/?a=1&b=%26%23+c#part%20x', 'Çok 100% + “x” # <b> 🙂'], [URL1, '']]) {
    assert.deepEqual(fromHash(new URL(click(code, { href, title }).opened.href).hash), { url: href, title });
  }
  assert.deepEqual(fromHash(new URL(click(code, { title: ' Two\n  lines ' }).opened.href).hash), { url: URL1, title: 'Two lines' });
  assert.equal(fromHash(new URL(click(code, { title: { localName: 'img' } }).opened.href).hash).title, '', 'an element with the name `title`');
  assert.equal(fromHash(new URL(click(code, { title: 'x'.repeat(5000) }).opened.href).hash).title.length, 1000);
});

test('Data that is not a web address', () => {
  const wrong = ['', '#', '#x', '#url', '#url=', '#title=only', '#%', '#url=%', '#url=%E0%A4%A', '#url=%ff%fe&title=%ff', '#url[]=1', '#__proto__=1',
    '#{"url":1}', hashOf('javascript:alert(1)', TITLE), hashOf('data:text/html,x', ''), hashOf('file:///etc/hosts', ''), hashOf('https://', ''),
    hashOf(`see ${URL1}`, ''), hashOf(`${URL1} is good`, ''), `#${'%'.repeat(1e6)}`, `#url=${'x'.repeat(1e6)}`];
  for (const hash of wrong) assert.equal(fromHash(hash), null, hash.slice(0, 40));
  assert.deepEqual(fromHash(`#url=${URL1}&title=%ff%`), { url: URL1, title: '\ufffd%' }, 'a broken title is only a text');
  assert.equal(fromHash(hashOf(URL1, 'x'.repeat(1e6))).title.length, 1e6);
});

// Paste a page

test('Paste the copy of the button', () => {
  for (const text of [`${TITLE}\n${URL1}`, `${TITLE}\r\n${URL1}\r\n`, `\n\n  ${TITLE} \n\n\t${URL1}  \n\n`, `${TITLE}\r${URL1}`]) {
    assert.deepEqual(read(text), { url: URL1, title: TITLE }, JSON.stringify(text));
  }
});

test('Paste only an address', () => {
  for (const text of [URL1, `  ${URL1}\n`, `\r\n${URL1}`]) assert.deepEqual(read(text), { url: URL1, title: '' });
});

test('Paste something else', () => {
  for (const text of ['', ' \n ', 'Guide', `Look at ${URL1}`, `${URL1} is good`, `${TITLE} ${URL1}`, `${URL1}\n${TITLE}`, `One\nTwo\n${URL1}`,
    'example.com', 'javascript:alert(1)', `${TITLE}\njavascript:alert(1)`, 'http://', 'http:///x', 'x\n'.repeat(1e5)]) assert.equal(read(text), null, text.slice(0, 40));
});
