// Where the bookmark folder comes from: the config, or the start command of a container.
// read() gives { folder, place, port, chosen } as they are at this moment. `place` is the folder as the user knows it.
import { readFile } from 'node:fs/promises';
import { isPort, PORT, readConfig } from './config.mjs';
import { Problem } from './problem.mjs';

// A process with a config reads no variable, so two processes can never compute different folders.
export function fromConfig(path) {
  return {
    container: false, config: path, lock: `${path}.lock`,
    async read() {
      const config = await readConfig(path);
      return { ...config, place: config.folder };
    },
  };
}

// The fifth field of a line is the place of the mount. A space in it is written as \040.
const isMounted = (table, folder) => table.split('\n').some((line) => (
  line.split(' ')[4]?.replace(/\\([0-7]{3})/g, (_, code) => String.fromCharCode(parseInt(code, 8))) === folder));

export function fromContainer(env, { folder = '/data', table = '/proc/self/mountinfo', lock = '/tmp/bookmark-manager.lock' } = {}) {
  const port = Number(env.BOOKMARKS_PORT || PORT), place = env.BOOKMARKS_PLACE || folder;
  const hasFolder = async () => isMounted(await readFile(table, 'utf8').catch(() => ''), folder);
  return {
    container: true, lock, hasFolder,
    async read() {
      if (!isPort(port)) throw new Problem('wrong', { reason: `BOOKMARKS_PORT is not a port: ${env.BOOKMARKS_PORT}` });
      if (!await hasFolder()) throw new Problem('not-mounted');
      return { folder, place, port, chosen: false };
    },
    port,
  };
}
