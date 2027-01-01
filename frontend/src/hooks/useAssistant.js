import { useRef, useState } from 'react';
import { sendChat } from '../api/assistant.js';
import { newKey } from '../api/client.js';

// Holds the conversation. `onTasksChanged` runs when a reply says that it changed a task.
export function useAssistant(onTasksChanged) {
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false); // a ref changes at once, so a fast double click is caught

  const add = (message) => setMessages((all) => [...all, { id: newKey(), ...message }]);

  async function submit(payload, key = newKey()) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const reply = await sendChat(payload, key);
      add({ role: 'assistant', reply });
      if (reply.tasksChanged) onTasksChanged();
    } catch (error) {
      // Keep the payload and its key: "Try again" repeats the same request, not a new one.
      add({ role: 'error', text: error.message, retry: { payload, key } });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const send = (text) => {
    if (inFlight.current || !text.trim()) return;
    add({ role: 'user', text: text.trim() });
    submit({ message: text.trim() });
  };
  const answerPending = (messageId, pendingActionId, confirm) => {
    if (inFlight.current) return;
    setMessages((all) => all.map((m) => (m.id === messageId ? { ...m, settled: true } : m)));
    submit({ confirm, pendingActionId });
  };
  const retry = (message) => {
    if (inFlight.current) return;
    setMessages((all) => all.filter((m) => m.id !== message.id));
    submit(message.retry.payload, message.retry.key);
  };
  return { messages, busy, send, answerPending, retry };
}
