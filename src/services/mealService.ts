import type { Meal, MealEstimate, MealInput, MealMoment } from '../types';
import type { ServiceResult } from '../types/service';
import { generateId } from '../utils/id';
import { supabase } from './supabaseClient';

const mapRowToMeal = (row: Record<string, unknown>): Meal => ({
    id: row.meal_id as string,
    date: row.eaten_on as string,
    time: row.eaten_at ? (row.eaten_at as string).slice(0, 5) : null,
    moment: row.moment as MealMoment,
    description: row.description as string,
    kcal: row.kcal === null ? null : Number(row.kcal),
    proteinG: row.protein_g === null ? null : Number(row.protein_g),
    isEstimated: row.is_estimated as boolean
});

export async function fetchMeals(userId: string, fromDate: string, toDate: string): Promise<ServiceResult<Meal[]>> {
    const { data, error } = await supabase
        .from('meals')
        .select('*')
        .eq('user_id', userId)
        .gte('eaten_on', fromDate)
        .lte('eaten_on', toDate)
        .order('eaten_on', { ascending: false })
        .order('eaten_at', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: true });

    if (error) {
        console.error('Error al obtener comidas desde Supabase:', error.message);
        return { success: false, error: 'No se pudieron cargar las comidas.', data: [] };
    }

    return { success: true, data: (data ?? []).map(mapRowToMeal) };
}

export async function addRemoteMeal(
    userId: string,
    input: MealInput,
    estimate: MealEstimate | null
): Promise<ServiceResult<Meal>> {
    const { data, error } = await supabase
        .from('meals')
        .insert({
            meal_id: generateId(),
            user_id: userId,
            eaten_on: input.date,
            eaten_at: input.time || null,
            moment: input.moment,
            description: input.description.trim(),
            kcal: estimate ? Math.round(estimate.kcal) : null,
            protein_g: estimate ? estimate.proteinG : null,
            is_estimated: true
        })
        .select('*')
        .single();

    if (error) {
        console.error('Error al registrar comida en Supabase:', error.message);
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
        .select('*')
        .single();

    if (error) {
        console.error('Error al corregir comida en Supabase:', error.message);
        return { success: false, error: 'No se pudo corregir la comida.' };
    }

    return { success: true, data: mapRowToMeal(data) };
}

export async function deleteRemoteMeal(userId: string, mealId: string): Promise<ServiceResult<boolean>> {
    const { error } = await supabase
        .from('meals')
        .delete()
        .eq('user_id', userId)
        .eq('meal_id', mealId);

    if (error) {
        console.error('Error al eliminar comida en Supabase:', error.message);
        return { success: false, error: 'No se pudo eliminar la comida.' };
    }

    return { success: true, data: true };
}

export async function estimateMeal(description: string): Promise<ServiceResult<MealEstimate>> {
    const { data, error } = await supabase.functions.invoke('estimate-meal', {
        body: { description }
    });

    if (error || !data) {
        console.error('Error al estimar la comida:', error?.message);
        return { success: false, error: 'No se pudo estimar la comida.' };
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
