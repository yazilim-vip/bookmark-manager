// Managed by the skill dev-docs-site. Do not edit.
//
// A rehype plugin that prepares each page for a reader. The Markdown file does not change.
//
// 1. The title loses the prefix that the site name already shows.
// 2. A header table (Id, Document, Revision, ...) folds into one line with the id, the revision, and
//    the status. The reader opens the line to see every row.
// 3. A date in a table cell never breaks over two lines.
// 4. A table sits in a box that scrolls sideways, so that a wide table does not move the page.

export function shortTitle(text, prefix, locale) {
  if (!prefix || !text.startsWith(prefix)) {
    return text;
  }
  // The locale matters: the Turkish capital of "i" is "İ".
  const rest = text.slice(prefix.length);
  return rest.charAt(0).toLocaleUpperCase(locale) + rest.slice(1);
}

const DATE = /\d{4}-\d{2}-\d{2}/g;

function isElement(node, tagName) {
  return node.type === 'element' && (!tagName || node.tagName === tagName);
}

function element(tagName, className, children) {
  return {type: 'element', tagName, properties: className ? {className: [className]} : {}, children};
}

function textOf(node) {
  if (node.type === 'text') {
    return node.value;
  }
  return (node.children ?? []).map(textOf).join('');
}

function findAll(node, tagName, found = []) {
  for (const child of node.children ?? []) {
    if (isElement(child, tagName)) {
      found.push(child);
    }
    findAll(child, tagName, found);
  }
  return found;
}

function shortenTitle(h1, {titlePrefix, locale}) {
  const first = h1.children[0];
  if (first?.type === 'text') {
    first.value = shortTitle(first.value, titlePrefix, locale);
  }
}

// The line that stays visible: the id, the revision with its date, and the status.
function summaryOf(table, texts) {
  const rows = {};
  for (const row of findAll(table, 'tr')) {
    const cells = row.children.filter((cell) => isElement(cell, 'td'));
    if (cells.length === 2) {
      rows[textOf(cells[0]).trim()] = textOf(cells[1]).trim();
    }
  }
  const revision = /^R\d+, \d{4}-\d{2}-\d{2}/.exec(rows.Revision ?? '')?.[0];
  const status = /^\w+/.exec(rows.Status ?? '')?.[0];
  if (!rows.Id || !revision || !status) {
    return null;
  }
  return element('summary', null, [
    element('span', 'site-docmeta__id', [{type: 'text', value: rows.Id}]),
    element('span', 'site-docmeta__revision', [{type: 'text', value: revision}]),
    element('span', `site-docmeta__status site-docmeta__status--${status.toLowerCase()}`, [
      {type: 'text', value: status},
    ]),
    element('span', 'site-docmeta__label', [{type: 'text', value: texts.details}]),
  ]);
}

// Docusaurus wraps the title in a <header> element before this plugin runs.
function titleOf(node) {
  if (isElement(node, 'h1')) {
    return node;
  }
  return node.type === 'mdxJsxFlowElement' && node.name === 'header'
    ? node.children.find((child) => isElement(child, 'h1'))
    : undefined;
}

function prepareHead(tree, options) {
  const blocks = tree.children.filter((node) => node.type !== 'text');
  const head = blocks.findIndex((node) => titleOf(node));
  if (head < 0) {
    return;
  }
  shortenTitle(titleOf(blocks[head]), options);
  const table = blocks[head + 1];
  if (!options.foldHeader || !table || !isElement(table, 'table')) {
    return;
  }
  const summary = summaryOf(table, options.texts);
  if (summary) {
    tree.children[tree.children.indexOf(table)] = element('details', 'site-docmeta', [summary, table]);
  }
}

function keepDatesWhole(cell) {
  cell.children = cell.children.flatMap((child) => {
    if (child.type !== 'text' || !child.value.match(DATE)) {
      if (isElement(child) && child.tagName !== 'code') {
        keepDatesWhole(child);
      }
      return [child];
    }
    const parts = [];
    let last = 0;
    for (const match of child.value.matchAll(DATE)) {
      if (match.index > last) {
        parts.push({type: 'text', value: child.value.slice(last, match.index)});
      }
      parts.push(element('span', 'site-nowrap', [{type: 'text', value: match[0]}]));
      last = match.index + match[0].length;
    }
    if (last < child.value.length) {
      parts.push({type: 'text', value: child.value.slice(last)});
    }
    return parts;
  });
}

function hasClass(node, name) {
  const value = node.properties?.className;
  return Array.isArray(value) ? value.includes(name) : value === name;
}

// The header table keeps its own box, inside <details>.
function wrapTables(node, label) {
  if (!node.children || (isElement(node, 'details') && hasClass(node, 'site-docmeta'))) {
    return;
  }
  node.children = node.children.map((child) => {
    if (isElement(child, 'table')) {
      const box = element('div', 'site-table-scroll', [child]);
      box.properties.tabIndex = 0;
      box.properties.role = 'region';
      box.properties.ariaLabel = label;
      return box;
    }
    wrapTables(child, label);
    return child;
  });
}

export default function rehypeReader(options) {
  return (tree) => {
    prepareHead(tree, options);
    wrapTables(tree, options.texts.table);
    for (const cell of findAll(tree, 'td')) {
      keepDatesWhole(cell);
    }
  };
}
