import { PRIORITY_LABELS, STATUS_LABELS } from '../utils/tasks.js';

export const StatusTag = ({ status }) => <span className={`status ${status}`}>{STATUS_LABELS[status]}</span>;

// Bars as well as a word, so priority never depends on colour alone.
export const PriorityTag = ({ priority }) => (
  <span className={`priority ${priority}`}>
    <span className="bars" aria-hidden="true"><i /><i /><i /></span>{PRIORITY_LABELS[priority]} priority
  </span>
);
export const AssistantTag = () => <span className="by-assistant">Created by assistant</span>;
