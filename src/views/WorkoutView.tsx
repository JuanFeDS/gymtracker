import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import SetIcon from '../components/SetIcon';
import ConfirmDialog from '../components/ConfirmDialog';
import WorkoutSummary from '../components/WorkoutSummary';
import LoadError from '../components/LoadError';
import { MUSCLE_GROUPS, muscleIconName } from '../components/muscleIcons';
import {
    addSet,
    createExercise,
    deleteSet,
    fetchActiveWorkout,
    fetchExercises,
    fetchHistory,
    fetchGymGoal,
    fetchLastSet,
    fetchWorkoutsSince,
    saveGymGoal,
    finishWorkout,
    startWorkout,
    type ExerciseOption,
    type Workout,
    type WorkoutSet
} from '../services/workoutService';
import { fetchObjective } from '../services/goalService';
import { loadJSON, saveJSON } from '../utils/storage';

interface WorkoutViewProps {
    userId: string;
    onNotify: (message: string, type: 'success' | 'error') => void;
}

type Unit = 'kg' | 'lb';
type Draft = { weight: string; reps: string; rir: number | null };

const LB_PER_KG = 2.2046226218;
const REST_OPTIONS = [60, 90, 120, 180];
const RIR_OPTIONS = [0, 1, 2, 3, 4];
const UNIT_KEY = 'workoutUnit';
const REST_KEY = 'workoutRest';

const toDisplay = (kg: number, unit: Unit) => {
    const value = unit === 'kg' ? kg : kg * LB_PER_KG;
    return String(Math.round(value * 10) / 10).replace('.', ',');
};
const toKg = (value: string, unit: Unit) => {
    const parsed = Number(value.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < 0) return null;
    return Math.round((unit === 'kg' ? parsed : parsed / LB_PER_KG) * 100) / 100;
};
const formatClock = (totalSeconds: number) => {
    const safe = Math.max(0, totalSeconds);
    return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
};
const volumeOf = (sets: WorkoutSet[]) => sets.reduce((total, set) => total + set.weightKg * set.reps, 0);
const formatVolume = (kg: number) => `${Math.round(kg).toLocaleString('es-CO')} kg`;
const dayLabel = (iso: string) => new Date(iso).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '');

