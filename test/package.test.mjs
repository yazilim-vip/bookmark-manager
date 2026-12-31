// The release and the texts for the install, without a browser. They belong to the specs of packaging and contributing.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';
import { notesOf, prepare, publish } from '../scripts/release.mjs';
import { PACKAGE } from '../site/pages.mjs';

const file = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => readFileSync(file(path), 'utf8');
const RAW = 'https://raw.githubusercontent.com/yazilim-vip/bookmark-manager/main/app/INSTALL.md';
const git = (...args) => execFileSync('git', args, { cwd: fileURLToPath(file('')) });

test('Which version is this', () => {
  assert.match(read('app/version.txt'), /^\d+\.\d+\.\d+\n$/);
});

test('The app folder holds every file that the page loads', () => {
  const page = read('app/index.html');
  const loaded = Array.from(page.matchAll(/(?:<script[^>]* src|<link[^>]* href)="([^"]+)"/g), ([, name]) => name);
  assert.ok(loaded.length > 5);
  for (const name of loaded) assert.ok(existsSync(file(`app/${name}`)), name);
  const scripts = readdirSync(file('app/')).filter((name) => /\.(js|css)$/.test(name));
  assert.deepEqual(scripts.sort(), loaded.sort(), 'and no script that the page does not load');
});

test('The text for an agent is the same everywhere', () => {
  const [, text] = read('docs/install.md').match(/```text\n([^`]+)```/);
  assert.ok(text.includes(RAW));
  assert.ok(read('README.md').includes(text));
});

test('The steps for an agent name the project and no provider', () => {
  const steps = read('app/INSTALL.md');
  assert.ok(steps.includes(`\`${PACKAGE}\``));
  assert.doesNotMatch(steps, /claude|codex|copilot|cursor|gemini|openai|\bsudo\b/i);
});

test('A documented server answers only to the same computer', () => {
  const commands = Array.from(read('docs/install.md').matchAll(/```bash\n([^`]+)```/g), ([, command]) => command);
  assert.equal(commands.length, 2);
  for (const command of commands) assert.ok(command.includes('127.0.0.1'), command);
  assert.ok(commands[1].endsWith(' ghcr.io/yazilim-vip/bookmark-manager\n'), 'the image of the release');
});

// The files of a zip with their content, from its list at the end. A folder has a name with a slash at the end.
function filesOf(zip) {
  const end = zip.lastIndexOf('PK\x05\x06', undefined, 'latin1'), files = {};
  let at = zip.readUInt32LE(end + 16);
  for (let left = zip.readUInt16LE(end + 10); left > 0; left--) {
    const [size, name, extra, comment] = [zip.readUInt32LE(at + 20), ...[28, 30, 32].map((offset) => zip.readUInt16LE(at + offset))];
    const local = zip.readUInt32LE(at + 42), start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const data = zip.subarray(start, start + size);
    files[zip.toString('utf8', at + 46, at + 46 + name)] = zip.readUInt16LE(at + 10) ? inflateRawSync(data) : data;
    at += 46 + name + extra + comment;
  }
  return files;
}

test('Open a release', (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'bookmark-manager-release-'));
  t.after(() => rmSync(folder, { recursive: true }));
  const made = prepare(folder), files = filesOf(readFileSync(made.zip));
  const names = git('ls-tree', '-r', '--name-only', 'HEAD', 'app').toString().trim().split('\n');
  assert.ok(names.includes('app/index.html'));
  assert.deepEqual(Object.keys(files).filter((name) => !name.endsWith('/')).sort(), names.sort(), 'the folder app and nothing else');
  assert.deepEqual(Object.keys(files).filter((name) => !name.startsWith('app/')), []);
  for (const name of names) assert.ok(files[name].equals(git('show', `HEAD:${name}`)), name);
  assert.equal(made.tag, `v${files['app/version.txt'].toString().trim()}`);
  assert.equal(made.commit, git('rev-parse', 'HEAD').toString().trim());
  assert.ok(readFileSync(made.notes, 'utf8').trim());
});

test('The notes of a release are those of its version', () => {
  const changelog = '# Changelog\n\nAn introduction.\n\n## v1.10.0\n\n- Ten\n\n## v1.1.0\n\n- One\n- Two\n\n## v1.0.0\n';
  assert.equal(notesOf(changelog, '1.10.0'), '- Ten\n');
  assert.equal(notesOf(changelog, '1.1.0'), '- One\n- Two\n');
  for (const version of ['1.0.0', '1.1', '2.0.0']) assert.throws(() => notesOf(changelog, version), /no notes for v/, version);
  assert.ok(notesOf(read('CHANGELOG.md'), read('app/version.txt').trim()), 'the version of the app has notes');
});

// Stands in for gh, with the releases and the tags that GitHub has.
const MADE = { tag: 'v1.1.0', commit: 'c0ffee', zip: '/x/bookmark-manager.zip', notes: '/x/notes.md' };
function gitHub(releases, tags) {
  const made = [];
  const gh = (...args) => {
    if (args[0] === 'api') return (args[2].endsWith('/releases') ? releases : tags.map((tag) => `refs/tags/${tag}`)).map((line) => `${line}\n`).join('');
    made.push(args);
    return 'https://github.example/v1.1.0\n';
  };
  return { gh, made };
}

test('A new version', () => {
  const { gh, made } = gitHub(['v1.0.0', 'v1.1.0-old'], ['v1.1.0-old']);
  assert.equal(publish(MADE, gh), 'https://github.example/v1.1.0');
  assert.deepEqual(made, [['release', 'create', 'v1.1.0', MADE.zip, '--target', 'c0ffee', '--title', 'v1.1.0', '--notes-file', MADE.notes]]);
});

test('The version exists', () => {
  for (const [releases, tags, message] of [[['v1.1.0', 'v1.0.0'], ['v1.1.0'], /The release v1\.1\.0 exists already/], [[], ['v1.1.0'], /The tag v1\.1\.0 exists already/]]) {
    const { gh, made } = gitHub(releases, tags);
    assert.throws(() => publish(MADE, gh), message);
    assert.deepEqual(made, [], 'no release');
  }
  assert.throws(() => publish(MADE, () => { throw new Error('no network'); }), /no network/, 'a failed question is no answer');
});
