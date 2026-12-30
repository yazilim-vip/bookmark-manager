'use strict';

// The format of bookmarks.jsonl, and each change of its text. This file knows no page and no folder.
const Format = (() => {
  const BOM = '\ufeff';
  const EMPTY = { title: '', note: '', folder: [], tags: [], deleted: false };

  // A line that is not UTF-8 must keep its bytes. Each byte from 0x80 on becomes a lone surrogate,
  // which valid UTF-8 never gives, and encode() turns it back.
  function decode(bytes) {
    const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
    try { return utf8.decode(bytes); } catch { /* at least one line is not UTF-8 */ }
    const lines = [];
    for (let start = 0; start <= bytes.length;) {
      const found = bytes.indexOf(10, start), end = found < 0 ? bytes.length : found;
      const line = bytes.subarray(start, end);
      try { lines.push(utf8.decode(line)); }
      catch { lines.push(Array.from(line, (b) => String.fromCharCode(b < 0x80 ? b : 0xdc00 + b)).join('')); }
      start = end + 1;
    }
    return lines.join('\n');
  }

  const notUtf8 = (line) => /\p{Surrogate}/u.test(line);

  function encode(text) {
    const utf8 = new TextEncoder();
    if (!notUtf8(text)) return utf8.encode(text);
    const parts = text.split('\n').map((line) => (notUtf8(line)
      ? Uint8Array.from(line, (c) => c.charCodeAt(0) & 0xff) : utf8.encode(line)));
    const bytes = new Uint8Array(parts.reduce((sum, p) => sum + p.length + 1, -1)).fill(10);
    let at = 0;
    for (const part of parts) { bytes.set(part, at); at += part.length + 1; }
    return bytes;
  }

  function isWebAddress(url) {
    try { return typeof url === 'string' && ['http:', 'https:'].includes(new URL(url).protocol); }
    catch { return false; }
  }

  const site = (url) => new URL(url).host.replace(/^www\./, '');
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // Returns the record of one line, or null when the line does not follow the format.
  function readLine(line) {
    if (notUtf8(line)) return null;
    let raw;
    try { raw = JSON.parse(line); } catch { return null; }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const isText = (x) => x == null || typeof x === 'string';
    const isList = (x) => x == null || (Array.isArray(x) && x.every((t) => typeof t === 'string'));
    if (!['title', 'note', 'created'].every((k) => isText(raw[k]))) return null;
    if (!isList(raw.tags) || !isList(raw.folder) || raw.folder?.includes('')) return null;
    if (raw.deleted != null && typeof raw.deleted !== 'boolean') return null;
    if (raw.url === undefined ? !raw.folder?.length : !isWebAddress(raw.url)) return null;
    const value = (k) => raw[k] ?? EMPTY[k];
    return {
      raw, line, url: raw.url, created: raw.created,
      title: value('title'), note: value('note'), folder: value('folder'), tags: value('tags'), deleted: value('deleted'),
    };
  }

  // Reads a line that the app made, so its id belongs to it alone.
  function readWithId(line) {
    const record = readLine(line);
    if (record) record.id = record.raw.id;
    return record;
  }

  // records: every readable line, also a folder and a deleted one. The `id` of a record is null when
  // the line has none, or when an earlier line has the same one.
  function parse(text) {
    const records = [], broken = [], ids = new Set(), paths = new Map();
    text.split('\n').forEach((full, index) => {
      const line = (index ? full : full.replace(BOM, '')).replace(/\r$/, '');
      if (!line.trim()) return;
      const record = readLine(line);
      if (!record) { broken.push({ number: index + 1, text: line }); return; }
      const { id } = record.raw;
      record.id = typeof id === 'string' && id && !ids.has(id) ? id : null;
      ids.add(id);
      record.index = index;
      records.push(record);
      if (record.deleted) return;
      record.folder.forEach((_, i) => {
        const path = record.folder.slice(0, i + 1);
        paths.set(JSON.stringify(path), path);
      });
    });
    return {
      records, broken, folders: [...paths.values()],
      bookmarks: records.filter((r) => r.url !== undefined && !r.deleted),
    };
  }

  const uuid = () => crypto.randomUUID();
  const invalid = { status: 'invalid' };

  // Adds records at the end of the text, each one with a new id. Returns { text, records } with the new records,
  // or a status when a record is not valid.
  function add(text, fields, newId = uuid) {
    const end = text.includes('\r\n') ? '\r\n' : '\n';
    const records = fields.map(({ id, ...f }) => readWithId(JSON.stringify({ id: newId(), ...f })));
    if (!records.every(Boolean)) return invalid;
    const gap = text.replace(BOM, '') && !text.endsWith('\n') ? end : '';
    return { text: text + gap + records.map((r) => r.line + end).join(''), records };
  }

  // Removes each line that has one of the texts. Returns { text, removed }.
  function remove(text, lines) {
    const bom = text.startsWith(BOM) ? BOM : '', unwanted = new Set(lines);
    const all = text.slice(bom.length).split('\n');
    const rest = all.filter((line) => !unwanted.has(line.replace(/\r$/, '')));
    return { text: bom + rest.join('\n'), removed: all.length - rest.length };
  }

  // Returns a function that finds the line of a record that the app showed. More than one candidate counts as not found.
  function finder(records) {
    const lines = Map.groupBy(records, (r) => r.line), ids = new Map(records.map((r) => [r.id, r]));
    return (shown) => {
      const exact = lines.get(shown.line) ?? [];
      const sure = exact.find((r) => r.id === shown.id);
      if (sure) return sure;
      const byId = shown.id === null ? undefined : ids.get(shown.id);
      if (byId && exact.length) return null;
      return byId ?? exact[0] ?? null;
    };
  }

  // The value of a field, with the default for a field that is missing.
  const value = (record, k) => (Object.hasOwn(EMPTY, k) ? record[k] : record.raw[k]);

  // A number that JavaScript cannot hold exactly keeps its text.
  const keepNumber = (key, value, context) => (typeof value === 'number' && context?.source
    && JSON.rawJSON && String(value) !== context.source ? JSON.rawJSON(context.source) : value);

  // Writes fields into records of the text. `changes` is a list of { record, fields }, with each record as parse()
  // gave it for this text. A field with the value undefined is removed.
  // Returns { text, records } with the records after the change, or the status invalid.
  function put(text, changes, newId = uuid) {
    const lines = text.split('\n'), records = [];
    for (const { record, fields } of changes) {
      const next = { ...JSON.parse(record.line, keepNumber), ...fields };
      if (record.id === null) next.id = newId();
      const after = readWithId(JSON.stringify(next));
      if (!after) return invalid;
      const old = lines[record.index];
      lines[record.index] = (old.startsWith(BOM) ? BOM : '') + after.line + (old.endsWith('\r') ? '\r' : '');
      records.push(after);
    }
    return { text: lines.join('\n'), records };
  }

  // Changes fields of one record. `shown` is the record as parse() gave it when the app showed it.
  // Returns the result of put(), or a conflict.
  function change(text, shown, fields, newId = uuid) {
    if ('id' in fields) return invalid;
    const now = finder(parse(text).records)(shown);
    if (!now) return { status: 'conflict', field: null };
    // A record that was deleted or restored since then needs a new decision for every field.
    for (const k of new Set(['deleted', ...Object.keys(fields)])) {
      if (!same(value(now, k), value(shown, k))) return { status: 'conflict', field: k, value: value(now, k) };
    }
    return put(text, [{ record: now, fields }], newId);
  }

  return { decode, encode, parse, add, remove, put, change, finder, value, same, site, isWebAddress };
})();
