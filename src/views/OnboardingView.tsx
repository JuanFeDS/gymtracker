import { useState } from 'react';
import type { ServiceResult } from '../types/service';
import { isStrongPassword, type SignUpInput } from '../services/authService';

interface OnboardingViewProps {
    onRegister: (input: SignUpInput) => Promise<ServiceResult<{ needsConfirmation: boolean }>>;
    onLogin: (email: string, password: string) => Promise<ServiceResult<null>>;
    onRequestReset: (email: string) => Promise<ServiceResult<null>>;
    onResendConfirmation: (email: string) => Promise<ServiceResult<null>>;
    onCancelPending: () => void;
    pendingConfirmation: string | null;
    syncing?: boolean;
    authError?: string | null;
}

type Mode = 'create' | 'login' | 'forgot';

const goals: { label: string; value: 'fuerza' | 'hipertrofia' | 'resistencia' }[] = [
    { label: 'Fuerza', value: 'fuerza' },
    { label: 'Hipertrofia', value: 'hipertrofia' },
    { label: 'Resistencia', value: 'resistencia' }
];

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MODE_COPY: Record<Mode, { title: string; subtitle: string }> = {
    create: { title: 'Crea tu cuenta', subtitle: 'Un alias, tu correo y una contraseña. Te enviaremos un enlace para confirmarla.' },
    login: { title: 'Inicia sesión', subtitle: 'Ingresa con tu correo y contraseña para sincronizar tus datos.' },
    forgot: { title: 'Recupera tu contraseña', subtitle: 'Te enviaremos un enlace para crear una contraseña nueva.' }
};

