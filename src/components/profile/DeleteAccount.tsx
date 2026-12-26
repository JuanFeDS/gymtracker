import { useState } from 'react';
import type { ServiceResult } from '../../types/service';

const DELETE_WORD = 'ELIMINAR';

const DeleteAccount: React.FC<{ onDeleteAccount: () => Promise<ServiceResult<null>> }> = ({ onDeleteAccount }) => {
    const [deleteWord, setDeleteWord] = useState('');
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState('');

    return (
        <details className="profile-details">
            <summary>Eliminar mi cuenta</summary>
            <form
                className="profile-details__body"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (deleteWord !== DELETE_WORD || deleting) return;
                    setDeleting(true);
                    setDeleteError('');
                    void onDeleteAccount().then((result) => {
                        if (result.success) return;
                        setDeleting(false);
                        setDeleteError(result.error ?? '');
                    });
                }}
            >
                <p className="notice">
                    Se borran para siempre tu cuenta y todos tus registros: comidas, peso, entrenos, sueño y pulso. No se puede deshacer.
                </p>
                <label className="pfield">
                    <span>Escribe {DELETE_WORD} para confirmar</span>
                    <input className="field" value={deleteWord} onChange={(e) => setDeleteWord(e.target.value)} autoComplete="off" />
                </label>
                {deleteError && <p className="notice notice--error">{deleteError}</p>}
                <button className="btn-text btn-text--danger" disabled={deleteWord !== DELETE_WORD || deleting}>
                    {deleting ? 'Eliminando...' : 'Eliminar todo'}
                </button>
            </form>
        </details>
    );
};

export default DeleteAccount;
