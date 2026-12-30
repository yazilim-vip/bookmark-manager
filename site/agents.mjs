// The files that let an agent or a search engine find and read this site. The build makes them from docs/, so they
// never differ from the pages. The form of llms.txt is the one of https://llmstxt.org.
//   llms.txt        what the product is, how to install it, and a list of the pages
//   llms-full.txt   all pages in one file
//   <page>.md       each page as plain Markdown, beside its HTML address
import fs from 'node:fs';
import path from 'node:path';

// An agent cannot use the pictures, so their alternative text stands in their place.
export const plain = (text) => text.replace(/^!\[([^\]]+)\]\([^)]+\)$/gm, 'Picture: $1');

export function readPage(folder, id) {
  const text = plain(fs.readFileSync(path.join(folder, `${id}.md`), 'utf8'));
  const title = /^# (.+)$/m.exec(text)?.[1];
  const [about] = text.split('\n\n').slice(1).filter((part) => /^[A-Z]/.test(part) && !part.startsWith('Picture: '));
  if (!title || !about) throw new Error(`docs/${id}.md needs a title and a first paragraph, because llms.txt shows them`);
  return {id, text, title, about: about.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replaceAll('\n', ' ')};
}

export function llms({title, summary, notes, groups, folder}) {
  const list = ({label, docs = [], links = []}) => [
    `## ${label}`,
    [
      ...docs.map((id) => readPage(folder, id)).map((page) => `- [${page.title}](${page.id}.md): ${page.about}`),
      ...links.map(({label: name, href, about}) => `- [${name}](${href})${about ? `: ${about}` : ''}`),
    ].join('\n'),
  ].join('\n\n');
  return `${[`# ${title}`, `> ${summary}`, notes, ...groups.map(list)].join('\n\n')}\n`;
}

export default function forAgents(context, {summary, notes, groups, download}) {
  const {title, url, baseUrl} = context.siteConfig;
  const folder = path.resolve(context.siteDir, '../docs');
  const pages = groups.flatMap(({docs = []}) => docs);
  const [start] = pages;
  return {
    name: 'for-agents',
    injectHtmlTags: () => ({
      headTags: [
        {tagName: 'link', attributes: {rel: 'describedby', type: 'text/plain', href: `${baseUrl}llms.txt`}},
        {
          tagName: 'script',
          attributes: {type: 'application/ld+json'},
          innerHTML: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: title,
            description: summary,
            url: `${url}${baseUrl}`,
            applicationCategory: 'BrowserApplication',
            operatingSystem: 'macOS, Windows, Linux',
            browserRequirements: 'Chrome or Edge on a computer',
            isAccessibleForFree: true,
            downloadUrl: download,
          }).replaceAll('<', '\\u003c'),
        },
      ],
    }),
    async postBuild({outDir}) {
      const write = (name, text) => fs.writeFileSync(path.join(outDir, name), text);
      write('llms.txt', llms({title, summary, notes, groups, folder}));
      write('llms-full.txt', `${[`# ${title}`, `> ${summary}`, notes].join('\n\n')}\n\n${pages.map((id) => readPage(folder, id).text.trim()).join('\n\n---\n\n')}\n`);
      for (const id of pages) {
        write(`${id}.md`, readPage(folder, id).text);
        const html = path.join(outDir, id === start ? '' : id, 'index.html');
        const text = fs.readFileSync(html, 'utf8');
        fs.writeFileSync(html, text.replace('</head>', `<link rel="alternate" type="text/markdown" href="${baseUrl}${id}.md"></head>`));
      }
    },
  };
}
