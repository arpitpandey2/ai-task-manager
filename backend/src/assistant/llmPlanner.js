import { weekday } from '../utils/dates.js';
import { plannerPrompt } from './prompts.js';
import { DATE_PHRASE } from './dateParser.js';
import { tokenize } from './retriever.js';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TOOLS = ['list_tasks', 'get_task', 'create_task', 'update_task', 'delete_task'];
const WRITE_WORDS = /\b(create|add|make|log|open|new|remind|update|change|set|mark|move|rename|reopen|complete|finish|start|edit|delete|remove|raise|lower|close|assign|put|push|postpone|note)\b/i;
const MAX_ACTIONS = 3;
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// The planner sees only the user's message, never stored tasks, so text hidden in a task
// cannot steer it.
export async function llmPlan(llm, message, today) {
  const raw = await llm.complete(plannerPrompt(today, DAY_NAMES[weekday(today)]), message, { json: true });
  return checkPlan(JSON.parse(raw), message);
}

// The model's plan is a proposal. This removes anything the user's message does not support.
// It throws if the plan is unusable, and the caller then falls back to the rule planner.
export function checkPlan(plan, message) {
  if (!isObject(plan) || !Array.isArray(plan.actions)) throw new Error('Plan has the wrong shape');
  if (plan.actions.length > MAX_ACTIONS) throw new Error('Plan has too many actions');

  const actions = plan.actions.map((action) => {
    if (!TOOLS.includes(action?.tool)) throw new Error('Plan names an unknown tool');
    const args = isObject(action.args) ? Object.fromEntries(Object.entries(action.args).filter(([, v]) => v !== null && v !== '')) : {};
    const isWrite = !['list_tasks', 'get_task'].includes(action.tool);
    if (isWrite && !WRITE_WORDS.test(message)) throw new Error('Plan writes, but the user did not ask for a change');

    // An id counts only if the user typed that number.
    if (args.id !== undefined) {
      args.id = String(args.id);
      if (!new RegExp(`(?<!\\d)${args.id.replace(/\W/g, '')}(?!\\d)`).test(message)) delete args.id;
    }
    if (args.ref !== undefined) args.ref = String(args.ref);

    if (action.tool === 'create_task') {
      const messageWords = new Set(tokenize(message));
      if (args.title && !tokenize(String(args.title)).some((w) => messageWords.has(w))) throw new Error('Title is not based on the message');
      if (args.priority && !new RegExp(`\\b${String(args.priority).replace(/\W/g, '')}\\b`, 'i').test(message)) delete args.priority;
      if (args.dueDate && !DATE_PHRASE.test(message) && !/week|month|day/i.test(message)) delete args.dueDate;
    }
    if (action.tool === 'update_task') args.fields = isObject(args.fields) ? args.fields : {};
    return { tool: action.tool, args };
  });

  return {
    kbQuery: typeof plan.kbQuery === 'string' && plan.kbQuery.trim() ? plan.kbQuery.trim() : null,
    priorityFromPolicy: plan.priorityFromPolicy === true,
    actions,
  };
}
