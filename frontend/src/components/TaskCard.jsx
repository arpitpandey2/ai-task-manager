import { dateParts, formatDay, isDueToday, isOverdue } from '../utils/tasks.js';
import { AssistantTag, PriorityTag, StatusTag } from './Tags.jsx';

function DueDate({ task }) {
  if (!task.dueDate) return <div className="due none">No due date</div>;
  const { day, month } = dateParts(task.dueDate);
  const note = isOverdue(task) ? 'Overdue' : isDueToday(task) ? 'Today' : null;
  return (
    <time className={`due ${note ? note.toLowerCase() : ''}`} dateTime={task.dueDate} aria-label={`Due ${day} ${month}${note ? `, ${note}` : ''}`}>
      <strong>{day}</strong><span>{month}</span>{note && <em>{note}</em>}
    </time>
  );
}

export function TaskCard({ task, onOpen }) {
  return (
    <li className={`task ${task.status}`}>
      <DueDate task={task} />
      <div className="task-body">
        <button className="task-title" onClick={() => onOpen('view', task)}>{task.title}</button>
        <p>{task.description}</p>
        <div className="task-meta">
          <StatusTag status={task.status} />
          <PriorityTag priority={task.priority} />
          {task.createdBy === 'assistant' && <AssistantTag />}
          <span className="muted">#{task.id}, created {formatDay(task.createdAt)}</span>
        </div>
      </div>
      <div className="task-actions">
        <button className="button quiet" onClick={() => onOpen('view', task)} aria-label={`View ${task.title}`}>View</button>
        <button className="button quiet" onClick={() => onOpen('edit', task)} aria-label={`Edit ${task.title}`}>Edit</button>
        <button className="button quiet danger" onClick={() => onOpen('delete', task)} aria-label={`Delete ${task.title}`}>Delete</button>
      </div>
    </li>
  );
}
