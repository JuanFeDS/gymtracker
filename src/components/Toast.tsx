import React, { useEffect } from 'react';

export type ToastType = 'success' | 'error' | 'info';

interface ToastProps {
    message: string;
    type: ToastType;
    onClose: () => void;
}

const ICON: Record<ToastType, string> = { success: '✓', error: '✕', info: 'ℹ' };

const Toast: React.FC<ToastProps> = ({ message, type, onClose }) => {
    useEffect(() => {
        const timer = setTimeout(onClose, 4000);
        return () => clearTimeout(timer);
    }, [onClose]);

    return (
        <div className={`toast toast--${type}`} role={type === 'error' ? 'alert' : 'status'} onClick={onClose}>
            <div className="toast__icon" aria-hidden="true">
                {ICON[type]}
            </div>
            <div className="toast__message">{message}</div>
            <button
                className="toast__close"
                aria-label="Cerrar aviso"
                onClick={(e) => {
                    e.stopPropagation();
                    onClose();
                }}
            >
                ×
            </button>
        </div>
    );
};

export default Toast;
