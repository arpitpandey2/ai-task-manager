import { validationError } from '../utils/errors.js';
import { isValidDate } from '../utils/dates.js';

export const STATUSES = ['pending', 'in_progress', 'completed'];
export const PRIORITIES = ['low', 'medium', 'high'];
const FIELDS = ['title', 'description', 'status', 'priority', 'dueDate'];
const MAX_LENGTH = { title: 120, description: 2000 };

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function checkFields(body, { requireText }) {
  if (!isObject(body)) throw validationError([{ field: 'body', message: 'The request body must be a JSON object.' }]);

  const errors = [];
  const clean = {};
  const fail = (field, message) => errors.push({ field, message });

  for (const key of Object.keys(body)) {
    if (!FIELDS.includes(key)) fail(key, `Unknown field "${key}".`);
  }

  for (const field of ['title', 'description']) {
    const value = body[field];
    if (value === undefined && !requireText) continue;
    if (typeof value !== 'string' || !value.trim()) fail(field, `${field} is required.`);
    else if (value.trim().length > MAX_LENGTH[field]) fail(field, `${field} must be ${MAX_LENGTH[field]} characters or fewer.`);
    else clean[field] = value.trim();
  }

  if (body.status !== undefined) {
    if (STATUSES.includes(body.status)) clean.status = body.status;
    else fail('status', `status must be one of: ${STATUSES.join(', ')}.`);
  }
  if (body.priority !== undefined) {
    if (PRIORITIES.includes(body.priority)) clean.priority = body.priority;
    else fail('priority', `priority must be one of: ${PRIORITIES.join(', ')}.`);
  }
  if (body.dueDate !== undefined) {
    if (body.dueDate === null || body.dueDate === '') clean.dueDate = null;
    else if (isValidDate(body.dueDate)) clean.dueDate = body.dueDate;
    else fail('dueDate', 'dueDate must be a real date in YYYY-MM-DD format.');
  }

  if (errors.length) throw validationError(errors);
  return clean;
}

export const validateCreate = (body) => checkFields(body, { requireText: true });

export function validateUpdate(body) {
  const clean = checkFields(body, { requireText: false });
  if (!Object.keys(clean).length) {
    throw validationError([{ field: 'body', message: `Send at least one field to change: ${FIELDS.join(', ')}.` }]);
  }
  return clean;
}

export function validateFilters({ status, priority, q, dueBefore, overdue } = {}) {
  const errors = [];
  if (status && !STATUSES.includes(status)) errors.push({ field: 'status', message: `status must be one of: ${STATUSES.join(', ')}.` });
  if (priority && !PRIORITIES.includes(priority)) errors.push({ field: 'priority', message: `priority must be one of: ${PRIORITIES.join(', ')}.` });
  if (dueBefore && !isValidDate(dueBefore)) errors.push({ field: 'dueBefore', message: 'dueBefore must be a real date in YYYY-MM-DD format.' });
  if (q && typeof q !== 'string') errors.push({ field: 'q', message: 'q must be text.' });
  if (errors.length) throw validationError(errors);
  return { status, priority, q: q?.trim(), dueBefore, overdue: overdue === true || overdue === 'true' };
}
