'use strict';

// The access to the bookmark folder through the local program, with the interface of Folder. The program writes a mark
// with a random value into the page that it serves. Without the mark, this file sends no request.
//
// A handle is { name, folder, place, canChange, canWrite, chosen, rules }, and the app adds `isGone`. `folder` is the path for the program, and
// `place` is the path that the user knows. A problem is an error with a `code`: one of the program, or
//   down     the program does not answer
//   moved    the program uses another folder than the handle, so nothing was saved
//   failed   an answer that this file does not know
const Remote = (() => {
  const TRIES = 5, WAIT = 15000;
  const MARK = /<meta name="program" content="([0-9a-f]{64})">/;
  let value = document.querySelector('meta[name="program"]')?.content ?? null;
  const isOn = value !== null;

  let shown = null; // the handle of the folder in use, or null after the program took another one
  let isDown = false, isOutdated = false, renewing = null;

  const problem = (code, { folder, path, name } = {}) => Object.assign(new Error(code), { code, folder, path, file: name });

  // One request. The answer is complete, because the program can also stop in the middle of it.
  async function send(address, { method = 'GET', headers = {}, body } = {}) {
    try {
      const own = address.startsWith('api/') ? { 'X-Bookmark-Manager': value } : {};
      const answer = await fetch(address, { method, body, headers: { ...headers, ...own }, cache: 'no-store', signal: AbortSignal.timeout(WAIT) });
      return { status: answer.status, headers: answer.headers, bytes: new Uint8Array(await answer.arrayBuffer()) };
    } catch {
      isDown = true;
      throw problem('down');
    }
  }
  const textOf = ({ bytes }) => new TextDecoder().decode(bytes);
  function jsonOf(answer) {
    try { return JSON.parse(textOf(answer)) ?? {}; } catch { return {}; }
  }

  const readVersion = () => send('version.txt').then((answer) => (answer.status === 200 ? textOf(answer).trim() : null), () => null);
  const version = isOn ? readVersion() : null; // the one of this page

  // After a new start, the program has a new value. It stands in its page. The folder and the version can also be others.
  async function renewNow() {
    isDown = true;
    const page = await send('./'), next = page.status === 200 ? textOf(page).match(MARK)?.[1] : null;
    if (!next) {
      isOutdated = page.status === 200; // something else answers here now, for example the app without the program
      throw problem('down');
    }
    value = next;
    const [before, now] = [await version, await readVersion()];
    isOutdated = before !== null && now !== null && before !== now;
    if (shown) {
      const answer = await send('api/folder'), info = jsonOf(answer);
      if (answer.status !== 200) throw problem(info.error && info.error !== 'refused' ? info.error : 'down', info);
      // A container always names the same folder, so the place counts too.
      if (info.folder !== shown.folder || info.place !== shown.place) shown = null;
    }
    isDown = false;
  }
  const renew = () => (renewing ??= renewNow().finally(() => { renewing = null; }));

  // A request below `api/`. With `handle`, it is only sent while its folder is in use.
  async function ask(address, options, handle = null) {
    for (let isAgain = false; ; isAgain = true) {
      if (isDown || isAgain) await renew();
      if (handle && handle !== shown) throw problem('moved');
      const answer = await send(address, options);
      if (answer.status < 400) return answer;
      const info = jsonOf(answer);
      if (info.error !== 'refused') throw problem(info.error ?? 'failed', info);
      if (isAgain) { isDown = true; throw problem('down'); }
    }
  }

  // The same folder keeps its handle, so the page keeps its view and its undos.
  function handleOf(answer) {
    const { folder, place, canChange, canWrite, chosen, rules } = jsonOf(answer);
    if (typeof folder !== 'string' || typeof place !== 'string') throw problem('failed');
    if (shown?.folder !== folder || shown.place !== place) shown = {};
    return Object.assign(shown, { name: place, folder, place, canChange, canWrite, chosen, rules });
  }
  const remembered = async () => handleOf(await ask('api/folder'));

  // Takes the folder with this path into use. With `start`, a folder without a bookmark file gets one.
  const choose = async (path, start = false) => handleOf(await ask('api/folder', {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ folder: path, start }) }));

  const access = async (handle) => (handle.canWrite ? 'write' : 'read');

  function store(handle) {
    let seen = null; // { stamp, text } of the last answer

    const moved = () => {
      if (shown === handle) shown = null;
      return problem('moved');
    };
    const stampOf = ({ headers }) => headers.get('ETag')?.match(/"([^"]*)"/)?.[1] ?? null;
    function folderOf({ headers }) {
      try { return decodeURIComponent(headers.get('X-Folder')); } catch { return null; }
    }

    async function request(options) {
      try { return await ask('api/bookmarks', options, handle); }
      catch (error) { throw error.folder !== undefined && error.folder !== handle.folder ? moved() : error; }
    }

    async function now() {
      const before = seen;
      let answer;
      try { answer = await request({ headers: before ? { 'If-None-Match': `"${before.stamp}"` } : {} }); }
      catch (error) {
        if (error.code !== 'no-file') throw error;
        return seen = { stamp: null, text: null };
      }
      if (answer.status === 304 && before) return before;
      if (folderOf(answer) !== handle.folder) throw moved();
      const stamp = stampOf(answer);
      if (stamp === null) throw problem('failed');
      return seen = { stamp, text: Format.decode(answer.bytes) };
    }

    // Returns the same as Folder.store().read().
    async function read(stamp) {
      const file = await now();
      return file.stamp !== null && file.stamp === stamp ? null : file;
    }

    async function saveNow(change) {
      for (let i = 0; i < TRIES; i++) {
        const { stamp, text } = await now();
        if (text === null) break;
        const result = change(text);
        if (result.text === undefined) return result;
        try {
          const answer = await request({ method: 'PUT', body: Format.encode(result.text),
            headers: { 'Content-Type': 'application/octet-stream', 'If-Match': `"${stamp}"` } });
          const next = stampOf(answer);
          seen = next === null ? null : { stamp: next, text: result.text };
          return { status: 'saved' };
        } catch (error) { if (error.code !== 'changed') throw error; }
      }
      return { status: 'failed' };
    }

    let last = Promise.resolve();
    function save(change) {
      last = last.then(() => saveNow(change)).catch((error) => ({ status: 'failed', error }));
      return last;
    }

    // The program refuses the folder of the app, and it creates the two files itself.
    return {
      exists: async () => true, isApp: async () => false, hasBookmarks: async () => true,
      prepare: async (canWrite) => ({ canWrite, foreignRules: handle.rules === 'foreign' }), read, save,
    };
  }

  return { isOn, isSupported: () => isOn, isDown: () => isDown, isOutdated: () => isOutdated, remembered, remember: async () => {}, choose, access, store };
})();
