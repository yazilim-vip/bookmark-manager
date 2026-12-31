// A lock between processes: a file that its holder renews. A process number says nothing between a container and the
// computer, so a lock is old when it did not change for some time. Each process measures this time with its own clock,
// because the clock of the disk can differ.
import { randomUUID } from 'node:crypto';
import { readFileSync, statSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { isBlocked, PRIVATE, remove } from './disk.mjs';
import { Problem } from './problem.mjs';

const RENEW = 1000, OLD = 5000, PATIENCE = 20000;
const isWindows = process.platform === 'win32';

const quietly = (action, otherwise) => { try { return action(); } catch { return otherwise; } };
const holderOf = (path) => quietly(() => readFileSync(path, 'utf8'), null);
const stateOf = (path) => quietly(() => `${statSync(path, { bigint: true }).mtimeNs} ${readFileSync(path, 'utf8')}`, null);

// Returns false when the file exists. On Windows, a file that is just being removed gives another error.
function take(path, holder) {
  try {
    writeFileSync(path, holder, { flag: 'wx', mode: PRIVATE.file });
    return true;
  } catch (error) {
    if (error.code === 'EEXIST' || (isWindows && isBlocked(error))) return false;
    throw error;
  }
}

// Removes an old lock. Two processes can find it old at once, and the second one must not remove the new lock of the
// first one. So only the holder of a second file looks once more and removes it, with nothing in between.
function removeOld(path, seen) {
  const guard = `${path}.old`;
  if (!take(guard, '')) {
    // A process that ended exactly here left it.
    if (quietly(() => Date.now() - statSync(guard).mtimeMs > 2 * OLD, false)) quietly(() => unlinkSync(guard));
    return;
  }
  try { if (stateOf(path) === seen) quietly(() => unlinkSync(path)); }
  finally { quietly(() => unlinkSync(guard)); }
}

// Runs the action with the lock. It gets a function that says if the lock is still its own: a computer that slept can
// lose it. The action asks directly before it replaces a file.
export async function withLock(path, action, { old = OLD, patience = PATIENCE } = {}) {
  const holder = `${process.pid} ${randomUUID()}`, start = performance.now();
  for (let seen = null, since = start; !take(path, holder);) {
    const now = performance.now(), state = stateOf(path);
    if (now - start > patience) throw new Problem('busy');
    if (state !== seen) { seen = state; since = now; }
    else if (state !== null && now - since > old) removeOld(path, seen);
    await sleep(5 + Math.random() * 20);
  }
  const isMine = () => holderOf(path) === holder;
  const renewal = setInterval(() => { if (isMine()) quietly(() => utimesSync(path, new Date(), new Date())); }, RENEW);
  try { return await action(isMine); }
  finally {
    clearInterval(renewal);
    if (isMine()) await remove(path);
  }
}
