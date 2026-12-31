// The standard places of the files. Only `setup` computes them, and it writes the result into the config.
// Each function gets the system, so that a test covers all of them on one computer.
import { homedir, userInfo } from 'node:os';
import { posix, win32 } from 'node:path';

const NAME = 'bookmark-manager';
const pathOf = (platform) => (platform === 'win32' ? win32 : posix);

// On Windows, a path such as `\folder` counts as absolute, but its drive depends on the current folder.
export function isFull(path, platform = process.platform) {
  const { isAbsolute, parse } = pathOf(platform);
  return typeof path === 'string' && isAbsolute(path) && (platform !== 'win32' || parse(path).root.length > 1);
}

export function home() {
  const path = homedir();
  return isFull(path) ? path : userInfo().homedir;
}

// The base folders { config, data }. A relative path in a variable counts as not set, as the XDG specification says.
function bases({ platform, env, home: root }) {
  const { join } = pathOf(platform);
  const first = (...paths) => paths.find((path) => isFull(path, platform));
  return platform === 'win32' ? {
    config: first(env.XDG_CONFIG_HOME, env.APPDATA, join(root, 'AppData', 'Roaming')),
    data: first(env.XDG_DATA_HOME, env.LOCALAPPDATA, join(root, 'AppData', 'Local')),
  } : {
    config: first(env.XDG_CONFIG_HOME, join(root, '.config')),
    data: first(env.XDG_DATA_HOME, join(root, '.local', 'share')),
  };
}

export function places(system) {
  const { join } = pathOf(system.platform), { config, data } = bases(system);
  return {
    config: join(config, NAME, 'config.json'),
    folder: join(data, NAME, 'bookmarks'),
    units: join(config, 'systemd', 'user'),
  };
}
