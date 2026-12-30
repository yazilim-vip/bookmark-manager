// Managed by the skill dev-docs-site. Do not edit: change docusaurus.config.js of the project instead.
//
// docsSite() returns a plain Docusaurus configuration. The project can change any part of the result.
// It adds only what Docusaurus does not have: titles and places for documents without front matter,
// a header check, and a section for OpenSpec specs. The options are in the reference
// configuration.md of the skill.

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import rehypeReader, {shortTitle} from './rehype-reader.js';

const SHARED = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.dirname(SHARED);

const TEXTS = {
  en: {specs: 'Specs', accepted: 'Accepted specs', about: 'What each part must do. A planned change has a proposal and its specs.', table: 'Table', details: 'Document details'},
  tr: {specs: 'Spec\'ler', accepted: 'Kabul edilen spec\'ler', about: 'Her parçanın ne yapması gerektiği. Planlanan bir değişikliğin bir önerisi ve spec\'leri vardır.', table: 'Tablo', details: 'Doküman bilgisi'},
};
const HEADERS = ['none', 'revision-line', 'table'];
const REVISION_LINE = /^# .+\n\n\*Revision \d+, \d{4}-\d{2}-\d{2}\*(\n|$)/;

function fail(message) {
  throw new Error(`docs site: ${message}`);
}

function inside(folder, file) {
  const relative = path.relative(folder, file);
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
}

function toPosix(file) {
  return file.split(path.sep).join('/');
}

// The address of an OpenSpec file, below the route of the specs.
function specSlug(name) {
  const parts = name.replace(/\.md$/, '').split('/');
  if (parts.at(-1) === 'spec') {
    parts.pop();
  }
  if (parts[0] === 'specs') {
    parts.shift();
  }
  return `/${parts.join('/')}`;
}

// The specs and the active changes. The archive is a record, and its links can be out of date.
function readSpecs(root) {
  if (!fs.existsSync(root)) {
    fail(`the specs folder ${root} does not exist`);
  }
  const files = fs
    .readdirSync(root, {recursive: true})
    .map(toPosix)
    .filter((name) => /^specs\/.+\/spec\.md$/.test(name) || /^changes\/(?!archive\/)[^/]+\/.+\.md$/.test(name));
  if (files.length === 0) {
    console.warn(`docs site: ${root} holds no spec and no active change, so the site has no spec section.`);
  }
  return files;
}

const words = (name) => name.charAt(0).toUpperCase() + name.slice(1).replaceAll('-', ' ');

// An OpenSpec file has the title "Proposal" or none, so the title of a page comes from its path.
function specPage(name) {
  const parts = name.replace(/\.md$/, '').split('/');
  const isSpec = parts.at(-1) === 'spec';
  const own = words(isSpec ? parts.at(-2) : parts.at(-1));
  const label = isSpec && parts[0] === 'changes' ? `Spec: ${own.toLowerCase()}` : own;
  return {label, title: parts[0] === 'changes' ? `${words(parts[1])}: ${label.toLowerCase()}` : own};
}

// The start page of the section, the accepted specs, and one group for each active change. The names
// in `order` come first, in that order. A name without a change is fine: the change is archived.
function specItems(docs, order, texts) {
  const files = ['README', 'proposal', 'design', 'decisions', 'spec', 'tasks'];
  const rank = (list, name) => (list.includes(name) ? list.indexOf(name) : list.length);
  const by = (list, key) => (a, b) => rank(list, key(a)) - rank(list, key(b)) || a.localeCompare(b);
  const ids = docs.map(({id}) => id);
  const group = (label, members) => ({
    type: 'category',
    label,
    collapsible: false,
    items: members
      .sort(by(files, (id) => id.split('/').at(-1)))
      .map((id) => ({type: 'doc', id, label: specPage(id).label})),
  });
  const accepted = ids.filter((id) => id.startsWith('specs/'));
  const changes = [...new Set(ids.filter((id) => id.startsWith('changes/')).map((id) => id.split('/')[1]))];
  return [
    {
      type: 'category',
      label: texts.specs,
      collapsible: false,
      link: {type: 'generated-index', slug: '/', title: texts.specs, description: texts.about},
      items: [
        // Docusaurus refuses a category without items.
        ...(accepted.length > 0 ? [group(texts.accepted, accepted)] : []),
        ...changes
          .sort(by(order, (name) => name))
          .map((name) => group(words(name), ids.filter((id) => id.startsWith(`changes/${name}/`)))),
      ],
    },
  ];
}

