import type { ServiceResult } from '../types/service';
import { supabase } from './supabaseClient';
import type { Tables } from '../types/database';
import { logError } from './errorReporting';
import { fetchAllRows } from './pagination';

export type ExerciseOption = {
    id: string;
    name: string;
    muscleGroup: string | null;
};

export type WorkoutSet = {
    id: string;
    workoutId: string;
    exerciseId: string;
    setNumber: number;
    reps: number;
    weightKg: number;
    rir: number | null;
    loggedAt: string;
    // Guardada en el teléfono y todavía sin enviar.
    pending?: boolean;
};

export type NewSet = {
    id: string;
    exerciseId: string;
    setNumber: number;
    reps: number;
    weightKg: number;
    rir: number | null;
    loggedAt: string;
};

export type Workout = {
    id: string;
    startedAt: string;
    endedAt: string | null;
    sets: WorkoutSet[];
};

const SET_COLUMNS = 'set_id, workout_id, exercise_id, set_number, reps, weight_kg, rir, logged_at';
const WORKOUT_COLUMNS = 'workout_id, started_at, ended_at';
const HISTORY_LIMIT = 15;

type SetRow = Pick<
    Tables<'workout_sets'>,
    'set_id' | 'workout_id' | 'exercise_id' | 'set_number' | 'reps' | 'weight_kg' | 'rir' | 'logged_at'
>;

const mapSet = (row: SetRow): WorkoutSet => ({
    id: row.set_id,
    workoutId: row.workout_id,
    exerciseId: row.exercise_id,
    setNumber: Number(row.set_number),
    reps: Number(row.reps),
    weightKg: Number(row.weight_kg),
    rir: row.rir === null || row.rir === undefined ? null : Number(row.rir),
    loggedAt: row.logged_at
});

const fail = <T>(message: string, detail?: string): ServiceResult<T> => {
    if (detail) logError(message, detail);
    return { success: false, error: message };
};

export async function fetchExercises(): Promise<ServiceResult<ExerciseOption[]>> {
    const { data, error } = await supabase
        .from('exercises')
        .select('exercise_id, name, muscle_group')
        .is('deleted_at', null)
        .order('name', { ascending: true });
    if (error) return fail('No se pudieron cargar los ejercicios.', error.message);
    return {
        success: true,
        data: (data ?? []).map((row) => ({
            id: row.exercise_id as string,
            name: row.name as string,
            muscleGroup: row.muscle_group as string | null
        }))
    };
}

export async function createExercise(userId: string, name: string, muscleGroup: string): Promise<ServiceResult<ExerciseOption>> {
    const { data, error } = await supabase
        .from('exercises')
        .insert({ user_id: userId, name: name.trim(), category: 'Fuerza', muscle_group: muscleGroup, is_custom: true })
        .select('exercise_id, name, muscle_group')
        .single();
    if (error || !data) return fail('No se pudo crear el ejercicio. ¿Ya existe uno con ese nombre?', error?.message);
    return {
        success: true,
        data: {
            id: data.exercise_id as string,
            name: data.name as string,
            muscleGroup: (data.muscle_group as string | null) ?? muscleGroup
        }
    };
}

async function fetchSets(workoutIds: string[]): Promise<WorkoutSet[] | null> {
    if (workoutIds.length === 0) return [];
    const { data, error } = await fetchAllRows((from, to) =>
        supabase
            .from('workout_sets')
            .select(SET_COLUMNS)
            .in('workout_id', workoutIds)
            .is('deleted_at', null)
            .order('logged_at', { ascending: true })
            .order('set_id', { ascending: true })
            .range(from, to)
    );
    if (error) {
        logError('Error al cargar las series:', error.message);
        return null;
    }
    return (data ?? []).map(mapSet);
}

export async function fetchActiveWorkout(userId: string): Promise<ServiceResult<Workout | null>> {
    const { data, error } = await supabase
        .from('workouts')
        .select(WORKOUT_COLUMNS)
        .eq('user_id', userId)
        .is('ended_at', null)
        .is('deleted_at', null)
        .order('started_at', { ascending: false })
        .limit(1);
    if (error) return fail('No se pudo cargar tu entreno.', error.message);
    const row = data?.[0];
    if (!row) return { success: true, data: null };
    const sets = await fetchSets([row.workout_id as string]);
    if (!sets) return fail('No se pudo cargar tu entreno.');
    return { success: true, data: { id: row.workout_id as string, startedAt: row.started_at as string, endedAt: null, sets } };
}

const finishedWorkouts = (userId: string) =>
    supabase
        .from('workouts')
        .select(WORKOUT_COLUMNS)
        .eq('user_id', userId)
        .not('ended_at', 'is', null)
        .is('deleted_at', null)
        .order('started_at', { ascending: false });

