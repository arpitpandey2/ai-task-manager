import { useEffect, useState } from 'react';
import { sortTasks } from '../utils/tasks.js';
import { TaskCard } from './TaskCard.jsx';
import { EmptyState } from './EmptyState.jsx';
import { ErrorBanner } from './ErrorBanner.jsx';

const PAGE_SIZE = 8;

export function TaskList({ store, sort, filterKey, filtered, onClear, onOpen }) {
  const { tasks, loading, error, retry } = store;
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [filterKey]);

  if (loading) {
    return (
      <div className="tasks" role="status" aria-label="Loading tasks">
        {[1, 2, 3, 4].map((n) => <div key={n} className="skeleton" />)}
      </div>
    );
  }

  const pages = Math.max(1, Math.ceil(tasks.length / PAGE_SIZE));
  const current = Math.min(page, pages); // deleting the last task on a page moves you back
  const visible = sortTasks(tasks, sort).slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  return (
    <>
      {error && <ErrorBanner message={error} onRetry={retry} />}
      {!error && !tasks.length && (filtered
        ? <EmptyState title="No tasks match these filters" action="Clear filters" onAction={onClear} />
        : <EmptyState title="No tasks yet" text="Create one here, or ask the assistant to do it." action="New task" onAction={() => onOpen('create')} />)}
      <ul className="tasks">
        {visible.map((task) => <TaskCard key={task.id} task={task} onOpen={onOpen} />)}
      </ul>
      {pages > 1 && (
        <nav className="pager" aria-label="Pages">
          <button className="button quiet" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</button>
          <span>Page {current} of {pages}</span>
          <button className="button quiet" disabled={current === pages} onClick={() => setPage(current + 1)}>Next</button>
        </nav>
      )}
    </>
  );
}
