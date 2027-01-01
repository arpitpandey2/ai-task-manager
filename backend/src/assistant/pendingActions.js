import { randomUUID } from 'node:crypto';

// Destructive actions wait here until the user confirms that exact action by its id.
// The arguments are fixed when the action is created, so a confirmation cannot be
// pointed at a different task.
export function createPendingActions({ ttlMs }) {
  const actions = new Map();
  return {
    create(tool, args, summary) {
      for (const [id, a] of actions) if (a.expiresAt <= Date.now()) actions.delete(id);
      const action = { id: randomUUID(), tool, args, summary, state: 'pending', expiresAt: Date.now() + ttlMs };
      actions.set(action.id, action);
      return action;
    },
    get(id) {
      const action = actions.get(id);
      return action && action.expiresAt > Date.now() ? action : null;
    },
  };
}
