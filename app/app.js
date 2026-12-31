'use strict';

// The page. A text from a bookmark reaches it only as textContent, never as HTML.
const App = (() => {
  const CHECK_EVERY = 2000;
  const UNDOS = 50;
  const { $, el, icon, button, colour } = Page;
  const Access = Remote.isOn ? Remote : Folder;

  // The open folder: { handle, store, canWrite, foreignRules, isApp, stamp, text, data, unreadable, notSaved, isDown, isMoved }.
  // It is null while a full-page screen is open. With `isDown`, the program does not answer. With `isMoved`, another page
  // changed the folder on the disk, and this one followed.
  let current = null;
  let opened = null; // the last folder that the program named, also while a full-page screen is open
  let older = null; // the name of the folder that the browser remembers from the app without the program
  let fresh = null; // the folder that the user chose in the browser, until the user saw the text for the agent
  let choosing = false, checking = null;
  let importing = false, isChanging = false, opener = 'import';
  // The actions of the user run one after the other. `waiting` counts them, and `saving` is true during a save.
  let last = Promise.resolve(), waiting = 0, saving = false;
  let pressed = null; // a promise while a pointer is down on a button or a link

  // What the user looks at. It holds paths and records, not page elements, so it outlives a change of the file.
  // `path` is a path of Browse, `items` is the list on the screen, and `marked` is its one item in the order of
  // the Tab key. `bin` shows the deleted bookmarks. The text of the search is in its field. `past` holds the undos of
  // this folder on the disk. With `moved`, the next drawing starts at the top.
  let view = null;
  const newView = (handle) => ({ handle, path: [], bin: false, sort: 'name', unfolded: new Map(), items: [], marked: null, past: [], moved: true });
  let arrived = null; // a page of the browser that waits for the folder, or for the end of a dialog
  let browse = null, rows = new Map(); // of the last version of the file
  let wanted = null; // { code, asked }: the language that the next start must have, see chooseLanguage()

  // The first button is the main action.
  function showScreen(key, names, ...actions) {
    leaveFolder();
    current = null;
    setMenu(false);
    const { title, text, points } = Texts.screens[key];
    const lines = key === 'unsupported' && !isSecureContext ? [...points, Texts.insecure] : points;
    const heading = el('h1', { tabIndex: -1 }, title);
    const buttons = actions.map(([label, action], i) => button(label, action, i ? 'btn' : 'btn go'));
    $('full').replaceChildren(el('div', {},
      icon(key === 'start' || key === 'again' ? 'fold' : 'x'), heading, el('p', {}, text(...[names].flat())),
      el('ul', {}, ...lines.map((line) => el('li', {}, line))), ...buttons, languageChoice()));
    $('full').dataset.screen = key;
    $('full').hidden = false;
    $('list').hidden = true;
    $('dialog').close();
    (buttons[0] ?? heading).focus();
  }

  // The language

  const languageChoice = () => el('label', { className: 'lang', title: Texts.language.label }, icon('lang'), el('b', {}, Texts.language.label),
    el('select', { autocomplete: 'off', onchange: chooseLanguage, onkeydown: Page.openChoice }, ...Object.entries(Language.names)
      .map(([code, name]) => el('option', { value: code, lang: code, selected: code === Language.code }, name))));

  // The page loads again with the other language. When a text is not saved, the browser asks first, and the user can
  // stay. So the choice shows the old language until then, and leavePage() stores the new one.
  async function chooseLanguage({ target }) {
    const code = target.value;
    target.value = Language.code;
    if (!Language.canStore()) { say(Texts.language.notStored); return; }
    if (Remote.isDown()) { say(Texts.program.noReload); return; }
    await last;
    // A page that arrived from the browser goes with the new start.
    if (arrived) history.replaceState(null, '', `#${new URLSearchParams(arrived)}`);
    wanted = { code, asked: false };
    location.reload();
  }
  // The first question after the choice is about the new start. When another one follows, the user stayed.
  function askToLeave(event) {
    if (wanted?.asked) wanted = null;
    if (wanted) wanted.asked = true;
    if (waiting || Form.hasUnsaved() || Dialogs.hasText()) event.preventDefault();
  }
  function leavePage() {
    if (wanted) Language.store(wanted.code);
  }

  // Nothing of the folder on the disk stays open. A field with text saves it first, or says that it cannot.
  // With `isMoved`, a new bookmark stays in its dialog.
  function leaveFolder(isMoved = false) {
    Form.close();
    if (isMoved) { closeDialog(); Dialogs.close('add-dialog'); } else Dialogs.close();
    toast.message = null;
    drawToast();
  }

  // Without a handle, the browser refused the choice itself.
  const showRefused = (handle) => showScreen('refused', '',
    [Texts.retry, handle ? () => enter(handle, true) : choose], [Texts.chooseOther, choose]);
  const showGone = (handle) => showScreen('gone', handle.name,
    [Texts.choose, choose], [Texts.retry, () => enter(handle, true)]);

  async function choose() {
    if (choosing) return;
    choosing = true;
    try {
      const handle = await Folder.choose();
      if (handle) {
        fresh = handle;
        await enter(handle, true);
      }
    } catch { showRefused(null); }
    finally { choosing = false; }
  }

  // The folder on the disk, with the local program

  // Opens the folder that the program uses now.
  async function openProgram({ handle = null, isMoved = false } = {}) {
    let error;
    for (let left = 3; left > 0; left--) {
      try {
        opened = Object.assign(handle ?? await Remote.remembered(), { isGone: false });
        if (!opened.chosen) older ??= (await Folder.remembered().catch(() => null))?.name ?? null;
        await enter(opened, false, isMoved);
        return;
      } catch (e) { error = e; }
      if (error.code !== 'moved') break;
      handle = null; // another page changed the folder at the same moment
      isMoved = true;
    }
    showProblem(error);
  }

  const isDownScreen = () => !$('full').hidden && $('full').dataset.screen === 'down';
  const SCREENS = { down: 'down', config: 'config', gone: 'gone', link: 'link', 'no-file': 'noFile' };
  // The program cannot open the folder, or it does not answer. An open list stays then, with a notice.
  function showProblem({ code, path, file }) {
    if (code === 'down') {
      if (current) { current.isDown = true; renderBars(); return; }
      if (isDownScreen()) return;
    }
    const key = SCREENS[code] ?? 'unreadable', place = opened?.place ?? '';
    if (key === 'gone') opened.isGone = true;
    const actions = [[Texts.retry, () => openProgram()]];
    if (key === 'noFile' && opened.canChange) actions.push([Texts.program.startEmpty, () => change(opened.folder, true)]);
    if (key !== 'down' && key !== 'config' && opened) actions.push([Texts.chooseOther, openPlace]);
    showScreen(key, { config: path ?? '', link: [place, file ?? ''] }[key] ?? place, ...actions);
  }

  // Changes the folder of the program. Returns the problem, or null. No save and no look runs at the same time.
  async function change(path, start) {
    const before = opened;
    let handle;
    await last;
    isChanging = true;
    try {
      await checking;
      handle = await Remote.choose(path, start);
    } catch (error) { return error; }
    finally { isChanging = false; }
    await openProgram({ handle });
    if (handle !== before && current?.handle === handle) say(Texts.place.changed);
    return null;
  }

  // The user stays with the folder that the program uses. In a container, the program does not store it.
  async function keepPlace() {
    if (opened.canChange && await change(opened.folder, false)) { say(Texts.place.errors.failed()); return; }
    older = '';
    if (current) renderBars();
  }

  function openPlace() {
    Dialogs.showPlace();
    fresh = null;
    if (current) renderBars();
  }

  async function enter(handle, ask, isMoved = false) {
    try {
      const access = await Access.access(handle, ask);
      if (access === 'ask') {
        showScreen('again', handle.name, [Texts.allow, () => enter(handle, true)], [Texts.chooseOther, choose]);
        return;
      }
      if (access === 'none') { showRefused(handle); return; }
      const store = Access.store(handle);
      if (!(await store.exists())) { showGone(handle); return; }
      // Bookmarks that are in the folder of the app already must stay in reach, so only a new start there is refused.
      const isApp = await store.isApp();
      if (isApp && !(await store.hasBookmarks())) { showScreen('app', handle.name, [Texts.chooseOther, choose]); return; }
      const state = await store.prepare(access === 'write', AGENT_RULES);
      const { stamp, text } = await store.read();
      if (Remote.isOn && text === null) { showProblem({ code: 'no-file' }); return; }
      // When the browser cannot remember the folder, the user chooses it again on the next visit.
      await Access.remember(handle).catch(() => {});
      if (view?.handle !== handle) leaveFolder(isMoved);
      current = { handle, store, isApp, isMoved, ...state, stamp, text, data: Format.parse(text ?? '') };
      $('full').hidden = true;
      $('list').hidden = false;
      $('other').title = $('other').ariaLabel = Texts.openFolder(handle.name);
      if (view?.handle !== handle) {
        view = newView(handle);
        browse = null;
        $('q').value = '';
        $('sort').value = view.sort;
        $('out').scrollTop = 0;
      }
      render();
      if (isMoved) Dialogs.follow();
      offer();
    } catch (error) {
      if (Remote.isOn) throw error;
      showRefused(handle);
    }
  }

  // Opens the dialog with the page that arrived, as soon as nothing is in its way.
  function offer() {
    if (!arrived || !current) return;
    if (!current.canWrite || Dialogs.take(arrived)) arrived = null;
  }

  // Each web page can open the app with data after the `#`, so the address loses it at once.
  function readHash() {
    const [address, ...rest] = location.href.split('#');
    if (!rest.length) return;
    const page = Capture.fromHash(rest.join('#'));
    history.replaceState(null, '', address);
    if (!page) return;
    arrived = page;
    offer();
  }

  function onPaste(event) {
    const { target } = event;
    if (Dialogs.isOpen() || target.isContentEditable || target.closest?.('input, textarea') || (current && !current.canWrite)) return;
    const text = event.clipboardData.getData('text/plain');
    if (!text.trim()) return;
    event.preventDefault();
    const page = Capture.read(text);
    if (!page) { say(Texts.capture.noAddress); return; }
    arrived = page;
    offer();
  }

  async function look() {
    const open = current;
    if (!open) {
      if (isDownScreen()) await openProgram();
      return;
    }
    let result, error;
    try {
      result = await open.store.read(open.stamp);
      if (result && result.text === null) {
        if (!(await open.store.exists())) error = { name: 'NotFoundError' };
        else if (open.stamp === null) result = null; // a folder without write access that never had the file
        else error = { name: 'missing' };
      }
    } catch (e) { error = e; }
    if (open !== current) return;
    if (error?.code === 'moved') { await openProgram({ isMoved: true }); return; }
    if (['gone', 'link', 'config'].includes(error?.code)) { showProblem(error); return; }
    // A new notice moves the list, so it waits for a click.
    if ((error?.code === 'down') !== !!open.isDown) await pressed;
    if (open !== current) return;
    open.isDown = error?.code === 'down';
    if (open.isDown) { renderBars(); return; }
    if (error?.name === 'NotFoundError') { showGone(open.handle); return; }
    if (error?.name === 'NotAllowedError') { await enter(open.handle, false); return; }
    if (error) {
      open.unreadable = true;
      renderBars();
      return;
    }
    if (result) {
      // A new list under a pointer that is down would take the click away.
      if (open.text !== result.text) await pressed;
      if (open !== current) return;
      open.unreadable = false;
      open.stamp = result.stamp;
      if (open.text === result.text) { renderBars(); return; }
      open.text = result.text;
      open.data = Format.parse(result.text);
      render();
    } else {
      open.unreadable = false;
      renderBars();
    }
  }
  function check() {
    if (saving || isChanging) return Promise.resolve(); // the save looks at the file itself when it ends
    checking ??= look().finally(() => { checking = null; });
    return checking;
  }

  // Runs a job after the ones before it, for the folder that is open now.
  function queue(job) {
    const open = current;
    waiting++;
    const result = last.then(() => job(open)).finally(() => { waiting--; });
    last = result.catch(() => {});
    return result;
  }

  // `settle` gets the result before the page draws the new version of the file. It returns true when it told the user
  // about a change that is not saved, so that no notice does it.
  async function saveNow(open, change, settle) {
    await checking;
    saving = true;
    let result, done;
    try {
      result = open?.canWrite ? await open.store.save((text) => (done = change(text))) : { status: 'failed' };
      if (result.status === 'saved') result = { ...done, ...result };
    } finally { saving = false; }
    const isCurrent = !!open && open === current;
    const isTold = settle?.(result, isCurrent);
    if (!isCurrent || open !== current) return result;
    open.notSaved = isTold || ['saved', 'unchanged'].includes(result.status) ? null : result;
    if (open.notSaved && Form.isOver()) warn(`${Texts.notSaved.title} ${Page.reason(result)}`);
    await pressed;
    if (open !== current) return result;
    renderBars();
    await check();
    // The browser can take the permission away while the page is open.
    if (result.error?.name === 'NotAllowedError' && open === current
      && await Folder.access(open.handle, false) !== 'write') await enter(open.handle, false);
    return result;
  }

  // Saves a change of the file, and says so when it is not saved. `change` is a function as in Folder.store().save(),
  // and the result holds what its last run returned.
  const save = (change, settle) => queue((open) => saveNow(open, change, settle));

  // An action of the user: a change of Edit, saved with a message and an undo.
  // `subject` is the bookmark of the form that the change is about, `renamed` is { from, to } of a folder, and
  // `folder` is the path that the undo shows again.
  function act(change, { message, settle, subject, renamed, folder }) {
    return save(change, (result, isCurrent) => {
      const isTold = settle?.(result);
      if (result.status !== 'saved') return isTold;
      if (subject && !Form.is(subject)) Form.own(result, subject);
      if (!isCurrent) return true;
      const [first, ...more] = result.changed;
      remember({
        back: (text) => Edit.undo(text, result.undo),
        id: first && !more.length && first.after.url !== undefined ? first.after.id : null,
        renamed: renamed && { from: renamed.to, to: renamed.from }, folder,
      });
      if (renamed) rebase(renamed);
      Form.own(result);
      say(message, true);
      return true;
    });
  }

  function remember(entry) {
    view.past.push(entry);
    if (view.past.length > UNDOS) view.past.shift();
  }

  // Takes the last change back, or the one of `wanted`. No change goes back twice, because its entry leaves the list first.
  const undo = (wanted = null) => queue(async (open) => {
    if (!open?.canWrite || open !== current) return null;
    const { past } = view, entry = wanted ?? past.at(-1), at = past.lastIndexOf(entry);
    if (at < 0) {
      if (!wanted) say(Texts.edit.nothingToUndo);
      return null;
    }
    past.splice(at, 1);
    const result = await saveNow(open, entry.back, ({ status, ...result }, isCurrent) => {
      if (!isCurrent) return true;
      if (status === 'failed') past.splice(at, 0, entry);
      if (status !== 'saved') return true;
      if (entry.renamed) rebase(entry.renamed);
      if (entry.folder) aim(entry.folder, true);
      Form.own(result);
      return true;
    });
    if (wanted || open !== current) return result;
    const { undone, undonePartly, notUndone, undoFailed } = Texts.edit, { status, stayed } = result;
    if (status === 'failed') say(undoFailed, true);
    else if (!stayed) say(undone);
    else say(status === 'saved' ? undonePartly(stayed) : notUndone);

    const { activeElement: active, body } = document;
    const isFree = active === body || !active.checkVisibility() || $('toast').contains(active) || $('out').contains(active);
    const isShown = status === 'saved' && entry.id && bring(entry.id);
    if (!isFree) return result;
    if (Form.isOver()) Form.focus();
    else if (!isShown && (entry.folder || entry.renamed)) focusFolder();
    else focusMarked();
    return result;
  });

  // The message at the bottom. A warning about a lost text stays above the messages that follow it.
  const toast = { message: null, warning: '', withUndo: false, timer: 0 };
  function say(message, withUndo = false) {
    Object.assign(toast, { message, withUndo });
    drawToast();
  }
  function warn(warning) {
    if (toast.warning !== warning) toast.warning = [toast.warning, warning].filter(Boolean).join('\n');
    drawToast();
  }
  async function drawToast() {
    await pressed;
    const { message, warning } = toast, canUndo = !!message && toast.withUndo && !!current?.canWrite;
    $('toast-text').replaceChildren(...(warning ? [el('b', {}, warning)] : []), message ?? '');
    $('toast-undo').hidden = !canUndo;
    $('toast').hidden = !message && !warning;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(endToast, canUndo || warning ? 10000 : 3000);
  }
  function endToast() {
    // The message stays while the user is on it.
    if ($('toast').matches(':hover, :focus-within')) { toast.timer = setTimeout(endToast, 1000); return; }
    Object.assign(toast, { message: null, warning: '' });
    $('toast').hidden = true;
  }

  // The last action is the main one, and it gets the focus.
  function showDialog(title, body, actions) {
    if (!current?.canWrite) return;
    const buttons = actions.map(([label, action], i) => button(label, action, i === actions.length - 1 ? 'btn go' : 'btn'));
    $('dialog-title').textContent = title;
    $('dialog-body').replaceChildren(...body);
    $('dialog-actions').replaceChildren(...buttons);
    if (!$('dialog').open) $('dialog').showModal();
    buttons.at(-1).focus();
  }
  const closeDialog = () => $('dialog').close();
  const problem = (name) => (name ? [el('p', { className: 'bad', role: 'alert' }, Texts.importer.problems[name])] : []);
  const summary = (...rows) => el('ul', { className: 'sum' }, ...rows.map(([n, text, ...more]) => (
    el('li', {}, el('b', {}, String(n)), el('div', {}, text, ...more)))));

  function openImport(event) {
    opener = event.currentTarget.id;
    askForFile();
  }

  function askForFile(problemName) {
    const { title, before, steps, cancel, pick } = Texts.importer;
    const list = el('ol', { className: 'steps' }, ...steps.map(([a, bold, b]) => el('li', {}, a, ...(bold ? [el('b', {}, bold)] : []), b)));
    showDialog(title, [...problem(problemName), el('p', {}, before), list], [[cancel, closeDialog], [pick, () => $('file').click()]]);
  }

  async function importFile(file) {
    if (importing) return;
    importing = true;
    try {
      const html = await file.text().catch(() => null);
      const found = html === null ? { problem: 'unreadable' } : Importer.read(html);
      if (found.problem) { askForFile(found.problem); return; }
      let result; // of the last run, because a save can run the change more than once
      const { status } = await save((text) => (result = Importer.add(text, found)), ({ status }, isCurrent) => {
        if (status !== 'saved' || !isCurrent) return;
        const { lines } = result;
        result.entry = { back: (text) => { const { removed, ...rest } = Importer.undo(text, lines); return { ...rest, count: removed }; } };
        remember(result.entry);
        toast.message = null; // its undo would now take the import back
        drawToast();
      });
      if (status !== 'saved' && status !== 'unchanged') { askForFile('failed'); return; }
      // An open folder or a search would hide what came in.
      if (status === 'saved' && current) show([]);
      showImported(result, found.skipped);
    } finally { importing = false; }
  }

  function showImported(result, skipped, problemName) {
    const texts = Texts.importer, { added, known, folders, entry } = result;
    const rows = [[added, texts.added(added)], [known, texts.known]];
    if (folders) rows.push([folders, texts.folders(folders)]);
    if (skipped.length) {
      rows.push([skipped.length, texts.skipped(skipped.length), el('small', {}, texts.whySkipped),
        el('div', { className: 'skipped' }, ...skipped.map((url) => el('small', {}, url)))]);
    }
    const actions = [[texts.done, closeDialog]];
    if (entry) actions.unshift([texts.undo, () => undoImport(result, skipped)]);
    showDialog(entry ? texts.finished : texts.nothingNew, [...problem(problemName), summary(...rows)], actions);
  }

  async function undoImport(imported, skipped) {
    if (importing) return;
    importing = true;
    try {
      const texts = Texts.importer;
      const result = await undo(imported.entry);
      if (!result) { closeDialog(); return; }
      if (result.status === 'failed') { showImported(imported, skipped, 'undoFailed'); return; }
      const rows = [[result.count, texts.removed(result.count)]];
      if (result.stayed) rows.push([result.stayed, texts.stayed(result.stayed)]);
      showDialog(texts.undone, [summary(...rows)], [[texts.done, closeDialog]]);
    } finally { importing = false; }
  }

  // An equal notice stays as it is, so an open part of it stays open, and a screen reader does not repeat it.
  let shownBars = '';
  function renderBars() {
    const { handle, canWrite, foreignRules, isApp, isDown, isMoved, unreadable, notSaved, data: { broken } } = current;
    const isOutdated = Remote.isOutdated(), isNew = !Remote.isOn && fresh === handle;
    // In a container, `chosen` is never true, so the name says if the user took the old folder.
    const isOlder = Remote.isOn && older && !handle.chosen && (handle.canChange || handle.place.split(/[\\/]/).filter(Boolean).at(-1) !== older) ? older : null;
    const state = JSON.stringify([handle.name, canWrite, foreignRules, isApp, !!isDown, isMoved, isOutdated, isNew, isOlder, !!unreadable, notSaved && Page.reason(notSaved), broken]);
    if (state === shownBars) return;
    shownBars = state;
    const bar = (key, { title, text = '' }, ...more) => {
      const node = el('div', { className: 'bar' }, el('b', {}, title), ` ${text}`, ...more);
      node.dataset.bar = key;
      return node;
    };
    const bars = [], { down, outdated, moved, remembered } = Texts.program;
    if (isDown) bars.push(bar('down', down));
    if (isOutdated) bars.push(bar('outdated', outdated, button(outdated.load, () => location.reload())));
    if (isMoved) bars.push(bar('moved', { title: moved.title, text: moved.text(handle.name) }, button(moved.close, () => { current.isMoved = false; renderBars(); })));
    if (isOlder) bars.push(bar('remembered', { title: remembered.title(isOlder), text: remembered.text }, button(Texts.chooseOther, openPlace), button(remembered.keep, keepPlace)));
    if (isNew) bars.push(bar('agent', Texts.newPlace, button(Texts.newPlace.show, openPlace)));
    if (notSaved) bars.push(bar('not-saved', { title: Texts.notSaved.title, text: Page.reason(notSaved) }));
    if (isApp) bars.push(bar('app-folder', Texts.appFolder));
    if (unreadable) bars.push(bar('unreadable', Remote.isOn ? { title: Texts.unreadable.title, text: Texts.program.unreadable(handle.name) } : Texts.unreadable));
    if (!canWrite) {
      bars.push(Remote.isOn ? bar('read-only', { title: Texts.readOnly.title, text: Texts.program.readOnly(handle.name) }, button(Texts.retry, () => openProgram()))
        : bar('read-only', Texts.readOnly, button(Texts.retry, () => enter(current.handle, true))));
    }
    if (broken.length) {
      const n = broken.length, { title, text, show, help } = Texts.broken;
      const open = !!$('bars').querySelector('details')?.open;
      bars.push(bar('broken', { title: title(n), text }, el('details', { open }, el('summary', {}, show(n)),
        ...broken.map((line) => el('code', {}, `${line.number}: ${line.text}`)), help(n))));
    }
    if (foreignRules) bars.push(bar('foreign-rules', Texts.foreignRules));
    const focused = $('bars').contains(document.activeElement) ? document.activeElement.localName : null;
    $('bars').replaceChildren(...bars);
    if (focused) ($('bars').querySelector(focused) ?? $('q')).focus({ preventScroll: true });
  }

  function address(url) {
    const { pathname } = new URL(url);
    let path = pathname === '/' ? '' : pathname;
    try { path = decodeURI(path); } catch { /* the address holds a percent sign that is no code */ }
    return Format.site(url) + path;
  }

  // The tree of the folders

  const isUnfolded = ({ key, path }) => view.unfolded.get(key) ?? path.length === 1;
  const isMenuOpen = () => $('cur').getAttribute('aria-expanded') === 'true';
  function setMenu(open) {
    $('cur').setAttribute('aria-expanded', String(open));
    $('tree').classList.toggle('open', open);
  }

  // The content of a button that opens a folder, or all bookmarks when `folder` is missing.
  const label = (folder) => [folder ? icon('fold', 'fold') : icon('all'),
    el('b', {}, folder ? folder.name ?? Texts.noFolder : Texts.all), el('span', {}, String(folder ? folder.count : browse.total))];

  function drawFolders() {
    // Without a folder of its own, the view shows all bookmarks. A search also looks at all of them.
    const isAll = !view.bin && (view.path?.length === 0 || isSearch());
    const open = isAll || view.bin ? null : browse.folder(view.path);
    const branch = (folder, depth) => {
      const path = folder ? folder.path : [], name = folder ? folder.name ?? Texts.noFolder : Texts.all;
      const main = el('button', { type: 'button', title: name, onclick: () => show(path) }, ...label(folder));
      main.dataset.path = JSON.stringify(path);
      main.setAttribute('aria-pressed', String(folder ? folder === open : isAll));
      const node = colour(el('div', { className: 'node' }, main), folder);
      node.style.setProperty('--d', depth);
      if (!folder?.folders.length) return el('li', {}, node);
      const unfolded = isUnfolded(folder);
      const toggle = el('button', { type: 'button', className: 'tog', onclick: () => {
        view.unfolded.set(folder.key, !unfolded);
        drawFolders();
      } }, icon('chev'));
      toggle.dataset.path = folder.key;
      toggle.setAttribute('aria-expanded', String(unfolded));
      toggle.setAttribute('aria-label', Texts.subfolders(name));
      node.append(toggle);
      return el('li', {}, node, ...(unfolded ? [el('ul', {}, ...folder.folders.map((f) => branch(f, depth + 1)))] : []));
    };

    const { activeElement } = document;
    const focused = $('folders').contains(activeElement) ? activeElement : null;
    $('folders').replaceChildren(el('ul', {}, ...[null, ...browse.tree, ...(browse.loose ? [browse.loose] : [])].map((f) => branch(f, 0))),
      ...(current.canWrite ? [el('button', { type: 'button', id: 'new-folder', title: Texts.folderEdit.add, onclick: askNewFolder }, icon('plus'), el('b', {}, Texts.folderEdit.add))] : []));
    const { deleted } = browse;
    const bin = () => [icon('bin'), el('b', {}, Texts.bin.title), el('span', {}, String(deleted.length))];
    colour($('cur'), open).replaceChildren(...(view.bin ? bin() : label(open)), icon('chev', 'chev'));
    $('bin').replaceChildren(...bin());
    $('bin').setAttribute('aria-pressed', String(view.bin));
    $('bin').hidden = !current.canWrite && !deleted.length;
    if (!focused) return;
    if (focused.id) { ($(focused.id) ?? $('tree').querySelector('button')).focus({ preventScroll: true }); return; }
    // The focus stays on its folder, or goes to the nearest one above it that is on the screen.
    const buttons = [...$('tree').querySelectorAll('button')];
    const at = (path, toggle) => buttons.find((b) => b.dataset.path === JSON.stringify(path) && b.classList.contains('tog') === toggle);
    let path = JSON.parse(focused.dataset.path), next = at(path, focused.classList.contains('tog')) ?? at(path, false);
    while (!next) next = at(path = path?.slice(0, -1) ?? [], false);
    next.focus({ preventScroll: true });
  }

  function askNewFolder() {
    setMenu(false);
    Dialogs.askFolder({ parent: place() });
  }

  // The folder that a new bookmark or folder goes into.
  const place = () => (view.bin ? [] : view.path ?? []);

  const unfold = (path) => path?.forEach((_, i) => view.unfolded.set(JSON.stringify(path.slice(0, i + 1)), true));

  // Sets the view for the next drawing, so that it shows the content of the folder. With `exactly`, it opens this folder.
  function aim(folder, exactly = false) {
    if (exactly || !view.path || !Edit.startsWith(folder, view.path)) view.path = folder.length ? folder : null;
    unfold(exactly ? folder : folder.slice(0, -1));
    view.bin = false;
    view.moved = true;
    $('q').value = '';
  }

  // The view follows a folder that this page gave another name or place.
  function rebase({ from, to }) {
    const moved = (path) => (path && Edit.startsWith(path, from) ? [...to, ...path.slice(from.length)] : path);
    view.path = moved(view.path);
    view.unfolded = new Map(Array.from(view.unfolded, ([key, open]) => [JSON.stringify(moved(JSON.parse(key))), open]));
    unfold(to.slice(0, -1));
  }

  // Opens a folder, and ends a search.
  function show(path) {
    view.path = path;
    view.bin = false;
    if (path?.length) view.unfolded.set(JSON.stringify(path), true);
    $('q').value = '';
    draw();
    if (isMenuOpen()) {
      setMenu(false);
      $('cur').focus();
    }
  }

  // The list

  // Draws after the user chose another view. The form closes when its bookmark is not in the list.
  function draw() {
    drawFolders();
    drawList();
    if (Form.item() && !view.items.includes(Form.item())) Form.close();
  }

  function showBin() {
    view.bin = !view.bin;
    $('q').value = '';
    draw();
  }

  // A bookmark

  function edit(item) {
    if (!current.canWrite || view.bin) return;
    setMarked(item);
    Form.open(item);
    drawChosen();
  }

  // Marks the row of the bookmark in the form.
  function drawChosen() {
    $('out').querySelector('.on')?.classList.remove('on');
    if (!view.bin && rows.has(Form.item())) rowOf(Form.item()).classList.add('on');
  }

  const focusMarked = () => (view.marked ? stopOf(view.marked) : $('q')).focus();
  const focusFolder = () => ($('cur').checkVisibility() ? $('cur') : $('tree').querySelector('[aria-pressed=true]') ?? $('q')).focus();

  // Marks the bookmark with this id, and opens its folder when the list does not show it.
  function bring(id) {
    const item = browse.list().find(({ record }) => record.id === id);
    if (!item) return false;
    if (!view.items.includes(item)) {
      aim(item.record.folder);
      view.path = browse.nearest(view.path);
      view.moved = false;
      drawFolders();
      drawList();
    }
    setMarked(item);
    return true;
  }

  async function removeBookmark(subject) {
    const { item } = subject;
    let before = [], old = null;
    const { status } = await act((text) => Edit.remove(text, Form.shown(subject)), {
      subject, message: Texts.edit.removed(item.name),
      settle: () => { before = view.items; old = Browse.find(before, subject.item); return false; },
    });
    if (status !== 'saved' || !current) return;
    if (old) setMarked(Browse.follow(view.items, before, old));
    focusMarked();
  }

  async function moveBookmark(subject, path, settle) {
    let before = [], old = null;
    const { status } = await act((text) => Edit.change(text, Form.shown(subject), { folder: path }), {
      subject, message: Texts.edit.moved(subject.item.name, path.at(-1)),
      settle: (result) => { before = view.items; old = Browse.find(before, subject.item); return settle(result); },
    });
    if (status !== 'saved' || !current || !old || !Form.is(subject) || view.items.includes(Form.item())) return;
    const next = Browse.follow(view.items, before, old);
    if (!next) { Form.close(true); return; }
    setMarked(next);
    Form.open(next, 'folder');
    drawChosen();
  }

  const restoreBookmark = ({ record, name }) => act((text) => Edit.restore(text, record), { message: Texts.bin.restored(name) });

  function removeFolder() {
    const { path } = view;
    act((text) => Edit.removeFolder(text, path), {
      message: Texts.folderEdit.removed(path.at(-1)), folder: path,
      settle: ({ status }) => {
        if (status === 'saved' && Format.same(view.path, path)) { view.path = path.slice(0, -1); view.moved = true; }
        return false;
      },
    }).then(({ status }) => { if (status === 'saved' && current) focusFolder(); });
  }

  const isSearch = () => Browse.words($('q').value).length > 0;

  const pencil = icon('edit');
  function row(item) {
    const { record: { url, folder }, name } = item;
    const mark = el('span', { className: 'mark' }, Page.letterOf(name));
    mark.setAttribute('aria-hidden', 'true');
    if (view.bin) {
      const text = el('div', { className: 'link' }, mark, el('b', { title: `${name}\n${url}` }, name), el('small', {}, Page.pathText(folder)));
      if (!current.canWrite) return colour(el('li', {}, text), item.folder);
      return colour(el('li', {}, text, el('button', { type: 'button', className: 'btn', tabIndex: -1, ariaLabel: Texts.bin.restoreOf(name),
        onfocus: () => setMarked(item), onclick: () => restoreBookmark(item) }, icon('undo'), Texts.bin.restore)), item.folder);
    }
    const link = el('a', { className: 'link', href: url, target: '_blank', rel: 'noopener noreferrer', tabIndex: -1, title: `${name}\n${url}`,
      onfocus: () => setMarked(item) }, mark, el('b', {}, name), el('small', {}, address(url)));
    if (!current.canWrite) return el('li', {}, link);
    // The list is one stop of the Tab key, so the keyboard opens the form from the link.
    return el('li', {}, link, el('button', { type: 'button', className: 'ic', tabIndex: -1, title: Texts.form.title, ariaLabel: Texts.form.of(name),
      onclick: () => edit(item) }, pencil.cloneNode(true)));
  }
  // The rows of one version of the file are made once, so a letter in the search only moves them.
  function rowOf(item) {
    let node = rows.get(item);
    if (!node) rows.set(item, node = row(item));
    return node;
  }
  const linkOf = (item) => rowOf(item).firstChild;
  // The element of the row that takes the focus.
  const stopOf = (item) => (view.bin ? rowOf(item).querySelector('button') : null) ?? linkOf(item);
  function setMarked(item) {
    if (view.marked && rows.has(view.marked)) stopOf(view.marked).tabIndex = -1;
    view.marked = item;
    if (item) stopOf(item).tabIndex = 0;
  }

  function section(folder, items, withName) {
    const list = el('ul', {}, ...items.map(rowOf));
    if (!withName) return colour(el('section', {}, list), folder);
    const parents = (folder.path ?? []).slice(0, -1).map((name) => `${name} / `).join('');
    return colour(el('section', {}, el('h3', {}, el('div', {}, ...(parents ? [el('em', {}, parents)] : []), folder.name ?? Texts.noFolder),
      el('span', {}, String(items.length))), list), folder);
  }

  function nothing() {
    const { search, emptyFolder, empty, importer } = Texts, { canWrite } = current;
    const note = (name, { title, text }, ...more) => el('div', { className: 'none' }, icon(name), el('b', {}, title), el('span', {}, text), ...more);
    if (view.bin) return note('bin', Texts.bin.nothing);
    if (isSearch()) return note('find', search.nothing);
    if (view.path?.length !== 0) return note('all', canWrite ? { title: emptyFolder.title, text: emptyFolder.withAdd } : emptyFolder);
    if (!canWrite) return note('all', empty);
    return note('all', { title: empty.title, text: empty.withImport },
      el('button', { type: 'button', id: 'import-empty', className: 'btn go', onclick: openImport }, importer.title),
      el('button', { type: 'button', id: 'add-empty', className: 'btn', onclick: Dialogs.showAdd }, Texts.edit.addTitle));
  }

  function drawTitle(count) {
    const { path } = view, { results, everywhere } = Texts.search;
    let parts;
    if (view.bin) parts = [Texts.bin.title];
    else if (isSearch()) parts = [`${results(count)} `, el('em', {}, everywhere)];
    else {
      const parents = (path ?? []).slice(0, -1).map((name) => `${name} / `).join('');
      parts = [...(parents ? [el('em', {}, parents)] : []), `${path ? path.at(-1) ?? Texts.all : Texts.noFolder} `, el('em', {}, String(count))];
    }
    // A screen reader reads each new title, so an equal one stays.
    const next = el('h2', { id: 'title', ariaLive: 'polite' }, ...parts);
    if (!next.isEqualNode($('title'))) $('title').replaceChildren(...next.childNodes);
    const isOwn = current.canWrite && !view.bin && !isSearch() && !!path?.length;
    $('rename').hidden = !isOwn;
    $('remove-folder').hidden = !isOwn || count > 0;
    $('sort-label').parentNode.hidden = view.bin;
  }

  // With `old`, the file changed, and the list keeps its place and its focus. Otherwise it starts at the top.
  // `old` holds the items and the rows of the version before.
  function drawList(old = null) {
    const out = $('out'), items = view.bin ? browse.deleted : browse.list({ path: view.path, search: $('q').value, sort: view.sort });
    const focused = old && out.contains(document.activeElement) ? document.activeElement : null;
    const place = old && placeOf(old, items);

    const groups = view.bin ? new Map([[null, items]]) : Map.groupBy(items, (item) => item.folder);
    // The title of the page names the folder already when the list holds nothing else.
    const isPlain = view.bin || groups.size === 1 && !isSearch() && JSON.stringify(items[0].record.folder) === JSON.stringify(view.path ?? []);
    out.querySelector('.first')?.classList.remove('first');
    out.replaceChildren(...(items.length ? Array.from(groups, ([folder, list]) => section(folder, list, !isPlain)) : [nothing()]));
    if (items.length && isSearch()) {
      rowOf(items[0]).classList.add('first');
      linkOf(items[0]).after(enterKey);
    } else enterKey.remove();
    setMarked(old ? Browse.follow(items, old.items, old.marked) : items[0] ?? null);
    view.items = items;
    drawChosen();
    drawTitle(items.length);
    $('clear').hidden = !$('q').value;
    $('slash').hidden = !!$('q').value;

    if (!old) out.scrollTop = 0;
    else if (place) out.scrollTop += rowOf(place.item).getBoundingClientRect().top - place.top;
    if (!focused) return;
    let next = view.marked ? stopOf(view.marked) : $('q');
    if (focused.id) next = $(focused.id) ?? $('import');
    next.focus({ preventScroll: true });
  }
  const enterKey = el('kbd', { ariaHidden: 'true' }, Texts.search.enter);

  // The first row on the screen that the new list also has, and where it stands.
  // A changed bookmark can move far away in the list, so only one with the same line counts.
  function placeOf(old, items) {
    if ($('out').scrollTop <= 0) return null;
    const edge = $('out').getBoundingClientRect().top;
    const box = (i) => old.rows.get(old.items[i]).getBoundingClientRect();
    let from = 0, to = old.items.length;
    while (from < to) {
      const middle = (from + to) >> 1;
      if (box(middle).bottom > edge) to = middle; else from = middle + 1;
    }
    const lines = new Map(items.map((item) => [`${item.nth} ${item.record.line}`, item]));
    for (let i = from; i < old.items.length; i++) {
      const item = lines.get(`${old.items[i].nth} ${old.items[i].record.line}`);
      if (item) return { item, top: box(i).top };
    }
    return null;
  }

  // Shows a new version of the file.
  function render() {
    const { canWrite, data } = current;
    const old = view.moved ? null : { items: view.items, marked: view.marked, rows };
    view.moved = false;
    browse = Browse.open(data, browse);
    rows = new Map();
    view.marked = null;
    view.path = browse.nearest(view.path);
    renderBars();
    $('import').hidden = $('add').hidden = !canWrite;
    if (canWrite) Form.update();
    else {
      closeDialog();
      Dialogs.close('place-dialog');
      Form.close();
      drawToast();
    }
    drawFolders();
    drawList(old);
    // A button that is not on the screen any more cannot keep the focus.
    if (!document.activeElement.checkVisibility()) focusMarked();
  }

  // The keyboard

  function onKey(event) {
    // A key that belongs to an input method, such as Enter for a proposed word, is not for the app.
    if ($('list').hidden || Dialogs.isOpen() || event.isComposing || event.keyCode === 229) return;
    if (event.ctrlKey || event.metaKey || event.altKey) {
      if (event.key.toLowerCase() === 'z' && !event.altKey && !event.shiftKey) onUndoKey(event);
      return;
    }
    const { key, target } = event, inSearch = target === $('q'), inRow = !!target.closest('#out li');
    if (key === '/' && !Form.isOver() && !target.closest('input, textarea, select, [contenteditable]')) {
      event.preventDefault();
      $('q').focus();
    } else if (key === 'Escape' && isMenuOpen()) {
      event.preventDefault();
      setMenu(false);
      $('cur').focus();
    } else if (key === 'Escape' && Form.isOver()) {
      event.preventDefault();
      Form.close(true);
    } else if ((key === 'F2' || key === 'ArrowRight') && inRow && current.canWrite && !view.bin) {
      event.preventDefault();
      edit(view.marked);
    } else if (key === 'Escape' && $('q').value) {
      event.preventDefault();
      endSearch();
    } else if (key === 'Enter' && inSearch) {
      event.preventDefault();
      // A key that stays down opens one tab, not many.
      if (isSearch() && view.items.length && !event.repeat) linkOf(view.items[0]).click();
    } else if ((key === 'ArrowDown' || key === 'ArrowUp') && (inSearch || inRow)) {
      const next = inSearch ? 0 : view.items.indexOf(view.marked) + (key === 'ArrowDown' ? 1 : -1);
      if (inSearch && key === 'ArrowUp') return;
      event.preventDefault();
      if (next < 0) $('q').focus();
      else if (view.items[next]) {
        setMarked(view.items[next]);
        stopOf(view.marked).focus();
      }
    }
  }

  // In a field with typed text, the key belongs to the typing.
  function onUndoKey(event) {
    const { target } = event;
    const what = target === $('q') ? ($('q').value ? 'typing' : 'change') : Form.undoIn(target);
    if (what === 'typing') return;
    event.preventDefault();
    if (what && current.canWrite && !event.repeat) undo();
  }

  function search() {
    if (isSearch()) view.bin = false;
    draw();
  }
  function endSearch() {
    $('q').value = '';
    search();
    $('q').focus();
  }

  // Nothing on the page moves while a pointer is down on a button, or the click would miss it.
  function watchPointer() {
    let release = () => {};
    const end = () => setTimeout(release, 50); // the click comes first
    document.addEventListener('pointerdown', ({ target, button: which, ctrlKey }) => {
      if (which || ctrlKey || !target.closest?.('button, a, summary')) return;
      release();
      pressed = new Promise((resolve) => {
        const mine = release = () => { resolve(); if (release === mine) pressed = null; };
        setTimeout(mine, 5000); // the browser does not report each release outside of the window
      });
    }, true);
    for (const type of ['pointerup', 'pointercancel', 'dragend']) document.addEventListener(type, end, true);
  }

  async function start() {
    readHash();
    document.documentElement.lang = Language.code;
    document.title = Texts.title;
    $('name').textContent = Texts.title;
    $('nav').setAttribute('aria-label', Texts.folders);
    const { edit: texts, folderEdit } = Texts;
    for (const [id, name, text, action, tip = text] of [['import', 'in', Texts.importer.open, openImport],
      ['other', 'fold', Texts.chooseOther, openPlace], ['add', 'plus', texts.add, Dialogs.showAdd, texts.addTitle]]) {
      // On a narrow screen only the picture has room, so the text is also the tooltip.
      Object.assign($(id), { title: tip, onclick: action }).append(icon(name), el('b', {}, text));
    }
    // On a narrow screen, the choice stands below the folders, because the bar has no room for it.
    $('foot').append(languageChoice());
    $('tree').append(languageChoice());
    $('toast').append(el('div', { id: 'toast-text' }), Object.assign(button(texts.undo, () => undo(), ''), { id: 'toast-undo' }));
    Object.assign($('bin'), { title: Texts.bin.title, onclick: showBin });
    for (const [id, name, text, action] of [['rename', 'edit', folderEdit.change, () => Dialogs.askFolder({ path: view.path })],
      ['remove-folder', 'bin', folderEdit.remove, removeFolder]]) {
      Object.assign($(id), { title: text, ariaLabel: text, onclick: action }).append(icon(name));
    }
    Form.start({
      act, move: moveBookmark, remove: removeBookmark, askFolder: (done) => Dialogs.askFolder({ parent: place(), done }),
      canWrite: () => !!current?.canWrite, browse: () => browse, say, warn, pressed: () => pressed,
      closed: (item, focus) => {
        drawChosen();
        if (!focus) return;
        const found = Browse.find(view.items, item);
        if (found) setMarked(found);
        focusMarked();
      },
    });
    Dialogs.start({ act, browse: () => browse, place, focusFolder, handle: () => current?.handle ?? opened, choose, change,
      aim: (folder, exactly) => { Form.close(); aim(folder, exactly); }, reveal: (id) => { if (bring(id)) focusMarked(); }, closed: offer });
    watchPointer();
    addEventListener('beforeunload', askToLeave);
    addEventListener('pagehide', leavePage);
    $('q').placeholder = Texts.search.label;
    $('q').setAttribute('aria-label', Texts.search.label);
    $('q').oninput = search;
    $('slash').title = Texts.search.key;
    $('clear').append(icon('x'));
    $('clear').title = Texts.search.clear;
    $('clear').setAttribute('aria-label', Texts.search.clear);
    $('clear').onclick = endSearch;
    $('sort-label').textContent = Texts.sort.label;
    $('sort').append(...['name', 'newest'].map((value) => el('option', { value }, Texts.sort[value])));
    $('sort').onchange = () => { view.sort = $('sort').value; drawList(); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('paste', onPaste);
    addEventListener('hashchange', readHash);

    // On a narrow screen, the folders lie over the list. They close when the user goes on outside of them.
    $('cur').onclick = () => setMenu(!isMenuOpen());
    const isOutside = (node) => node && !$('tree').contains(node) && !$('cur').contains(node);
    document.addEventListener('pointerdown', ({ target }) => { if (isOutside(target)) setMenu(false); });
    $('nav').addEventListener('focusout', ({ relatedTarget }) => { if (isOutside(relatedTarget)) setMenu(false); });
    matchMedia('(max-width: 640px)').onchange = () => setMenu(false);

    $('file').onchange = () => {
      const [file] = $('file').files;
      $('file').value = ''; // so the same file can be chosen again
      if (file) importFile(file);
    };
    // The list can be a new one since the dialog opened, and then the button in it is also new.
    $('dialog').onclose = () => { ($(opener) ?? $('import')).focus(); offer(); };
    if (!Access.isSupported()) { showScreen('unsupported'); return; }
    setInterval(() => { if (document.visibilityState === 'visible') check(); }, CHECK_EVERY);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
    if (Remote.isOn) { await openProgram(); return; }
    const handle = await Folder.remembered().catch(() => null);
    if (handle) await enter(handle, false);
    else showScreen('start', '', [Texts.choose, choose]);
  }
  start();

  return { save };
})();
