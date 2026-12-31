'use strict';

// The parts that the page is made of. A text reaches the page only as textContent, never as HTML.
const Page = (() => {
  const SVG = 'http://www.w3.org/2000/svg';
  const COLOURS = ['#7cc4ff', '#c3a6ff', '#ffc53d', '#7fd8a4', '#ff9d88', '#e9a8da', '#b3d66f', '#78d6d3', '#d5b48c'];
  const $ = (id) => document.getElementById(id);

  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  }
  function icon(name, more = '') {
    const svg = document.createElementNS(SVG, 'svg'), use = document.createElementNS(SVG, 'use');
    svg.setAttribute('class', `i ${more}`);
    svg.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', `#s-${name}`);
    svg.append(use);
    return svg;
  }
  const button = (text, onclick, className = 'btn') => el('button', { type: 'button', className, onclick }, text);
  // A button that shows only a picture.
  const iconButton = (name, text, onclick, className = 'ic') => (
    el('button', { type: 'button', className, title: text, ariaLabel: text, onclick }, icon(name)));

  // A field with its label above and its message below. The message has the id of the field with an `m` before it.
  function field(input, label, role) {
    input.classList.add('f');
    const message = el('p', { className: 'msg', id: `m${input.id}`, role });
    input.setAttribute('aria-describedby', message.id);
    return el('div', { className: 'field' }, el('label', { htmlFor: input.id }, label), input, message);
  }

  // Shows the text below the field. An equal text stays, so a button in it stays under the pointer.
  function tell(input, text = '', bad = false, ...buttons) {
    const message = $(`m${input.id}`);
    input.setAttribute('aria-invalid', String(bad));
    message.classList.toggle('bad', bad);
    if (message.dataset.text === text) return;
    message.dataset.text = text;
    message.replaceChildren(text, ...buttons);
  }

  const pathText = (path) => path.join(' / ');
  const letterOf = (name) => [...name][0].toLocaleUpperCase(Language.code);
  function colour(node, folder) {
    if (folder?.colour >= 0) node.style.setProperty('--c', COLOURS[folder.colour % COLOURS.length]);
    else node.style.removeProperty('--c');
    return node;
  }

  // Fills a choice of folders and selects `path`. A value is the path as JSON, or NEW for a new folder.
  // `first` is the text for the top level. The folder `without` and the folders in it are left out.
  // An equal choice stays as it is, because the user can have it open.
  const NEW = '+';
  function fillFolders(select, tree, path, { first = Texts.noFolder, without = null, withNew = false } = {}) {
    const options = [['[]', first]], value = JSON.stringify(path);
    const walk = (folders, depth) => {
      for (const folder of folders) {
        if (folder.key === without) continue;
        options.push([folder.key, `${'\u00a0\u00a0\u00a0'.repeat(depth)}${folder.name}`]);
        walk(folder.folders, depth + 1);
      }
    };
    walk(tree, 0);
    if (!options.some(([v]) => v === value)) options.push([value, pathText(path)]);
    if (withNew) options.push([NEW, Texts.newFolder]);
    const state = JSON.stringify(options);
    if (select.dataset.state !== state) {
      select.dataset.state = state;
      select.replaceChildren(...options.map(([v, text]) => el('option', { value: v }, text)));
    }
    select.value = value;
  }

  // For a choice that acts at once: a key opens it. Without this, some systems change the value with each key, and
  // each one would be an action. Returns true when it used the key.
  function openChoice(event) {
    const { key, target } = event;
    if (event.ctrlKey || event.metaKey || event.altKey || !(/^Arrow(Up|Down)$/.test(key) || (key.length === 1 && key !== ' '))) return false;
    event.preventDefault();
    try { target.showPicker(); } catch { /* the choice opens with the space key too */ }
    return true;
  }

  // Why the program saved nothing, or undefined when nobody knows.
  const failure = ({ error }) => Texts.program.notSaved[error?.code];

  // Why a change is not saved.
  function reason({ status, field: name, value, record, folder, error }) {
    const texts = Texts.notSaved;
    if (status === 'failed') return failure({ error }) ?? texts.failed;
    if (status === 'exists') return texts.exists(record.title.trim() || Format.site(record.url), pathText(record.folder));
    if (status === 'folder-exists') return texts['folder-exists'](pathText(folder));
    if (status === 'gone') return texts['folder-gone'];
    if (status !== 'conflict') return texts[status];
    if (!name || name === 'deleted') return texts.gone;
    return texts.changed(Array.isArray(value) ? pathText(value) : `“${value ?? ''}”`);
  }

  // A text that the user takes to another place, with a button that copies it.
  function given(text, label) {
    const said = el('span', { className: 'msg', role: 'status' });
    const copy = async () => {
      let isCopied = true;
      try { await navigator.clipboard.writeText(text); } catch { isCopied = false; }
      said.textContent = isCopied ? Texts.place.copied : Texts.place.notCopied;
    };
    return el('div', { className: 'given' }, el('p', { tabIndex: 0 }, text), el('div', {}, button(label, copy), said));
  }

  return { $, el, icon, button, iconButton, field, tell, pathText, letterOf, colour, fillFolders, NEW, openChoice, failure, reason, given };
})();
