// The config: { folder, port, chosen }. A field that the program does not know stays.
import { randomBytes } from 'node:crypto';
import { readFile, realpath, rename } from 'node:fs/promises';
import { create, patiently, remove } from './disk.mjs';
import { isFull } from './places.mjs';
import { Problem } from './problem.mjs';

export const PORT = 8080;
export const isPort = (port) => Number.isInteger(port) && port > 0 && port < 65536;

async function read(path) {
  const bad = (reason, more) => new Problem('config', { path, reason, ...more });
  let text, raw;
  try { text = await patiently(() => readFile(path, 'utf8'), process.platform === 'win32' ? undefined : []); }
  catch (error) { throw error.code === 'ENOENT' ? bad('it does not exist', { isMissing: true }) : bad(`it is not readable (${error.code})`); }
  try { raw = JSON.parse(text.replace(/^\ufeff/, '')); } catch { throw bad('it is not valid JSON'); }
  if (!isFull(raw?.folder)) throw bad('it names no folder with a full path');
  if (raw.port !== undefined && !isPort(raw.port)) throw bad('its port is not a number from 1 to 65535');
  return raw;
}

export async function readConfig(path) {
  const { folder, port = PORT, chosen } = await read(path);
  return { folder, port, chosen: chosen === true };
}

// Writes a new file and renames it, so no process reads half of it. A config that is a link stays one, because some
// people keep their configs in another folder.
async function write(path, content) {
  const target = await realpath(path).catch(() => path), temporary = `${target}.${randomBytes(8).toString('hex')}.tmp`;
  await create(temporary, `${JSON.stringify(content, null, 2)}\n`);
  try { await patiently(() => rename(temporary, target)); }
  catch (error) { await remove(temporary); throw error; }
}

export const createConfig = write;
export const changeConfig = async (path, fields) => write(path, { ...await read(path), ...fields });
