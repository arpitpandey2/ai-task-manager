import { ErrorBanner } from './ErrorBanner.jsx';
import { Evidence, ToolCalls } from './Evidence.jsx';

export function ChatMessage({ message, busy, onAnswer, onRetry }) {
  if (message.role === 'user') return <p className="bubble user">{message.text}</p>;
  if (message.role === 'error') return <ErrorBanner message={message.text} onRetry={busy ? undefined : onRetry} />;

  const { reply, settled } = message;
  return (
    <div className="bubble assistant">
      <p>{reply.answer}</p>
      {reply.needsConfirmation && !settled && (
        <div className="confirm">
          <button className="button destructive" disabled={busy} onClick={() => onAnswer(true)}>Confirm</button>
          <button className="button" disabled={busy} onClick={() => onAnswer(false)}>Cancel</button>
        </div>
      )}
      <Evidence items={reply.evidence} />
      <ToolCalls calls={reply.toolCalls} />
      {reply.llmUnavailable && <p className="muted">The language model was unavailable, so this reply used built-in rules.</p>}
    </div>
  );
}
