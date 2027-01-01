import { dateParts, formatTimestamp, isOverdue } from '../utils/tasks.js';
import { PriorityTag, StatusTag } from './Tags.jsx';

export const TaskDetails = ({ task, onEdit, onDelete }) => (
  <>
    <p className="details-text">{task.description}</p>
    <dl className="details">
      <dt>Status</dt><dd><StatusTag status={task.status} /></dd>
      <dt>Priority</dt><dd><PriorityTag priority={task.priority} /></dd>
      <dt>Due</dt><dd>{task.dueDate ? dateParts(task.dueDate).full : 'No due date'}{isOverdue(task) && <strong className="overdue-text"> Overdue</strong>}</dd>
      <dt>Created by</dt><dd>{task.createdBy === 'assistant' ? 'Assistant' : 'User'}</dd>
      <dt>Created</dt><dd>{formatTimestamp(task.createdAt)}</dd>
      <dt>Last updated</dt><dd>{formatTimestamp(task.updatedAt)}</dd>
      <dt>Task id</dt><dd>{task.id}</dd>
    </dl>
    <div className="modal-actions">
      <button className="button quiet danger" onClick={onDelete}>Delete</button>
      <button className="button primary" onClick={onEdit}>Edit task</button>
    </div>
  </>
);
