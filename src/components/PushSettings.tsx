import { usePushSettings } from '../hooks/usePushSettings';
import type { PushState } from '../services/pushService';

const HINTS: Record<PushState, string> = {
    on: 'Activos en este dispositivo: 3 preguntas del pulso al día, a horas variables, y un aviso a las 9:30 p. m. si falta registrar.',
    off: 'Te preguntamos cómo vas, sin mostrar tus respuestas en la notificación.',
    denied: 'Los bloqueaste. Actívalos en los permisos de la app o del navegador y vuelve a intentar.',
    unsupported: 'Este navegador no admite avisos.',
    'needs-install': 'En iPhone primero añade Root a la pantalla de inicio y ábrela desde ahí.'
};

const PushSettings: React.FC<{ userId: string }> = ({ userId }) => {
    const { state, busy, message, enable, test, disable } = usePushSettings(userId);

    return (
        <div className="pfield push">
            <span>Avisos</span>
            <small>{HINTS[state]}</small>
            {state === 'off' && (
                <button type="button" className="btn-main" disabled={busy} onClick={enable}>
                    Activar avisos
                </button>
            )}
            {state === 'on' && (
                <div className="push__row">
                    <button type="button" className="btn-main btn-main--soft" disabled={busy} onClick={test}>
                        Probar aviso
                    </button>
                    <button type="button" className="btn-text btn-text--muted" disabled={busy} onClick={disable}>
                        Desactivar
                    </button>
                </div>
            )}
            {message && (
                <small role="status">
                    <strong>{message}</strong>
                </small>
            )}
        </div>
    );
};

export default PushSettings;
