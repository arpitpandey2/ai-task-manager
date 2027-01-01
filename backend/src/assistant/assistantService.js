import { randomUUID } from 'node:crypto';
import { createRetriever } from './retriever.js';
import { createTools } from './tools.js';
import { createPendingActions } from './pendingActions.js';
import { createLlmClient } from './llmClient.js';
import { llmPlan } from './llmPlanner.js';
import { rulePlan } from './rulePlanner.js';
import { answerPrompt } from './prompts.js';
import { suggestPriority } from './priorityPolicy.js';
import { CANNOT_VERIFY, describe, errorAnswer, listAnswer, updateAnswer } from './answers.js';

const PRIORITY_QUERY = 'priority definitions high medium low';

// One request goes through four steps: plan, retrieve, act, answer.
// The LLM is used in the first and the last. Code decides everything in between.
export function createAssistantService({ taskService, config, logger }) {
  const retriever = createRetriever({ threshold: config.kbThreshold });
  const tools = createTools({ taskService, forceToolFailure: config.forceToolFailure });
  const pending = createPendingActions({ ttlMs: config.pendingActionTtlMs });
  const llm = createLlmClient(config.llm);

  // ---- 1. Plan ----
  async function makePlan(message, trace) {
    if (llm.enabled) {
      try {
        const plan = await llmPlan(llm, message, taskService.today());
        trace.mode = 'llm';
        return plan;
      } catch (error) {
        trace.llmError = error.message; // nothing has run yet, so replanning with rules is safe
      }
    }
    return rulePlan(message, taskService.today());
  }

  // ---- 3. Act ----
  async function runTool(state, name, args) {
    const call = await tools.execute(name, args);
    state.toolCalls.push(call);
    if (call.status === 'error') {
      state.parts.push(errorAnswer(call));
      if (call.error.retryable) state.retryable = true;
      return null;
    }
    if (name !== 'list_tasks' && name !== 'get_task') state.tasksChanged = true;
    return call.result;
  }

  // Turns an id or a phrase such as "login" into exactly one real task, or explains why not.
  async function resolveTask(state, { id, ref }, verb) {
    if (id) return runTool(state, 'get_task', { id });
    if (!ref) {
      state.parts.push(`Which task should I ${verb}? Give me a valid task id, for example "${verb} task 3".`);
      return null;
    }
    if (/^(all|every|everything|both|completed|pending|overdue)$/i.test(ref)) {
      state.parts.push(`I can only ${verb} one task at a time. Give me the task id.`);
      return null;
    }
    const matches = await runTool(state, 'list_tasks', { q: ref });
    if (!matches) return null;
    if (matches.length === 1) return matches[0];
    state.parts.push(matches.length
      ? `${matches.length} tasks match "${ref}". Which one should I ${verb}? Reply with its id.\n${matches.map((t) => describe(t, taskService.today())).join('\n')}`
      : `I couldn't find a task matching "${ref}". Check the task list and give me a valid id.`);
    return null;
  }

  const handlers = {
    async list_tasks(state, args) {
      const tasks = await runTool(state, 'list_tasks', args);
      if (tasks) state.parts.push(listAnswer(tasks, taskService.today()));
    },

    async get_task(state, args) {
      const task = await resolveTask(state, args, 'show');
      if (task) state.parts.push(`${describe(task, taskService.today())}.\n${task.description}`);
    },

    async create_task(state, args) {
      if (!args.title) {
        state.parts.push('What should the task be called? For example: "Create a task to fix the login bug".');
        return;
      }
      const suggestion = state.priorityDoc && suggestPriority(`${args.title} ${args.description || ''}`, state.priorityDoc.text);
      const task = await runTool(state, 'create_task', {
        ...args,
        description: args.description || `Added by the assistant from the request: "${state.message}"`,
        ...(!args.priority && suggestion && { priority: suggestion.priority }),
      });
      if (!task) return;
      state.parts.push(`Created ${describe(task, taskService.today())}.`);
      if (suggestion) {
        state.parts.push(args.priority && args.priority !== suggestion.priority
          ? `You asked for ${args.priority}, but the policy suggests ${suggestion.priority}: ${suggestion.reason}.`
          : `Priority is ${suggestion.priority} because ${suggestion.reason}.`);
      }
    },

    async update_task(state, { id, ref, fields }) {
      const task = await resolveTask(state, { id, ref }, 'update');
      if (!task) return;
      if (!Object.keys(fields).length) {
        state.parts.push(`What should I change on #${task.id} ${task.title}? I can set the title, description, status, priority or due date.`);
        return;
      }
      const updated = await runTool(state, 'update_task', { id: task.id, fields });
      if (updated) state.parts.push(updateAnswer(updated, fields));
    },

    // Never deletes. It stores a pending action and asks.
    async delete_task(state, args) {
      const task = await resolveTask(state, args, 'delete');
      if (!task) return;
      if (state.pendingAction) {
        state.parts.push('I can only delete one task at a time. Confirm this one first, then ask again.');
        return;
      }
      const summary = `Delete #${task.id} ${task.title}`;
      state.pendingAction = pending.create('delete_task', { id: task.id }, summary);
      state.toolCalls.push({ name: 'delete_task', arguments: { id: task.id }, status: 'pending_confirmation' });
      state.parts.push(`This will permanently delete #${task.id} ${task.title}. Do you want to go ahead?`);
    },
  };

  // ---- 4. Answer (policy part only) ----
  async function policyAnswer(question, hits, trace) {
    const extract = hits[0].snippet;
    if (trace.mode !== 'llm') return extract;
    const evidence = hits.map((h) => `<document id="${h.id}" title="${h.title}">\n${h.text}\n</document>`).join('\n');
    try {
      const text = (await llm.complete(answerPrompt, `<evidence>\n${evidence}\n</evidence>\n\nQuestion: ${question}`)).trim();
      if (/CANNOT_VERIFY/.test(text)) return null;
      // Last check: every number in the answer must appear in the evidence.
      const invented = (text.match(/\d+/g) || []).some((n) => !evidence.includes(n));
      return invented ? extract : text;
    } catch (error) {
      trace.llmError = error.message;
      return extract; // the policy text itself is always a safe answer
    }
  }

  const newState = (message) => ({ message, parts: [], evidence: [], toolCalls: [], tasksChanged: false, retryable: false, pendingAction: null, priorityDoc: null });

  function respond(state, trace) {
    const usedKb = state.evidence.length > 0;
    const usedTool = state.toolCalls.length > 0;
    // The route reports what actually happened. The model does not get to claim it.
    const route = usedKb && usedTool ? 'both' : usedKb ? 'kb' : usedTool ? 'tool' : 'none';
    logger({
      level: state.toolCalls.some((c) => c.status === 'error') || trace.llmError ? 'warn' : 'info',
      event: 'assistant_request', requestId: trace.requestId, route, mode: trace.mode,
      topScore: trace.topScore, threshold: retriever.threshold, documents: state.evidence.map((e) => e.documentId),
      tools: state.toolCalls.map((c) => ({ name: c.name, status: c.status, error: c.error?.code })),
      llmError: trace.llmError, durationMs: Date.now() - trace.startedAt,
    });
    return {
      requestId: trace.requestId,
      answer: state.parts.join('\n\n'),
      route,
      evidence: state.evidence,
      toolCalls: state.toolCalls,
      needsConfirmation: Boolean(state.pendingAction),
      pendingAction: state.pendingAction && { id: state.pendingAction.id, summary: state.pendingAction.summary, expiresAt: new Date(state.pendingAction.expiresAt).toISOString() },
      tasksChanged: state.tasksChanged,
      retryable: state.retryable,
      mode: trace.mode,
      llmUnavailable: Boolean(trace.llmError),
    };
  }

  async function handleMessage(message, trace) {
    const state = newState(message);
    const plan = await makePlan(message, trace);

    // ---- 2. Retrieve, only if the plan asks for it ----
    const addEvidence = (hits) => state.evidence.push(...hits
      .filter((h) => !state.evidence.some((e) => e.documentId === h.id))
      .map((h) => ({ documentId: h.id, title: h.title, score: h.score, snippet: h.snippet })));

    if (plan.priorityFromPolicy) {
      const { hits, topScore } = retriever.search(PRIORITY_QUERY, 1);
      trace.topScore = topScore;
      state.priorityDoc = hits[0] ?? null;
      addEvidence(hits);
    }

    for (const { tool, args } of plan.actions) await handlers[tool](state, args);

    if (plan.kbQuery) {
      const { hits, topScore } = retriever.search(plan.kbQuery);
      trace.topScore = topScore;
      const answer = hits.length ? await policyAnswer(plan.kbQuery, hits, trace) : null;
      if (answer) { addEvidence(hits); state.parts.push(answer); }
      else state.parts.push(state.parts.length ? `I can't verify the other part of your question from the knowledge base.` : CANNOT_VERIFY);
    }
    if (!state.parts.length) state.parts.push(CANNOT_VERIFY);
    return respond(state, trace);
  }

  async function handleConfirmation(pendingActionId, confirm, trace) {
    const state = newState('');
    const action = pending.get(pendingActionId);
    if (!action) state.parts.push('That confirmation has expired or does not exist, so nothing was changed. Ask again if you still want to do it.');
    else if (action.state === 'done') state.parts.push(`That was already done: ${action.summary}. It was not run a second time.`);
    else if (action.state === 'running') state.parts.push('That action is already running.');
    else if (action.state === 'cancelled') state.parts.push('That action was cancelled, so nothing was changed.');
    else if (!confirm) {
      action.state = 'cancelled';
      state.parts.push(`Cancelled. ${action.summary} was not run, and nothing was changed.`);
    } else {
      action.state = 'running'; // set before the await, so a second click cannot run it too
      const result = await runTool(state, action.tool, action.args);
      action.state = result ? 'done' : 'pending';
      if (result) state.parts.push(`Deleted #${result.id} ${result.title}.`);
      else if (state.retryable) state.pendingAction = action; // keep the buttons, so the user can try again
    }
    return respond(state, trace);
  }

  return {
    handle({ message, confirm, pendingActionId }) {
      const trace = { requestId: randomUUID(), startedAt: Date.now(), mode: 'rules' };
      return pendingActionId ? handleConfirmation(pendingActionId, confirm, trace) : handleMessage(message, trace);
    },
  };
}
