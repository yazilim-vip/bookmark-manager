// The command `setup`: it computes the places once, writes the config, and creates the files that are missing.
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createConfig, isPort, PORT, readConfig } from './config.mjs';
import { can } from './bookmarks.mjs';
import { PRIVATE } from './disk.mjs';
import { examine, prepare } from './folder.mjs';
import { withLock } from './lock.mjs';
import { stableNode } from './node.mjs';
import { home, places } from './places.mjs';
import { firstFree, whoHas } from './port.mjs';
import { Problem } from './problem.mjs';
import { version } from './rules.mjs';
import { startEntry } from './start.mjs';

const MAIN = fileURLToPath(new URL('./main.mjs', import.meta.url));
export const commandOf = (name, config, node = stableNode()) => [node, MAIN, name, '--config', config];

const makeFolder = (path) => mkdir(path, { recursive: true, mode: PRIVATE.folder });

// An app with the same folder is the one of an earlier installation, so its port stays.
export async function portFor(folder, first = PORT) {
  const found = await whoHas(first);
  return found?.isApp && found.place === folder ? first : firstFree(first);
}

async function createAll(config, folder, port) {
  const { folder: path, exists } = await examine(folder, { mayBeMissing: true });
  if (!exists) await makeFolder(path);
  await prepare(path);
  await createConfig(config, { folder: path, port: port ?? await portFor(path), chosen: false });
}

// `warn` gets a text for the user. Returns the object that the command prints.
export async function setup({ config: given, folder, port }, warn) {
  if (port !== undefined && !isPort(port)) throw new Problem('wrong', { reason: 'The port is not a number from 1 to 65535.' });
  // With a path for the config, no XDG variable counts. The other processes with this path do not see it either.
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !given || !name.startsWith('XDG_')));
  const system = { platform: process.platform, env, home: home(), uid: process.getuid?.() };
  const standard = places(system), config = given ?? standard.config;

  await makeFolder(dirname(config));
  await withLock(`${config}.lock`, async () => {
    const known = await readConfig(config).catch((error) => { if (error.details?.isMissing) return null; throw error; });
    if (!known) { await createAll(config, folder ?? standard.folder, port); return; }
    if (folder !== undefined || port !== undefined) warn(`The config ${config} exists, so its folder and its port stay.`);
    if (!await can(known.folder)) {
      // The user chose this folder. It can be on a disk that is not connected, and an empty one would hide that.
      if (known.chosen) { warn(`The bookmark folder ${known.folder} does not exist. Choose another one in the app.`); return; }
      await makeFolder(known.folder);
    }
    await prepare(known.folder);
  });

  const now = await readConfig(config), node = stableNode();
  const [serve, stop, [command, ...args]] = ['serve', 'stop', 'mcp'].map((name) => commandOf(name, config, node));
  return {
    version: version(), config, folder: now.folder, address: `http://localhost:${now.port}`, node, serve, stop,
    tools: { name: 'bookmarks', command, args },
    start: startEntry({ ...system, units: standard.units, command: serve, stop }),
  };
}