async function withSets(query: ReturnType<typeof finishedWorkouts>, message: string): Promise<ServiceResult<Workout[]>> {
    const { data, error } = await query;
    if (error) return fail(message, error.message);
    const rows = data ?? [];
    const sets = await fetchSets(rows.map((row) => row.workout_id));
    if (!sets) return fail(message);
    return {
        success: true,
        data: rows.map((row) => ({
            id: row.workout_id,
            startedAt: row.started_at,
            endedAt: row.ended_at,
            sets: sets.filter((set) => set.workoutId === row.workout_id)
        }))
    };
}

export const fetchHistory = (userId: string) => withSets(finishedWorkouts(userId).limit(HISTORY_LIMIT), 'No se pudo cargar el historial.');

export const fetchWorkoutsSince = (userId: string, sinceISO: string) =>
    withSets(finishedWorkouts(userId).gte('started_at', sinceISO), 'No se pudo cargar tu resumen.');

export async function fetchGymGoal(userId: string): Promise<number | null> {
    const { data } = await supabase.from('profiles').select('gym_days_per_week').eq('user_id', userId).maybeSingle();
    return data?.gym_days_per_week === null || data?.gym_days_per_week === undefined ? null : Number(data.gym_days_per_week);
}

export async function saveGymGoal(userId: string, days: number): Promise<ServiceResult<null>> {
    const { error } = await supabase.from('profiles').update({ gym_days_per_week: days }).eq('user_id', userId);
    if (error) return fail('No se pudo guardar la meta.', error.message);
    return { success: true, data: null };
}

export async function fetchLastSet(userId: string, exerciseId: string): Promise<{ weightKg: number; reps: number } | null> {
    const { data } = await supabase
        .from('workout_sets')
        .select('weight_kg, reps')
        .eq('user_id', userId)
        .eq('exercise_id', exerciseId)
        .is('deleted_at', null)
        .order('logged_at', { ascending: false })
        .limit(1);
    const row = data?.[0];
    return row ? { weightKg: Number(row.weight_kg), reps: Number(row.reps) } : null;
}

export async function startWorkout(userId: string): Promise<ServiceResult<Workout>> {
    const { data, error } = await supabase.from('workouts').insert({ user_id: userId }).select(WORKOUT_COLUMNS).single();
    if (error || !data) return fail('No se pudo empezar el entreno.', error?.message);
    return { success: true, data: { id: data.workout_id as string, startedAt: data.started_at as string, endedAt: null, sets: [] } };
}

export async function finishWorkout(workoutId: string, hasSets: boolean): Promise<ServiceResult<null>> {
    const changes = hasSets
        ? { ended_at: new Date().toISOString() }
        : { deleted_at: new Date().toISOString(), ended_at: new Date().toISOString() };
    const { error } = await supabase.from('workouts').update(changes).eq('workout_id', workoutId);
    if (error) return fail('No se pudo cerrar el entreno.', error.message);
    return { success: true, data: null };
}

export async function addSet(
    userId: string,
    workoutId: string,
    input: NewSet
): Promise<ServiceResult<WorkoutSet> & { offline?: boolean; rejected?: boolean }> {
    const { data, error, status } = await supabase
        .from('workout_sets')
        .insert({
            // El id lo pone el dispositivo: reenviar la misma serie no la duplica.
            set_id: input.id,
            user_id: userId,
            workout_id: workoutId,
            exercise_id: input.exerciseId,
            set_number: input.setNumber,
            reps: input.reps,
            weight_kg: input.weightKg,
            rir: input.rir,
            logged_at: input.loggedAt
        })
        .select(SET_COLUMNS)
        .single();
    // La serie ya había llegado y se perdió la respuesta: reenviarla cuenta como guardada.
    if (error?.code === '23505') return { success: true, data: { ...input, workoutId } };
    // Estado 0: la petición no llegó al servidor.
    if (error && status === 0) return { success: false, offline: true, error: 'Sin conexión.' };
    // Clases 22 y 23: el dato no entra y reenviarlo no lo arregla. Permisos o sesión sí pueden recuperarse.
    if (error && /^2[23]/.test(error.code ?? ''))
        return { ...fail<WorkoutSet>('No se pudo guardar la serie.', error.message), rejected: true };
    if (error || !data) return fail('No se pudo guardar la serie.', error?.message);
    return { success: true, data: mapSet(data) };
}

export async function deleteSet(setId: string): Promise<ServiceResult<null>> {
    const { error } = await supabase.from('workout_sets').update({ deleted_at: new Date().toISOString() }).eq('set_id', setId);
    if (error) return fail('No se pudo borrar la serie.', error.message);
    return { success: true, data: null };
}
