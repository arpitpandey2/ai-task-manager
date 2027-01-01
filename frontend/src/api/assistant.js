import { request } from './client.js';

export const sendChat = ({ message = '', confirm = false, pendingActionId = null }, idempotencyKey) =>
  request('/api/assistant/chat', { method: 'POST', body: { message, confirm, pendingActionId }, idempotencyKey });
