import { useEffect, useState } from 'react';
import LoadError from '../components/LoadError';
import type { UserProfile } from '../types';
import type { ServiceResult } from '../types/service';
import ConfirmDialog from '../components/ConfirmDialog';
import PushSettings from '../components/PushSettings';
import { isStrongPassword } from '../services/authService';
import { fetchGymGoal, saveGymGoal } from '../services/workoutService';
import { fetchSleepGoal, saveSleepGoal } from '../services/sleepService';
import {
    fetchObjective,
    saveObjective,
    suggestGoals,
    type ActivityLevel,
    type GoalType,
    type Objective,
    type Sex
} from '../services/goalService';

interface ProfileViewProps {
    profile: UserProfile;
    weightKg: number | null;
    onUpdate: (changes: Partial<Pick<UserProfile, 'alias'>>) => void;
    onChangePassword: (currentPassword: string, newPassword: string) => Promise<ServiceResult<null>>;
    onLogout: () => void;
    onDeleteAccount: () => Promise<ServiceResult<null>>;
}

const GOAL_TYPES: Array<{ id: GoalType; label: string }> = [
    { id: 'subir', label: 'Subir' },
    { id: 'mantener', label: 'Mantener' },
    { id: 'bajar', label: 'Bajar' }
];
const DELETE_WORD = 'ELIMINAR';
const PACES = [0.25, 0.5, 0.75];
const ACTIVITY: Array<{ id: ActivityLevel; label: string }> = [
    { id: 'sedentario', label: 'Sedentario' },
    { id: 'ligero', label: 'Ligero (1-3 días)' },
    { id: 'moderado', label: 'Moderado (3-5 días)' },
    { id: 'alto', label: 'Alto (6-7 días)' }
];
const EMPTY_OBJECTIVE: Objective = {
    goalType: null, targetWeightKg: null, weeklyPaceKg: null, heightCm: null, birthYear: null,
    sex: null, activityLevel: null, goalKcal: null, goalProteinG: null, rationale: null
};

const toInput = (value: number | null) => (value === null ? '' : String(value).replace('.', ','));
const fromInput = (value: string) => {
    const parsed = Number(value.replace(',', '.'));
    return value.trim() !== '' && Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};
const formatPace = (pace: number) => pace.toString().replace('.', ',');

