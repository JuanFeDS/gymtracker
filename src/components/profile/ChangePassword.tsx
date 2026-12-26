import { useState } from 'react';
import { isStrongPassword } from '../../services/authService';
import type { ServiceResult } from '../../types/service';

interface ChangePasswordProps {
    onChangePassword: (currentPassword: string, newPassword: string) => Promise<ServiceResult<null>>;
}

const ChangePassword: React.FC<ChangePasswordProps> = ({ onChangePassword }) => {
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [passwordSaving, setPasswordSaving] = useState(false);
    const [passwordMessage, setPasswordMessage] = useState<{ text: string; isError: boolean } | null>(null);
    const canChangePassword = currentPassword.length > 0 && isStrongPassword(newPassword);

    const submitPassword = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!canChangePassword) return;
        setPasswordSaving(true);
        setPasswordMessage(null);
        const result = await onChangePassword(currentPassword, newPassword);
        setPasswordSaving(false);
        if (result.success) {
            setCurrentPassword('');
            setNewPassword('');
            setPasswordMessage({ text: 'Contraseña actualizada.', isError: false });
        } else {
            setPasswordMessage({ text: result.error ?? 'No se pudo cambiar la contraseña.', isError: true });
        }
    };

    return (
        <details className="profile-details">
            <summary>Cambiar contraseña</summary>
            <form className="profile-details__body" onSubmit={submitPassword}>
                <label className="pfield">
                    <span>Contraseña actual</span>
                    <input
                        className="field"
                        type="password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        autoComplete="current-password"
                    />
                </label>
                <label className="pfield">
                    <span>Nueva contraseña (8+ caracteres, letras y números)</span>
                    <input
                        className="field"
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        autoComplete="new-password"
                    />
                </label>
                {passwordMessage && <p className={passwordMessage.isError ? 'notice notice--error' : 'notice'}>{passwordMessage.text}</p>}
                <button className="btn-main" disabled={!canChangePassword || passwordSaving}>
                    {passwordSaving ? 'Guardando...' : 'Cambiar contraseña'}
                </button>
            </form>
        </details>
    );
};

export default ChangePassword;