const OnboardingView: React.FC<OnboardingViewProps> = ({
    onRegister,
    onLogin,
    onRequestReset,
    onResendConfirmation,
    onCancelPending,
    pendingConfirmation,
    syncing = false,
    authError
}) => {
    const [mode, setMode] = useState<Mode>('create');
    const [alias, setAlias] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [goal, setGoal] = useState<'fuerza' | 'hipertrofia' | 'resistencia' | undefined>(undefined);
    const [notice, setNotice] = useState<string | null>(null);

    const isEmailValid = emailRegex.test(email.trim());
    const isCreateValid = alias.trim().length >= 2 && isEmailValid && isStrongPassword(password);
    const isLoginValid = isEmailValid && password.length > 0;

    const switchMode = (next: Mode) => {
        setMode(next);
        setNotice(null);
    };

    const handleCreate = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!isCreateValid) return;
        await onRegister({ alias: alias.trim(), email: email.trim(), password, goal });
    };

    const handleLogin = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!isLoginValid) return;
        await onLogin(email.trim(), password);
    };

    const handleForgot = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!isEmailValid) return;
        const result = await onRequestReset(email.trim());
        setNotice(result.success
            ? 'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.'
            : result.error ?? 'No se pudo enviar el correo.');
    };

    const handleResend = async () => {
        if (!pendingConfirmation) return;
        const result = await onResendConfirmation(pendingConfirmation);
        setNotice(result.success ? 'Te reenviamos el correo de confirmación.' : result.error ?? 'No se pudo reenviar el correo.');
    };

    const handleUseOtherEmail = () => {
        setNotice(null);
        onCancelPending();
    };

    return (
        <div className="onboarding-shell">
            <section className="onboarding-hero">
                <div>
                    <p className="chip">GymTracker</p>
                    <h1>Tu progreso, asegurado</h1>
                    <p>Crea una cuenta para guardar tus sesiones, gamificación, peso y comidas. Tus datos son solo tuyos y se sincronizan entre dispositivos.</p>
                </div>
                <ul>
                    <li>Alias público para compartir tus logros.</li>
                    <li>Acceso con correo y contraseña, con recuperación por email.</li>
                    <li>Objetivo para personalizar recomendaciones.</li>
                </ul>
            </section>

            <div className="onboarding-card">
                {pendingConfirmation ? (
                    <div className="onboarding-form">
                        <header>
                            <h2>Revisa tu correo</h2>
                            <p>
                                Enviamos un enlace de confirmación a <strong>{pendingConfirmation}</strong>.
                                Ábrelo para activar tu cuenta y luego inicia sesión.
                            </p>
                        </header>
                        {notice && <p className="form-error" style={{ color: 'var(--text-muted)' }}>{notice}</p>}
                        <button type="button" className="cta-primary" onClick={handleResend}>
                            Reenviar correo
                        </button>
                        <button type="button" className="mode-switch" onClick={handleUseOtherEmail}>
                            Usar otro correo
                        </button>
                    </div>
                ) : (
                    <>
                        <header>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div>
                                    <h2>{MODE_COPY[mode].title}</h2>
                                    <p>{MODE_COPY[mode].subtitle}</p>
                                </div>
                                <button
                                    type="button"
                                    className="mode-switch"
                                    onClick={() => switchMode(mode === 'create' ? 'login' : 'create')}
                                >
                                    {mode === 'create' ? 'Ya tengo cuenta' : 'Quiero crear una cuenta'}
                                </button>
                            </div>
                        </header>

                        {mode === 'create' && (
                            <form className="onboarding-form" onSubmit={handleCreate}>
                                <label>
                                    <span>Alias</span>
                                    <input
                                        type="text"
                                        value={alias}
                                        onChange={(e) => setAlias(e.target.value)}
                                        placeholder="Ej. TitanGains"
                                    />
                                    <small>{Math.max(0, 12 - alias.length)} caracteres disponibles</small>
                                </label>

                                <label>
                                    <span>Email</span>
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="titan@gains.com"
                                        autoComplete="email"
                                    />
                                    {!email || isEmailValid ? (
                                        <small>Lo usaremos para confirmar tu cuenta y recuperar tu contraseña.</small>
                                    ) : (
                                        <small style={{ color: 'var(--accent-danger)' }}>Ingresa un correo válido.</small>
                                    )}
                                </label>

                                <label>
                                    <span>Contraseña</span>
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

                                <div className="goal-selector">
                                    <span>Objetivo principal</span>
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

                                {authError && <p className="form-error">{authError}</p>}
                                <button type="submit" className="cta-primary" disabled={!isCreateValid || syncing}>
                                    {syncing ? 'Creando cuenta...' : 'Crear cuenta'}
                                </button>
                            </form>
                        )}

                        {mode === 'login' && (
                            <form className="onboarding-form" onSubmit={handleLogin}>
                                <label>
                                    <span>Email</span>
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="titan@gains.com"
                                        autoComplete="email"
                                    />
                                </label>
                                <label>
                                    <span>Contraseña</span>
                                    <input
                                        type="password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="••••••••"
                                        autoComplete="current-password"
                                    />
                                </label>
                                {authError && <p className="form-error">{authError}</p>}
                                <button type="submit" className="cta-primary" disabled={!isLoginValid || syncing}>
                                    {syncing ? 'Verificando...' : 'Ingresar'}
                                </button>
                                <button type="button" className="mode-switch" onClick={() => switchMode('forgot')}>
                                    Olvidé mi contraseña
                                </button>
                            </form>
                        )}

                        {mode === 'forgot' && (
                            <form className="onboarding-form" onSubmit={handleForgot}>
                                <label>
                                    <span>Email</span>
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="titan@gains.com"
                                        autoComplete="email"
                                    />
                                </label>
                                {notice && <p className="form-error" style={{ color: 'var(--text-muted)' }}>{notice}</p>}
                                <button type="submit" className="cta-primary" disabled={!isEmailValid}>
                                    Enviar enlace
                                </button>
                                <button type="button" className="mode-switch" onClick={() => switchMode('login')}>
                                    Volver a iniciar sesión
                                </button>
                            </form>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

export default OnboardingView;
