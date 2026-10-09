import { useState } from 'react';
import type { ServiceResult } from '../types/service';
import { isStrongPassword } from '../services/authService';

interface ResetPasswordViewProps {
    onSubmit: (newPassword: string) => Promise<ServiceResult<null>>;
}

const ResetPasswordView: React.FC<ResetPasswordViewProps> = ({ onSubmit }) => {
    const [password, setPassword] = useState('');
    const [confirmation, setConfirmation] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const matches = password === confirmation;
    const isValid = isStrongPassword(password) && matches;

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!isValid) return;
        setSaving(true);
        setError(null);
        const result = await onSubmit(password);
        setSaving(false);
        if (!result.success) setError(result.error ?? 'No se pudo cambiar la contraseña.');
    };

    return (
        <div className="onboarding-shell">
            <div className="onboarding-card">
                <header>
                    <h2>Crea tu nueva contraseña</h2>
                    <p>Elige una contraseña nueva para tu cuenta.</p>
                </header>
                <form className="onboarding-form" onSubmit={handleSubmit}>
                    <label>
                        <span>Nueva contraseña</span>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            autoComplete="new-password"
                        />
                        {!password || isStrongPassword(password) ? (
                            <small>Mínimo 8 caracteres, con letras y números.</small>
                        ) : (
                            <small style={{ color: 'var(--accent-danger)' }}>Usa al menos 8 caracteres con letras y números.</small>
                        )}
                    </label>
                    <label>
                        <span>Repite la contraseña</span>
                        <input
                            type="password"
                            value={confirmation}
                            onChange={(e) => setConfirmation(e.target.value)}
                            placeholder="••••••••"
                            autoComplete="new-password"
                        />
                        {confirmation && !matches && (
                            <small style={{ color: 'var(--accent-danger)' }}>Las contraseñas no coinciden.</small>
                        )}
                    </label>
                    {error && <p className="form-error">{error}</p>}
                    <button type="submit" className="cta-primary" disabled={!isValid || saving}>
                        {saving ? 'Guardando...' : 'Guardar contraseña'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default ResetPasswordView;
