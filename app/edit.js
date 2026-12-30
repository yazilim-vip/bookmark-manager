'use strict';

// Each change that the user makes on the screen, as a change of the text of bookmarks.jsonl, and its way back.
// This file knows no page and no folder on the disk. A folder is always a list of names.
//
// Each function gets the current text and can run more than once for one save, so it keeps nothing between two runs.
// It returns { text, changed, added, undo }, or a status:
//   conflict, invalid   as in Format.change()
//   exists              `record` is the bookmark that has the address already
//   folder-exists       `folder` is the path of the folder that has the name already
//   gone                the folder is not in the file any more
//   not-empty           the folder holds a bookmark
//   unchanged           the file holds the wanted values already
// `changed` is a list of { before, after, keys } with the records before and after, `added` holds new records,
// and `undo` is for undo().
const Edit = (() => {
  const { same } = Format;
  const invalid = { status: 'invalid' }, unchanged = { status: 'unchanged' };
  const startsWith = (folder, path) => path.every((name, i) => name === folder[i]);
  const has = (folders, path) => folders.some((folder) => same(folder, path));

  const isAddress = (url) => /^https?:\/\/[^/]/i.test(url) && Format.isWebAddress(url);

  // Splits the text of the field for tags.
  const tags = (text) => [...new Set(text.split(',').map((tag) => tag.trim()).filter(Boolean))];

  // The bookmark that has the address already, other than `own`.
  function twin(records, url, own = null) {
    const wanted = Importer.address(url);
    return records.find((r) => r !== own && r.url !== undefined && !r.deleted && Importer.address(r.url) === wanted);
  }

  // Writes the fields, and adds a record for the folder `keep` when nothing keeps it any more.
  function write(text, changes, keep, newId) {
    const result = Format.put(text, changes, newId);
    if (result.text === undefined) return result;
    const changed = result.records.map((after, i) => ({ before: changes[i].record, after, keys: Object.keys(changes[i].fields) }));
    const undo = {
      changed: changed.map(({ before, after, keys }) => ({ after, fields: Object.fromEntries(keys.map((k) => [k, before.raw[k]])) })),
      added: [], kept: [],
    };
    if (!keep?.length || has(Format.parse(result.text).folders, keep)) return { text: result.text, changed, added: [], undo };
    const kept = Format.add(result.text, [{ folder: keep }], newId);
    return { text: kept.text, changed, added: [], undo: { ...undo, kept: kept.records } };
  }

  function insert(text, fields, newId) {
    const { status, text: next, records } = Format.add(text, [fields], newId);
    return next === undefined ? { status } : { text: next, changed: [], added: records, undo: { changed: [], added: records, kept: [] } };
  }

  // One bookmark. `shown` is its record as the user saw it.

  function add(text, { url, title = '', folder = [], tags: list = [], note = '' }, newId, now = new Date()) {
    if (!isAddress(url)) return invalid;
    const other = twin(Format.parse(text).records, url);
    if (other) return { status: 'exists', record: other };
    return insert(text, { url, title, folder, tags: list, note, created: now.toISOString() }, newId);
  }

  function change(text, shown, fields, newId) {
    if ('url' in fields && !isAddress(fields.url)) return invalid;
    const { records } = Format.parse(text), now = Format.finder(records)(shown), keys = Object.keys(fields);
    const wanted = (k) => (k === 'deleted' ? !!fields[k] : fields[k]);
    if (!now) return { status: 'conflict', field: null };
    for (const k of new Set(['deleted', ...keys])) {
      const value = Format.value(now, k);
      if (k in fields && same(value, wanted(k))) continue;
      if (!same(value, Format.value(shown, k))) return { status: 'conflict', field: k, value };
    }
    const next = Object.fromEntries(keys.filter((k) => !same(Format.value(now, k), wanted(k))).map((k) => [k, fields[k]]));
    if (!Object.keys(next).length) return unchanged;
    const other = 'url' in next && twin(records, next.url, now);
    if (other) return { status: 'exists', record: other };
    const leaves = !now.deleted && ('folder' in next || next.deleted);
    return write(text, [{ record: now, fields: next }], leaves ? now.folder : null, newId);
  }

  const remove = (text, shown, newId) => change(text, shown, { deleted: true }, newId);
  const restore = (text, shown, newId) => change(text, shown, { deleted: undefined }, newId);

  // Adds a bookmark again whose line is not in the file any more. It keeps the fields that the app does not know.
  function addAgain(text, { raw: { deleted, ...fields } }, newId) {
    return insert(text, fields, newId);
  }

  // Folders

  // The folder that stands in the same place with the same name, without a look at case and accents.
  // The folder `own` is no other folder.
  function folderTwin(folders, path, own = null) {
    const name = Browse.plain(path.at(-1));
    return folders.find((f) => f.length === path.length && startsWith(f, path.slice(0, -1))
      && Browse.plain(f.at(-1)) === name && !same(f, own));
  }

  function addFolder(text, path, newId) {
    if (!path.length || path.includes('')) return invalid;
    const other = folderTwin(Format.parse(text).folders, path);
    return other ? { status: 'folder-exists', folder: other } : insert(text, { folder: path }, newId);
  }

  // Gives a folder a new name, a new place, or both. Every record in it goes with it, also a deleted one.
  function moveFolder(text, path, to, newId) {
    if (same(path, to)) return unchanged;
    if (!path.length || !to.length || to.includes('') || startsWith(to, path)) return invalid;
    const { records, folders } = Format.parse(text);
    if (!has(folders, path)) return { status: 'gone' };
    const other = folderTwin(folders, to, path);
    if (other) return { status: 'folder-exists', folder: other };
    const inside = records.filter((r) => startsWith(r.folder, path));
    const changes = inside.map((record) => ({ record, fields: { folder: [...to, ...record.folder.slice(path.length)] } }));
    const result = write(text, changes, path.slice(0, -1), newId);
    return result.undo ? { ...result, undo: { ...result.undo, ofFolder: true } } : result;
  }

  // Deletes a folder that holds no bookmark, with the folders in it. The folder above it stays.
  function removeFolder(text, path, newId) {
    const { records, folders } = Format.parse(text);
    if (!path.length || !has(folders, path)) return { status: 'gone' };
    const inside = records.filter((r) => !r.deleted && startsWith(r.folder, path));
    if (inside.some((r) => r.url !== undefined)) return { status: 'not-empty' };
    return write(text, inside.map((record) => ({ record, fields: { deleted: true } })), path.slice(0, -1), newId);
  }

  // Takes a change back. A record that changed again since then stays as it is, and `stayed` counts these records.
  // Returns { text, changed, removed, stayed }, or the status unchanged with `stayed` when nothing could go back.
  function undo(text, { changed, added, kept, ofFolder }) {
    const find = Format.finder(Format.parse(text).records), changes = [];
    let stayed = 0;
    for (const { after, fields } of changed) {
      const now = find(after), keys = Object.keys(fields);
      // The place of a deleted bookmark also goes back with its folder.
      if (!ofFolder && !keys.includes('deleted')) keys.push('deleted');
      if (now && keys.every((k) => same(Format.value(now, k), Format.value(after, k)))) changes.push({ record: now, fields });
      else stayed++;
    }
    const removed = added.filter((record) => find(record)?.line === record.line);
    stayed += added.filter((record) => find(record) && !removed.includes(record)).length;
    if (!changes.length && !removed.length) return { ...unchanged, stayed };

    const back = Format.put(text, changes);
    let next = Format.remove(back.text, removed.map((r) => r.line)).text;
    // The record that kept an empty folder goes only when something else keeps the folder again.
    const without = Format.remove(next, kept.map((r) => r.line)).text, { folders } = Format.parse(without);
    if (kept.every((r) => has(folders, r.folder))) next = without;
    return { text: next, removed, stayed,
      changed: back.records.map((after, i) => ({ before: changes[i].record, after, keys: Object.keys(changes[i].fields) })) };
  }

  return { add, change, remove, restore, addAgain, addFolder, moveFolder, removeFolder, undo, folderTwin, isAddress, tags, startsWith };
})();
