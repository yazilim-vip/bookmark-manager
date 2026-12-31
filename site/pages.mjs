// The pages of the site in their order, for the sidebar and for llms.txt. The first page is the start page.
// The search of the site uses the address /search/, so no document can have the name search.md.
export const PROJECT = 'https://github.com/yazilim-vip/bookmark-manager';
export const PACKAGE = `${PROJECT}/releases/latest/download/bookmark-manager.zip`;

export const SUMMARY = 'Bookmark Manager is a local bookmark manager that a coding agent can use. It keeps the bookmarks in one file in a folder on the computer of the user. The user finds and changes them in a web app, and the agent changes them in the same file. It needs no browser extension and has no telemetry.';

export const NOTES = `To install or update the app for a user, read this file completely first, and follow its steps: https://raw.githubusercontent.com/yazilim-vip/bookmark-manager/main/app/INSTALL.md

- The app needs Chrome or Edge on a computer. It needs no account, no server, and no administrator rights.
- To change bookmarks for a user, read the file \`AGENTS.md\` in the bookmark folder of the user first. It holds the format and the rules.
- Never write a bookmark into the folder \`app\`, because an update replaces it.`;

export const GROUPS = [
  {label: 'Getting started', docs: ['introduction', 'quick-start', 'install', 'agent', 'privacy']},
  {label: 'Using the app', docs: ['import', 'find', 'edit', 'folders', 'save-a-page', 'shortcuts', 'language', 'your-data']},
  {label: 'Help', docs: ['troubleshooting', 'faq']},
  {label: 'Development', docs: ['overview', 'architecture'], links: [{label: 'Design rules', href: `${PROJECT}/blob/main/docs/design/design-rules.md`}]},
];
