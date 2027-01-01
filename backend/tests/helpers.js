import http from 'node:http';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';

const listen = (handler) => new Promise((resolve) => {
  const server = http.createServer(handler).listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}` }));
});

// Starts a fresh app on a free port. No test ever calls a real LLM.
export async function startApp(t, { env = {}, llm = {} } = {}) {
  const config = loadConfig({ KB_THRESHOLD: '0.35', ...env });
  Object.assign(config.llm, llm);
  const logs = [];
  const { server, url } = await listen(createApp(config, { logger: (entry) => logs.push(entry) }));
  t.after(() => { server.closeAllConnections(); server.close(); });

  const call = async (method, path, body, headers = {}) => {
    const response = await fetch(url + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
    return { status: response.status, headers: response.headers, body: await response.json() };
  };
  const chat = async (message, extra = {}) => (await call('POST', '/api/assistant/chat', { message, ...extra })).body;
  const taskCount = async () => (await call('GET', '/api/tasks')).body.total;
  return { call, chat, taskCount, logs, url };
}

// A stand-in LLM. `reply(system, user)` returns text, a status number, or null to hang.
export async function startFakeLlm(t, reply) {
  const calls = [];
  const { server, url } = await listen((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c)).on('end', () => {
      const [system, user] = JSON.parse(raw).messages.map((m) => m.content);
      calls.push({ system, user });
      const answer = reply(system, user);
      if (answer === null) return;
      if (typeof answer === 'number') return res.writeHead(answer).end('{}');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: typeof answer === 'string' ? answer : JSON.stringify(answer) } }] }));
    });
  });
  t.after(() => { server.closeAllConnections(); server.close(); });
  return { calls, options: { apiKey: 'test', baseUrl: url, timeoutMs: 200, maxRetries: 1 } };
}
