'use strict';

// The HTML export of Chrome: its content, the records that an import adds, and the undo.
// This file knows no page and no folder, and it makes no page element from the export.
const Importer = (() => {
  const TYPE = /^\ufeff?\s*<!DOCTYPE NETSCAPE-Bookmark-file-1>/i;
  const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  const key = (value) => JSON.stringify(value);

  const decode = (text) => text.replace(/&(?:#(\d+)|#x([\da-f]+)|(amp|lt|gt|quot|apos));/gi, (_, decimal, hex, name) => {
    if (name) return NAMED[name.toLowerCase()];
    const code = decimal ? parseInt(decimal, 10) : parseInt(hex, 16);
    return code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff) ? String.fromCodePoint(code) : '\ufffd';
  });

  // Gives the inner text of each tag, and the text between it and the next one.
  // A value in quotes can hold a `>`, because Chrome writes an address as it is.
  function* tags(html) {
    for (let at = html.indexOf('<'); at >= 0; at = html.indexOf('<', at)) {
      if (html.startsWith('<!--', at)) {
        const end = html.indexOf('-->', at);
        if (end < 0) return;
        at = end + 3;
        continue;
      }
      let end = at + 1;
      for (let quoted = false; end < html.length && (quoted || html[end] !== '>'); end++) {
        if (html[end] === '"') quoted = !quoted;
      }
      if (end >= html.length) return;
      const next = html.indexOf('<', end);
      yield { tag: html.slice(at + 1, end), text: html.slice(end + 1, next < 0 ? html.length : next) };
      at = end + 1;
    }
  }

  const attributes = (tag) => Object.fromEntries(
    Array.from(tag.matchAll(/([\w-]+)\s*=\s*"([^"]*)"/g), ([, name, value]) => [name.toLowerCase(), value]));

  // Chrome writes 0 when it does not know the time.
  function time(seconds) {
    const date = new Date(Number(seconds) * 1000);
    return Number(seconds) > 0 && !Number.isNaN(date.getTime()) ? { created: date.toISOString() } : {};
  }

  // Returns { bookmarks, emptyFolders, skipped }, or { problem } for a file that has nothing to import.
  // `skipped` holds each address that is not a web address.
  function read(html) {
    if (!TYPE.test(html)) return { problem: 'other' };
    const bookmarks = [], folders = new Map(), skipped = [], parents = [];
    let folder = [], next = folder; // `next` is the folder of the list that comes next
    for (const { tag, text } of tags(html)) {
      const name = tag.match(/^\/?[a-z]+\d?/i)?.[0].toLowerCase();
      if (name === 'dl') {
        parents.push(folder);
        folder = next;
      } else if (name === '/dl') {
        next = folder = parents.pop() ?? [];
      } else if (name === 'h3') {
        const title = decode(text);
        // The file format allows no folder without a name, so its content moves up like the content of the bar.
        const hasNoFolder = !title || attributes(tag).personal_toolbar_folder === 'true';
        next = hasNoFolder ? folder : [...folder, title];
        if (!hasNoFolder) folders.set(key(next), next);
      } else if (name === 'a') {
        const { href, add_date: added } = attributes(tag);
        if (href === undefined) continue;
        // In an address, Chrome replaces only the quotes. Any other `&…;` is a part of the address.
        const url = href.replaceAll('&quot;', '"');
        if (Format.isWebAddress(url)) bookmarks.push({ url, title: decode(text), folder, tags: [], note: '', ...time(added) });
        else skipped.push(url);
      }
    }
    if (!bookmarks.length && !folders.size && !skipped.length) return { problem: 'empty' };

    // A folder that held only skipped addresses counts as empty, so it does not get lost.
    const filled = new Set();
    const fill = (path) => { for (let p = path; p.length && !filled.has(key(p)); p = p.slice(0, -1)) filled.add(key(p)); };
    for (const b of bookmarks) fill(b.folder);
    for (const path of folders.values()) fill(path.slice(0, -1));
    return { bookmarks, emptyFolders: [...folders.values()].filter((path) => !filled.has(key(path))), skipped };
  }

  // Two addresses are the same when the browser writes them the same way.
  const address = (url) => new URL(url).href;

  // Adds what is new in `found`, the result of read(), to the text of the bookmark file.
  // Returns { text, lines, added, known, folders }, or the status unchanged without a text. `lines` is for undo().
  function add(text, found, newId) {
    const now = Format.parse(text);
    const before = new Set(now.records.filter((r) => r.url !== undefined).map((r) => address(r.url)));
    const paths = new Set(now.folders.map(key)), taken = new Set();
    const bookmarks = found.bookmarks.filter(({ url, folder }) => {
      const place = key([address(url), folder]);
      if (before.has(address(url)) || taken.has(place)) return false;
      taken.add(place);
      return true;
    });
    const folders = found.emptyFolders.filter((path) => !paths.has(key(path))).map((folder) => ({ folder }));
    const counts = { added: bookmarks.length, known: found.bookmarks.length - bookmarks.length, folders: folders.length };
    if (!bookmarks.length && !folders.length) return { status: 'unchanged', ...counts };
    const { status, text: next, records } = Format.add(text, [...bookmarks, ...folders], newId);
    if (next === undefined) return { status };
    return { text: next, ...counts, lines: records.map((r) => r.line) };
  }

  // Removes each line of an import that still has the same text.
  // `stayed` counts the records of the import that are still there, because somebody changed them.
  function undo(text, lines) {
    const ids = new Set(lines.map((line) => JSON.parse(line).id));
    const { text: next, removed } = Format.remove(text, lines);
    const counts = { removed, stayed: Format.parse(next).records.filter((r) => ids.has(r.raw.id)).length };
    return counts.removed ? { text: next, ...counts } : { status: 'unchanged', ...counts };
  }

  return { read, add, undo, address };
})();
