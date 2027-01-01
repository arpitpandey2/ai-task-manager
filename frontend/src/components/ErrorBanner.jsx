export const ErrorBanner = ({ message, onRetry }) => (
  <div className="error-banner" role="alert">
    <p>{message}</p>
    {onRetry && <button className="button" onClick={onRetry}>Try again</button>}
  </div>
);
