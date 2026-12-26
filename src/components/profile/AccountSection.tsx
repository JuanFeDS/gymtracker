import { useState } from 'react';
import ConfirmDialog from '../ConfirmDialog';
import PushSettings from '../PushSettings';
import ChangePassword from './ChangePassword';
import DeleteAccount from './DeleteAccount';
import type { UserProfile } from '../../types';
import type { ServiceResult } from '../../types/service';

export interface AccountProps {
    profile: UserProfile;
    onUpdate: (changes: Partial<Pick<UserProfile, 'alias'>>) => void;
    onChangePassword: (currentPassword: string, newPassword: string) => Promise<ServiceResult<null>>;
    onLogout: () => void;
    onDeleteAccount: () => Promise<ServiceResult<null>>;
}

const AccountSection: React.FC<AccountProps> = ({ profile, onUpdate, onChangePassword, onLogout, onDeleteAccount }) => {
    const [alias, setAlias] = useState(profile.alias);
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
    const aliasDirty = alias.trim() !== profile.alias && alias.trim().length >= 2;

    const submitAlias = (event: React.FormEvent) => {
        event.preventDefault();
        if (aliasDirty) onUpdate({ alias: alias.trim() });
    };

    return (
        <>
            <section className="rows profile-account">
                <h2 className="rows__title">Cuenta</h2>
                <form className="profile-inline" onSubmit={submitAlias}>
                    <label className="pfield">
                        <span>Nombre</span>
                        <div className="profile-inline__row">
                            <input className="field" value={alias} maxLength={80} onChange={(e) => setAlias(e.target.value)} />
                            <button className="btn-main btn-main--soft" disabled={!aliasDirty}>
                                Guardar
                            </button>
                        </div>
                    </label>
                </form>

                <ChangePassword onChangePassword={onChangePassword} />

                <PushSettings userId={profile.id} />

                <div className="profile-links">
                    <button type="button" className="btn-text btn-text--danger" onClick={() => setShowLogoutConfirm(true)}>
                        Cerrar sesión
                    </button>
                    <a className="btn-text" href="https://juanfeds.com/gymtracker/privacidad.html" target="_blank" rel="noreferrer">
                        Política de privacidad
                    </a>
                </div>

                <DeleteAccount onDeleteAccount={onDeleteAccount} />
            </section>

            <ConfirmDialog
                open={showLogoutConfirm}
                onClose={() => setShowLogoutConfirm(false)}
                onConfirm={() => {
                    onLogout();
                    setShowLogoutConfirm(false);
                }}
                title="¿Cerrar sesión?"
                message="Solo cerrarás sesión en este dispositivo; tu información sigue guardada en la nube."
                confirmText="Sí, cerrar sesión"
                cancelText="Cancelar"
                danger={true}
            />
        </>
    );
};

export default AccountSection;