const WorkoutView: React.FC<WorkoutViewProps> = ({ userId, onNotify }) => {
    const [catalog, setCatalog] = useState<ExerciseOption[]>([]);
    const [active, setActive] = useState<Workout | null>(null);
    const [history, setHistory] = useState<Workout[]>([]);
    const [recent, setRecent] = useState<Workout[]>([]);
    const [gymGoal, setGymGoal] = useState<number | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);
    const [busy, setBusy] = useState(false);
    const [unit, setUnit] = useState<Unit>(() => loadJSON<Unit>(UNIT_KEY, 'kg'));
    const [restSeconds, setRestSeconds] = useState<number>(() => loadJSON<number>(REST_KEY, 90));
    const [restEnd, setRestEnd] = useState<number | null>(null);
    const [now, setNow] = useState(() => Date.now());
    const [exerciseIds, setExerciseIds] = useState<string[]>([]);
    const [drafts, setDrafts] = useState<Record<string, Draft>>({});
    const [picking, setPicking] = useState(false);
    const [query, setQuery] = useState('');
    const [newGroup, setNewGroup] = useState('');
    const [sex, setSex] = useState<string | null>(null);
    const [confirmFinish, setConfirmFinish] = useState(false);
    const vibrated = useRef(false);

    const nameOf = useMemo(() => new Map(catalog.map((exercise) => [exercise.id, exercise.name])), [catalog]);
    const iconOf = useMemo(() => new Map(catalog.map((exercise) => [exercise.id, muscleIconName(exercise.muscleGroup, sex)])), [catalog, sex]);

    const loadAll = useCallback(async () => {
        const since = new Date();
        since.setDate(since.getDate() - 7 * 9);
        const [exercises, current, past, weekly, goal] = await Promise.all([
            fetchExercises(),
            fetchActiveWorkout(userId),
            fetchHistory(userId),
            fetchWorkoutsSince(userId, since.toISOString()),
            fetchGymGoal(userId)
        ]);
        if (weekly.success && weekly.data) setRecent(weekly.data);
        setGymGoal(goal);
        if (exercises.success && exercises.data) setCatalog(exercises.data);
        if (current.success) {
            setActive(current.data ?? null);
            setExerciseIds(Array.from(new Set((current.data?.sets ?? []).map((set) => set.exerciseId))));
        }
        if (past.success && past.data) setHistory(past.data);
        // Sin saber si hay un entreno abierto no se ofrece empezar otro.
        setLoadFailed(!exercises.success || !current.success || !past.success || !weekly.success);
        setLoading(false);
    }, [userId]);

    useEffect(() => {
        void (async () => {
            const objective = await fetchObjective(userId);
            if (objective.success && objective.data) setSex(objective.data.sex);
        })();
    }, [userId]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void loadAll();
    }, [loadAll]);

    useEffect(() => {
        if (!active && restEnd === null) return;
        const timer = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, [active, restEnd]);

    useEffect(() => {
        if (restEnd === null || now < restEnd || vibrated.current) return;
        vibrated.current = true;
        if ('vibrate' in navigator) navigator.vibrate([250, 120, 250, 120, 400]);
    }, [now, restEnd]);

    const changeUnit = (next: Unit) => {
        setUnit(next);
        saveJSON(UNIT_KEY, next);
        setDrafts({});
    };

    const changeGoal = async (days: number) => {
        const previous = gymGoal;
        setGymGoal(days);
        const result = await saveGymGoal(userId, days);
        if (result.success) return;
        setGymGoal(previous);
        onNotify(result.error ?? 'No se pudo guardar la meta.', 'error');
    };

    const changeRest = (seconds: number) => {
        setRestSeconds(seconds);
        saveJSON(REST_KEY, seconds);
    };

    const setsOf = (exerciseId: string) => (active?.sets ?? []).filter((set) => set.exerciseId === exerciseId);

    const draftFor = (exerciseId: string): Draft => drafts[exerciseId] ?? { weight: '', reps: '', rir: null };
    const patchDraft = (exerciseId: string, changes: Partial<Draft>) =>
        setDrafts((prev) => ({ ...prev, [exerciseId]: { ...draftFor(exerciseId), ...changes } }));

    const prefill = async (exerciseId: string) => {
        const inWorkout = setsOf(exerciseId).at(-1);
        const last = inWorkout ? { weightKg: inWorkout.weightKg, reps: inWorkout.reps } : await fetchLastSet(userId, exerciseId);
        if (last) setDrafts((prev) => ({ ...prev, [exerciseId]: { weight: toDisplay(last.weightKg, unit), reps: String(last.reps), rir: null } }));
    };

    const begin = async () => {
        setBusy(true);
        const result = await startWorkout(userId);
        setBusy(false);
        if (!result.success || !result.data) return onNotify(result.error ?? 'No se pudo empezar.', 'error');
        setActive(result.data);
        setExerciseIds([]);
        setNow(Date.now());
    };

    const addExercise = async (exerciseId: string) => {
        setPicking(false);
        setQuery('');
        if (!exerciseIds.includes(exerciseId)) setExerciseIds((prev) => [...prev, exerciseId]);
        await prefill(exerciseId);
    };

    const createAndAdd = async () => {
        const result = await createExercise(userId, query, newGroup);
        if (!result.success || !result.data) return onNotify(result.error ?? 'No se pudo crear.', 'error');
        setNewGroup('');
        setCatalog((prev) => [...prev, result.data!].sort((a, b) => a.name.localeCompare(b.name, 'es')));
        await addExercise(result.data.id);
    };

    const saveSet = async (exerciseId: string) => {
        if (!active) return;
        const draft = draftFor(exerciseId);
        const weightKg = toKg(draft.weight, unit);
        const reps = Number(draft.reps);
        if (weightKg === null || !Number.isInteger(reps) || reps < 1 || reps > 200) {
            return onNotify('Revisa el peso y las repeticiones.', 'error');
        }
        const result = await addSet(userId, active.id, { exerciseId, setNumber: setsOf(exerciseId).length + 1, reps, weightKg, rir: draft.rir });
        if (!result.success || !result.data) return onNotify(result.error ?? 'No se pudo guardar.', 'error');
        setActive({ ...active, sets: [...active.sets, result.data] });
        patchDraft(exerciseId, { rir: null });
        vibrated.current = false;
        setNow(Date.now());
        setRestEnd(Date.now() + restSeconds * 1000);
    };

    const removeSet = async (set: WorkoutSet) => {
        if (!active) return;
        const result = await deleteSet(set.id);
        if (!result.success) return onNotify(result.error ?? 'No se pudo borrar.', 'error');
        setActive({ ...active, sets: active.sets.filter((item) => item.id !== set.id) });
    };

    const finish = async () => {
        if (!active) return;
        setConfirmFinish(false);
        setBusy(true);
        const result = await finishWorkout(active.id, active.sets.length > 0);
        setBusy(false);
        if (!result.success) return onNotify(result.error ?? 'No se pudo cerrar.', 'error');
        onNotify(active.sets.length > 0 ? 'Entreno guardado.' : 'Entreno vacío descartado.', 'success');
        setActive(null);
        setRestEnd(null);
        setExerciseIds([]);
        setDrafts({});
        void loadAll();
    };

    const filtered = catalog.filter((exercise) => exercise.name.toLowerCase().includes(query.trim().toLowerCase()));
    const canCreate = query.trim().length >= 2 && !catalog.some((exercise) => exercise.name.toLowerCase() === query.trim().toLowerCase());
    const restLeft = restEnd === null ? 0 : Math.ceil((restEnd - now) / 1000);
    const elapsed = active ? Math.floor((now - new Date(active.startedAt).getTime()) / 1000) : 0;

    if (loading) return <p className="tile__hint">Cargando...</p>;
    if (loadFailed) {
        const retry = () => {
            setLoading(true);
            void loadAll();
        };
        return <LoadError message="No se pudo cargar tu entreno." onRetry={retry} />;
    }

    const unitSwitch = (
        <div className="segmented wk-unit" role="group" aria-label="Unidad de peso">
            {(['kg', 'lb'] as Unit[]).map((option) => (
                <button key={option} type="button" aria-pressed={unit === option} onClick={() => changeUnit(option)}>{option}</button>
            ))}
        </div>
    );

    return (
        <div className="wk">
            {active ? (
                <>
                    <section className="tile tile--ink wk-head">
                        <div className="wk-head__stats">
                            <div><strong>{formatClock(elapsed)}</strong><span>tiempo</span></div>
                            <div><strong>{active.sets.length}</strong><span>series</span></div>
                            <div><strong>{formatVolume(volumeOf(active.sets))}</strong><span>volumen</span></div>
                        </div>
                        <div className="wk-head__row">
                            {unitSwitch}
                            <button className="btn-main btn-main--accent" disabled={busy} onClick={() => setConfirmFinish(true)}>Terminar</button>
                        </div>
                    </section>

                    {restEnd !== null && (
                        <section className={restLeft > 0 ? 'wk-rest' : 'wk-rest wk-rest--done'} role="timer">
                            <SetIcon name="cronometro" size={36} />
                            <div>
                                <strong>{restLeft > 0 ? formatClock(restLeft) : '¡A la siguiente serie!'}</strong>
                                <span>{restLeft > 0 ? 'descanso' : 'descanso terminado'}</span>
                            </div>
                            <button className="btn-text" onClick={() => setRestEnd(null)}>{restLeft > 0 ? 'Saltar' : 'Cerrar'}</button>
                        </section>
                    )}

                    {exerciseIds.map((exerciseId) => {
                        const sets = setsOf(exerciseId);
                        const draft = draftFor(exerciseId);
                        return (
                            <section key={exerciseId} className="tile tile--surface wk-exercise">
                                <h2 className="wk-exercise__name"><SetIcon name={iconOf.get(exerciseId) ?? 'mancuerna'} size={44} />{nameOf.get(exerciseId) ?? 'Ejercicio'}</h2>
                                {sets.length > 0 && (
                                    <ul className="wk-sets">
                                        {sets.map((set, index) => (
                                            <li key={set.id}>
                                                <span className="wk-sets__n">{index + 1}</span>
                                                <span className="wk-sets__main">{toDisplay(set.weightKg, unit)} {unit} × {set.reps}</span>
                                                <span className="wk-sets__rir">{set.rir !== null ? `RIR ${set.rir}` : ''}</span>
                                                <button className="btn-text btn-text--muted" aria-label="Borrar serie" onClick={() => removeSet(set)}>✕</button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                                <div className="wk-form">
                                    <label className="pfield">
                                        <span>Peso ({unit})</span>
                                        <input className="field" inputMode="decimal" value={draft.weight} onChange={(e) => patchDraft(exerciseId, { weight: e.target.value })} placeholder="0" />
                                    </label>
                                    <label className="pfield">
                                        <span>Repeticiones</span>
                                        <input className="field" inputMode="numeric" value={draft.reps} onChange={(e) => patchDraft(exerciseId, { reps: e.target.value })} placeholder="0" />
                                    </label>
                                </div>
                                <div className="pfield">
                                    <span>RIR, reps que te sobraron (opcional)</span>
                                    <div className="segmented" role="group" aria-label="RIR">
                                        {RIR_OPTIONS.map((value) => (
                                            <button key={value} type="button" aria-pressed={draft.rir === value} onClick={() => patchDraft(exerciseId, { rir: draft.rir === value ? null : value })}>
                                                {value === 4 ? '4+' : value}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <button className="btn-main" onClick={() => saveSet(exerciseId)}>Guardar serie {sets.length + 1}</button>
                            </section>
                        );
                    })}

                    <button className="btn-main btn-main--soft wk-add" onClick={() => setPicking(true)}>+ Añadir ejercicio</button>

                    <div className="pfield wk-restpick">
                        <span>Descanso entre series</span>
                        <div className="segmented" role="group" aria-label="Descanso">
                            {REST_OPTIONS.map((seconds) => (
                                <button key={seconds} type="button" aria-pressed={restSeconds === seconds} onClick={() => changeRest(seconds)}>{formatClock(seconds)}</button>
                            ))}
                        </div>
                    </div>
                </>
            ) : (
                <section className="tile tile--lime wk-start">
                    <SetIcon name={history.length > 0 ? 'mancuerna' : 'sin-series'} size={72} />
                    <h2 className="tile__title">{history.length > 0 ? '¿Listo para entrenar?' : 'Aún no hay series'}</h2>
                    <p>Empieza el entreno y ve anotando cada serie. El descanso arranca solo.</p>
                    <button className="btn-main" disabled={busy} onClick={begin}>Empezar entreno</button>
                </section>
            )}

            {!active && <WorkoutSummary workouts={recent} goal={gymGoal} onChangeGoal={changeGoal} />}

            {!active && history.length > 0 && (
                <section className="rows wk-history">
                    <h2 className="rows__title">Entrenos recientes</h2>
                    {history.map((workout) => {
                        const ids = Array.from(new Set(workout.sets.map((set) => set.exerciseId)));
                        const minutes = workout.endedAt ? Math.max(1, Math.round((new Date(workout.endedAt).getTime() - new Date(workout.startedAt).getTime()) / 60000)) : 0;
                        return (
                            <details key={workout.id} className="wk-past">
                                <summary>
                                    <span className="wk-past__day">{dayLabel(workout.startedAt)}</span>
                                    <span className="wk-past__meta">{workout.sets.length} series · {formatVolume(volumeOf(workout.sets))} · {minutes} min</span>
                                </summary>
                                {ids.map((id) => (
                                    <div key={id} className="wk-past__ex">
                                        <SetIcon name={iconOf.get(id) ?? 'mancuerna'} size={36} />
                                        <div>
                                            <strong>{nameOf.get(id) ?? 'Ejercicio'}</strong>
                                            <span>
                                                {workout.sets
                                                    .filter((set) => set.exerciseId === id)
                                                    .map((set) => `${toDisplay(set.weightKg, unit)}×${set.reps}`)
                                                    .join(' · ')}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </details>
                        );
                    })}
                </section>
            )}

            {picking && (
                <div className="wk-picker" role="dialog" aria-label="Elegir ejercicio">
                    <div className="wk-picker__bar">
                        <input className="field" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Busca o crea un ejercicio" />
                        <button className="btn-text" onClick={() => { setPicking(false); setQuery(''); }}>Cerrar</button>
                    </div>
                    <ul className="wk-picker__list">
                        {canCreate && (
                            <li className="wk-picker__create">
                                <label className="pfield">
                                    <span>Grupo muscular de «{query.trim()}»</span>
                                    <div className="wk-picker__group">
                                        <SetIcon name={muscleIconName(newGroup, sex)} size={40} />
                                        <select className="field" value={newGroup} onChange={(e) => setNewGroup(e.target.value)}>
                                            <option value="">Elige el grupo</option>
                                            {MUSCLE_GROUPS.map((group) => <option key={group} value={group}>{group}</option>)}
                                        </select>
                                    </div>
                                </label>
                                <button className="btn-main" disabled={!newGroup} onClick={createAndAdd}>+ Crear y añadir</button>
                            </li>
                        )}
                        {filtered.map((exercise) => (
                            <li key={exercise.id}>
                                <button onClick={() => addExercise(exercise.id)}>
                                    <SetIcon name={muscleIconName(exercise.muscleGroup, sex)} size={40} />
                                    <strong>{exercise.name}</strong>
                                    {exercise.muscleGroup && <span>{exercise.muscleGroup}</span>}
                                </button>
                            </li>
                        ))}
                        {filtered.length === 0 && !canCreate && <li className="tile__hint">Sin resultados.</li>}
                    </ul>
                </div>
            )}

            <ConfirmDialog
                open={confirmFinish}
                onClose={() => setConfirmFinish(false)}
                onConfirm={finish}
                title="¿Terminar el entreno?"
                message={active && active.sets.length === 0 ? 'No tiene series, así que se descartará.' : 'Se guarda con la duración y el volumen de hoy.'}
                confirmText="Terminar"
                cancelText="Seguir"
            />
        </div>
    );
};

export default WorkoutView;
