import type { ServiceResult } from '../types/service';
import { supabase } from './supabaseClient';
import { functionErrorMessage, statusOf } from './functionError';
import { logError } from './errorReporting';

export type GoalType = 'subir' | 'mantener' | 'bajar';
export type Sex = 'hombre' | 'mujer';
export type ActivityLevel = 'sedentario' | 'ligero' | 'moderado' | 'alto';

export type Objective = {
    goalType: GoalType | null;
    targetWeightKg: number | null;
    weeklyPaceKg: number | null;
    heightCm: number | null;
    birthYear: number | null;
    sex: Sex | null;
    activityLevel: ActivityLevel | null;
    goalKcal: number | null;
    goalProteinG: number | null;
    rationale: string | null;
};

export type GoalSuggestion = {
    kcal: number;
    proteinG: number;
    explanation: string;
    warning: string;
};

const COLUMNS =
    'goal_type, target_weight_kg, weekly_pace_kg, height_cm, birth_year, sex, activity_level, goal_kcal, goal_protein_g, goals_rationale';

const toNumber = (value: unknown) => (value === null || value === undefined ? null : Number(value));

export async function fetchObjective(userId: string): Promise<ServiceResult<Objective>> {
    const { data, error } = await supabase.from('profiles').select(COLUMNS).eq('user_id', userId).maybeSingle();

    if (error || !data) {
        if (error) logError('Error al cargar el objetivo:', error.message);
        return { success: false, error: 'No se pudo cargar tu objetivo.' };
    }

    return {
        success: true,
        data: {
            goalType: data.goal_type as GoalType | null,
            targetWeightKg: toNumber(data.target_weight_kg),
            weeklyPaceKg: toNumber(data.weekly_pace_kg),
            heightCm: toNumber(data.height_cm),
            birthYear: toNumber(data.birth_year),
            sex: data.sex as Sex | null,
            activityLevel: data.activity_level as ActivityLevel | null,
            goalKcal: toNumber(data.goal_kcal),
            goalProteinG: toNumber(data.goal_protein_g),
            rationale: data.goals_rationale as string | null
        }
    };
}

export async function saveObjective(userId: string, objective: Objective): Promise<ServiceResult<null>> {
    const { error } = await supabase
        .from('profiles')
        .update({
            goal_type: objective.goalType,
            target_weight_kg: objective.targetWeightKg,
            weekly_pace_kg: objective.weeklyPaceKg,
            height_cm: objective.heightCm,
            birth_year: objective.birthYear,
            sex: objective.sex,
            activity_level: objective.activityLevel,
            goal_kcal: objective.goalKcal,
            goal_protein_g: objective.goalProteinG,
            goals_rationale: objective.rationale,
            goals_updated_at: new Date().toISOString()
        })
        .eq('user_id', userId);

    if (error) {
        logError('Error al guardar el objetivo:', error.message);
        return { success: false, error: 'No se pudo guardar. Intenta de nuevo.' };
    }
    return { success: true, data: null };
}

export async function saveDailyGoals(userId: string, goalKcal: number | null, goalProteinG: number | null): Promise<ServiceResult<null>> {
    const { error } = await supabase
        .from('profiles')
        .update({ goal_kcal: goalKcal, goal_protein_g: goalProteinG, goals_updated_at: new Date().toISOString() })
        .eq('user_id', userId);

    if (error) {
        logError('Error al guardar las metas:', error.message);
        return { success: false, error: 'No se pudo guardar la meta.' };
    }
    return { success: true, data: null };
}

export async function fetchDailyGoals(userId: string): Promise<ServiceResult<{ kcal: number | null; proteinG: number | null }>> {
    const { data, error } = await supabase.from('profiles').select('goal_kcal, goal_protein_g').eq('user_id', userId).maybeSingle();
    if (error || !data) return { success: false, error: 'No se pudo cargar la meta.' };
    return { success: true, data: { kcal: toNumber(data.goal_kcal), proteinG: toNumber(data.goal_protein_g) } };
}

export async function suggestGoals(objective: Objective): Promise<ServiceResult<GoalSuggestion>> {
    const { data, error } = await supabase.functions.invoke('suggest-goals', {
        body: {
            goal_type: objective.goalType,
            target_weight_kg: objective.targetWeightKg,
            weekly_pace_kg: objective.weeklyPaceKg,
            height_cm: objective.heightCm,
            birth_year: objective.birthYear,
            sex: objective.sex,
            activity_level: objective.activityLevel
        }
    });

    const kcal = Number(data?.kcal);
    const proteinG = Number(data?.protein_g);
    if (error || !data || !Number.isFinite(kcal) || !Number.isFinite(proteinG)) {
        if (![422, 429].includes(statusOf(error) ?? 0)) logError('Error al calcular las metas:', error?.message);
        const needsWeight = typeof error?.context?.status === 'number' && error.context.status === 422;
        if (needsWeight) return { success: false, error: 'Registra tu peso primero para calcular tus metas.' };
        return { success: false, error: await functionErrorMessage(error, 'No se pudo calcular la meta. Intenta de nuevo.') };
    }

    return {
        success: true,
        data: { kcal, proteinG, explanation: String(data.explicacion ?? ''), warning: String(data.advertencia ?? '') }
    };
}
