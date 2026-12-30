'use strict';

// The folder tree, the search, and the order of the list. This file knows no page and no folder on the disk.
// A path is the list of the folder names from the top level down. The path [] stands for all bookmarks,
// and null stands for those without a folder, so no name of a real folder can be taken for one of the two.
const Browse = (() => {
  const letters = new Intl.Collator(Language.code);
  const keyOf = (path) => JSON.stringify(path);

  // The search ignores the case and the marks of a letter, and `ı` counts as `i`. This is the same in both languages,
  // because the bookmarks can hold Turkish titles in each of them.
  const plain = (text) => text.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ı', 'i');
  const words = (search) => plain(search).split(/\s+/).filter(Boolean);

  // Each readable part becomes text, also when another part of the address holds a percent sign that is no code.
  const readable = (url) => url.replace(/(?:%[\da-f]{2})+/gi, (codes) => {
    try { return decodeURIComponent(codes); } catch { return codes; }
  });

  const nameOf = (record) => record.title.trim() || Format.site(record.url);

  // The number of the colour of each top-level folder. A new version of the file changes no colour of a folder that
  // stays, and a folder with a new name keeps its colour. `old` holds the colours of the version before.
  function coloursOf(folders, old = new Map()) {
    const names = folders.filter((path) => path.length === 1).map(([name]) => name);
    const colours = new Map(names.filter((name) => old.has(name)).map((name) => [name, old.get(name)]));
    const added = names.filter((name) => !old.has(name)), gone = [...old.keys()].filter((name) => !colours.has(name));
    if (added.length === 1 && gone.length === 1) colours.set(added[0], old.get(gone[0]));
    const used = new Set(colours.values());
    let next = 0;
    for (const name of names) {
      if (colours.has(name)) continue;
      while (used.has(next)) next++;
      colours.set(name, next);
      used.add(next);
    }
    return colours;
  }

  // Prepares one version of the file, the result of Format.parse(). `old` is the version before, if there is one.
  // A folder of the tree is { path, key, name, colour, count, folders }. `colour` is the number
  // of the colour of its top-level folder. An item of the list is { record, folder, name }.
  function open({ bookmarks, folders, records }, old = null) {
    const all = new Map(), tree = [], colours = coloursOf(folders, old?.colours);
    // A folder always stands after the folder that holds it.
    for (const path of folders) {
      const parent = all.get(keyOf(path.slice(0, -1)));
      const folder = { path, key: keyOf(path), name: path.at(-1), parent, colour: colours.get(path[0]), count: 0, folders: [] };
      (parent?.folders ?? tree).push(folder);
      all.set(folder.key, folder);
    }
    let rank = 0;
    const arrange = (list) => {
      list.sort((a, b) => letters.compare(a.name, b.name));
      for (const folder of list) { folder.rank = rank++; arrange(folder.folders); }
    };
    arrange(tree);
    const loose = { path: null, key: keyOf(null), name: null, colour: -1, count: 0, folders: [], rank };

    const seen = new Map();
    const items = bookmarks.map((record) => {
      const folder = all.get(keyOf(record.folder)) ?? loose;
      for (let f = folder; f; f = f.parent) f.count++;
      const nth = seen.get(record.line) ?? 0;
      seen.set(record.line, nth + 1);
      const time = Date.parse(record.created ?? '');
      return {
        record, folder, nth, name: nameOf(record), time: Number.isNaN(time) ? -Infinity : time,
        // A word holds no line end, so it cannot match across two fields.
        text: plain([record.title, record.url, readable(record.url), ...record.tags, ...record.folder, record.note].join('\n')),
      };
    });

    // The deleted bookmarks, in the order of the file.
    const repeated = new Map();
    const deleted = records.filter((r) => r.url !== undefined && r.deleted).map((record) => {
      const nth = repeated.get(record.line) ?? 0;
      repeated.set(record.line, nth + 1);
      return { record, nth, name: nameOf(record), folder: all.get(keyOf(record.folder.slice(0, 1))) ?? loose };
    });

    const byName = (a, b) => letters.compare(a.name, b.name);
    const byTime = (a, b) => (b.time > a.time) - (b.time < a.time);
    const sorted = {};
    const inOrder = (sort) => (sorted[sort] ??= items.toSorted((a, b) => (
      a.folder.rank - b.folder.rank || (sort === 'newest' && byTime(a, b)) || byName(a, b))));

    // The items of a folder and of the folders in it, or those that hold every word of the search, in any folder.
    function list({ path = [], search = '', sort = 'name' } = {}) {
      const wanted = words(search);
      if (wanted.length) return inOrder(sort).filter(({ text }) => wanted.every((word) => text.includes(word)));
      if (!path) return inOrder(sort).filter(({ folder }) => folder === loose);
      return inOrder(sort).filter(({ record }) => path.every((name, i) => name === record.folder[i]));
    }

    const hasLoose = loose.count > 0 && tree.length > 0;

    // The folder of the path, or the nearest one above it that exists, or all bookmarks.
    function nearest(path) {
      if (!path) return hasLoose ? path : [];
      let end = path.length;
      while (end && !all.has(keyOf(path.slice(0, end)))) end--;
      return path.slice(0, end);
    }

    return {
      tree, folders, colours, deleted, loose: hasLoose ? loose : null, total: items.length, list, nearest,
      folder: (path) => (path ? all.get(keyOf(path)) : loose),
    };
  }

  // Returns a function that finds in `list` an item of an older list. A record can lack an id or share one, so the
  // same line is a better sign than the same id, as in Format.change().
  function finder(list) {
    const lines = new Map(), ids = new Map(), addresses = new Map();
    for (const i of list) {
      const { line, id, url } = i.record;
      if (!lines.has(line)) lines.set(line, []);
      lines.get(line).push(i);
      if (id !== null) ids.set(id, i);
      if (!addresses.has(url)) addresses.set(url, i);
    }
    return ({ record: { line, id, url }, nth }) => {
      const same = lines.get(line);
      if (same) return same[nth] ?? same.at(-1);
      return id === null ? addresses.get(url) : ids.get(id);
    };
  }
  const find = (list, item) => finder(list)(item) ?? null;

  // Finds in `list` the item that the user saw as `item` in the older list `before`. When it is gone, its
  // neighbour takes its place.
  function follow(list, before, item) {
    const findNow = finder(list), at = before.indexOf(item);
    if (at < 0) return list[0] ?? null;
    for (const near of [...before.slice(at), ...before.slice(0, at).reverse()]) {
      const found = findNow(near);
      if (found) return found;
    }
    return list[0] ?? null;
  }

  return { open, find, follow, words, plain };
})();
