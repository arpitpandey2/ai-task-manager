import test from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.js';

// The numbered tests match the 8 required cases in the brief.

test('1. knowledge-base question cites the priority document', async (t) => {
  const { chat } = await startApp(t);
  const res = await chat('What is the difference between medium and high priority?');
  assert.equal(res.route, 'kb');
  assert.equal(res.evidence[0].documentId, 'priority-definitions');
  assert.ok(res.evidence[0].score >= 0.35);
  assert.match(res.answer, /High priority means/);
  assert.match(res.answer, /Medium priority means/);
  assert.equal(res.toolCalls.length, 0);
});

test('2. tool question returns real tasks only', async (t) => {
  const { chat, call } = await startApp(t);
  const res = await chat('Show my high priority tasks');
  const real = (await call('GET', '/api/tasks?priority=high')).body.tasks;
  assert.equal(res.route, 'tool');
  assert.deepEqual(res.toolCalls[0].arguments, { priority: 'high' });
  assert.deepEqual(res.toolCalls[0].result, real);
});

test('3. policy plus action creates the task and justifies the priority', async (t) => {
  const { chat } = await startApp(t);
  const res = await chat('Create a task to fix the login bug and tell me what priority it should be');
  assert.equal(res.route, 'both');
  assert.equal(res.evidence[0].documentId, 'priority-definitions');
  const task = res.toolCalls[0].result;
  assert.equal(task.title, 'Fix the login bug');
  assert.equal(task.priority, 'high');
  assert.equal(task.createdBy, 'assistant');
  assert.match(res.answer, /policy lists "login"/);
});

test('4. outside the knowledge base is declined', async (t) => {
  const { chat } = await startApp(t);
  for (const q of ['What is the weather in Delhi?', 'What is our refund policy?']) {
    const res = await chat(q);
    assert.equal(res.route, 'none', q);
    assert.match(res.answer, /can't verify/);
    assert.deepEqual(res.evidence, []);
  }
});

test('5. invalid or missing id', async (t) => {
  const { chat, taskCount } = await startApp(t);
  const before = await taskCount();
  const unknown = await chat('Delete task 9999');
  assert.equal(unknown.toolCalls[0].error.code, 'TASK_NOT_FOUND');
  assert.equal(unknown.needsConfirmation, false);
  assert.match(unknown.answer, /valid/);
  assert.match((await chat('Update the task')).answer, /valid task id/);
  assert.equal(await taskCount(), before);
});

test('6. simulated tool failure is reported honestly and can be retried', async (t) => {
  const { chat, taskCount } = await startApp(t, { env: { FORCE_TOOL_FAILURE: 'true' } });
  const read = await chat('Show my tasks');
  assert.equal(read.toolCalls[0].error.code, 'TOOL_UNAVAILABLE');
  assert.match(read.answer, /failed/);
  const before = await taskCount();
  const write = await chat('Create a task to buy milk', { requestId: 'r1' });
  assert.equal(write.tasksChanged, false);
  assert.match(write.answer, /Nothing was changed/);
  assert.equal(await taskCount(), before);
  assert.equal((await chat('Create a task to buy milk', { requestId: 'r1' })).replayed, false);
});

test('7. delete runs only after confirming, and only once', async (t) => {
  const { chat, call, taskCount } = await startApp(t);
  const before = await taskCount();
  const ask = await chat('Delete task 3');
  assert.equal(ask.needsConfirmation, true);
  assert.equal(await taskCount(), before);

  assert.equal((await chat('yes, confirm it')).tasksChanged, false);
  assert.equal(await taskCount(), before);

  const confirm = { confirm: true, pendingActionId: ask.pendingAction.id };
  const [one, two] = await Promise.all([chat('', confirm), chat('', confirm)]);
  assert.equal([one, two].filter((r) => r.tasksChanged).length, 1);
  assert.equal(await taskCount(), before - 1);
  assert.equal((await call('GET', '/api/tasks/3')).status, 404);
  assert.match((await chat('', confirm)).answer, /not run a second time/);
});

test('7b. cancel, made-up ids and confirm without an id change nothing', async (t) => {
  const { chat, call, taskCount } = await startApp(t);
  const before = await taskCount();
  const { pendingAction } = await chat('Delete task 3');
  assert.match((await chat('', { pendingActionId: pendingAction.id })).answer, /Cancelled/);
  await chat('', { confirm: true, pendingActionId: pendingAction.id });
  assert.match((await chat('', { confirm: true, pendingActionId: 'made-up' })).answer, /expired or does not exist/);
  assert.equal((await call('POST', '/api/assistant/chat', { message: 'hi', confirm: true })).status, 400);
  assert.equal(await taskCount(), before);
});

test('8. the same create request sent twice makes one task', async (t) => {
  const { chat, call, taskCount } = await startApp(t);
  const before = await taskCount();
  const send = () => chat('Create a task to call the vendor', { requestId: 'same-key' });
  const [a, b] = await Promise.all([send(), send()]);
  const c = await send();
  assert.equal(await taskCount(), before + 1);
  assert.equal(a.toolCalls[0].result.id, b.toolCalls[0].result.id);
  assert.equal(c.replayed, true);
  const conflict = await call('POST', '/api/assistant/chat', { message: 'Something else', requestId: 'same-key' });
  assert.equal(conflict.status, 409);
});

test('ambiguous reference lists the matches and does not guess', async (t) => {
  const { chat } = await startApp(t);
  const res = await chat('Delete the login task');
  assert.equal(res.needsConfirmation, false);
  assert.match(res.answer, /2 tasks match "login"/);
});

test('empty input is a 400', async (t) => {
  const { call } = await startApp(t);
  for (const body of [{}, { message: '   ' }, { message: 5 }]) {
    assert.equal((await call('POST', '/api/assistant/chat', body)).status, 400);
  }
});

test('invalid tool arguments are rejected by the shared validation', async (t) => {
  const { chat } = await startApp(t);
  const res = await chat('Change the due date of task 2 to 2030-02-30');
  assert.equal(res.toolCalls.at(-1).error.code, 'VALIDATION_ERROR');
  assert.equal(res.tasksChanged, false);
});

test('rule planner understands common phrasings', async (t) => {
  const { chat } = await startApp(t);
  const last = async (m) => (await chat(m)).toolCalls.at(-1);

  assert.deepEqual((await last('Mark task 2 as completed')).arguments, { id: '2', fields: { status: 'completed' } });
  assert.deepEqual((await last('Set the priority of the onboarding task to high')).arguments, { id: '3', fields: { priority: 'high' } });
  assert.deepEqual((await last('Rename task 6 to Prepare team demo')).arguments, { id: '6', fields: { title: 'Prepare team demo' } });
  assert.deepEqual((await last('Which tasks are overdue?')).arguments, { overdue: true });
  assert.equal((await last('Show task 4')).result.id, '4');
  assert.ok((await last('Show my high priority tasks due this week')).arguments.dueBefore);

  const created = (await last('Add a high priority task to renew the domain by 2030-05-01')).result;
  assert.equal(created.title, 'Renew the domain');
  assert.equal(created.priority, 'high');
  assert.equal(created.dueDate, '2030-05-01');
});

test('questions about actions are not treated as actions', async (t) => {
  const { chat, taskCount } = await startApp(t);
  const before = await taskCount();
  for (const q of ['Can I delete a completed task?', 'How do I create a good task title?', 'What happens to overdue tasks?']) {
    const res = await chat(q);
    assert.equal(res.route, 'kb', q);
  }
  assert.equal(await taskCount(), before);
});
