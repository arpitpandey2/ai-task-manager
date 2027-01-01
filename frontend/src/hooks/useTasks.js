import { useCallback, useEffect, useRef, useState } from 'react';
import * as api from '../api/tasks.js';

// Owns the task list. Every change ends with refresh(), so the list always shows server data.
export function useTasks({ status, priority, q }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const ticket = ++latest.current;
    try {
      const result = await api.listTasks({ status, priority, q });
      if (ticket !== latest.current) return; // a newer request has replaced this one
      setTasks(result);
      setError(null);
    } catch (err) {
      if (ticket === latest.current) setError(err.message);
    } finally {
      if (ticket === latest.current) setLoading(false);
    }
  }, [status, priority, q]);

  useEffect(() => { refresh(); }, [refresh]);

  const create = async (task, key) => { await api.createTask(task, key); await refresh(); };
  const update = async (id, fields) => { await api.updateTask(id, fields); await refresh(); };
  const remove = async (id) => { await api.deleteTask(id); await refresh(); };
  const retry = () => { setLoading(true); refresh(); };
  return { tasks, loading, error, refresh, retry, create, update, remove };
}
