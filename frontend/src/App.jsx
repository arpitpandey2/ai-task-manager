import { useCallback, useState } from 'react';
import { useTasks } from './hooks/useTasks.js';
import { useDebounce } from './hooks/useDebounce.js';
import { useTheme } from './hooks/useTheme.js';
import { FilterBar } from './components/FilterBar.jsx';
import { TaskList } from './components/TaskList.jsx';
import { TaskDialogs } from './components/TaskDialogs.jsx';
import { ChatPanel } from './components/ChatPanel.jsx';

const NO_FILTERS = { q: '', status: '', priority: '' };

export default function App() {
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sort, setSort] = useState('due');
  const [dialog, setDialog] = useState(null); // { type: 'create' | 'view' | 'edit' | 'delete', task }
  const [chatOpen, setChatOpen] = useState(false); // only matters on small screens
  const [theme, toggleTheme] = useTheme();

  const q = useDebounce(filters.q.trim());
  const taskStore = useTasks({ status: filters.status, priority: filters.priority, q });
  const filtered = Boolean(filters.q || filters.status || filters.priority);
  const close = useCallback(() => setDialog(null), []);

  return (
    <div className="app">
      <main className="board">
        <header className="topbar">
          <h1>Team tasks</h1>
          <div className="topbar-actions">
            <button className="button quiet" onClick={toggleTheme}>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</button>
            <button className="button quiet chat-toggle" onClick={() => setChatOpen(true)}>Assistant</button>
            <button className="button primary" onClick={() => setDialog({ type: 'create' })}>New task</button>
          </div>
        </header>

        <FilterBar filters={filters} onChange={setFilters} sort={sort} onSort={setSort} />
        <TaskList
          store={taskStore}
          sort={sort}
          filterKey={`${q}|${filters.status}|${filters.priority}|${sort}`}
          filtered={filtered}
          onClear={() => setFilters(NO_FILTERS)}
          onOpen={(type, task) => setDialog({ type, task })}
        />
      </main>

      <ChatPanel open={chatOpen} onClose={() => setChatOpen(false)} onTasksChanged={taskStore.refresh} />
      <TaskDialogs dialog={dialog} setDialog={setDialog} onClose={close} store={taskStore} />
    </div>
  );
}
