// The real page over the real local program, in headless Chrome: both parts together, as a user has them.
// remote-page.test.mjs covers the page alone, with a stand-in for the program. The last test compares the two.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { test } from 'node:test';
import { load } from './load.mjs';
import { bookmark, fileOf, openApp, press, send as chrome, TWO, until } from './page.mjs';
import { startProgram } from './program-stand-in.mjs';
import { agent, everything, install, openPage, run as command, send, serve } from './program/program.mjs';

const { Turkish: T } = load(['texts'], ['Turkish']);
const get = (id) => `document.getElementById('${id}')`;

// An installation with its running program, its tools, and the open page.
async function start(t, text) {
  const pc = await install(t, text), { page: requests, port } = await serve(t, pc), tools = await agent(t, pc);
  return { pc, port, requests, tools, page: await openApp(t, { url: pc.setup.address }) };
}
const edit = (page, id) => page.run(`[...out.querySelectorAll('li')].find((li) => li.querySelector('a').href === 'https://${id}.example/').querySelector('.ic').click()`);
async function enter(page, id, text) {
  await page.run(`${get(id)}.focus(); ${get(id)}.select()`);
  await page.type(text);
}
const lists = (page, ...titles) => until(async () => (await page.titles()).sort().join() === titles.sort().join(), `the bookmarks ${titles}`);

test('The first start', async (t) => {
  const { pc, page } = await start(t, '');
  assert.deepEqual([await page.screen(), await page.bars()], ['list', []], 'no question for a folder');
  assert.ok((await page.text()).includes(T.empty.title));
  await page.click(T.edit.add);
  await enter(page, 'a-url', 'https://first.example/');
  await page.run(`${get('add-dialog')}.querySelector('.go').click()`);
  await lists(page, 'first.example');
  assert.equal(JSON.parse(pc.text()).url, 'https://first.example/');
  assert.match(readFileSync(join(pc.setup.folder, 'AGENTS.md'), 'utf8'), /bookmarks\.jsonl/);
});

test('The user looks at the app', async (t) => {
  const { tools, page } = await start(t, TWO);
  await lists(page, 'Title a', 'Title b');
  await tools.call('add_bookmarks', { bookmarks: [{ url: 'https://c.example/', title: 'By the agent' }] });
  await until(async () => (await page.titles()).includes('By the agent'), 'the change of the tool', 5000);
  await tools.call('delete_bookmarks', { refs: ['a'] });
  await until(async () => !(await page.titles()).includes('Title a'), 'the deleted bookmark', 5000);
});

test('A change during a session', async (t) => {
  const { pc, tools, page } = await start(t, TWO), folder = join(pc.root, 'Mine & yours'), old = everything(pc.setup.folder);
  mkdirSync(folder);
  await page.click(T.chooseOther);
  await enter(page, 'p-path', `"${folder}"`);
  await page.click(T.place.change);
  await until(() => page.run(`${get('place-dialog')}.innerText.includes(${JSON.stringify(T.place.empty.title)})`), 'the question');
  assert.deepEqual(everything(folder), {}, 'nothing before the answer');
  await page.click(T.place.empty.start);
  await until(async () => !(await page.titles()).length, 'the empty list');

  await tools.call('add_bookmarks', { bookmarks: [{ url: 'https://new.example/', title: 'New' }] });
  await lists(page, 'New');
  assert.equal(JSON.parse(readFileSync(join(folder, 'bookmarks.jsonl'), 'utf8')).title, 'New');
  assert.deepEqual(everything(pc.setup.folder), old, 'the old folder keeps its bytes');
  assert.equal((await tools.call('bookmark_place')).folder, folder);
});

test('A line that is not UTF-8', async (t) => {
  const latin = Buffer.concat([Buffer.from('{"url":"https://l.example/","title":"'), Buffer.from([0xfe, 0xf0, 0xe7]), Buffer.from('"}\n')]);
  const { pc, tools, page } = await start(t, Buffer.concat([latin, Buffer.from(TWO)]));
  await until(async () => (await page.bars()).includes('broken'), 'the notice');
  await edit(page, 'a');
  await enter(page, 'f-title', 'Çöp');
  await press(page, 'Tab', 9);
  await until(() => pc.text().includes('Çöp'), 'the change of the page');
  await tools.call('change_bookmarks', { changes: [{ ref: 'b', title: 'Şu' }] });
  assert.deepEqual(readFileSync(pc.file), Buffer.concat([latin, Buffer.from(TWO.replace('Title a', 'Çöp').replace('Title b', 'Şu'))]));
});

test('The program starts again after an update', async (t) => {
  const { pc, page } = await start(t, TWO);
  await page.run('window.isSame = true');
  assert.equal((await command(t, pc.setup.stop.slice(2), {})).code, 0);
  await until(async () => (await page.bars()).includes('down'), 'the notice');
  await serve(t, pc);
  await until(async () => !(await page.bars()).length, 'the page with the new program');
  await edit(page, 'a');
  await enter(page, 'f-title', 'After');
  await press(page, 'Tab', 9);
  await until(() => pc.text() === TWO.replace('Title a', 'After'), 'the save');
  assert.equal(await page.run('isSame'), true, 'without a reload');
});

