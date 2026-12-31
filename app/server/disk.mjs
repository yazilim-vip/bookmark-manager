// Safe reading and writing of one file. Everything that the program creates belongs to the user only.
import { constants } from 'node:fs';
import { lstat, open, unlink } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { Problem } from './problem.mjs';

export const PRIVATE = { file: 0o600, folder: 0o700 };

// On Windows, a virus scanner or a sync service can hold a file open for a moment. The waits are in milliseconds.
const WAITS = [20, 50, 100, 200, 400, 800, 1000];
export const isBlocked = (error) => ['EPERM', 'EACCES', 'EBUSY'].includes(error.code);

export async function patiently(action, waits = WAITS) {
  for (const wait of waits) {
    try { return await action(); }
    catch (error) { if (!isBlocked(error)) throw error; }
    await sleep(wait);
  }
  return action();
}
// On other systems, one of these codes at a read is a missing permission, and a second try does not help.
const readWaits = process.platform === 'win32' ? WAITS : [];

// Returns { bytes, mode }, or null when there is no such file. A link and anything else that is no file are an error.
export async function readRegular(path) {
  const asProblem = (error) => {
    if (error.code === 'ENOENT') return null;
    throw error.code === 'ELOOP' ? new Problem('link') : error;
  };
  return patiently(async () => {
    const found = await lstat(path);
    if (found.isSymbolicLink()) throw new Problem('link');
    if (!found.isFile()) throw new Problem('not-readable');
    // The flag also refuses a link that took the place of the file since the line above. Windows does not have it.
    const file = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
    try { return { bytes: await file.readFile(), mode: found.mode & 0o777 }; }
    finally { await file.close(); }
  }, readWaits).catch(asProblem);
}

// Creates a new file, and never writes into one that exists or through a link.
export async function create(path, content, mode = PRIVATE.file) {
  const file = await open(path, 'wx', PRIVATE.file);
  try {
    await file.writeFile(content);
    if (mode !== PRIVATE.file) await file.chmod(mode);
    await file.sync();
    await file.close();
  } catch (error) {
    await file.close().catch(() => {});
    await unlink(path).catch(() => {});
    throw error;
  }
}

export const remove = (path) => patiently(() => unlink(path)).catch(() => {});
