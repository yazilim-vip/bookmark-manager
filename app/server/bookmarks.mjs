// The bookmark file: reading, and the safe save. folder.mjs checks and prepares another folder.
import { createHash, randomBytes } from 'node:crypto';
import { constants, lstatSync, readFileSync, renameSync } from 'node:fs';
import { access, lstat, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { create, isBlocked, patiently, readRegular, remove } from './disk.mjs';
import { withLock } from './lock.mjs';
import { Problem } from './problem.mjs';

export const FILE = 'bookmarks.jsonl', RULES = 'AGENTS.md';
const TRIES = 5;
const { W_OK, X_OK } = constants;

// The folder belongs to the stamp, so a page that shows another folder can never save. In a container the path is always
// the same, and only the place on the computer differs.
const stampOf = ({ folder, place }, bytes) => createHash('sha256').update(`${folder}\0${place}\0`).update(bytes).digest('hex');
const isFolder = (path) => stat(path).then((found) => found.isDirectory(), (error) => {
  if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return false;
  throw error;
});
export const can = (path, mode) => access(path, mode).then(() => true, () => false);

// Returns { bytes, mode, stamp }. `now` is the result of read() of a source.
export async function read(now) {
  const { folder, place } = now;
  const problem = (code, more) => new Problem(code, { folder, place, ...more });
  try {
    const found = await readRegular(join(folder, FILE));
    if (found) return { ...found, stamp: stampOf(now, found.bytes) };
    throw problem(await isFolder(folder) ? 'no-file' : 'gone');
  } catch (error) {
    if (error.code === 'link') throw problem('link', { name: FILE });
    if (error instanceof Problem && error.details.folder) throw error;
    throw problem(error.code === 'ENOTDIR' ? 'gone' : 'not-readable');
  }
}

// Whether an agent finds the rules in the folder: `own`, `foreign`, or `missing`.
async function rulesOf(folder) {
  try {
    const found = await readRegular(join(folder, RULES));
    if (!found) return 'missing';
    return found.bytes.includes(FILE) ? 'own' : 'foreign';
  } catch (error) { return error.code === 'ENOTDIR' ? 'missing' : 'foreign'; }
}

async function canWrite(folder) {
  const file = join(folder, FILE);
  return await can(folder, W_OK | X_OK) && (await can(file, W_OK) || !await can(file, constants.F_OK));
}

export const describe = async ({ folder, place, chosen }) => (
  { folder, place, canWrite: await canWrite(folder), chosen, rules: await rulesOf(folder) });

// The save

// A process that ended during a save left its new file.
const isLeft = (name) => /^bookmarks\.jsonl\.[\da-f]{16}\.tmp$/.test(name);
async function clean(folder) {
  for (const name of (await readdir(folder).catch(() => [])).filter(isLeft)) {
    const path = join(folder, name), found = await lstat(path).catch(() => null);
    if (found?.isFile() && Date.now() - found.mtimeMs > 60_000) await remove(path);
  }
}

async function makeCopy(folder, bytes) {
  const time = new Date().toISOString().slice(0, 19).replaceAll(':', '-');
  for (let i = 1; ; i++) {
    const name = `bookmarks.backup-${time}${i > 1 ? `-${i}` : ''}.jsonl`;
    try { await create(join(folder, name), bytes); return name; }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
  }
}

// Returns null when another program changed the file, so the change has to run again.
async function saveOnce(now, change, isMine, rename) {
  const before = await read(now), result = change(before);
  if (!result.bytes) return result;
  const { folder } = now, file = join(folder, FILE), temporary = `${file}.${randomBytes(8).toString('hex')}.tmp`;
  let copy = null, saved = false;
  // An editor knows no lock. So the last look and the rename stand together, with nothing in between.
  const replace = () => {
    if (!isMine() || !lstatSync(file).isFile() || !readFileSync(file).equals(before.bytes)) return false;
    rename(temporary, file);
    return true;
  };
  try {
    await clean(folder);
    // A rename would also replace a file that the user made read-only.
    await access(file, W_OK);
    await create(temporary, result.bytes, before.mode);
    if (result.copy) copy = await makeCopy(folder, before.bytes);
    try { saved = await patiently(replace); }
    catch (error) {
      if (error.code === 'ENOENT') return null;
      throw isBlocked(error) ? new Problem('busy', now) : error;
    }
    return saved ? { ...result, now, copy, stamp: stampOf(now, result.bytes) } : null;
  } finally {
    if (!saved) {
      await remove(temporary);
      if (copy) await remove(join(folder, copy));
    }
  }
}

// Saves a change. `change` gets { bytes, stamp } of the file and returns { bytes }, with `copy` when the old file needs
// a copy, or a result without `bytes` when there is nothing to save. It can run more than once.
// The folder is read inside of the lock, and a change of the folder takes the same lock.
export async function save(source, change, { rename = renameSync } = {}) {
  let now = await source.read();
  try {
    for (let left = TRIES; left > 0; left--) {
      const result = await withLock(source.lock, async (isMine) => {
        now = await source.read();
        return saveOnce(now, change, isMine, rename);
      });
      if (result) return result;
    }
  } catch (error) {
    if (error instanceof Problem) throw error.code === 'busy' ? new Problem('busy', now) : error;
    throw new Problem('not-saved', { ...now, cause: error });
  }
  throw new Problem('busy', now);
}
