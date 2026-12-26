import type { WeightLog } from '../types';
import type { ServiceResult } from '../types/service';
import { toLocalDateString } from '../utils/date';
import { supabase } from './supabaseClient';
import { logError } from './errorReporting';
import { fetchAllRows } from './pagination';

const COLUMNS = 'measurement_id, value, measured_at';

const mapRowToWeight = (row: Record<string, unknown>): WeightLog => ({
    id: row.measurement_id as string,
    date: toLocalDateString(new Date(row.measured_at as string)),
    weight: Number(row.value)
});

export async function fetchWeightLogs(userId: string): Promise<ServiceResult<WeightLog[]>> {
    const { data, error } = await fetchAllRows((from, to) =>
        supabase
            .from('measurements')
            .select(COLUMNS)
            .eq('user_id', userId)
            .eq('kind', 'weight')
            .is('deleted_at', null)
            .order('measured_at', { ascending: false })
            .order('measurement_id', { ascending: true })
            .range(from, to)
    );

    if (error) {
        logError('Error al obtener pesos desde Supabase:', error.message);
        return { success: false, error: 'No se pudieron cargar los registros de peso.', data: [] };
    }

    return { success: true, data: (data ?? []).map(mapRowToWeight) };
}

export async function addRemoteWeightLog(userId: string, weight: number): Promise<ServiceResult<WeightLog>> {
    const { data, error } = await supabase
        .from('measurements')
        .insert({ user_id: userId, kind: 'weight', value: weight })
        .select(COLUMNS)
        .single();

    if (error) {
        logError('Error al registrar peso en Supabase:', error.message);
        return { success: false, error: 'No se pudo guardar el peso. Intenta nuevamente.' };
    }

    return { success: true, data: mapRowToWeight(data) };
}

export async function deleteRemoteWeightLog(userId: string, measurementId: string): Promise<ServiceResult<boolean>> {
    const { error } = await supabase
        .from('measurements')
        .update({ deleted_at: new Date().toISOString() })
        .eq('user_id', userId)
        .eq('measurement_id', measurementId);

    if (error) {
        logError('Error al eliminar peso en Supabase:', error.message);
        return { success: false, error: 'No se pudo eliminar el registro.' };
    }

    return { success: true, data: true };
}
