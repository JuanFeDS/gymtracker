import React from 'react';
import Modal from './Modal';

interface ConfirmDialogProps {
    open: boolean;
    onClose: () => void;
    onConfirm: () => void;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    danger?: boolean;
}

const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
    open,
    onClose,
    onConfirm,
    title,
    message,
    confirmText = 'Confirmar',
    cancelText = 'Cancelar',
    danger = false
}) => (
    <Modal open={open} onClose={onClose} label={title} maxWidth="450px" showCloseButton={false}>
        <div className="confirm">
            <div className="confirm__icon" aria-hidden="true">
                {danger ? '⚠️' : '❓'}
            </div>
            <h2 className="confirm__title">{title}</h2>
            <p className="confirm__message">{message}</p>
            <div className="confirm__actions">
                <button className="confirm__button" onClick={onClose}>
                    {cancelText}
                </button>
                <button
                    className={danger ? 'confirm__button confirm__button--danger' : 'confirm__button confirm__button--accept'}
                    onClick={() => {
                        onConfirm();
                        onClose();
                    }}
                >
                    {confirmText}
                </button>
            </div>
        </div>
    </Modal>
);

export default ConfirmDialog;
