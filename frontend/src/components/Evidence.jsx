// Chips open to show the exact policy text the answer relied on.
export const Evidence = ({ items }) => items.length > 0 && (
  <div className="chips" aria-label="Sources">
    {items.map((item) => (
      <details key={item.documentId} className="chip">
        <summary>{item.title} <span>{item.score.toFixed(2)}</span></summary>
        <p>{item.snippet}</p>
      </details>
    ))}
  </div>
);

const OUTCOMES = { ok: 'done', error: 'failed', pending_confirmation: 'waiting for you' };
export const ToolCalls = ({ calls }) => calls.length > 0 && (
  <ul className="tool-calls" aria-label="Tools used">
    {calls.map((call, i) => (
      <li key={i} className={call.status}>
        <details>
          <summary><code>{call.name}</code> {OUTCOMES[call.status]}</summary>
          <pre>{JSON.stringify(call.arguments, null, 1)}{call.error && `\n${call.error.code}: ${call.error.message}`}</pre>
        </details>
      </li>
    ))}
  </ul>
);
