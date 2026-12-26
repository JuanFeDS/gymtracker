import React from 'react';
import Modal from './Modal';
import Logo from './Logo';

interface WelcomeModalProps {
    open: boolean;
    onClose: () => void;
    username: string;
}

const STEPS = [
    { icon: '🍽️', text: 'Anota lo que comes: calculamos calorías y proteína.' },
    { icon: '⚖️', text: 'Pésate cada mañana, en ayunas, para ver la tendencia.' },
    { icon: '📱', text: 'Instala Root en tu celular desde el menú del navegador.' }
];

const WelcomeModal: React.FC<WelcomeModalProps> = ({ open, onClose, username }) => (
    <Modal open={open} onClose={onClose} maxWidth="440px" showCloseButton={false}>
        <div className="welcome">
            <Logo size={72} />
            <h1 className="welcome__title">Hola, {username}</h1>
            <p className="welcome__lead">Tu cuenta está lista. Para empezar:</p>
            <ul className="welcome__steps">
                {STEPS.map((step) => (
                    <li key={step.text}>
                        <span className="welcome__icon" aria-hidden="true">
                            {step.icon}
                        </span>
                        <span>{step.text}</span>
                    </li>
                ))}
            </ul>
            <button className="btn-main welcome__cta" onClick={onClose}>
                Empezar
            </button>
        </div>
    </Modal>
);

export default WelcomeModal;
