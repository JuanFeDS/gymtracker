import type { WorkoutSet } from '../services/workoutService';

export type Unit = 'kg' | 'lb';
export type Draft = { weight: string; reps: string; rir: number | null };

const LB_PER_KG = 2.2046226218;

export const toDisplay = (kg: number, unit: Unit) => {
    const value = unit === 'kg' ? kg : kg * LB_PER_KG;
    return String(Math.round(value * 10) / 10).replace('.', ',');
};

export const toKg = (value: string, unit: Unit) => {
    const parsed = Number(value.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed < 0) return null;
    return Math.round((unit === 'kg' ? parsed : parsed / LB_PER_KG) * 100) / 100;
};

export const formatClock = (totalSeconds: number) => {
    const safe = Math.max(0, totalSeconds);
    return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
};

export const volumeOf = (sets: WorkoutSet[]) => sets.reduce((total, set) => total + set.weightKg * set.reps, 0);
export const formatVolume = (kg: number) => `${Math.round(kg).toLocaleString('es-CO')} kg`;
export const exerciseIdsOf = (sets: WorkoutSet[]) => Array.from(new Set(sets.map((set) => set.exerciseId)));
