import type { ServiceResult } from '../types/service';
import { supabase } from './supabaseClient';
import { functionErrorMessage, statusOf } from './functionError';
import { logError } from './errorReporting';

export type DailyReportContent = {
    resumen: string;
    balance: string;
    aciertos: string[];
    plan_comida: Array<{ momento: string; sugerencia: string }>;
    plan_entrenamiento: string;
    plan_descanso: string;
};

export type DailyReport = {
    day: string;
    gymAvailable: boolean;
    note: string | null;
    content: DailyReportContent;
};

export type DailyReportInput = {
    day: string;
    gymAvailable: boolean;
    note: string;
    goalKcal: number | null;
    goalProteinG: number | null;
};

const isContent = (value: unknown): value is DailyReportContent => {
    const content = value as DailyReportContent;
    return Boolean(content) && typeof content.resumen === 'string' && Array.isArray(content.plan_comida);
};

export async function generateDailyReport(input: DailyReportInput): Promise<ServiceResult<DailyReport>> {
    const { data, error } = await supabase.functions.invoke('daily-report', {
        body: {
            day: input.day,
            gym_available: input.gymAvailable,
            tomorrow_note: input.note,
            goal_kcal: input.goalKcal,
            goal_protein_g: input.goalProteinG
        }
    });

    if (error || !data || !isContent(data.content)) {
        if (![429].includes(statusOf(error) ?? 0)) logError('Error al generar el resumen del día:', error?.message);
        return { success: false, error: await functionErrorMessage(error, 'No se pudo generar el resumen. Intenta de nuevo.') };
    }

    return {
        success: true,
        data: { day: data.day, gymAvailable: Boolean(data.tomorrow_gym_available), note: data.tomorrow_note ?? null, content: data.content }
    };
}

export async function fetchReportTime(userId: string, day: string): Promise<string | null> {
    const { data, error } = await supabase
        .from('daily_reports')
        .select('updated_at')
        .eq('user_id', userId)
        .eq('day', day)
        .maybeSingle();

    if (error) logError('Error al consultar el cierre del día:', error.message);
    return data?.updated_at ?? null;
}

export async function fetchDailyReports(userId: string, days: string[]): Promise<ServiceResult<DailyReport[]>> {
    const { data, error } = await supabase
        .from('daily_reports')
        .select('day, tomorrow_gym_available, tomorrow_note, content')
        .eq('user_id', userId)
        .in('day', days);

    if (error) {
        logError('Error al cargar los resúmenes:', error.message);
        return { success: false, error: 'No se pudieron cargar los resúmenes.', data: [] };
    }

    return {
        success: true,
        data: (data ?? [])
            .filter((row) => isContent(row.content))
            .map((row) => ({
                day: row.day as string,
                gymAvailable: Boolean(row.tomorrow_gym_available),
                note: (row.tomorrow_note as string | null) ?? null,
                content: row.content as DailyReportContent
            }))
    };
}