function sidebarItems(sidebar, docs) {
  const all = docs.map(({id}) => id);
  if (!sidebar) {
    return all.map((id) => ({type: 'doc', id}));
  }
  const known = new Set(sidebar.flatMap((group) => group.docs ?? []));
  const rest = all.filter((id) => !known.has(id)).sort();
  const fallback = sidebar.find((group) => group.fallback) ?? sidebar.at(-1);
  return sidebar
    .map((group) => ({
      type: 'category',
      label: group.label,
      collapsible: Boolean(group.folded),
      collapsed: Boolean(group.folded),
      items: [
        ...[...(group.docs ?? []), ...(group === fallback ? rest : [])].map((id) => ({type: 'doc', id})),
        ...(group.links ?? []).map((link) => ({type: 'link', ...link, href: encodeURI(link.href)})),
      ],
    }))
    .filter((group) => group.items.length > 0);
}

export default function docsSite({
  title,
  url,
  locale = 'en',
  docs,
  start,
  header = 'none',
  titlePrefix = '',
  pages = {},
  sidebar,
  specs,
  mermaid = false,
  themeConfig = {},
}) {
  const texts = TEXTS[locale] ?? fail(`the locale ${locale} is not one of ${Object.keys(TEXTS).join(', ')}`);
  if (!HEADERS.includes(header)) {
    fail(`the header ${header} is not one of ${HEADERS.join(', ')}`);
  }
  const docsRoot = path.resolve(SITE, docs.path);
  for (const name of [
    start,
    ...Object.keys(pages),
    ...(sidebar ?? []).flatMap((group) => (group.docs ?? []).map((id) => `${id}.md`)),
  ]) {
    if (!fs.existsSync(path.join(docsRoot, name))) {
      fail(`docusaurus.config.js names ${name}, and ${docsRoot} does not hold it`);
    }
  }

  const specsRoot = specs ? path.resolve(SITE, specs.path) : null;
  if (specsRoot && docs.path !== '..' && inside(docsRoot, specsRoot)) {
    fail(`the specs folder ${specsRoot} is inside the documents folder. Keep openspec/ at the root of the repository`);
  }
  const hasSpecs = specsRoot !== null && readSpecs(specsRoot).length > 0;

  // The address of a Markdown file of either source, or undefined for any other file.
  function addressOf(file) {
    if (hasSpecs && inside(specsRoot, file)) {
      return `/specs${specSlug(toPosix(path.relative(specsRoot, file)))}/`;
    }
    if (!inside(docsRoot, file)) {
      return undefined;
    }
    const name = toPosix(path.relative(docsRoot, file));
    if (name === start) {
      return '/';
    }
    if (pages[name]?.slug) {
      return pages[name].slug;
    }
    return `/${name.replace(/\.md$/, '').replace(/(^|\/)(README|index)$/i, '$1')}/`.replace(/\/+$/, '/');
  }

  const specTitle = () => (tree, file) => {
    const heading = tree.children.find((node) => node.type === 'heading' && node.depth === 1);
    if (heading) {
      heading.children = [{type: 'text', value: specPage(toPosix(path.relative(specsRoot, file.path))).title}];
    }
  };

  const themes = [
    ...(mermaid
      ? [
          '@docusaurus/theme-mermaid',
          // Replaces the Mermaid component. A component in src/theme/ of the project still wins.
          () => ({name: 'docs-site-theme', getThemePath: () => path.join(SHARED, 'theme')}),
        ]
      : []),
    [
      '@easyops-cn/docusaurus-search-local',
      {
        hashed: true,
        language: locale === 'en' ? ['en'] : [locale, 'en'],
        docsRouteBasePath: hasSpecs ? ['/', 'specs'] : '/',
        docsDir: hasSpecs ? [docs.path, specs.path] : docs.path,
        indexBlog: false,
      },
    ],
  ];

  const navbar = {title, ...themeConfig.navbar, items: [...(themeConfig.navbar?.items ?? [])]};
  if (hasSpecs) {
    navbar.items.push({to: '/specs/', label: texts.specs});
  }

  return {
    title,
    url,
    baseUrl: '/',
    trailingSlash: true,
    onBrokenLinks: 'throw',
    onBrokenAnchors: 'throw',
    i18n: {defaultLocale: locale, locales: [locale]},
    markdown: {
      // A .md file is CommonMark, not MDX: a bare "<" or "{" in the text does not break the build.
      format: 'detect',
      mermaid,
      hooks: {
        // Docusaurus resolves a file link only inside one source. This resolves a link between a
        // document and a spec. onBrokenLinks still checks the address that it returns.
        onBrokenMarkdownLinks({sourceFilePath, url: link}) {
          const [target, anchor] = link.split('#', 2);
          const source = path.resolve(SITE, sourceFilePath);
          const file = path.resolve(path.dirname(source), decodeURI(target));
          const crosses = hasSpecs && inside(specsRoot, source) !== inside(specsRoot, file);
          const address = crosses && fs.existsSync(file) ? addressOf(file) : undefined;
          if (!address) {
            fail(`${sourceFilePath}: the link target ${link} does not exist or is not a page`);
          }
          return anchor ? `${address}#${anchor}` : address;
        },
        onBrokenMarkdownImages: 'throw',
      },
      async parseFrontMatter(params) {
        const result = await params.defaultParseFrontMatter(params);
        if (hasSpecs && inside(specsRoot, params.filePath)) {
          const name = toPosix(path.relative(specsRoot, params.filePath));
          result.frontMatter.title = specPage(name).title;
          result.frontMatter.slug = specSlug(name);
          return result;
        }
        const name = toPosix(path.relative(docsRoot, params.filePath));
        if (header === 'revision-line' && !REVISION_LINE.test(result.content.trimStart())) {
          fail(`${name}: the line "*Revision <number>, <YYYY-MM-DD>*" under the title is missing`);
        }
        if (!mermaid && /^```mermaid/m.test(result.content)) {
          fail(`${name}: a Mermaid block needs mermaid: true in docusaurus.config.js`);
        }
        const heading = /^# (.+)$/m.exec(result.content);
        if (heading) {
          result.frontMatter.title = shortTitle(heading[1].trim(), titlePrefix, locale);
        }
        if (pages[name]?.label) {
          result.frontMatter.sidebar_label = pages[name].label;
        }
        if (name === start) {
          result.frontMatter.slug = '/';
        } else if (pages[name]?.slug) {
          result.frontMatter.slug = pages[name].slug;
        }
        return result;
      },
    },
    clientModules: ['./shared/zoom.js'],
    themes,
    plugins: hasSpecs
      ? [
          [
            '@docusaurus/plugin-content-docs',
            {
              id: 'specs',
              path: specs.path,
              routeBasePath: 'specs',
              include: ['specs/**/spec.md', 'changes/*/**/*.md'],
              exclude: ['changes/archive/**'],
              numberPrefixParser: false,
              beforeDefaultRemarkPlugins: [specTitle],
              rehypePlugins: [[rehypeReader, {texts}]],
              sidebarItemsGenerator: ({docs: found}) => specItems(found, specs.order ?? [], texts),
            },
          ],
        ]
      : [],
    presets: [
      [
        'classic',
        {
          docs: {
            path: docs.path,
            routeBasePath: '/',
            include: docs.include ?? ['**/*.md'],
            exclude: ['**/AGENTS.md', '**/node_modules/**', ...(docs.exclude ?? [])],
            numberPrefixParser: false,
            rehypePlugins: [[rehypeReader, {texts, locale, titlePrefix, foldHeader: header === 'table'}]],
            sidebarItemsGenerator: ({docs: found}) => sidebarItems(sidebar, found),
          },
          blog: false,
          theme: {customCss: ['./shared/base.css', './src/css/theme.css']},
        },
      ],
    ],
    themeConfig: {
      colorMode: {respectPrefersColorScheme: true},
      tableOfContents: {minHeadingLevel: 2, maxHeadingLevel: 3},
      ...(mermaid ? {mermaid: {theme: {light: 'neutral', dark: 'dark'}}} : {}),
      ...themeConfig,
      navbar,
    },
  };
}