// Another site

// A page of another site, with a tab of its own. `run` runs code in it. The site allows everything, so it is also the
// proof that the browser of the test lets one site use another one.
async function otherSite(t, html, host = '127.0.0.1') {
  const server = createServer(({ url }, response) => (url === '/script.js'
    ? response.writeHead(200, { 'Content-Type': 'text/javascript' }).end('window.ran = true;')
    : response.writeHead(200, { 'Content-Type': 'text/html', 'Access-Control-Allow-Origin': '*' }).end(html)));
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  t.after(() => { server.close(); server.closeAllConnections(); });
  const url = `http://${host}:${server.address().port}/`, { targetId } = await chrome('Target.createTarget', { url });
  t.after(() => chrome('Target.closeTarget', { targetId }));
  const attach = async (id) => {
    const { sessionId } = await chrome('Target.attachToTarget', { targetId: id, flatten: true });
    return async (expression) => {
      const { result, exceptionDetails } = await chrome('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, sessionId);
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result.value;
    };
  };
  const run = await attach(targetId);
  await until(() => run(`location.href === ${JSON.stringify(url)} && document.readyState === 'complete'`), 'the page of the other site');
  return { url, run, attach };
}

test('A page of another site', async (t) => {
  const { pc, port, requests } = await start(t, TWO), before = everything(pc.root), address = pc.setup.address, { value } = requests;
  const control = await otherSite(t, 'open');
  // Another site, and another port of the same name.
  for (const host of ['127.0.0.1', 'localhost']) {
    const { run, attach } = await otherSite(t, '<title>Another site</title>', host);
    const results = await run(`(async () => {
      const results = {}, body = '{"folder":"/","start":true}', headers = { 'X-Bookmark-Manager': ${JSON.stringify(value)} };
      const attempts = {
        read: ['api/bookmarks', {}], folder: ['api/folder', {}], page: ['', {}],
        'read with the value': ['api/bookmarks', { headers }],
        'write with the value': ['api/bookmarks', { method: 'PUT', headers: { ...headers, 'If-Match': '"x"' }, body }],
        'change the folder': ['api/folder', { method: 'PUT', headers: { ...headers, 'Content-Type': 'application/json' }, body }],
        'write without a question': ['api/folder', { method: 'POST', mode: 'no-cors', body }],
        'read without a question': ['', { mode: 'no-cors' }],
      };
      for (const [name, [path, options]] of Object.entries(attempts)) {
        results[name] = await fetch(${JSON.stringify(`${address}/`)} + path, options).then(async (a) => a.type + ' ' + a.status + ' ' + await a.text(), () => 'refused');
      }
      results.control = await fetch(${JSON.stringify(control.url)}).then((a) => a.text(), () => 'refused');
      return results;
    })()`);
    assert.equal(results.control, 'open');
    delete results.control;
    for (const [name, result] of Object.entries(results)) assert.equal(result, 'refused', `${host}: ${name}`);

    // As a script, which needs no permission of the other site. The page of the program holds the value.
    const paths = ['', 'index.html', 'app.js', 'remote.js', 'api/folder', 'api/bookmarks'].map((path) => `${address}/${path}`);
    const loaded = await run(`Promise.all(${JSON.stringify([`${control.url}script.js`, ...paths])}.map((path) => new Promise((done) => {
      const script = document.createElement('script');
      script.onload = () => done('ran'); script.onerror = () => done('refused');
      script.src = path; document.head.append(script);
    })))`);
    assert.deepEqual(loaded, ['ran', ...paths.map(() => 'refused')], host);
    assert.deepEqual(await run(`[typeof App, typeof Remote, document.documentElement.innerHTML.includes(${JSON.stringify(value)})]`), ['undefined', 'undefined', false]);

    // A form also sends a request without a question, and opens the answer.
    await run(`(() => { const form = document.createElement('form'); Object.assign(form, { method: 'post', enctype: 'text/plain', action: ${JSON.stringify(`${address}/api/folder`)}, target: '_blank' });
      const field = document.createElement('input'); field.name = '{"folder":"/","start":true,"x":"'; field.value = '"}'; form.append(field); document.body.append(form); form.submit(); })()`);
    const target = await until(async () => (await chrome('Target.getTargets')).targetInfos.find(({ url }) => url === `${address}/api/folder`), 'the answer to the form');
    assert.equal(await (await attach(target.targetId))('document.body.innerText'), '{"error":"refused"}');
    await chrome('Target.closeTarget', { targetId: target.targetId });
  }
  assert.deepEqual(everything(pc.root), before);
  assert.equal((await requests.read()).text, TWO);
  assert.equal((await send(port, '/')).status, 200);
});

test('The app in a frame', async (t) => {
  const { pc } = await start(t, TWO), control = await otherSite(t, '<p>A frame that may show</p>', 'localhost');
  const { run, attach } = await otherSite(t, `<iframe src="${pc.setup.address}/"></iframe><iframe src="${control.url}"></iframe>`);
  assert.equal(await run('document.readyState + frames.length'), 'complete2');
  const { targetInfos } = await chrome('Target.getTargets', { filter: [{ type: 'iframe' }] });
  const shown = Object.fromEntries(await Promise.all(targetInfos.map(async ({ targetId, url }) => (
    [url, await (await attach(targetId))('[location.protocol, document.body.innerText, typeof App]')]))));
  assert.deepEqual(shown[control.url], ['http:', 'A frame that may show', 'undefined'], 'the test sees a frame');
  const [protocol, , app] = shown[`${pc.setup.address}/`];
  assert.deepEqual([protocol, app], ['chrome-error:', 'undefined'], 'the browser shows no app in the other one');
});

// The stand-in of remote-page.test.mjs must answer as the program does. So both get the same requests.

test('The stand-in answers as the program', async (t) => {
  const pc = await install(t, TWO), { port } = await serve(t, pc), at = (name) => join(pc.root, name);
  const names = ['marks', 'empty', 'foreign', 'linked'];
  for (const name of names) mkdirSync(at(name));
  writeFileSync(join(at('marks'), 'bookmarks.jsonl'), fileOf(bookmark('x')));
  writeFileSync(join(at('foreign'), 'bookmarks.jsonl'), '');
  writeFileSync(join(at('foreign'), 'AGENTS.md'), 'Rules of another project');
  symlinkSync(pc.file, join(at('linked'), 'bookmarks.jsonl'));
  writeFileSync(at('file'), '');
  const standIn = await startProgram(t, { text: TWO, folders: {
    '/marks': { bytes: Buffer.from(fileOf(bookmark('x'))) }, '/empty': {}, '/foreign': { bytes: Buffer.alloc(0), rules: 'foreign' },
    '/linked': { link: 'bookmarks.jsonl' }, '/file': { isFile: true },
  } });

  // `path` gives the place of a folder on this side. The folder of the installation is HOME in the results.
  async function answers(side, home, path) {
    const page = await openPage(side), results = {}, stamps = new Map();
    const same = (text) => [[home, 'HOME'], ...['marks', 'empty', 'foreign', 'linked', 'file', 'none'].map((name) => [path(name), name.toUpperCase()])]
      .reduce((now, [from, to]) => now.replaceAll(JSON.stringify(from), JSON.stringify(to)).replaceAll(encodeURIComponent(from), to), text);
    // The stamps differ, so each one gets its number.
    const stamp = (tag) => tag && (stamps.get(tag) ?? stamps.set(tag, `stamp ${stamps.size + 1}`).get(tag));
    const note = (name, { status, text, headers }) => {
      if (headers.etag) assert.match(headers.etag, /^"[^"]+"$/);
      assert.equal(headers['cache-control'], 'no-store', name);
      const isJson = headers['content-type']?.startsWith('application/json');
      results[name] = [status, isJson ? JSON.parse(same(text)) : text, headers['content-type'] ?? null, stamp(headers.etag) ?? null, headers['x-folder'] ? same(headers['x-folder']) : null];
      return headers.etag;
    };
    const plain = (method, target, headers, body) => send(side, target, { method, headers, body });

    note('folder', await page.folder());
    const first = note('read', await page.read());
    note('read again', await page.read(first));
    note('read with an old stamp', await page.read('"old"'));
    const second = note('save', await page.save(first, fileOf(bookmark('n'))));
    note('save with an old stamp', await page.save(first, 'lost'));
    note('read after the save', await page.read(second));
    note('no value', await plain('GET', '/api/bookmarks'));
    note('a wrong value', await plain('GET', '/api/folder', { 'X-Bookmark-Manager': 'a'.repeat(64) }));
    note('no origin', await plain('PUT', '/api/bookmarks', { 'X-Bookmark-Manager': page.value, 'If-Match': second }, 'lost'));
    note('another site', await plain('GET', '/api/bookmarks', { 'X-Bookmark-Manager': page.value, 'Sec-Fetch-Site': 'cross-site' }));
    note('another host', await plain('GET', '/api/bookmarks', { Host: 'evil.example' }));
    note('no such file', await plain('GET', '/none.js'));
    note('no such request', await page.send('GET', '/api/none'));
    for (const name of ['none', 'file', 'linked', 'empty']) note(`choose ${name}`, await page.choose(path(name), false));
    note('choose a relative path', await page.choose('x/y'));
    note('the folder stays', await page.folder());
    note('start with an empty folder', await page.choose(path('empty'), true));
    note('read the empty folder', await page.read(second));
    note('save for the old folder', await page.save(second, 'lost'));
    note('choose with quotes', await page.choose(`"${path('marks')}"`));
    note('read the other folder', await page.read());
    note('choose a folder with other rules', await page.choose(path('foreign')));
    note('choose the first folder', await page.choose(home));
    note('read the first folder', await page.read(second));
    return results;
  }
  const real = await answers(port, pc.setup.folder, at), copy = await answers(standIn.port, standIn.folder, (name) => `/${name}`);
  assert.deepEqual(copy, real);
});
