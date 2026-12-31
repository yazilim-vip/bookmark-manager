// The port of the web part: who has it, and how the program takes it.
import { get } from 'node:http';
import { createServer } from 'node:net';

const LOOPBACK = ['127.0.0.1', '::1'], TIME = 3000, LIMIT = 1024 * 1024;

function ask(address, port, path, headers) {
  return new Promise((resolve, reject) => {
    const request = get({ host: address, port, path, headers, agent: false }, (response) => {
      const parts = [];
      let size = 0;
      response.on('data', (part) => { parts.push(part); if ((size += part.length) > LIMIT) response.destroy(new Error('too large')); });
      response.on('end', () => resolve({ status: response.statusCode, text: Buffer.concat(parts).toString() }));
      response.on('error', reject);
    });
    const timer = setTimeout(() => request.destroy(new Error('no answer')), TIME);
    request.on('close', () => clearTimeout(timer));
    request.on('error', reject);
  });
}

// Returns null when nothing listens on the address. A program that is not this one gives { isApp: false }.
async function whoListens(address, port, host) {
  const load = (path, headers) => ask(address, port, path, { Host: host, ...headers });
  try {
    const value = (await load('/')).text.match(/<meta name="program" content="([\da-f]{64})">/)?.[1];
    if (!value) return { isApp: false };
    const folder = await load('/api/folder', { 'X-Bookmark-Manager': value });
    return { isApp: true, version: (await load('/version.txt')).text.trim(), place: folder.status === 200 ? JSON.parse(folder.text).place : null };
  } catch (error) {
    // Each other error is an answer that is no HTTP, or none in time.
    return ['ECONNREFUSED', 'EADDRNOTAVAIL', 'EAFNOSUPPORT', 'ENETUNREACH', 'EHOSTUNREACH'].includes(error.code) ? null : { isApp: false };
  }
}

// Returns null when the port is free. Otherwise `isApp` says if it is this program, with its `version`, and with its
// `place` when it can name its folder. `shown` is the port in the address of the user, which differs in a container.
export async function whoHas(port, shown = port) {
  const host = shown === 80 ? 'localhost' : `localhost:${shown}`;
  const found = (await Promise.all(LOOPBACK.map((address) => whoListens(address, port, host)))).filter(Boolean);
  // With another program on one of the two addresses, a browser can reach that one.
  return found.find(({ isApp }) => !isApp) ?? found[0] ?? null;
}

const listen = (server, options) => new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(options, () => { server.off('error', reject); resolve(server); });
});
const close = (server) => new Promise((resolve) => { server.close(resolve); });

// Listens on both loopback addresses by number, with one server for each. A computer without IPv6 gets one.
// `make` makes a server. When one address is taken, nothing listens, and the error has the code EADDRINUSE.
export async function listenHere(make, port) {
  const servers = [];
  try {
    for (const host of LOOPBACK) {
      try { servers.push(await listen(make(), { host, port, exclusive: true })); }
      catch (error) { if (host !== '::1' || !['EADDRNOTAVAIL', 'EAFNOSUPPORT'].includes(error.code)) throw error; }
    }
  } catch (error) {
    await Promise.all(servers.map(close));
    throw error;
  }
  return servers;
}

// In a container, the start command decides who reaches the port.
export const listenEverywhere = async (make, port) => [await listen(make(), { host: '0.0.0.0', port, exclusive: true })];

export async function firstFree(port) {
  for (let next = port; next < 65536; next++) {
    // On some systems, a program that listens on all addresses does not stop another one on the loopback address.
    // So a connection is tried first.
    if (await whoHas(next)) continue;
    try { await Promise.all((await listenHere(createServer, next)).map(close)); return next; }
    catch { /* taken, or not allowed on this system */ }
  }
  throw new Error('No port is free.');
}
