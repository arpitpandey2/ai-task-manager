import test from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers.js';

const valid = { title: 'Write tests', description: 'Cover the API' };

test('create, read, update and delete a task', async (t) => {
  const { call } = await startApp(t);
  const created = await call('POST', '/api/tasks', { ...valid, dueDate: '2030-01-31' });
  assert.equal(created.status, 201);
  assert.equal(created.body.status, 'pending');
  assert.equal(created.body.priority, 'medium');
  assert.equal(created.body.createdBy, 'user');

  const path = `/api/tasks/${created.body.id}`;
  assert.equal((await call('GET', path)).status, 200);
  const updated = await call('PUT', path, { status: 'completed', dueDate: null });
  assert.equal(updated.body.status, 'completed');
  assert.equal(updated.body.dueDate, null);
  assert.equal(updated.body.title, valid.title);
  assert.equal((await call('DELETE', path)).status, 200);
  assert.equal((await call('GET', path)).status, 404);
  assert.equal((await call('PUT', path, { title: 'x' })).status, 404);
  assert.equal((await call('DELETE', path)).status, 404);
});

test('invalid bodies return 400 with the field name', async (t) => {
  const { call, taskCount } = await startApp(t);
  const before = await taskCount();
  const cases = [
    [{ description: 'x' }, 'title'],
    [{ title: '  ', description: 'x' }, 'title'],
    [{ title: 'x' }, 'description'],
    [{ ...valid, status: 'done' }, 'status'],
    [{ ...valid, priority: 'urgent' }, 'priority'],
    [{ ...valid, dueDate: '2030-02-30' }, 'dueDate'],
    [{ ...valid, createdBy: 'assistant' }, 'createdBy'],
    [[], 'body'],
  ];
  for (const [body, field] of cases) {
    const res = await call('POST', '/api/tasks', body);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.ok(res.body.error.details.some((d) => d.field === field), field);
  }
  assert.equal((await call('POST', '/api/tasks', '{oops')).body.error.code, 'INVALID_JSON');
  assert.equal((await call('PUT', '/api/tasks/1', {})).status, 400);
  assert.equal(await taskCount(), before);
});

test('filters combine, and a bad filter is a 400', async (t) => {
  const { call } = await startApp(t);
  const { body } = await call('GET', '/api/tasks?status=pending&priority=high');
  assert.ok(body.total > 0);
  assert.ok(body.tasks.every((x) => x.status === 'pending' && x.priority === 'high'));
  assert.equal((await call('GET', '/api/tasks?q=login')).body.total, 2);
  assert.equal((await call('GET', '/api/tasks?status=nope')).status, 400);
});

test('REST create is idempotent, even when both requests arrive together', async (t) => {
  const { call, taskCount } = await startApp(t);
  const before = await taskCount();
  const send = (body = valid) => call('POST', '/api/tasks', body, { 'Idempotency-Key': 'k1' });
  const [a, b] = await Promise.all([send(), send()]);
  assert.equal(a.body.id, b.body.id);
  assert.equal(await taskCount(), before + 1);
  assert.equal((await send({ ...valid, title: 'Other' })).status, 409);
});
