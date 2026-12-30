// The scripts of the app without a browser, for the tests that run without a page. Each call gives new objects, so
// one test can hold both languages.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Runs the files of `app/` after each other, and returns their `globals`. The app starts in Turkish, because most
// tests look for Turkish texts. `storage` stands in for the one of the browser, which holds the choice of the user.
export function load(files, globals, { languages = ['tr'], storage = { getItem: () => null } } = {}) {
  const source = ['language', ...files].map((name) => readFileSync(new URL(`../app/${name}.js`, import.meta.url), 'utf8')).join('\n');
  return vm.runInThisContext(`((navigator, localStorage) => {${source}\nreturn { ${globals.join(', ')} };})`)({ languages }, storage);
}
