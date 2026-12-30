// The documentation site of this repository. The files of shared/ are the same in several projects.
//   npm ci --ignore-scripts  installs the packages from the lockfile
//   npm start                serves the site on this machine
//   npm run build            a broken link or a broken anchor stops the build
import docsSite from './shared/config.js';
import forAgents from './agents.mjs';
import {GROUPS, NOTES, PACKAGE, PROJECT, SUMMARY} from './pages.mjs';

const site = docsSite({
  title: 'Bookmark Manager',
  url: 'https://yazilim-vip.github.io',
  locale: 'en',
  // The design rules link to the mockup, an HTML file that is not a page. So docs/design/ stays on GitHub.
  docs: {path: '../docs', exclude: ['design/**']},
  start: 'introduction.md',
  // A document that pages.mjs does not name goes to the last group.
  sidebar: GROUPS.map((group) => ({...group, fallback: group === GROUPS.at(-1)})),
  themeConfig: {navbar: {items: [{href: PROJECT, label: 'GitHub', position: 'right'}]}},
});

// GitHub Pages serves the site below the name of the project. shared/config.js has no option for the path.
site.baseUrl = '/bookmark-manager/';

// llms.txt and the other files for agents and search engines.
site.plugins.push([forAgents, {summary: SUMMARY, notes: NOTES, groups: GROUPS, download: PACKAGE}]);

export default site;
