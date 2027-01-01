import { useEffect, useRef } from 'react';

// The native <dialog> gives focus trapping, Escape to close and focus return for free.
export function TaskModal({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby="modal-title"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <div className="modal-inner">
        <header><h2 id="modal-title">{title}</h2><button className="button quiet" onClick={onClose}>Close</button></header>
        {children}
      </div>
    </dialog>
  );
}
