import { request } from './client.js';

export const listTasks = (filters = {}) => {
  const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  return request(`/api/tasks${params.size ? `?${params}` : ''}`).then((data) => data.tasks);
};
export const createTask = (task, idempotencyKey) => request('/api/tasks', { method: 'POST', body: task, idempotencyKey });
export const updateTask = (id, fields) => request(`/api/tasks/${id}`, { method: 'PUT', body: fields });
export const deleteTask = (id) => request(`/api/tasks/${id}`, { method: 'DELETE' });
