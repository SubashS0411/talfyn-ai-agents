import React, { useState, useEffect } from 'react';
import { CheckCircle2, XCircle, X } from 'lucide-react';
import './Toast.css';

export const ToastContainer = () => {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const handleToast = (e) => {
      const { type, message, reason } = e.detail;
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, type, message, reason }]);

      // Auto dismiss after 5 seconds
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    };

    window.addEventListener('talfyn-toast', handleToast);
    return () => window.removeEventListener('talfyn-toast', handleToast);
  }, []);

  const dismiss = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  if (toasts.length === 0) return null;

  return (
    <div className="toast-container">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast-${toast.type}`}>
          <div className="toast-icon">
            {toast.type === 'success' ? <CheckCircle2 size={24} /> : <XCircle size={24} />}
          </div>
          <div className="toast-content">
            <h4 className="toast-title">{toast.message}</h4>
            {toast.reason && <p className="toast-reason">{toast.reason}</p>}
          </div>
          <button className="toast-close" onClick={() => dismiss(toast.id)}>
            <X size={18} />
          </button>
        </div>
      ))}
    </div>
  );
};

// Global helper function to trigger toasts easily from anywhere
export const showToast = (type, message, reason = '') => {
  const event = new CustomEvent('talfyn-toast', {
    detail: { type, message, reason },
  });
  window.dispatchEvent(event);
};
