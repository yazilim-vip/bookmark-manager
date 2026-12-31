'use strict';

// The access to the bookmark folder in the browser, for the app without the local program. With the program, remote.js
// has the same functions. No other file reads or writes the folder.
const Folder = (() => {
  const FILE = 'bookmarks.jsonl', RULES = 'AGENTS.md', TRIES = 5;

  const isSupported = () => 'showDirectoryPicker' in window;

  // Returns null when the user closes the choice.
  async function choose() {
    try { return await window.showDirectoryPicker({ id: 'bookmarks', mode: 'readwrite' }); }
    catch (error) {
      if (error.name === 'AbortError') return null;
      throw error;
    }
  }

  // The database holds which folder the user chose, and nothing else.
  function database(mode, action) {
    return new Promise((resolve, reject) => {
      const opening = indexedDB.open('bookmark-manager', 1);
      opening.onupgradeneeded = () => opening.result.createObjectStore('folder');
      opening.onerror = () => reject(opening.error);
      opening.onsuccess = () => {
        const db = opening.result;
        try {
          const transaction = db.transaction('folder', mode);
          const request = action(transaction.objectStore('folder'));
          transaction.oncomplete = () => resolve(request.result);
          transaction.onabort = () => reject(transaction.error);
        } catch (error) { reject(error); }
        finally { db.close(); }
      };
    });
  }
  // A question for the folder makes no database, because the app with the program stores nothing here.
  async function remembered() {
    const all = await indexedDB.databases?.();
    if (all && !all.some(({ name }) => name === 'bookmark-manager')) return undefined;
    return database('readonly', (s) => s.get('chosen'));
  }
  const remember = (handle) => database('readwrite', (s) => s.put(handle, 'chosen'));

  // Returns 'write', 'read', 'ask' (only the user can allow it), or 'none'.
  // With `ask`, the browser may ask the user. That needs a click directly before.
  async function access(handle, ask) {
    const query = (mode) => handle.queryPermission({ mode });
    const request = (mode) => handle.requestPermission({ mode }).catch(() => 'denied');
    let write = await query('readwrite');
    const blocked = write === 'denied';
    if (ask && write !== 'granted') write = await request('readwrite');
    if (write === 'granted') return 'write';
    let read = await query('read');
    if (!ask) {
      if (!blocked || read === 'prompt') return 'ask';
      return read === 'granted' ? 'read' : 'none';
    }
    // A policy can block only the writing. Then the user was not asked yet.
    if (blocked && read === 'prompt') read = await request('read');
    return read === 'granted' ? 'read' : 'none';
  }

  const orNull = (error) => {
    if (error.name === 'NotFoundError') return null;
    throw error;
  };

  function store(dir) {
    const stampOf = (file) => `${file.lastModified}:${file.size}`;
    const textOf = async (file) => Format.decode(new Uint8Array(await file.arrayBuffer()));
    const open = async () => (await dir.getFileHandle(FILE)).getFile();

    // The browser writes to a temporary file, and replaces the real one only when close() succeeds.
    async function write(name, content) {
      const writer = await (await dir.getFileHandle(name, { create: true })).createWritable();
      try {
        await writer.write(content);
        await writer.close();
      } catch (error) {
        await writer.abort().catch(() => {});
        throw error;
      }
    }

    const exists = () => dir.keys().next().then(() => true, (error) => orNull(error) !== null);

    const has = (name) => dir.getFileHandle(name).then(() => true, (error) => {
      if (error.name === 'NotFoundError' || error.name === 'TypeMismatchError') return false;
      throw error;
    });
    // Whether this is the folder of the app itself. An update replaces that folder, with everything in it.
    async function isApp() {
      for (const name of ['index.html', 'format.js', 'folder.js']) if (!(await has(name))) return false;
      return true;
    }
    const hasBookmarks = () => has(FILE);

    // Creates the missing files. An existing file stays as it is.
    async function prepare(canWrite, rules) {
      let foreignRules = false, handle = null;
      try { handle = await dir.getFileHandle(RULES).catch(orNull); }
      catch { foreignRules = true; }
      if (handle) foreignRules = !(await (await handle.getFile()).text()).includes(FILE);
      if (canWrite) {
        try {
          await dir.getFileHandle(FILE, { create: true });
          if (!handle && !foreignRules) await write(RULES, rules);
        } catch (error) {
          orNull(error);
          canWrite = false;
        }
      }
      return { canWrite, foreignRules };
    }

    // Returns { stamp, text }, or null when the file still has the given stamp.
    // `text` is null when the folder has no bookmark file.
    async function read(stamp) {
      const file = await open().catch(orNull);
      if (!file) return { stamp: null, text: null };
      return stampOf(file) === stamp ? null : { stamp: stampOf(file), text: await textOf(file) };
    }

    async function saveNow(change) {
      for (let i = 0; i < TRIES; i++) {
        const before = await open();
        let text;
        try { text = await textOf(before); }
        catch (error) {
          // The browser refuses to read a file that changed after open().
          if (error.name === 'NotReadableError') continue;
          throw error;
        }
        const result = change(text);
        if (result.text === undefined) return result;
        if (stampOf(await open()) !== stampOf(before)) continue;
        await write(FILE, Format.encode(result.text));
        return { status: 'saved' };
      }
      return { status: 'failed' };
    }

    // `change` is a function from the text of the file to { text }, or to a status such as a conflict.
    // It can run more than once. The saves of this page wait for each other.
    let last = Promise.resolve();
    function save(change) {
      last = last.then(() => saveNow(change)).catch((error) => ({ status: 'failed', error }));
      return last;
    }

    return { exists, isApp, hasBookmarks, prepare, read, save };
  }

  return { isSupported, choose, remembered, remember, access, store };
})();
