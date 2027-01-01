// Controllers translate between HTTP and the service. They hold no business rules.
export const createTaskController = (taskService, idempotency) => ({
  list: (req, res) => {
    const tasks = taskService.listTasks(req.query);
    res.json({ tasks, total: tasks.length });
  },
  get: (req, res) => res.json(taskService.getTask(req.params.id)),
  create: async (req, res) => {
    const { result, replayed } = await idempotency.run(req.get('Idempotency-Key'), req.body, () =>
      taskService.createTask(req.body, { createdBy: 'user' }),
    );
    if (replayed) res.set('Idempotent-Replay', 'true');
    res.status(201).json(result);
  },
  update: (req, res) => res.json(taskService.updateTask(req.params.id, req.body)),
  remove: (req, res) => res.json({ deleted: taskService.deleteTask(req.params.id) }),
});
