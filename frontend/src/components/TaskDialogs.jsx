import { TaskModal } from './TaskModal.jsx';
import { TaskForm } from './TaskForm.jsx';
import { TaskDetails } from './TaskDetails.jsx';
import { ConfirmDelete } from './ConfirmDelete.jsx';

// Chooses what the modal shows: create, view, edit or delete.
export function TaskDialogs({ dialog, setDialog, onClose, store }) {
  if (!dialog) return null;
  const { type, task } = dialog;
  const go = (next) => () => setDialog({ type: next, task });
  const views = {
    create: ['New task', <TaskForm onCancel={onClose} onSave={async (values, key) => { await store.create(values, key); onClose(); }} />],
    edit: ['Edit task', <TaskForm task={task} onCancel={onClose} onSave={async (values) => { await store.update(task.id, values); onClose(); }} />],
    view: [task?.title, <TaskDetails task={task} onEdit={go('edit')} onDelete={go('delete')} />],
    delete: [`Delete "${task?.title}"?`, <ConfirmDelete onCancel={onClose} onConfirm={async () => { await store.remove(task.id); onClose(); }} />],
  };
  const [title, content] = views[type];
  return <TaskModal key={type} title={title} onClose={onClose}>{content}</TaskModal>;
}
