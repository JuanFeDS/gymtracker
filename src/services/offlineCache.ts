import type { UserProfile } from '../types';
import { loadJSON, removeKey, saveJSON } from '../utils/storage';
import type { ExerciseOption, Workout } from './workoutService';

// Copias de lo último que se vio, para abrir la app sin señal. Solo de la cuenta con sesión.
const PROFILE_KEY = 'offlineProfile';
const WORKOUT_KEY = 'offlineWorkout';
const SESSION_KEY = /^sb-.+-auth-token$/;

export type CachedWorkout = { userId: string; catalog: ExerciseOption[]; active: Workout | null };

// Sin red y con el token vencido, Supabase informa «sin sesión» aunque la conserve: esta es la que vale.
export const storedSessionUserId = () => {
    const key = Object.keys(localStorage).find((item) => SESSION_KEY.test(item));
    return key ? (loadJSON<{ user?: { id?: string } } | null>(key, null)?.user?.id ?? null) : null;
};

export const cachedProfile = () => {
    const profile = loadJSON<UserProfile | null>(PROFILE_KEY, null);
    return profile && profile.id === storedSessionUserId() ? profile : null;
};

export const saveProfileCache = (profile: UserProfile) => saveJSON(PROFILE_KEY, profile);

export const cachedWorkout = (userId: string) => {
    const cached = loadJSON<CachedWorkout | null>(WORKOUT_KEY, null);
    return cached?.userId === userId && cached.active ? { catalog: cached.catalog, active: cached.active } : null;
};

export const saveWorkoutCache = (cache: CachedWorkout) => saveJSON(WORKOUT_KEY, cache);

export const clearOfflineCache = () => {
    removeKey(PROFILE_KEY);
    removeKey(WORKOUT_KEY);
};
