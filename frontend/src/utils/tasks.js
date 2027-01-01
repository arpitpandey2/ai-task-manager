export const STATUS_LABELS = { pending: 'Pending', in_progress: 'In progress', completed: 'Completed' };
export const PRIORITY_LABELS = { low: 'Low', medium: 'Medium', high: 'High' };
const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };

const localToday = () => new Intl.DateTimeFormat('en-CA').format(new Date());
export const isOverdue = (task) => Boolean(task.dueDate && task.status !== 'completed' && task.dueDate < localToday());
export const isDueToday = (task) => task.dueDate === localToday() && task.status !== 'completed';

// Due dates have no time, so they are formatted as UTC to stop them shifting by a day.
export const dateParts = (isoDate) => {
  const date = new Date(`${isoDate}T00:00:00Z`);
  const part = (options) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }).format(date);
  return { day: part({ day: 'numeric' }), month: part({ month: 'short' }), full: part({ day: 'numeric', month: 'short', year: 'numeric' }) };
};
export const formatTimestamp = (iso) => new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
export const formatDay = (iso) => new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(new Date(iso));

const SORTS = {
  // Tasks without a due date go last.
  due: (a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'),
  priority: (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority],
  created: (a, b) => b.createdAt.localeCompare(a.createdAt) || Number(b.id) - Number(a.id),
};
export const sortTasks = (tasks, by) => [...tasks].sort((a, b) => SORTS[by](a, b) || Number(a.id) - Number(b.id));
