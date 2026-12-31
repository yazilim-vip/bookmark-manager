// The Model Context Protocol over standard input and output: one JSON message on each line, with the handshake
// `initialize`. An agent that asks with a newer form first gets an error, and then uses the handshake.
const VERSIONS = ['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25'];
const failure = (id, code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });

// `tools` gives list and call(name, input). `info` gives name, version, and instructions.
export function createProtocol(tools, { instructions, ...serverInfo }) {
  let isReady = false;

  const methods = {
    ping: () => ({}),
    initialize({ protocolVersion } = {}) {
      isReady = true;
      return {
        protocolVersion: VERSIONS.includes(protocolVersion) ? protocolVersion : VERSIONS.at(-1),
        capabilities: { tools: {} }, serverInfo, instructions,
      };
    },
    'tools/list': () => ({ tools: tools.list }),
    async 'tools/call'({ name, arguments: input = {} } = {}) {
      const { isError, ...result } = await tools.call(name, input);
      return { content: [{ type: 'text', text: result.text }], ...(isError && { isError }) };
    },
  };

  async function answerOne(message) {
    if (!message || typeof message !== 'object' || Array.isArray(message)) return failure(null, -32600, 'Invalid request');
    const { id, method, params } = message;
    // An answer, or a message that wants no answer.
    if (id === undefined || (method === undefined && ('result' in message || 'error' in message))) return null;
    if (typeof method !== 'string') return failure(id, -32600, 'Invalid request');
    if (!Object.hasOwn(methods, method)) return failure(id, -32601, `Method not found: ${method}`);
    if (!isReady && method.startsWith('tools/')) return failure(id, -32601, 'Method not found before the handshake "initialize"');
    if (method === 'tools/call' && !tools.list.some(({ name }) => name === params?.name)) {
      return failure(id, -32602, `Unknown tool: ${params?.name}`);
    }
    try { return { jsonrpc: '2.0', id, result: await methods[method](params ?? undefined) }; }
    catch (error) { return failure(id, -32603, error.message); }
  }

  // Returns the answer to one line, or null. The version 2025-03-26 also has lists of messages.
  return async (line) => {
    let message;
    try { message = JSON.parse(line); } catch { return failure(null, -32700, 'Parse error'); }
    if (!Array.isArray(message) || !message.length) return answerOne(message);
    const answers = [];
    for (const one of message) answers.push(await answerOne(one));
    return answers.some(Boolean) ? answers.filter(Boolean) : null;
  };
}

// The lines of a stream. node:readline also ends a line at U+2028, which can stand inside of a JSON text.
async function* linesOf(stream) {
  let parts = [];
  for await (const chunk of stream) {
    let start = 0;
    for (let end = chunk.indexOf(10); end >= 0; end = chunk.indexOf(10, start)) {
      yield Buffer.concat([...parts, chunk.subarray(start, end)]).toString();
      parts = [];
      start = end + 1;
    }
    parts.push(chunk.subarray(start));
  }
  yield Buffer.concat(parts).toString();
}

// Answers the lines one after the other until the input ends.
export async function speak(protocol, input, output) {
  for await (const line of linesOf(input)) {
    const answer = line.trim() ? await protocol(line) : null;
    if (answer) output.write(`${JSON.stringify(answer)}\n`);
  }
}
