import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useBackHandler } from '../hooks/useBackHandler';

interface ModalProps {
    open: boolean;
    onClose: () => void;
    children: React.ReactNode;
    title?: string;
    label?: string;
    maxWidth?: string;
    showCloseButton?: boolean;
}

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)';

// Tab da la vuelta dentro de la ventana: no se escapa a lo que queda detrás.
const keepFocusInside = (event: KeyboardEvent, container: HTMLElement) => {
    const items = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE));
    const first = items[0];
    const last = items.at(-1);
    if (!first || !last) return event.preventDefault();
    const current = document.activeElement;
    if (event.shiftKey && (current === first || current === container)) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && current === last) {
        event.preventDefault();
        first.focus();
    }
};

const Modal: React.FC<ModalProps> = ({ open, onClose, children, title, label = 'Ventana', maxWidth = '500px', showCloseButton = true }) => {
    useEffect(() => {
        document.body.style.overflow = open ? 'hidden' : 'unset';
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [open]);

    const dialog = useRef<HTMLDivElement>(null);
    const close = useRef(onClose);
    useEffect(() => {
        close.current = onClose;
    });

    useBackHandler(open, onClose);

    // Depende solo de `open`: con onClose en las dependencias se robaría el foco en cada tecla.
    useEffect(() => {
        if (!open) return;
        const opener = document.activeElement as HTMLElement | null;
        dialog.current?.focus();
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') close.current();
            if (event.key === 'Tab' && dialog.current) keepFocusInside(event, dialog.current);
        };
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            opener?.focus();
        };
    }, [open]);

    if (!open) return null;

    // Cuelga del body: dentro de una pantalla animada, `position: fixed` se mide contra ella y la ventana queda fuera de la vista.
    return createPortal(
        <div className="modal" onClick={onClose}>
            <div
                ref={dialog}
                className="modal__panel"
                role="dialog"
                aria-modal="true"
                aria-label={title ?? label}
                tabIndex={-1}
                style={{ maxWidth }}
                onClick={(e) => e.stopPropagation()}
            >
                {showCloseButton && (
                    <button className="modal__close" aria-label="Cerrar" onClick={onClose}>
                        ×
                    </button>
                )}
                {title && (
                    <div className="modal__header">
                        <h2>{title}</h2>
                    </div>
                )}
                <div className={title ? 'modal__body' : 'modal__body modal__body--plain'}>{children}</div>
            </div>
        </div>,
        document.body
    );
};

export default Modal;
