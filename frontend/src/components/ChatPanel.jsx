import { useEffect, useRef, useState } from 'react';
import { useAssistant } from '../hooks/useAssistant.js';
import { ChatMessage } from './ChatMessage.jsx';

const EXAMPLES = [
  'Show my high priority tasks due this week',
  'What does medium priority mean here?',
  'Create a task to fix the login bug and tell me what priority it should be',
];

export function ChatPanel({ open, onClose, onTasksChanged }) {
  const { messages, busy, send, answerPending, retry } = useAssistant(onTasksChanged);
  const [text, setText] = useState('');
  const log = useRef(null);
  useEffect(() => { log.current.scrollTop = log.current.scrollHeight; }, [messages, busy]);

  const submit = (event) => {
    event.preventDefault();
    if (busy || !text.trim()) return;
    send(text);
    setText('');
  };

  return (
    <aside className={`chat ${open ? 'open' : ''}`} aria-label="Assistant">
      <header>
        <h2>Assistant</h2>
        <button className="button quiet chat-close" onClick={onClose}>Close</button>
      </header>

      <div className="chat-log" ref={log} role="log" aria-live="polite">
        {!messages.length && (
          <div className="chat-intro">
            <p>Ask about your tasks or how the team works. Answers show where they came from.</p>
            {EXAMPLES.map((example) => <button key={example} className="example" onClick={() => send(example)}>{example}</button>)}
          </div>
        )}
        {messages.map((message) => (
          <ChatMessage key={message.id} message={message} busy={busy} onRetry={() => retry(message)}
            onAnswer={(confirm) => answerPending(message.id, message.reply.pendingAction.id, confirm)} />
        ))}
        {busy && <p className="thinking" role="status">Working on it…</p>}
      </div>

      <form onSubmit={submit}>
        <label htmlFor="chat-input" className="visually-hidden">Message</label>
        <input id="chat-input" value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} placeholder="Ask or tell the assistant" autoComplete="off" />
        <button className="button primary" disabled={busy || !text.trim()}>Send</button>
      </form>
    </aside>
  );
}
