// The command `check`: it runs the stored command of the tools as an agent does, and asks the web part.
import { spawn } from 'node:child_process';
import { explain } from './problem.mjs';
import { whoHas } from './port.mjs';
import { version } from './rules.mjs';

const TIME = 20000;

// Starts the tools with only the given variables, and returns { count, place }.
function askTools([program, ...args], env) {
  return new Promise((resolve, reject) => {
    const tools = spawn(program, args, { env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    const send = (message) => tools.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
    let output = '', errors = '', count = 0;
    const end = (action, value) => { clearTimeout(timer); tools.stdin.end(); tools.kill(); action(value); };
    const fail = (reason) => end(reject, new Error(reason));
    const timer = setTimeout(() => fail('The tools gave no answer in time.'), TIME);

    const steps = {
      1() {
        send({ method: 'notifications/initialized' });
        send({ id: 2, method: 'tools/list' });
      },
      2({ tools: found }) {
        count = found.length;
        send({ id: 3, method: 'tools/call', params: { name: 'bookmark_place', arguments: {} } });
      },
      3({ content: [{ text }], isError }) {
        if (isError) fail(text);
        else end(resolve, { count, place: JSON.parse(text).folder });
      },
    };
    tools.stdout.setEncoding('utf8').on('data', (part) => {
      const lines = (output += part).split('\n');
      output = lines.pop();
      for (const line of lines) {
        try {
          const { id, result, error } = JSON.parse(line);
          if (error) throw new Error(error.message);
          steps[id](result);
        } catch (error) { fail(`The tools gave a wrong answer: ${error.message}`); }
      }
    });
    tools.stderr.setEncoding('utf8').on('data', (part) => { errors += part; });
    tools.stdin.on('error', () => { /* the end of the process says more */ });
    tools.on('error', (error) => fail(`The tools did not start: ${error.message}`));
    tools.on('close', (code) => fail(`The tools ended with the code ${code}. ${errors.trim()}`.trim()));
    send({ id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'check', version: version() } } });
  });
}

async function askWeb(source, port, place) {
  const web = { ok: false, address: null, version: null, error: null };
  try {
    const shown = source.port ?? (await source.read()).port;
    web.address = `http://localhost:${shown}`;
    const found = await whoHas(port ?? shown, shown);
    if (!found) web.error = `Nothing answers at ${web.address}. Start the program with the command "serve".`;
    else if (!found.isApp) web.error = source.container ? 'The app runs without the bookmarks, because no folder is mounted.' : `Another program has the port ${shown}.`;
    else {
      web.version = found.version;
      if (found.version !== version()) web.error = `The version ${found.version} still runs, and the app folder holds ${version()}. Start the program again.`;
      else if (!found.place || (place && found.place !== place)) web.error = `The app at ${web.address} uses another folder: ${found.place ?? 'none'}.`;
    }
    web.ok = !web.error;
  } catch (error) { web.error = explain(error); }
  return web;
}

// `command` starts the tools. `port` is the one inside of a container.
export async function check(source, { command, env = {}, port }) {
  const tools = { ok: false, count: 0, place: null, error: null };
  try { Object.assign(tools, await askTools(command, env), { ok: true }); }
  catch (error) { tools.error = error.message; }
  const web = await askWeb(source, port, tools.place);
  return { ok: tools.ok && web.ok, tools, web };
}
