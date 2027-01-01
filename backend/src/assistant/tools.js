import { AppError } from '../utils/errors.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Every tool is a thin wrapper around the task service. There is no task logic here.
export function createTools({ taskService, forceToolFailure }) {
  const registry = {
    list_tasks: { type: 'read', run: (args) => taskService.listTasks(args) },
    get_task: { type: 'read', run: ({ id }) => taskService.getTask(id) },
    create_task: { type: 'write', run: (args) => taskService.createTask(args, { createdBy: 'assistant' }) },
    update_task: { type: 'write', run: ({ id, fields }) => taskService.updateTask(id, fields) },
    delete_task: { type: 'destructive', run: ({ id }) => taskService.deleteTask(id) },
  };

  // Runs a tool and returns a record of what happened. It never throws.
  async function execute(name, args) {
    const tool = registry[name];
    if (!tool) return { name, arguments: args, status: 'error', error: { code: 'UNKNOWN_TOOL', message: `There is no tool called ${name}.` } };

    // Only reads are retried. A write that failed halfway may already have happened.
    const attempts = tool.type === 'read' ? 2 : 1;
    for (let attempt = 1; ; attempt++) {
      try {
        if (forceToolFailure === 'true' || forceToolFailure === name) {
          throw new AppError(503, 'TOOL_UNAVAILABLE', 'The task service is not responding.');
        }
        return { name, arguments: args, status: 'ok', result: await tool.run(args) };
      } catch (error) {
        const known = error instanceof AppError;
        const retryable = !known || error.status >= 500;
        if (retryable && attempt < attempts) { await sleep(100 * attempt); continue; }
        return {
          name, arguments: args, status: 'error',
          error: { code: known ? error.code : 'TOOL_FAILED', message: known ? error.message : 'The tool failed unexpectedly.', retryable },
        };
      }
    }
  }

  return { execute, has: (name) => Object.hasOwn(registry, name) };
}
