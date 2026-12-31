// The note about the running web part, in a file beside the config, so that the command `stop` can end it.
// No signal is sent: a process number can belong to another program by now, and on Windows a signal ends a process in the
// middle of a save. The web part looks at its note, and it ends when the note does not hold its name any more.
import { randomBytes } from 'node:crypto';
import { readFile, rename } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { create, patiently, remove } from './disk.mjs';
import { whoHas } from './port.mjs';
import { Problem } from './problem.mjs';

const LOOK = 500, PATIENCE = 10000;
const noteOf = (config) => `${config}.running`;
const newName = () => randomBytes(16).toString('hex');

// Returns null when there is no note, and {} when its content is no note.
async function read(path) {
  let text;
  try { text = await patiently(() => readFile(path, 'utf8'), process.platform === 'win32' ? undefined : []); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
  try { return JSON.parse(text) ?? {}; } catch { return {}; }
}
async function write(path, content) {
  const temporary = `${path}.${newName()}.tmp`;
  await create(temporary, JSON.stringify(content));
  try { await patiently(() => rename(temporary, path)); }
  catch (error) { await remove(temporary); throw error; }
}

// Writes the note of this process. `whenAsked` runs when another process asks for the end. Returns a function that
// takes the note away, and a request to end with it: the other process waits for that.
export async function announce(config, whenAsked) {
  const path = noteOf(config), name = newName();
  await write(path, { pid: process.pid, name });
  const timer = setInterval(async () => {
    // A note that is gone or not readable asks for nothing.
    const note = await read(path).catch(() => null);
    if (note && note.name !== name) { clearInterval(timer); whenAsked(); }
  }, LOOK);
  return async () => {
    clearInterval(timer);
    const note = await read(path).catch(() => null);
    // The note of another web part that started since then stays.
    if (note && (note.name === name || note.stop)) await remove(path);
  };
}

function isAlive(pid) {
  try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; }
}

// Ends the web part that runs with this config, and waits for its end. Returns false when none runs.
export async function stop(config, { folder, port }, patience = PATIENCE) {
  const path = noteOf(config), note = await read(path);
  if (note?.pid && !isAlive(note.pid)) { await remove(path); return false; }
  if (!note) {
    const found = await whoHas(port);
    if (!found?.isApp || found.place !== folder) return false;
  }
  await write(path, { stop: newName() });
  for (const end = performance.now() + patience; performance.now() < end;) {
    await sleep(50);
    if (await read(path) === null) return true;
  }
  // Nobody took the note away, so nobody may find it later.
  await remove(path);
  if (!await whoHas(port)) return false;
  throw new Problem('wrong', { reason: `The program at http://localhost:${port} does not end. It is not the one of the config ${config}, or it hangs. Stop it in the way that started it.` });
}
