import { notFound } from '../utils/errors.js';
import { todayIn } from '../utils/dates.js';
import { validateCreate, validateFilters, validateUpdate } from '../validation/taskValidation.js';

// The only code that touches task data. The REST controllers and the assistant's tools
// both call these functions, so validation and rules cannot drift apart.
export function createTaskService({ timezone }) {
  const tasks = new Map();
  let nextId = 1; // ids are never reused, even after a delete

  // Callers get copies, so nothing outside this file can change stored data by accident.
  const copy = (task) => ({ ...task });
  const find = (id) => {
    const task = tasks.get(String(id));
    if (!task) throw notFound(id);
    return task;
  };

  return {
    today: () => todayIn(timezone),

    listTasks(filters) {
      const { status, priority, q, dueBefore, overdue } = validateFilters(filters);
      const words = (q || '').toLowerCase().split(/\s+/).filter(Boolean);
      const today = todayIn(timezone);
      return [...tasks.values()]
        .filter((t) => !status || t.status === status)
        .filter((t) => !priority || t.priority === priority)
        .filter((t) => !dueBefore || (t.dueDate && t.dueDate < dueBefore))
        .filter((t) => !overdue || (t.dueDate && t.dueDate < today && t.status !== 'completed'))
        .filter((t) => words.every((w) => `${t.title} ${t.description}`.toLowerCase().includes(w)))
        .map(copy);
    },

    getTask: (id) => copy(find(id)),

    createTask(body, { createdBy = 'user' } = {}) {
      const data = validateCreate(body);
      const now = new Date().toISOString();
      const task = {
        id: String(nextId++),
        title: data.title,
        description: data.description,
        status: data.status ?? 'pending',
        priority: data.priority ?? 'medium',
        dueDate: data.dueDate ?? null,
        createdBy,
        createdAt: now,
        updatedAt: now,
      };
      tasks.set(task.id, task);
      return copy(task);
    },

    updateTask(id, body) {
      const task = find(id);
      Object.assign(task, validateUpdate(body), { updatedAt: new Date().toISOString() });
      return copy(task);
    },

    deleteTask(id) {
      const task = find(id);
      tasks.delete(task.id);
      return copy(task);
    },
  };
}
