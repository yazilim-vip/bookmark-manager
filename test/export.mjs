// An invented bookmark export in the exact shape that Chrome writes.
// A bookmark is { url, title, added, icon }, and a folder is { name, bar, items }.
const content = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const attribute = (text) => text.replaceAll('"', '&quot;');

const HEAD = ['<!DOCTYPE NETSCAPE-Bookmark-file-1>', '<!-- This is an automatically generated file.',
  '     It will be read and overwritten.', '     DO NOT EDIT! -->',
  '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">', '<TITLE>Bookmarks</TITLE>', '<H1>Bookmarks</H1>'];

const linesOf = (items, indent) => items.flatMap(({ url, title = '', added = 1767225600, icon, name, bar, items: inner = [] }) => {
  if (url !== undefined) {
    const picture = icon ? ` ICON="${icon}"` : '';
    return [`${indent}<DT><A HREF="${attribute(url)}" ADD_DATE="${added}"${picture}>${content(title)}</A>`];
  }
  const mark = bar ? ' PERSONAL_TOOLBAR_FOLDER="true"' : '';
  return [`${indent}<DT><H3 ADD_DATE="${added}" LAST_MODIFIED="${added}"${mark}>${content(name)}</H3>`,
    `${indent}<DL><p>`, ...linesOf(inner, `${indent}    `), `${indent}</DL><p>`];
});
export const exportOf = (...items) => [...HEAD, '<DL><p>', ...linesOf(items, '    '), '</DL><p>', ''].join('\r\n');

export const ICON = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
export const SPECIAL = 'R&D <draft> "ğüşiöç"';
export const link = (id, more = {}) => ({ url: `https://${id}.example/`, title: `Title ${id}`, ...more });
export const folder = (name, ...items) => ({ name, items });
export const bar = (...items) => ({ name: 'Yer işaretleri çubuğu', bar: true, items });

// 34 web bookmarks, one address of Chrome, and one empty folder.
export const FULL = exportOf(
  bar(link('bar', { icon: ICON }),
    folder('Work', folder('CI/CD', link('pipeline', { icon: ICON })), link('after-nested'),
      ...Array.from({ length: 20 }, (_, i) => link(`work-${i}`))),
    folder(SPECIAL, link('special', { title: SPECIAL })),
    folder('Later')),
  ...Array.from({ length: 9 }, (_, i) => link(`other-${i}`)),
  link('untitled', { title: '' }),
  { url: 'chrome://settings/', title: 'Settings' });
