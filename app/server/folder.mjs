// The choice of a bookmark folder: the check of a path, the files that are missing, and the change of the config.
import { randomBytes } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, realpath, stat } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { can, FILE, RULES } from './bookmarks.mjs';
import { changeConfig } from './config.mjs';
import { create, isBlocked, remove } from './disk.mjs';
import { withLock } from './lock.mjs';
import { home, isFull } from './places.mjs';
import { Problem } from './problem.mjs';
import { AGENT_RULES, APP } from './rules.mjs';

const { F_OK, R_OK, W_OK } = constants;

// People paste a path with quotes around it, or with `~` for their home folder.
export function pathFrom(text) {
  const path = text.trim().replace(/^(["'])(.*)\1$/s, '$2').trim();
  return /^~(?=$|[\\/])/.test(path) ? join(home(), path.slice(1)) : path;
}

const isInside = (path, parent) => {
  const way = relative(parent, path);
  return way !== '..' && !way.startsWith(`..${sep}`) && !isAbsolute(way);
};
const isApp = async (path) => (await Promise.all(['index.html', 'format.js', 'folder.js'].map((name) => can(join(path, name), F_OK)))).every(Boolean);

// An update replaces the folder of an app with everything in it. A folder above the app is no place for new bookmarks
// either, but older versions allowed it. So it stays possible for bookmarks that are there already.
async function touchesApp(folder, hasBookmarks) {
  const path = await realpath(folder), app = await realpath(APP);
  if (isInside(path, app) || (isInside(app, path) && !hasBookmarks)) return true;
  for (let at = path; ; at = dirname(at)) {
    if (await isApp(at)) return true;
    if (at === dirname(at)) return false;
  }
}

// Checks a path as the user gave it, and changes nothing. Returns { folder, exists, hasBookmarks }.
// With `mayBeMissing`, a folder that does not exist is right.
export async function examine(text, { mayBeMissing = false } = {}) {
  let folder = pathFrom(text);
  const refuse = (code, more) => { throw new Problem(code, { folder, ...more }); };
  if (!isFull(folder)) refuse('relative');
  folder = resolve(folder);
  const found = await stat(folder).catch((error) => (isBlocked(error) ? refuse('not-writable') : null));
  if (!found) {
    if (!mayBeMissing) refuse('missing');
    let above = dirname(folder);
    while (!await can(above, F_OK) && above !== dirname(above)) above = dirname(above);
    if (await touchesApp(above, true)) refuse('app');
    return { folder, exists: false, hasBookmarks: false };
  }
  if (!found.isDirectory()) refuse('not-a-folder');
  const files = {};
  for (const name of [FILE, RULES]) {
    files[name] = await lstat(join(folder, name)).catch((error) => (error.code === 'ENOENT' ? null : refuse('not-writable')));
    if (files[name]?.isSymbolicLink()) refuse('link', { name });
  }
  const hasBookmarks = files[FILE] !== null;
  if (await touchesApp(folder, hasBookmarks)) refuse('app');
  if (hasBookmarks && (!files[FILE].isFile() || !await can(join(folder, FILE), R_OK | W_OK))) refuse('not-writable');
  // Only a real file shows if the system lets the program write here.
  const probe = join(folder, `${FILE}.${randomBytes(8).toString('hex')}.tmp`);
  await create(probe, '').catch(() => refuse('not-writable'));
  await remove(probe);
  return { folder, exists: true, hasBookmarks };
}

// Creates the files that are missing. A file that exists stays as it is, also when it is a link.
export async function prepare(folder) {
  for (const [name, content] of [[FILE, ''], [RULES, AGENT_RULES]]) {
    await create(join(folder, name), content).catch((error) => { if (error.code !== 'EEXIST') throw error; });
  }
}

// Changes the folder in use. The old folder stays as it is. Without `start`, a folder without bookmarks is refused, so
// that the user decides first. The choice of the folder in use, with its bookmarks, changes only the config.
export async function choose(source, text, start) {
  const now = await source.read();
  const { folder, hasBookmarks } = await examine(text);
  if (!hasBookmarks && !start) throw new Problem('no-bookmarks', { folder });
  try {
    await withLock(source.lock, async () => {
      if (folder !== now.folder || !hasBookmarks) await prepare(folder);
      await changeConfig(source.config, { folder, chosen: true });
    });
  } catch (error) {
    throw error instanceof Problem ? error : new Problem('not-saved', { folder, cause: error });
  }
}
