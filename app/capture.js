'use strict';

// The open page of the browser on its way into the app: what a paste or the part after the `#` holds, and the code
// of the button for the bookmarks bar. This file knows no page of the app.
//
// A page is { url, title }. Both texts are foreign, so they only fill the fields of the dialog.
const Capture = (() => {
  const oneLine = (text) => text.trim().replace(/\s+/g, ' ');

  // An address with a space in it is a sentence that starts with an address.
  const page = (url, title) => (!/\s/.test(url) && Edit.isAddress(url) ? { url, title: oneLine(title) } : null);

  // Reads an address, or a title and an address in two lines. Returns null for each other text.
  function read(text) {
    const lines = text.split(/[\r\n]+/).map((line) => line.trim()).filter(Boolean);
    return lines.length === 1 || lines.length === 2 ? page(lines.at(-1), lines.length === 2 ? lines[0] : '') : null;
  }

  // Reads the part of the address of the app after the `#`. URLSearchParams takes each text, also a broken one.
  function fromHash(hash) {
    const data = new URLSearchParams(hash.replace(/^#/, ''));
    return page((data.get('url') ?? '').trim(), data.get('title') ?? '');
  }

  // The two functions below run in the page of another site, so they use nothing from outside of them. Their text
  // becomes one line, so they hold no line comment, and each statement ends with a semicolon.

  // What both buttons share: the page, and the note. A page can have an element with the name `title`, and then
  // document.title is this element. The style of the note wins over the style of the page, and as a popover it stands
  // above an open dialog. It has no id, because an id is a global name. A screen reader reads the text because it
  // comes after its element. `language` is the one of the texts.
  function tools(language) {
    const url = location.href;
    const title = (typeof document.title === 'string' ? document.title : '').replace(/\s+/g, ' ').trim().slice(0, 1000);
    const say = (text) => {
      document.querySelectorAll('[data-bookmark-manager]').forEach((old) => old.remove());
      const note = document.createElement('div');
      const style = {
        'all': 'initial', 'position': 'fixed', 'inset': '16px 16px auto auto', 'z-index': '2147483647', 'display': 'block',
        'box-sizing': 'border-box', 'max-width': 'min(400px, calc(100vw - 32px))', 'padding': '14px 18px',
        'border': '2px solid #fff', 'border-radius': '13px', 'background': '#17181c', 'color': '#fff',
        'font': '16px/1.45 system-ui, sans-serif', 'box-shadow': '0 10px 30px #0008', 'pointer-events': 'none',
      };
      for (const name in style) { note.style.setProperty(name, style[name], 'important'); }
      note.setAttribute('data-bookmark-manager', '');
      note.setAttribute('role', 'status');
      note.setAttribute('lang', language);
      note.setAttribute('popover', 'manual');
      document.documentElement.append(note);
      note.showPopover?.();
      setTimeout(() => { note.textContent = text; }, 50);
      setTimeout(() => note.remove(), 7000);
    };
    return { url, title, say };
  }

  // Opens the app. The new tab opens empty first, because window.open() with `noopener` does not say if the browser
  // refused it. The tab then loses its opener, and a link without a referrer opens the app, because the policy of a
  // page can put its whole address into the referrer.
  function openApp({ url, title, say }, { app, texts }) {
    const tab = window.open('', '_blank');
    if (!tab) { say(texts.blocked); return; }
    try {
      tab.opener = null;
      const link = tab.document.createElement('a');
      link.href = app + '#' + new URLSearchParams({ url, title });
      link.rel = 'noopener noreferrer';
      tab.document.documentElement.append(link);
      link.click();
    } catch {
      tab.close();
      say(texts.blocked);
    }
  }

  // Copies the page. The old command also works without https. It needs a selection, which works only
  // inside of an open modal dialog, and the listener keeps the page from a change of the text.
  async function copy({ url, title, say }, { texts }) {
    const text = title ? title + '\n' + url : url;
    const oldCopy = () => {
      const active = document.activeElement;
      const field = document.createElement('textarea');
      const put = (event) => {
        event.stopImmediatePropagation();
        event.preventDefault();
        event.clipboardData.setData('text/plain', text);
      };
      field.value = text;
      field.setAttribute('aria-hidden', 'true');
      field.style.setProperty('position', 'fixed', 'important');
      field.style.setProperty('top', '0', 'important');
      field.style.setProperty('opacity', '0', 'important');
      window.addEventListener('copy', put, true);
      try {
        ([...document.querySelectorAll('dialog:modal')].at(-1) ?? document.documentElement).append(field);
        field.select();
        return document.execCommand('copy');
      } catch {
        return false;
      } finally {
        window.removeEventListener('copy', put, true);
        field.remove();
        active?.focus?.({ preventScroll: true });
      }
    };
    let isCopied = true;
    try { await navigator.clipboard.writeText(text); } catch { isCopied = oldCopy(); }
    say(isCopied ? texts.copied : texts.notCopied);
  }

  const opensApp = (address) => /^https?:/i.test(address);

  // The code of the button, for the app at this address. Chrome decodes the percent signs before it runs the code,
  // so all of it is encoded. `void` returns nothing, so the page of the user stays.
  function code(address, texts) {
    const app = address.split('#')[0];
    const [action, options] = opensApp(app) ? [openApp, { app, texts }] : [copy, { texts }];
    const source = (part) => `(${String(part).replace(/\s*\n\s*/g, ' ')})`;
    return `javascript:${encodeURIComponent(`void ${source(action)}(${source(tools)}(${JSON.stringify(Language.code)}), ${JSON.stringify(options)});`)}`;
  }

  return { read, fromHash, opensApp, code };
})();
