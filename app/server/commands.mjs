// The commands of the program. run() returns the exit code.
import { createServer } from 'node:http';
import { parseArgs } from 'node:util';
import { check } from './check.mjs';
import { PORT } from './config.mjs';
import { pathFrom, prepare } from './folder.mjs';
import { createProtocol, speak } from './mcp.mjs';
import { isFull } from './places.mjs';
import { listenEverywhere, listenHere, whoHas } from './port.mjs';
import { explain, Problem } from './problem.mjs';
import { version } from './rules.mjs';
import { announce, stop } from './running.mjs';
import { commandOf, setup } from './setup.mjs';
import { fromConfig, fromContainer } from './source.mjs';
import { createTools, INSTRUCTIONS } from './tools.mjs';
import { createWeb } from './web.mjs';

const USAGE = `Usage: node main.mjs <command>
  setup [--config <path>] [--folder <path>] [--port <number>]   prepares the files and prints the commands
  serve --config <path>   the app in the browser
  stop --config <path>    ends the running app of this config
  mcp --config <path>     the tools for an agent, over standard input and output
  check --config <path>   tests both`;

const usage = (reason) => new Problem('wrong', { reason: `${reason}\n${USAGE}` });
const print = (content) => process.stdout.write(`${JSON.stringify(content, null, 2)}\n`);

// Serves until the system or the user ends the program.
async function serve(source) {
  const hasFolder = !source.container || await source.hasFolder();
  const now = hasFolder ? await source.read() : { port: source.port };
  if (source.container && hasFolder) {
    await prepare(now.folder).catch((error) => console.error(explain(new Problem('not-writable', { ...now, cause: error }))));
  }
  const address = `http://localhost:${now.port}`;

  // Says who has the port, and returns the exit code.
  function giveUp(found) {
    if (!found?.isApp) { console.error(`Another program has the port ${now.port}. Nothing was changed.`); return 1; }
    console.log(`Bookmark Manager ${found.version} runs at ${address} already, with the folder ${found.place ?? 'that its config names'}.`);
    return 0;
  }
  if (!source.container) {
    const found = await whoHas(now.port);
    if (found) return giveUp(found);
  }

  const answer = createWeb(source, { port: now.port, hasFolder });
  // Without this option, Node.js answers a request without a host itself, and with no rule of protection.
  const make = () => createServer({ requireHostHeader: false }, answer);
  let servers;
  try { servers = await (source.container ? listenEverywhere(make, PORT) : listenHere(make, now.port)); }
  catch (error) {
    if (error.code === 'EADDRINUSE') return giveUp(await whoHas(now.port));
    throw error;
  }
  console.log(`Bookmark Manager ${version()} runs at ${address}`);
  let leave = async () => {};
  await new Promise((resolve) => {
    // The first process of a container gets no signal without a handler.
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, resolve);
    // The start command of a container also ends it.
    if (source.container) return;
    announce(source.config, resolve).then((end) => { leave = end; }, (error) => {
      console.error(`The command "stop" cannot end this program: ${error.message}`);
    });
  });
  for (const server of servers) { server.close(); server.closeAllConnections(); }
  await leave();
  return 0;
}

async function mcp(source) {
  // The agent went away.
  process.stdout.on('error', () => process.exit(0));
  await speak(createProtocol(createTools(source), { name: 'bookmarks', version: version(), instructions: INSTRUCTIONS }), process.stdin, process.stdout);
  return 0;
}

async function checkAll(source) {
  const options = source.container ? {
    command: commandOf('mcp').slice(0, 3), port: PORT,
    env: Object.fromEntries(Object.entries(process.env).filter(([name]) => name.startsWith('BOOKMARKS_'))),
  } : { command: commandOf('mcp', source.config) };
  const result = await check(source, options);
  print(result);
  return result.ok ? 0 : 1;
}

async function stopWeb(source) {
  if (source.container) throw usage('A container ends with "docker stop".');
  const now = await source.read(), isEnded = await stop(source.config, now);
  console.log(isEnded ? `Bookmark Manager at http://localhost:${now.port} ended.` : `Bookmark Manager does not run with the config ${source.config}.`);
  return 0;
}

const COMMANDS = { serve, stop: stopWeb, mcp, check: checkAll };

function optionsOf(name, args) {
  const text = { type: 'string' }, options = name === 'setup' ? { config: text, folder: text, port: text } : { config: text };
  try { return parseArgs({ args, options }).values; } catch (error) { throw usage(error.message); }
}

async function start([name, ...args]) {
  if (name !== 'setup' && !Object.hasOwn(COMMANDS, name ?? '')) throw usage(name ? `Unknown command: ${name}` : 'A command is missing.');
  const { config: given, port, ...options } = optionsOf(name, args), isContainer = process.env.BOOKMARKS_CONTAINER === '1';
  const config = given === undefined ? undefined : pathFrom(given);
  // A relative path would lead to another file in each folder.
  if (config !== undefined && !isFull(config)) throw usage('The path of the config is not a full path.');
  if (name === 'setup') {
    if (isContainer) throw new Problem('wrong', { reason: 'A container needs no setup. Its start command names the folder.' });
    print(await setup({ ...options, config, port: port && Number(port) }, (warning) => console.error(warning)));
    return 0;
  }
  if (config === undefined && !isContainer) throw usage('--config is missing.');
  return COMMANDS[name](config === undefined ? fromContainer(process.env) : fromConfig(config));
}

export async function run(args) {
  try { return await start(args); }
  catch (error) { console.error(explain(error)); return 1; }
}
