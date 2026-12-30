'use strict';

// The language of the app: 'en' or 'tr'. Each text, order, date, and `lang` attribute takes it from here.
// It is fixed while the page is open. A change goes into the storage of the browser, and the next start reads it.
const Language = (() => {
  // On a page that was opened as a file, and on localhost, other pages can share the storage.
  const KEY = 'bookmark-manager.language';
  // Each language has the name that its speakers use.
  const names = { en: 'English', tr: 'Türkçe' };
  const isKnown = (code) => Object.hasOwn(names, code);

  // The first language of the browser that the app has, with or without a region.
  const preferred = (languages) => languages.map((tag) => tag.toLowerCase().split('-')[0]).find(isKnown) ?? 'en';

  // The browser can refuse each use of the storage.
  function chosen() {
    try {
      const code = localStorage.getItem(KEY);
      return isKnown(code) ? code : null;
    } catch { return null; }
  }
  function store(code) {
    try {
      localStorage.setItem(KEY, code);
      return true;
    } catch { return false; }
  }
  // Says if the browser stores a choice, and leaves the storage as it was.
  function canStore() {
    const old = chosen();
    if (!store(old ?? 'en')) return false;
    if (!old) localStorage.removeItem(KEY);
    return true;
  }

  return { code: chosen() ?? preferred(navigator.languages), names, preferred, store, canStore };
})();
