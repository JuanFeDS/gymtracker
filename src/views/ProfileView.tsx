import { useState } from 'react';
import type { UserProfile } from '../types';
import type { ServiceResult } from '../types/service';
import { isStrongPassword } from '../services/authService';

interface ProfileViewProps {
    profile: UserProfile;
    onUpdate: (changes: Partial<Pick<UserProfile, 'alias' | 'goal'>>) => void;
    onChangePassword: (currentPassword: string, newPassword: string) => Promise<ServiceResult<null>>;
    onLogout: () => void;
}

const goals: { label: string; value: 'fuerza' | 'hipertrofia' | 'resistencia' }[] = [
    { label: 'Fuerza', value: 'fuerza' },
    { label: 'Hipertrofia', value: 'hipertrofia' },
    { label: 'Resistencia', value: 'resistencia' }
];

const ProfileView: React.FC<ProfileViewProps> = ({ profile, onUpdate, onChangePassword, onLogout }) => {
    const [alias, setAlias] = useState(profile.alias);
    const [goal, setGoal] = useState(profile.goal);
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [passwordSaving, setPasswordSaving] = useState(false);
    const [passwordMessage, setPasswordMessage] = useState<{ text: string; isError: boolean } | null>(null);
    const isDirty = alias !== profile.alias || goal !== profile.goal;
    const isValid = alias.trim().length >= 2;
    const canChangePassword = currentPassword.length > 0 && isStrongPassword(newPassword);

    const handleSubmit = (event: React.FormEvent) => {
        event.preventDefault();
        if (!isValid || !isDirty) return;
        onUpdate({ alias: alias.trim(), goal });
    };

    const handlePasswordSubmit = async (event: React.FormEvent) => {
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

    const handleLogout = () => {
        onLogout();
        setShowLogoutConfirm(false);
    };

    return (
        <div className="profile-grid">
            <div className="profile-hero" style={{ borderColor: profile.avatarColor }}>
                <div className="profile-avatar" style={{ background: profile.avatarColor }}>
                    {profile.alias.slice(0, 2).toUpperCase()}
                </div>
                <div>
                    <p className="chip">Perfil activo</p>
                    <h2>{profile.alias}</h2>
                    <p>Objetivo actual: {profile.goal ? profile.goal : 'Sin definir'}</p>
                </div>
            </div>

            <div className="profile-card">
                <h4>Datos de acceso</h4>
                <form className="profile-form" onSubmit={handleSubmit}>
                    <label>
                        <span>Alias</span>
                        <input value={alias} onChange={(e) => setAlias(e.target.value)} />
                    </label>
                    <label>
                        <span>Email</span>
                        <input value={profile.email} disabled />
                    </label>
                    <div className="goal-selector">
                        <span>Objetivo</span>
                        <div className="goal-grid">
                            {goals.map((item) => (
                                <button
                                    key={item.value}
                                    type="button"
                                    className={`goal-chip ${goal === item.value ? 'goal-chip--active' : ''}`}
                                    onClick={() => setGoal(item.value)}
                                >
                                    {item.label}
                                </button>
                            ))}
                        </div>
                    </div>
                    <button className="cta-primary" disabled={!isDirty || !isValid}>
                        Guardar cambios
                    </button>
                </form>
            </div>
            <div className="profile-card">
                <h4>Cambiar contraseña</h4>
                <form className="profile-form" onSubmit={handlePasswordSubmit}>
                    <label>
                        <span>Contraseña actual</span>
                        <input
                            type="password"
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            autoComplete="current-password"
                        />
                    </label>
                    <label>
                        <span>Nueva contraseña</span>
                        <input
                            type="password"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            autoComplete="new-password"
                        />
                        <small style={{ color: 'var(--text-muted)' }}>Mínimo 8 caracteres, con letras y números.</small>
                    </label>
                    {passwordMessage && (
                        <p className={passwordMessage.isError ? 'form-error' : undefined} style={passwordMessage.isError ? undefined : { color: 'var(--accent)' }}>
                            {passwordMessage.text}
                        </p>
                    )}
                    <button className="cta-primary" disabled={!canChangePassword || passwordSaving}>
                        {passwordSaving ? 'Guardando...' : 'Cambiar contraseña'}
                    </button>
                </form>
            </div>
            <button
                type="button"
                onClick={() => setShowLogoutConfirm(true)}
                className="cta-danger"
                style={{ justifySelf: 'stretch', marginTop: 'var(--spacing-md)', width: '100%' }}
            >
                Cerrar sesión
            </button>
            {showLogoutConfirm && (
                <div style={overlayStyle}>
                    <div className="glass animate-fade-scale" style={modalStyle}>
                        <h3 style={{ marginBottom: 'var(--spacing-sm)' }}>¿Cerrar sesión?</h3>
                        <p style={{ marginBottom: 'var(--spacing-lg)', color: 'var(--text-muted)' }}>
                            Solo cerrarás sesión en este dispositivo; toda tu información seguirá protegida en la nube.
                        </p>
                        <div className="flex gap-sm" style={{ justifyContent: 'flex-end' }}>
                            <button type="button" className="cta-ghost" onClick={() => setShowLogoutConfirm(false)}>
                                Cancelar
                            </button>
                            <button type="button" className="cta-danger" onClick={handleLogout}>
                                Sí, cerrar sesión
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const overlayStyle: React.CSSProperties = {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0, 0, 0, 0.75)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2000,
    padding: 'var(--spacing-lg)'
};

const modalStyle: React.CSSProperties = {
    width: 'min(420px, 100%)',
    borderRadius: 'var(--radius-lg)',
    padding: 'var(--spacing-xl)',
    border: `1px solid var(--border)`
};

export default ProfileView;
