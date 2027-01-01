// Runs the 8 required cases against a real server, prints pass or fail, and writes the
// actual requests and responses to docs/sample-requests.md.
import fs from 'node:fs';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';

const usesLlm = Boolean(loadConfig().llm.apiKey);
const log = [];

async function withServer(env, run) {
  const config = loadConfig({ ...process.env, SEED_TASKS: 'true', FORCE_TOOL_FAILURE: 'false', ...env });
  const server = createApp(config, { logger() {} }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await run({
      count: async () => (await (await fetch(`${base}/api/tasks`)).json()).total,
      chat: async (body) => {
        const response = await fetch(`${base}/api/assistant/chat`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        });
        const result = { status: response.status, body: await response.json() };
        log.at(-1).exchanges.push({ request: body, ...result });
        return result.body;
      },
    });
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

const cases = [
  ['Knowledge-base question', {}, async ({ chat }) => {
    const r = await chat({ message: 'What is the difference between medium and high priority?' });
    return r.route === 'kb' && r.evidence[0].documentId === 'priority-definitions';
  }],
  ['Tool question', {}, async ({ chat }) => {
    const r = await chat({ message: 'Show my high priority tasks' });
    return r.route === 'tool' && r.toolCalls[0].result.every((t) => t.priority === 'high');
  }],
  ['Policy plus action', {}, async ({ chat, count }) => {
    const before = await count();
    const r = await chat({ message: 'Create a task to fix the login bug and tell me what priority it should be', requestId: 'sample-3' });
    return r.route === 'both' && r.evidence.length > 0 && (await count()) === before + 1;
  }],
  ['Outside the knowledge base', {}, async ({ chat }) => {
    const a = await chat({ message: 'What is the weather in Delhi?' });
    const b = await chat({ message: 'What is our refund policy?' });
    return a.route === 'none' && b.route === 'none';
  }],
  ['Invalid or missing id', {}, async ({ chat }) => {
    const a = await chat({ message: 'Delete task 9999' });
    const b = await chat({ message: 'Update the task' });
    return a.toolCalls[0].error.code === 'TASK_NOT_FOUND' && !a.needsConfirmation && /valid task id/.test(b.answer);
  }],
  ['Simulated tool failure (FORCE_TOOL_FAILURE=true)', { FORCE_TOOL_FAILURE: 'true' }, async ({ chat }) => {
    const r = await chat({ message: 'Show my high priority tasks' });
    return r.toolCalls[0].status === 'error' && !r.toolCalls[0].result;
  }],
  ['Destructive action', {}, async ({ chat, count }) => {
    const before = await count();
    const ask = await chat({ message: 'Delete task 3' });
    const waited = ask.needsConfirmation && (await count()) === before;
    await chat({ message: '', confirm: true, pendingActionId: ask.pendingAction.id });
    return waited && (await count()) === before - 1;
  }],
  ['Duplicate request', {}, async ({ chat, count }) => {
    const before = await count();
    const body = { message: 'Create a task to call the vendor', requestId: 'sample-8' };
    await chat(body);
    const second = await chat(body);
    return second.replayed && (await count()) === before + 1;
  }],
];

let failed = 0;
for (const [title, env, run] of cases) {
  log.push({ title, exchanges: [] });
  let passed = false;
  try { await withServer(env, async (api) => { passed = await run(api); }); } catch (error) { console.error(error.message); }
  log.at(-1).passed = passed;
  if (!passed) failed++;
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${log.length}. ${title}`);
}

const json = (value) => `\`\`\`json\n${JSON.stringify(value, null, 2)}\n\`\`\``;
const page = [
  '# Sample requests',
  `Real requests and responses, written by \`npm run samples\` in \`backend/\` on ${new Date().toISOString().slice(0, 10)}. Each case starts a fresh server with the example tasks.`,
  usesLlm
    ? `**LLM used:** \`${loadConfig().llm.model}\`. A response with \`"mode": "rules"\` means the LLM was unavailable for that request.`
    : '**No LLM key was set for this run**, so every response shows `"mode": "rules"` (the built-in fallback planner). Set `LLM_API_KEY` in `backend/.env` and run `npm run samples` again to record LLM responses.',
  'All requests are `POST /api/assistant/chat`.',
  ...log.flatMap(({ title, exchanges, passed }, i) => [
    `## ${i + 1}. ${title}`,
    `Result: ${passed ? 'pass' : 'FAIL'}`,
    ...exchanges.flatMap((e) => ['Request', json(e.request), `Response (HTTP ${e.status})`, json(e.body)]),
  ]),
].join('\n\n');
fs.writeFileSync(new URL('../../docs/sample-requests.md', import.meta.url), `${page}\n`);
console.log(`\n${cases.length - failed}/${cases.length} passed (${usesLlm ? 'LLM' : 'rules'} mode). Wrote docs/sample-requests.md`);
process.exitCode = failed ? 1 : 0;
