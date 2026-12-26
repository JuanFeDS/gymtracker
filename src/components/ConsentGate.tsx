import { useState } from 'react';
import { acceptTerms, PRIVACY_URL } from '../services/consentService';

interface ConsentGateProps {
    onAccepted: () => void;
    onLogout: () => void;
}

// Las cuentas creadas antes de la política la aceptan una vez al entrar.
const ConsentGate: React.FC<ConsentGateProps> = ({ onAccepted, onLogout }) => {
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const accept = async () => {
        setSaving(true);
        const result = await acceptTerms();
        if (result.success) return onAccepted();
        setSaving(false);
        setError(result.error ?? '');
    };

    return (
        <main className="consent-gate">
            <h1>Antes de seguir</h1>
            <p>
                Root guarda lo que registras, incluidos datos de salud y estado de ánimo. Lee la{' '}
                <a href={PRIVACY_URL} target="_blank" rel="noreferrer">
                    política de privacidad
                </a>
                .
            </p>
            {error && <p className="notice notice--error">{error}</p>}
            <button type="button" className="btn-main" disabled={saving} onClick={() => void accept()}>
                Soy mayor de 18 y autorizo
            </button>
            <button type="button" className="btn-text" onClick={onLogout}>
                Cerrar sesión
            </button>
        </main>
    );
};

export default ConsentGate;
