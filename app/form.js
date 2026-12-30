'use strict';

// The form beside the list, for one bookmark. A field saves when the user leaves it.
//
// start(host) connects it to the app. `host` gives:
//   save(change, settle)      one save, as App.save() does it
//   act(change, options)      one save with a message and an undo, see app.js
//   move(subject, path), remove(subject), askFolder(done)
//   canWrite(), browse()      the access, and the last version of the file, from Browse.open()
//   pressed()                 a promise while a pointer is down on a button, or null
//   say(text), warn(text)     the message at the bottom. warn() is for a text that would vanish without it
//   closed(item, focus)       the form closed. With `focus`, the bookmark gets the focus
const Form = (() => {
  const { $, el, icon, button, iconButton } = Page;
  const { same } = Format;
  const KEYS = ['title', 'url', 'folder', 'tags', 'note'];
  const over = matchMedia('(max-width: 1020px)');
  let host = null;

  // The bookmark in the form. It is an object of its own, because a save can end after the form shows another one.
  // `item` is its item in Browse, and `base` holds the values that the user saw or saved last.
  // For each field: `put` is the text that the app wrote into it, `waiting` counts the saves on their way,
  // `failed` says that the last one did not work, and `clash` that the file has another value than the typed one.
  let subject = null;
  let typed = null; // the field with typing since it got the focus

  const input = (k) => $(`f-${k}`);
  const label = (k) => Texts.fields[k];
  const valueOf = (record, k) => (k === 'url' ? record.url : record[k]);
  const readable = (k, value) => ({ folder: () => Page.pathText(value), tags: () => value.join(', ') }[k]?.() ?? value);
  const textOf = (k, value) => (k === 'folder' ? JSON.stringify(value) : readable(k, value));
  const oneLine = (text) => text.trim().replace(/\s+/g, ' ');
  function read(k) {
    const text = input(k).value;
    if (k === 'folder') return JSON.parse(text);
    if (k === 'tags') return Edit.tags(text);
    return k === 'note' ? text.trim() : oneLine(text);
  }

  // Shows the text below a field. It waits for a click, because the text moves the buttons below it.
  async function tell(k, ...message) {
    const s = subject;
    if (host.pressed()) await host.pressed();
    if (s === subject) Page.tell(input(k), ...message);
  }

  const isOver = () => subject !== null && over.matches;
  const isUnsaved = (k) => subject.failed[k] || subject.clash[k] || input(k).value !== subject.put[k];

  function put(k, value) {
    if (k === 'folder') Page.fillFolders(input(k), host.browse().tree, value, { withNew: true });
    else if (input(k).value !== textOf(k, value)) {
      const { selectionStart: from, selectionEnd: to } = input(k), hasFocus = input(k) === document.activeElement;
      input(k).value = textOf(k, value);
      if (hasFocus) input(k).setSelectionRange(from, to);
    }
    // The browser can write a line end in another way, so the text comes from the field.
    subject.put[k] = input(k).value;
    subject.failed[k] = subject.clash[k] = false;
  }

  // The record as the user saw it, for the search of a conflict.
  const shown = ({ item: { record }, base }) => ({ ...record, ...base, raw: { ...record.raw, url: base.url } });

  function drawHead() {
    const { item: { record, name }, base } = subject, { tree } = host.browse();
    $('form-mark').textContent = Page.letterOf(base.title || name);
    Page.colour($('form-mark'), tree.find((f) => f.name === base.folder[0]));
    input('title').placeholder = Format.site(base.url);
    $('open').href = addressNow();
    const time = Date.parse(record.created ?? '');
    $('created').textContent = Number.isNaN(time) ? ''
      : Texts.form.created(new Date(time).toLocaleDateString(Language.code, { day: 'numeric', month: 'long', year: 'numeric' }));
  }
  // The address that is saved, or on its way.
  const addressNow = () => (subject.waiting.url ? subject.put.url : subject.base.url);

  function setLost(lost) {
    subject.lost = lost;
    const hadFocus = $('form-body').contains(document.activeElement);
    for (const k of KEYS) input(k).disabled = lost;
    $('lost').hidden = !lost;
    $('acts').hidden = lost;
    if (lost && hadFocus) $('back').focus();
  }

  function showClash(k) {
    subject.clash[k] = true;
    const take = button(Texts.form.take, () => { put(k, subject.base[k]); tell(k); input(k).focus(); drawHead(); }, '');
    const keep = button(Texts.form.keep, () => { subject.clash[k] = false; subject.failed[k] = true; leave(k); input(k).focus(); }, '');
    tell(k, Texts.form.clash(readable(k, subject.base[k])), false, take, keep);
  }

  // Takes over the values of `keys` from the record that a change of this page left.
  function adopt(s, record, keys) {
    s.item = { ...s.item, record, nth: 0, name: record.title.trim() || Format.site(record.url) };
    for (const k of KEYS.filter((key) => keys.includes(key))) {
      const isClean = s === subject && !s.waiting[k] && !isUnsaved(k);
      s.base[k] = valueOf(record, k);
      if (isClean) { put(k, s.base[k]); tell(k); }
      else if (s === subject && s.clash[k]) showClash(k);
    }
    if (s === subject) drawHead();
  }

  // The user leaves a field, or gives a new value to it.
  function leave(k) {
    const s = subject;
    if (!s || s.lost || s.clash[k] || !isUnsaved(k)) return;
    const value = read(k);
    if (k === 'url' && !Edit.isAddress(value)) {
      tell(k, `${Texts.form.notSaved} ${Texts.notSaved.invalid}`, true);
      return;
    }
    tell(k);
    const isEqual = !s.waiting[k] && same(value, s.base[k]);
    put(k, value);
    if (isEqual) return;
    s.waiting[k] = (s.waiting[k] ?? 0) + 1;
    drawHead();
    const text = readable(k, value);
    const settle = (result) => {
      s.waiting[k]--;
      if (s !== subject) {
        if (!['saved', 'unchanged'].includes(result.status)) host.warn(Texts.form.dropped(label(k), text));
        return false;
      }
      if (result.status === 'unchanged') { s.base[k] = value; return true; }
      if (result.status === 'saved') {
        if (typed === input(k)) typed = null;
        return true;
      }
      refuse(k, result);
      drawHead();
      return true;
    };
    if (k === 'folder') host.move(s, value, settle);
    else host.act((now) => Edit.change(now, shown(s), { [k]: value }), { subject: s, message: Texts.form.saved(label(k)), settle });
  }

  function refuse(k, result) {
    subject.failed[k] = true;
    if (result.status === 'conflict' && result.field === k) {
      subject.base[k] = result.value;
      showClash(k);
    } else if (result.status === 'conflict') tell(k, `${Texts.form.notSaved} ${Page.reason(result)}`, true);
    else tell(k, result.status === 'failed' ? Texts.form.failed : `${Texts.form.notSaved} ${Page.reason(result)}`, true);
  }

  // The file has a new version.
  function update() {
    if (!subject) return;
    const { deleted } = host.browse(), found = Browse.find(host.browse().list(), subject.item);
    if (!found) {
      if (!subject.lost) setLost(true);
      subject.dead = Browse.find(deleted, subject.item);
      return;
    }
    if (subject.lost) setLost(false);
    subject.item = found;
    for (const k of KEYS) {
      const value = valueOf(found.record, k);
      // The save on its way finds a change of the same field itself.
      if (subject.waiting[k] || same(value, subject.base[k])) continue;
      const isClean = !isUnsaved(k);
      subject.base[k] = value;
      if (isClean) {
        put(k, value);
        tell(k, Texts.form.refreshed);
      } else if (same(read(k), value)) {
        put(k, value);
        tell(k);
      } else showClash(k);
    }
    if (!isUnsaved('folder') && !subject.waiting.folder) put('folder', subject.base.folder);
    drawHead();
  }

  // A change of this page touched these records, such as an undo or a new name of a folder.
  function own({ changed = [], removed = [] }, s = subject) {
    if (!s) return;
    const { record } = s.item;
    const isSame = (r) => (record.id === null ? r.line === record.line : r.id === record.id);
    const change = changed.find(({ before }) => isSame(before));
    if (change) adopt(s, change.after, change.keys);
    if (s === subject && (change?.after.deleted || removed.some(isSame))) close();
  }

  // Says which text goes away with the form, because it could not be saved.
  function dropTexts() {
    const texts = KEYS.filter((k) => !subject.waiting[k] && isUnsaved(k))
      .map((k) => Texts.form.dropped(label(k), k === 'folder' ? readable(k, read(k)) : input(k).value));
    if (texts.length) host.warn(texts.join('\n'));
  }
  function leaveAll() {
    if (!subject) return;
    if (host.canWrite()) for (const k of KEYS) leave(k);
    dropTexts();
  }

  function open(item, focus = 'title') {
    if (subject?.item !== item) {
      leaveAll();
      subject = { item, base: {}, put: {}, waiting: {}, failed: {}, clash: {}, lost: false, dead: null };
      typed = null;
      setLost(false);
      for (const k of KEYS) {
        subject.base[k] = valueOf(item.record, k);
        put(k, subject.base[k]);
        tell(k);
      }
      drawHead();
      $('form').hidden = false;
      $('form').scrollTop = 0;
      $('list').classList.add('edit');
    }
    layer();
    input(focus).focus();
  }

  // With `focus`, the bookmark in the list gets the focus.
  function close(focus = false) {
    if (!subject) return;
    leaveAll();
    const { item } = subject;
    subject = null;
    $('form').hidden = true;
    $('list').classList.remove('edit');
    layer();
    host.closed(item, focus);
  }

  // The form lies over the list on a small screen. Nothing behind it takes the focus then.
  function layer() {
    $('nav').inert = document.querySelector('main').inert = isOver();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(addressNow());
      host.say(Texts.form.copied);
    } catch { host.say(Texts.form.notCopied); }
  }

  function bringBack() {
    const s = subject;
    host.act((now) => (s.dead ? Edit.restore(now, s.dead.record) : Edit.addAgain(now, s.item.record)), {
      message: Texts.form.isBack,
      settle: ({ status, changed, added }) => {
        if (status !== 'saved') return false;
        const [record] = [...changed.map((c) => c.after), ...added];
        s.item = { ...s.item, record, nth: 0 };
        return true;
      },
    }).then(({ status }) => { if (status === 'saved' && s === subject && !s.lost) input('title').focus(); });
  }

  function onKey(event) {
    const { key, target } = event, k = KEYS.find((name) => input(name) === target);
    if (event.isComposing || event.keyCode === 229) return;
    if (k === 'folder' && Page.openChoice(event)) return;
    if (key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (k && k !== 'folder' && isUnsaved(k)) {
        if (subject.waiting[k]) input(k).value = subject.put[k]; else put(k, subject.base[k]);
        tell(k);
      } else close(true);
    } else if (k === 'title' && key === 'Enter') {
      event.preventDefault();
      leave(k);
    } else if (key === 'Tab' && isOver()) {
      const stops = [...$('form').querySelectorAll('a, button, input, select, textarea')].filter((e) => !e.disabled && e.checkVisibility());
      const edge = event.shiftKey ? stops[0] : stops.at(-1);
      if (target !== edge) return;
      event.preventDefault();
      (event.shiftKey ? stops.at(-1) : stops[0]).focus();
    }
  }

  // What Ctrl+Z means in a field of the form: 'typing', or 'change' for the last change, or null for nothing.
  function undoIn(target) {
    const k = KEYS.find((name) => input(name) === target);
    if (!k || k === 'folder') return 'change';
    if (target.value !== subject.put[k]) return 'typing';
    // The history of the browser goes on in another field, so it must stop here.
    return typed === target ? null : 'change';
  }

  function start(app) {
    host = app;
    const { form, tagsExample } = Texts;
    const make = { title: ['textarea', { rows: 1 }], url: ['input', { type: 'url' }], folder: ['select'], tags: ['input', { placeholder: tagsExample }], note: ['textarea', { rows: 3 }] };
    const fields = KEYS.map((k) => {
      const [tag, props] = make[k];
      return Page.field(el(tag, { id: `f-${k}`, autocomplete: 'off', ...props }), label(k), 'status');
    });
    const mark = el('span', { className: 'mark', id: 'form-mark', ariaHidden: 'true' });
    const link = el('a', { className: 'btn go', id: 'open', target: '_blank', rel: 'noopener noreferrer' }, icon('open'), form.open);
    $('form').append(
      el('div', { className: 'head' }, mark, el('h2', { id: 'form-title' }, form.title), Object.assign(iconButton('x', form.close, () => close(true)), { id: 'close' })),
      el('div', { id: 'form-body' },
        el('div', { className: 'lost', id: 'lost', role: 'alert', hidden: true }, el('span', {}, form.lost), Object.assign(button(form.back, bringBack), { id: 'back' })),
        ...fields,
        el('p', { className: 'hint' }, el('span', { id: 'created' }), form.hint),
        el('div', { className: 'acts', id: 'acts' }, link,
          Object.assign(iconButton('copy', form.copy, copy, 'btn'), { id: 'copy' }),
          Object.assign(iconButton('bin', form.remove, () => host.remove(subject), 'btn'), { id: 'remove' }))));

    const keyOf = ({ target }) => KEYS.find((k) => input(k) === target);
    $('form').addEventListener('keydown', onKey);
    $('form').addEventListener('focusin', () => { typed = null; });
    $('form').addEventListener('input', ({ target }) => { typed = target; });
    $('form').addEventListener('focusout', (event) => { const k = keyOf(event); if (k) leave(k); });
    input('folder').onchange = () => {
      if (input('folder').value !== Page.NEW) { leave('folder'); return; }
      const s = subject;
      put('folder', s.base.folder);
      host.askFolder((path) => { if (s === subject && !s.lost) { put('folder', path); s.failed.folder = true; leave('folder'); } });
    };
    over.onchange = layer;
  }

  return {
    start, open, close, update, own, shown, isOver, undoIn,
    item: () => subject?.item ?? null,
    is: (s) => s === subject,
    hasUnsaved: () => !!subject && KEYS.some((k) => subject.waiting[k] || isUnsaved(k)),
    focus: () => { if (subject) (subject.lost ? $('back') : input('title')).focus(); },
  };
})();
