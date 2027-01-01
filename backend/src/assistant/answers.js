// Sentences about tasks are built here from tool results. The LLM never writes them,
// so it cannot invent a task, an id or a date.

const STATUS_TEXT = { pending: 'pending', in_progress: 'in progress', completed: 'completed' };
export const CANNOT_VERIFY =
  "I can't verify that. It isn't covered by the team's knowledge base, and it isn't something I can look up in the task list.";

export function describe(task, today) {
  const overdue = task.dueDate && task.dueDate < today && task.status !== 'completed';
  const due = task.dueDate ? `due ${task.dueDate}${overdue ? ' (overdue)' : ''}` : 'no due date';
  return `#${task.id} ${task.title}: ${task.priority} priority, ${STATUS_TEXT[task.status]}, ${due}`;
}

export function listAnswer(tasks, today) {
  if (!tasks.length) return 'No tasks match that.';
  return [`${tasks.length === 1 ? 'I found 1 task' : `I found ${tasks.length} tasks`}:`, ...tasks.map((t) => describe(t, today))].join('\n');
}

const FIELD_TEXT = { title: 'title', description: 'description', status: 'status', priority: 'priority', dueDate: 'due date' };
export const updateAnswer = (task, fields) =>
  `Updated #${task.id} ${task.title}: ${Object.keys(fields)
    .map((f) => `${FIELD_TEXT[f]} is now ${f === 'status' ? STATUS_TEXT[task[f]] : task[f] ?? 'empty'}`).join(', ')}.`;

const DOING = {
  list_tasks: 'look up your tasks', get_task: 'look up that task', create_task: 'create the task',
  update_task: 'update the task', delete_task: 'delete the task',
};
export function errorAnswer({ name, error }) {
  if (error.code === 'TASK_NOT_FOUND') return `${error.message} Check the id in the task list and try again with a valid one.`;
  if (error.code === 'VALIDATION_ERROR') return `I couldn't ${DOING[name]}. ${error.message}`;
  return `I couldn't ${DOING[name]} because the task service failed. ${name.startsWith('list') || name.startsWith('get') ? "I won't guess what it would have said." : 'Nothing was changed.'} Please try again.`;
}
