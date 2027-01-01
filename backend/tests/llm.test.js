import test from 'node:test';
import assert from 'node:assert/strict';
import { startApp, startFakeLlm } from './helpers.js';
import { checkPlan } from '../src/assistant/llmPlanner.js';

const isPlanner = (system) => system.includes('You are the planner');
const plan = (actions, kbQuery = null, priorityFromPolicy = false) => ({ actions, kbQuery, priorityFromPolicy });

test('LLM plan and wording are used when they pass the checks', async (t) => {
  const llm = await startFakeLlm(t, (system) => (isPlanner(system) ? plan([], 'medium vs high priority') : 'High blocks people today. Medium is planned for this week.'));
  const { chat } = await startApp(t, { llm: llm.options });
  const res = await chat('How are medium and high different?');
  assert.equal(res.mode, 'llm');
  assert.equal(res.route, 'kb');
  assert.match(res.answer, /blocks people today/);
  assert.match(llm.calls[1].user, /<evidence>/);
});

test('below the threshold the answering LLM is never called', async (t) => {
  const llm = await startFakeLlm(t, (system) => (isPlanner(system) ? plan([], 'weather in Delhi') : 'It is sunny.'));
  const { chat } = await startApp(t, { llm: llm.options });
  const res = await chat('What is the weather in Delhi?');
  assert.equal(res.route, 'none');
  assert.equal(llm.calls.length, 1);
  assert.doesNotMatch(res.answer, /sunny/);
});

test('an answer with an invented number is replaced by the policy text', async (t) => {
  const llm = await startFakeLlm(t, (system) => (isPlanner(system) ? plan([], 'high priority meaning') : 'High priority must be fixed in 48 hours.'));
  const { chat } = await startApp(t, { llm: llm.options });
  const res = await chat('What does high priority mean?');
  assert.doesNotMatch(res.answer, /48/);
  assert.match(res.answer, /blocks users/);
});

test('CANNOT_VERIFY from the LLM becomes a decline', async (t) => {
  const llm = await startFakeLlm(t, (system) => (isPlanner(system) ? plan([], 'due date today') : 'CANNOT_VERIFY'));
  const { chat } = await startApp(t, { llm: llm.options });
  const res = await chat('What is the date today?');
  assert.equal(res.route, 'none');
  assert.deepEqual(res.evidence, []);
});

test('timeout, server error and broken JSON all fall back to rules', async (t) => {
  for (const [name, reply, expectedCalls] of [['timeout', null, 2], ['http 500', 500, 2], ['http 401', 401, 1], ['bad json', 'not json', 1]]) {
    const llm = await startFakeLlm(t, () => reply);
    const { chat, taskCount } = await startApp(t, { llm: llm.options });
    const before = await taskCount();
    const res = await chat('Create a task to call the vendor');
    assert.equal(res.mode, 'rules', name);
    assert.equal(res.llmUnavailable, true, name);
    assert.equal(await taskCount(), before + 1, `${name}: exactly one task`);
    assert.equal(llm.calls.length, expectedCalls, name);
  }
});

test('the breaker stops calling an LLM that keeps failing', async (t) => {
  const llm = await startFakeLlm(t, () => 500);
  const { chat } = await startApp(t, { llm: { ...llm.options, maxRetries: 0 } });
  for (let i = 0; i < 5; i++) await chat('Show my tasks');
  assert.equal(llm.calls.length, 3);
});

test('checkPlan strips or rejects what the user did not say', () => {
  const only = (action, message) => checkPlan(plan([action]), message).actions[0].args;
  assert.deepEqual(only({ tool: 'delete_task', args: { id: 7 } }, 'Delete the task'), {});
  assert.deepEqual(only({ tool: 'delete_task', args: { id: 7 } }, 'Delete task 7'), { id: '7' });
  assert.deepEqual(only({ tool: 'create_task', args: { title: 'Fix login', priority: 'high', dueDate: '2030-01-01' } }, 'Create a task to fix login'), { title: 'Fix login' });
  assert.throws(() => only({ tool: 'create_task', args: { title: 'Fix login' } }, 'What is login?'));
  assert.throws(() => only({ tool: 'create_task', args: { title: 'Buy bitcoin' } }, 'Create a task to fix login'));
  assert.throws(() => only({ tool: 'drop_database', args: {} }, 'delete it all'));
});
