// The texts of both languages, and the choice of the language, without a browser.
// Each test has the name of its scenario in the spec of interface-language. The scenarios of the page are in language-page.test.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const { Language, English, Turkish } = load(['texts'], ['Language', 'English', 'Turkish']);

const kindOf = (value) => {
  if (Array.isArray(value)) return `list of ${value.length}`;
  return typeof value === 'function' ? `function of ${value.length}` : typeof value;
};
// Names each text that only one of the languages has, or that has another kind in the other one.
function differences(en, tr, path = '') {
  return [...new Set([...Object.keys(en), ...Object.keys(tr)])].flatMap((key) => {
    const name = `${path}${key}`;
    if (!Object.hasOwn(en, key)) return [`${name} is missing in English`];
    if (!Object.hasOwn(tr, key)) return [`${name} is missing in Turkish`];
    if (kindOf(en[key]) !== kindOf(tr[key])) return [`${name} is a ${kindOf(en[key])} in English and a ${kindOf(tr[key])} in Turkish`];
    return typeof en[key] === 'object' ? differences(en[key], tr[key], `${name}.`) : [];
  });
}

test('A text is missing', () => {
  assert.deepEqual(differences(English, Turkish), []);

  // The check itself finds each kind of a difference.
  const { retry, ...without } = English;
  assert.deepEqual(differences(without, Turkish), ['retry is missing in English']);
  assert.deepEqual(differences(English, { ...Turkish, bin: { ...Turkish.bin, restore: undefined, more: 'x' } }),
    ['bin.restore is a string in English and a undefined in Turkish', 'bin.more is missing in English']);
  assert.deepEqual(differences({ ...English, all: () => 'All' }, Turkish), ['all is a function of 0 in English and a string in Turkish']);
  assert.deepEqual(differences({ ...English, openFolder: () => '' }, Turkish), ['openFolder is a function of 0 in English and a function of 1 in Turkish']);
  const { steps } = English.importer;
  assert.deepEqual(differences({ ...English, importer: { ...English.importer, steps: steps.slice(1) } }, Turkish),
    ['importer.steps is a list of 2 in English and a list of 3 in Turkish']);
});

test('No text is empty, and a number has the right word', () => {
  const walk = (texts, path) => Object.entries(texts).forEach(([key, value]) => {
    const name = `${path}.${key}`;
    if (typeof value === 'object') { walk(value, name); return; }
    if (typeof value === 'string') { if (!/steps\.\d\.[12]$/.test(name)) assert.ok(value.trim(), name); return; }
    for (const n of [0, 1, 2]) assert.ok(value(n, n).trim(), name);
  });
  walk(English, 'English');
  walk(Turkish, 'Turkish');
  assert.deepEqual([0, 1, 2].map(English.search.results), ['0 results', '1 result', '2 results']);
});

test('No English text is still a Turkish one', () => {
  const textsOf = (texts, path = '') => Object.entries(texts).flatMap(([key, value]) => (
    typeof value === 'object' ? textsOf(value, `${path}${key}.`) : [[`${path}${key}`, typeof value === 'function' ? value('x', 'x') : value]]));
  const turkish = new Map(textsOf(Turkish)), english = textsOf(English);
  assert.deepEqual(english.filter(([, text]) => /[çğıöşü]/i.test(text)), []);
  assert.deepEqual(english.filter(([name, text]) => text && turkish.get(name) === text).map(([name]) => name), ['search.enter', 'importer.steps.0.1'], 'only a key and an address are equal');
});

test('A browser in Turkish, and a browser in another language', () => {
  const cases = [[['tr'], 'tr'], [['tr-TR', 'tr', 'en-US'], 'tr'], [['TR-tr'], 'tr'], [['de', 'tr', 'en'], 'tr'], [['en-GB', 'tr'], 'en'], [['en'], 'en'],
    [['de-DE', 'de'], 'en'], [['de', 'en-US', 'tr'], 'en'], [[], 'en'], [['trv', 'enm', 'constructor', ''], 'en']];
  for (const [languages, code] of cases) {
    assert.equal(Language.preferred(languages), code, String(languages));
    const app = load(['texts'], ['Language', 'Texts', 'English', 'Turkish'], { languages });
    assert.equal(app.Language.code, code);
    assert.equal(app.Texts, code === 'tr' ? app.Turkish : app.English);
  }
});

test('The choice of the user wins, and a value that is no language does not count', () => {
  const start = (stored, languages) => load([], ['Language'], { languages, storage: { getItem: () => stored } }).Language.code;
  assert.deepEqual([start('en', ['tr']), start('tr', ['en']), start('de', ['tr']), start('toString', ['tr']), start('', ['en'])], ['en', 'tr', 'tr', 'tr', 'en']);
});

test('The browser refuses the storage', () => {
  const refuse = () => { throw new Error('refused'); };
  const start = (storage) => load([], ['Language'], { languages: ['tr'], storage }).Language;
  for (const storage of [{ getItem: refuse, setItem: refuse, removeItem: refuse }, { getItem: () => null, setItem: refuse }, undefined, null]) {
    const language = start(storage ?? { get getItem() { return refuse(); }, get setItem() { return refuse(); } });
    assert.deepEqual([language.code, language.canStore(), language.store('en')], ['tr', false, false]);
  }

  const values = new Map();
  const works = start({ getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, v), removeItem: (k) => values.delete(k) });
  assert.deepEqual([works.canStore(), values.size], [true, 0], 'the question stores nothing');
  assert.deepEqual([works.store('en'), works.canStore(), [...values.values()]], [true, true, ['en']]);
});
