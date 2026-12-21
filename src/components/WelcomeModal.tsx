import React from 'react';
import Modal from './Modal';
import Logo from './Logo';

interface WelcomeModalProps {
    open: boolean;
    onClose: () => void;
    username: string;
}

const STEPS = [
    'Anota lo que comes: calculamos calorías y proteína.',
    'Pésate cada mañana, en ayunas, para ver la tendencia.',
    'Instala Root en tu celular desde el menú del navegador.'
];

const WelcomeModal: React.FC<WelcomeModalProps> = ({ open, onClose, username }) => (
    <Modal open={open} onClose={onClose} maxWidth="440px" showCloseButton={false}>
        <div className="welcome">
            <Logo size={72} />
            <h1 className="welcome__title">Hola, {username}</h1>
            <p className="welcome__lead">Tu cuenta está lista. Para empezar:</p>
            <ul className="welcome__steps">
                {STEPS.map((step) => (
                    <li key={step}>{step}</li>
                ))}
            </ul>
            <button className="btn-main welcome__cta" onClick={onClose}>Empezar</button>
        </div>
    </Modal>
);

export default WelcomeModal;
