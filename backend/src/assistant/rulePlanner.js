import { addDays, startOfNextWeek } from '../utils/dates.js';
import { DATE_PHRASE, parseDate } from './dateParser.js';

// Builds the same plan as the LLM planner, using plain patterns. It runs when no key is set
// or the LLM is down. It understands fewer phrasings, but it is instant and predictable.

const QUESTION = /^(what|how|why|when|who|where|which|can|could|should|is|are|do|does|explain|describe|define)\b/i;
const LIST = /^(?:please\s+)?(?:show|list|find|get|display|see|search)\b.*\btasks?\b|^(?:which|what)\s+(?:\w+\s+){0,3}tasks?\s+(?:are|is|do)\b|^what are (?:my|our|the)\b.*\btasks\b|^how many\b.*\btasks\b|^(?:do i|do we) have\b.*\btasks?\b|^(?:my|all|overdue|pending|completed|open)\b.*\btasks$/i;
const GET = /^(?:please\s+)?(?:show|get|open|view|find|display|what is|give me)\b.*\btask\s+#?(\d+)\b|\bdetails\s+(?:of|for|about)\b/i;
const CREATE = /^(?:please\s+|can you\s+|could you\s+)?(?:create|add|make|log|open)\s+(?:a\s+|an\s+|me\s+a\s+)?(?:new\s+)?(?:(low|medium|high)[ -]priority\s+)?tasks?\b/i;
const DELETE = /^(?:please\s+|can you\s+|could you\s+)?(?:delete|remove)\b/i;
const UPDATE = /^(?:please\s+|can you\s+|could you\s+)?(?:update|change|set|mark|move|rename|reopen|complete|finish|start|edit)\b/i;
const ASKS_PRIORITY = /\b(?:what|which|right|correct|its|the)\s+priority\b/i;

const EXISTS = /^(?:is|are) there\b(.*)\btasks?\b/i;
const GREETING = /^(?:hi|hello|hey|help|(?:what|how) can you (?:do|help).*)[\s!?.]*$/i;

// "Do X and tell me Y" is planned as two clauses. A change after "and" must mention a task,
// otherwise "create a task to test the API and update the docs" would be split in the wrong place.
const CLAUSE_BREAK = /[.?!;]\s+|,?\s+(?:and|then)\s+(?=(?:also\s+)?(?:(?:tell|explain|what|which|how)\b|check\b.*\b(?:priority|policy)\b|(?:show|list|create|add|delete|remove|mark|set|update|change)\b.*\btasks?\b))/i;

