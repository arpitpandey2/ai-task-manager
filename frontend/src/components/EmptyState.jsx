export const EmptyState = ({ title, text, action, onAction }) => (
  <div className="empty">
    <h2>{title}</h2>
    {text && <p>{text}</p>}
    <button className="button" onClick={onAction}>{action}</button>
  </div>
);
