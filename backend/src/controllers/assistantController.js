import { AppError } from '../utils/errors.js';

const MAX_MESSAGE = 1000;

function parseBody(body) {
  const { message = '', confirm = false, pendingActionId = null } = body ?? {};
  const bad = (text) => new AppError(400, 'VALIDATION_ERROR', text);
  if (typeof message !== 'string') throw bad('message must be text.');
  if (typeof confirm !== 'boolean') throw bad('confirm must be true or false.');
  if (pendingActionId !== null && typeof pendingActionId !== 'string') throw bad('pendingActionId must be text or null.');
  if (confirm && !pendingActionId) throw bad('confirm needs the pendingActionId of the action you are confirming.');
  if (!pendingActionId && !message.trim()) throw new AppError(400, 'EMPTY_MESSAGE', 'Type a question or a request first.');
  if (message.length > MAX_MESSAGE) throw bad(`message must be ${MAX_MESSAGE} characters or fewer.`);
  return { message: message.trim(), confirm, pendingActionId };
}

export const createAssistantController = (assistantService, idempotency) => ({
  chat: async (req, res) => {
    const input = parseBody(req.body);
    const key = req.get('Idempotency-Key') || req.body.requestId;
    const { result, replayed } = await idempotency.run(key, input, () => assistantService.handle(input), {
      // If a tool was down and nothing was written, forget the key so a retry really retries.
      keep: (response) => response.tasksChanged || !response.retryable,
    });
    res.json({ ...result, replayed });
  },
});