const cleanRef = (text) => text
  .replace(/\b(please|the|a|an|my|our|this|that|it|task|tasks|called|named|titled|about|for|status|priority|due date|title|of)\b/gi, ' ')
  .replace(/["'“”#.?!,]/g, ' ').replace(/\s+/g, ' ').trim();

function target(text) {
  const id = text.match(/\b(?:tasks?|id)\s*(?:id\s*)?#?(\d+)\b/i) || text.match(/#(\d+)\b/) || text.trim().match(/^(\d+)[.?!]?$/);
  if (id) return { id: id[1] };
  const ref = cleanRef(text);
  return ref ? { ref } : {};
}

const findPriority = (text) => text.match(/\b(low|medium|high)\b/i)?.[1].toLowerCase();
function findStatus(text) {
  if (/\b(complete|completed|done|finish|finished|closed)\b/i.test(text)) return 'completed';
  if (/\b(in[ _-]progress|start|started|reopen|ongoing)\b/i.test(text)) return 'in_progress';
  if (/\b(pending|not started|todo|to do)\b/i.test(text)) return 'pending';
  return undefined;
}

function planList(text, today) {
  const args = {};
  const priority = text.match(/\b(low|medium|high)\b(?=[ -](?:\w+ )?(?:priority|tasks))/i)?.[1].toLowerCase();
  if (priority) args.priority = priority;
  if (findStatus(text)) args.status = findStatus(text);
  if (/\b(overdue|late)\b/i.test(text)) args.overdue = true;
  else if (/\bthis week\b/i.test(text)) args.dueBefore = startOfNextWeek(today);
  else if (/\bnext week\b/i.test(text)) args.dueBefore = addDays(startOfNextWeek(today), 7);
  else if (/\bbefore\b/i.test(text) && DATE_PHRASE.test(text)) args.dueBefore = parseDate(text, today);
  else if (/\b(due|by)\b/i.test(text) && DATE_PHRASE.test(text)) args.dueBefore = addDays(parseDate(text, today), 1);
  const topic = text.match(/\b(?:about|containing|mentioning|related to|matching)\s+(.+)$/i);
  if (topic) args.q = cleanRef(topic[1]);
  return { tool: 'list_tasks', args };
}

function planCreate(text, today) {
  const args = {};
  let rest = text.replace(CREATE, '').trim();
  const priority = text.match(CREATE)[1] || rest.match(/\b(low|medium|high)[ -]priority\b/i)?.[1] || rest.match(/\bpriority\s+(low|medium|high)\b/i)?.[1];
  if (priority) args.priority = priority.toLowerCase();

  const due = new RegExp(`\\s*\\b(?:which is |that is )?(?:due(?: on| by)?|by|before)\\s+${DATE_PHRASE.source}`, 'i');
  if (due.test(rest)) { args.dueDate = parseDate(rest.match(due)[0], today); rest = rest.replace(due, ''); }

  const description = rest.match(/\b(?:with )?description:?\s+["“]?(.+?)["”]?$/i);
  if (description) { args.description = description[1]; rest = rest.replace(description[0], ''); }

  const title = rest
    .replace(/,?\s*\b(?:with|at|as)?\s*(?:a\s+)?(?:low|medium|high)[ -]priority\b/i, '')
    .replace(/,?\s*\b(?:with|at)?\s*priority\s+(?:low|medium|high)\b/i, '')
    .replace(/^\s*(?:to|for|called|named|titled|about|:|-)\s*/i, '')
    .replace(/^["'“]|["'”]$/g, '').replace(/[\s,.!?]+$/, '').trim();
  if (title) args.title = title[0].toUpperCase() + title.slice(1);
  return { tool: 'create_task', args };
}

function planUpdate(text, today) {
  const fields = {};
  const rename = text.match(/\b(?:rename|title)\b.*?\bto\s+["“]?(.+?)["”]?[.!]?$/i);
  if (rename) fields.title = rename[1];
  else {
    // "Set priority of the high-traffic task to low": read values after the last "to" or "as".
    const value = text.match(/.*\b(?:to|as)\b(.*)$/i)?.[1] ?? text;
    if (findPriority(value)) fields.priority = findPriority(value);
    const status = findStatus(value) || (/\b(reopen|complete|finish|start)\b/i.test(text.split(/\s+/).slice(0, 3).join(' ')) ? findStatus(text) : undefined);
    if (status) fields.status = status;
    if (/\b(due|deadline|date|move)\b/i.test(text) && parseDate(value, today)) fields.dueDate = parseDate(value, today);
  }
  const subject = text.replace(UPDATE, '').replace(/\s+(?:to|as)\b.*$/i, '');
  return { tool: 'update_task', args: { ...target(subject), fields } };
}

function planClause(text, today) {
  if (GREETING.test(text)) return { kbQuery: 'What can the assistant do?' };
  if (EXISTS.test(text)) return { action: { tool: 'list_tasks', args: { q: cleanRef(text.match(EXISTS)[1]) } } };
  if (CREATE.test(text)) return { action: planCreate(text, today) };
  if (DELETE.test(text)) return { action: { tool: 'delete_task', args: target(text.replace(DELETE, '')) } };
  if (GET.test(text)) return { action: { tool: 'get_task', args: target(text.replace(/^.*?\b(?:details\s+(?:of|for|about)|show|get|open|view|find|display|what is|give me)\b/i, '')) } };
  if (LIST.test(text)) return { action: planList(text, today) };
  if (UPDATE.test(text) && !QUESTION.test(text)) return { action: planUpdate(text, today) };
  return { kbQuery: text };
}

export function rulePlan(message, today) {
  const plan = { kbQuery: null, priorityFromPolicy: false, actions: [] };
  const questions = [];
  for (const clause of message.split(CLAUSE_BREAK).map((c) => c?.trim()).filter(Boolean)) {
    const { action, kbQuery } = planClause(clause, today);
    if (action) plan.actions.push(action);
    else if (ASKS_PRIORITY.test(kbQuery) && plan.actions.some((a) => a.tool === 'create_task')) plan.priorityFromPolicy = true;
    else questions.push(kbQuery);
  }
  if (questions.length) plan.kbQuery = questions.join(' ');
  return plan;
}
