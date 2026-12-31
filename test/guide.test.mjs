// The README, the guide, and their pictures, without a browser. They belong to the spec of product-guide.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { llms } from '../site/agents.mjs';
import { GROUPS, NOTES, PACKAGE, SUMMARY } from '../site/pages.mjs';
import { load } from './load.mjs';

const { English } = load(['texts'], ['English']);
const file = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => readFileSync(file(path), 'utf8');
const DOCUMENTS = ['README.md', ...readdirSync(file('docs/')).filter((name) => name.endsWith('.md')).map((name) => `docs/${name}`)];
// The pages for a user, in the order of the site. The other documents are for a developer.
const PAGES = GROUPS.filter(({ label }) => label !== 'Development').flatMap(({ docs }) => docs).map((name) => `docs/${name}.md`);
const withoutCode = (text) => text.replace(/^```[^]*?^```$/gm, '').replace(/`[^`\n]*`/g, '');
const picturesOf = (path) => Array.from(read(path).matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g), ([, text, target]) => ({ path, text, target, url: new URL(target, file(path)) }));

test('The first visit', () => {
  assert.ok(picturesOf('README.md').length > 0);
  assert.match(read('README.md'), /\]\(docs\/install\.md\)/, 'a link to the other ways');
  assert.ok(read('docs/install.md').includes(PACKAGE), 'where the download is');
});

// The text stands alone, so that a person copies nothing else with it. A release holds the steps of its own version.
test('Which steps the agent reads', () => {
  const version = read('app/version.txt').trim(), address = `https://raw.githubusercontent.com/yazilim-vip/bookmark-manager/v${version}/app/INSTALL.md`;
  const text = `\`\`\`text\nInstall or update Bookmark Manager for me. Read this file completely first, and follow its steps:\n${address}\n\`\`\`\n`;
  for (const name of ['README.md', 'docs/install.md', 'docs/quick-start.md']) {
    assert.equal(read(name).split(text).length, 2, `${name} holds the text for an agent once, with the version ${version}`);
  }
  for (const name of ['README.md', 'docs/quick-start.md']) {
    assert.match(read(name).split(text)[1], /^\n\[[^\]]+\]\((docs\/)?install\.md\)/, `${name}: only a link after the text`);
  }
  for (const name of [...DOCUMENTS, 'site/pages.mjs']) {
    for (const [found] of read(name).matchAll(/https:\S+INSTALL\.md/g)) assert.equal(found, address, name);
    for (const [, tag] of read(name).matchAll(/ghcr\.io\/yazilim-vip\/bookmark-manager:([\d.]+)/g)) assert.equal(tag, version, name);
  }
});

// A control of Chrome has no text in the app. `Export bookmarks` is not here, because the app names it too.
const OF_CHROME = ['Allow on every visit'];
const textsOf = (value) => {
  if (typeof value === 'string') return [value];
  if (typeof value === 'function') return [value(1), value(5)];
  return Object.values(value).flatMap(textsOf);
};

test('Follow the guide', () => {
  const known = new Set([...textsOf(English), ...OF_CHROME]);
  for (const path of ['README.md', ...PAGES]) {
    const bold = Array.from(withoutCode(read(path)).matchAll(/\*\*([^*]+)\*\*/g), ([, text]) => text);
    assert.deepEqual(bold.filter((text) => !known.has(text)), [], `${path}: a bold text that the English app does not have`);
  }
  const steps = [['quick-start', '2. Open the app'], ['your-data', 'Choose another folder'], ['install', 'With a double click'], ['import'], ['find'], ['edit', 'Edit a bookmark'], ['edit', 'Undo a change'], ['save-a-page'], ['agent']];
  for (const [name, title] of steps) {
    const page = read(`docs/${name}.md`), part = title ? page.split(/^## /m).find((text) => text.startsWith(`${title}\n`)) : page;
    assert.match(part ?? '', /!\[[^\]]+\]\(images\//, `${name}, ${title ?? 'the page'}: a picture`);
  }
});

test('Make the pictures again', () => {
  const shown = DOCUMENTS.flatMap(picturesOf);
  for (const { path, text, target, url } of shown) {
    assert.ok(existsSync(url), `${path}: ${target} does not exist`);
    assert.ok(text.trim().length > 10, `${path}: ${target} has no alternative text`);
  }
  const names = [...new Set(shown.map(({ url }) => url.pathname.split('/').at(-1)))].sort();
  assert.deepEqual(readdirSync(file('docs/images/')).sort(), names, 'each picture is in a document');
  const made = Array.from(read('docs/pictures.mjs').matchAll(/ picture\(page, '([^']+)'/g), ([, name]) => `${name}.png`);
  assert.deepEqual(made.sort(), names, 'docs/pictures.mjs makes each picture');
});

test('Each link to a file of the repository works', () => {
  const anchorsOf = (text) => Array.from(withoutCode(text).matchAll(/^#+ (.+)$/gm), ([, title]) => title.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').replaceAll(' ', '-'));
  for (const path of DOCUMENTS) {
    for (const [, target] of withoutCode(read(path)).matchAll(/\]\((?!https?:)([^)]+)\)/g)) {
      const [name, anchor] = target.split('#'), url = name ? new URL(name, file(path)) : file(path);
      assert.ok(existsSync(url), `${path}: ${target}`);
      if (anchor) assert.ok(anchorsOf(readFileSync(url, 'utf8')).includes(anchor), `${path}: ${target}`);
    }
  }
});

test('An agent finds the pages', () => {
  const text = llms({ title: 'Bookmark Manager', summary: SUMMARY, notes: NOTES, groups: GROUPS, folder: fileURLToPath(file('docs/')) });
  assert.match(text, /^# Bookmark Manager\n\n> .+\n\n/, 'the start that llmstxt.org names');
  const [install] = read('docs/install.md').match(/https:\S+INSTALL\.md/);
  assert.ok(text.includes(install), 'the steps to install the app');
  const listed = Array.from(text.matchAll(/^- \[[^\]]+\]\((?!https:)([^)]+)\): \S/gm), ([, name]) => `docs/${name}`);
  assert.deepEqual(listed.sort(), DOCUMENTS.filter((path) => path !== 'README.md').sort(), 'each document is in site/pages.mjs');
});
