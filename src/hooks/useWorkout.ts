import { useCallback, useEffect, useRef, useState } from 'react';
import {
    addSet,
    createExercise,
    deleteSet,
    fetchActiveWorkout,
    fetchExercises,
    fetchGymGoal,
    fetchHistory,
    fetchLastSet,
    fetchWorkoutsSince,
    finishWorkout,
    saveGymGoal,
    startWorkout
} from '../services/workoutService';
import type { ExerciseOption, Workout, WorkoutSet } from '../types';
import { asLocalSet, dropPendingSet, flushPendingSets, pendingSets, queueSet, rejectedSets } from '../services/pendingSets';
import { cachedWorkout, saveWorkoutCache } from '../services/offlineCache';
import { exerciseIdsOf, toDisplay, toKg, type Draft, type Unit } from '../utils/workout';
import { loadJSON, saveJSON } from '../utils/storage';
import { useRestTimer } from './useRestTimer';

const UNIT_KEY = 'workoutUnit';
const EMPTY_DRAFT: Draft = { weight: '', reps: '', rir: null };

export function useWorkout(userId: string, onNotify: (message: string, type: 'success' | 'error') => void) {
    const [catalog, setCatalog] = useState<ExerciseOption[]>([]);
    const [active, setActive] = useState<Workout | null>(null);
    const [history, setHistory] = useState<Workout[]>([]);
    const [recent, setRecent] = useState<Workout[]>([]);
    const [gymGoal, setGymGoal] = useState<number | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);
    const [busy, setBusy] = useState(false);
    const [saving, setSaving] = useState(false);
    // El estado no alcanza a frenar un segundo toque antes de volver a dibujar.
    const savingSet = useRef(false);
    const [unit, setUnit] = useState<Unit>(() => loadJSON<Unit>(UNIT_KEY, 'kg'));
    const [exerciseIds, setExerciseIds] = useState<string[]>([]);
    const [drafts, setDrafts] = useState<Record<string, Draft>>({});
    const timer = useRestTimer(active !== null);
    const [rejected, setRejected] = useState(() => rejectedSets(userId));
    // Lo que se ve viene de la copia del teléfono: al volver la señal hay que recargar.
    const stale = useRef(false);
    // Cuenta los cambios hechos aquí: una respuesta pedida antes no puede deshacerlos.
    const edits = useRef(0);

    // Marca como enviadas las series que ya llegaron.
    const sync = useCallback(async () => {
        const sent = await flushPendingSets(userId);
        setRejected(rejectedSets(userId));
        if (sent.length > 0)
            setActive(
                (current) =>
                    current && { ...current, sets: current.sets.map((set) => (sent.includes(set.id) ? { ...set, pending: false } : set)) }
            );
    }, [userId]);

    const showWorkout = useCallback(
        (workout: Workout | null) => {
            const queued = pendingSets(userId).filter((set) => set.workoutId === workout?.id);
            const known = (workout?.sets ?? []).map((set) => ({ ...set, pending: queued.some((item) => item.id === set.id) }));
            const sets = [...known, ...queued.filter((set) => !known.some((item) => item.id === set.id)).map(asLocalSet)];
            setActive(workout && { ...workout, sets });
            setExerciseIds((previous) => [...new Set([...previous, ...exerciseIdsOf(sets)])]);
        },
        [userId]
    );

    const restore = useCallback(() => {
        const cached = cachedWorkout(userId);
        if (!cached) return false;
        stale.current = true;
        setCatalog(cached.catalog);
        showWorkout(cached.active);
        setLoadFailed(false);
        setLoading(false);
        return true;
    }, [userId, showWorkout]);

    const loadAll = useCallback(
        async (copyFirst = false) => {
            // Con mala señal la red puede tardar medio minuto: el entreno guardado se ve ya y se actualiza detrás.
            const restored = (copyFirst || !navigator.onLine) && restore();
            if (restored && !navigator.onLine) return;
            const editsAtStart = edits.current;
            await flushPendingSets(userId);
            setRejected(rejectedSets(userId));
            const since = new Date();
            since.setDate(since.getDate() - 7 * 9);
            const [exercises, current, past, weekly, goal] = await Promise.all([
                fetchExercises(),
                fetchActiveWorkout(userId),
                fetchHistory(userId),
                fetchWorkoutsSince(userId, since.toISOString()),
                fetchGymGoal(userId)
            ]);
            if ((!exercises.success || !current.success) && (restored || restore())) return;
            stale.current = false;
            if (weekly.success && weekly.data) setRecent(weekly.data);
            setGymGoal(goal);
            if (exercises.success && exercises.data) setCatalog(exercises.data);
            if (current.success && edits.current === editsAtStart) showWorkout(current.data ?? null);
            if (past.success && past.data) setHistory(past.data);
            // Sin saber si hay un entreno abierto no se ofrece empezar otro.
            // Con un entreno abierto, que falle el historial no puede tapar la pantalla.
            setLoadFailed(!exercises.success || !current.success || (!current.data && (!past.success || !weekly.success)));
            setLoading(false);
        },
        [userId, restore, showWorkout]
    );

    useEffect(() => {
        const onOnline = () => void sync().then(() => (stale.current ? loadAll() : undefined));
        window.addEventListener('online', onOnline);
        return () => window.removeEventListener('online', onOnline);
    }, [sync, loadAll]);

    useEffect(() => {
        if (!loading && !loadFailed) saveWorkoutCache({ userId, catalog, active });
    }, [userId, catalog, active, loading, loadFailed]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void loadAll(true);
    }, [loadAll]);

    const retry = () => {
        setLoading(true);
        void loadAll(true);
    };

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

    const setsOf = (exerciseId: string) => (active?.sets ?? []).filter((set) => set.exerciseId === exerciseId);
    const draftFor = (exerciseId: string) => drafts[exerciseId] ?? EMPTY_DRAFT;
    const patchDraft = (exerciseId: string, changes: Partial<Draft>) =>
        setDrafts((prev) => ({ ...prev, [exerciseId]: { ...(prev[exerciseId] ?? EMPTY_DRAFT), ...changes } }));

    const prefill = async (exerciseId: string) => {
        const inWorkout = setsOf(exerciseId).at(-1);
        const last = inWorkout
            ? { weightKg: inWorkout.weightKg, reps: inWorkout.reps }
            : navigator.onLine
              ? await fetchLastSet(userId, exerciseId)
              : null;
        if (last)
            setDrafts((prev) => ({
                ...prev,
                [exerciseId]: { weight: toDisplay(last.weightKg, unit), reps: String(last.reps), rir: null }
            }));
    };

    const begin = async () => {
        setBusy(true);
        const result = await startWorkout(userId);
        setBusy(false);
        if (!result.success || !result.data) return onNotify(result.error ?? 'No se pudo empezar.', 'error');
        edits.current += 1;
        setActive(result.data);
        setExerciseIds([]);
        timer.syncClock();
    };

    const addExercise = async (exerciseId: string) => {
        if (!exerciseIds.includes(exerciseId)) setExerciseIds((prev) => [...prev, exerciseId]);
        await prefill(exerciseId);
    };

    // onCreated cierra el buscador antes de cargar los datos del ejercicio nuevo.
    const createAndAdd = async (name: string, muscleGroup: string, onCreated: () => void) => {
        const result = await createExercise(userId, name, muscleGroup);
        if (!result.success || !result.data) return onNotify(result.error ?? 'No se pudo crear.', 'error');
        setCatalog((prev) => [...prev, result.data!].sort((a, b) => a.name.localeCompare(b.name, 'es')));
        onCreated();
        await addExercise(result.data.id);
    };

    const saveSet = async (exerciseId: string) => {
        if (!active || savingSet.current) return;
        const draft = draftFor(exerciseId);
        const weightKg = toKg(draft.weight, unit);
        const reps = Number(draft.reps);
        if (weightKg === null || !Number.isInteger(reps) || reps < 1 || reps > 200) {
            return onNotify('Revisa el peso y las repeticiones.', 'error');
        }
        savingSet.current = true;
        setSaving(true);
        const setNumber = Math.max(0, ...setsOf(exerciseId).map((set) => set.setNumber)) + 1;
        const set = { id: crypto.randomUUID(), exerciseId, setNumber, reps, weightKg, rir: draft.rir, loggedAt: new Date().toISOString() };
        // Sin señal no se intenta: con la sesión vencida, Supabase tardaría medio minuto en rendirse.
        const result = navigator.onLine
            ? await addSet(userId, active.id, set)
            : { success: false, offline: true, error: undefined, data: undefined };
        savingSet.current = false;
        setSaving(false);
        let saved = result.data;
        if (result.offline) {
            queueSet(userId, { ...set, workoutId: active.id });
            saved = asLocalSet({ ...set, workoutId: active.id });
            onNotify('Sin conexión: la serie queda en este teléfono y se envía sola.', 'success');
        } else if (!result.success || !saved) {
            return onNotify(result.error ?? 'No se pudo guardar.', 'error');
        } else {
            void sync();
        }
        edits.current += 1;
        setActive((current) => current && { ...current, sets: [...current.sets, saved] });
        patchDraft(exerciseId, { rir: null });
        timer.startRest();
    };

    const removeSet = async (set: WorkoutSet) => {
        if (!active) return;
        if (set.pending) {
            dropPendingSet(userId, set.id);
            setRejected(rejectedSets(userId));
        } else {
            const result = await deleteSet(set.id);
            if (!result.success) return onNotify(result.error ?? 'No se pudo borrar.', 'error');
        }
        edits.current += 1;
        setActive((current) => current && { ...current, sets: current.sets.filter((item) => item.id !== set.id) });
    };

    const discardRejected = () => {
        const ids = rejected.map((set) => set.id);
        ids.forEach((id) => dropPendingSet(userId, id));
        setRejected([]);
        setActive((current) => current && { ...current, sets: current.sets.filter((set) => !ids.includes(set.id)) });
    };

    const finish = async () => {
        if (!active) return;
        setBusy(true);
        await sync();
        if (pendingSets(userId).some((set) => set.workoutId === active.id)) {
            setBusy(false);
            return onNotify('Hay series sin enviar: reintenta con conexión o bórralas para terminar.', 'error');
        }
        const result = await finishWorkout(active.id, active.sets.length > 0);
        setBusy(false);
        if (!result.success) return onNotify(result.error ?? 'No se pudo cerrar.', 'error');
        onNotify(active.sets.length > 0 ? 'Entreno guardado.' : 'Entreno vacío descartado.', 'success');
        edits.current += 1;
        setActive(null);
        timer.stopRest();
        setExerciseIds([]);
        setDrafts({});
        void loadAll();
    };

    return {
        catalog,
        active,
        history,
        recent,
        gymGoal,
        loading,
        loadFailed,
        busy,
        saving,
        unit,
        exerciseIds,
        timer,
        rejected,
        discardRejected,
        retry,
        changeUnit,
        changeGoal,
        setsOf,
        draftFor,
        patchDraft,
        begin,
        addExercise,
        createAndAdd,
        saveSet,
        removeSet,
        finish
    };
}
