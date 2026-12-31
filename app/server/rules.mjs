// The rules of the app for the bookmark file, from the same files that the page loads. So no rule exists twice.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

export const APP = fileURLToPath(new URL('..', import.meta.url));

// Classic scripts share one scope, so they run in one function. It stands in for the browser that language.js asks.
const source = ['language', 'format', 'importer', 'browse', 'edit', 'rules']
  .map((name) => readFileSync(new URL(`../${name}.js`, import.meta.url), 'utf8')).join('\n');
export const { Format, Importer, Browse, Edit, AGENT_RULES } = vm.runInThisContext(
  `((navigator, localStorage) => {${source}\nreturn { Format, Importer, Browse, Edit, AGENT_RULES };})`,
)({ languages: ['en'] }, { getItem: () => null });

export const version = () => readFileSync(new URL('../version.txt', import.meta.url), 'utf8').trim();
