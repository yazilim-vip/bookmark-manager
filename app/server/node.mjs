// The path of Node.js for the commands that the user keeps. It must stay valid after an update of Node.js.
import { accessSync, constants, realpathSync } from 'node:fs';
import { delimiter, isAbsolute, join } from 'node:path';
import { home } from './places.mjs';

const isWindows = process.platform === 'win32';
const realOf = (path) => { try { accessSync(path, constants.X_OK); return realpathSync(path); } catch { return null; } };

// A folder such as `Cellar/node/26.5.1` or `node-v22.3.0` goes with the next update. A folder such as `node@22` stays.
const hasVersion = (path) => /[\\/][^\\/]*\d+\.\d+[^\\/]*(?=[\\/])/.test(path);
// This version manager makes a link for each terminal and removes it later.
const isShort = (path) => path.includes('fnm_multishells');

const usual = () => (isWindows
  ? [join(process.env.ProgramFiles ?? 'C:\\Program Files', 'nodejs', 'node.exe')]
  : ['/opt/homebrew/bin/node', '/usr/local/bin/node', '/usr/bin/node', '/home/linuxbrew/.linuxbrew/bin/node',
    join(home(), '.local', 'share', 'fnm', 'aliases', 'default', 'bin', 'node')]);

// The usual places come first, so the answer depends as little as possible on the terminal. A shim that chooses the
// version by the project is another program, so it does not lead to the same file.
export function stableNode({ running = process.execPath, search = process.env.PATH ?? '', places = usual() } = {}) {
  const name = isWindows ? 'node.exe' : 'node', wanted = realOf(running);
  const searched = search.split(delimiter).filter((folder) => isAbsolute(folder)).map((folder) => join(folder, name));
  return [...places, process.argv0, ...searched, running]
    .find((path) => isAbsolute(path) && !hasVersion(path) && !isShort(path) && realOf(path) === wanted) ?? running;
}
