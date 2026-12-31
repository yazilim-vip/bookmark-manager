// The documentation site of this repository. The files of shared/ are the same in several projects.
//   npm ci --ignore-scripts  installs the packages from the lockfile
//   npm start                serves the site on this machine
//   npm run build            a broken link or a broken anchor stops the build
import docsSite from './shared/config.js';
import forAgents from './agents.mjs';
import {GROUPS, NOTES, PACKAGE, PROJECT, SUMMARY} from './pages.mjs';

const site = docsSite({
  title: 'Bookmark Manager',
  url: 'https://bookmarks.yazilim.vip',
  locale: 'en',
  // The design rules link to the mockup, an HTML file that is not a page. So docs/design/ stays on GitHub.
  docs: {path: '../docs', exclude: ['design/**']},
  start: 'introduction.md',
  // A document that pages.mjs does not name goes to the last group.
  sidebar: GROUPS.map((group) => ({...group, fallback: group === GROUPS.at(-1)})),
  themeConfig: {
    announcementBar: {
      id: 'privacy',
      content: 'Your bookmarks stay on your computer. No telemetry, no account, no server. <a href="/privacy/">See how, and check it yourself</a>',
      backgroundColor: '#b3261e',
      textColor: '#ffffff',
      isCloseable: false,
    },
    navbar: {items: [{href: PROJECT, label: 'GitHub', position: 'right'}]},
  },
});

// llms.txt and the other files for agents and search engines.
site.plugins.push([forAgents, {summary: SUMMARY, notes: NOTES, groups: GROUPS, download: PACKAGE}]);

export default site;
