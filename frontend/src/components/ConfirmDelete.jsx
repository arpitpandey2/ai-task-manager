import { useState } from 'react';
import { ErrorBanner } from './ErrorBanner.jsx';

export function ConfirmDelete({ onConfirm, onCancel }) {
  const [state, setState] = useState({ busy: false, error: null });
  const confirm = async () => {
    setState({ busy: true, error: null });
    try { await onConfirm(); } catch (error) { setState({ busy: false, error: error.message }); }
  };
  return (
    <>
      {state.error && <ErrorBanner message={state.error} />}
      <p>Deleted tasks can't be restored. If the work is finished, mark the task completed instead.</p>
      <div className="modal-actions">
        <button className="button quiet" onClick={onCancel}>Cancel</button>
        <button className="button destructive" disabled={state.busy} onClick={confirm}>{state.busy ? 'Deleting…' : 'Delete task'}</button>
      </div>
    </>
  );
}
