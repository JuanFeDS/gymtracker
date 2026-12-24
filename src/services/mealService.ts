import type { Meal, MealEstimate, MealInput, MealMoment } from '../types';
import type { ServiceResult } from '../types/service';
import { shiftLocalDate, toLocalDateString } from '../utils/date';
import { supabase } from './supabaseClient';
import type { Tables } from '../types/database';
import { functionErrorMessage, statusOf } from './functionError';
import { logError } from './errorReporting';
import { fetchAllRows } from './pagination';

const COLUMNS = 'meal_id, eaten_at, moment, description, kcal, protein_g, is_estimated';
const DEFAULT_TIME = '12:00';

const toLocalTime = (date: Date) =>
    `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

const startOfLocalDay = (dateString: string) => new Date(`${dateString}T00:00:00`).toISOString();

type MealRow = Pick<Tables<'meals'>, 'meal_id' | 'eaten_at' | 'moment' | 'description' | 'kcal' | 'protein_g' | 'is_estimated'>;

const mapRowToMeal = (row: MealRow): Meal => {
    const eatenAt = new Date(row.eaten_at);
    return {
        id: row.meal_id,
        date: toLocalDateString(eatenAt),
        time: toLocalTime(eatenAt),
        moment: row.moment as MealMoment,
        description: row.description,
        kcal: row.kcal === null ? null : Number(row.kcal),
        proteinG: row.protein_g === null ? null : Number(row.protein_g),
        isEstimated: row.is_estimated
    };
};

export async function fetchMeals(userId: string, fromDate: string, toDate: string): Promise<ServiceResult<Meal[]>> {
    const { data, error } = await fetchAllRows((from, to) => supabase
        .from('meals')
        .select(COLUMNS)
        .eq('user_id', userId)
        .is('deleted_at', null)
        .gte('eaten_at', startOfLocalDay(fromDate))
        .lt('eaten_at', startOfLocalDay(shiftLocalDate(toDate, 1)))
        .order('eaten_at', { ascending: true })
        .order('meal_id', { ascending: true })
        .range(from, to));

    if (error) {
        logError('Error al obtener comidas desde Supabase:', error.message);
        return { success: false, error: 'No se pudieron cargar las comidas.', data: [] };
    }

    return { success: true, data: (data ?? []).map(mapRowToMeal) };
}

export async function addRemoteMeal(
    userId: string,
    input: MealInput,
    estimate: MealEstimate | null
): Promise<ServiceResult<Meal>> {
    const eatenAt = new Date(`${input.date}T${input.time || DEFAULT_TIME}:00`);

    const { data, error } = await supabase
        .from('meals')
        .insert({
            user_id: userId,
            eaten_at: eatenAt.toISOString(),
            moment: input.moment,
            description: input.description.trim(),
            kcal: estimate ? Math.round(estimate.kcal) : null,
            protein_g: estimate ? estimate.proteinG : null,
            is_estimated: true
        })
        .select(COLUMNS)
        .single();

    if (error) {
        logError('Error al registrar comida en Supabase:', error.message);
        return { success: false, error: 'No se pudo guardar la comida. Intenta nuevamente.' };
    }

    return { success: true, data: mapRowToMeal(data) };
}

export async function correctRemoteMeal(
    userId: string,
    mealId: string,
    correction: { kcal: number; proteinG: number }
): Promise<ServiceResult<Meal>> {
    const { data, error } = await supabase
        .from('meals')
        .update({
            kcal: Math.round(correction.kcal),
            protein_g: correction.proteinG,
            is_estimated: false
        })
        .eq('user_id', userId)
        .eq('meal_id', mealId)
        .select(COLUMNS)
        .single();

    if (error) {
        logError('Error al corregir comida en Supabase:', error.message);
        return { success: false, error: 'No se pudo corregir la comida.' };
    }

    return { success: true, data: mapRowToMeal(data) };
}

export async function deleteRemoteMeal(userId: string, mealId: string): Promise<ServiceResult<boolean>> {
    const { error } = await supabase
        .from('meals')
        .update({ deleted_at: new Date().toISOString() })
        .eq('user_id', userId)
        .eq('meal_id', mealId);

    if (error) {
        logError('Error al eliminar comida en Supabase:', error.message);
        return { success: false, error: 'No se pudo eliminar la comida.' };
    }

    return { success: true, data: true };
}

export async function estimateMeal(description: string): Promise<ServiceResult<MealEstimate>> {
    const { data, error } = await supabase.functions.invoke('estimate-meal', {
        body: { description }
    });

    if (error || !data) {
        if (![429].includes(statusOf(error) ?? 0)) logError('Error al estimar la comida:', error?.message);
        return { success: false, error: await functionErrorMessage(error, 'No se pudo estimar la comida.') };
    }

    const kcal = Number(data.kcal);
    const proteinG = Number(data.protein_g);
    if (!Number.isFinite(kcal) || !Number.isFinite(proteinG) || kcal < 0 || proteinG < 0) {
        return { success: false, error: 'La estimación recibida no es válida.' };
    }

    return {
        success: true,
        data: { kcal, proteinG, items: Array.isArray(data.items) ? data.items.map(String) : [] }
    };
}