const ProfileView: React.FC<ProfileViewProps> = ({ profile, weightKg, onUpdate, onChangePassword, onLogout, onDeleteAccount }) => {
    const [deleteWord, setDeleteWord] = useState('');
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState('');
    const [objective, setObjective] = useState<Objective>(EMPTY_OBJECTIVE);
    const [targetInput, setTargetInput] = useState('');
    const [heightInput, setHeightInput] = useState('');
    const [birthInput, setBirthInput] = useState('');
    const [kcalInput, setKcalInput] = useState('');
    const [proteinInput, setProteinInput] = useState('');
    const [warning, setWarning] = useState('');
    const [objectiveFailed, setObjectiveFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [gymDays, setGymDays] = useState<number | null>(null);
    const [sleepGoal, setSleepGoal] = useState<number | null>(null);
    const [calculating, setCalculating] = useState(false);
    const [savingGoals, setSavingGoals] = useState(false);
    const [goalsMessage, setGoalsMessage] = useState<{ text: string; isError: boolean } | null>(null);

    const [alias, setAlias] = useState(profile.alias);
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [passwordSaving, setPasswordSaving] = useState(false);
    const [passwordMessage, setPasswordMessage] = useState<{ text: string; isError: boolean } | null>(null);

    const aliasDirty = alias.trim() !== profile.alias && alias.trim().length >= 2;
    const canChangePassword = currentPassword.length > 0 && isStrongPassword(newPassword);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            const result = await fetchObjective(profile.id);
            if (cancelled) return;
            setObjectiveFailed(!result.success);
            if (!result.success || !result.data) return;
            const loaded = result.data;
            setObjective(loaded);
            setTargetInput(toInput(loaded.targetWeightKg));
            setHeightInput(toInput(loaded.heightCm));
            setBirthInput(toInput(loaded.birthYear));
            setKcalInput(toInput(loaded.goalKcal));
            setProteinInput(toInput(loaded.goalProteinG));
        })();
        return () => {
            cancelled = true;
        };
    }, [profile.id, attempt]);

    useEffect(() => {
        void (async () => {
            setGymDays(await fetchGymGoal(profile.id));
            setSleepGoal(await fetchSleepGoal(profile.id));
        })();
    }, [profile.id]);

    const chooseGymDays = async (days: number) => {
        const previous = gymDays;
        setGymDays(days);
        const result = await saveGymGoal(profile.id, days);
        if (!result.success) setGymDays(previous);
        if (!result.success) setGoalsMessage({ text: result.error ?? 'No se pudo guardar.', isError: true });
    };

    const chooseSleepGoal = async (hours: number) => {
        const previous = sleepGoal;
        setSleepGoal(hours);
        const result = await saveSleepGoal(profile.id, hours);
        if (!result.success) setSleepGoal(previous);
        if (!result.success) setGoalsMessage({ text: result.error ?? 'No se pudo guardar.', isError: true });
    };

    const draft = (): Objective => ({
        ...objective,
        targetWeightKg: fromInput(targetInput),
        heightCm: fromInput(heightInput),
        birthYear: fromInput(birthInput),
        weeklyPaceKg: objective.goalType === 'mantener' ? 0 : objective.weeklyPaceKg
    });

    const calculate = async () => {
        setCalculating(true);
        setGoalsMessage(null);
        setWarning('');
        const result = await suggestGoals(draft());
        setCalculating(false);
        if (!result.success || !result.data) {
            setGoalsMessage({ text: result.error ?? 'No se pudo calcular la meta.', isError: true });
            return;
        }
        setKcalInput(String(result.data.kcal));
        setProteinInput(String(result.data.proteinG));
        setWarning(result.data.warning);
        setObjective((prev) => ({ ...prev, rationale: result.data!.explanation }));
        setGoalsMessage({ text: 'Propuesta lista. Ajusta los números si quieres y guarda.', isError: false });
    };

    const saveGoals = async () => {
        // Sin haber leído el objetivo, guardar lo reemplazaría con campos vacíos.
        if (objectiveFailed) return;
        setSavingGoals(true);
        const result = await saveObjective(profile.id, {
            ...draft(),
            goalKcal: fromInput(kcalInput),
            goalProteinG: fromInput(proteinInput)
        });
        setSavingGoals(false);
        setGoalsMessage(result.success
            ? { text: 'Metas guardadas.', isError: false }
            : { text: result.error ?? 'No se pudo guardar.', isError: true });
    };

    const submitAlias = (event: React.FormEvent) => {
        event.preventDefault();
        if (aliasDirty) onUpdate({ alias: alias.trim() });
    };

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
        <div className="profile-grid">
            <section className="tile tile--lime profile-objective">
                <h2 className="tile__title">Mi objetivo</h2>
                {objectiveFailed && <LoadError message="No se pudo cargar tu objetivo." onRetry={() => setAttempt((value) => value + 1)} />}
                <div className="segmented" role="group" aria-label="Objetivo de peso">
                    {GOAL_TYPES.map((option) => (
                        <button key={option.id} type="button" aria-pressed={objective.goalType === option.id} onClick={() => setObjective((prev) => ({ ...prev, goalType: option.id }))}>
                            {option.label}
                        </button>
                    ))}
                </div>

                {objective.goalType && (
                    <>
                        <label className="pfield">
                            <span>Peso al que quieres llegar (kg){weightKg !== null ? ` · hoy ${toInput(weightKg)}` : ''}</span>
                            <input className="field" inputMode="decimal" value={targetInput} onChange={(e) => setTargetInput(e.target.value)} placeholder="72" />
                        </label>

                        {objective.goalType !== 'mantener' && (
                            <div className="pfield">
                                <span>Ritmo por semana</span>
                                <div className="segmented" role="group" aria-label="Ritmo semanal">
                                    {PACES.map((pace) => (
                                        <button key={pace} type="button" aria-pressed={objective.weeklyPaceKg === pace} onClick={() => setObjective((prev) => ({ ...prev, weeklyPaceKg: pace }))}>
                                            {formatPace(pace)} kg
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        <details className="profile-details">
                            <summary>Más datos para afinar (opcional)</summary>
                            <div className="profile-details__body">
                                <label className="pfield">
                                    <span>Estatura (cm)</span>
                                    <input className="field" inputMode="numeric" value={heightInput} onChange={(e) => setHeightInput(e.target.value)} placeholder="175" />
                                </label>
                                <label className="pfield">
                                    <span>Año de nacimiento</span>
                                    <input className="field" inputMode="numeric" value={birthInput} onChange={(e) => setBirthInput(e.target.value)} placeholder="2002" />
                                </label>
                                <div className="pfield">
                                    <span>Sexo</span>
                                    <div className="segmented" role="group" aria-label="Sexo">
                                        {(['hombre', 'mujer'] as Sex[]).map((option) => (
                                            <button key={option} type="button" aria-pressed={objective.sex === option} onClick={() => setObjective((prev) => ({ ...prev, sex: option }))}>
                                                {option === 'hombre' ? 'Hombre' : 'Mujer'}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <label className="pfield">
                                    <span>Actividad física</span>
                                    <select className="field" value={objective.activityLevel ?? ''} onChange={(e) => setObjective((prev) => ({ ...prev, activityLevel: (e.target.value || null) as ActivityLevel | null }))}>
                                        <option value="">Sin indicar</option>
                                        {ACTIVITY.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                                    </select>
                                </label>
                            </div>
                        </details>

                        <button className="btn-main" disabled={calculating || weightKg === null} onClick={calculate}>
                            {calculating ? 'Calculando...' : 'Calcular mis metas'}
                        </button>
                        {weightKg === null && <p className="tile__hint">Registra tu peso primero para poder calcular.</p>}
                    </>
                )}

                <div className="pfield profile-gym">
                    <span>Meta de gimnasio: días por semana</span>
                    <div className="segmented" role="group" aria-label="Días de gimnasio por semana">
                        {[1, 2, 3, 4, 5, 6, 7].map((days) => (
                            <button key={days} type="button" aria-pressed={gymDays === days} onClick={() => chooseGymDays(days)}>{days}</button>
                        ))}
                    </div>
                    <small>Se usa en el resumen de Entreno y en el plan del día siguiente.</small>
                </div>

                <div className="pfield profile-gym">
                    <span>Meta de sueño: horas por noche</span>
                    <div className="segmented" role="group" aria-label="Horas de sueño por noche">
                        {[6, 6.5, 7, 7.5, 8, 8.5, 9].map((hours) => (
                            <button key={hours} type="button" aria-pressed={sleepGoal === hours} onClick={() => chooseSleepGoal(hours)}>{String(hours).replace('.', ',')}</button>
                        ))}
                    </div>
                    <small>Se usa en la tarjeta de sueño del Hoy y en el plan de descanso.</small>
                </div>
            </section>

            <section className="tile tile--ink goals-tile">
                <h2 className="tile__title">Mis metas diarias</h2>
                <div className="goals-tile__fields">
                    <label className="pfield">
                        <span>Calorías</span>
                        <input className="field" inputMode="numeric" value={kcalInput} onChange={(e) => setKcalInput(e.target.value)} placeholder="2700" />
                    </label>
                    <label className="pfield">
                        <span>Proteína (g)</span>
                        <input className="field" inputMode="numeric" value={proteinInput} onChange={(e) => setProteinInput(e.target.value)} placeholder="120" />
                    </label>
                </div>
                {objective.rationale && <p className="goals-tile__why">{objective.rationale}</p>}
                {warning && <p className="goals-tile__warn">{warning}</p>}
                <p className="goals-tile__note">Es una orientación, no consejo médico.</p>
                {goalsMessage && <p className={goalsMessage.isError ? 'notice notice--error' : 'goals-tile__ok'}>{goalsMessage.text}</p>}
                <button className="btn-main btn-main--accent" disabled={savingGoals} onClick={saveGoals}>
                    {savingGoals ? 'Guardando...' : 'Guardar metas'}
                </button>
            </section>

            <div className="profile-side">
                <section className="tile tile--surface profile-hero">
                    <div className="profile-avatar">{profile.alias.slice(0, 2).toUpperCase()}</div>
                    <div>
                        <h2 className="profile-hero__name">{profile.alias}</h2>
                        <p className="profile-hero__mail">{profile.email}</p>
                    </div>
                </section>

                <section className="rows profile-account">
                    <h2 className="rows__title">Cuenta</h2>
                    <form className="profile-inline" onSubmit={submitAlias}>
                        <label className="pfield">
                            <span>Nombre</span>
                            <div className="profile-inline__row">
                                <input className="field" value={alias} onChange={(e) => setAlias(e.target.value)} />
                                <button className="btn-main btn-main--soft" disabled={!aliasDirty}>Guardar</button>
                            </div>
                        </label>
                    </form>

                    <details className="profile-details">
                        <summary>Cambiar contraseña</summary>
                        <form className="profile-details__body" onSubmit={submitPassword}>
                            <label className="pfield">
                                <span>Contraseña actual</span>
                                <input className="field" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
                            </label>
                            <label className="pfield">
                                <span>Nueva contraseña (8+ caracteres, letras y números)</span>
                                <input className="field" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" />
                            </label>
                            {passwordMessage && <p className={passwordMessage.isError ? 'notice notice--error' : 'notice'}>{passwordMessage.text}</p>}
                            <button className="btn-main" disabled={!canChangePassword || passwordSaving}>{passwordSaving ? 'Guardando...' : 'Cambiar contraseña'}</button>
                        </form>
                    </details>

                    <PushSettings userId={profile.id} />

                    <button type="button" className="btn-text btn-text--danger" onClick={() => setShowLogoutConfirm(true)}>Cerrar sesión</button>
                    <a className="btn-text" href="https://juanfeds.com/gymtracker/privacidad.html" target="_blank" rel="noreferrer">Política de privacidad</a>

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
                            <p className="notice">Se borran para siempre tu cuenta y todos tus registros: comidas, peso, entrenos, sueño y pulso. No se puede deshacer.</p>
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
                </section>
            </div>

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
        </div>
    );
};

export default ProfileView;
