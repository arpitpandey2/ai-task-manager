import { useRef, useState } from 'react';
import { newKey } from '../api/client.js';
import { PRIORITY_LABELS, STATUS_LABELS } from '../utils/tasks.js';
import { ErrorBanner } from './ErrorBanner.jsx';

const BLANK = { title: '', description: '', status: 'pending', priority: 'medium', dueDate: '' };

function validate(values) {
  const errors = {};
  if (!values.title.trim()) errors.title = 'Enter a title.';
  else if (values.title.trim().length > 120) errors.title = 'Keep the title to 120 characters or fewer.';
  if (!values.description.trim()) errors.description = 'Enter a description.';
  else if (values.description.trim().length > 2000) errors.description = 'Keep the description to 2000 characters or fewer.';
  return errors;
}

const Field = ({ label, name, error, children }) => (
  <div className="field">
    <label htmlFor={name}>{label}</label>
    {children}
    {error && <p className="field-error" id={`${name}-error`}>{error}</p>}
  </div>
);

// Used for both create and edit. `onSave` receives the values and a request key.
export function TaskForm({ task, onSave, onCancel }) {
  const [values, setValues] = useState(() => (task
    ? { title: task.title, description: task.description, status: task.status, priority: task.priority, dueDate: task.dueDate ?? '' }
    : BLANK));
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState(null);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const attempt = useRef({ body: null, key: null });

  const bind = (name) => ({
    id: name,
    value: values[name],
    onChange: (e) => { setValues({ ...values, [name]: e.target.value }); setErrors({ ...errors, [name]: undefined }); },
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
  });

  async function submit(event) {
    event.preventDefault();
    if (inFlight.current) return;
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length) return document.getElementById(Object.keys(found)[0]).focus();

    // The same values keep the same key, so pressing save again after a lost response is safe.
    const body = JSON.stringify(values);
    if (attempt.current.body !== body) attempt.current = { body, key: newKey() };

    inFlight.current = true;
    setSaving(true);
    setFailure(null);
    try {
      await onSave({ ...values, dueDate: values.dueDate || null }, attempt.current.key);
    } catch (error) {
      setFailure(error.message);
      setErrors(Object.fromEntries((error.details || []).map((d) => [d.field, d.message])));
      setSaving(false);
    } finally {
      inFlight.current = false;
    }
  }

  const select = (labels) => Object.entries(labels).map(([value, text]) => <option key={value} value={value}>{text}</option>);
  return (
    <form onSubmit={submit} noValidate>
      {failure && <ErrorBanner message={failure} />}
      <Field label="Title" name="title" error={errors.title}><input {...bind('title')} autoFocus placeholder="Fix login page crash on Safari" /></Field>
      <Field label="Description" name="description" error={errors.description}><textarea {...bind('description')} rows={4} /></Field>
      <div className="field-row">
        <Field label="Status" name="status" error={errors.status}><select {...bind('status')}>{select(STATUS_LABELS)}</select></Field>
        <Field label="Priority" name="priority" error={errors.priority}><select {...bind('priority')}>{select(PRIORITY_LABELS)}</select></Field>
        <Field label="Due date (optional)" name="dueDate" error={errors.dueDate}><input type="date" {...bind('dueDate')} /></Field>
      </div>
      <div className="modal-actions">
        <button type="button" className="button quiet" onClick={onCancel}>Cancel</button>
        <button className="button primary" disabled={saving}>{saving ? 'Saving…' : task ? 'Save changes' : 'Create task'}</button>
      </div>
    </form>
  );
}
