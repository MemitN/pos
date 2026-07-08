import React, { createContext, useCallback, useContext, useRef, useState } from 'react';

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null); // { message, options, resolve }
  const resolveRef = useRef(null);

  const confirm = useCallback((message, options = {}) => {
    return new Promise((resolve) => {
      resolveRef.current = resolve;
      setState({ message, options });
    });
  }, []);

  const close = (result) => {
    if (resolveRef.current) resolveRef.current(result);
    resolveRef.current = null;
    setState(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state && (
        <div className="modal-overlay" onClick={() => close(false)}>
          <div className="confirm-modal" onClick={(e) => e.stopPropagation()}>
            <div className={`confirm-icon confirm-icon-${state.options.danger ? 'danger' : 'default'}`}>
              <i className={`fa-solid ${state.options.icon || (state.options.danger ? 'fa-triangle-exclamation' : 'fa-circle-question')}`} />
            </div>
            {state.options.title && <h3 className="confirm-title">{state.options.title}</h3>}
            <p className="confirm-message">{state.message}</p>
            <div className="confirm-actions">
              <button className="btn btn-outline" onClick={() => close(false)}>
                <i className="fa-solid fa-xmark" /> {state.options.cancelLabel || 'Cancel'}
              </button>
              <button
                className={`btn ${state.options.danger ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => close(true)}
              >
                <i className="fa-solid fa-check" /> {state.options.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used within ConfirmProvider');
  return ctx;
}
