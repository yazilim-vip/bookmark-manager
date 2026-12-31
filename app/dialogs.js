'use strict';

// The dialogs for a new bookmark, for a new or a changed folder, and for the place of the bookmark folder on the disk.
// The form of a dialog stays open with its text until the save succeeds.
//
// start(host) connects them to the app. `host` gives act(change, options), browse(), and place(), the open folder. For the
// folder on the disk, it gives handle(), choose() for the choice in the browser, and change(path, start) for the program,
// which returns the problem or null. It hears closed() after each dialog.
const Dialogs = (() => {
  const { $, el, button, field, tell } = Page;
  const oneLine = (text) => text.trim().replace(/\s+/g, ' ');
  const value = (id) => oneLine($(id).value);
  let host = null, opener = null, saving = false;
  let folderJob = null; // { path, done }: the folder that changes, or what to do with the path of a new one

  function open(dialog) {
    if (!document.querySelector('dialog[open]')) opener = document.activeElement?.id;
    dialog.showModal();
  }

  // The button that opened the dialog can be a new one since then.
  function onClose() {
    const { activeElement } = document;
    if (!document.querySelector('dialog[open]') && (activeElement === document.body || !activeElement.checkVisibility())) {
      [$(opener), $('add'), $('q'), $('full').querySelector('button')].find((e) => e?.checkVisibility())?.focus();
    }
    host.closed();
  }

  // Runs one save for a dialog. A refusal stands at `input`.
  async function submit(dialog, input, change, options) {
    if (saving) return;
    saving = true;
    try {
      const settle = (result) => {
        if (result.status === 'saved') { dialog.close(); options.settle?.(result); }
        return dialog.open || result.status === 'saved';
      };
      const result = await host.act(change, { ...options, settle });
      if (result.status === 'saved') await options.after?.(result);
      else if (result.status === 'unchanged') dialog.close();
      else if (dialog.open) {
        tell(input, result.status === 'failed' ? Page.failure(result) ?? Texts.edit.failed : Page.reason(result), true);
        input.focus();
      }
    } finally { saving = false; }
  }

  // A new bookmark

  // Opens the dialog empty, or with the address and the title of `page`.
  function showAdd(page = null) {
    for (const id of ['a-url', 'a-title', 'a-tags', 'a-note']) $(id).value = '';
    tell($('a-url'));
    $('a-next').textContent = $('a-hint').textContent = '';
    Page.fillFolders($('a-folder'), host.browse().tree, host.place(), { withNew: true });
    $('add-dialog').dataset.folder = $('a-folder').value;
    open($('add-dialog'));
    if (page) fill(page);
  }

  function fill({ url, title }) {
    tell($('a-url'));
    $('a-url').value = url;
    $('a-title').value = title;
    $('a-title').focus();
  }

  // Takes a page that came from outside. It never replaces a text of the user: it returns false, and the dialog says
  // that the page waits.
  function take(page) {
    const isAdd = $('add-dialog').open;
    if (!isOpen()) { showAdd(page); return true; }
    if (isAdd && !$('folder-dialog').open && !hasText()) { fill(page); return true; }
    if (isAdd) $('a-next').textContent = Texts.capture.next(page.title || Format.site(page.url));
    return false;
  }

  // The field has one line, so it would join the title and the address.
  function onPaste(event) {
    const page = Capture.read(event.clipboardData.getData('text/plain'));
    if (!page?.title) return;
    event.preventDefault();
    $('a-url').value = page.url;
    tell($('a-url'));
    if (!$('a-title').value.trim()) $('a-title').value = page.title;
  }

  // The button for the bookmarks bar of the browser. In the app it only says what to do with it.
  function captureButton() {
    const { button: name, opens, copies, bar, drag, note } = Texts.capture;
    const refuse = (event) => {
      event.preventDefault();
      $('a-hint').textContent = drag;
      $('a-hint').scrollIntoView({ block: 'nearest' }); // the dialog can be higher than the window
    };
    const link = el('a', { id: 'a-button', className: 'btn', draggable: true, href: Capture.code(location.href, note),
      onclick: refuse, onauxclick: refuse }, Page.icon('all'), name);
    link.setAttribute('aria-describedby', 'a-how');
    return el('div', { className: 'capture' }, link,
      el('p', { id: 'a-how', className: 'msg' }, `${Capture.opensApp(location.href) ? opens : copies} ${bar}`),
      el('p', { id: 'a-hint', className: 'msg', role: 'status' }));
  }

  function onFolder() {
    const select = $('a-folder'), { dataset } = $('add-dialog');
    if (select.value !== Page.NEW) { dataset.folder = select.value; return; }
    select.value = dataset.folder;
    askFolder({ done: (path) => {
      Page.fillFolders(select, host.browse().tree, path, { withNew: true });
      dataset.folder = select.value;
      select.focus();
    } });
  }

  function submitAdd(event) {
    event.preventDefault();
    const url = value('a-url'), folder = JSON.parse($('a-folder').value);
    if (!Edit.isAddress(url)) {
      tell($('a-url'), Texts.notSaved.invalid, true);
      $('a-url').focus();
      return;
    }
    const fields = { url, title: value('a-title'), folder, tags: Edit.tags($('a-tags').value), note: $('a-note').value.trim() };
    const now = new Date();
    submit($('add-dialog'), $('a-url'), (text) => Edit.add(text, fields, undefined, now), {
      message: Texts.edit.added(fields.title || Format.site(url)),
      settle: () => host.aim(folder),
      after: ({ added: [{ id }] }) => host.reveal(id),
    });
  }

  // A folder

  // Asks for a new folder in `parent`, or for the new name and place of the folder `path`.
  // With `done`, the folder is only chosen: done(path) saves it together with a bookmark.
  function askFolder({ path = null, parent = [], done = null } = {}) {
    folderJob = { path, done };
    $('folder-title').textContent = path ? Texts.folderEdit.change : Texts.folderEdit.add;
    $('d-name').value = path ? path.at(-1) : '';
    tell($('d-name'));
    Page.fillFolders($('d-parent'), host.browse().tree, path ? path.slice(0, -1) : parent,
      { first: Texts.folderEdit.top, without: path && JSON.stringify(path) });
    open($('folder-dialog'));
  }

  function submitFolder(event) {
    event.preventDefault();
    const { path, done } = folderJob, name = value('d-name'), to = [...JSON.parse($('d-parent').value), name];
    const refuse = (text) => { tell($('d-name'), text, true); $('d-name').focus(); };
    if (!name) { refuse(Texts.folderEdit.noName); return; }
    if (done) {
      const other = Edit.folderTwin(host.browse().folders, to);
      if (other) { refuse(Page.reason({ status: 'folder-exists', folder: other })); return; }
      $('folder-dialog').close();
      done(to);
      return;
    }
    submit($('folder-dialog'), $('d-name'), (text) => (path ? Edit.moveFolder(text, path, to) : Edit.addFolder(text, to)), {
      message: path ? Texts.folderEdit.changed : Texts.folderEdit.added,
      renamed: path && { from: path, to },
      settle: () => { if (!path) host.aim(to, true); },
      after: () => host.focusFolder(),
    });
  }

  // The place of the bookmark folder

  let question = null; // the path of a folder without bookmarks, while the dialog asks about it

  function showPlace() {
    drawPlace();
    open($('place-dialog'));
    ($('p-path') ?? $('place-dialog').querySelector('button')).focus();
  }

  function fillPlace(title, parts, ...actions) {
    $('place-form').replaceChildren(el('h2', { id: 'place-title' }, title), ...parts, el('div', { className: 'end' }, ...actions));
  }

  function drawPlace(path = '') {
    const { title, now, open: openText, copyPath, copyText, path: label, stays, change, inContainer, forContainer, notFound, forAgent } = Texts.place;
    const { name, place, canChange } = host.handle();
    const p = (text) => el('p', {}, text), close = button(Texts.place.close, () => $('place-dialog').close());
    question = null;
    if (!Remote.isOn) {
      const choose = button(Texts.chooseOther, () => { $('place-dialog').close(); host.choose(); }, 'btn go');
      fillPlace(title, [p(openText(name)), p(notFound), Page.given(forAgent, copyText)], close, choose);
    } else if (canChange) {
      const input = el('input', { id: 'p-path', value: path, autocomplete: 'off', spellcheck: false });
      fillPlace(title, [p(now), Page.given(place, copyPath), field(input, label, 'alert'), el('p', { className: 'msg' }, stays)],
        close, el('button', { className: 'btn go' }, change));
    } else fillPlace(title, [p(now), Page.given(place, copyPath), p(inContainer), Page.given(forContainer, copyText)], close);
  }

  function askForStart(path, folder) {
    const { title, text, old, back, start: startText } = Texts.place.empty, { place, isGone } = host.handle();
    question = path;
    fillPlace(title, [text(folder), ...(isGone ? [] : [old(place)])].map((line) => el('p', { className: 'path' }, line)),
      button(back, () => { drawPlace(path); $('p-path').focus(); }), el('button', { className: 'btn go' }, startText));
    $('place-form').querySelector('.go').focus();
  }

  async function submitPlace(event) {
    event.preventDefault();
    if (saving || !Remote.isOn || !host.handle().canChange) return;
    const isAnswer = question !== null, path = isAnswer ? question : $('p-path').value.trim();
    const refuse = (text) => { tell($('p-path'), text, true); $('p-path').focus(); };
    const { noPath, errors } = Texts.place;
    if (!path) { refuse(noPath); return; }
    saving = true;
    try {
      const problem = await host.change(path, isAnswer);
      if (!$('place-dialog').open) return;
      if (!problem) $('place-dialog').close();
      else if (problem.code === 'no-bookmarks') askForStart(path, problem.folder ?? path);
      else {
        if (isAnswer) drawPlace(path);
        refuse((errors[problem.code] ?? errors.failed)(problem.path ?? problem.folder ?? path));
      }
    } finally { saving = false; }
  }

  const isOpen = () => !!document.querySelector('dialog[open]');
  function close(...stays) {
    for (const id of ['folder-dialog', 'add-dialog', 'place-dialog']) if (!stays.includes(id)) $(id).close();
  }
  // Another page changed the folder on the disk. A new bookmark keeps its text, and gets the folders of the new file.
  function follow() {
    if (!$('add-dialog').open) return;
    Page.fillFolders($('a-folder'), host.browse().tree, host.place(), { withNew: true });
    $('add-dialog').dataset.folder = $('a-folder').value;
    tell($('a-url'), Texts.program.notSaved.moved, true);
  }
  const hasText = () => ($('add-dialog').open && ['a-url', 'a-title', 'a-tags', 'a-note'].some((id) => $(id).value.trim()))
    || ($('folder-dialog').open && $('d-name').value !== (folderJob.path?.at(-1) ?? ''));

  function start(app) {
    host = app;
    const place = el('dialog', { id: 'place-dialog', onclose: onClose }, el('form', { id: 'place-form', method: 'dialog', noValidate: true, onsubmit: submitPlace }));
    place.setAttribute('aria-labelledby', 'place-title');
    document.body.append(place);
    const { fields, tagsExample, edit, folderEdit } = Texts;
    const make = (id, titleId, title, onsubmit, ...parts) => {
      const dialog = el('dialog', { id, onclose: onClose });
      dialog.setAttribute('aria-labelledby', titleId);
      dialog.append(el('form', { method: 'dialog', noValidate: true, onsubmit }, el('h2', { id: titleId }, title), ...parts,
        el('div', { className: 'end' }, button(edit.cancel, () => dialog.close()), el('button', { className: 'btn go' }, edit.save))));
      document.body.append(dialog);
    };
    const input = (id, props = {}) => el('input', { id, autocomplete: 'off', ...props });
    make('add-dialog', 'add-title', edit.addTitle, submitAdd,
      el('p', { id: 'a-next', className: 'msg', role: 'status' }),
      field(input('a-url', { type: 'url', placeholder: 'https://', onpaste: onPaste }), fields.url, 'alert'),
      field(input('a-title', { placeholder: edit.titleExample }), fields.title, 'alert'),
      field(el('select', { id: 'a-folder', onchange: onFolder }), fields.folder, 'alert'),
      field(input('a-tags', { placeholder: tagsExample }), fields.tags, 'alert'),
      field(el('textarea', { id: 'a-note', rows: 2 }), fields.note, 'alert'));
    $('add-dialog').append(captureButton());
    make('folder-dialog', 'folder-title', folderEdit.add, submitFolder,
      field(input('d-name'), folderEdit.name, 'alert'),
      field(el('select', { id: 'd-parent' }), folderEdit.parent, 'alert'));
  }

  return { start, showAdd: () => showAdd(), take, askFolder, showPlace, follow, isOpen, close, hasText };
})();
